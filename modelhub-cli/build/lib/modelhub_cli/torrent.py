"""``torrent create``: BitTorrent v1 torrents for the builds of a manifest.

One torrent per build, made offline from the files a manifest describes. The
shards are read once: the same pass hashes the torrent pieces and re-checks
each shard's size and SHA-256 against the manifest, so a torrent can never be
made from files that differ from the manifest. Output is deterministic (no
creation date), so the same inputs always give the same info hash.

Optionally writes an updated manifest with ``build.bittorrent.infoHash`` and a
``bittorrent-v1`` source on every shard (a magnet link selecting that file).
BitTorrent v2 (``infoHashV2``) is not produced; an existing value is kept.
"""

from __future__ import annotations

import argparse
import hashlib
import json
from argparse import _SubParsersAction
from pathlib import Path
from typing import Any, Final
from urllib.parse import quote, urlsplit

from . import manifest as mf

__all__ = ["bencode", "auto_piece_length", "create_torrent", "register"]

MIN_PIECE: Final = 1 << 18  # 256 KiB
MAX_PIECE: Final = 1 << 24  # 16 MiB
TARGET_PIECES: Final = 1500
MAX_URLS: Final = 16
CREATED_BY: Final = "modelhub-cli"
SOURCE_TYPE: Final = "bittorrent-v1"


def bencode(value: Any) -> bytes:
    """Bencode ints, str/bytes, lists and dicts (keys sorted as raw bytes)."""
    if isinstance(value, bool):
        raise TypeError("bencode has no booleans")
    if isinstance(value, int):
        return b"i%de" % value
    if isinstance(value, str):
        value = value.encode("utf-8")
    if isinstance(value, bytes):
        return b"%d:%s" % (len(value), value)
    if isinstance(value, list):
        return b"l" + b"".join(bencode(v) for v in value) + b"e"
    if isinstance(value, dict):
        items = sorted(((k.encode("utf-8") if isinstance(k, str) else k), v) for k, v in value.items())
        return b"d" + b"".join(bencode(k) + bencode(v) for k, v in items) + b"e"
    raise TypeError(f"cannot bencode {type(value).__name__}")


def auto_piece_length(total: int) -> int:
    """Smallest power of two giving at most ~1500 pieces, within 256 KiB..16 MiB."""
    piece = MIN_PIECE
    while piece < MAX_PIECE and piece * TARGET_PIECES < total:
        piece <<= 1
    return piece


def _piece_length(value: int | None, total: int) -> int:
    if value is None:
        return auto_piece_length(total)
    if value < 1 << 14 or value > MAX_PIECE or value & (value - 1):
        raise ValueError("--piece-size must be a power of two from 16384 to 16777216 bytes")
    return value


def _urls(values: list[str] | None, what: str) -> list[str]:
    urls = list(dict.fromkeys(values or []))
    if len(urls) > MAX_URLS:
        raise ValueError(f"at most {MAX_URLS} {what} URLs")
    for url in urls:
        parts = urlsplit(url)
        if what == "tracker":
            ok = parts.scheme in ("http", "https", "udp")
        else:
            ok = parts.scheme in ("http", "https")
        if not ok or not parts.netloc or any(c.isspace() for c in url):
            raise ValueError(f"invalid {what} URL: {url!r}")
    return urls


def _layout(build: dict[str, Any]) -> tuple[str, bool]:
    """Torrent name and whether it is a multi-file torrent."""
    shards = build["shards"]
    if len(shards) == 1 and "/" not in shards[0]["path"]:
        return shards[0]["path"], False
    return build["id"], True


def _hash_build(build: dict[str, Any], root: Path, piece: int) -> tuple[bytes, list[str]]:
    """Return the concatenated SHA-1 piece hashes and any shard mismatch messages."""
    pieces: list[bytes] = []
    buffer = bytearray()
    problems: list[str] = []
    for shard in build["shards"]:
        state, real = mf._resolve_inside(root, shard["path"])
        if state != "ok" or real is None:
            raise ValueError(f"shard {shard['path']} of build {build['id']} is {state}")
        sha = hashlib.sha256()
        size = 0
        with real.open("rb") as handle:
            while chunk := handle.read(mf._CHUNK):
                sha.update(chunk)
                size += len(chunk)
                buffer += chunk
                while len(buffer) >= piece:
                    pieces.append(hashlib.sha1(bytes(buffer[:piece])).digest())
                    del buffer[:piece]
        if size != shard["sizeBytes"]:
            problems.append(f"{shard['path']}: size {size}, manifest says {shard['sizeBytes']}")
        elif sha.hexdigest() != shard["sha256"]:
            problems.append(f"{shard['path']}: sha256 differs from the manifest")
    if buffer:
        pieces.append(hashlib.sha1(bytes(buffer)).digest())
    return b"".join(pieces), problems


def create_torrent(
    build: dict[str, Any],
    root: Path,
    *,
    piece_length: int | None = None,
    trackers: list[str] | None = None,
    web_seeds: list[str] | None = None,
) -> tuple[bytes, str, dict[str, Any]]:
    """Return (torrent bytes, v1 info hash hex, summary) for one manifest build."""
    total = sum(int(s["sizeBytes"]) for s in build["shards"])
    if total == 0:
        raise ValueError(f"build {build['id']} is empty; a torrent needs at least one byte")
    piece = _piece_length(piece_length, total)
    trackers = _urls(trackers, "tracker")
    web_seeds = _urls(web_seeds, "web seed")
    pieces, problems = _hash_build(build, root, piece)
    if problems:
        raise ValueError(f"build {build['id']} does not match the manifest: " + "; ".join(problems))
    name, multi = _layout(build)
    info: dict[str, Any] = {"name": name, "piece length": piece, "pieces": pieces}
    if multi:
        info["files"] = [
            {"length": int(s["sizeBytes"]), "path": s["path"].split("/")} for s in build["shards"]
        ]
    else:
        info["length"] = total
    info_hash = hashlib.sha1(bencode(info)).hexdigest()
    meta: dict[str, Any] = {"created by": CREATED_BY, "info": info}
    if trackers:
        meta["announce"] = trackers[0]
        meta["announce-list"] = [[t] for t in trackers]
    if web_seeds:
        meta["url-list"] = web_seeds
    summary = {
        "id": build["id"],
        "infoHash": info_hash,
        "name": name,
        "multiFile": multi,
        "pieceLength": piece,
        "pieces": len(pieces) // 20,
        "sizeBytes": total,
        "magnet": magnet(info_hash, name, trackers),
    }
    return bencode(meta), info_hash, summary


def magnet(info_hash: str, name: str | None = None, trackers: list[str] | None = None,
           select: int | None = None) -> str:
    """A magnet URI; ``select`` adds BEP 53 ``so=`` for one file of a multi-file torrent."""
    parts = [f"xt=urn:btih:{info_hash}"]
    if name is not None:
        parts.append("dn=" + quote(name, safe=""))
    for tracker in trackers or []:
        parts.append("tr=" + quote(tracker, safe=""))
    if select is not None:
        parts.append(f"so={select}")
    return "magnet:?" + "&".join(parts)


def _with_sources(build: dict[str, Any], info_hash: str, multi: bool) -> dict[str, Any]:
    """Copy of ``build`` with its v1 info hash and one bittorrent-v1 source per shard."""
    updated: dict[str, Any] = json.loads(json.dumps(build))
    bt = dict(updated.get("bittorrent") or {})
    bt["infoHash"] = info_hash
    updated["bittorrent"] = bt
    for shard in updated["shards"]:
        kept = [s for s in shard["sources"] if s.get("type") != SOURCE_TYPE]
        ref = magnet(info_hash, select=shard["index"] if multi else None)
        if len(kept) >= mf.MAX_SOURCES_PER_SHARD:
            raise ValueError(f"shard {shard['path']} already has {len(kept)} sources; no room for a magnet")
        shard["sources"] = [*kept, {"type": SOURCE_TYPE, "ref": ref}]
    return updated


def cmd_create(args: argparse.Namespace) -> int:
    """Handler for ``torrent create MANIFEST DIR --out-dir DIR``."""
    manifest_path = Path(args.manifest).resolve()
    root = mf._existing_dir(args.dir)
    out_dir = Path(args.out_dir).resolve()
    if not out_dir.is_dir():
        raise ValueError(f"--out-dir {out_dir} is not a directory")
    doc = mf._load_json(manifest_path, mf.MAX_MANIFEST_BYTES, "manifest")
    mf.validate_manifest(doc)
    wanted = set(args.build or [])
    unknown = wanted - {b["id"] for b in doc["builds"]}
    if unknown:
        raise ValueError("unknown build id(s): " + ", ".join(sorted(unknown)))

    results = []
    new_builds = []
    for build in doc["builds"]:
        if wanted and build["id"] not in wanted:
            new_builds.append(build)
            continue
        data, info_hash, summary = create_torrent(
            build, root, piece_length=args.piece_size, trackers=args.tracker, web_seeds=args.web_seed
        )
        target = out_dir / f"{build['id']}.torrent"
        mf._atomic_write(target, data)
        summary["torrent"] = str(target)
        results.append(summary)
        new_builds.append(_with_sources(build, info_hash, summary["multiFile"]))

    out: dict[str, Any] = {"ok": True, "manifest": str(manifest_path), "torrents": results}
    if args.write_manifest is not None:
        updated = {**doc, "builds": new_builds}
        mf.validate_manifest(updated)
        encoded = mf._encode_manifest(updated)
        target = Path(args.write_manifest).resolve()
        mf._atomic_write(target, encoded)
        out["writtenManifest"] = str(target)
        out["writtenManifestSha256"] = hashlib.sha256(encoded).hexdigest()
    print(json.dumps(out, indent=2, sort_keys=True, ensure_ascii=False))
    return 0


def register(subparsers: _SubParsersAction[argparse.ArgumentParser]) -> None:
    """Add the ``torrent`` command group (``create``)."""
    torrent = subparsers.add_parser(
        "torrent", help="make BitTorrent v1 torrents for manifest builds (offline)", allow_abbrev=False
    )
    actions = torrent.add_subparsers(dest="torrent_command", metavar="{create}", required=True)
    create = actions.add_parser(
        "create",
        help="one .torrent per build; re-checks every shard against the manifest",
        allow_abbrev=False,
    )
    create.add_argument("manifest", help="manifest JSON file")
    create.add_argument("dir", help="directory holding the shards")
    create.add_argument("--out-dir", required=True, metavar="DIR", help="where to write <build-id>.torrent")
    create.add_argument("--build", action="append", metavar="ID", help="only this build (repeatable)")
    create.add_argument("--tracker", action="append", metavar="URL", help="announce URL (repeatable)")
    create.add_argument("--web-seed", action="append", metavar="URL", help="BEP 19 web seed URL (repeatable)")
    create.add_argument(
        "--piece-size", type=int, default=None, metavar="BYTES",
        help="power of two, 16 KiB to 16 MiB (default: about 1500 pieces)",
    )
    create.add_argument(
        "--write-manifest", default=None, metavar="PATH",
        help="also write a manifest with infoHash and a bittorrent-v1 source per shard",
    )
    create.set_defaults(handler=cmd_create)
