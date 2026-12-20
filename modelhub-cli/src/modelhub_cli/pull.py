"""``tessera pull`` and ``tessera verify``: download and check a model.

Read-only: no wallet, no keys, no transactions.

``pull SLUG[@vN]``
    registry (``repoIdOf`` -> ``headOf`` / ``commitHashAt`` -> ``getCommit``)
    -> manifest CID -> manifest from IPFS gateways (hash-checked) -> one build
    -> every file from the best source, hash-checked while it streams.

``verify PATH``
    hashes the local files and compares them with the manifest the registry
    points to. The model is read from ``PATH/.tessera.json`` (written by
    ``pull``) or given with ``--slug``.

Exit codes (also in ``docs/pull.md``)::

    0  done; every file matches
    1  error (bad input, disk, unexpected failure)
    2  usage error
    3  not found: no such model, version or build
    4  manifest unavailable or invalid
    5  download incomplete: some files had no source with a matching copy
       (partial files are kept; run the same command again to resume)
    6  verify: local files are missing or differ from the manifest
    7  the registry could not be reached (all RPC endpoints failed)
    130 interrupted
"""

from __future__ import annotations

import argparse
import datetime as _dt
import json
import os
import shutil
import sys
import time
from pathlib import Path
from typing import Any, Final

from . import __version__

__all__ = [
    "EXIT_NOT_FOUND",
    "EXIT_MANIFEST",
    "EXIT_INCOMPLETE",
    "EXIT_MISMATCH",
    "EXIT_REGISTRY",
    "STATE_FILE",
    "register",
    "cmd_pull",
    "cmd_verify",
]

EXIT_OK: Final = 0
EXIT_ERROR: Final = 1
EXIT_NOT_FOUND: Final = 3
EXIT_MANIFEST: Final = 4
EXIT_INCOMPLETE: Final = 5
EXIT_MISMATCH: Final = 6
EXIT_REGISTRY: Final = 7
STATE_FILE: Final = ".tessera.json"
STATE_SCHEMA: Final = "tessera.pull/1"
EXPLORER: Final = "https://sepolia.etherscan.io"


class _Exit(Exception):
    def __init__(self, code: int, message: str) -> None:
        super().__init__(message)
        self.code = code


# --- injectable boundaries (tests replace these) ---------------------------
def make_registry(args: argparse.Namespace) -> Any:
    from .regread import Web3Registry, registry_address, rpc_urls

    return Web3Registry(rpc_urls(args.rpc_url), registry_address(args.registry))


def make_session() -> Any:
    import requests

    session = requests.Session()
    session.headers["User-Agent"] = f"tessera-hub/{__version__}"
    return session


# --- shared steps ------------------------------------------------------------
def _gateways(args: argparse.Namespace) -> list[str]:
    from .ipfs import gateways

    return gateways(args.gateway, os.environ.get("TESSERA_GATEWAYS"))


def _resolve(args: argparse.Namespace, registry: Any, ref: str | None, commit_hash: str | None) -> Any:
    from .regread import NotFound, RegistryUnavailable, resolve, resolve_commit

    try:
        if commit_hash is not None and ref is None:
            return resolve_commit(registry, commit_hash)
        assert ref is not None
        return resolve(registry, ref)
    except RegistryUnavailable as exc:
        raise _Exit(EXIT_REGISTRY, str(exc)) from None
    except NotFound as exc:
        raise _Exit(EXIT_NOT_FOUND, str(exc)) from None


def _manifest(session: Any, cid: str, gateway_list: list[str]) -> Any:
    from .ipfs import ManifestUnavailable, fetch_manifest

    try:
        return fetch_manifest(session, cid, gateway_list)
    except ManifestUnavailable as exc:
        raise _Exit(EXIT_MANIFEST, str(exc)) from None


def _pick_build(manifest: dict[str, Any], wanted: str | None) -> dict[str, Any]:
    builds = manifest["builds"]
    if wanted is None:
        return dict(builds[0])
    for build in builds:
        if build["id"] == wanted or build["id"] == wanted.lower():
            return dict(build)
    names = ", ".join(b["id"] for b in builds)
    raise _Exit(EXIT_NOT_FOUND, f"no build {wanted!r} in this version; builds: {names}")


def _default_out(slug: str) -> Path:
    home = os.environ.get("TESSERA_HOME")
    base = Path(home).expanduser() if home else Path.home() / "tessera"
    return base / "models" / slug


def _emit(args: argparse.Namespace, payload: dict[str, Any]) -> None:
    if args.json:
        print(json.dumps(payload, indent=2, sort_keys=True, ensure_ascii=False))


def _say(args: argparse.Namespace, text: str) -> None:
    if not args.json:
        print(text, file=sys.stderr)


def _run(args: argparse.Namespace, body: Any) -> int:
    try:
        code: int = body(args)
        return code
    except _Exit as exc:
        if args.json:
            print(json.dumps({"ok": False, "exitCode": exc.code, "error": str(exc)}, indent=2))
        print(f"error: {exc}", file=sys.stderr)
        return exc.code


# --- pull --------------------------------------------------------------------
def _pull(args: argparse.Namespace) -> int:
    from .download import Progress, download_shard, human, plan_sources, safe_target

    allowed = ("https", "filecoin", "arweave", "ipfs") if args.source == "auto" else (args.source,)
    if args.source == "bittorrent":
        raise _Exit(EXIT_ERROR, "BitTorrent download is not built in yet. Use the magnet links "
                                "from `tessera pull --json` in any torrent client, or --source auto.")
    gateway_list = _gateways(args)
    registry = make_registry(args)
    session = make_session()
    t0 = time.monotonic()
    found = _resolve(args, registry, args.ref, None)
    for note in found.notes:
        _say(args, f"note: {note}")
    commit = found.commit
    latest = " (latest)" if found.version == found.commit_count else f" of {found.commit_count}"
    _say(args, f"{found.slug} version {found.version}{latest}")
    fetched = _manifest(session, commit.manifest_cid, gateway_list)
    manifest = fetched.manifest
    build = _pick_build(manifest, args.build)
    others = [b["id"] for b in manifest["builds"] if b["id"] != build["id"]]
    _say(args, f"build {build['id']} ({build['format']}): {len(build['shards'])} files, "
               f"{human(build['sizeBytes'])}" + (f"; other builds: {', '.join(others)}" if others else ""))
    _say(args, f"manifest from {fetched.source}" + (" (hash checked)" if fetched.hash_checked else ""))

    out = Path(args.out).expanduser() if args.out else _default_out(found.slug)
    out.mkdir(parents=True, exist_ok=True)
    out = out.resolve()
    shards = build["shards"]
    for shard in shards:  # refuse unsafe paths before writing anything
        safe_target(out, shard["path"])
    need = sum(s["sizeBytes"] for s in shards)
    free = shutil.disk_usage(out).free
    if free < need * 1.02 - _present_bytes(out, shards):
        raise _Exit(EXIT_ERROR, f"not enough disk space in {out}: need about {human(need)}, "
                                f"{human(free)} free")
    _say(args, f"saving to {out}")

    progress = Progress(enabled=not args.json)
    results = []
    unusable_notes: set[str] = set()
    for i, shard in enumerate(shards, 1):
        candidates, unusable = plan_sources(shard, gateway_list, allowed)
        unusable_notes.update(unusable)
        label = f"[{i}/{len(shards)}] {shard['path']}"
        result = download_shard(session, shard, out, candidates, progress, label)
        results.append(result)
        for skip in result.skipped:
            if skip.get("mismatch"):
                used = f"; used {result.source.label} instead" if result.source else ""
                progress.line(f"  {skip['label']} served a copy of {shard['path']} that doesn't match{used}")
            else:
                progress.line(f"  {skip['label']} skipped: {skip['reason']}")
        if result.reused:
            progress.line(f"{label}  {human(result.size)}  already here, matches")
        elif result.ok and result.source is not None:
            rate = result.downloaded / max(result.seconds, 1e-6)
            resumed = f", resumed at {human(result.resumed_from)}" if result.resumed_from else ""
            progress.line(f"{label}  {human(result.size)}  from {result.source.label}  "
                          f"{result.seconds:.1f}s {human(int(rate))}/s{resumed}  ok")
        else:
            why = "no source listed" if not candidates else "no source had a matching copy"
            progress.line(f"{label}  FAILED: {why}")

    readme_path = None
    if fetched.readme is not None and "readme" in manifest:
        target = safe_target(out, manifest["readme"]["uri"])
        target.parent.mkdir(parents=True, exist_ok=True)
        tmp = target.with_name(target.name + ".part")
        tmp.write_bytes(fetched.readme)
        os.replace(tmp, target)
        readme_path = manifest["readme"]["uri"]

    failed = [r for r in results if not r.ok]
    registry_address = getattr(registry, "address", None)
    state = {
        "schema": STATE_SCHEMA,
        "slug": found.slug,
        "version": found.version,
        "repoId": found.repo_id,
        "commitHash": commit.commit_hash,
        "manifestCID": commit.manifest_cid,
        "build": build["id"],
        "registry": registry_address,
        "chainId": 11155111,
        "complete": not failed,
        "pulledAt": _dt.datetime.now(_dt.timezone.utc).replace(microsecond=0).isoformat(),
        "client": f"tessera-hub {__version__}",
    }
    _write_json(out / STATE_FILE, state)
    seconds = time.monotonic() - t0
    downloaded = sum(r.downloaded for r in results)
    payload: dict[str, Any] = {
        "ok": not failed,
        "exitCode": EXIT_INCOMPLETE if failed else EXIT_OK,
        "slug": found.slug,
        "version": found.version,
        "latestVersion": found.commit_count,
        "commitHash": commit.commit_hash,
        "manifestCID": commit.manifest_cid,
        "manifestSource": fetched.source,
        "manifestHashChecked": fetched.hash_checked,
        "build": build["id"],
        "out": str(out),
        "readme": readme_path,
        "files": [r.to_json() for r in results],
        "unusedSources": sorted(unusable_notes),
        "bytesDownloaded": downloaded,
        "seconds": round(seconds, 3),
        "notes": found.notes + fetched.notes,
    }
    _emit(args, payload)
    if failed:
        _say(args, f"{len(failed)} of {len(results)} files could not be downloaded with a matching "
                   "copy. Partial files were kept; run the same command again to resume.")
        return EXIT_INCOMPLETE
    _say(args, f"done: {len(results)} of {len(results)} files match the registry record "
               f"({human(build['sizeBytes'])}, {human(downloaded)} downloaded in {seconds:.1f}s)")
    _say(args, f"check again any time: tessera verify {_shell_path(out)}")
    return EXIT_OK


def _present_bytes(out: Path, shards: list[dict[str, Any]]) -> int:
    total = 0
    for shard in shards:
        for candidate in (out / shard["path"], out / (shard["path"] + ".part")):
            try:
                total += min(candidate.stat().st_size, shard["sizeBytes"])
                break
            except OSError:
                continue
    return total


def _shell_path(path: Path) -> str:
    text = str(path)
    return text if all(c.isalnum() or c in "/._-~" for c in text) else repr(text)


def _write_json(path: Path, data: dict[str, Any]) -> None:
    tmp = path.with_name(path.name + ".part")
    tmp.write_text(json.dumps(data, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    os.replace(tmp, path)


def cmd_pull(args: argparse.Namespace) -> int:
    return _run(args, _pull)


# --- verify ------------------------------------------------------------------
def _read_state(root: Path) -> dict[str, Any] | None:
    path = root / STATE_FILE
    if not path.is_file():
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        raise _Exit(EXIT_ERROR, f"{path} is not readable JSON; pass --slug instead") from None
    if not isinstance(data, dict) or data.get("schema") != STATE_SCHEMA:
        raise _Exit(EXIT_ERROR, f"{path} is not a tessera pull record; pass --slug instead")
    return data


def _verify(args: argparse.Namespace) -> int:
    from .download import human
    from .manifest import verify_manifest

    root = Path(args.path).expanduser()
    if not root.is_dir():
        raise _Exit(EXIT_ERROR, f"{root} is not a folder")
    root = root.resolve()
    state = _read_state(root)
    if args.slug is None and state is None:
        raise _Exit(EXIT_ERROR, f"no {STATE_FILE} in {root}; say which model with --slug NAME[@vN]")
    gateway_list = _gateways(args)
    registry = make_registry(args)
    session = make_session()
    if args.slug is not None:
        found = _resolve(args, registry, args.slug, None)
    else:
        assert state is not None
        commit_hash = state.get("commitHash")
        if not isinstance(commit_hash, str):
            raise _Exit(EXIT_ERROR, f"{STATE_FILE} has no commitHash; pass --slug instead")
        found = _resolve(args, registry, None, commit_hash)
    for note in found.notes:
        _say(args, f"note: {note}")
    fetched = _manifest(session, found.commit.manifest_cid, gateway_list)
    manifest = fetched.manifest
    wanted = args.build or (state.get("build") if state and args.slug is None else None)
    if wanted is not None:
        builds = [_pick_build(manifest, wanted)]
    else:
        builds = [b for b in manifest["builds"]
                  if any((root / s["path"]).exists() for s in b["shards"])]
        if not builds:
            raise _Exit(EXIT_MISMATCH, f"none of the files of {found.slug} v{found.version} are in {root}")
    subset = dict(manifest, builds=builds)
    report = verify_manifest(subset, root)
    files = sum(len(b["shards"]) for b in builds) + (1 if "readme" in manifest else 0)
    bad_paths = {f["path"] for f in report["failures"] if not f["kind"].startswith("build-")}
    matched = files - len(bad_paths)
    proof = _proof(registry, found, fetched) if args.proof else None
    payload: dict[str, Any] = {
        "ok": report["ok"],
        "exitCode": EXIT_OK if report["ok"] else EXIT_MISMATCH,
        "slug": found.slug,
        "version": found.version,
        "latestVersion": found.commit_count,
        "builds": [b["id"] for b in builds],
        "path": str(root),
        "files": files,
        "matching": matched,
        "bytes": report["checked"]["bytes"],
        "failures": report["failures"],
    }
    if proof is not None:
        payload["proof"] = proof
    _emit(args, payload)
    if not args.json:
        if report["ok"]:
            print(f"{matched} of {files} files match {found.slug} version {found.version} "
                  f"({human(report['checked']['bytes'])})")
        else:
            print(f"{matched} of {files} files match {found.slug} version {found.version}. Problems:")
            shown: set[str] = set()
            for failure in report["failures"]:
                is_build = failure["kind"].startswith("build-")
                if failure["path"] in shown or (is_build and bad_paths):
                    continue
                shown.add(failure["path"])
                print(f"  {failure['path']}: {_plain(failure)}")
        if found.version < found.commit_count:
            print(f"note: a newer version exists (v{found.commit_count}): tessera pull {found.slug}")
        if proof is not None:
            print()
            for key, label in (("version", "Version"), ("commitHash", "Version id"),
                               ("manifestCID", "Manifest"), ("manifestFrom", "Manifest fetched from"),
                               ("registry", "Registry"), ("block", "Block"), ("transaction", "Transaction"),
                               ("signer", "Signed by"), ("published", "Published")):
                if proof.get(key) is not None:
                    print(f"{label + ':':24}{proof[key]}")
    return EXIT_OK if report["ok"] else EXIT_MISMATCH


def _plain(failure: dict[str, Any]) -> str:
    kind = str(failure["kind"])
    messages: dict[str, str] = {
        "missing": "missing",
        "sha256-mismatch": "content differs from the manifest",
        "size-mismatch": f"content differs from the manifest ({failure['detail']})",
        "readme-sha256-mismatch": "content differs from the manifest",
        "unsafe-path": "points outside the folder",
        "not-regular-file": "not a regular file",
        "build-sha256-mismatch": "the files together differ from the manifest",
        "build-size-mismatch": str(failure["detail"]),
    }
    return messages.get(kind, f"{kind}: {failure['detail']}")


def _proof(registry: Any, found: Any, fetched: Any) -> dict[str, Any]:
    commit = found.commit
    located = registry.find_commit_tx(commit)
    published = _dt.datetime.fromtimestamp(commit.timestamp, _dt.timezone.utc)
    address = getattr(registry, "address", None)
    return {
        "version": f"v{found.version} of {found.commit_count}",
        "commitHash": commit.commit_hash,
        "repoId": found.repo_id,
        "manifestCID": commit.manifest_cid,
        "manifestFrom": fetched.source + (" (hash checked)" if fetched.hash_checked else ""),
        "registry": f"{address} on Ethereum Sepolia (chain 11155111)" if address else None,
        "block": None if located is None else located["block"],
        "transaction": None if located is None else f"{EXPLORER}/tx/{located['txHash']}",
        "signer": commit.author,
        "published": published.strftime("%Y-%m-%d %H:%M:%S UTC"),
    }


def cmd_verify(args: argparse.Namespace) -> int:
    return _run(args, _verify)


# --- argparse ------------------------------------------------------------------
def _common(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("--gateway", action="append", default=None, metavar="URL",
                        help="IPFS gateway to try first (repeatable); built-in list follows")
    parser.add_argument("--rpc-url", action="append", default=None, metavar="URL",
                        help="Sepolia RPC endpoint to try first (repeatable)")
    parser.add_argument("--registry", default=None, metavar="ADDRESS",
                        help="ModelRegistry address (default: the Tessera registry)")
    parser.add_argument("--json", action="store_true", help="print one JSON result; no progress")


def register(subparsers: argparse._SubParsersAction[argparse.ArgumentParser]) -> None:
    """Add ``pull`` and ``verify``."""
    pull = subparsers.add_parser(
        "pull", allow_abbrev=False, help="download a model and check every file",
        description="Download a model version from the registry and check every file "
                    "against its fingerprint while it downloads.",
        epilog="Exit codes: 0 done, 1 error, 2 usage, 3 not found, 4 manifest unavailable, "
               "5 download incomplete (run again to resume), 7 registry unreachable.",
    )
    pull.add_argument("ref", metavar="NAME[@vN]",
                      help="model name, e.g. archive/huggingfacetb/smollm2-135m-instruct or ...@v1")
    pull.add_argument("--build", default=None, metavar="NAME", help="which build (default: the first)")
    pull.add_argument("--out", default=None, metavar="DIR",
                      help="folder to save into (default: ~/tessera/models/NAME)")
    pull.add_argument("--source", default="auto",
                      choices=("auto", "https", "ipfs", "bittorrent", "filecoin", "arweave"),
                      help="only use one kind of source (default: auto, all with fallback)")
    _common(pull)
    pull.set_defaults(handler=cmd_pull)

    verify = subparsers.add_parser(
        "verify", allow_abbrev=False, help="check local files against the registry",
        description="Hash the files in a folder and compare them with the manifest the "
                    "registry points to.",
        epilog="Exit codes: 0 all match, 1 error, 2 usage, 3 not found, 4 manifest unavailable, "
               "6 files missing or different, 7 registry unreachable.",
    )
    verify.add_argument("path", metavar="PATH", help="folder written by `tessera pull`")
    verify.add_argument("--slug", default=None, metavar="NAME[@vN]",
                        help=f"model to compare with (default: read from PATH/{STATE_FILE})")
    verify.add_argument("--build", default=None, metavar="NAME", help="which build to check")
    verify.add_argument("--proof", action="store_true",
                        help="also print version id, manifest CID, registry, block and signer")
    _common(verify)
    verify.set_defaults(handler=cmd_verify)
