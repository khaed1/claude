"""``hf import``: archive a Hugging Face model repository at one pinned commit.

The default is a preview: the revision is resolved to a commit, the licence is
checked against an allowlist, the files are selected and grouped into builds,
and the plan is printed. Nothing is downloaded.

With ``--download`` every selected file is fetched from that exact commit and
checked against Hugging Face's own hashes before it is kept: large (LFS/Xet)
files by their SHA-256, small files by their git blob id (SHA-1 of
``"blob <size>\\0" + content``). A file that differs is deleted and the run
fails. Then a ``modelhub.manifest/1`` is written with the archive slug
(``archive/<owner>/<name>`` by default, never the original name), the licence,
a ``source`` link to the repository at the commit, and README.md as the readme.

Licences: only identifiers in the allowlist are archived; ``--allow-license``
adds more (for example ``other``) after you have read the terms. Private
repositories are refused. Gated repositories need ``HF_TOKEN`` and accepted
terms; the token is sent only to the Hugging Face endpoint and never printed.
"""

from __future__ import annotations

import argparse
import fnmatch
import hashlib
import json
import os
import re
import sys
from argparse import _SubParsersAction
from collections.abc import Iterable
from pathlib import Path
from typing import Any, Final
from urllib.parse import quote, urlsplit

import requests

from . import manifest as mf
from .validation import validate_slug

__all__ = [
    "DEFAULT_LICENSES",
    "parse_repo",
    "license_of",
    "select_files",
    "plan_builds",
    "register",
]

DEFAULT_ENDPOINT: Final = "https://huggingface.co"
SLUG_PREFIX: Final = "archive/"
# Licences that allow redistribution. Llama and Gemma licences allow it with conditions
# (ship the licence text and the required notices), which an archive of the whole repo meets.
DEFAULT_LICENSES: Final = frozenset({
    "apache-2.0", "mit", "bsd", "bsd-2-clause", "bsd-3-clause", "bsd-3-clause-clear",
    "isc", "unlicense", "cc0-1.0", "cc-by-4.0", "cc-by-sa-4.0", "cc-by-3.0", "cc-by-sa-3.0",
    "mpl-2.0", "lgpl-3.0", "gpl-3.0", "agpl-3.0", "artistic-2.0", "openrail", "openrail++",
    "creativeml-openrail-m", "bigscience-openrail-m", "bigcode-openrail-m", "llama2",
    "llama3", "llama3.1", "llama3.2", "llama3.3", "llama4", "gemma",
})
ALWAYS_SKIPPED: Final = frozenset({".gitattributes"})
README: Final = mf.README_NAME
# Weight formats dropped when the repo also has .safetensors (the same weights, again).
_DUPLICATE_WEIGHTS: Final = re.compile(
    r"(^|/)(pytorch_model[^/]*\.bin|tf_model[^/]*\.h5|flax_model[^/]*\.msgpack|[^/]*\.pth?|model\.ckpt[^/]*)$"
)
_HF_SHARDS: Final = re.compile(r"(^|/)model(-\d{5}-of-\d{5})?\.safetensors$")
_CONSOLIDATED: Final = re.compile(r"(^|/)consolidated[^/]*\.safetensors$")
_WEIGHT_SUFFIXES: Final = frozenset({
    "gguf", "safetensors", "bin", "pt", "pth", "h5", "msgpack", "onnx", "ckpt", "pb", "tflite", "mlmodel", "npz",
})
_SUPPORT_MAX_BYTES: Final = 64 << 20
_GGUF_SPLIT: Final = re.compile(r"^(?P<base>.+)-(?P<part>\d{5})-of-(?P<total>\d{5})\.gguf$")
_QUANT: Final = re.compile(
    r"(?i)(?<![A-Za-z0-9])(I?Q\d(?:_[A-Z0-9]+)*|BF16|F16|F32|FP16|FP8|MXFP4)(?![A-Za-z0-9])"
)
_REPO_RE: Final = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,95}/[A-Za-z0-9][A-Za-z0-9._-]{0,95}")
_REV_RE: Final = re.compile(r"[A-Za-z0-9][A-Za-z0-9._/-]{0,127}")
_SHA1_RE: Final = re.compile(r"[0-9a-f]{40}")
_SHA256_RE: Final = re.compile(r"[0-9a-f]{64}")
_CHUNK: Final = 1 << 20
_TIMEOUT: Final = (20, 120)


# Anything with requests.Session's ``get`` (tests pass a fake).
_Session = Any


def _session() -> _Session:
    session = requests.Session()
    session.headers["User-Agent"] = "modelhub-cli"
    return session


def _note(message: str) -> None:
    sys.stderr.write(message + "\n")


# --- repository metadata ---------------------------------------------------
def parse_repo(text: str) -> tuple[str, str]:
    """``owner/name[@revision]`` -> (repo, revision); revision defaults to ``main``."""
    repo, _, rev = text.partition("@")
    rev = rev or "main"
    if not _REPO_RE.fullmatch(repo) or ".." in repo:
        raise ValueError(f"not a Hugging Face model id: {repo!r} (expected owner/name)")
    if not _REV_RE.fullmatch(rev) or ".." in rev:
        raise ValueError(f"invalid revision {rev!r}")
    return repo, rev


def _endpoint(value: str | None) -> str:
    url = (value or os.environ.get("HF_ENDPOINT") or DEFAULT_ENDPOINT).rstrip("/")
    parts = urlsplit(url)
    if parts.scheme != "https" or not parts.netloc or parts.path or parts.query:
        raise ValueError("the Hugging Face endpoint must be https://host")
    return url


def _headers() -> dict[str, str]:
    token = os.environ.get("HF_TOKEN")
    return {"Authorization": f"Bearer {token}"} if token else {}


def fetch_info(session: _Session, endpoint: str, repo: str, rev: str) -> dict[str, Any]:
    url = f"{endpoint}/api/models/{repo}/revision/{quote(rev, safe='')}"
    try:
        resp = session.get(url, params={"blobs": "true"}, headers=_headers(), timeout=_TIMEOUT)
    except requests.RequestException as exc:
        raise ValueError(f"cannot reach {endpoint}: {type(exc).__name__}") from None
    try:
        if resp.status_code in (401, 403):
            raise ValueError(f"{repo} is gated or private: set HF_TOKEN and accept its terms on Hugging Face")
        if resp.status_code == 404:
            raise ValueError(f"{repo}@{rev} not found")
        if resp.status_code != 200:
            raise ValueError(f"Hugging Face answered HTTP {resp.status_code} for {repo}@{rev}")
        info = resp.json()
    finally:
        resp.close()
    if not isinstance(info, dict) or not isinstance(info.get("sha"), str) or not _SHA1_RE.fullmatch(info["sha"]):
        raise ValueError("Hugging Face returned no commit for this revision")
    if not isinstance(info.get("siblings"), list):
        raise ValueError("Hugging Face returned no file list")
    return info


def license_of(info: dict[str, Any]) -> str:
    """The repo's licence id, lower case; ``other:<name>`` when the card names one."""
    raw_card = info.get("cardData")
    card: dict[str, Any] = raw_card if isinstance(raw_card, dict) else {}
    value = card.get("license")
    if isinstance(value, list):
        value = value[0] if len(value) == 1 else None
    if not isinstance(value, str) or not value:
        tags = [t[8:] for t in info.get("tags", []) if isinstance(t, str) and t.startswith("license:")]
        value = tags[0] if len(tags) == 1 else ""
    lic = value.strip().lower()
    if lic == "other" and isinstance(card.get("license_name"), str) and card["license_name"].strip():
        lic = "other:" + card["license_name"].strip().lower()
    return lic or "unknown"


def _license_allowed(lic: str, extra: Iterable[str]) -> bool:
    allowed = DEFAULT_LICENSES | {e.strip().lower() for e in extra}
    return lic in allowed or (lic.startswith("other:") and ("other" in allowed))


# --- file selection and builds ---------------------------------------------
def select_files(
    siblings: list[Any],
    *,
    include: list[str] | None = None,
    exclude: list[str] | None = None,
    keep_all_formats: bool = False,
) -> tuple[list[dict[str, Any]], dict[str, Any] | None]:
    """Return (files to archive, README entry or None). Each file: path, size, sha256|None, blobId."""
    files: list[dict[str, Any]] = []
    readme: dict[str, Any] | None = None
    for raw in siblings:
        if not isinstance(raw, dict) or not isinstance(raw.get("rfilename"), str):
            raise ValueError("Hugging Face returned a malformed file entry")
        path = raw["rfilename"]
        mf.validate_relative_path(path, "Hugging Face file path")
        lfs = raw.get("lfs") if isinstance(raw.get("lfs"), dict) else None
        size = lfs.get("size") if lfs else raw.get("size")
        sha256 = lfs.get("sha256") if lfs else None
        blob = raw.get("blobId")
        if not isinstance(size, int) or size < 0:
            raise ValueError(f"no size for {path}; Hugging Face did not return blobs")
        if sha256 is not None and not (isinstance(sha256, str) and _SHA256_RE.fullmatch(sha256)):
            raise ValueError(f"invalid sha256 for {path}")
        if sha256 is None and not (isinstance(blob, str) and _SHA1_RE.fullmatch(blob)):
            raise ValueError(f"no hash for {path}; it cannot be verified")
        entry = {"path": path, "size": size, "sha256": sha256, "blobId": blob}
        if path == README:
            readme = entry
            continue
        if path in ALWAYS_SKIPPED:
            continue
        if include and not any(fnmatch.fnmatchcase(path, g) for g in include):
            continue
        if exclude and any(fnmatch.fnmatchcase(path, g) for g in exclude):
            continue
        files.append(entry)
    if not keep_all_formats and any(f["path"].endswith(".safetensors") for f in files):
        files = [f for f in files if not _DUPLICATE_WEIGHTS.search(f["path"])]
        # Mistral-style repos ship consolidated*.safetensors next to the HF-format shards.
        if any(_HF_SHARDS.search(f["path"]) for f in files):
            files = [f for f in files if not _CONSOLIDATED.search(f["path"])]
    files.sort(key=lambda f: f["path"])
    return files, readme


def _is_weight(entry: dict[str, Any]) -> bool:
    suffix = entry["path"].rsplit(".", 1)[-1].lower() if "." in entry["path"] else ""
    return suffix in _WEIGHT_SUFFIXES or entry["size"] > _SUPPORT_MAX_BYTES


def _build_id(text: str, taken: set[str]) -> str:
    base = re.sub(r"[^a-z0-9._-]+", "-", text.lower()).strip("._-")[:56] or "build"
    candidate, n = base, 2
    while candidate in taken:
        candidate = f"{base}-{n}"
        n += 1
    taken.add(candidate)
    return candidate


def plan_builds(files: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Group files into manifest builds.

    Each GGUF file (or split set ``-0000N-of-0000M``) is a build; the rest of the
    weights form one ``main`` build. Support files (config, tokenizer, licence,
    small files) go into every build, so each build is usable and carries the
    licence on its own.
    """
    if not files:
        raise ValueError("no files selected")
    gguf: dict[str, list[dict[str, Any]]] = {}
    other_weights: list[dict[str, Any]] = []
    support: list[dict[str, Any]] = []
    for f in files:
        name = f["path"]
        if name.lower().endswith(".gguf"):
            split = _GGUF_SPLIT.match(name)
            gguf.setdefault(split.group("base") if split else name[:-5], []).append(f)
        elif _is_weight(f):
            other_weights.append(f)
        else:
            support.append(f)
    taken: set[str] = set()
    builds: list[dict[str, Any]] = []
    if other_weights or not gguf:
        suffixes = [w["path"].rsplit(".", 1)[-1].lower() for w in other_weights if "." in w["path"]]
        fmt = "safetensors" if "safetensors" in suffixes else (suffixes[0] if suffixes else "files")
        builds.append({"id": _build_id("main", taken), "format": fmt, "files": other_weights + support})
    for base, parts in sorted(gguf.items()):
        label = base.rsplit("/", 1)[-1]
        quant = _QUANT.findall(label)
        entry: dict[str, Any] = {"id": _build_id(label, taken), "format": "gguf", "files": [*parts, *support]}
        if quant:
            entry["quantization"] = quant[-1].upper()
        builds.append(entry)
    if len(builds) > mf.MAX_BUILDS:
        raise ValueError(f"{len(builds)} builds is more than {mf.MAX_BUILDS}; narrow with --include")
    return builds


# --- download --------------------------------------------------------------
def _check(path: Path, entry: dict[str, Any]) -> bool:
    """True if ``path`` matches the Hugging Face size and hash of ``entry``."""
    size = path.stat().st_size
    if size != entry["size"]:
        return False
    sha256 = hashlib.sha256()
    blob = hashlib.sha1(b"blob %d\x00" % size)  # noqa: S324 - git object id, not security
    with path.open("rb") as handle:
        while chunk := handle.read(_CHUNK):
            sha256.update(chunk)
            blob.update(chunk)
    if entry["sha256"] is not None:
        return bool(sha256.hexdigest() == entry["sha256"])
    return bool(blob.hexdigest() == entry["blobId"])


def download_file(session: _Session, endpoint: str, repo: str, commit: str, entry: dict[str, Any], root: Path) -> str:
    """Fetch one file into ``root`` and verify it. Returns ``kept`` or ``fetched``."""
    state, _ = mf._resolve_inside(root, entry["path"])
    if state == "unsafe":
        raise ValueError(f"{entry['path']} escapes the output directory")
    target = root / entry["path"]
    if target.is_file() and _check(target, entry):
        return "kept"
    target.parent.mkdir(parents=True, exist_ok=True)
    part = target.with_name(target.name + ".part")
    url = f"{endpoint}/{repo}/resolve/{commit}/{quote(entry['path'])}"
    try:
        resp = session.get(url, headers=_headers(), stream=True, timeout=_TIMEOUT)
    except requests.RequestException as exc:
        raise ValueError(f"download of {entry['path']} failed: {type(exc).__name__}") from None
    try:
        if resp.status_code != 200:
            raise ValueError(f"download of {entry['path']} failed: HTTP {resp.status_code}")
        written = 0
        with part.open("wb") as out:
            for chunk in resp.iter_content(_CHUNK):
                written += len(chunk)
                if written > entry["size"]:
                    raise ValueError(f"{entry['path']} is larger than Hugging Face says")
                out.write(chunk)
    except requests.RequestException as exc:
        part.unlink(missing_ok=True)
        raise ValueError(f"download of {entry['path']} failed: {type(exc).__name__}") from None
    except BaseException:
        part.unlink(missing_ok=True)
        raise
    finally:
        resp.close()
    if not _check(part, entry):
        part.unlink(missing_ok=True)
        raise ValueError(f"{entry['path']} does not match Hugging Face's hash; deleted")
    os.replace(part, target)
    return "fetched"


# --- command ---------------------------------------------------------------
def _summary_builds(builds: list[dict[str, Any]]) -> list[dict[str, Any]]:
    out = []
    for b in builds:
        item: dict[str, Any] = {"id": b["id"], "format": b["format"], "files": len(b["files"]),
                                "sizeBytes": sum(f["size"] for f in b["files"])}
        if "quantization" in b:
            item["quantization"] = b["quantization"]
        out.append(item)
    return out


def cmd_import(args: argparse.Namespace) -> int:
    """Handler for ``hf import REPO[@REV]``."""
    repo, rev = parse_repo(args.repo)
    endpoint = _endpoint(args.endpoint)
    slug = validate_slug(args.slug or SLUG_PREFIX + repo.lower())
    if slug.split("/", 1)[0] == repo.split("/", 1)[0].lower():
        raise ValueError("refusing to publish under the original owner's name; keep the archive/ prefix")
    session = _session()
    info = fetch_info(session, endpoint, repo, rev)
    if info.get("private"):
        raise ValueError(f"{repo} is private; only public models are archived")
    if info.get("disabled"):
        raise ValueError(f"{repo} is disabled on Hugging Face; not archived")
    commit = info["sha"]
    lic = license_of(info)
    if not _license_allowed(lic, args.allow_license or []):
        raise ValueError(
            f"licence {lic!r} is not in the allowlist; read its terms and pass --allow-license {lic.split(':')[0]} "
            "if it allows redistribution"
        )
    files, readme = select_files(info["siblings"], include=args.include, exclude=args.exclude,
                                 keep_all_formats=args.keep_all_formats)
    builds = plan_builds(files)
    total = sum(f["size"] for f in files) + (readme["size"] if readme else 0)
    if args.max_bytes is not None and total > args.max_bytes:
        raise ValueError(f"{repo}@{commit[:12]} is {total} bytes, over --max-bytes {args.max_bytes}")
    out: dict[str, Any] = {
        "ok": True,
        "repo": repo,
        "revision": rev,
        "commit": commit,
        "license": lic,
        "gated": bool(info.get("gated")),
        "slug": slug,
        "source": f"{endpoint}/{repo}/tree/{commit}",
        "files": len(files) + (1 if readme else 0),
        "totalBytes": total,
        "builds": _summary_builds(builds),
        "downloaded": False,
    }
    if not args.download:
        print(json.dumps(out, indent=2, sort_keys=True))
        return 0

    if not args.out_dir or not args.manifest_out:
        raise ValueError("--download needs --out-dir and --manifest-out")
    root = Path(args.out_dir).resolve()
    root.mkdir(parents=True, exist_ok=True)
    manifest_out = Path(args.manifest_out).resolve()
    if manifest_out == root or root in manifest_out.parents:
        raise ValueError("--manifest-out must be outside --out-dir")
    counts = {"fetched": 0, "kept": 0}
    for entry in [*files, *([readme] if readme else [])]:
        _note(f"{entry['path']} ({entry['size']} bytes)")
        counts[download_file(session, endpoint, repo, commit, entry, root)] += 1
    selected = {f["path"] for f in files} | ({README} if readme else set())
    extra = sorted(
        p.relative_to(root).as_posix() for p in root.rglob("*")
        if p.is_file() and p.relative_to(root).as_posix() not in selected
    )
    spec = {
        "name": slug,
        "license": lic,
        "links": [{"rel": "source", "href": out["source"]}],
        "builds": [
            {k: v for k, v in {
                "id": b["id"], "format": b["format"], "quantization": b.get("quantization"),
                "shards": [{"path": f["path"]} for f in b["files"]],
            }.items() if v is not None}
            for b in builds
        ],
    }
    doc = mf.build_manifest(root, slug=slug, spec=spec, excluded={str(manifest_out)})
    expected = {f["path"]: f["sha256"] for f in files if f["sha256"]}
    for build in doc["builds"]:
        for shard in build["shards"]:
            want = expected.get(shard["path"])
            if want is not None and shard["sha256"] != want:
                raise ValueError(f"{shard['path']} changed on disk after it was verified")
    encoded = mf._encode_manifest(doc)
    mf._atomic_write(manifest_out, encoded)
    out.update({
        "downloaded": True,
        "outDir": str(root),
        **counts,
        "manifest": str(manifest_out),
        "manifestSha256": hashlib.sha256(encoded).hexdigest(),
        "hfSha256Matched": len(expected),
        "blobIdMatched": len(files) + (1 if readme else 0) - len(expected),
    })
    if extra:
        out["ignoredLocalFiles"] = extra
    print(json.dumps(out, indent=2, sort_keys=True))
    return 0


def register(subparsers: _SubParsersAction[argparse.ArgumentParser]) -> None:
    """Add the ``hf`` command group (``import``)."""
    group = subparsers.add_parser(
        "hf", help="archive Hugging Face models at a pinned commit (preview by default)", allow_abbrev=False
    )
    actions = group.add_subparsers(dest="hf_command", metavar="{import}", required=True)
    imp = actions.add_parser(
        "import",
        help="resolve, licence-check and plan; --download fetches, verifies and writes a manifest",
        allow_abbrev=False,
    )
    imp.add_argument("repo", metavar="OWNER/NAME[@REV]", help="model id, optionally at a branch, tag or commit")
    imp.add_argument("--out-dir", metavar="DIR", help="where the files go (with --download)")
    imp.add_argument("--manifest-out", metavar="PATH", help="manifest to write (with --download)")
    imp.add_argument("--slug", help="archive slug (default archive/<owner>/<name>, lower case)")
    imp.add_argument("--include", action="append", metavar="GLOB", help="only matching paths (repeatable)")
    imp.add_argument("--exclude", action="append", metavar="GLOB", help="skip matching paths (repeatable)")
    imp.add_argument("--keep-all-formats", action="store_true",
                     help="keep .bin/.pth/.h5 weights even when .safetensors exist")
    imp.add_argument("--allow-license", action="append", metavar="ID", help="also accept this licence id (repeatable)")
    imp.add_argument("--max-bytes", type=int, metavar="N", help="refuse repos larger than this")
    imp.add_argument("--endpoint", metavar="URL", help="Hugging Face endpoint (or HF_ENDPOINT)")
    imp.add_argument("--download", action="store_true", help="download, verify and write the manifest")
    imp.set_defaults(handler=cmd_import)
