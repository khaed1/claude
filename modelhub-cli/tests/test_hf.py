"""Offline tests for ``hf import`` against a fake Hugging Face API."""

from __future__ import annotations

import hashlib
import io
import json
from contextlib import redirect_stdout
from pathlib import Path
from typing import Any

import pytest

from modelhub_cli import cli
from modelhub_cli import hf
from modelhub_cli import manifest as mf

COMMIT = "12fd25f77366fa6b3b4b768ec3050bf629380bac"
FILES = {
    "model.safetensors": bytes(i % 251 for i in range(70000)),
    "pytorch_model.bin": b"duplicate weights",
    "config.json": b'{"hidden": 1}',
    "tokenizer.json": b'{"vocab": {}}',
    "LICENSE": b"Apache License 2.0",
    "README.md": b"# Tiny\n",
    ".gitattributes": b"*.safetensors filter=lfs\n",
    "onnx/model.onnx": b"onnx weights",
}
LFS = {"model.safetensors", "onnx/model.onnx"}


def blob_id(data: bytes) -> str:
    return hashlib.sha1(b"blob %d\x00" % len(data) + data).hexdigest()


def sibling(path: str, data: bytes) -> dict[str, Any]:
    entry: dict[str, Any] = {"rfilename": path, "blobId": blob_id(data), "size": len(data)}
    if path in LFS:
        entry["lfs"] = {"sha256": hashlib.sha256(data).hexdigest(), "size": len(data), "pointerSize": 134}
    return entry


class FakeResponse:
    def __init__(self, status: int, body: Any = None, data: bytes = b"") -> None:
        self.status_code = status
        self._body = body
        self._data = data

    def json(self) -> Any:
        return self._body

    def iter_content(self, chunk_size: int) -> Any:
        for i in range(0, len(self._data), 7):
            yield self._data[i:i + 7]

    def close(self) -> None:
        pass


class FakeHub:
    def __init__(self, files: dict[str, bytes], info: dict[str, Any] | None = None) -> None:
        self.files = dict(files)
        self.served = dict(files)  # what downloads return (tamper here)
        self.info = {
            "sha": COMMIT,
            "cardData": {"license": "apache-2.0"},
            "tags": ["license:apache-2.0"],
            "gated": False,
            "private": False,
            "siblings": [sibling(p, d) for p, d in files.items()],
            **(info or {}),
        }
        self.calls: list[tuple[str, dict[str, Any]]] = []

    def get(self, url: str, **kwargs: Any) -> FakeResponse:
        self.calls.append((url, kwargs))
        prefix = "https://huggingface.co/"
        assert url.startswith(prefix)
        rest = url[len(prefix):]
        if rest.startswith("api/models/"):
            return FakeResponse(200, self.info)
        repo_rev, _, path = rest.partition("/resolve/")
        commit, _, path = path.partition("/")
        assert commit == COMMIT, "downloads must use the resolved commit"
        if path not in self.served:
            return FakeResponse(404)
        return FakeResponse(200, data=self.served[path])


@pytest.fixture
def hub(monkeypatch: pytest.MonkeyPatch) -> FakeHub:
    fake = FakeHub(FILES)
    monkeypatch.setattr(hf, "_session", lambda: fake)
    monkeypatch.delenv("HF_TOKEN", raising=False)
    monkeypatch.delenv("HF_ENDPOINT", raising=False)
    return fake


def run(argv: list[str]) -> tuple[int, dict[str, Any]]:
    out = io.StringIO()
    with redirect_stdout(out):
        code = cli.main(argv)
    text = out.getvalue().strip()
    return code, (json.loads(text) if text else {})


def test_parse_repo() -> None:
    assert hf.parse_repo("Qwen/Qwen2.5-0.5B") == ("Qwen/Qwen2.5-0.5B", "main")
    assert hf.parse_repo("a/b@v1.0") == ("a/b", "v1.0")
    for bad in ["noslash", "a/b/c", "../x", "a/..", "a/b@", "a/b@../x", "a/b c"]:
        if bad == "a/b@":
            assert hf.parse_repo(bad) == ("a/b", "main")
            continue
        with pytest.raises(ValueError):
            hf.parse_repo(bad)


@pytest.mark.parametrize(("info", "expected"), [
    ({"cardData": {"license": "MIT"}}, "mit"),
    ({"cardData": {"license": ["apache-2.0"]}}, "apache-2.0"),
    ({"cardData": {}, "tags": ["license:llama3.1"]}, "llama3.1"),
    ({"cardData": {"license": "other", "license_name": "Qwen-Research"}}, "other:qwen-research"),
    ({"cardData": {"license": ["mit", "apache-2.0"]}, "tags": []}, "unknown"),
    ({}, "unknown"),
])
def test_license_of(info: dict[str, Any], expected: str) -> None:
    assert hf.license_of(info) == expected


def test_select_files_drops_duplicates_and_readme() -> None:
    sib = [sibling(p, d) for p, d in FILES.items()]
    files, readme = hf.select_files(sib, exclude=["onnx/*"])
    assert [f["path"] for f in files] == ["LICENSE", "config.json", "model.safetensors", "tokenizer.json"]
    assert readme is not None and readme["path"] == "README.md"
    kept, _ = hf.select_files(sib, keep_all_formats=True, include=["*.bin", "*.safetensors"])
    assert [f["path"] for f in kept] == ["model.safetensors", "pytorch_model.bin"]


def test_select_files_drops_consolidated_next_to_hf_shards() -> None:
    sib = [sibling(p, b"x") for p in ["consolidated.safetensors", "model-00001-of-00002.safetensors",
                                      "model-00002-of-00002.safetensors", "params.json"]]
    assert [f["path"] for f in hf.select_files(sib)[0]] == [
        "model-00001-of-00002.safetensors", "model-00002-of-00002.safetensors", "params.json"]
    only = [sibling("consolidated.safetensors", b"x")]
    assert [f["path"] for f in hf.select_files(only)[0]] == ["consolidated.safetensors"]


def test_select_files_rejects_unverifiable_or_unsafe() -> None:
    with pytest.raises(ValueError, match="cannot be verified"):
        hf.select_files([{"rfilename": "a.json", "size": 1}])
    with pytest.raises(ValueError):
        hf.select_files([{"rfilename": "../a.json", "size": 1, "blobId": "0" * 40}])
    with pytest.raises(ValueError, match="no size"):
        hf.select_files([{"rfilename": "a.json", "blobId": "0" * 40}])


def test_plan_builds_gguf_repo() -> None:
    entries = [
        {"path": p, "size": s, "sha256": None, "blobId": "0" * 40}
        for p, s in [
            ("LICENSE", 10), ("model-Q4_K_M.gguf", 100), ("model-IQ2_XS.gguf", 50),
            ("big-f16-00001-of-00002.gguf", 10), ("big-f16-00002-of-00002.gguf", 10),
        ]
    ]
    builds = hf.plan_builds(entries)
    summary = [(b["id"], b.get("quantization"), [f["path"] for f in b["files"]]) for b in builds]
    assert summary == [
        ("big-f16", "F16", ["big-f16-00001-of-00002.gguf", "big-f16-00002-of-00002.gguf", "LICENSE"]),
        ("model-iq2_xs", "IQ2_XS", ["model-IQ2_XS.gguf", "LICENSE"]),
        ("model-q4_k_m", "Q4_K_M", ["model-Q4_K_M.gguf", "LICENSE"]),
    ]


def test_plan_builds_mixed_and_small_only() -> None:
    entries = [{"path": p, "size": 10, "sha256": None, "blobId": "0" * 40}
               for p in ["config.json", "model.safetensors", "x.Q8_0.gguf"]]
    builds = hf.plan_builds(entries)
    assert [(b["id"], b["format"]) for b in builds] == [("main", "safetensors"), ("x.q8_0", "gguf")]
    assert [f["path"] for f in builds[0]["files"]] == ["model.safetensors", "config.json"]
    small = hf.plan_builds([{"path": "notes.txt", "size": 3, "sha256": None, "blobId": "0" * 40}])
    assert small[0]["format"] == "files"


def test_preview_downloads_nothing(hub: FakeHub, tmp_path: Path) -> None:
    code, out = run(["hf", "import", "Acme/Tiny", "--exclude", "onnx/*"])
    assert code == 0 and out["downloaded"] is False
    assert out["commit"] == COMMIT and out["slug"] == "archive/acme/tiny" and out["license"] == "apache-2.0"
    assert out["source"] == f"https://huggingface.co/Acme/Tiny/tree/{COMMIT}"
    assert all("/resolve/" not in url for url, _ in hub.calls)


def test_download_verifies_and_writes_manifest(hub: FakeHub, tmp_path: Path) -> None:
    root, target = tmp_path / "model", tmp_path / "m.json"
    argv = ["hf", "import", "Acme/Tiny", "--exclude", "onnx/*", "--download",
            "--out-dir", str(root), "--manifest-out", str(target)]
    code, out = run(argv)
    assert code == 0 and out["downloaded"] is True and out["fetched"] == 5 and out["kept"] == 0
    assert out["hfSha256Matched"] == 1 and out["blobIdMatched"] == 4
    doc = json.loads(target.read_text())
    mf.validate_manifest(doc)
    assert mf.verify_manifest(doc, root)["ok"] is True
    assert doc["name"] == "archive/acme/tiny" and doc["license"] == "apache-2.0"
    assert doc["links"] == [{"rel": "source", "href": out["source"]}]
    assert doc["readme"]["uri"] == "README.md"
    assert [s["path"] for s in doc["builds"][0]["shards"]] == ["model.safetensors", "LICENSE", "config.json",
                                                               "tokenizer.json"]
    # Second run keeps every verified file and gives the same manifest.
    first = target.read_bytes()
    code, again = run(argv)
    assert code == 0 and again["kept"] == 5 and again["fetched"] == 0 and target.read_bytes() == first


def test_tampered_download_is_deleted(hub: FakeHub, tmp_path: Path) -> None:
    hub.served["config.json"] = b'{"hidden": 2}'
    root = tmp_path / "model"
    code, _ = run(["hf", "import", "Acme/Tiny", "--exclude", "onnx/*", "--download",
                   "--out-dir", str(root), "--manifest-out", str(tmp_path / "m.json")])
    assert code != 0
    assert not (root / "config.json").exists() and not (root / "config.json.part").exists()
    assert not (tmp_path / "m.json").exists()


def test_changed_local_file_is_redownloaded(hub: FakeHub, tmp_path: Path) -> None:
    root = tmp_path / "model"
    root.mkdir()
    (root / "config.json").write_bytes(b"stale")
    code, out = run(["hf", "import", "Acme/Tiny", "--exclude", "onnx/*", "--download",
                     "--out-dir", str(root), "--manifest-out", str(tmp_path / "m.json")])
    assert code == 0 and out["kept"] == 0
    assert (root / "config.json").read_bytes() == FILES["config.json"]


def test_oversized_stream_is_refused(hub: FakeHub, tmp_path: Path) -> None:
    hub.served["LICENSE"] = FILES["LICENSE"] + b"extra"
    code, _ = run(["hf", "import", "Acme/Tiny", "--exclude", "onnx/*", "--download",
                   "--out-dir", str(tmp_path / "m"), "--manifest-out", str(tmp_path / "m.json")])
    assert code != 0 and not (tmp_path / "m" / "LICENSE.part").exists()


@pytest.mark.parametrize(("info", "args", "ok"), [
    ({"cardData": {"license": "cc-by-nc-4.0"}, "tags": []}, [], False),
    ({"cardData": {"license": "cc-by-nc-4.0"}, "tags": []}, ["--allow-license", "cc-by-nc-4.0"], True),
    ({"cardData": {"license": "other", "license_name": "x"}, "tags": []}, [], False),
    ({"cardData": {"license": "other", "license_name": "x"}, "tags": []}, ["--allow-license", "other"], True),
    ({"cardData": {}, "tags": []}, [], False),
    ({"private": True}, [], False),
    ({"disabled": True}, [], False),
])
def test_policy(monkeypatch: pytest.MonkeyPatch, info: dict[str, Any], args: list[str], ok: bool) -> None:
    fake = FakeHub(FILES, info)
    monkeypatch.setattr(hf, "_session", lambda: fake)
    code, _ = run(["hf", "import", "Acme/Tiny", *args])
    assert (code == 0) is ok


@pytest.mark.parametrize("args", [
    ["--slug", "acme/tiny"],               # the original owner's name
    ["--max-bytes", "100"],
    ["--download"],                         # needs --out-dir and --manifest-out
    ["--endpoint", "http://huggingface.co"],
])
def test_refusals(hub: FakeHub, args: list[str]) -> None:
    code, _ = run(["hf", "import", "Acme/Tiny", *args])
    assert code != 0


def test_manifest_out_inside_out_dir_refused(hub: FakeHub, tmp_path: Path) -> None:
    code, _ = run(["hf", "import", "Acme/Tiny", "--download", "--out-dir", str(tmp_path),
                   "--manifest-out", str(tmp_path / "m.json")])
    assert code != 0


def test_http_errors(monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]) -> None:
    class Gated:
        def get(self, url: str, **kwargs: Any) -> FakeResponse:
            return FakeResponse(401)

    monkeypatch.setattr(hf, "_session", lambda: Gated())
    monkeypatch.setenv("HF_TOKEN", "hf_secret_value")
    code, _ = run(["hf", "import", "Acme/Tiny"])
    err = capsys.readouterr().err
    assert code != 0 and "HF_TOKEN" in err and "hf_secret_value" not in err


def test_token_is_sent_only_as_header(hub: FakeHub, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("HF_TOKEN", "hf_secret_value")
    run(["hf", "import", "Acme/Tiny"])
    url, kwargs = hub.calls[0]
    assert kwargs["headers"] == {"Authorization": "Bearer hf_secret_value"}
    assert "hf_secret_value" not in url
