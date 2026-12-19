"""Build a reproducible manifest bundle and optionally publish it."""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

import requests

from . import providers, validation
from .providers import Scheme, Transaction


def _unique_fields(pairs: list[tuple[str, object]]) -> dict[str, object]:
    result: dict[str, object] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"duplicate JSON field {key!r}")
        result[key] = value
    return result


def _load(path: Path) -> object:
    try:
        return json.loads(
            path.read_bytes().decode("utf-8"), object_pairs_hook=_unique_fields
        )
    except (ValueError, RecursionError) as exc:
        raise ValueError(f"invalid JSON in {path}: {exc}") from exc


def build_bundle(manifest: Path, readme: Path | None = None) -> bytes:
    """Validate the source manifest and embed the exact UTF-8 README text."""
    from .manifest import validate_manifest

    obj = _load(manifest)
    validate_manifest(obj)
    if not isinstance(obj, dict):
        raise ValueError("manifest must be an object")
    metadata = obj.get("readme", {})
    if not isinstance(metadata, dict):
        raise ValueError("manifest readme must be an object")
    raw = (readme or manifest.with_name("README.md")).read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    for fields, key in (
        (metadata, "sha256"),
        (obj, "readmeSha256"),
        (obj, "readme_sha256"),
    ):
        if key in fields and fields[key] != digest:
            raise ValueError(f"README SHA-256 mismatch for {key}")
    embedded = {**metadata, "content": raw.decode("utf-8"), "sha256": digest}
    return json.dumps(
        {**obj, "readme": embedded},
        ensure_ascii=False,
        sort_keys=True,
        separators=(",", ":"),
        allow_nan=False,
    ).encode("utf-8")


def _encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _decode(value: object, field: str) -> bytes:
    if not isinstance(value, str) or not value:
        raise ValueError(f"missing transaction {field}")
    decoded = base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))
    if _encode(decoded) != value:
        raise ValueError(f"invalid base64url transaction {field}")
    return decoded


def _signed_transaction(path: Path, bundle: bytes) -> Transaction:
    tx = _load(path)
    if not isinstance(tx, dict) or tx.get("target") != "" or tx.get("quantity") != "0":
        raise ValueError(
            "expected a data-only transaction with empty target and quantity '0'"
        )
    if _decode(tx.get("data"), "data") != bundle:
        raise ValueError("signed transaction data differs from bundle")
    if "data_size" in tx and tx["data_size"] != str(len(bundle)):
        raise ValueError("transaction data_size differs from bundle size")
    signature = _decode(tx.get("signature"), "signature")
    expected = _encode(hashlib.sha256(signature).digest())
    if tx.get("id") != expected:
        raise ValueError("transaction id does not match signature")
    validation.validate_manifest_cid("ar://" + expected)
    return tx


def _endpoint(value: str | None) -> str:
    if not value:
        raise ValueError("--send requires --endpoint")
    url = urlsplit(value)
    if (
        url.scheme not in ("http", "https")
        or not url.hostname
        or url.port == 0
        or url.username is not None
        or "?" in value
        or "#" in value
        or any(c.isspace() for c in value)
        or "\\" in value
    ):
        raise ValueError(
            "expected an HTTP(S) endpoint without credentials, query or fragment"
        )
    return value.rstrip("/")


def _identifier(value: str, scheme: Scheme) -> str:
    validation.validate_manifest_cid(value)
    prefix = scheme + "://"
    return validation.validate_manifest_cid(prefix + value.removeprefix(prefix))


def _run(args: argparse.Namespace) -> dict[str, object]:
    if args.send and (args.dry_run or args.provider == "dry-run"):
        raise ValueError("dry-run cannot be combined with --send")
    provider = providers.PROVIDERS.get(args.provider)
    if provider is None and args.provider != "dry-run":
        raise ValueError("unknown provider")
    endpoint = _endpoint(args.endpoint) if args.send else ""
    bundle = build_bundle(args.manifest, args.readme)
    tx = None
    if args.signed_tx is not None:
        if provider is None or provider.scheme != "ar":
            raise ValueError("--signed-tx is only valid for Arweave")
        tx = _signed_transaction(args.signed_tx, bundle)
    elif args.send and provider is not None and provider.scheme == "ar":
        raise ValueError("Arweave requires --signed-tx")
    if args.bundle_out is not None:
        # Exclusive creation protects inputs even through symlinks or hard links.
        with args.bundle_out.open("xb") as stream:
            stream.write(bundle)
    if args.send and provider is not None:
        result = provider.upload(bundle, endpoint=endpoint, signed_tx=tx)
        cid = _identifier(result, provider.scheme)
        if tx is not None and cid != "ar://" + str(tx["id"]):
            raise ValueError("provider returned a different transaction id")
    else:
        cid = validation.validate_manifest_cid(validation.raw_cid(bundle))
    return {"manifestCID": cid, "provider": args.provider, "published": args.send}


def handle(args: argparse.Namespace) -> int:
    try:
        result = _run(args)
    except requests.RequestException as exc:
        raise ValueError(f"upload failed: {exc}") from exc
    except OSError as exc:
        raise ValueError(f"pin file error: {exc}") from exc
    print(json.dumps(result))
    return 0


def register(subparsers: argparse._SubParsersAction[Any]) -> None:
    parser = subparsers.add_parser(
        "pin", help="preview or publish a manifest and README", allow_abbrev=False
    )
    parser.add_argument("manifest", type=Path, metavar="MANIFEST")
    parser.add_argument(
        "--provider", required=True, choices=[*providers.PROVIDERS, "dry-run"]
    )
    parser.add_argument(
        "--readme", type=Path, metavar="PATH", help="default: adjacent README.md"
    )
    parser.add_argument(
        "--endpoint", metavar="URL", help="provider base URL, required to send"
    )
    parser.add_argument(
        "--bundle-out", type=Path, metavar="PATH", help="create a new bundle file"
    )
    parser.add_argument(
        "--signed-tx", type=Path, metavar="PATH", help="signed Arweave JSON"
    )
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument(
        "--dry-run", action="store_true", help="offline preview (default)"
    )
    mode.add_argument(
        "--send", action="store_true", help="publish to the supplied endpoint"
    )
    parser.set_defaults(handler=handle)
