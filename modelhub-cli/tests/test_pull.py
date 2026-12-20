"""Offline tests for ``tessera pull`` / ``tessera verify`` with fake registry, gateways and mirrors."""

from __future__ import annotations

import base64
import hashlib
import json
from pathlib import Path
from typing import Any

import pytest

from modelhub_cli import cli, download, ipfs, pull, regread
from modelhub_cli.manifest import build_manifest
from modelhub_cli.validation import raw_cid

GW = "https://gw.test"
GW2 = "https://gw2.test"
PIECE = "bafkzcibfxdwns7iyu22q2im7u7vys7i4cwrychpkoagm4gauixoheikjiv4wucizum6a"
AUTHOR = "0x4b91078b2374c956A65F7Af0999CaE0a935E6821"


# --- fakes -------------------------------------------------------------------
class Resp:
    def __init__(self, status: int, body: bytes = b"", headers: dict[str, str] | None = None,
                 drop_after: int | None = None) -> None:
        self.status_code = status
        self.body = body
        self.headers = headers or {}
        self.drop_after = drop_after
        self.closed = False

    def iter_content(self, size: int) -> Any:
        sent = 0
        for i in range(0, len(self.body), 7):
            if self.drop_after is not None and sent >= self.drop_after:
                raise ConnectionError("dropped")
            chunk = self.body[i:i + 7]
            sent += len(chunk)
            yield chunk

    def close(self) -> None:
        self.closed = True


class FakeWeb:
    """URL -> bytes, with optional per-URL behaviour."""

    def __init__(self) -> None:
        self.files: dict[str, bytes] = {}
        self.status: dict[str, int] = {}
        self.ignore_range: set[str] = set()
        self.drop_once: dict[str, int] = {}
        self.requests: list[tuple[str, dict[str, str]]] = []
        self.headers: dict[str, str] = {}

    def get(self, url: str, headers: dict[str, str] | None = None, **_: Any) -> Resp:
        headers = dict(headers or {})
        self.requests.append((url, headers))
        if url in self.status:
            return Resp(self.status[url])
        if url not in self.files:
            return Resp(404)
        body = self.files[url]
        rng = headers.get("Range")
        drop = self.drop_once.pop(url, None)
        if rng and url not in self.ignore_range:
            start = int(rng.removeprefix("bytes=").rstrip("-"))
            if start >= len(body):
                return Resp(416)
            return Resp(206, body[start:], {"Content-Range": f"bytes {start}-{len(body) - 1}/{len(body)}"},
                        drop_after=drop)
        return Resp(200, body, drop_after=drop)


class FakeRegistry:
    address = "0x733E096BE00CD6c20EF0Ee06258F4Bf48FF3324B"

    def __init__(self) -> None:
        self.repos: dict[str, list[regread.Commit]] = {}
        self.slugs: dict[str, str] = {}

    def add(self, slug: str, cids: list[str]) -> None:
        rid = regread.repo_id_for(slug)
        self.slugs[rid] = slug
        commits = []
        for i, cid in enumerate(cids):
            ch = "0x" + hashlib.sha256(f"{slug}{i}".encode()).hexdigest()
            commits.append(regread.Commit(ch, "0x" + "00" * 32, rid, i, 1766143000 + i, AUTHOR, cid, ""))
        self.repos[rid] = commits

    def repo_exists(self, rid: str) -> bool:
        return rid in self.repos

    def commit_count(self, rid: str) -> int:
        return len(self.repos[rid])

    def commit_hash_at(self, rid: str, index: int) -> str:
        return self.repos[rid][index].commit_hash

    def head_of(self, rid: str) -> str:
        return self.repos[rid][-1].commit_hash

    def get_commit(self, ch: str) -> regread.Commit:
        for commits in self.repos.values():
            for c in commits:
                if c.commit_hash == ch:
                    return c
        raise regread.NotFound("no commit")

    def slug_of(self, rid: str) -> str:
        return self.slugs[rid]

    def find_commit_tx(self, commit: regread.Commit) -> dict[str, Any] | None:
        return {"block": 12369259, "txHash": "0x" + "ab" * 32}


# --- fixtures ----------------------------------------------------------------
def _make_model(root: Path, weights: bytes, readme: str = "# Demo\n") -> None:
    root.mkdir(parents=True, exist_ok=True)
    (root / "model.safetensors").write_bytes(weights)
    (root / "config.json").write_text('{"a": 1}\n')
    (root / "README.md").write_text(readme)


def _publish(web: FakeWeb, src: Path, slug: str, mirrors: tuple[str, ...] = ("https://m1.test", "https://m2.test"),
             gateway: str = GW, filecoin: bool = False) -> tuple[str, dict[str, Any]]:
    spec = {"license": "apache-2.0", "builds": [
        {"id": "main", "format": "safetensors", "shards": [{"path": "model.safetensors"}, {"path": "config.json"}]},
        {"id": "small", "format": "json", "shards": [{"path": "config.json"}]},
    ]}
    manifest = build_manifest(src, slug=slug, spec=spec)
    for shard in manifest["builds"][0]["shards"] + manifest["builds"][1]["shards"]:
        data = (src / shard["path"]).read_bytes()
        shard["sources"] = [{"type": "bittorrent-v1", "ref": "magnet:?xt=urn:btih:" + "a" * 40}]
        for m in mirrors:
            url = f"{m}/{slug}/{shard['path']}"
            web.files[url] = data
            shard["sources"].append({"type": "https", "ref": url})
        if filecoin:
            url = f"https://sp.test/{shard['path']}/public/{PIECE}"
            web.files[url] = data
            shard["sources"].append({"type": "filecoin", "ref": PIECE})
            shard["sources"].append({"type": "https", "ref": url})
    readme = (src / "README.md").read_bytes()
    bundle = dict(manifest, readme={**manifest["readme"], "content": readme.decode()})
    raw = json.dumps(bundle, sort_keys=True, separators=(",", ":")).encode()
    cid = raw_cid(raw)
    web.files[f"{gateway}/ipfs/{cid}?format=raw"] = raw
    return cid, manifest


@pytest.fixture()
def env(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> dict[str, Any]:
    web = FakeWeb()
    reg = FakeRegistry()
    monkeypatch.setattr(pull, "make_session", lambda: web)
    monkeypatch.setattr(pull, "make_registry", lambda args: reg)
    monkeypatch.setenv("TESSERA_GATEWAYS", f"{GW},{GW2}")
    monkeypatch.setenv("TESSERA_HOME", str(tmp_path / "home"))
    weights = bytes(range(256)) * 40
    src = tmp_path / "src"
    _make_model(src, weights)
    cid, manifest = _publish(web, src, "acme/demo")
    reg.add("acme/demo", [cid])
    return {"web": web, "reg": reg, "src": src, "out": tmp_path / "out", "manifest": manifest,
            "weights": weights, "tmp": tmp_path, "cid": cid}


def run(*argv: str) -> int:
    return cli.main(list(argv))


def _json(capsys: pytest.CaptureFixture[str]) -> dict[str, Any]:
    out = capsys.readouterr().out
    return json.loads(out)


# --- pull ----------------------------------------------------------------------
def test_pull_downloads_verifies_and_records(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    assert run("pull", "acme/demo", "--out", str(env["out"])) == 0
    out = env["out"]
    assert (out / "model.safetensors").read_bytes() == env["weights"]
    assert (out / "README.md").read_text() == "# Demo\n"
    assert not list(out.glob("*.part"))
    state = json.loads((out / ".tessera.json").read_text())
    assert state["slug"] == "acme/demo" and state["version"] == 1 and state["build"] == "main"
    assert state["manifestCID"] == env["cid"] and state["complete"] is True
    err = capsys.readouterr().err
    assert "2 of 2 files match" in err and "from mirror m1.test" in err


def test_pull_json_output_and_default_out(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    assert run("pull", "acme/demo", "--json") == 0
    captured = capsys.readouterr()
    data = json.loads(captured.out)
    assert captured.err == ""
    assert data["ok"] is True and data["exitCode"] == 0
    assert data["out"] == str((env["tmp"] / "home" / "models" / "acme" / "demo").resolve())
    assert data["manifestHashChecked"] is True and data["manifestSource"] == "gw.test"
    assert [f["source"]["kind"] for f in data["files"]] == ["https", "https"]
    assert any("BitTorrent" in s for s in data["unusedSources"])


def test_corrupted_mirror_is_skipped_and_reported(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    web = env["web"]
    url = "https://m1.test/acme/demo/model.safetensors"
    web.files[url] = b"\x00" * len(web.files[url])  # same size, wrong content
    assert run("pull", "acme/demo", "--out", str(env["out"])) == 0
    assert (env["out"] / "model.safetensors").read_bytes() == env["weights"]
    err = capsys.readouterr().err
    assert "mirror m1.test served a copy of model.safetensors that doesn't match; used mirror m2.test instead" in err


def test_corrupted_mirror_in_json(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    url = "https://m1.test/acme/demo/model.safetensors"
    env["web"].files[url] = env["web"].files[url][::-1]
    assert run("pull", "acme/demo", "--out", str(env["out"]), "--json") == 0
    f = _json(capsys)["files"][0]
    assert f["source"]["url"].startswith("https://m2.test")
    assert f["skipped"] == [{"source": url, "label": "mirror m1.test",
                             "reason": "served a copy that doesn't match", "mismatch": "true"}]


def test_mirror_sending_too_much_is_skipped(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    url = "https://m1.test/acme/demo/config.json"
    env["web"].files[url] += b"extra bytes"
    assert run("pull", "acme/demo", "--out", str(env["out"]), "--json") == 0
    f = _json(capsys)["files"][1]
    assert f["skipped"][0]["reason"] == "sent more data than the manifest lists"


def test_resume_from_part_file_uses_range(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    out = env["out"]
    out.mkdir()
    (out / "model.safetensors.part").write_bytes(env["weights"][:4000])
    assert run("pull", "acme/demo", "--out", str(out), "--json") == 0
    f = _json(capsys)["files"][0]
    assert f["resumedFrom"] == 4000
    assert f["bytesDownloaded"] == len(env["weights"]) - 4000
    assert ("https://m1.test/acme/demo/model.safetensors",
            {"Accept-Encoding": "identity", "Range": "bytes=4000-"}) in env["web"].requests
    assert (out / "model.safetensors").read_bytes() == env["weights"]


def test_resume_when_server_ignores_range(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    out = env["out"]
    out.mkdir()
    (out / "model.safetensors.part").write_bytes(env["weights"][:4000])
    env["web"].ignore_range.add("https://m1.test/acme/demo/model.safetensors")
    assert run("pull", "acme/demo", "--out", str(out), "--json") == 0
    f = _json(capsys)["files"][0]
    assert f["ok"] and f["bytesDownloaded"] == len(env["weights"]) and f["skipped"] == []


def test_bad_bytes_in_part_file_retry_fresh_without_blaming_source(
    env: dict[str, Any], capsys: pytest.CaptureFixture[str]
) -> None:
    out = env["out"]
    out.mkdir()
    (out / "model.safetensors.part").write_bytes(b"\xff" * 4000)
    assert run("pull", "acme/demo", "--out", str(out), "--json") == 0
    f = _json(capsys)["files"][0]
    assert f["ok"] and f["skipped"] == [] and f["source"]["url"].startswith("https://m1.test")
    assert (out / "model.safetensors").read_bytes() == env["weights"]


def test_dropped_connection_resumes_same_source(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    url = "https://m1.test/acme/demo/model.safetensors"
    env["web"].drop_once[url] = 3000
    assert run("pull", "acme/demo", "--out", str(env["out"]), "--json") == 0
    f = _json(capsys)["files"][0]
    assert f["ok"] and f["source"]["url"] == url and f["resumedFrom"] > 0
    assert (env["out"] / "model.safetensors").read_bytes() == env["weights"]


def test_present_files_are_reused(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    assert run("pull", "acme/demo", "--out", str(env["out"])) == 0
    env["web"].requests.clear()
    capsys.readouterr()
    assert run("pull", "acme/demo", "--out", str(env["out"]), "--json") == 0
    data = _json(capsys)
    assert [f["status"] for f in data["files"]] == ["already-present", "already-present"]
    assert data["bytesDownloaded"] == 0
    assert all("/ipfs/" in u for u, _ in env["web"].requests)  # only the manifest


def test_no_good_source_exits_5_and_keeps_record(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    for m in ("m1", "m2"):
        env["web"].status[f"https://{m}.test/acme/demo/model.safetensors"] = 503
    assert run("pull", "acme/demo", "--out", str(env["out"])) == pull.EXIT_INCOMPLETE
    err = capsys.readouterr().err
    assert "model.safetensors  FAILED" in err and "run the same command again to resume" in err
    assert not (env["out"] / "model.safetensors").exists()
    assert json.loads((env["out"] / ".tessera.json").read_text())["complete"] is False


def test_source_filter_and_filecoin_classification(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    web, reg = env["web"], env["reg"]
    cid, _ = _publish(web, env["src"], "acme/fc", mirrors=("https://m1.test",), filecoin=True)
    reg.add("acme/fc", [cid])
    assert run("pull", "acme/fc", "--out", str(env["out"]), "--source", "filecoin", "--json") == 0
    files = _json(capsys)["files"]
    assert {f["source"]["kind"] for f in files} == {"filecoin"}
    assert run("pull", "acme/fc", "--out", str(env["tmp"] / "o2"), "--source", "ipfs", "--json") == 5


def test_bittorrent_source_is_not_built_in(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    assert run("pull", "acme/demo", "--source", "bittorrent") == 1
    assert "torrent client" in capsys.readouterr().err


# --- versions, names, builds -----------------------------------------------------
def test_version_selection(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    web, reg = env["web"], env["reg"]
    v2 = env["tmp"] / "v2"
    _make_model(v2, b"new weights" * 100, "# Demo v2\n")
    cid2, _ = _publish(web, v2, "acme/demo", mirrors=("https://m3.test",))
    reg.add("acme/demo", [env["cid"], cid2])
    assert run("pull", "acme/demo@v1", "--out", str(env["tmp"] / "a"), "--json") == 0
    assert _json(capsys)["version"] == 1
    assert (env["tmp"] / "a" / "model.safetensors").read_bytes() == env["weights"]
    assert run("pull", "acme/demo", "--out", str(env["tmp"] / "b"), "--json") == 0
    data = _json(capsys)
    assert data["version"] == 2 and data["latestVersion"] == 2
    assert (env["tmp"] / "b" / "README.md").read_text() == "# Demo v2\n"
    assert run("pull", "acme/demo@2", "--out", str(env["tmp"] / "c"), "--json") == 0
    assert run("pull", "acme/demo@v3") == pull.EXIT_NOT_FOUND
    assert "has 2 versions; v3 does not exist" in capsys.readouterr().err


def test_mixed_case_and_archive_fallback(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    web, reg = env["web"], env["reg"]
    cid, _ = _publish(web, env["src"], "archive/owner/model-x")
    reg.add("archive/owner/model-x", [cid])
    assert run("pull", "Owner/Model-X", "--out", str(env["out"]), "--json") == 0
    data = _json(capsys)
    assert data["slug"] == "archive/owner/model-x"
    assert any("copy kept by the archive" in n for n in data["notes"])
    assert run("pull", "ACME/Demo", "--out", str(env["tmp"] / "o2"), "--json") == 0
    assert any("lower case" in n for n in _json(capsys)["notes"])


def test_unknown_model_and_bad_version(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    assert run("pull", "nobody/nothing") == 3
    assert "no model named" in capsys.readouterr().err
    assert run("pull", "acme/demo@latest") == 1
    assert "version must look like" in capsys.readouterr().err


def test_build_choice(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    assert run("pull", "acme/demo", "--build", "small", "--out", str(env["out"]), "--json") == 0
    data = _json(capsys)
    assert data["build"] == "small" and [f["path"] for f in data["files"]] == ["config.json"]
    assert not (env["out"] / "model.safetensors").exists()
    assert run("pull", "acme/demo", "--build", "gguf") == 3
    assert "builds: main, small" in capsys.readouterr().err


# --- manifest checks ----------------------------------------------------------------
def test_gateway_serving_wrong_manifest_falls_back(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    web, cid = env["web"], env["cid"]
    good = web.files[f"{GW}/ipfs/{cid}?format=raw"]
    web.files[f"{GW}/ipfs/{cid}?format=raw"] = good.replace(b"apache-2.0", b"apache-3.0")
    web.files[f"{GW2}/ipfs/{cid}?format=raw"] = good
    assert run("pull", "acme/demo", "--out", str(env["out"]), "--json") == 0
    data = _json(capsys)
    assert data["manifestSource"] == "gw2.test"
    assert any("does not match the CID" in n for n in data["notes"])


def test_no_gateway_has_manifest_exits_4(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    env["web"].files.clear()
    assert run("pull", "acme/demo") == pull.EXIT_MANIFEST
    assert "no IPFS gateway returned the manifest" in capsys.readouterr().err


def test_invalid_manifest_exits_4(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    bad = json.dumps({"schema": "something/else"}).encode()
    cid = raw_cid(bad)
    env["web"].files[f"{GW}/ipfs/{cid}?format=raw"] = bad
    env["reg"].add("acme/bad", [cid])
    assert run("pull", "acme/bad") == 4
    assert "the manifest is not valid" in capsys.readouterr().err


def test_manifest_with_wrong_readme_exits_4(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    doc = json.loads(env["web"].files[f"{GW}/ipfs/{env['cid']}?format=raw"])
    doc["readme"]["content"] = "tampered"
    raw = json.dumps(doc).encode()
    cid = raw_cid(raw)
    env["web"].files[f"{GW}/ipfs/{cid}?format=raw"] = raw
    env["reg"].add("acme/bad-readme", [cid])
    assert run("pull", "acme/bad-readme") == 4
    assert "README does not match" in capsys.readouterr().err


def test_registry_unreachable_exits_7(env: dict[str, Any], monkeypatch: pytest.MonkeyPatch,
                                      capsys: pytest.CaptureFixture[str]) -> None:
    class Down(FakeRegistry):
        def repo_exists(self, rid: str) -> bool:
            raise regread.RegistryUnavailable("could not reach the Sepolia registry")

    monkeypatch.setattr(pull, "make_registry", lambda args: Down())
    assert run("pull", "acme/demo") == pull.EXIT_REGISTRY


# --- verify -----------------------------------------------------------------------
def test_verify_after_pull(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    assert run("pull", "acme/demo", "--out", str(env["out"])) == 0
    capsys.readouterr()
    assert run("verify", str(env["out"])) == 0
    assert "3 of 3 files match acme/demo version 1" in capsys.readouterr().out


def test_verify_detects_tampering(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    assert run("pull", "acme/demo", "--out", str(env["out"])) == 0
    capsys.readouterr()
    with (env["out"] / "config.json").open("ab") as fh:
        fh.write(b" ")
    assert run("verify", str(env["out"])) == pull.EXIT_MISMATCH
    out = capsys.readouterr().out
    assert "2 of 3 files match" in out and "config.json: content differs" in out
    assert "main:" not in out
    (env["out"] / "model.safetensors").unlink()
    assert run("verify", str(env["out"]), "--json") == 6
    data = _json(capsys)
    assert {f["kind"] for f in data["failures"]} >= {"missing", "sha256-mismatch"}


def test_verify_with_slug_and_no_record(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    folder = env["tmp"] / "mine"
    folder.mkdir()
    assert run("verify", str(folder)) == 1
    assert "--slug" in capsys.readouterr().err
    for name in ("model.safetensors", "config.json", "README.md"):
        (folder / name).write_bytes((env["src"] / name).read_bytes())
    assert run("verify", str(folder), "--slug", "acme/demo@v1", "--json") == 0
    data = _json(capsys)
    assert data["builds"] == ["main", "small"] and data["ok"] is True


def test_verify_proof(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    assert run("pull", "acme/demo", "--out", str(env["out"])) == 0
    capsys.readouterr()
    assert run("verify", str(env["out"]), "--proof") == 0
    out = capsys.readouterr().out
    assert "Block:                  12369259" in out
    assert f"Signed by:              {AUTHOR}" in out
    assert f"Manifest:               {env['cid']}" in out
    assert "on Ethereum Sepolia" in out and "sepolia.etherscan.io/tx/0x" in out
    assert run("verify", str(env["out"]), "--proof", "--json") == 0
    proof = _json(capsys)["proof"]
    assert proof["block"] == 12369259 and proof["signer"] == AUTHOR


def test_verify_mentions_newer_version(env: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:
    assert run("pull", "acme/demo", "--out", str(env["out"])) == 0
    env["reg"].add("acme/demo", [env["cid"], env["cid"]])
    # the record pins the commit hash, which the re-added repo still has at index 0
    capsys.readouterr()
    assert run("verify", str(env["out"])) == 0
    assert "a newer version exists (v2)" in capsys.readouterr().out


# --- unit: sources, paths, refs, IPFS blocks ------------------------------------------
def test_plan_sources_order_and_unusable() -> None:
    shard = {"sources": [
        {"type": "bittorrent-v1", "ref": "magnet:?xt=urn:btih:" + "a" * 40},
        {"type": "https", "ref": f"https://sp.test/public/{PIECE}"},
        {"type": "filecoin", "ref": PIECE},
        {"type": "filecoin", "ref": "bafkzcibother"},
        {"type": "ipfs", "ref": "bafkreiet5yke4muhclkxo224lv77imzbqmmjbhr6apd4ibzd3oshc4zyze"},
        {"type": "https", "ref": "https://mirror.test/x"},
        {"type": "sia", "ref": "sia://x"},
    ]}
    cands, unusable = download.plan_sources(shard, [GW, GW2])
    assert [c.kind for c in cands] == ["https", "filecoin", "ipfs", "ipfs"]
    assert cands[2].url.startswith(GW + "/ipfs/")
    assert len(unusable) == 3
    only, _ = download.plan_sources(shard, [GW], ("ipfs",))
    assert [c.kind for c in only] == ["ipfs"]


def test_safe_target_refuses_escape(tmp_path: Path) -> None:
    with pytest.raises(ValueError):
        download.safe_target(tmp_path, "../x")
    (tmp_path / "link").symlink_to(tmp_path.parent)
    with pytest.raises(ValueError):
        download.safe_target(tmp_path, "link/x")
    assert download.safe_target(tmp_path, "a/b") == (tmp_path / "a" / "b").resolve()


@pytest.mark.parametrize("text, expected", [
    ("acme/demo", ("acme/demo", None)),
    ("acme/demo@v2", ("acme/demo", 2)),
    ("acme/demo@3", ("acme/demo", 3)),
    ("acme/demo@V10", ("acme/demo", 10)),
])
def test_parse_ref(text: str, expected: tuple[str, int | None]) -> None:
    assert regread.parse_ref(text) == expected


@pytest.mark.parametrize("bad", ["", "a@v0", "a@vx", "a@-1"])
def test_parse_ref_rejects(bad: str) -> None:
    with pytest.raises(ValueError):
        regread.parse_ref(bad)


def test_rpc_urls_order(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("TESSERA_RPC_URL", "https://a.test, https://b.test")
    monkeypatch.delenv("MODELHUB_RPC_URL", raising=False)
    urls = regread.rpc_urls(["https://cli.test"])
    assert urls[:3] == ["https://cli.test", "https://a.test", "https://b.test"]
    assert urls[3:] == list(regread.DEFAULT_RPC_URLS)
    with pytest.raises(ValueError):
        regread.rpc_urls(["ws://x"])


def test_web3_registry_falls_back_between_endpoints(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[str] = []

    class Fn:
        def __init__(self, value: Any) -> None:
            self.value = value

        def call(self) -> Any:
            return self.value

    class Contract:
        def get_function_by_name(self, name: str) -> Any:
            return lambda *p: Fn(3 if name == "commitCount" else True)

    def connect(self: regread.Web3Registry, url: str) -> tuple[Any, Any]:
        calls.append(url)
        if "bad" in url:
            raise ConnectionError("down")
        return object(), Contract()

    monkeypatch.setattr(regread.Web3Registry, "_connect", connect)
    reg = regread.Web3Registry(["https://bad.test", "https://good.test"], FakeRegistry.address)
    assert reg.commit_count("0x" + "11" * 32) == 3
    assert reg.repo_exists("0x" + "11" * 32) is True
    assert calls == ["https://bad.test", "https://good.test"]  # connected once to the good one
    assert reg.endpoint == "https://good.test"
    only_bad = regread.Web3Registry(["https://bad.test"], FakeRegistry.address)
    with pytest.raises(regread.RegistryUnavailable, match="--rpc-url"):
        only_bad.commit_count("0x" + "11" * 32)


def _cid(codec: int, block: bytes) -> str:
    binary = bytes([1, codec, 0x12, 0x20]) + hashlib.sha256(block).digest()
    return "b" + base64.b32encode(binary).decode().rstrip("=").lower()


def _pb_field(number: int, payload: bytes) -> bytes:
    def varint(n: int) -> bytes:
        out = bytearray()
        while True:
            b = n & 0x7F
            n >>= 7
            out.append(b | (0x80 if n else 0))
            if not n:
                return bytes(out)
    return varint(number << 3 | 2) + varint(len(payload)) + payload


def test_fetch_dag_pb_file_checks_every_block() -> None:
    from multiformats import CID

    leaves = [b"hello ", b"world"]
    web = FakeWeb()
    links = b""
    for leaf in leaves:
        cid = _cid(0x55, leaf)
        web.files[f"{GW}/ipfs/{cid}?format=raw"] = leaf
        links += _pb_field(2, _pb_field(1, bytes(CID.decode(cid))))
    unixfs = b"\x08\x02"  # Type = File
    root = links + _pb_field(1, unixfs)
    root_cid = _cid(0x70, root)
    web.files[f"{GW}/ipfs/{root_cid}?format=raw"] = root
    assert ipfs.fetch_cid(web, GW, root_cid) == b"hello world"
    web.files[f"{GW}/ipfs/{_cid(0x55, leaves[1])}?format=raw"] = b"WORLD"
    with pytest.raises(Exception, match="does not match the CID"):
        ipfs.fetch_cid(web, GW, root_cid)


def test_gateways_list(monkeypatch: pytest.MonkeyPatch) -> None:
    assert ipfs.gateways(["http://127.0.0.1:8080/ipfs/"], None)[0] == "http://127.0.0.1:8080"
    assert ipfs.gateways(None, None) == list(ipfs.DEFAULT_GATEWAYS)
    assert ipfs.gateways(None, "https://a.test,https://b.test") == ["https://a.test", "https://b.test"]
    with pytest.raises(ValueError):
        ipfs.gateways(["ftp://x"], None)


def test_parse_manifest_document_rejects_duplicates() -> None:
    with pytest.raises(ipfs.ManifestUnavailable):
        ipfs.parse_manifest_document(b'{"schema": 1, "schema": 2}')


def test_help_groups(capsys: pytest.CaptureFixture[str]) -> None:
    assert run("--help") == 0
    out = capsys.readouterr().out
    assert out.index("Download:") < out.index("pull") < out.index("Publish:") < out.index("Archive:")
    assert "Coming soon: init, publish" in out
    assert run("--version") == 0
    assert capsys.readouterr().out.startswith("tessera ")
