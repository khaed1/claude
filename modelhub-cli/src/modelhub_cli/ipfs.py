"""Fetch small IPFS objects (manifests) from public gateways and check them.

Gateways are not trusted. Every block is requested in the trustless raw form
(``?format=raw``) and its hash is compared with the CID before it is used:

* ``raw`` CIDs (how ``pin`` publishes manifest bundles): one block, which is
  the file itself.
* ``dag-pb`` CIDs (CIDv0 ``Qm...`` and UnixFS files): the root block is
  decoded and its child blocks are fetched and checked the same way.
* ``dag-json``: one block holding the JSON.

Arweave ids (``ar://``) are fetched from arweave.net. They are not content
hashes, so that copy cannot be hash-checked here; the manifest's structure is
still validated and every file it lists is still checked against its SHA-256.
"""

from __future__ import annotations

import hashlib
import json
import re
from collections.abc import Callable, Iterable
from dataclasses import dataclass, field
from typing import Any, Final
from urllib.parse import urlsplit

from multiformats import CID

from .manifest import _reject_constant, _reject_duplicate_keys, validate_manifest

__all__ = [
    "DEFAULT_GATEWAYS",
    "ManifestUnavailable",
    "FetchedManifest",
    "gateways",
    "fetch_cid",
    "parse_manifest_document",
    "fetch_manifest",
]

# Tried in order. Content is hash-checked, so any of them may be used.
DEFAULT_GATEWAYS: Final[tuple[str, ...]] = (
    "https://gateway.pinata.cloud",
    "https://ipfs.filebase.io",
    "https://trustless-gateway.link",
    "https://ipfs.io",
    "https://dweb.link",
)
ARWEAVE_GATEWAY: Final = "https://arweave.net"
MAX_DOCUMENT_BYTES: Final = 8 << 20
_ARWEAVE_RE: Final = re.compile(r"[A-Za-z0-9_-]{43}")
MAX_BLOCKS: Final = 64
_TIMEOUT: Final = (15, 60)
_HASHES: Final[dict[str, Callable[[bytes], bytes]]] = {
    "sha2-256": lambda b: hashlib.sha256(b).digest(),
    "sha2-512": lambda b: hashlib.sha512(b).digest(),
    "sha3-256": lambda b: hashlib.sha3_256(b).digest(),
    "sha3-512": lambda b: hashlib.sha3_512(b).digest(),
    "blake2b-256": lambda b: hashlib.blake2b(b, digest_size=32).digest(),
}


class ManifestUnavailable(ValueError):
    """No gateway returned a manifest that matches its CID, or it is invalid."""


class _BadBlock(Exception):
    pass


@dataclass
class FetchedManifest:
    manifest: dict[str, Any]
    readme: bytes | None
    raw: bytes
    source: str
    hash_checked: bool
    notes: list[str] = field(default_factory=list)


def gateways(extra: Iterable[str] | None = None, env: str | None = None) -> list[str]:
    """``--gateway`` values first, then ``TESSERA_GATEWAYS`` (comma list) or the defaults."""
    out: list[str] = []
    configured = [g.strip() for g in (env or "").split(",") if g.strip()]
    for url in [*(extra or []), *(configured or DEFAULT_GATEWAYS)]:
        parsed = urlsplit(url)
        if parsed.scheme not in ("http", "https") or not parsed.hostname:
            raise ValueError(f"gateway must be an http(s) URL: {url[:80]!r}")
        if parsed.query or parsed.fragment:
            raise ValueError(f"gateway URL must not have a query or fragment: {url[:80]!r}")
        clean = url.rstrip("/")
        if clean.endswith("/ipfs"):
            clean = clean[: -len("/ipfs")]
        if clean not in out:
            out.append(clean)
    return out


def host(url: str) -> str:
    return urlsplit(url).hostname or url


# --- protobuf (dag-pb / UnixFS) -------------------------------------------
def _varint(data: bytes, pos: int) -> tuple[int, int]:
    value = shift = 0
    while True:
        if pos >= len(data) or shift > 63:
            raise _BadBlock("truncated varint")
        byte = data[pos]
        pos += 1
        value |= (byte & 0x7F) << shift
        if not byte & 0x80:
            return value, pos
        shift += 7


def _fields(data: bytes) -> list[tuple[int, int | bytes]]:
    out: list[tuple[int, int | bytes]] = []
    pos = 0
    while pos < len(data):
        key, pos = _varint(data, pos)
        number, wire = key >> 3, key & 7
        if wire == 0:
            value, pos = _varint(data, pos)
            out.append((number, value))
        elif wire == 2:
            length, pos = _varint(data, pos)
            if pos + length > len(data):
                raise _BadBlock("truncated field")
            out.append((number, data[pos : pos + length]))
            pos += length
        else:
            raise _BadBlock(f"unsupported protobuf wire type {wire}")
    return out


def _dag_pb(block: bytes) -> tuple[bytes, list[bytes]]:
    """Return (UnixFS file data, child CIDs) of a dag-pb block."""
    links: list[bytes] = []
    unixfs = b""
    for number, value in _fields(block):
        if number == 2 and isinstance(value, bytes):
            for n, v in _fields(value):
                if n == 1 and isinstance(v, bytes):
                    links.append(v)
        elif number == 1 and isinstance(value, bytes):
            unixfs = value
    kind = 0
    data = b""
    for number, value in _fields(unixfs):
        if number == 1 and isinstance(value, int):
            kind = value
        elif number == 2 and isinstance(value, bytes):
            data = value
    if kind not in (0, 2):  # Raw or File
        raise _BadBlock("the CID is not a single file (UnixFS type %d)" % kind)
    return data, links


# --- block fetch ----------------------------------------------------------
def _check(cid: Any, block: bytes) -> None:
    fn = _HASHES.get(cid.hashfun.name)
    if fn is None:
        raise _BadBlock(f"hash function {cid.hashfun.name} cannot be checked here")
    if fn(block) != bytes(cid.raw_digest):
        raise _BadBlock("served data that does not match the CID")


def _get(session: Any, url: str, limit: int, headers: dict[str, str] | None = None) -> bytes:
    resp = session.get(url, headers=headers or {}, timeout=_TIMEOUT, stream=True)
    try:
        if resp.status_code != 200:
            raise _BadBlock(f"HTTP {resp.status_code}")
        chunks: list[bytes] = []
        size = 0
        for chunk in resp.iter_content(1 << 16):
            size += len(chunk)
            if size > limit:
                raise _BadBlock(f"response larger than {limit} bytes")
            chunks.append(chunk)
        return b"".join(chunks)
    finally:
        close = getattr(resp, "close", None)
        if callable(close):
            close()


def _block(session: Any, gateway: str, cid: Any, limit: int) -> bytes:
    text = str(cid) if cid.version == 0 else cid.encode("base32")
    url = f"{gateway}/ipfs/{text}?format=raw"
    block = _get(session, url, limit, {"Accept": "application/vnd.ipld.raw"})
    _check(cid, block)
    return block


def fetch_cid(session: Any, gateway: str, cid_text: str, limit: int = MAX_DOCUMENT_BYTES) -> bytes:
    """Fetch the file behind ``cid_text`` from one gateway, checking every block."""
    root = CID.decode(cid_text)
    codec = root.codec.name
    if codec in ("raw", "dag-json"):
        return _block(session, gateway, root, limit)
    if codec != "dag-pb":
        raise _BadBlock(f"CID codec {codec} is not a file")
    out = bytearray()
    budget = [MAX_BLOCKS]

    def walk(cid: Any) -> None:
        budget[0] -= 1
        if budget[0] < 0:
            raise _BadBlock("file has too many blocks for a manifest")
        block = _block(session, gateway, cid, limit)
        if cid.codec.name == "raw":
            out.extend(block)
        else:
            data, links = _dag_pb(block)
            out.extend(data)
            for link in links:
                walk(CID.decode(link))
        if len(out) > limit:
            raise _BadBlock(f"file larger than {limit} bytes")

    walk(root)
    return bytes(out)


# --- manifest -------------------------------------------------------------
def parse_manifest_document(data: bytes) -> tuple[dict[str, Any], bytes | None]:
    """Parse a manifest or a ``pin`` bundle (manifest + embedded README).

    The embedded README must match ``readme.sha256``; it is returned separately
    and the manifest is validated without it.
    """
    try:
        doc = json.loads(
            data.decode("utf-8"),
            object_pairs_hook=_reject_duplicate_keys,
            parse_constant=_reject_constant,
        )
    except (UnicodeDecodeError, ValueError, RecursionError) as exc:
        raise ManifestUnavailable(f"the manifest is not valid JSON: {exc}") from None
    if not isinstance(doc, dict):
        raise ManifestUnavailable("the manifest is not a JSON object")
    readme_bytes: bytes | None = None
    readme = doc.get("readme")
    if isinstance(readme, dict) and "content" in readme:
        content = readme["content"]
        if not isinstance(content, str):
            raise ManifestUnavailable("the embedded README is not text")
        readme_bytes = content.encode("utf-8")
        if hashlib.sha256(readme_bytes).hexdigest() != readme.get("sha256"):
            raise ManifestUnavailable("the embedded README does not match its SHA-256")
        doc["readme"] = {k: v for k, v in readme.items() if k != "content"}
    try:
        validate_manifest(doc)
    except ValueError as exc:
        raise ManifestUnavailable(f"the manifest is not valid: {exc}") from None
    return doc, readme_bytes


def fetch_manifest(session: Any, manifest_cid: str, gateway_list: list[str]) -> FetchedManifest:
    """Fetch and check the manifest a registry commit points to."""
    ref = manifest_cid
    notes: list[str] = []
    # Same rule as validation.validate_manifest_cid: 43 base64url chars is Arweave.
    if ref.startswith("ar://") or _ARWEAVE_RE.fullmatch(ref):
        txid = ref.removeprefix("ar://")
        url = f"{ARWEAVE_GATEWAY}/{txid}"
        try:
            data = _get(session, url, MAX_DOCUMENT_BYTES)
        except Exception as exc:
            raise ManifestUnavailable(f"could not fetch the manifest from Arweave: {_why(exc)}") from None
        manifest, readme = parse_manifest_document(data)
        notes.append("Arweave copy: structure checked; files are still checked one by one")
        return FetchedManifest(manifest, readme, data, host(url), False, notes)
    cid_text = ref.removeprefix("ipfs://")
    try:
        CID.decode(cid_text)
    except Exception:
        raise ManifestUnavailable(f"the registry holds an unreadable manifest id {ref!r}") from None
    for gateway in gateway_list:
        try:
            data = fetch_cid(session, gateway, cid_text)
        except Exception as exc:  # any gateway problem: try the next one
            notes.append(f"{host(gateway)}: {_why(exc)}")
            continue
        manifest, readme = parse_manifest_document(data)
        return FetchedManifest(manifest, readme, data, host(gateway), True, notes)
    raise ManifestUnavailable(
        "no IPFS gateway returned the manifest (" + "; ".join(notes) + "). "
        "Try again later or add one with --gateway URL."
    )


def _why(exc: BaseException) -> str:
    if isinstance(exc, _BadBlock):
        return str(exc)
    name = exc.__class__.__name__
    return {"ConnectTimeout": "timed out", "ReadTimeout": "timed out",
            "ConnectionError": "could not connect", "SSLError": "TLS error"}.get(name, name)
