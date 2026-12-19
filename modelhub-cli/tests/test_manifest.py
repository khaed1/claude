"""Offline tests for modelhub_cli.manifest (build, verify, validation, argparse)."""

from __future__ import annotations

import argparse
import copy
import hashlib
import json
import socket
from pathlib import Path
from typing import Any

import pytest

from modelhub_cli import manifest as mf
from modelhub_cli.manifest import (
    MAX_MANIFEST_BYTES,
    MAX_SHARDS_PER_BUILD,
    SCHEMA,
    build_manifest,
    register,
    validate_manifest,
    verify_manifest,
)

HASH_A = "0x" + "ab" * 32
IH_V1 = "c" * 40
IH_V2 = "d" * 64


@pytest.fixture(autouse=True)
def _no_network(monkeypatch: pytest.MonkeyPatch) -> None:
    """Every test runs offline: any socket use is a test failure."""

    def refuse(*_args: object, **_kwargs: object) -> None:
        raise AssertionError("manifest code must not open network sockets")

    monkeypatch.setattr(socket, "socket", refuse)
    monkeypatch.setattr(socket, "create_connection", refuse)


# --- helpers ----------------------------------------------------------------
def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="modelhub-cli", allow_abbrev=False)
    sub = parser.add_subparsers(dest="command", required=True)
    register(sub)
    return parser


def _invoke(capsys: pytest.CaptureFixture[str], *argv: str) -> tuple[int, Any]:
    args = _parser().parse_args(list(argv))
    rc = args.handler(args)
    out = capsys.readouterr().out
    return rc, json.loads(out)


def _model_dir(base: Path, name: str = "demo-model") -> Path:
    model = base / name
    model.mkdir()
    (model / "demo-q4_k_m-00001-of-00002.gguf").write_bytes(b"A" * 1000)
    (model / "demo-q4_k_m-00002-of-00002.gguf").write_bytes(b"B" * 500)
    (model / "demo-q8_0.gguf").write_bytes(b"C" * 2048)
    (model / "README.md").write_text("# demo\n", encoding="utf-8")
    return model


def _write_json(path: Path, obj: object) -> Path:
    path.write_text(json.dumps(obj), encoding="utf-8")
    return path


def _spec(**overrides: Any) -> dict[str, Any]:
    spec: dict[str, Any] = {
        "name": "demo-model",
        "license": "apache-2.0",
        "links": [{"rel": "homepage", "href": "https://example.invalid/demo"}],
        "hardware": {"minRamGb": 16, "minVramGb": 8, "accelerators": ["cuda", "metal"], "notes": "q4 fits"},
        "builds": [
            {
                "id": "q4-k-m",
                "format": "gguf",
                "quantization": "Q4_K_M",
                "bittorrent": {"infoHash": IH_V1, "infoHashV2": IH_V2},
                "shards": [
                    {
                        "path": "demo-q4_k_m-00001-of-00002.gguf",
                        "sources": [
                            {"type": "ipfs", "ref": "ipfs://bafkreihdwdcefgh4dqkjv67uzcmw7ojee6xedzdetojuzjevtenxquvyku"},
                            {"type": "custom-mirror", "ref": "mirror:opaque-7"},
                        ],
                    },
                    {"path": "demo-q4_k_m-00002-of-00002.gguf"},
                ],
            },
            {
                "id": "q8-0",
                "format": "gguf",
                "quantization": "Q8_0",
                "shards": [
                    {
                        "path": "demo-q8_0.gguf",
                        "sources": [{"type": "https", "ref": "https://example.invalid/q8.gguf"}],
                    }
                ],
            },
        ],
    }
    spec.update(overrides)
    return spec


def _build(capsys: pytest.CaptureFixture[str], model: Path, out: Path, *extra: str) -> dict[str, Any]:
    rc, result = _invoke(capsys, "manifest", "build", str(model), "--out", str(out), *extra)
    assert rc == 0
    return result


def _manifest(out: Path) -> dict[str, Any]:
    return json.loads(out.read_text(encoding="utf-8"))


def _minimal() -> dict[str, Any]:
    return {
        "schema": SCHEMA,
        "name": "demo-model",
        "license": "mit",
        "links": [],
        "hardware": {"minRamGb": None, "minVramGb": None, "accelerators": [], "notes": ""},
        "builds": [
            {
                "id": "only",
                "format": "gguf",
                "sizeBytes": 3,
                "sha256": hashlib.sha256(b"abc").hexdigest(),
                "shards": [
                    {
                        "index": 0,
                        "path": "m.gguf",
                        "sizeBytes": 3,
                        "sha256": hashlib.sha256(b"abc").hexdigest(),
                        "sources": [],
                    }
                ],
            }
        ],
    }


# --- round trips, repeatability, auto discovery -----------------------------
def test_auto_build_round_trip_verifies(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    out = tmp_path / "manifest.json"
    result = _build(capsys, model, out)
    assert result["ok"] is True and result["name"] == "demo-model"
    doc = _manifest(out)
    assert doc["schema"] == SCHEMA
    assert [b["id"] for b in doc["builds"]] == [
        "demo-q4_k_m-00001-of-00002.gguf",
        "demo-q4_k_m-00002-of-00002.gguf",
        "demo-q8_0.gguf",
    ]
    assert doc["readme"] == {"uri": "README.md", "sha256": hashlib.sha256(b"# demo\n").hexdigest()}
    assert doc["builds"][0]["sizeBytes"] == 1000
    assert doc["builds"][0]["sha256"] == hashlib.sha256(b"A" * 1000).hexdigest()
    rc, report = _invoke(capsys, "manifest", "verify", str(out), str(model))
    assert rc == 0 and report["ok"] is True and report["failures"] == []
    assert report["checked"] == {"builds": 3, "shards": 3, "bytes": 3548}


def test_build_is_repeatable(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    first, second = tmp_path / "a.json", tmp_path / "b.json"
    _build(capsys, model, first)
    _build(capsys, model, second)
    assert first.read_bytes() == second.read_bytes()
    assert first.read_bytes().endswith(b"}\n")
    first.read_bytes().decode("utf-8")


def test_rebuild_over_existing_output_replaces_it(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    out = tmp_path / "manifest.json"
    out.write_text("stale", encoding="utf-8")
    _build(capsys, model, out)
    assert _manifest(out)["schema"] == SCHEMA
    assert not list(tmp_path.glob(".manifest.json.*.tmp"))


def test_output_and_spec_inside_model_dir_are_excluded(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    (model / ".git").mkdir()
    (model / ".git" / "HEAD").write_text("ref: refs/heads/main\n", encoding="utf-8")
    spec_path = _write_json(model / "spec.json", {"license": "mit"})
    out = model / "manifest.json"
    _build(capsys, model, out, "--spec", str(spec_path))
    names = [b["shards"][0]["path"] for b in _manifest(out)["builds"]]
    assert names == [
        "demo-q4_k_m-00001-of-00002.gguf",
        "demo-q4_k_m-00002-of-00002.gguf",
        "demo-q8_0.gguf",
    ]
    rc, report = _invoke(capsys, "manifest", "verify", str(out), str(model))
    assert rc == 0 and report["ok"]


def test_rebuild_with_output_already_present_still_excludes_it(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    model = _model_dir(tmp_path)
    out = model / "manifest.json"
    _build(capsys, model, out)
    _build(capsys, model, out)
    assert len(_manifest(out)["builds"]) == 3


def test_empty_directory_is_a_user_error(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    empty = tmp_path / "empty-model"
    empty.mkdir()
    (empty / "README.md").write_text("only docs", encoding="utf-8")
    with pytest.raises(ValueError, match="no model files"):
        _invoke(capsys, "manifest", "build", str(empty), "--out", str(tmp_path / "m.json"))
    assert not (tmp_path / "m.json").exists()


def test_default_slug_from_directory_name_must_be_valid(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path, name="Demo Model")
    with pytest.raises(ValueError, match="slug"):
        _invoke(capsys, "manifest", "build", str(model), "--out", str(tmp_path / "m.json"))
    out = tmp_path / "m2.json"
    _build(capsys, model, out, "--slug", "demo-model")
    assert _manifest(out)["name"] == "demo-model"


def test_missing_license_warns_on_stderr(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    model = _model_dir(tmp_path)
    out = tmp_path / "m.json"
    args = _parser().parse_args(["manifest", "build", str(model), "--out", str(out)])
    assert args.handler(args) == 0
    captured = capsys.readouterr()
    assert _manifest(out)["license"] == "NOASSERTION"
    assert "warning: no license given" in captured.err
    json.loads(captured.out)  # stdout stays a single JSON object


def test_verify_stdout_is_one_json_object(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    out = tmp_path / "m.json"
    _build(capsys, model, out)
    capsys.readouterr()
    rc, _ = _invoke(capsys, "manifest", "verify", str(out), str(model))
    assert rc == 0


# --- explicit spec: ordered shards, quantizations, sources --------------------
def test_spec_multi_shard_and_quantizations(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    spec_path = _write_json(tmp_path / "spec.json", _spec())
    out = tmp_path / "m.json"
    _build(capsys, model, out, "--spec", str(spec_path))
    doc = _manifest(out)
    q4 = doc["builds"][0]
    assert q4["id"] == "q4-k-m" and q4["quantization"] == "Q4_K_M"
    assert [s["index"] for s in q4["shards"]] == [0, 1]
    assert [s["path"] for s in q4["shards"]] == [
        "demo-q4_k_m-00001-of-00002.gguf",
        "demo-q4_k_m-00002-of-00002.gguf",
    ]
    concatenated = hashlib.sha256(b"A" * 1000 + b"B" * 500).hexdigest()
    assert q4["sha256"] == concatenated
    assert q4["sizeBytes"] == 1500
    assert doc["builds"][1]["sha256"] == hashlib.sha256(b"C" * 2048).hexdigest()
    assert doc["hardware"]["accelerators"] == ["cuda", "metal"]
    assert doc["links"] == [{"rel": "homepage", "href": "https://example.invalid/demo"}]
    rc, report = _invoke(capsys, "manifest", "verify", str(out), str(model))
    assert rc == 0 and report["ok"]


def test_spec_preserves_sources_including_unknown_types(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    model = _model_dir(tmp_path)
    spec_path = _write_json(tmp_path / "spec.json", _spec())
    out = tmp_path / "m.json"
    _build(capsys, model, out, "--spec", str(spec_path))
    sources = _manifest(out)["builds"][0]["shards"][0]["sources"]
    assert sources == [
        {"type": "ipfs", "ref": "ipfs://bafkreihdwdcefgh4dqkjv67uzcmw7ojee6xedzdetojuzjevtenxquvyku"},
        {"type": "custom-mirror", "ref": "mirror:opaque-7"},
    ]


def test_verify_ignores_unknown_and_remote_sources(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    doc = _minimal()
    doc["builds"][0]["shards"][0]["path"] = "demo-q8_0.gguf"
    doc["builds"][0]["sizeBytes"] = 2048
    doc["builds"][0]["sha256"] = hashlib.sha256(b"C" * 2048).hexdigest()
    doc["builds"][0]["shards"][0]["sizeBytes"] = 2048
    doc["builds"][0]["shards"][0]["sha256"] = hashlib.sha256(b"C" * 2048).hexdigest()
    doc["builds"][0]["shards"][0]["sources"] = [
        {"type": "walrus", "ref": "walrus:blob-that-does-not-exist"},
        {"type": "sia", "ref": "sia://nowhere"},
        {"type": "from-the-future", "ref": "anything-at-all"},
        {"type": "arweave", "ref": "A" * 43},
    ]
    path = _write_json(tmp_path / "m.json", doc)
    rc, report = _invoke(capsys, "manifest", "verify", str(path), str(model))
    assert rc == 0 and report["ok"] is True


@pytest.mark.parametrize(
    "source",
    [
        {"type": "https", "ref": "http://example.invalid/x"},
        {"type": "ipfs", "ref": "ipns://k51qzi5uqu5dh"},
        {"type": "ipfs", "ref": "ar://" + "A" * 43},
        {"type": "arweave", "ref": "A" * 42},
        {"type": "arweave", "ref": "ipfs://bafkreihdwdcefgh4dqkjv67uzcmw7ojee6xedzdetojuzjevtenxquvyku"},
        {"type": "Bad Type", "ref": "x"},
        {"type": "https", "ref": ""},
        {"type": "sia", "ref": "has space"},
        {"type": "sia", "ref": "x", "extra": 1},
    ],
)
def test_malformed_sources_are_refused(source: dict[str, Any]) -> None:
    doc = _minimal()
    doc["builds"][0]["shards"][0]["sources"] = [source]
    with pytest.raises(ValueError):
        validate_manifest(doc)


def test_spec_rejects_engine_owned_keys(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    spec = _spec()
    spec["builds"][1]["sizeBytes"] = 1
    spec_path = _write_json(tmp_path / "spec.json", spec)
    with pytest.raises(ValueError, match="unknown keys"):
        _invoke(capsys, "manifest", "build", str(model), "--out", str(tmp_path / "m.json"), "--spec", str(spec_path))


def test_spec_missing_shard_is_refused(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    spec = _spec()
    spec["builds"][1]["shards"][0]["path"] = "not-there.gguf"
    spec_path = _write_json(tmp_path / "spec.json", spec)
    with pytest.raises(ValueError, match="missing"):
        _invoke(capsys, "manifest", "build", str(model), "--out", str(tmp_path / "m.json"), "--spec", str(spec_path))


def test_spec_duplicate_build_ids_and_paths_are_refused(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    dup_ids = _spec()
    dup_ids["builds"][1]["id"] = "q4-k-m"
    spec_path = _write_json(tmp_path / "ids.json", dup_ids)
    with pytest.raises(ValueError, match="duplicate build id"):
        _invoke(capsys, "manifest", "build", str(model), "--out", str(tmp_path / "m.json"), "--spec", str(spec_path))
    dup_paths = _spec()
    dup_paths["builds"][0]["shards"][1]["path"] = "demo-q4_k_m-00001-of-00002.gguf"
    spec_path = _write_json(tmp_path / "paths.json", dup_paths)
    with pytest.raises(ValueError, match="duplicate path"):
        _invoke(capsys, "manifest", "build", str(model), "--out", str(tmp_path / "m.json"), "--spec", str(spec_path))


def test_spec_readme_is_listed_only_when_present(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    (model / "README.md").unlink()
    out = tmp_path / "m.json"
    _build(capsys, model, out)
    assert "readme" not in _manifest(out)


def test_spec_must_be_object_and_reject_duplicate_keys(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    bad_list = _write_json(tmp_path / "list.json", [1, 2])
    with pytest.raises(ValueError, match="JSON object"):
        _invoke(capsys, "manifest", "build", str(model), "--out", str(tmp_path / "m.json"), "--spec", str(bad_list))
    dupes = tmp_path / "dupes.json"
    dupes.write_text('{"license": "mit", "license": "apache-2.0"}', encoding="utf-8")
    with pytest.raises(ValueError, match="duplicate JSON key"):
        _invoke(capsys, "manifest", "build", str(model), "--out", str(tmp_path / "m.json"), "--spec", str(dupes))


# --- tampering, missing and unsafe files ----------------------------------------
def test_verify_reports_every_problem_in_one_run(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    out = tmp_path / "m.json"
    _build(capsys, model, out)
    (model / "demo-q4_k_m-00001-of-00002.gguf").write_bytes(b"Z" * 1000)  # same size, wrong hash
    (model / "demo-q4_k_m-00002-of-00002.gguf").write_bytes(b"B" * 501)  # wrong size
    (model / "demo-q8_0.gguf").unlink()  # missing
    (model / "README.md").write_text("tampered", encoding="utf-8")
    rc, report = _invoke(capsys, "manifest", "verify", str(out), str(model))
    assert rc == 1 and report["ok"] is False
    found = {(f["kind"], f["path"]) for f in report["failures"]}
    # Auto mode makes one single-shard build per file. The q8 build is missing,
    # so its build totals are not computed; the other two report shard and build.
    f1 = "demo-q4_k_m-00001-of-00002.gguf"
    f2 = "demo-q4_k_m-00002-of-00002.gguf"
    assert found == {
        ("missing", "demo-q8_0.gguf"),
        ("sha256-mismatch", f1),
        ("build-sha256-mismatch", f1),
        ("size-mismatch", f2),
        ("sha256-mismatch", f2),
        ("build-size-mismatch", f2),
        ("build-sha256-mismatch", f2),
        ("readme-sha256-mismatch", "README.md"),
    }
    assert len(report["failures"]) == 8


def test_verify_detects_build_hash_tamper(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    out = tmp_path / "m.json"
    _build(capsys, model, out)
    doc = _manifest(out)
    doc["builds"][2]["sha256"] = "0" * 64
    path = _write_json(tmp_path / "tampered.json", doc)
    rc, report = _invoke(capsys, "manifest", "verify", str(path), str(model))
    assert rc == 1
    assert [f["kind"] for f in report["failures"]] == ["build-sha256-mismatch"]


def test_verify_shard_sha_tamper_only_reports_shard(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    out = tmp_path / "m.json"
    _build(capsys, model, out)
    doc = _manifest(out)
    doc["builds"][2]["shards"][0]["sha256"] = "1" * 64
    path = _write_json(tmp_path / "tampered.json", doc)
    rc, report = _invoke(capsys, "manifest", "verify", str(path), str(model))
    assert rc == 1
    # The file hash is still correct, so only the manifest's claim is wrong.
    assert [(f["kind"], f["path"]) for f in report["failures"]] == [
        ("sha256-mismatch", "demo-q8_0.gguf")
    ]


def test_verify_rejects_non_regular_shard(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    out = tmp_path / "m.json"
    _build(capsys, model, out)
    (model / "demo-q8_0.gguf").unlink()
    (model / "demo-q8_0.gguf").mkdir()
    rc, report = _invoke(capsys, "manifest", "verify", str(out), str(model))
    assert rc == 1
    assert ("not-regular-file", "demo-q8_0.gguf") in {(f["kind"], f["path"]) for f in report["failures"]}


def test_symlink_escape_is_refused_by_build(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    outside = tmp_path / "secret.bin"
    outside.write_bytes(b"outside the model directory")
    (model / "link.safetensors").symlink_to(outside)
    with pytest.raises(ValueError, match="escapes"):
        _invoke(capsys, "manifest", "build", str(model), "--out", str(tmp_path / "m.json"))


def test_symlink_escape_is_reported_by_verify(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    out = tmp_path / "m.json"
    _build(capsys, model, out)
    outside = tmp_path / "outside.gguf"
    outside.write_bytes(b"C" * 2048)
    (model / "demo-q8_0.gguf").unlink()
    (model / "demo-q8_0.gguf").symlink_to(outside)
    rc, report = _invoke(capsys, "manifest", "verify", str(out), str(model))
    assert rc == 1
    assert ("unsafe-path", "demo-q8_0.gguf") in {(f["kind"], f["path"]) for f in report["failures"]}


def test_symlink_inside_directory_is_followed(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    spec = _spec()
    spec["builds"][1]["shards"][0]["path"] = "alias.gguf"
    (model / "alias.gguf").symlink_to(model / "demo-q8_0.gguf")
    spec_path = _write_json(tmp_path / "spec.json", spec)
    out = tmp_path / "m.json"
    _build(capsys, model, out, "--spec", str(spec_path))
    rc, report = _invoke(capsys, "manifest", "verify", str(out), str(model))
    assert rc == 0 and report["ok"]


def test_symlinked_directory_escape_is_refused(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    elsewhere = tmp_path / "elsewhere"
    elsewhere.mkdir()
    (elsewhere / "x.gguf").write_bytes(b"x")
    (model / "shards").symlink_to(elsewhere, target_is_directory=True)
    with pytest.raises(ValueError, match="escapes"):
        _invoke(capsys, "manifest", "build", str(model), "--out", str(tmp_path / "m.json"))


@pytest.mark.parametrize(
    "unsafe",
    ["../escape.gguf", "/etc/passwd", "a/../../b.gguf", "./a.gguf", "sub//a.gguf", "sub\\a.gguf", "c:x.gguf", "", "a/"],
)
def test_unsafe_spec_paths_are_refused(unsafe: str, tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    spec = _spec()
    spec["builds"][1]["shards"][0]["path"] = unsafe
    spec_path = _write_json(tmp_path / "spec.json", spec)
    with pytest.raises(ValueError):
        _invoke(capsys, "manifest", "build", str(model), "--out", str(tmp_path / "m.json"), "--spec", str(spec_path))


@pytest.mark.parametrize("unsafe", ["../x.gguf", "/abs.gguf", "a/./b", "a\\b", "x:y", "a\x01b"])
def test_unsafe_paths_in_manifest_are_refused_by_verify(
    unsafe: str, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    model = _model_dir(tmp_path)
    out = tmp_path / "m.json"
    _build(capsys, model, out)
    doc = _manifest(out)
    doc["builds"][2]["shards"][0]["path"] = unsafe
    path = _write_json(tmp_path / "unsafe.json", doc)
    with pytest.raises(ValueError):
        _invoke(capsys, "manifest", "verify", str(path), str(model))


def test_verify_missing_manifest_file_is_user_error(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    with pytest.raises(ValueError, match="not found"):
        _invoke(capsys, "manifest", "verify", str(tmp_path / "nope.json"), str(model))


def test_verify_directory_argument_must_exist(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    out = tmp_path / "m.json"
    _build(capsys, model, out)
    with pytest.raises(ValueError, match="not a directory"):
        _invoke(capsys, "manifest", "verify", str(out), str(tmp_path / "missing-dir"))


def test_verify_refuses_oversized_manifest(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    path = tmp_path / "huge.json"
    path.write_bytes(b" " * (MAX_MANIFEST_BYTES + 1))
    with pytest.raises(ValueError, match="larger than"):
        _invoke(capsys, "manifest", "verify", str(path), str(model))


def test_verify_refuses_nonfinite_json(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    doc = _minimal()
    text = json.dumps(doc).replace('"minRamGb": null', '"minRamGb": NaN')
    path = tmp_path / "nan.json"
    path.write_text(text, encoding="utf-8")
    with pytest.raises(ValueError, match="non-finite"):
        _invoke(capsys, "manifest", "verify", str(path), str(model))


# --- structural validation ---------------------------------------------------------
def test_minimal_manifest_is_valid() -> None:
    validate_manifest(_minimal())


@pytest.mark.parametrize(
    "mutate",
    [
        lambda d: d.update(schema="modelhub.manifest/2"),
        lambda d: d.pop("license"),
        lambda d: d.update(extra=1),
        lambda d: d.update(builds=[]),
        lambda d: d["builds"][0].update(id="Bad Id"),
        lambda d: d["builds"][0].update(format="Not Valid!"),
        lambda d: d["builds"][0].update(sizeBytes=True),
        lambda d: d["builds"][0].update(sizeBytes=4),
        lambda d: d["builds"][0]["shards"][0].update(index=1),
        lambda d: d["builds"][0]["shards"][0].update(sha256="ABCDEF" + "0" * 58),
        lambda d: d["builds"][0]["shards"][0].update(sha256="0" * 63),
        lambda d: d["builds"][0]["shards"][0].update(sizeBytes=-1),
        lambda d: d["builds"][0].update(shards=[]),
        lambda d: d["builds"][0].update(bittorrent={}),
        lambda d: d["builds"][0].update(bittorrent={"infoHash": "e" * 40, "junk": 1}),
        lambda d: d["builds"][0].update(quantization="q4 k m"),
        lambda d: d.update(name="A"),
        lambda d: d.update(name="-bad-name"),
        lambda d: d.update(links=[{"rel": "Home Page", "href": "https://x.invalid"}]),
        lambda d: d.update(links=[{"rel": "homepage", "href": "has space"}]),
        lambda d: d.update(links=[{"rel": "changelog", "href": "x" * 257}]),
        lambda d: d.update(hardware={"minRamGb": -1, "minVramGb": None, "accelerators": [], "notes": ""}),
        lambda d: d.update(hardware={"minRamGb": None, "minVramGb": None, "accelerators": ["cuda", "cuda"], "notes": ""}),
        lambda d: d.update(hardware={"minRamGb": None, "minVramGb": None, "accelerators": []}),
        lambda d: d.update(mergeParents=["0x" + "AB" * 32]),
        lambda d: d.update(mergeParents=["0x1234"]),
        lambda d: d.update(readme={"uri": "../README.md", "sha256": "0" * 64}),
        lambda d: d.update(readme={"uri": "README.md", "sha256": "Z" * 64}),
    ],
)
def test_structural_violations_are_refused(mutate: Any) -> None:
    doc = _minimal()
    mutate(doc)
    with pytest.raises(ValueError):
        validate_manifest(doc)


def test_non_object_manifest_is_refused() -> None:
    with pytest.raises(ValueError, match="JSON object"):
        validate_manifest([])  # type: ignore[arg-type]


def test_duplicate_shard_paths_in_build_are_refused() -> None:
    doc = _minimal()
    shard = copy.deepcopy(doc["builds"][0]["shards"][0])
    shard["index"] = 1
    doc["builds"][0]["shards"].append(shard)
    doc["builds"][0]["sizeBytes"] = 6
    with pytest.raises(ValueError, match="duplicate path"):
        validate_manifest(doc)


def test_build_size_must_equal_shard_sum() -> None:
    doc = _minimal()
    doc["builds"][0]["sizeBytes"] = 99
    with pytest.raises(ValueError, match="sum"):
        validate_manifest(doc)


def test_shards_must_be_contiguous_from_zero() -> None:
    doc = _minimal()
    shard = copy.deepcopy(doc["builds"][0]["shards"][0])
    shard["index"] = 2
    shard["path"] = "n.gguf"
    doc["builds"][0]["shards"].append(shard)
    doc["builds"][0]["sizeBytes"] = 6
    with pytest.raises(ValueError, match="index"):
        validate_manifest(doc)


def test_shard_count_limit() -> None:
    doc = _minimal()
    template = doc["builds"][0]["shards"][0]
    shards = []
    for i in range(MAX_SHARDS_PER_BUILD + 1):
        shard = copy.deepcopy(template)
        shard["index"] = i
        shard["path"] = f"s{i}.gguf"
        shard["sizeBytes"] = 0
        shards.append(shard)
    doc["builds"][0]["shards"] = shards
    doc["builds"][0]["sizeBytes"] = 0
    with pytest.raises(ValueError, match="items"):
        validate_manifest(doc)


def test_duplicate_build_ids_are_refused() -> None:
    doc = _minimal()
    doc["builds"].append(copy.deepcopy(doc["builds"][0]))
    with pytest.raises(ValueError, match="duplicate build id"):
        validate_manifest(doc)


# --- slug, changelog and infoHash limits -----------------------------------------
@pytest.mark.parametrize("name", ["abc", "a" * 96, "llama-3.1/8b_instruct"])
def test_slug_bounds_accepted(name: str) -> None:
    doc = _minimal()
    doc["name"] = name
    validate_manifest(doc)


@pytest.mark.parametrize("name", ["ab", "a" * 97, "Abc", "abc-", "a b", "é-model", ""])
def test_slug_bounds_refused(name: str) -> None:
    doc = _minimal()
    doc["name"] = name
    with pytest.raises(ValueError):
        validate_manifest(doc)


def test_changelog_uri_limit_is_256_bytes() -> None:
    doc = _minimal()
    prefix = "https://x.invalid/"
    doc["links"] = [{"rel": "changelog", "href": prefix + "a" * (256 - len(prefix))}]
    assert len(doc["links"][0]["href"].encode()) == 256
    validate_manifest(doc)
    doc["links"][0]["href"] += "a"
    with pytest.raises(ValueError, match="256"):
        validate_manifest(doc)


def test_changelog_uri_multibyte_limit() -> None:
    doc = _minimal()
    doc["links"] = [{"rel": "changelog", "href": "é" * 129}]  # 258 bytes
    with pytest.raises(ValueError, match="256"):
        validate_manifest(doc)


@pytest.mark.parametrize(
    ("bittorrent", "ok"),
    [
        ({"infoHash": "a" * 40}, True),
        ({"infoHashV2": "b" * 64}, True),
        ({"infoHash": "a" * 40, "infoHashV2": "b" * 64}, True),
        ({"infoHash": "a" * 39}, False),
        ({"infoHash": "a" * 41}, False),
        ({"infoHash": "A" * 40}, False),
        ({"infoHash": "g" * 40}, False),
        ({"infoHashV2": "b" * 40}, False),
        ({"infoHashV2": "b" * 63}, False),
        ({"infoHashV2": "b" * 65}, False),
        ({}, False),
        ({"infoHash": 12}, False),
    ],
)
def test_bittorrent_infohash_validation(bittorrent: dict[str, Any], ok: bool) -> None:
    doc = _minimal()
    doc["builds"][0]["bittorrent"] = bittorrent
    if ok:
        validate_manifest(doc)
    else:
        with pytest.raises(ValueError):
            validate_manifest(doc)


def test_spec_bittorrent_hashes_are_lowercased(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    spec = _spec()
    spec["builds"][1]["bittorrent"] = {"infoHash": "AB" * 20}
    spec_path = _write_json(tmp_path / "spec.json", spec)
    out = tmp_path / "m.json"
    _build(capsys, model, out, "--spec", str(spec_path))
    assert _manifest(out)["builds"][1]["bittorrent"] == {"infoHash": "ab" * 20}


def test_merge_parents_are_accepted_and_normalised(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    spec = _spec(mergeParents=["0x" + "AB" * 32])
    spec_path = _write_json(tmp_path / "spec.json", spec)
    out = tmp_path / "m.json"
    _build(capsys, model, out, "--spec", str(spec_path))
    assert _manifest(out)["mergeParents"] == ["0x" + "ab" * 32]


def test_hardware_defaults_are_filled_from_spec(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    spec = _spec(hardware={"notes": "cpu only"})
    spec_path = _write_json(tmp_path / "spec.json", spec)
    out = tmp_path / "m.json"
    _build(capsys, model, out, "--spec", str(spec_path))
    assert _manifest(out)["hardware"] == {
        "minRamGb": None,
        "minVramGb": None,
        "accelerators": [],
        "notes": "cpu only",
    }


def test_build_slug_override_warns_when_spec_differs(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    spec_path = _write_json(tmp_path / "spec.json", _spec(name="other-name"))
    out = tmp_path / "m.json"
    args = _parser().parse_args(
        ["manifest", "build", str(model), "--out", str(out), "--spec", str(spec_path), "--slug", "chosen-name"]
    )
    assert args.handler(args) == 0
    assert _manifest(out)["name"] == "chosen-name"
    assert "overrides spec name" in capsys.readouterr().err


# --- build_manifest / verify_manifest programmatic checks ----------------------------
def test_build_manifest_api_round_trip(tmp_path: Path) -> None:
    model = _model_dir(tmp_path)
    doc = build_manifest(model, slug="demo-model", spec=None, excluded=set())
    validate_manifest(doc)
    report = verify_manifest(doc, model)
    assert report["ok"] is True
    assert report["checked"]["shards"] == 3


def test_verify_manifest_reports_missing_and_mismatch_together(tmp_path: Path) -> None:
    model = _model_dir(tmp_path)
    doc = build_manifest(model, slug="demo-model", spec=None, excluded=set())
    (model / "demo-q8_0.gguf").unlink()
    (model / "demo-q4_k_m-00001-of-00002.gguf").write_bytes(b"Q" * 1000)
    report = verify_manifest(doc, model)
    pairs = sorted((f["kind"], f["path"]) for f in report["failures"])
    # q8 is missing (no build totals); the changed q4 file mismatches its shard and build.
    assert pairs == sorted(
        [
            ("missing", "demo-q8_0.gguf"),
            ("sha256-mismatch", "demo-q4_k_m-00001-of-00002.gguf"),
            ("build-sha256-mismatch", "demo-q4_k_m-00001-of-00002.gguf"),
        ]
    )
    assert report["ok"] is False


def test_failure_exit_code_is_nonzero_from_cli(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    model = _model_dir(tmp_path)
    out = tmp_path / "m.json"
    _build(capsys, model, out)
    (model / "demo-q8_0.gguf").write_bytes(b"x")
    rc, _ = _invoke(capsys, "manifest", "verify", str(out), str(model))
    assert rc == 1


# --- argparse contract --------------------------------------------------------------
def test_leaf_commands_carry_handlers() -> None:
    parser = _parser()
    build_args = parser.parse_args(["manifest", "build", "d", "--out", "o.json"])
    verify_args = parser.parse_args(["manifest", "verify", "m.json", "d"])
    assert build_args.handler is mf.cmd_build
    assert verify_args.handler is mf.cmd_verify
    assert build_args.slug is None and build_args.spec is None


def test_manifest_group_requires_subcommand(capsys: pytest.CaptureFixture[str]) -> None:
    with pytest.raises(SystemExit) as info:
        _parser().parse_args(["manifest"])
    assert info.value.code == 2


def test_abbreviations_are_not_accepted() -> None:
    with pytest.raises(SystemExit):
        _parser().parse_args(["manifest", "bui", "d", "--out", "o.json"])
    with pytest.raises(SystemExit):
        _parser().parse_args(["manifest", "build", "d", "--ou", "o.json"])


def test_build_requires_out() -> None:
    with pytest.raises(SystemExit):
        _parser().parse_args(["manifest", "build", "d"])
