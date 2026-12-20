"""Offline tests for ``filecoin upload``. The Node bridge is replaced by a fake.

The fake result has the shape the real bridge returned in a Calibration upload
(PieceCID, two copies with retrieval URLs), so the manifest update is tested on
realistic data without a network or Node.
"""

from __future__ import annotations

import io
import json
import shutil
import subprocess
from contextlib import redirect_stdout
from pathlib import Path
from typing import Any

import pytest

from modelhub_cli import cli
from modelhub_cli import filecoin as fc
from modelhub_cli import manifest as mf

PIECE = "bafkzcibeydkqgdot4pkhcdodup25fy4pxjcckdrwwvdwfyo7trpywa37xapjuc4ug4"
PIECE_B = "bafkzcibdybhayyszthwvxhp56peylcobowxbpxljx6nxypx2bbaebv62p567j2aq"
PAYER = "0x4b91078b2374c956A65F7Af0999CaE0a935E6821"


@pytest.fixture
def model(tmp_path: Path) -> Path:
    root = tmp_path / "model"
    (root / "sub").mkdir(parents=True)
    (root / "w.gguf").write_bytes(bytes(i % 251 for i in range(20000)))
    (root / "sub" / "b.bin").write_bytes(bytes((i * 13) % 256 for i in range(6000)))
    return root


@pytest.fixture
def manifest_file(model: Path, tmp_path: Path) -> Path:
    spec = {
        "name": "acme/fc-test",
        "license": "apache-2.0",
        "builds": [
            {"id": "w", "format": "gguf", "shards": [{"path": "w.gguf", "sources": [
                {"type": "bittorrent-v1", "ref": "magnet:?xt=urn:btih:" + "1" * 40},
                {"type": "filecoin", "ref": PIECE},
            ]}]},
            {"id": "m", "format": "bin", "shards": [{"path": "sub/b.bin"}]},
        ],
    }
    doc = mf.build_manifest(model, slug="acme/fc-test", spec=spec)
    path = tmp_path / "manifest.json"
    path.write_bytes(mf._encode_manifest(doc))
    return path


def result_for(label: str, piece: str) -> dict[str, Any]:
    return {
        "label": label,
        "pieceCid": piece,
        "size": 1,
        "complete": True,
        "requestedCopies": 2,
        "copies": [
            {"providerId": "9", "dataSetId": "1", "pieceId": "0", "role": "primary",
             "retrievalUrl": f"https://calib.ezpdpz.net/public/{piece}"},
            {"providerId": "2", "dataSetId": "2", "pieceId": "0", "role": "secondary",
             "retrievalUrl": f"http://plain.example/public/{piece}"},
        ],
        "failedAttempts": [],
    }


def run(argv: list[str]) -> tuple[int, dict[str, Any]]:
    out = io.StringIO()
    with redirect_stdout(out):
        code = cli.main(argv)
    text = out.getvalue().strip()
    if not text:
        return code, {}
    return code, json.JSONDecoder().raw_decode(text)[0]


@pytest.fixture
def env(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> Path:
    synapse = tmp_path / "synapse"
    (synapse / "node_modules" / "@filoz" / "synapse-sdk").mkdir(parents=True)
    (synapse / "node_modules" / "@filoz" / "synapse-sdk" / "package.json").write_text("{}")
    monkeypatch.setenv("MODELHUB_SYNAPSE_DIR", str(synapse))
    monkeypatch.setenv("MODELHUB_FILECOIN_RPC_URL", "http://127.0.0.1:8546")
    monkeypatch.setenv("MODELHUB_FROM", PAYER)
    return synapse


def fake_bridge(monkeypatch: pytest.MonkeyPatch, code: int, result: dict[str, Any]) -> list[dict[str, Any]]:
    jobs: list[dict[str, Any]] = []

    def bridge(job: dict[str, Any], synapse_dir: Path) -> tuple[int, dict[str, Any]]:
        jobs.append(job)
        return code, result

    monkeypatch.setattr(fc, "run_bridge", bridge)
    return jobs


def test_preview_is_offline_and_verifies(manifest_file: Path, model: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(fc, "run_bridge", lambda *a: pytest.fail("preview must not run the bridge"))
    code, out = run(["filecoin", "upload", str(manifest_file), str(model)])
    assert code == 0 and out["sent"] is False and out["chainId"] == 314159
    assert [s["label"] for s in out["shards"]] == ["w/w.gguf", "m/sub/b.bin"]
    assert out["totalBytes"] == 26000


def test_changed_shard_is_refused(manifest_file: Path, model: Path) -> None:
    (model / "w.gguf").write_bytes(b"x" * 20000)
    code, _ = run(["filecoin", "upload", str(manifest_file), str(model)])
    assert code != 0


def test_plan_errors(manifest_file: Path, model: Path) -> None:
    doc = json.loads(manifest_file.read_text())
    with pytest.raises(ValueError, match="unknown build"):
        fc.plan_upload(doc, model, ["nope"])
    assert [p["label"] for p in fc.plan_upload(doc, model, ["m"])] == ["m/sub/b.bin"]
    (model / "sub" / "b.bin").unlink()
    with pytest.raises(ValueError, match="missing"):
        fc.plan_upload(doc, model, ["m"])


def test_apply_results_adds_and_dedupes(manifest_file: Path, model: Path) -> None:
    doc = json.loads(manifest_file.read_text())
    plan = fc.plan_upload(doc, model, None)
    files = [result_for("w/w.gguf", PIECE), result_for("m/sub/b.bin", PIECE_B)]
    updated = fc.apply_results(doc, plan, files, https_mirrors=True)
    w = updated["builds"][0]["shards"][0]["sources"]
    assert w == [
        {"type": "bittorrent-v1", "ref": "magnet:?xt=urn:btih:" + "1" * 40},
        {"type": "filecoin", "ref": PIECE},
        {"type": "https", "ref": f"https://calib.ezpdpz.net/public/{PIECE}"},
    ]  # existing filecoin ref not duplicated; the http:// mirror is dropped
    plain = fc.apply_results(doc, plan, files, https_mirrors=False)
    assert plain["builds"][1]["shards"][0]["sources"] == [{"type": "filecoin", "ref": PIECE_B}]
    assert doc["builds"][1]["shards"][0]["sources"] == []  # input untouched


@pytest.mark.parametrize("bad", [
    {"pieceCid": "bafkreiabc"}, {"pieceCid": None}, {"label": "other"},
])
def test_apply_results_rejects_bad_bridge_output(manifest_file: Path, model: Path, bad: dict[str, Any]) -> None:
    doc = json.loads(manifest_file.read_text())
    plan = fc.plan_upload(doc, model, ["m"])
    with pytest.raises(ValueError):
        fc.apply_results(doc, plan, [{**result_for("m/sub/b.bin", PIECE_B), **bad}], https_mirrors=False)
    with pytest.raises(ValueError, match="number of files"):
        fc.apply_results(doc, plan, [], https_mirrors=False)


def test_send_writes_manifest(manifest_file: Path, model: Path, tmp_path: Path, env: Path,
                              monkeypatch: pytest.MonkeyPatch) -> None:
    jobs = fake_bridge(monkeypatch, 0, {"ok": True, "payer": PAYER, "fundingTx": None,
                                        "files": [result_for("m/sub/b.bin", PIECE_B)]})
    target = tmp_path / "out.json"
    code, out = run(["filecoin", "upload", str(manifest_file), str(model), "--build", "m", "--send",
                     "--copies", "3", "--write-manifest", str(target)])
    assert code == 0 and out["ok"] is True and out["sent"] is True
    job = jobs[0]
    assert job["parallel"] == 4
    assert job["from"] == PAYER and job["copies"] == 3 and job["fund"] is False and job["network"] == "calibration"
    assert [f["label"] for f in job["files"]] == ["m/sub/b.bin"]
    assert Path(job["files"][0]["path"]).is_absolute()
    written = json.loads(target.read_text())
    mf.validate_manifest(written)
    assert mf.verify_manifest(written, model)["ok"] is True
    assert written["builds"][1]["shards"][0]["sources"] == [{"type": "filecoin", "ref": PIECE_B}]


def test_funding_needed_stops(manifest_file: Path, model: Path, env: Path, monkeypatch: pytest.MonkeyPatch,
                              capsys: pytest.CaptureFixture[str]) -> None:
    fake_bridge(monkeypatch, 3, {"ok": False, "reason": "funding-needed",
                                 "funding": {"depositUSDFCBaseUnits": "1240667578801516000",
                                             "includesApproval": True}})
    code, out = run(["filecoin", "upload", str(manifest_file), str(model), "--send"])
    assert code != 0 and out["sent"] is False
    err = capsys.readouterr().err
    assert "1.240667578801516 USDFC" in err and "--fund" in err and "approval" in err


def test_incomplete_upload_does_not_write_manifest(manifest_file: Path, model: Path, tmp_path: Path, env: Path,
                                                   monkeypatch: pytest.MonkeyPatch) -> None:
    partial = {**result_for("m/sub/b.bin", PIECE_B), "complete": False}
    fake_bridge(monkeypatch, 0, {"ok": True, "files": [partial]})
    target = tmp_path / "out.json"
    code, out = run(["filecoin", "upload", str(manifest_file), str(model), "--build", "m", "--send",
                     "--write-manifest", str(target)])
    assert code == 1 and out["ok"] is False and out["incomplete"] == ["m/sub/b.bin"]
    assert not target.exists()


def test_bridge_error_is_reported(manifest_file: Path, model: Path, env: Path, monkeypatch: pytest.MonkeyPatch,
                                  capsys: pytest.CaptureFixture[str]) -> None:
    fake_bridge(monkeypatch, 1, {"ok": False, "reason": "error", "error": "boom"})
    code, _ = run(["filecoin", "upload", str(manifest_file), str(model), "--send"])
    assert code != 0 and "boom" in capsys.readouterr().err


@pytest.mark.parametrize(("unset", "flag_args"), [
    ("MODELHUB_FROM", []), ("MODELHUB_FILECOIN_RPC_URL", []), ("MODELHUB_SYNAPSE_DIR", []),
    (None, ["--rpc-url", "ftp://x"]), (None, ["--from", "0x1234"]), (None, ["--copies", "0"]),
    (None, ["--parallel", "0"]), (None, ["--parallel", "17"]),
    (None, ["--dry-run"]),
])
def test_send_preconditions(manifest_file: Path, model: Path, env: Path, monkeypatch: pytest.MonkeyPatch,
                            unset: str | None, flag_args: list[str]) -> None:
    fake_bridge(monkeypatch, 0, {"ok": True, "files": []})
    if unset:
        monkeypatch.delenv(unset)
    code, _ = run(["filecoin", "upload", str(manifest_file), str(model), "--send", *flag_args])
    assert code != 0


def test_usdfc_formatting() -> None:
    assert fc._usdfc("1516187040") == "0.00000000151618704"
    assert fc._usdfc(10**18) == "1"
    assert fc._usdfc("x") == "an unknown amount of"


def test_bridge_script_is_shipped_and_parses() -> None:
    from importlib import resources

    script = resources.files("modelhub_cli").joinpath("js", fc.BRIDGE)
    text = script.read_text(encoding="utf-8")
    assert "@filoz/synapse-sdk" in text and "privateKey" not in text
    node = shutil.which("node")
    if node is None:
        pytest.skip("node not installed")
    with resources.as_file(script) as path:
        proc = subprocess.run([node, "--check", str(path)], capture_output=True, check=False)
    assert proc.returncode == 0, proc.stderr


def test_shards_below_piece_size_are_skipped(model: Path, tmp_path: Path, env: Path,
                                             monkeypatch: pytest.MonkeyPatch,
                                             capsys: pytest.CaptureFixture[str]) -> None:
    (model / "tiny.json").write_bytes(b'{"max_seq_length": 256}')  # 23 bytes, below 127
    spec = {"name": "acme/fc-tiny", "license": "apache-2.0", "builds": [
        {"id": "main", "format": "gguf", "shards": [{"path": "w.gguf"}, {"path": "tiny.json"}]}]}
    path = tmp_path / "tiny.manifest.json"
    path.write_bytes(mf._encode_manifest(mf.build_manifest(model, slug="acme/fc-tiny", spec=spec)))
    doc = json.loads(path.read_text())
    skipped: list[str] = []
    assert [p["label"] for p in fc.plan_upload(doc, model, None, skipped)] == ["main/w.gguf"]
    assert skipped == ["main/tiny.json"]
    (model / "tiny.json").write_bytes(b'{"max_seq_length": 512}')  # still checked against the manifest
    with pytest.raises(ValueError, match="sha256 differs"):
        fc.plan_upload(doc, model, None, [])
    (model / "tiny.json").write_bytes(b'{"max_seq_length": 256}')
    jobs = fake_bridge(monkeypatch, 0, {"ok": True, "payer": PAYER, "files": [result_for("main/w.gguf", PIECE)]})
    out_manifest = tmp_path / "tiny.fc.json"
    code, out = run(["filecoin", "upload", str(path), str(model), "--send", "--write-manifest", str(out_manifest)])
    assert code == 0 and out["skippedTooSmall"] == ["main/tiny.json"]
    assert [f["label"] for f in jobs[0]["files"]] == ["main/w.gguf"]
    assert "smaller than a Filecoin piece" in capsys.readouterr().err
    written = json.loads(out_manifest.read_text())
    tiny = written["builds"][0]["shards"][1]
    assert tiny["path"] == "tiny.json" and tiny["sources"] == []
