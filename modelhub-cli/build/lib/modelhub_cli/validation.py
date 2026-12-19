"""Shared input validators for modelhub-cli.

Rules mirror ``src/interfaces/ModelHubSpec.sol`` of the deployed 26d45bc
contracts (launch-3792), and tighten them where the contract only checks
lengths:

* ``isValidSlug``: 3..96 bytes of ``a-z 0-9 - _ . /`` with ``a-z``/``0-9`` at
  both ends (adjacent internal separators are allowed).
* ``isValidManifestCID``: 1..128 bytes. The CLI additionally requires an
  immutable content address: a complete IPFS CIDv0/CIDv1 or an Arweave
  transaction id, bare or with a matching ``ipfs://`` / ``ar://`` prefix.
* ``isValidChangelogURI``: at most 256 bytes (may be empty).

Every validator raises :class:`ValueError` on bad input. String validators
return the exact input unchanged on success.
"""

from __future__ import annotations

import base64
import hashlib
import re
from typing import Final

from eth_utils.address import is_checksum_address, to_checksum_address
from multiformats import CID

__all__ = [
    "MIN_SLUG_LENGTH",
    "MAX_SLUG_LENGTH",
    "MIN_CID_LENGTH",
    "MAX_CID_LENGTH",
    "MAX_CHANGELOG_URI_LENGTH",
    "validate_slug",
    "validate_manifest_cid",
    "validate_changelog_uri",
    "parse_bytes32",
    "validate_address",
    "raw_cid",
]

# --- ModelHubSpec (26d45bc) constants -------------------------------------
MIN_SLUG_LENGTH: Final = 3
MAX_SLUG_LENGTH: Final = 96
MIN_CID_LENGTH: Final = 1
MAX_CID_LENGTH: Final = 128
MAX_CHANGELOG_URI_LENGTH: Final = 256

_ALNUM: Final = frozenset(b"abcdefghijklmnopqrstuvwxyz0123456789")
_SLUG_INNER: Final = _ALNUM | frozenset(b"-_./")

_IPFS_PREFIX: Final = "ipfs://"
_AR_PREFIX: Final = "ar://"

# Multibases accepted for CIDv1 strings (multibase prefix char -> name).
_ALLOWED_MULTIBASES: Final = frozenset(
    {
        "base32",  # b
        "base32upper",  # B
        "base58btc",  # z
        "base36",  # k
        "base36upper",  # K
        "base16",  # f
        "base16upper",  # F
        "base64url",  # u
    }
)
# Content codecs that address immutable IPFS data. libp2p-key (IPNS names)
# and everything else are refused.
_ALLOWED_CODECS: Final = frozenset({"dag-pb", "raw", "dag-cbor", "dag-json"})
# Hash functions with their mandatory digest length in bytes. identity and
# truncated/variable-size digests are refused.
_ALLOWED_HASHES: Final = {
    "sha2-256": 32,
    "sha2-512": 64,
    "sha3-256": 32,
    "sha3-512": 64,
    "blake2b-256": 32,
    "blake3": 32,
}

_ARWEAVE_RE: Final = re.compile(r"[A-Za-z0-9_-]{43}")
_CID_CHARS_RE: Final = re.compile(r"[A-Za-z0-9_-]+")
_BYTES32_RE: Final =re.compile(r"0x[0-9a-fA-F]{64}")
_ADDRESS_RE: Final = re.compile(r"0x[0-9a-fA-F]{40}")


def _require_str(value: object, what: str) -> str:
    if not isinstance(value, str):
        raise ValueError(f"{what} must be a str, got {type(value).__name__}")
    return value


def _utf8(value: str, what: str) -> bytes:
    try:
        return value.encode("utf-8")
    except UnicodeEncodeError as exc:
        raise ValueError(f"{what} is not encodable as UTF-8") from exc


# --- slug -----------------------------------------------------------------
def validate_slug(slug: str) -> str:
    """Return ``slug`` unchanged if ``ModelHubSpec.isValidSlug`` accepts it."""
    _require_str(slug, "slug")
    raw = _utf8(slug, "slug")
    n = len(raw)
    if n < MIN_SLUG_LENGTH or n > MAX_SLUG_LENGTH:
        raise ValueError(
            f"slug must be {MIN_SLUG_LENGTH}-{MAX_SLUG_LENGTH} bytes, got {n}"
        )
    if raw[0] not in _ALNUM or raw[-1] not in _ALNUM:
        raise ValueError("slug must start and end with a-z or 0-9")
    for i in range(1, n - 1):
        if raw[i] not in _SLUG_INNER:
            raise ValueError(
                f"slug has invalid byte 0x{raw[i]:02x} at offset {i}; "
                "allowed: a-z 0-9 - _ . /"
            )
    return slug


# --- changelog ------------------------------------------------------------
def validate_changelog_uri(uri: str) -> str:
    """Return ``uri`` unchanged if it is at most 256 UTF-8 bytes (may be empty)."""
    _require_str(uri, "changelog URI")
    n = len(_utf8(uri, "changelog URI"))
    if n > MAX_CHANGELOG_URI_LENGTH:
        raise ValueError(
            f"changelog URI must be at most {MAX_CHANGELOG_URI_LENGTH} bytes, got {n}"
        )
    return uri


# --- manifest CID ---------------------------------------------------------
def _check_arweave_id(value: str) -> None:
    if not _ARWEAVE_RE.fullmatch(value):
        raise ValueError(
            "Arweave transaction id must be exactly 43 base64url characters"
        )
    decoded = base64.urlsafe_b64decode(value + "=")
    if len(decoded) != 32:  # pragma: no cover - guaranteed by length
        raise ValueError("Arweave transaction id must decode to 32 bytes")
    if base64.urlsafe_b64encode(decoded).rstrip(b"=").decode("ascii") != value:
        raise ValueError("Arweave transaction id is not canonical base64url")


def _check_ipfs_cid(value: str) -> None:
    # Union of every accepted multibase alphabet (base64url adds - and _).
    if not _CID_CHARS_RE.fullmatch(value):
        raise ValueError("CID contains characters outside its multibase alphabet")
    try:
        cid = CID.decode(value)
        version = cid.version
        base_name = cid.base.name
        codec_name = cid.codec.name
        hash_name = cid.hashfun.name
        digest_len = len(cid.raw_digest)
    except Exception as exc:  # multiformats raises many error types
        raise ValueError(f"not a valid CID: {exc}") from exc
    if version == 0:
        if not (len(value) == 46 and value.startswith("Qm")):
            raise ValueError("CIDv0 must be 46 base58btc characters starting with Qm")
    elif version == 1:
        if base_name not in _ALLOWED_MULTIBASES:
            raise ValueError(f"multibase {base_name} is not accepted")
    else:  # pragma: no cover - multiformats only supports v0/v1
        raise ValueError(f"CID version {version} is not supported")
    if codec_name not in _ALLOWED_CODECS:
        raise ValueError(
            f"CID codec {codec_name} is not an immutable content codec"
        )
    expected = _ALLOWED_HASHES.get(hash_name)
    if expected is None:
        raise ValueError(f"multihash function {hash_name} is not accepted")
    if digest_len != expected:
        raise ValueError(
            f"{hash_name} digest must be {expected} bytes, "
            f"got {digest_len}"
        )
    # Canonical form: re-encoding must reproduce the exact input (rejects
    # mixed case, non-minimal varints and any other non-canonical encoding).
    reencoded = str(cid) if version == 0 else cid.encode(cid.base)
    if reencoded != value:
        raise ValueError("CID is not in canonical encoding")


def validate_manifest_cid(cid: str) -> str:
    """Return ``cid`` unchanged if it is an immutable IPFS CID or Arweave id.

    Accepted: bare CIDv0/CIDv1, bare 43-char Arweave tx id, ``ipfs://<cid>``
    and ``ar://<txid>``. Total length must be 1..128 bytes.
    """
    _require_str(cid, "manifestCID")
    n = len(_utf8(cid, "manifestCID"))
    if n < MIN_CID_LENGTH or n > MAX_CID_LENGTH:
        raise ValueError(
            f"manifestCID must be {MIN_CID_LENGTH}-{MAX_CID_LENGTH} bytes, got {n}"
        )
    if not cid.isascii() or not cid.isprintable() or any(c.isspace() for c in cid):
        raise ValueError("manifestCID must be printable ASCII without whitespace")
    lowered = cid.lower()
    if lowered.startswith(_IPFS_PREFIX):
        if not cid.startswith(_IPFS_PREFIX):
            raise ValueError("ipfs:// scheme must be lowercase")
        _check_ipfs_cid(cid[len(_IPFS_PREFIX) :])
        return cid
    if lowered.startswith(_AR_PREFIX):
        if not cid.startswith(_AR_PREFIX):
            raise ValueError("ar:// scheme must be lowercase")
        _check_arweave_id(cid[len(_AR_PREFIX) :])
        return cid
    if ":" in cid or "/" in cid or "?" in cid or "#" in cid:
        raise ValueError(
            "manifestCID must be a bare CID/Arweave id or use ipfs:// / ar://; "
            "mutable names (ipns://, http(s)://, paths) are refused"
        )
    if _ARWEAVE_RE.fullmatch(cid):
        _check_arweave_id(cid)
        return cid
    _check_ipfs_cid(cid)
    return cid


def raw_cid(data: bytes) -> str:
    """Return the bare CIDv1 (raw codec, sha2-256, base32) of ``data``."""
    if not isinstance(data, (bytes, bytearray, memoryview)):
        raise ValueError("raw_cid expects bytes")
    digest = hashlib.sha256(bytes(data)).digest()
    # version 1, codec raw (0x55), multihash sha2-256 (0x12) length 32
    binary = b"\x01\x55\x12\x20" + digest
    return "b" + base64.b32encode(binary).decode("ascii").rstrip("=").lower()


# --- hashes and addresses -------------------------------------------------
def parse_bytes32(value: str) -> bytes:
    """Parse strict ``0x`` + 64 hex digits into 32 bytes."""
    _require_str(value, "bytes32")
    if not _BYTES32_RE.fullmatch(value):
        raise ValueError("bytes32 must be '0x' followed by exactly 64 hex digits")
    return bytes.fromhex(value[2:])


def validate_address(value: str) -> str:
    """Return the EIP-55 checksum form of a valid, nonzero EVM address.

    All-lowercase and all-uppercase hex are accepted; mixed case must be a
    correct EIP-55 checksum.
    """
    _require_str(value, "address")
    if not _ADDRESS_RE.fullmatch(value):
        raise ValueError("address must be '0x' followed by exactly 40 hex digits")
    body = value[2:]
    if body != body.lower() and body != body.upper() and not is_checksum_address(value):
        raise ValueError("address has an invalid EIP-55 checksum")
    if int(body, 16) == 0:
        raise ValueError("address must not be the zero address")
    return to_checksum_address(value)
