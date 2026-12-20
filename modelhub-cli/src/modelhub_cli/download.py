"""Download manifest shards from several sources, checking every byte.

Each shard lists its own sources. They are tried in this order:

1. ``https`` mirrors that are not Filecoin storage providers;
2. ``filecoin``: the HTTPS retrieval URL of a Filecoin storage provider (an
   ``https`` source whose URL holds one of the shard's Filecoin PieceCIDs);
3. ``arweave`` transaction ids, through arweave.net;
4. ``ipfs`` CIDs, through each IPFS gateway in turn.

BitTorrent (magnet) sources are listed but not used: there is no BitTorrent
client inside the package. They work in any torrent client.

The SHA-256 is computed while the data streams in. A source that sends more
bytes than the manifest says, or a copy whose hash differs, is dropped and the
next source is used; the result says which source was skipped and why.
Downloads go to ``<file>.part`` and resume with an HTTP ``Range`` request; the
finished file is moved into place atomically, only after its hash matches.
"""

from __future__ import annotations

import hashlib
import os
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Final, Protocol, TextIO
from urllib.parse import urlsplit

__all__ = [
    "SOURCE_KINDS",
    "Candidate",
    "ShardResult",
    "Progress",
    "plan_sources",
    "download_shard",
    "safe_target",
]

SOURCE_KINDS: Final = ("https", "filecoin", "arweave", "ipfs")
ARWEAVE_GATEWAY: Final = "https://arweave.net"
CHUNK: Final = 1 << 20
_TIMEOUT: Final = (15, 60)
MAX_RESUMES: Final = 3


@dataclass(frozen=True)
class Candidate:
    kind: str  # one of SOURCE_KINDS
    url: str

    @property
    def label(self) -> str:
        host = urlsplit(self.url).hostname or self.url
        if self.kind == "filecoin":
            return f"Filecoin provider {host}"
        if self.kind == "ipfs":
            return f"IPFS gateway {host}"
        if self.kind == "arweave":
            return f"Arweave ({host})"
        return f"mirror {host}"


@dataclass
class ShardResult:
    path: str
    size: int
    ok: bool = False
    source: Candidate | None = None
    reused: bool = False
    resumed_from: int = 0
    downloaded: int = 0
    skipped: list[dict[str, str]] = field(default_factory=list)
    seconds: float = 0.0

    def to_json(self) -> dict[str, Any]:
        return {
            "path": self.path,
            "sizeBytes": self.size,
            "ok": self.ok,
            "status": "already-present" if self.reused else ("downloaded" if self.ok else "failed"),
            "source": None if self.source is None else {"kind": self.source.kind, "url": self.source.url},
            "resumedFrom": self.resumed_from,
            "bytesDownloaded": self.downloaded,
            "seconds": round(self.seconds, 3),
            "skipped": self.skipped,
        }


class _Session(Protocol):
    def get(self, url: str, **kwargs: Any) -> Any: ...


def plan_sources(
    shard: dict[str, Any], gateway_list: list[str], allowed: tuple[str, ...] = SOURCE_KINDS
) -> tuple[list[Candidate], list[str]]:
    """Order the shard's usable sources; also return the refs that cannot be used."""
    pieces = {s["ref"] for s in shard["sources"] if s["type"] == "filecoin"}
    buckets: dict[str, list[Candidate]] = {k: [] for k in SOURCE_KINDS}
    unusable: list[str] = []
    served_pieces: set[str] = set()
    for src in shard["sources"]:
        kind, ref = src["type"], src["ref"]
        if kind == "https":
            piece = next((p for p in pieces if p in ref), None)
            if piece is not None:
                served_pieces.add(piece)
                buckets["filecoin"].append(Candidate("filecoin", ref))
            else:
                buckets["https"].append(Candidate("https", ref))
        elif kind == "ipfs":
            cid = ref.removeprefix("ipfs://")
            for gateway in gateway_list:
                buckets["ipfs"].append(Candidate("ipfs", f"{gateway}/ipfs/{cid}"))
        elif kind == "arweave":
            buckets["arweave"].append(Candidate("arweave", f"{ARWEAVE_GATEWAY}/{ref.removeprefix('ar://')}"))
        elif kind in ("bittorrent-v1", "bittorrent-v2"):
            unusable.append(f"BitTorrent ({ref[:60]}...): use a torrent client")
        elif kind != "filecoin":
            unusable.append(f"{kind} source: not supported yet")
    for piece in sorted(pieces - served_pieces):
        unusable.append(f"Filecoin piece {piece[:20]}...: no retrieval URL listed")
    ordered = [c for kind in SOURCE_KINDS if kind in allowed for c in buckets[kind]]
    return ordered, unusable


def safe_target(root: Path, rel: str) -> Path:
    """``root/rel``, refusing anything that would land outside ``root``."""
    root_real = Path(os.path.realpath(root))
    target = Path(os.path.realpath(root_real / rel))
    if os.path.commonpath([root_real, target]) != str(root_real) or target == root_real:
        raise ValueError(f"manifest path {rel!r} would be written outside {root}")
    return target


def _hash_file(path: Path, limit: int | None = None) -> tuple[Any, int]:
    hasher = hashlib.sha256()
    size = 0
    with path.open("rb") as handle:
        while chunk := handle.read(CHUNK):
            hasher.update(chunk)
            size += len(chunk)
            if limit is not None and size > limit:
                break
    return hasher, size


class Progress:
    """Human progress on stderr. Quiet when ``enabled`` is false (``--json``)."""

    def __init__(self, enabled: bool, stream: TextIO | None = None) -> None:
        self.enabled = enabled
        self.stream = stream if stream is not None else sys.stderr
        self.tty = enabled and bool(getattr(self.stream, "isatty", lambda: False)())
        self._last = 0.0
        self._width = 0

    def line(self, text: str) -> None:
        if not self.enabled:
            return
        if self.tty and self._width:
            self.stream.write("\r" + " " * self._width + "\r")
            self._width = 0
        self.stream.write(text + "\n")
        self.stream.flush()

    def update(self, label: str, done: int, total: int, started: float) -> None:
        if not self.tty:
            return
        now = time.monotonic()
        if now - self._last < 0.2 and done < total:
            return
        self._last = now
        rate = done / max(now - started, 1e-6)
        pct = 100.0 * done / total if total else 100.0
        text = f"  {label}  {human(done)} / {human(total)}  {pct:5.1f}%  {human(int(rate))}/s"
        self._width = max(self._width, len(text))
        self.stream.write("\r" + text.ljust(self._width))
        self.stream.flush()


def human(n: int) -> str:
    value = float(n)
    for unit in ("B", "KB", "MB", "GB", "TB"):
        if value < 1000 or unit == "TB":
            return f"{value:.0f} {unit}" if unit == "B" else f"{value:.1f} {unit}"
        value /= 1000
    return f"{n} B"  # pragma: no cover


class _Retry(Exception):
    """Transfer stopped early; resume from the .part file."""


class _Bad(Exception):
    """This source cannot give a good copy."""


def _attempt(
    session: _Session, cand: Candidate, part: Path, size: int, sha256: str,
    progress: Progress, label: str, result: ShardResult,
) -> bool:
    """One transfer from ``cand`` into ``part``. True when the hash matches."""
    offset = part.stat().st_size if part.exists() else 0
    if offset > size:
        part.unlink()
        offset = 0
    hasher, _ = _hash_file(part) if offset else (hashlib.sha256(), 0)
    # identity: some servers (nginx gzip) ignore Range on compressed replies.
    headers = {"Accept-Encoding": "identity"}
    if offset:
        headers["Range"] = f"bytes={offset}-"
    started = time.monotonic()
    if offset < size:
        try:
            resp = session.get(cand.url, headers=headers, stream=True, timeout=_TIMEOUT)
        except Exception as exc:
            raise _Bad(_reason(exc)) from None
        try:
            status = resp.status_code
            if offset and status == 200:  # server ignored Range: start over
                offset = 0
                hasher = hashlib.sha256()
                mode = "wb"
            elif offset and status == 206:
                content_range = resp.headers.get("Content-Range", "")
                if not content_range.startswith(f"bytes {offset}-"):
                    raise _Bad("answered a resume request with the wrong range")
                mode = "ab"
            elif offset and status == 416:
                raise _Bad("refused to resume (HTTP 416)")
            elif status == 200:
                mode = "wb"
            else:
                raise _Bad(f"HTTP {status}")
            if offset:
                result.resumed_from = max(result.resumed_from, offset)
            done = offset
            try:
                with part.open(mode) as handle:
                    for chunk in resp.iter_content(CHUNK):
                        if not chunk:
                            continue
                        done += len(chunk)
                        if done > size:
                            raise _Bad("sent more data than the manifest lists")
                        handle.write(chunk)
                        hasher.update(chunk)
                        result.downloaded += len(chunk)
                        progress.update(label, done, size, started)
                    handle.flush()
                    os.fsync(handle.fileno())
            except _Bad:
                raise
            except Exception as exc:  # connection dropped mid-way
                raise _Retry(_reason(exc)) from None
            if done < size:
                raise _Retry("connection closed early")
        finally:
            close = getattr(resp, "close", None)
            if callable(close):
                close()
    return bool(hasher.hexdigest() == sha256)


def download_shard(
    session: _Session,
    shard: dict[str, Any],
    root: Path,
    candidates: list[Candidate],
    progress: Progress,
    label: str,
) -> ShardResult:
    """Fetch one shard into ``root`` from the first source with a matching copy."""
    rel, size, sha256 = shard["path"], int(shard["sizeBytes"]), shard["sha256"]
    result = ShardResult(path=rel, size=size)
    started = time.monotonic()
    target = safe_target(root, rel)
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.is_file() and target.stat().st_size == size:
        hasher, _ = _hash_file(target)
        if hasher.hexdigest() == sha256:
            result.ok = result.reused = True
            result.seconds = time.monotonic() - started
            return result
    part = target.with_name(target.name + ".part")
    for cand in candidates:
        retries = 0
        fresh_retry_done = False
        while True:
            had_bytes = part.exists() and part.stat().st_size > 0
            try:
                ok = _attempt(session, cand, part, size, sha256, progress, label, result)
            except _Retry as exc:
                retries += 1
                if retries <= MAX_RESUMES:
                    continue
                result.skipped.append({"source": cand.url, "label": cand.label,
                                       "reason": f"kept stopping ({exc})"})
                break
            except _Bad as exc:
                if part.exists() and "more data" in str(exc):
                    part.unlink()
                result.skipped.append({"source": cand.url, "label": cand.label, "reason": str(exc)})
                break
            if ok:
                os.replace(part, target)
                result.ok = True
                result.source = cand
                result.seconds = time.monotonic() - started
                return result
            part.unlink()
            if had_bytes and not fresh_retry_done:
                # The bad bytes may come from an earlier partial download:
                # fetch this source once more from the start before blaming it.
                fresh_retry_done = True
                continue
            result.skipped.append({"source": cand.url, "label": cand.label,
                                   "reason": "served a copy that doesn't match",
                                   "mismatch": "true"})
            break
    result.seconds = time.monotonic() - started
    return result


def _reason(exc: BaseException) -> str:
    name = exc.__class__.__name__
    return {"ConnectTimeout": "timed out", "ReadTimeout": "timed out",
            "ConnectionError": "could not connect", "SSLError": "TLS error",
            "ChunkedEncodingError": "connection dropped"}.get(name, name)
