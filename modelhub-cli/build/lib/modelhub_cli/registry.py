"""``repo create`` and ``commit push`` for the ModelRegistry (26d45bc).

Direct commands send an EOA transaction through ``chain.submit``. With
``--via-eip712`` the same validated values go to ``eip712.push_by_sig``, which
runs its own chain checks. Every validator runs before any RPC call or
signature.

``chain`` and ``eip712`` are imported lazily, inside the functions that use
them, so importing this module needs neither peer module.
"""

from __future__ import annotations

import argparse
import json
import sys
import importlib
from types import ModuleType
from typing import Any, Final

from eth_utils.crypto import keccak

from modelhub_cli.validation import (
    parse_bytes32,
    validate_address,
    validate_changelog_uri,
    validate_manifest_cid,
    validate_slug,
)

__all__ = [
    "CONTRACT",
    "RELATIONS",
    "ZERO_BYTES32",
    "plan_create",
    "register",
    "repo_id_for_slug",
    "handle_create",
    "handle_push",
]

CONTRACT: Final = "ModelRegistry"
# Position in this tuple is the uint8 enum value used by createRepo.
RELATIONS: Final[tuple[str, ...]] = ("BASE", "FINETUNE", "QUANTIZED", "ADAPTER", "MERGE")
ZERO_BYTES32: Final = bytes(32)
UINT256_MAX: Final = 2**256 - 1


# --- lazy peer access -----------------------------------------------------
def _chain_module() -> ModuleType:
    # importlib consults sys.modules first, so test doubles can stand in.
    return importlib.import_module("modelhub_cli.chain")


def _eip712_module() -> ModuleType:
    return importlib.import_module("modelhub_cli.eip712")


# --- helpers --------------------------------------------------------------
def repo_id_for_slug(slug: str) -> str:
    """Return ``0x`` + keccak256 of the UTF-8 slug (the on-chain repoId)."""
    return "0x" + keccak(slug.encode("utf-8")).hex()


def _hex(value: bytes) -> str:
    return "0x" + value.hex()


def _as_bytes32(value: object, what: str) -> bytes:
    if isinstance(value, (bytes, bytearray)):
        if len(value) != 32:
            raise ValueError(f"{what} must be 32 bytes, got {len(value)}")
        return bytes(value)
    if isinstance(value, str):
        return parse_bytes32(value)
    raise ValueError(f"{what} must be bytes32, got {type(value).__name__}")


def _emit(payload: dict[str, Any]) -> None:
    print(json.dumps(payload, indent=2))


def _warn(message: str) -> None:
    print(f"warning: {message}", file=sys.stderr)


# --- repo create ----------------------------------------------------------
def plan_create(args: argparse.Namespace) -> tuple[str, bytes, int]:
    """Validate ``repo create`` input and return ``(slug, baseRepoId, relation)``.

    ``BASE`` encodes the zero bytes32 and forbids a nonzero base. Every
    derivative relation requires a nonzero base.
    """
    slug = validate_slug(args.slug)
    relation = args.relation
    if relation not in RELATIONS:
        raise ValueError(f"relation must be one of {', '.join(RELATIONS)}, got {relation!r}")
    code = RELATIONS.index(relation)
    if relation == "BASE":
        if args.base_repo_id is None:
            return slug, ZERO_BYTES32, code
        base = parse_bytes32(args.base_repo_id)
        if base != ZERO_BYTES32:
            raise ValueError("BASE repos must not set a nonzero --base-repo-id")
        return slug, base, code
    if args.base_repo_id is None:
        raise ValueError(f"{relation} repos require --base-repo-id (nonzero bytes32)")
    base = parse_bytes32(args.base_repo_id)
    if base == ZERO_BYTES32:
        raise ValueError(f"{relation} repos require a nonzero --base-repo-id")
    return slug, base, code


def handle_create(args: argparse.Namespace) -> int:
    """Run ``repo create`` and print the submit result with ``repoId``."""
    slug, base, relation = plan_create(args)
    chain = _chain_module()
    if args.send and base != ZERO_BYTES32:
        exists = chain.call(args, CONTRACT, "repoExists", (base,))
        if not exists:
            raise ValueError(f"base repo {_hex(base)} does not exist on the target registry")
    result: dict[str, Any] = dict(
        chain.submit(args, CONTRACT, "createRepo", (slug, base, relation))
    )
    result["repoId"] = repo_id_for_slug(slug)
    _emit(result)
    return 0


# --- commit push ----------------------------------------------------------
def _check_push_chain_state(args: argparse.Namespace, repo_id: bytes, parent: bytes) -> None:
    """Refuse an unknown repo or a stale or wrong first parent before sending."""
    chain = _chain_module()
    if not chain.call(args, CONTRACT, "repoExists", (repo_id,)):
        raise ValueError(f"repo {_hex(repo_id)} does not exist on the target registry")
    head = _as_bytes32(chain.call(args, CONTRACT, "headOf", (repo_id,)), "headOf result")
    if head == ZERO_BYTES32:
        if parent != ZERO_BYTES32:
            raise ValueError(
                "repo has no commits yet: the first commit must use --parent-hash "
                f"{_hex(ZERO_BYTES32)}"
            )
    elif parent != head:
        raise ValueError(
            f"stale --parent-hash {_hex(parent)}: current head is {_hex(head)}"
        )


def handle_push(args: argparse.Namespace) -> int:
    """Run ``commit push`` on the direct EOA path or the EIP-712 signed path."""
    repo_id = parse_bytes32(args.repo_id)
    if repo_id == ZERO_BYTES32:
        raise ValueError("--repo-id must be nonzero")
    parent = parse_bytes32(args.parent_hash)
    manifest_cid = validate_manifest_cid(args.manifest_cid)
    changelog_uri = validate_changelog_uri(args.changelog_uri)

    if args.via_eip712:
        if args.signer is not None:
            args.signer = validate_address(args.signer)
        if args.deadline is not None and not (0 < args.deadline <= UINT256_MAX):
            raise ValueError("--deadline must be a positive UNIX timestamp below 2**256")
        if args.send and args.deadline is None:
            _warn("no --deadline given; the signed path applies its own default")
        eip712 = _eip712_module()
        result: dict[str, Any] = dict(
            eip712.push_by_sig(args, repo_id, parent, manifest_cid, changelog_uri)
        )
        _emit(result)
        return 0

    if args.signer is not None or args.deadline is not None:
        raise ValueError(
            "--signer and --deadline are signature-only flags; add --via-eip712 or remove them"
        )
    if args.send:
        _check_push_chain_state(args, repo_id, parent)
    chain = _chain_module()
    result = dict(
        chain.submit(args, CONTRACT, "pushCommit", (repo_id, parent, manifest_cid, changelog_uri))
    )
    _emit(result)
    return 0


# --- argparse wiring ------------------------------------------------------
def register(subparsers: argparse._SubParsersAction[argparse.ArgumentParser]) -> None:
    """Add the ``repo`` and ``commit`` command groups to ``subparsers``."""
    chain = _chain_module()

    repo = subparsers.add_parser(
        "repo", allow_abbrev=False, help="create registry repositories"
    )
    repo_sub = repo.add_subparsers(dest="repo_command", metavar="COMMAND", required=True)
    create = repo_sub.add_parser(
        "create", allow_abbrev=False, help="create a repo (ModelRegistry.createRepo)"
    )
    create.add_argument("--slug", required=True, metavar="SLUG")
    create.add_argument("--relation", required=True, choices=RELATIONS)
    create.add_argument(
        "--base-repo-id",
        default=None,
        metavar="HEX",
        help="bytes32 base repo; required for derivatives, forbidden for BASE",
    )
    chain.add_options(create, write=True)
    create.set_defaults(handler=handle_create)

    commit = subparsers.add_parser(
        "commit", allow_abbrev=False, help="publish commits to a repo"
    )
    commit_sub = commit.add_subparsers(dest="commit_command", metavar="COMMAND", required=True)
    push = commit_sub.add_parser(
        "push", allow_abbrev=False, help="push a commit (pushCommit or pushCommitBySig)"
    )
    push.add_argument("--repo-id", required=True, metavar="HEX")
    push.add_argument("--parent-hash", required=True, metavar="HEX")
    push.add_argument("--manifest-cid", required=True, metavar="CID")
    push.add_argument("--changelog-uri", default="", metavar="URI")
    push.add_argument(
        "--via-eip712",
        action="store_true",
        help="sign with EIP-712 and submit pushCommitBySig",
    )
    push.add_argument(
        "--signer", default=None, metavar="ADDRESS", help="signature-only: EIP-712 signer"
    )
    push.add_argument(
        "--deadline",
        type=int,
        default=None,
        metavar="UNIX_SECONDS",
        help="signature-only: signature deadline",
    )
    chain.add_options(push, write=True)
    push.set_defaults(handler=handle_push)
