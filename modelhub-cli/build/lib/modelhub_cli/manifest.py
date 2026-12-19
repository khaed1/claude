"""Offline ``modelhub.manifest/1`` workflow: ``manifest build`` and ``manifest verify``.

Nothing in this module touches the network, a wallet or an RPC endpoint.
``verify`` never resolves a source ``ref``; sources are preserved verbatim and
ignored. Hashes are streamed in fixed-size chunks.

Public surface:

* :func:`register` adds the ``manifest`` command group to an argparse
  subparsers action. Leaf commands carry ``set_defaults(handler=...)``; each
  handler prints one JSON result to stdout, returns ``0``/``1``, and raises
  :class:`ValueError` for user errors.
* :func:`validate_manifest` checks the structure of a manifest object and
  raises :class:`ValueError`. ``pin`` and ``verify`` call it.
* :func:`build_manifest` and :func:`verify_manifest` are the programmatic
  entry points behind the two commands.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import re
import sys
from pathlib import Path
from typing import TYPE_CHECKING, Any, Final

from .validation import validate_changelog_uri, validate_manifest_cid, validate_slug

if TYPE_CHECKING:  # pragma: no cover - typing only
    from argparse import _SubParsersAction

__all__ = [
    "SCHEMA",
    "KNOWN_SOURCE_TYPES",
    "MAX_MANIFEST_BYTES",
    "validate_manifest",
    "validate_relative_path",
    "build_manifest",
    "verify_manifest",
    "register",
]

SCHEMA: Final = "modelhub.manifest/1"
README_NAME: Final = "README.md"
DEFAULT_LICENSE: Final = "NOASSERTION"
KNOWN_SOURCE_TYPES: Final = frozenset(
    {
        "bittorrent-v1",
        "bittorrent-v2",
        "ipfs",
        "arweave",
        "filecoin",
        "sia",
        "swarm",
        "walrus",
        "https",
    }
)
EXCLUDED_DIRS: Final = frozenset({".git", ".hg", ".svn"})

# --- length bounds (bytes unless noted) -----------------------------------
MAX_MANIFEST_BYTES: Final = 1 << 20
MAX_SPEC_BYTES: Final = 1 << 20
MAX_BUILDS: Final = 256
MAX_SHARDS_PER_BUILD: Final = 4096
MAX_SOURCES_PER_SHARD: Final = 16
MAX_PATH_BYTES: Final = 512
MAX_PATH_COMPONENT_BYTES: Final = 255
MAX_LICENSE_BYTES: Final = 128
MAX_LINKS: Final = 32
MAX_LINK_HREF_BYTES: Final = 256
MAX_NOTES_BYTES: Final = 1024
MAX_ACCELERATORS: Final = 16
MAX_MERGE_PARENTS: Final = 64
MAX_SOURCE_REF_BYTES: Final = 1024
MAX_BUILD_ID_LENGTH: Final = 64
MAX_QUANTIZATION_LENGTH: Final = 32
MAX_FORMAT_LENGTH: Final = 32
MAX_HARDWARE_GB: Final = 1_000_000
_CHUNK: Final = 1 << 20

_BUILD_ID_RE: Final = re.compile(r"[a-z0-9][a-z0-9._-]{0,63}")
_FORMAT_RE: Final = re.compile(r"[a-z0-9][a-z0-9+._-]{0,31}")
_QUANT_RE: Final = re.compile(r"[A-Za-z0-9][A-Za-z0-9._+-]{0,31}")
_REL_RE: Final = re.compile(r"[a-z][a-z0-9-]{0,31}")
_ACCEL_RE: Final = re.compile(r"[a-z0-9][a-z0-9+._-]{0,31}")
_SOURCE_TYPE_RE: Final = re.compile(r"[a-z0-9][a-z0-9-]{0,31}")
_SHA256_RE: Final = re.compile(r"[0-9a-f]{64}")
_INFOHASH_V1_RE: Final = re.compile(r"[0-9a-f]{40}")
_INFOHASH_V2_RE: Final = re.compile(r"[0-9a-f]{64}")
_BYTES32_RE: Final = re.compile(r"0x[0-9a-f]{64}")
_ARWEAVE_RE: Final = re.compile(r"[A-Za-z0-9_-]{43}")
_AR_PREFIX: Final = "ar://"

_MANIFEST_KEYS: Final = ("schema", "name", "license", "links", "hardware", "builds")
_MANIFEST_OPTIONAL: Final = ("mergeParents", "readme")
_SPEC_KEYS: Final = ("name", "license", "links", "hardware", "mergeParents", "builds")
_HARDWARE_KEYS: Final = ("minRamGb", "minVramGb", "accelerators", "notes")


# --- typed field helpers --------------------------------------------------
def _warn(message: str) -> None:
    sys.stderr.write(f"warning: {message}\n")


def _as_dict(value: object, what: str) -> dict[str, Any]:
    if not isinstance(value, dict):
        raise ValueError(f"{what} must be a JSON object")
    return value


def _as_list(value: object, what: str, *, min_items: int = 0, max_items: int) -> list[Any]:
    if not isinstance(value, list):
        raise ValueError(f"{what} must be a JSON array")
    if not min_items <= len(value) <= max_items:
        raise ValueError(f"{what} must have {min_items}-{max_items} items, got {len(value)}")
    return value


def _expect_keys(
    obj: dict[str, Any],
    what: str,
    required: tuple[str, ...],
    optional: tuple[str, ...] = (),
) -> None:
    missing = sorted(k for k in required if k not in obj)
    if missing:
        raise ValueError(f"{what} is missing: {', '.join(missing)}")
    unknown = sorted(set(obj) - set(required) - set(optional))
    if unknown:
        raise ValueError(f"{what} has unknown keys: {', '.join(unknown)}")


def _str_field(
    value: object,
    what: str,
    *,
    min_bytes: int = 0,
    max_bytes: int,
    pattern: re.Pattern[str] | None = None,
    allow_space: bool = True,
) -> str:
    if not isinstance(value, str):
        raise ValueError(f"{what} must be a string")
    try:
        size = len(value.encode("utf-8"))
    except UnicodeEncodeError as exc:
        raise ValueError(f"{what} is not valid UTF-8") from exc
    if not min_bytes <= size <= max_bytes:
        raise ValueError(f"{what} must be {min_bytes}-{max_bytes} bytes, got {size}")
    if any(ord(ch) < 0x20 or ord(ch) == 0x7F for ch in value):
        raise ValueError(f"{what} contains control characters")
    if not allow_space and any(ch.isspace() for ch in value):
        raise ValueError(f"{what} must not contain whitespace")
    if pattern is not None and not pattern.fullmatch(value):
        raise ValueError(f"{what} has an invalid format: {value!r}")
    return value


def _int_field(value: object, what: str, *, minimum: int = 0, maximum: int = 2**63 - 1) -> int:
    if isinstance(value, bool) or not isinstance(value, int):
        raise ValueError(f"{what} must be an integer")
    if not minimum <= value <= maximum:
        raise ValueError(f"{what} must be between {minimum} and {maximum}, got {value}")
    return value


def _sha256_field(value: object, what: str) -> str:
    return _str_field(value, what, min_bytes=64, max_bytes=64, pattern=_SHA256_RE)


def _optional_number(value: object, what: str) -> None:
    if value is None:
        return
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{what} must be a number or null")
    if isinstance(value, float) and not math.isfinite(value):
        raise ValueError(f"{what} must be finite")
    if not 0 <= value <= MAX_HARDWARE_GB:
        raise ValueError(f"{what} must be between 0 and {MAX_HARDWARE_GB}")


def validate_relative_path(value: object, what: str = "path") -> str:
    """Return ``value`` if it is a safe relative POSIX path, else raise ValueError.

    Refused: absolute paths, empty/``.``/``..`` components, backslashes, ``:``
    (not portable), control characters, and over-long paths or components.
    """
    path = _str_field(value, what, min_bytes=1, max_bytes=MAX_PATH_BYTES, allow_space=True)
    if path.startswith("/"):
        raise ValueError(f"{what} must be relative, got absolute path {path!r}")
    if "\\" in path or ":" in path:
        raise ValueError(f"{what} must use '/' separators and no ':' : {path!r}")
    for component in path.split("/"):
        if component in ("", ".", ".."):
            raise ValueError(f"{what} has an unsafe component in {path!r}")
        if len(component.encode("utf-8")) > MAX_PATH_COMPONENT_BYTES:
            raise ValueError(f"{what} has a component longer than {MAX_PATH_COMPONENT_BYTES} bytes")
    return path


# --- structural validation ------------------------------------------------
def _validate_source(value: object, what: str) -> None:
    src = _as_dict(value, what)
    _expect_keys(src, what, ("type", "ref"))
    kind = _str_field(src["type"], f"{what}.type", min_bytes=1, max_bytes=32, pattern=_SOURCE_TYPE_RE)
    ref = _str_field(
        src["ref"], f"{what}.ref", min_bytes=1, max_bytes=MAX_SOURCE_REF_BYTES, allow_space=False
    )
    # Unknown types are preserved and not interpreted; known types get a format check.
    if kind == "ipfs":
        if ref.startswith(_AR_PREFIX):
            raise ValueError(f"{what}.ref of type ipfs must not be an ar:// id")
        validate_manifest_cid(ref)
    elif kind == "arweave":
        bare = ref[len(_AR_PREFIX) :] if ref.startswith(_AR_PREFIX) else ref
        if not _ARWEAVE_RE.fullmatch(bare):
            raise ValueError(f"{what}.ref of type arweave must be a 43-character transaction id")
        validate_manifest_cid(bare)
    elif kind == "https":
        if not ref.startswith("https://"):
            raise ValueError(f"{what}.ref of type https must start with https://")


def _validate_shard(value: object, index: int, what: str) -> tuple[str, int]:
    shard = _as_dict(value, what)
    _expect_keys(shard, what, ("index", "path", "sizeBytes", "sha256", "sources"))
    if _int_field(shard["index"], f"{what}.index") != index:
        raise ValueError(f"{what}.index must be {index} (contiguous zero-based order)")
    path = validate_relative_path(shard["path"], f"{what}.path")
    size = _int_field(shard["sizeBytes"], f"{what}.sizeBytes")
    _sha256_field(shard["sha256"], f"{what}.sha256")
    sources = _as_list(shard["sources"], f"{what}.sources", max_items=MAX_SOURCES_PER_SHARD)
    for j, src in enumerate(sources):
        _validate_source(src, f"{what}.sources[{j}]")
    return path, size


def _validate_bittorrent(value: object, what: str) -> None:
    bt = _as_dict(value, what)
    _expect_keys(bt, what, (), ("infoHash", "infoHashV2"))
    if not bt:
        raise ValueError(f"{what} needs infoHash and/or infoHashV2")
    if "infoHash" in bt:
        _str_field(bt["infoHash"], f"{what}.infoHash", min_bytes=40, max_bytes=40, pattern=_INFOHASH_V1_RE)
    if "infoHashV2" in bt:
        _str_field(
            bt["infoHashV2"], f"{what}.infoHashV2", min_bytes=64, max_bytes=64, pattern=_INFOHASH_V2_RE
        )


def _validate_build(value: object, what: str) -> str:
    build = _as_dict(value, what)
    _expect_keys(
        build,
        what,
        ("id", "format", "sizeBytes", "sha256", "shards"),
        ("quantization", "bittorrent"),
    )
    build_id = _str_field(
        build["id"], f"{what}.id", min_bytes=1, max_bytes=MAX_BUILD_ID_LENGTH, pattern=_BUILD_ID_RE
    )
    _str_field(build["format"], f"{what}.format", min_bytes=1, max_bytes=MAX_FORMAT_LENGTH, pattern=_FORMAT_RE)
    if "quantization" in build:
        _str_field(
            build["quantization"],
            f"{what}.quantization",
            min_bytes=1,
            max_bytes=MAX_QUANTIZATION_LENGTH,
            pattern=_QUANT_RE,
        )
    declared = _int_field(build["sizeBytes"], f"{what}.sizeBytes")
    _sha256_field(build["sha256"], f"{what}.sha256")
    if "bittorrent" in build:
        _validate_bittorrent(build["bittorrent"], f"{what}.bittorrent")
    shards = _as_list(build["shards"], f"{what}.shards", min_items=1, max_items=MAX_SHARDS_PER_BUILD)
    seen: set[str] = set()
    total = 0
    for i, shard in enumerate(shards):
        path, size = _validate_shard(shard, i, f"{what}.shards[{i}]")
        if path in seen:
            raise ValueError(f"{what} lists duplicate path {path!r}")
        seen.add(path)
        total += size
    if total != declared:
        raise ValueError(f"{what}.sizeBytes is {declared} but shards sum to {total}")
    return build_id


def _validate_link(value: object, what: str) -> None:
    link = _as_dict(value, what)
    _expect_keys(link, what, ("rel", "href"))
    rel = _str_field(link["rel"], f"{what}.rel", min_bytes=1, max_bytes=32, pattern=_REL_RE)
    href = _str_field(
        link["href"], f"{what}.href", min_bytes=1, max_bytes=MAX_LINK_HREF_BYTES, allow_space=False
    )
    if rel == "changelog":
        validate_changelog_uri(href)


def _validate_hardware(value: object) -> None:
    hw = _as_dict(value, "hardware")
    _expect_keys(hw, "hardware", _HARDWARE_KEYS)
    _optional_number(hw["minRamGb"], "hardware.minRamGb")
    _optional_number(hw["minVramGb"], "hardware.minVramGb")
    accel = _as_list(hw["accelerators"], "hardware.accelerators", max_items=MAX_ACCELERATORS)
    names = [
        _str_field(a, "hardware.accelerators[]", min_bytes=1, max_bytes=32, pattern=_ACCEL_RE)
        for a in accel
    ]
    if len(set(names)) != len(names):
        raise ValueError("hardware.accelerators must be unique")
    _str_field(hw["notes"], "hardware.notes", max_bytes=MAX_NOTES_BYTES)


def validate_manifest(obj: object) -> None:
    """Check a ``modelhub.manifest/1`` object's structure and bounds.

    Raises :class:`ValueError` describing the first problem. Hashes are checked
    for format only; use :func:`verify_manifest` to check them against files.
    """
    doc = _as_dict(obj, "manifest")
    _expect_keys(doc, "manifest", _MANIFEST_KEYS, _MANIFEST_OPTIONAL)
    if doc["schema"] != SCHEMA:
        raise ValueError(f"schema must be {SCHEMA!r}, got {doc['schema']!r}")
    validate_slug(doc["name"])
    _str_field(doc["license"], "license", min_bytes=1, max_bytes=MAX_LICENSE_BYTES)
    for i, link in enumerate(_as_list(doc["links"], "links", max_items=MAX_LINKS)):
        _validate_link(link, f"links[{i}]")
    _validate_hardware(doc["hardware"])
    if "mergeParents" in doc:
        parents = _as_list(doc["mergeParents"], "mergeParents", max_items=MAX_MERGE_PARENTS)
        for i, parent in enumerate(parents):
            _str_field(parent, f"mergeParents[{i}]", min_bytes=66, max_bytes=66, pattern=_BYTES32_RE)
    if "readme" in doc:
        readme = _as_dict(doc["readme"], "readme")
        _expect_keys(readme, "readme", ("uri", "sha256"))
        validate_relative_path(readme["uri"], "readme.uri")
        _sha256_field(readme["sha256"], "readme.sha256")
    builds = _as_list(doc["builds"], "builds", min_items=1, max_items=MAX_BUILDS)
    ids: set[str] = set()
    for i, build in enumerate(builds):
        build_id = _validate_build(build, f"builds[{i}]")
        if build_id in ids:
            raise ValueError(f"duplicate build id {build_id!r}")
        ids.add(build_id)


# --- filesystem helpers ---------------------------------------------------
def _resolve_inside(root: Path, rel: str) -> tuple[str, Path | None]:
    """Resolve ``rel`` under ``root``. Returns (state, real_path).

    state is one of ``ok``, ``missing``, ``not-file`` or ``unsafe`` (the real
    path, after following symlinks, leaves ``root``).
    """
    root_real = os.path.realpath(root)
    candidate = os.path.realpath(os.path.join(root_real, rel))
    if os.path.commonpath([root_real, candidate]) != root_real:
        return "unsafe", None
    if not os.path.exists(candidate):
        return "missing", None
    if not os.path.isfile(candidate):
        return "not-file", None
    return "ok", Path(candidate)


def _digest_file(path: Path, sink: Any = None) -> tuple[int, str]:
    """Stream ``path`` once; return (bytes read, sha256 hex). Feeds ``sink`` too."""
    hasher = hashlib.sha256()
    size = 0
    with path.open("rb") as handle:
        while chunk := handle.read(_CHUNK):
            hasher.update(chunk)
            size += len(chunk)
            if sink is not None:
                sink.update(chunk)
    return size, hasher.hexdigest()


def _existing_dir(text: str) -> Path:
    path = Path(text)
    if not path.is_dir():
        raise ValueError(f"{text} is not a directory")
    return path.resolve()


def _load_json(path: Path, limit: int, what: str) -> Any:
    if not path.is_file():
        raise ValueError(f"{what} file not found: {path}")
    with path.open("rb") as handle:
        data = handle.read(limit + 1)
    if len(data) > limit:
        raise ValueError(f"{what} is larger than {limit} bytes")
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError as exc:
        raise ValueError(f"{what} is not valid UTF-8") from exc
    try:
        return json.loads(
            text,
            object_pairs_hook=_reject_duplicate_keys,
            parse_constant=_reject_constant,
        )
    except json.JSONDecodeError as exc:
        raise ValueError(f"{what} is not valid JSON: {exc}") from exc


def _reject_duplicate_keys(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"duplicate JSON key {key!r}")
        result[key] = value
    return result


def _reject_constant(name: str) -> Any:
    raise ValueError(f"non-finite JSON number {name} is not allowed")


def _encode_manifest(manifest: dict[str, Any]) -> bytes:
    text = json.dumps(manifest, indent=2, sort_keys=True, ensure_ascii=False, allow_nan=False)
    data = (text + "\n").encode("utf-8")
    if len(data) > MAX_MANIFEST_BYTES:
        raise ValueError(f"manifest is {len(data)} bytes; the limit is {MAX_MANIFEST_BYTES}")
    return data


def _atomic_write(path: Path, data: bytes) -> None:
    if path.is_dir():
        raise ValueError(f"--out {path} is a directory")
    if not path.parent.is_dir():
        raise ValueError(f"parent directory of --out does not exist: {path.parent}")
    tmp = path.with_name(f".{path.name}.{os.getpid()}.tmp")
    try:
        with tmp.open("wb") as handle:
            handle.write(data)
        os.replace(tmp, path)
    finally:
        if tmp.exists():
            tmp.unlink()


# --- build ----------------------------------------------------------------
def _infer_format(rel: str) -> str:
    suffix = os.path.splitext(rel)[1].lower().lstrip(".")
    if suffix and _FORMAT_RE.fullmatch(suffix):
        return suffix
    return "binary"


def _derive_build_id(rel: str) -> str:
    text = re.sub(r"[^a-z0-9._-]", "-", rel.lower()).lstrip("._-")
    if not text or len(text) > MAX_BUILD_ID_LENGTH:
        raise ValueError(f"cannot derive a build id from {rel!r}; pass --spec with explicit ids")
    return text


def _discover_files(root: Path, excluded: set[str]) -> list[str]:
    """Regular model files under ``root``, sorted, minus README/VCS/spec/output."""
    found: list[str] = []
    for dirpath, dirnames, filenames in os.walk(root, followlinks=False):
        kept: list[str] = []
        for name in sorted(dirnames):
            full = os.path.join(dirpath, name)
            if name in EXCLUDED_DIRS:
                continue
            if os.path.islink(full):
                if _resolve_inside(root, Path(full).relative_to(root).as_posix())[0] == "unsafe":
                    raise ValueError(f"symlink {Path(full).relative_to(root).as_posix()} escapes the model directory")
                _warn(f"skipping symlinked directory {Path(full).relative_to(root).as_posix()}")
                continue
            kept.append(name)
        dirnames[:] = kept
        for name in sorted(filenames):
            full = os.path.join(dirpath, name)
            rel = Path(full).relative_to(root).as_posix()
            if rel == README_NAME or os.path.realpath(full) in excluded:
                continue
            if os.path.islink(full) and _resolve_inside(root, rel)[0] == "unsafe":
                raise ValueError(f"symlink {rel} escapes the model directory")
            if not os.path.isfile(full):
                _warn(f"skipping non-regular file {rel}")
                continue
            found.append(validate_relative_path(rel, "file path"))
    return sorted(found)


def _auto_builds(root: Path, excluded: set[str]) -> list[dict[str, Any]]:
    rels = _discover_files(root, excluded)
    if not rels:
        raise ValueError(f"no model files found in {root}")
    builds: list[dict[str, Any]] = []
    seen: set[str] = set()
    for rel in rels:
        build_id = _derive_build_id(rel)
        if build_id in seen:
            raise ValueError(f"build id {build_id!r} is derived from several files; pass --spec")
        seen.add(build_id)
        builds.append({"id": build_id, "format": _infer_format(rel), "shards": [{"path": rel, "sources": []}]})
    return builds


def _spec_builds(raw: object) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for i, item in enumerate(_as_list(raw, "spec.builds", max_items=MAX_BUILDS)):
        what = f"spec.builds[{i}]"
        build = _as_dict(item, what)
        _expect_keys(build, what, ("id", "format", "shards"), ("quantization", "bittorrent"))
        shards: list[dict[str, Any]] = []
        for j, raw_shard in enumerate(_as_list(build["shards"], f"{what}.shards", min_items=1, max_items=MAX_SHARDS_PER_BUILD)):
            shard = _as_dict(raw_shard, f"{what}.shards[{j}]")
            _expect_keys(shard, f"{what}.shards[{j}]", ("path",), ("sources",))
            sources = shard.get("sources", [])
            shards.append({"path": shard["path"], "sources": sources})
        entry: dict[str, Any] = {"id": build["id"], "format": build["format"], "shards": shards}
        if "quantization" in build:
            entry["quantization"] = build["quantization"]
        if "bittorrent" in build:
            bt = _as_dict(build["bittorrent"], f"{what}.bittorrent")
            entry["bittorrent"] = {k: v.lower() if isinstance(v, str) else v for k, v in bt.items()}
        out.append(entry)
    return out


def _digest_build(root: Path, spec_build: dict[str, Any], excluded: set[str]) -> dict[str, Any]:
    build_id = spec_build["id"]
    resolved: list[tuple[str, Path]] = []
    for shard in spec_build["shards"]:
        rel = validate_relative_path(shard["path"], f"build {build_id!r} shard path")
        state, real = _resolve_inside(root, rel)
        if state == "missing":
            raise ValueError(f"build {build_id!r}: shard {rel!r} is missing")
        if state == "unsafe":
            raise ValueError(f"build {build_id!r}: shard {rel!r} escapes the model directory")
        if state == "not-file" or real is None:
            raise ValueError(f"build {build_id!r}: shard {rel!r} is not a regular file")
        if str(real) in excluded:
            raise ValueError(f"build {build_id!r}: shard {rel!r} is the manifest output or spec file")
        resolved.append((rel, real))
    build_hash = hashlib.sha256()
    total = 0
    shards_out: list[dict[str, Any]] = []
    for index, ((rel, real), shard) in enumerate(zip(resolved, spec_build["shards"], strict=True)):
        size, digest = _digest_file(real, build_hash)
        total += size
        shards_out.append(
            {
                "index": index,
                "path": rel,
                "sizeBytes": size,
                "sha256": digest,
                "sources": [dict(src) for src in shard["sources"]],
            }
        )
    entry: dict[str, Any] = {
        "id": build_id,
        "format": spec_build["format"],
        "sizeBytes": total,
        "sha256": build_hash.hexdigest(),
        "shards": shards_out,
    }
    if "quantization" in spec_build:
        entry["quantization"] = spec_build["quantization"]
    if "bittorrent" in spec_build:
        entry["bittorrent"] = dict(spec_build["bittorrent"])
    return entry


def _readme_entry(root: Path) -> dict[str, str] | None:
    state, real = _resolve_inside(root, README_NAME)
    if state == "unsafe":
        raise ValueError("README.md escapes the model directory")
    if state != "ok" or real is None:
        return None
    _, digest = _digest_file(real)
    return {"uri": README_NAME, "sha256": digest}


def _normalise_spec(spec: dict[str, Any]) -> dict[str, Any]:
    _expect_keys(spec, "spec", (), _SPEC_KEYS)
    out: dict[str, Any] = {}
    if "hardware" in spec:
        hw = _as_dict(spec["hardware"], "spec.hardware")
        merged: dict[str, Any] = {"minRamGb": None, "minVramGb": None, "accelerators": [], "notes": ""}
        merged.update(hw)
        out["hardware"] = merged
    if "mergeParents" in spec:
        parents = _as_list(spec["mergeParents"], "spec.mergeParents", max_items=MAX_MERGE_PARENTS)
        out["mergeParents"] = [p.lower() if isinstance(p, str) else p for p in parents]
    for key in ("name", "license", "links"):
        if key in spec:
            out[key] = spec[key]
    if "builds" in spec:
        out["builds"] = _spec_builds(spec["builds"])
    return out


def build_manifest(
    root: Path,
    *,
    slug: str,
    spec: dict[str, Any] | None = None,
    excluded: set[str] | None = None,
) -> dict[str, Any]:
    """Hash ``root`` and return a validated manifest object.

    Without ``spec['builds']`` every regular model file becomes its own build.
    ``excluded`` holds real paths (output and spec file) that are never included.
    """
    excluded_paths = excluded or set()
    normal = _normalise_spec(spec or {})
    if "builds" in normal:
        spec_builds = normal["builds"]
    else:
        spec_builds = _auto_builds(root, excluded_paths)
    manifest_builds = [_digest_build(root, b, excluded_paths) for b in spec_builds]
    license_text = normal.get("license")
    if license_text is None:
        _warn(f"no license given; using {DEFAULT_LICENSE}")
        license_text = DEFAULT_LICENSE
    hardware = normal.get("hardware") or {"minRamGb": None, "minVramGb": None, "accelerators": [], "notes": ""}
    manifest: dict[str, Any] = {
        "schema": SCHEMA,
        "name": slug,
        "license": license_text,
        "links": normal.get("links", []),
        "hardware": hardware,
        "builds": manifest_builds,
    }
    if "mergeParents" in normal:
        manifest["mergeParents"] = normal["mergeParents"]
    readme = _readme_entry(root)
    if readme is not None:
        manifest["readme"] = readme
    validate_manifest(manifest)
    return manifest


def _slug_for(args: argparse.Namespace, spec: dict[str, Any], root: Path) -> str:
    spec_name = spec.get("name")
    if args.slug is not None:
        if spec_name is not None and spec_name != args.slug:
            _warn(f"--slug {args.slug!r} overrides spec name {spec_name!r}")
        return validate_slug(args.slug)
    if spec_name is not None:
        return validate_slug(spec_name)
    return validate_slug(root.name)


def cmd_build(args: argparse.Namespace) -> int:
    """Handler for ``manifest build DIR --out PATH [--slug S] [--spec JSON]``."""
    root = _existing_dir(args.dir)
    out = Path(args.out).resolve()
    excluded = {str(out)}
    spec: dict[str, Any] = {}
    if args.spec is not None:
        spec_path = Path(args.spec).resolve()
        excluded.add(str(spec_path))
        spec = _as_dict(_load_json(spec_path, MAX_SPEC_BYTES, "spec"), "spec")
    slug = _slug_for(args, spec, root)
    manifest = build_manifest(root, slug=slug, spec=spec, excluded=excluded)
    data = _encode_manifest(manifest)
    _atomic_write(out, data)
    result = {
        "ok": True,
        "manifest": str(out),
        "name": slug,
        "manifestSha256": hashlib.sha256(data).hexdigest(),
        "builds": [
            {
                "id": b["id"],
                "sizeBytes": b["sizeBytes"],
                "sha256": b["sha256"],
                "shards": len(b["shards"]),
            }
            for b in manifest["builds"]
        ],
    }
    print(json.dumps(result, indent=2, sort_keys=True, ensure_ascii=False))
    return 0


# --- verify ---------------------------------------------------------------
_RESOLVE_KIND: Final = {"missing": "missing", "unsafe": "unsafe-path", "not-file": "not-regular-file"}


def _failure(kind: str, path: str, detail: str, build: str | None = None) -> dict[str, Any]:
    return {"kind": kind, "build": build, "path": path, "detail": detail}


def verify_manifest(manifest: dict[str, Any], root: Path) -> dict[str, Any]:
    """Recompute sizes and SHA-256 for every shard and build under ``root``.

    Reports every missing shard and every size or hash mismatch in one pass.
    Source refs are never resolved. Returns a report with ``ok`` and ``failures``.
    """
    validate_manifest(manifest)
    failures: list[dict[str, Any]] = []
    shard_count = 0
    total_bytes = 0
    for build in manifest["builds"]:
        build_id = build["id"]
        states: list[tuple[dict[str, Any], str, Path | None]] = []
        for shard in build["shards"]:
            state, real = _resolve_inside(root, shard["path"])
            if state != "ok":
                failures.append(_failure(_RESOLVE_KIND[state], shard["path"], state, build_id))
            states.append((shard, state, real))
        complete = all(state == "ok" for _, state, _ in states)
        build_hash = hashlib.sha256() if complete else None
        build_size = 0
        for shard, state, real in states:
            if state != "ok" or real is None:
                continue
            size, digest = _digest_file(real, build_hash)
            shard_count += 1
            total_bytes += size
            build_size += size
            if size != shard["sizeBytes"]:
                failures.append(
                    _failure(
                        "size-mismatch",
                        shard["path"],
                        f"expected {shard['sizeBytes']} bytes, found {size}",
                        build_id,
                    )
                )
            if digest != shard["sha256"]:
                failures.append(
                    _failure(
                        "sha256-mismatch",
                        shard["path"],
                        f"expected {shard['sha256']}, found {digest}",
                        build_id,
                    )
                )
        if build_hash is not None:
            if build_size != build["sizeBytes"]:
                failures.append(
                    _failure(
                        "build-size-mismatch",
                        build_id,
                        f"expected {build['sizeBytes']} bytes, found {build_size}",
                        build_id,
                    )
                )
            if build_hash.hexdigest() != build["sha256"]:
                failures.append(
                    _failure(
                        "build-sha256-mismatch",
                        build_id,
                        f"expected {build['sha256']}, found {build_hash.hexdigest()}",
                        build_id,
                    )
                )
    readme = manifest.get("readme")
    if readme is not None:
        state, real = _resolve_inside(root, readme["uri"])
        if state != "ok" or real is None:
            failures.append(_failure(_RESOLVE_KIND[state], readme["uri"], state))
        else:
            _, digest = _digest_file(real)
            if digest != readme["sha256"]:
                failures.append(
                    _failure(
                        "readme-sha256-mismatch",
                        readme["uri"],
                        f"expected {readme['sha256']}, found {digest}",
                    )
                )
    return {
        "ok": not failures,
        "schema": SCHEMA,
        "name": manifest["name"],
        "checked": {"builds": len(manifest["builds"]), "shards": shard_count, "bytes": total_bytes},
        "failures": failures,
    }


def cmd_verify(args: argparse.Namespace) -> int:
    """Handler for ``manifest verify MANIFEST DIR``. Returns 1 on any failure."""
    manifest_path = Path(args.manifest).resolve()
    root = _existing_dir(args.dir)
    manifest = _load_json(manifest_path, MAX_MANIFEST_BYTES, "manifest")
    validate_manifest(manifest)
    report = verify_manifest(manifest, root)
    report["manifest"] = str(manifest_path)
    report["dir"] = str(root)
    print(json.dumps(report, indent=2, sort_keys=True, ensure_ascii=False))
    return 0 if report["ok"] else 1


# --- argparse registration ------------------------------------------------
def register(subparsers: _SubParsersAction[argparse.ArgumentParser]) -> None:
    """Add the ``manifest`` command group (``build``, ``verify``) to ``subparsers``."""
    manifest = subparsers.add_parser(
        "manifest",
        help="build and verify modelhub.manifest/1 files offline",
        allow_abbrev=False,
    )
    actions = manifest.add_subparsers(
        dest="manifest_command", metavar="{build,verify}", required=True
    )

    build = actions.add_parser(
        "build",
        help="hash a model directory into a manifest",
        allow_abbrev=False,
    )
    build.add_argument("dir", help="model directory to hash")
    build.add_argument("--out", required=True, metavar="PATH", help="manifest file to write")
    build.add_argument("--slug", default=None, help="repository slug (default: directory name)")
    build.add_argument(
        "--spec", default=None, metavar="JSON_FILE", help="explicit spec with ordered shards"
    )
    build.set_defaults(handler=cmd_build)

    verify = actions.add_parser(
        "verify",
        help="check a manifest against a local directory (no network)",
        allow_abbrev=False,
    )
    verify.add_argument("manifest", help="manifest JSON file")
    verify.add_argument("dir", help="directory holding the shards")
    verify.set_defaults(handler=cmd_verify)
