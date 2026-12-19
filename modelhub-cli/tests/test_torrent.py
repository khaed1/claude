"""Offline tests for ``torrent create``.

The expected info hashes were computed independently with the ``torf`` library
(private flag omitted, as standard clients do for public torrents), so these
tests pin byte-exact compatibility with other BitTorrent tools.
"""

from __future__ import annotations

import io
import json
from contextlib import redirect_stdout
from pathlib import Path
from typing import Any

import pytest

from modelhub_cli import cli
from modelhub_cli import manifest as mf
from modelhub_cli import torrent

ONE_256K = "a51b41e627fa47069cc26a8fc63959f7bfce7f4f"
ONE_16K = "9d9c68a88a97fadf33d2be0e1eb7d845302a083d"
MULTI_256K = "290e23d04893314b9e5c9adb4a21143e90b85083"


@pytest.fixture
def model(tmp_path: Path) -> Path:
    root = tmp_path / "model"
    (root / "sub").mkdir(parents=True)
    (root / "w.gguf").write_bytes(bytes(i % 251 for i in range(700000)))
    (root / "sub" / "a.bin").write_bytes(bytes((i * 7) % 256 for i in range(300001)))
    (root / "sub" / "b.bin").write_bytes(bytes((i * 13) % 256 for i in range(65537)))
    return root


def spec() -> dict[str, Any]:
    return {
        "name": "acme/torrent-test",
        "license": "apache-2.0",
        "builds": [
            {"id": "w", "format": "gguf", "shards": [{"path": "w.gguf"}]},
            {"id": "m", "format": "bin", "shards": [
                {"path": "sub/a.bin"},
                {"path": "sub/b.bin", "sources": [
                    {"type": "https", "ref": "https://example.invalid/b.bin"},
                    {"type": "bittorrent-v1", "ref": "magnet:?xt=urn:btih:" + "0" * 40},
                ]},
            ]},
        ],
    }


@pytest.fixture
def manifest_file(model: Path, tmp_path: Path) -> Path:
    doc = mf.build_manifest(model, slug="acme/torrent-test", spec=spec())
    path = tmp_path / "manifest.json"
    path.write_bytes(mf._encode_manifest(doc))
    return path


def build_of(path: Path, build_id: str) -> dict[str, Any]:
    doc = json.loads(path.read_text())
    return next(b for b in doc["builds"] if b["id"] == build_id)


def run(argv: list[str]) -> tuple[int, dict[str, Any]]:
    out = io.StringIO()
    with redirect_stdout(out):
        code = cli.main(argv)
    return code, json.loads(out.getvalue()) if out.getvalue().strip() else {}


def test_bencode() -> None:
    assert torrent.bencode(42) == b"i42e"
    assert torrent.bencode(-1) == b"i-1e"
    assert torrent.bencode("spam") == b"4:spam"
    assert torrent.bencode([1, b"a"]) == b"li1e1:ae"
    assert torrent.bencode({"b": 1, "a": 2}) == b"d1:ai2e1:bi1ee"
    with pytest.raises(TypeError):
        torrent.bencode(True)
    with pytest.raises(TypeError):
        torrent.bencode(1.5)


@pytest.mark.parametrize(("total", "piece"), [
    (1, 1 << 18), (1500 * (1 << 18), 1 << 18), (1500 * (1 << 18) + 1, 1 << 19),
    (10**9, 1 << 20), (10**12, 1 << 24),
])
def test_auto_piece_length(total: int, piece: int) -> None:
    assert torrent.auto_piece_length(total) == piece


def test_single_file_hash_matches_reference(manifest_file: Path, model: Path) -> None:
    build = build_of(manifest_file, "w")
    data, info_hash, summary = torrent.create_torrent(build, model)
    assert info_hash == ONE_256K
    assert summary["multiFile"] is False and summary["name"] == "w.gguf"
    _, small, _ = torrent.create_torrent(build, model, piece_length=1 << 14)
    assert small == ONE_16K
    again, _, _ = torrent.create_torrent(build, model)
    assert data == again  # deterministic: no creation date


def test_multi_file_hash_matches_reference(manifest_file: Path, model: Path) -> None:
    _, info_hash, summary = torrent.create_torrent(build_of(manifest_file, "m"), model)
    assert info_hash == MULTI_256K
    assert summary["multiFile"] is True and summary["name"] == "m"


def test_trackers_and_web_seeds_do_not_change_info_hash(manifest_file: Path, model: Path) -> None:
    data, info_hash, summary = torrent.create_torrent(
        build_of(manifest_file, "w"), model,
        trackers=["udp://tracker.example:1337/announce", "https://t.example/announce"],
        web_seeds=["https://mirror.example/w.gguf"],
    )
    assert info_hash == ONE_256K
    assert b"13:announce-list" in data and b"8:url-list" in data
    assert summary["magnet"].startswith("magnet:?xt=urn:btih:" + ONE_256K + "&dn=w.gguf&tr=udp%3A%2F%2F")


def test_changed_shard_is_refused(manifest_file: Path, model: Path) -> None:
    raw = bytearray((model / "sub" / "b.bin").read_bytes())
    raw[0] ^= 0xFF
    (model / "sub" / "b.bin").write_bytes(bytes(raw))
    with pytest.raises(ValueError, match="sha256 differs"):
        torrent.create_torrent(build_of(manifest_file, "m"), model)


def test_missing_shard_is_refused(manifest_file: Path, model: Path) -> None:
    (model / "w.gguf").unlink()
    with pytest.raises(ValueError, match="missing"):
        torrent.create_torrent(build_of(manifest_file, "w"), model)


@pytest.mark.parametrize("size", [1000, 3 << 20, 1 << 25, 1 << 13])
def test_bad_piece_size(manifest_file: Path, model: Path, size: int) -> None:
    with pytest.raises(ValueError, match="power of two"):
        torrent.create_torrent(build_of(manifest_file, "w"), model, piece_length=size)


@pytest.mark.parametrize(("kind", "url"), [
    ("trackers", "ftp://t.example/announce"), ("trackers", "udp:// spaced"),
    ("web_seeds", "udp://t.example/x"), ("web_seeds", "not a url"),
])
def test_bad_urls(manifest_file: Path, model: Path, kind: str, url: str) -> None:
    with pytest.raises(ValueError, match="invalid"):
        torrent.create_torrent(build_of(manifest_file, "w"), model, **{kind: [url]})


def test_cli_writes_torrents_and_updated_manifest(manifest_file: Path, model: Path, tmp_path: Path) -> None:
    out_dir = tmp_path / "torrents"
    out_dir.mkdir()
    updated = tmp_path / "manifest.bt.json"
    code, result = run(["torrent", "create", str(manifest_file), str(model),
                        "--out-dir", str(out_dir), "--write-manifest", str(updated)])
    assert code == 0 and result["ok"] is True
    assert {t["id"]: t["infoHash"] for t in result["torrents"]} == {"w": ONE_256K, "m": MULTI_256K}
    assert (out_dir / "w.torrent").is_file() and (out_dir / "m.torrent").is_file()

    doc = json.loads(updated.read_text())
    mf.validate_manifest(doc)
    assert mf.verify_manifest(doc, model)["ok"] is True
    w, m = (next(b for b in doc["builds"] if b["id"] == i) for i in ("w", "m"))
    assert w["bittorrent"] == {"infoHash": ONE_256K}
    assert w["shards"][0]["sources"] == [
        {"type": "bittorrent-v1", "ref": "magnet:?xt=urn:btih:" + ONE_256K}]
    # Multi-file: each shard selects its file; other sources kept, the stale magnet replaced.
    assert m["shards"][0]["sources"] == [
        {"type": "bittorrent-v1", "ref": f"magnet:?xt=urn:btih:{MULTI_256K}&so=0"}]
    assert m["shards"][1]["sources"] == [
        {"type": "https", "ref": "https://example.invalid/b.bin"},
        {"type": "bittorrent-v1", "ref": f"magnet:?xt=urn:btih:{MULTI_256K}&so=1"}]
    # The original manifest is untouched.
    assert "bittorrent" not in build_of(manifest_file, "w")


def test_cli_single_build_and_unknown_build(manifest_file: Path, model: Path, tmp_path: Path) -> None:
    code, result = run(["torrent", "create", str(manifest_file), str(model),
                        "--out-dir", str(tmp_path), "--build", "w"])
    assert code == 0 and [t["id"] for t in result["torrents"]] == ["w"]
    assert not (tmp_path / "m.torrent").exists()
    code, _ = run(["torrent", "create", str(manifest_file), str(model),
                   "--out-dir", str(tmp_path), "--build", "nope"])
    assert code != 0


def test_existing_v2_hash_is_kept(manifest_file: Path, model: Path, tmp_path: Path) -> None:
    doc = json.loads(manifest_file.read_text())
    doc["builds"][0]["bittorrent"] = {"infoHashV2": "ab" * 32}
    manifest_file.write_bytes(mf._encode_manifest(doc))
    updated = tmp_path / "out.json"
    code, _ = run(["torrent", "create", str(manifest_file), str(model), "--out-dir", str(tmp_path),
                   "--build", "w", "--write-manifest", str(updated)])
    assert code == 0
    assert build_of(updated, "w")["bittorrent"] == {"infoHash": ONE_256K, "infoHashV2": "ab" * 32}
