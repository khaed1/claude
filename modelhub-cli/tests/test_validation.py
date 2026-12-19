"""Offline unit tests for modelhub_cli.validation (no network, no RPC)."""

from __future__ import annotations

import base64
import hashlib

import pytest
from multiformats import CID, multihash

from modelhub_cli.validation import (
    MAX_CHANGELOG_URI_LENGTH,
    MAX_CID_LENGTH,
    MAX_SLUG_LENGTH,
    MIN_SLUG_LENGTH,
    parse_bytes32,
    raw_cid,
    validate_address,
    validate_changelog_uri,
    validate_manifest_cid,
    validate_slug,
)

# Independent, well-known vectors (not computed by the code under test).
CID_V0 = "QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG"
CID_V1 = "bafybeie5nqv6kd3qnfjupgvz34woh3oksc3iau6abmyajn7qvtf6d2ho34"  # same content
EMPTY_RAW_CID = "bafkreihdwdcefgh4dqkjv67uzcmw7ojee6xedzdetojuzjevtenxquvyku"
AR_ID = base64.urlsafe_b64encode(bytes(range(32))).rstrip(b"=").decode()
DIGEST = hashlib.sha256(b"modelhub").digest()


def _cid(base: str, codec: str = "raw", hashfun: str = "sha2-256", data: bytes = b"x") -> str:
    return CID(base, 1, codec, multihash.digest(data, hashfun)).encode(base)


# ---------------------------------------------------------------- slug
@pytest.mark.parametrize(
    "slug",
    [
        "abc",
        "a" * MIN_SLUG_LENGTH,
        "a" * MAX_SLUG_LENGTH,
        "llama-3.1/8b_instruct",
        "a--b",
        "a/./b",
        "0x0",
        "a-_./9",
        "123",
    ],
)
def test_slug_valid(slug: str) -> None:
    assert validate_slug(slug) is slug


@pytest.mark.parametrize(
    "slug",
    [
        "",
        "a",
        "ab",
        "a" * (MAX_SLUG_LENGTH + 1),
        "Abc",
        "abC",
        "a B",
        "-ab",
        "ab-",
        "_ab",
        "ab.",
        "/ab",
        "ab/",
        "a b",
        "a\tb",
        "a\nb",
        "a:b",
        "a@b",
        "a+b",
        "a\\b",
        "abé",
        "aéb",
        "ab\u0131",  # dotless i
        "a\u0430b",  # cyrillic a
        "a\x00b",
        "\ud800ab",
    ],
)
def test_slug_invalid(slug: str) -> None:
    with pytest.raises(ValueError):
        validate_slug(slug)


def test_slug_byte_length_counts_bytes() -> None:
    # 2 chars but 3+ UTF-8 bytes still invalid (non-ASCII), and never passes length.
    with pytest.raises(ValueError):
        validate_slug("aé")


@pytest.mark.parametrize("bad", [None, b"abc", 123])
def test_slug_non_str(bad: object) -> None:
    with pytest.raises(ValueError):
        validate_slug(bad)  # type: ignore[arg-type]


# ---------------------------------------------------------------- changelog
@pytest.mark.parametrize(
    "uri",
    [
        "",
        "ipfs://" + CID_V1,
        "https://example.org/changelog.md",
        "x" * MAX_CHANGELOG_URI_LENGTH,
        "é" * (MAX_CHANGELOG_URI_LENGTH // 2),  # 256 bytes
        "€" * 85 + "a",  # 255 + 1 = 256 bytes
        "🤖" * 64,  # 256 bytes
    ],
)
def test_changelog_valid(uri: str) -> None:
    assert validate_changelog_uri(uri) is uri


@pytest.mark.parametrize(
    "uri",
    [
        "x" * (MAX_CHANGELOG_URI_LENGTH + 1),
        "é" * (MAX_CHANGELOG_URI_LENGTH // 2) + "a",  # 257 bytes, 129 chars
        "€" * 86,  # 258 bytes, 86 chars
        "🤖" * 64 + "a",
        "\udc80",
    ],
)
def test_changelog_invalid(uri: str) -> None:
    with pytest.raises(ValueError):
        validate_changelog_uri(uri)


def test_changelog_non_str() -> None:
    with pytest.raises(ValueError):
        validate_changelog_uri(None)  # type: ignore[arg-type]


# ---------------------------------------------------------------- manifest CID
VALID_CIDS = [
    CID_V0,
    CID_V1,
    EMPTY_RAW_CID,
    "ipfs://" + CID_V0,
    "ipfs://" + CID_V1,
    "ipfs://" + EMPTY_RAW_CID,
    AR_ID,
    "ar://" + AR_ID,
    "A" * 43,
    "_" * 42 + "w",
    _cid("base32"),
    _cid("base32upper"),
    _cid("base58btc"),
    _cid("base36"),
    _cid("base16"),
    _cid("base64url"),
    _cid("base32", codec="dag-cbor"),
    _cid("base32", codec="dag-json"),
    _cid("base32", hashfun="sha2-512"),
    _cid("base32", hashfun="sha3-256"),
    _cid("base32", hashfun="blake2b-256"),
]


@pytest.mark.parametrize("cid", [c for c in VALID_CIDS if len(c) <= MAX_CID_LENGTH])
def test_manifest_cid_valid(cid: str) -> None:
    assert validate_manifest_cid(cid) is cid


def _upper_body(s: str) -> str:
    return s[0] + s[1:].upper()


INVALID_CIDS = [
    "",
    " ",
    CID_V0 + " ",
    " " + CID_V0,
    CID_V0 + "\n",
    CID_V0 + "\t",
    "ipfs:// " + CID_V0,
    # truncation / trailing garbage
    CID_V0[:-1],
    CID_V0 + "x",
    CID_V0 + "1",
    CID_V1[:-1],
    CID_V1 + "a",
    CID_V1 + "aa",
    AR_ID[:-1],
    AR_ID + "A",
    "ar://" + AR_ID + "A",
    # paths, queries, fragments
    CID_V1 + "/readme.md",
    "ipfs://" + CID_V1 + "/manifest.json",
    "ipfs://" + CID_V1 + "?filename=x",
    "ipfs://" + CID_V1 + "#frag",
    "/ipfs/" + CID_V1,
    "ar://" + AR_ID + "/x",
    "ar://" + AR_ID + "?x=1",
    # mismatched schemes
    "ipfs://" + AR_ID,
    "ar://" + CID_V1,
    "ar://" + CID_V0,
    "IPFS://" + CID_V1,
    "AR://" + AR_ID,
    "ipfs:" + CID_V1,
    "ipfs:/" + CID_V1,
    "ipfs://",
    "ar://",
    # mutable lookalikes
    "ipns://" + CID_V1,
    "ipns://example.eth",
    "ipns://k51qzi5uqu5dlvj2baxnqndepeb86cbk3ng7n3i46uzyxzyqj2xjonzllnv0v8",
    _cid("base36", codec="libp2p-key"),  # IPNS name as bare CID
    "ipfs://" + _cid("base36", codec="libp2p-key"),
    "https://gateway.example/ipfs/" + CID_V1,
    "http://arweave.net/" + AR_ID,
    "https://" + CID_V1 + ".ipfs.dweb.link",
    "dnslink=/ipfs/" + CID_V1,
    "example.eth",
    "bzz://" + "a" * 64,
    "fil://" + CID_V1,
    # bad alphabets / non-canonical encodings
    CID_V0.replace("Y", "0"),  # 0 not in base58btc
    CID_V0.replace("Y", "l"),  # l not in base58btc
    "b" + CID_V1[1:].upper(),  # mixed: lowercase prefix, uppercase body
    "B" + CID_V1[1:],  # uppercase prefix, lowercase body
    _upper_body(_cid("base16")),  # lowercase f prefix with uppercase hex
    CID_V1.replace("e", "1", 1),  # 1 not in base32
    "m" + base64.b64encode(bytes.fromhex("01551220") + DIGEST).decode().rstrip("="),  # base64
    "U" + base64.urlsafe_b64encode(bytes.fromhex("01551220") + DIGEST).decode(),  # padded
    AR_ID[:-1] + "=",
    AR_ID.replace("A", "+", 1),
    AR_ID.replace("A", "/", 1),
    AR_ID[:-1] + "B",  # non-zero trailing bits -> not canonical
    AR_ID[:-1] + "_",
    "ar://" + AR_ID[:-1] + "x",
    "é" * 43,
    "Ｑm" + CID_V0[2:],  # fullwidth Q
    # malformed multihashes / CIDs (hex base16 forms)
    "f01551220" + DIGEST.hex()[:-2],  # digest too short
    "f01551220" + DIGEST.hex() + "00",  # digest too long / trailing byte
    "f01551219" + DIGEST.hex()[:-2],  # sha2-256 with 25-byte digest declared
    "f015500" + "00" * 4,  # identity multihash
    "f01551b20" + DIGEST.hex(),  # keccak-256: needs undeclared pycryptodome, refused
    "f0155ff0120" + DIGEST.hex(),  # unknown hash fn 0xff
    "f0155" + "9200" + "20" + DIGEST.hex(),  # non-minimal varint for sha2-256
    "f01558012" + "20" + DIGEST.hex(),  # codec 0x900 is not a multihash
    "f02551220" + DIGEST.hex(),  # CID version 2
    "f00551220" + DIGEST.hex(),
    "f01" + "ff7f" + "1220" + DIGEST.hex(),  # unknown codec
    "f01701220",  # no digest
    "f",
    "b",
    "z",
    "Qm",
    "Qm" + "1" * 44,  # base58 that does not decode to a 0x1220 multihash
    "zQmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG",  # v0 bytes wrapped in multibase
    # length bounds
    "ipfs://" + "b" + "a" * 121,  # 129 bytes
    "x" * (MAX_CID_LENGTH + 1),
    "\x00",
    CID_V1 + "\x00",
]


@pytest.mark.parametrize("cid", INVALID_CIDS)
def test_manifest_cid_invalid(cid: str) -> None:
    with pytest.raises(ValueError):
        validate_manifest_cid(cid)


def test_manifest_cid_long_valid_at_boundary() -> None:
    # sha2-512 base16 CID: 1 + 2*(4+64) = 137 chars > 128 -> refused by length.
    long_cid = _cid("base16", hashfun="sha2-512")
    assert len(long_cid) > MAX_CID_LENGTH
    with pytest.raises(ValueError):
        validate_manifest_cid(long_cid)
    # sha2-512 base32 CID fits (<= 128) and passes, also with ipfs:// prefix.
    c = _cid("base32", hashfun="sha2-512")
    assert len(c) <= MAX_CID_LENGTH
    assert validate_manifest_cid(c) is c
    if len("ipfs://" + c) <= MAX_CID_LENGTH:
        assert validate_manifest_cid("ipfs://" + c) == "ipfs://" + c
    else:
        with pytest.raises(ValueError):
            validate_manifest_cid("ipfs://" + c)


def test_manifest_cid_non_str() -> None:
    with pytest.raises(ValueError):
        validate_manifest_cid(CID_V0.encode())  # type: ignore[arg-type]


# ---------------------------------------------------------------- raw_cid
def test_raw_cid_independent_vector() -> None:
    # Well-known CID of the empty block (raw, sha2-256, base32).
    assert raw_cid(b"") == EMPTY_RAW_CID
    # `ipfs add --raw-leaves --cid-version 1` of "hello world" (no newline).
    assert raw_cid(b"hello world") == "bafkreifzjut3te2nhyekklss27nh3k72ysco7y32koao5eei66wof36n5e"


def test_raw_cid_matches_multiformats() -> None:
    for data in [b"", b"hello world", bytes(range(256)) * 10]:
        expected = CID("base32", 1, "raw", multihash.digest(data, "sha2-256")).encode("base32")
        got = raw_cid(data)
        assert got == expected
        assert validate_manifest_cid(got) is got
        assert len(got) == 59


def test_raw_cid_rejects_str() -> None:
    with pytest.raises(ValueError):
        raw_cid("hello")  # type: ignore[arg-type]


# ---------------------------------------------------------------- bytes32
def test_parse_bytes32_valid() -> None:
    assert parse_bytes32("0x" + "00" * 32) == bytes(32)
    assert parse_bytes32("0x" + DIGEST.hex()) == DIGEST
    assert parse_bytes32("0x" + DIGEST.hex().upper()) == DIGEST
    assert parse_bytes32("0x" + "Ab" * 32) == bytes([0xAB]) * 32


@pytest.mark.parametrize(
    "value",
    [
        "",
        "0x",
        DIGEST.hex(),
        "0X" + DIGEST.hex(),
        "0x" + DIGEST.hex()[:-1],
        "0x" + DIGEST.hex() + "0",
        "0x" + DIGEST.hex() + "00",
        "0x" + DIGEST.hex()[:-1] + "g",
        " 0x" + DIGEST.hex(),
        "0x" + DIGEST.hex() + "\n",
        "0x" + DIGEST.hex()[:-1] + "٣",  # arabic-indic digit
        "0x" + "0" * 62 + " 1",
    ],
)
def test_parse_bytes32_invalid(value: str) -> None:
    with pytest.raises(ValueError):
        parse_bytes32(value)


def test_parse_bytes32_non_str() -> None:
    with pytest.raises(ValueError):
        parse_bytes32(DIGEST)  # type: ignore[arg-type]


# ---------------------------------------------------------------- address
REGISTRY = "0x733E096BE00CD6c20EF0Ee06258F4Bf48FF3324B"
EIP55 = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed"  # EIP-55 spec vector


@pytest.mark.parametrize(
    "value,expected",
    [
        (REGISTRY.lower(), REGISTRY),
        (REGISTRY, REGISTRY),
        ("0x" + REGISTRY[2:].upper(), REGISTRY),
        (EIP55, EIP55),
        (EIP55.lower(), EIP55),
        ("0x" + "0" * 39 + "1", "0x" + "0" * 39 + "1"),
    ],
)
def test_validate_address_valid(value: str, expected: str) -> None:
    assert validate_address(value) == expected


@pytest.mark.parametrize(
    "value",
    [
        "",
        "0x",
        "0x" + "0" * 40,
        "0X" + REGISTRY[2:].lower(),
        REGISTRY[2:].lower(),
        REGISTRY.lower()[:-1],
        REGISTRY.lower() + "0",
        REGISTRY.lower()[:-1] + "g",
        " " + REGISTRY.lower(),
        REGISTRY.lower() + "\n",
        EIP55[:-1] + EIP55[-1].swapcase(),  # bad checksum
        "0x" + DIGEST.hex(),  # 32 bytes, too long
    ],
)
def test_validate_address_invalid(value: str) -> None:
    with pytest.raises(ValueError):
        validate_address(value)


def test_validate_address_non_str() -> None:
    with pytest.raises(ValueError):
        validate_address(bytes(20))  # type: ignore[arg-type]
