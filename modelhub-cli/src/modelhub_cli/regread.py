"""Read-only ModelRegistry access for ``tessera pull`` and ``tessera verify``.

No keys, no wallet and no writes. Reads go to a list of public Sepolia RPC
endpoints in turn; the first that answers with chain id 11155111 and has code
at the registry address is used for the rest of the run.

:func:`resolve` turns ``slug[@vN]`` into one commit. Version ``vN`` is the
N-th commit of the repo (``commitHashAt(repoId, N-1)``); no version means the
head. Slugs on chain are lower case only (``ModelHubSpec.isValidSlug`` allows
``a-z 0-9 - _ . /``), so a mixed-case name is matched by lower-casing it. A
name without the ``archive/`` prefix is also tried under ``archive/``, where
mirrors made from Hugging Face live.
"""

from __future__ import annotations

import os
import re
from dataclasses import dataclass, field
from typing import Any, Final, Protocol

from eth_utils.crypto import keccak

from .validation import validate_address, validate_slug

__all__ = [
    "CHAIN_ID",
    "DEFAULT_RPC_URLS",
    "Commit",
    "Registry",
    "RegistryUnavailable",
    "NotFound",
    "Resolved",
    "Web3Registry",
    "parse_ref",
    "resolve",
    "rpc_urls",
]

CHAIN_ID: Final = 11155111
DEFAULT_REGISTRY: Final = "0x733e096be00cd6c20ef0ee06258f4bf48ff3324b"
# Public Sepolia endpoints that answer without an API key (checked Dec 2026).
DEFAULT_RPC_URLS: Final[tuple[str, ...]] = (
    "https://ethereum-sepolia-rpc.publicnode.com",
    "https://sepolia.drpc.org",
    "https://1rpc.io/sepolia",
)
ARCHIVE_PREFIX: Final = "archive/"
_VERSION_RE: Final = re.compile(r"v?([1-9][0-9]{0,8})", re.IGNORECASE)
_COMMIT_PUSHED_TOPIC: Final = "0x" + keccak(
    text="CommitPushed(bytes32,bytes32,bytes32,address,uint64,uint64,string,string)"
).hex()


class RegistryUnavailable(ValueError):
    """No RPC endpoint answered correctly."""


class NotFound(ValueError):
    """The slug, version or commit does not exist on the registry."""


@dataclass(frozen=True)
class Commit:
    commit_hash: str
    parent_hash: str
    repo_id: str
    index: int
    timestamp: int
    author: str
    manifest_cid: str
    changelog_uri: str

    @property
    def version(self) -> int:
        return self.index + 1


@dataclass
class Resolved:
    slug: str
    repo_id: str
    commit: Commit
    commit_count: int
    notes: list[str] = field(default_factory=list)

    @property
    def version(self) -> int:
        return self.commit.version


class Registry(Protocol):
    """What pull/verify need from the registry. Tests pass a fake."""

    address: str

    def repo_exists(self, repo_id: str) -> bool: ...

    def commit_count(self, repo_id: str) -> int: ...

    def commit_hash_at(self, repo_id: str, index: int) -> str: ...

    def head_of(self, repo_id: str) -> str: ...

    def get_commit(self, commit_hash: str) -> Commit: ...

    def slug_of(self, repo_id: str) -> str: ...

    def find_commit_tx(self, commit: Commit) -> dict[str, Any] | None: ...


def _hex(value: Any) -> str:
    if isinstance(value, (bytes, bytearray)):
        return "0x" + bytes(value).hex()
    if isinstance(value, str):
        return value.lower() if value.startswith("0x") else "0x" + value.lower()
    raise ValueError(f"expected bytes, got {type(value).__name__}")


def _b32(value: str) -> bytes:
    raw = bytes.fromhex(value[2:] if value.startswith("0x") else value)
    if len(raw) != 32:
        raise ValueError("expected 32 bytes")
    return raw


def commit_from_tuple(values: Any) -> Commit:
    """Build a :class:`Commit` from ``getCommit``'s output, by position."""
    seq = tuple(values)
    if len(seq) != 8:
        raise ValueError("unexpected getCommit result")
    return Commit(
        commit_hash=_hex(seq[0]),
        parent_hash=_hex(seq[1]),
        repo_id=_hex(seq[2]),
        index=int(seq[3]),
        timestamp=int(seq[4]),
        author=str(seq[5]),
        manifest_cid=str(seq[6]),
        changelog_uri=str(seq[7]),
    )


def rpc_urls(explicit: list[str] | None) -> list[str]:
    """``--rpc-url`` values, else ``TESSERA_RPC_URL``/``MODELHUB_RPC_URL``, then the defaults."""
    urls: list[str] = list(explicit or [])
    for env in ("TESSERA_RPC_URL", "MODELHUB_RPC_URL"):
        value = os.environ.get(env)
        if value:
            urls.extend(u.strip() for u in value.split(",") if u.strip())
    urls.extend(DEFAULT_RPC_URLS)
    seen: list[str] = []
    for url in urls:
        if not url.startswith(("http://", "https://")):
            raise ValueError(f"RPC URL must be http(s): {url[:80]!r}")
        if url not in seen:
            seen.append(url)
    return seen


def registry_address(explicit: str | None) -> str:
    value = explicit or os.environ.get("TESSERA_REGISTRY") or os.environ.get("MODELHUB_REGISTRY")
    return validate_address(value or DEFAULT_REGISTRY)


class Web3Registry:
    """ModelRegistry reads over HTTP JSON-RPC with endpoint fallback."""

    def __init__(self, urls: list[str], address: str, timeout: float = 20.0) -> None:
        self.address = validate_address(address)
        self._urls = list(urls)
        self._timeout = timeout
        self._live: Any = None  # (url, w3, contract)
        self.endpoint: str | None = None

    # -- connection ---------------------------------------------------------
    def _connect(self, url: str) -> tuple[Any, Any]:
        from web3 import Web3

        from .abi import load_abi

        w3 = Web3(
            Web3.HTTPProvider(url, request_kwargs={"timeout": self._timeout},
                              exception_retry_configuration=None)
        )
        if w3.eth.chain_id != CHAIN_ID:
            raise RegistryUnavailable("not Sepolia")
        target: Any = self.address
        if not w3.eth.get_code(target):
            raise RegistryUnavailable("no registry code at this address")
        return w3, w3.eth.contract(address=target, abi=load_abi("ModelRegistry"))

    def _run(self, action: Any) -> Any:
        from web3.exceptions import ContractLogicError

        failures: list[str] = []
        order = list(self._urls)
        if self._live is not None:
            order.remove(self._live[0])
            order.insert(0, self._live[0])
        for url in order:
            try:
                if self._live is None or self._live[0] != url:
                    w3, contract = self._connect(url)
                    self._live = (url, w3, contract)
                    self.endpoint = url
                return action(self._live[1], self._live[2])
            except ContractLogicError:
                raise NotFound("the registry refused this lookup (not found)") from None
            except RegistryUnavailable as exc:
                failures.append(f"{_host(url)}: {exc}")
                self._live = None
            except Exception as exc:  # network, JSON-RPC, rate limits
                failures.append(f"{_host(url)}: {exc.__class__.__name__}")
                self._live = None
        raise RegistryUnavailable(
            "could not reach the Sepolia registry (" + "; ".join(failures) + "). "
            "Try again, or pass --rpc-url with another Sepolia endpoint."
        )

    def _call(self, method: str, *params: Any) -> Any:
        return self._run(lambda _w3, c: c.get_function_by_name(method)(*params).call())

    # -- reads --------------------------------------------------------------
    def repo_exists(self, repo_id: str) -> bool:
        return bool(self._call("repoExists", _b32(repo_id)))

    def commit_count(self, repo_id: str) -> int:
        return int(self._call("commitCount", _b32(repo_id)))

    def commit_hash_at(self, repo_id: str, index: int) -> str:
        return _hex(self._call("commitHashAt", _b32(repo_id), index))

    def head_of(self, repo_id: str) -> str:
        return _hex(self._call("headOf", _b32(repo_id)))

    def get_commit(self, commit_hash: str) -> Commit:
        return commit_from_tuple(self._call("getCommit", _b32(commit_hash)))

    def slug_of(self, repo_id: str) -> str:
        return str(self._call("slugOf", _b32(repo_id)))

    def find_commit_tx(self, commit: Commit) -> dict[str, Any] | None:
        """Find the block and transaction of a commit (about 25 reads)."""

        def search(w3: Any, _contract: Any) -> dict[str, Any] | None:
            hi = int(w3.eth.block_number)
            if int(w3.eth.get_block(hi)["timestamp"]) < commit.timestamp:
                return None
            lo = 0
            while lo < hi:  # first block with timestamp >= commit timestamp
                mid = (lo + hi) // 2
                if int(w3.eth.get_block(mid)["timestamp"]) < commit.timestamp:
                    lo = mid + 1
                else:
                    hi = mid
            logs = w3.eth.get_logs({
                "fromBlock": lo, "toBlock": lo, "address": self.address,
                "topics": [_COMMIT_PUSHED_TOPIC, commit.repo_id, commit.commit_hash],
            })
            if not logs:
                return None
            log = logs[0]
            return {"block": int(log["blockNumber"]), "txHash": _hex(log["transactionHash"])}

        try:
            result: dict[str, Any] | None = self._run(search)
            return result
        except (RegistryUnavailable, NotFound):
            return None


def _host(url: str) -> str:
    from urllib.parse import urlsplit

    return urlsplit(url).hostname or url


def repo_id_for(slug: str) -> str:
    return "0x" + keccak(slug.encode("utf-8")).hex()


def parse_ref(text: str) -> tuple[str, int | None]:
    """Split ``slug[@vN]`` into ``(slug, N or None)``."""
    if not isinstance(text, str) or not text.strip():
        raise ValueError("give a model name, for example archive/huggingfacetb/smollm2-135m-instruct")
    name, sep, version = text.strip().partition("@")
    if not sep:
        return name, None
    match = _VERSION_RE.fullmatch(version)
    if match is None:
        raise ValueError(f"version must look like @v2 or @2, got @{version}")
    return name, int(match.group(1))


def _candidates(name: str) -> list[str]:
    base = name.strip().strip("/")
    lowered = base.lower()
    out: list[str] = [base, lowered]
    if not lowered.startswith(ARCHIVE_PREFIX):
        out.append(ARCHIVE_PREFIX + lowered)
    valid: list[str] = []
    for option in out:
        try:
            validate_slug(option)
        except ValueError:
            continue
        if option not in valid:
            valid.append(option)
    return valid


def resolve(registry: Registry, ref: str, version: int | None = None) -> Resolved:
    """Find the commit for ``ref`` (``slug[@vN]``). ``version`` overrides ``@vN``."""
    name, at = parse_ref(ref)
    wanted = version if version is not None else at
    candidates = _candidates(name)
    if not candidates:
        raise NotFound(
            f"{name!r} is not a valid model name (letters, digits, - _ . / only)"
        )
    for slug in candidates:
        repo_id = repo_id_for(slug)
        if not registry.repo_exists(repo_id):
            continue
        notes: list[str] = []
        if slug != name:
            if slug.startswith(ARCHIVE_PREFIX) and not name.lower().startswith(ARCHIVE_PREFIX):
                notes.append(f"found as {slug} (a copy kept by the archive)")
            else:
                notes.append(f"names are lower case on the registry; using {slug}")
        count = registry.commit_count(repo_id)
        if count == 0:
            raise NotFound(f"{slug} exists but has no published versions yet")
        if wanted is None:
            commit_hash = registry.head_of(repo_id)
        else:
            if wanted > count:
                raise NotFound(
                    f"{slug} has {count} version{'s' if count != 1 else ''}; v{wanted} does not exist"
                )
            commit_hash = registry.commit_hash_at(repo_id, wanted - 1)
        commit = registry.get_commit(commit_hash)
        if commit.repo_id != repo_id:
            raise NotFound("the registry returned a commit from another repo")
        return Resolved(slug=slug, repo_id=repo_id, commit=commit, commit_count=count, notes=notes)
    tried = ", ".join(candidates)
    raise NotFound(f"no model named {name!r} on the registry (tried {tried})")


def resolve_commit(registry: Registry, commit_hash: str) -> Resolved:
    """Load a pinned commit (from ``.tessera.json``)."""
    commit = registry.get_commit(commit_hash)
    slug = registry.slug_of(commit.repo_id)
    count = registry.commit_count(commit.repo_id)
    return Resolved(slug=slug, repo_id=commit.repo_id, commit=commit, commit_count=count)
