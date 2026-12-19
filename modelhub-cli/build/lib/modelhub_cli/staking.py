"""Frozen-by-default commands for the Sepolia SecurityStaking v1 contract."""

from __future__ import annotations

import argparse
import json
import sys
from typing import Any

WARNING = (
    "WARNING: SecurityStaking v1 held pending v2 fixes "
    "(REL-01, same-commit voting, SS-02, SS-06)"
)
UINT256_MAX = (1 << 256) - 1
UINT32_MAX = (1 << 32) - 1


def _warn() -> None:
    print(WARNING, file=sys.stderr)


def _jsonable(value: Any) -> Any:
    if isinstance(value, bytes):
        return "0x" + value.hex()
    if isinstance(value, (tuple, list)):
        return [_jsonable(v) for v in value]
    if isinstance(value, dict):
        return {str(k): _jsonable(v) for k, v in value.items()}
    return value


def _emit(value: Any) -> int:
    print(json.dumps(_jsonable(value), sort_keys=True))
    return 0


def _chain() -> Any:
    # Keep importing this peer module lazy so isolated component tests can
    # supply a chain double and package imports remain dependency-light.
    from . import chain
    return chain


def _status(args: argparse.Namespace) -> int:
    _warn()
    chain = _chain()
    result: dict[str, Any] = {"contract": "SecurityStaking", "warning": WARNING,
                              "reads": {}, "errors": []}
    for key, method in (("owner", "owner"), ("treasury", "treasury"),
                        ("resolver", "disputeResolver"),
                        ("supportedStablecoinCount", "supportedStablecoinCount")):
        try:
            result["reads"][key] = _jsonable(chain.call(args, "SecurityStaking", method, ()))
        except Exception as exc:
            result["errors"].append({"field": key, "error": str(exc)})
    tokens: list[Any] = []
    count = result["reads"].get("supportedStablecoinCount")
    if isinstance(count, int) and not isinstance(count, bool) and 0 <= count <= UINT256_MAX:
        for i in range(count):
            try:
                tokens.append({"index": i, "address": _jsonable(
                    chain.call(args, "SecurityStaking", "supportedStablecoinAt", (i,))
                )})
            except Exception as exc:
                result["errors"].append({"field": "supportedStablecoinAt", "index": i,
                                         "error": str(exc)})
    elif count is not None:
        result["errors"].append({"field": "supportedStablecoinCount", "error": "invalid count"})
    result["supportedTokens"] = tokens
    _emit(result)
    return 1 if result["errors"] else 0


def _integer(value: str, label: str, maximum: int) -> int:
    try:
        number = int(value, 0)
    except ValueError as exc:
        raise ValueError(f"{label} must be an integer") from exc
    if number <= 0 or number > maximum:
        raise ValueError(f"{label} must be positive and at most {maximum}")
    return number


def _write(args: argparse.Namespace, method: str, params: tuple[Any, ...],
           check: tuple[str, tuple[Any, ...], Any] | None = None) -> int:
    if not args.force_v1_staking:
        raise ValueError("staking writes are frozen; pass --force-v1-staking explicitly")
    if args.send and not args.force_v1_staking:
        raise ValueError("--send requires --force-v1-staking")
    chain = _chain()
    if check is not None:
        preflight_method, preflight_params, expected = check
        actual = chain.call(args, "SecurityStaking", preflight_method, preflight_params)
        if isinstance(actual, (tuple, list)) and len(actual) == 1:
            actual = actual[0]
        if isinstance(expected, tuple) and expected[0] == "next-round":
            try:
                actual = int(actual[8]) + 1
            except (TypeError, IndexError, KeyError) as exc:
                raise ValueError("could not read current position round") from exc
            expected = expected[1]
        if isinstance(actual, str) and isinstance(expected, bytes):
            try:
                actual = bytes.fromhex(actual.removeprefix("0x"))
            except ValueError:
                pass
        if actual != expected:
            raise ValueError(f"stale staking preflight: {preflight_method} returned {actual!r}")
    return _emit(chain.submit(args, "SecurityStaking", method, params))


def _stake(args: argparse.Namespace) -> int:
    _warn()
    from .validation import parse_bytes32, validate_address
    commit_hash = parse_bytes32(args.commit_hash)
    token = validate_address(args.token)
    amount = _integer(args.amount, "amount", UINT256_MAX)
    terms_hash = parse_bytes32(args.expected_terms_hash)
    return _write(args, "stakeWithTerms", (commit_hash, token, amount, terms_hash),
                  ("currentTermsHash", (), terms_hash))


def _challenge(args: argparse.Namespace) -> int:
    _warn()
    from .validation import parse_bytes32
    position = _integer(args.position_id, "position-id", UINT256_MAX)
    commitment = parse_bytes32(args.commitment)
    if not any(commitment):
        raise ValueError("commitment must be nonzero")
    round_number = _integer(args.round, "round", UINT32_MAX)
    return _write(args, "commitChallengeInRound", (position, commitment, round_number),
                  ("getPosition", (position,), ("next-round", round_number)))


def register(subparsers: argparse._SubParsersAction[argparse.ArgumentParser]) -> None:
    """Register ``staking status`` and the two explicitly gated v1 writes."""
    parser = subparsers.add_parser(
        "staking", allow_abbrev=False,
        help="SecurityStaking v1: read-only status; writes are frozen behind --force-v1-staking")
    children = parser.add_subparsers(dest="staking_command", required=True, parser_class=argparse.ArgumentParser)
    status = children.add_parser("status", allow_abbrev=False, help="read v1 staking configuration")
    _chain().add_options(status, write=False)
    status.set_defaults(handler=_status)
    stake = children.add_parser(
        "stake-with-terms", allow_abbrev=False,
        help="FROZEN: stakeWithTerms, only with --force-v1-staking (preview unless --send)")
    _chain().add_options(stake, write=True)
    stake.add_argument("--force-v1-staking", action="store_true", dest="force_v1_staking", default=False)
    stake.add_argument("--commit-hash", required=True)
    stake.add_argument("--token", required=True)
    stake.add_argument("--amount", required=True)
    stake.add_argument("--expected-terms-hash", required=True)
    stake.set_defaults(handler=_stake)
    challenge = children.add_parser(
        "commit-challenge-in-round", allow_abbrev=False,
        help="FROZEN: commitChallengeInRound, only with --force-v1-staking (preview unless --send)")
    _chain().add_options(challenge, write=True)
    challenge.add_argument("--force-v1-staking", action="store_true", dest="force_v1_staking", default=False)
    challenge.add_argument("--position-id", required=True)
    challenge.add_argument("--commitment", required=True)
    challenge.add_argument("--round", required=True)
    challenge.set_defaults(handler=_challenge)
