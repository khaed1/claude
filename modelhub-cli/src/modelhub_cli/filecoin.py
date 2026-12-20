"""``filecoin upload``: store manifest shards on Filecoin Onchain Cloud (Warm Storage).

The default is an offline preview: every shard of the chosen builds is re-checked
(size and SHA-256) against the manifest and the plan is printed. Nothing is
uploaded and nothing is paid.

With ``--send`` the shards are re-checked again, then handed to the Synapse SDK
(``@filoz/synapse-sdk``, JavaScript) through a small Node bridge shipped with this
package. The CLI still holds no key: the bridge gives the SDK a bare address, so
the wallet behind ``--rpc-url`` signs every transaction and EIP-712 message.
Storage is paid in USDFC from the payer's Filecoin Pay account. If that account
needs a deposit or the Warm Storage operator approval, the run stops and says how
much, unless ``--fund`` allows the deposit.

``--write-manifest`` writes a copy of the manifest with a ``filecoin`` source on
every uploaded shard: the ref is the piece's PieceCID (v2, ``bafkzcib…``).
``--https-mirrors`` also adds each storage provider's retrieval URL as an
``https`` source. The input manifest is never changed.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
from argparse import _SubParsersAction
from importlib import resources
from pathlib import Path
from typing import Any, Final
from urllib.parse import urlsplit

from . import manifest as mf
from .validation import validate_address

__all__ = ["NETWORKS", "plan_upload", "apply_results", "register"]

NETWORKS: Final = {"calibration": 314159, "mainnet": 314}
SOURCE_TYPE: Final = "filecoin"
SOURCE_TAG: Final = "modelhub"
MIN_PIECE_BYTES: Final = 127
MAX_PIECE_BYTES: Final = 68_182_605_824  # 64 GiB padded, fr32-adjusted (PDP limit)
MAX_COPIES: Final = 8
MAX_PARALLEL: Final = 16
BRIDGE: Final = "filecoin_bridge.mjs"
_PIECE_CID_RE: Final = re.compile(r"bafkzcib[a-z2-7]{20,200}")
_BRIDGE_TIMEOUT_S: Final = 24 * 3600


def _check_file(shard: dict[str, Any], root: Path, build_id: str) -> Path:
    """Resolve a shard inside ``root`` and confirm its size and SHA-256 match the manifest."""
    state, real = mf._resolve_inside(root, shard["path"])
    if state != "ok" or real is None:
        raise ValueError(f"shard {shard['path']} of build {build_id} is {state}")
    sha = hashlib.sha256()
    size = 0
    with real.open("rb") as handle:
        while chunk := handle.read(mf._CHUNK):
            sha.update(chunk)
            size += len(chunk)
    if size != shard["sizeBytes"]:
        raise ValueError(f"{shard['path']}: size {size}, manifest says {shard['sizeBytes']}")
    if sha.hexdigest() != shard["sha256"]:
        raise ValueError(f"{shard['path']}: sha256 differs from the manifest")
    if size > MAX_PIECE_BYTES:
        raise ValueError(
            f"{shard['path']}: {size} bytes is outside the Filecoin piece range "
            f"{MIN_PIECE_BYTES}..{MAX_PIECE_BYTES}"
        )
    return real


def plan_upload(
    doc: dict[str, Any], root: Path, builds: list[str] | None, skipped: list[str] | None = None
) -> list[dict[str, Any]]:
    """Verified list of shards to upload: ``{build, index, label, path, sizeBytes, sha256}``.

    Shards smaller than a Filecoin piece (127 bytes) are checked but left out; their labels are
    appended to ``skipped`` when given. They keep their other sources.
    """
    wanted = set(builds or [])
    unknown = wanted - {b["id"] for b in doc["builds"]}
    if unknown:
        raise ValueError("unknown build id(s): " + ", ".join(sorted(unknown)))
    plan = []
    for build in doc["builds"]:
        if wanted and build["id"] not in wanted:
            continue
        for shard in build["shards"]:
            real = _check_file(shard, root, build["id"])
            if shard["sizeBytes"] < MIN_PIECE_BYTES:
                if skipped is not None:
                    skipped.append(f"{build['id']}/{shard['path']}")
                continue
            plan.append({
                "build": build["id"],
                "index": shard["index"],
                "label": f"{build['id']}/{shard['path']}",
                "path": str(real),
                "sizeBytes": shard["sizeBytes"],
                "sha256": shard["sha256"],
            })
    if not plan:
        raise ValueError("the manifest has no shards to upload")
    return plan


def apply_results(
    doc: dict[str, Any], plan: list[dict[str, Any]], files: list[dict[str, Any]], *, https_mirrors: bool
) -> dict[str, Any]:
    """Copy of ``doc`` with a ``filecoin`` source (and optionally https mirrors) per uploaded shard."""
    if len(files) != len(plan):
        raise ValueError("the bridge returned a different number of files than were sent")
    updated: dict[str, Any] = json.loads(json.dumps(doc))
    by_key = {(b["id"], s["index"]): s for b in updated["builds"] for s in b["shards"]}
    for item, result in zip(plan, files, strict=True):
        if result.get("label") != item["label"]:
            raise ValueError(f"bridge result for {result.get('label')!r} does not match {item['label']!r}")
        piece_cid = result.get("pieceCid")
        if not isinstance(piece_cid, str) or not _PIECE_CID_RE.fullmatch(piece_cid):
            raise ValueError(f"bridge returned an invalid PieceCID for {item['label']}")
        shard = by_key[(item["build"], item["index"])]
        new = [{"type": SOURCE_TYPE, "ref": piece_cid}]
        if https_mirrors:
            for copy in result.get("copies", []):
                url = copy.get("retrievalUrl")
                parts = urlsplit(url) if isinstance(url, str) else None
                if parts is None or parts.scheme != "https" or not parts.netloc or any(c.isspace() for c in url):
                    continue
                new.append({"type": "https", "ref": url})
        refs = {(s["type"], s["ref"]) for s in new}
        kept = [s for s in shard["sources"] if (s.get("type"), s.get("ref")) not in refs]
        if len(kept) + len(new) > mf.MAX_SOURCES_PER_SHARD:
            raise ValueError(f"shard {shard['path']} would have more than {mf.MAX_SOURCES_PER_SHARD} sources")
        shard["sources"] = [*kept, *new]
    mf.validate_manifest(updated)
    return updated


def _usdfc(base_units: object) -> str:
    """USDFC base units (18 decimals) as a plain decimal string."""
    try:
        value = int(str(base_units))
    except ValueError:
        return "an unknown amount of"
    whole, frac = divmod(value, 10**18)
    return f"{whole}.{frac:018d}".rstrip("0").rstrip(".")


def _synapse_dir(value: str | None) -> Path:
    raw = value or os.environ.get("MODELHUB_SYNAPSE_DIR")
    if not raw:
        raise ValueError(
            "--synapse-dir (or MODELHUB_SYNAPSE_DIR) is required to send: a folder where "
            "`npm install @filoz/synapse-sdk@3 viem` was run"
        )
    path = Path(raw).expanduser().resolve()
    if not (path / "node_modules" / "@filoz" / "synapse-sdk" / "package.json").is_file():
        raise ValueError(f"{path} has no node_modules/@filoz/synapse-sdk; run `npm install @filoz/synapse-sdk@3 viem` there")
    return path


def _rpc_url(value: str | None) -> str:
    url = value or os.environ.get("MODELHUB_FILECOIN_RPC_URL")
    if not url:
        raise ValueError("--rpc-url (or MODELHUB_FILECOIN_RPC_URL) is required to send: a Filecoin RPC whose wallet signs")
    parts = urlsplit(url)
    if parts.scheme not in ("http", "https") or not parts.netloc or any(c.isspace() for c in url):
        raise ValueError("--rpc-url must be an http(s) URL")
    return url


def run_bridge(job: dict[str, Any], synapse_dir: Path) -> tuple[int, dict[str, Any]]:
    """Run the Node bridge with ``job`` on stdin; return (exit code, parsed JSON result)."""
    node = shutil.which("node")
    if node is None:
        raise ValueError("Node.js (node, version 20 or later) is required to send")
    script = resources.files("modelhub_cli").joinpath("js", BRIDGE).read_text(encoding="utf-8")
    proc = subprocess.run(  # noqa: S603 - fixed argv, no shell
        [node, "--input-type=module", "-e", script],
        input=json.dumps(job).encode("utf-8"),
        stdout=subprocess.PIPE,
        stderr=None,
        cwd=synapse_dir,
        timeout=_BRIDGE_TIMEOUT_S,
        check=False,
    )
    lines = [line for line in proc.stdout.decode("utf-8", "replace").splitlines() if line.strip()]
    try:
        result = json.loads(lines[-1]) if lines else None
    except json.JSONDecodeError:
        result = None
    if not isinstance(result, dict):
        raise ValueError(f"the Filecoin bridge exited with code {proc.returncode} and no result")
    return proc.returncode, result


def cmd_upload(args: argparse.Namespace) -> int:
    """Handler for ``filecoin upload MANIFEST DIR``."""
    if args.send and args.dry_run:
        raise ValueError("--dry-run cannot be combined with --send")
    if not 1 <= args.copies <= MAX_COPIES:
        raise ValueError(f"--copies must be from 1 to {MAX_COPIES}")
    if not 1 <= args.parallel <= MAX_PARALLEL:
        raise ValueError(f"--parallel must be from 1 to {MAX_PARALLEL}")
    manifest_path = Path(args.manifest).resolve()
    root = mf._existing_dir(args.dir)
    doc = mf._load_json(manifest_path, mf.MAX_MANIFEST_BYTES, "manifest")
    mf.validate_manifest(doc)
    too_small: list[str] = []
    plan = plan_upload(doc, root, args.build, too_small)
    for label in too_small:
        print(f"warning: {label} is smaller than a Filecoin piece ({MIN_PIECE_BYTES} bytes) and is not "
              "uploaded; give it another source (https, ipfs)", file=sys.stderr)
    summary: dict[str, Any] = {
        "network": args.network,
        "chainId": NETWORKS[args.network],
        "copies": args.copies,
        "shards": [{k: p[k] for k in ("label", "sizeBytes", "sha256")} for p in plan],
        "totalBytes": sum(p["sizeBytes"] for p in plan),
    }
    if too_small:
        summary["skippedTooSmall"] = too_small
    if not args.send:
        print(json.dumps({"ok": True, "sent": False, **summary}, indent=2, sort_keys=True))
        return 0

    sender = args.sender or os.environ.get("MODELHUB_FROM")
    if not sender:
        raise ValueError("--from (or MODELHUB_FROM) is required to send")
    job = {
        "network": args.network,
        "rpcUrl": _rpc_url(args.rpc_url),
        "from": validate_address(sender),
        "copies": args.copies,
        "parallel": args.parallel,
        "fund": bool(args.fund),
        "source": SOURCE_TAG,
        "files": [{k: p[k] for k in ("label", "path", "sizeBytes")} for p in plan],
    }
    code, result = run_bridge(job, _synapse_dir(args.synapse_dir))
    if result.get("reason") == "funding-needed":
        funding = result.get("funding") or {}
        print(json.dumps({"ok": False, "sent": False, **summary, "funding": funding}, indent=2, sort_keys=True))
        raise ValueError(
            f"the payer's Filecoin Pay account needs a deposit of {_usdfc(funding.get('depositUSDFCBaseUnits'))} USDFC"
            + (" and the Warm Storage operator approval" if funding.get("includesApproval") else "")
            + "; nothing was uploaded. Re-run with --fund to allow it."
        )
    if code != 0 or not result.get("ok"):
        raise ValueError(f"Filecoin upload failed: {result.get('error', 'unknown error')}")
    files = result.get("files")
    if not isinstance(files, list):
        raise ValueError("the Filecoin bridge returned no files")
    incomplete = [f.get("label") for f in files if not f.get("complete")]
    out: dict[str, Any] = {
        "ok": not incomplete,
        "sent": True,
        **summary,
        "payer": result.get("payer"),
        "fundingTx": result.get("fundingTx"),
        "files": files,
    }
    if incomplete:
        out["incomplete"] = incomplete
    if args.write_manifest is not None:
        if incomplete:
            out["writtenManifest"] = None
            out["note"] = "not all requested copies were made; the manifest was not written"
        else:
            updated = apply_results(doc, plan, files, https_mirrors=args.https_mirrors)
            encoded = mf._encode_manifest(updated)
            target = Path(args.write_manifest).resolve()
            mf._atomic_write(target, encoded)
            out["writtenManifest"] = str(target)
            out["writtenManifestSha256"] = hashlib.sha256(encoded).hexdigest()
    print(json.dumps(out, indent=2, sort_keys=True))
    return 0 if not incomplete else 1


def register(subparsers: _SubParsersAction[argparse.ArgumentParser]) -> None:
    """Add the ``filecoin`` command group (``upload``)."""
    group = subparsers.add_parser(
        "filecoin", help="store shards on Filecoin Onchain Cloud (preview by default)", allow_abbrev=False
    )
    actions = group.add_subparsers(dest="filecoin_command", metavar="{upload}", required=True)
    up = actions.add_parser(
        "upload",
        help="re-check shards against the manifest, then upload them with --send",
        allow_abbrev=False,
    )
    up.add_argument("manifest", help="manifest JSON file")
    up.add_argument("dir", help="directory holding the shards")
    up.add_argument("--build", action="append", metavar="ID", help="only this build (repeatable)")
    up.add_argument("--network", choices=sorted(NETWORKS), default="calibration", help="default: calibration")
    up.add_argument("--copies", type=int, default=2, metavar="N", help="storage providers per piece (default 2)")
    up.add_argument("--parallel", type=int, default=4, metavar="N",
                    help="files uploaded at once (default 4); in-flight uploads share one on-chain commit")
    up.add_argument("--rpc-url", metavar="URL", help="Filecoin RPC whose wallet signs (or MODELHUB_FILECOIN_RPC_URL)")
    up.add_argument("--from", dest="sender", metavar="ADDRESS", help="payer address (or MODELHUB_FROM)")
    up.add_argument("--synapse-dir", metavar="DIR", help="folder with @filoz/synapse-sdk installed (or MODELHUB_SYNAPSE_DIR)")
    up.add_argument("--fund", action="store_true", help="allow the USDFC deposit / operator approval the upload needs")
    up.add_argument("--https-mirrors", action="store_true", help="also add each provider's retrieval URL as an https source")
    up.add_argument("--write-manifest", metavar="PATH", help="write a copy of the manifest with filecoin sources")
    mode = up.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true", help="offline preview (default)")
    mode.add_argument("--send", action="store_true", help="upload and pay")
    up.set_defaults(handler=cmd_upload)
