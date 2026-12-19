"""Argument parsing and local validation for AgentReputationAdapter writes."""

from __future__ import annotations

import argparse
import json
import re
from collections.abc import Callable

from .validation import parse_bytes32, validate_address

_UINT256_MAX = (1 << 256) - 1


def _integer(raw: str, flag: str, minimum: int, maximum: int) -> int:
    if not re.fullmatch(r"[+-]?[0-9]+", raw):
        raise ValueError(f"{flag} requires a decimal integer")
    value = int(raw, 10)
    if not minimum <= value <= maximum:
        raise ValueError(f"{flag} must be between {minimum} and {maximum}")
    return value


def _text(raw: str, flag: str, minimum: int, maximum: int) -> str:
    if not minimum <= len(raw.encode("utf-8")) <= maximum:
        raise ValueError(f"{flag} must be {minimum}..{maximum} UTF-8 bytes")
    return raw


def _submit(args: argparse.Namespace, method: str, params: tuple[object, ...]) -> int:
    from . import chain

    result = chain.submit(args, "AgentReputationAdapter", method, params)
    print(json.dumps(result))
    return 0


def _attest(args: argparse.Namespace) -> int:
    params = (
        validate_address(args.identity_registry),
        _integer(args.agent_id, "--agent-id", 0, _UINT256_MAX),
        parse_bytes32(args.commit_hash),
        parse_bytes32(args.schema),
        parse_bytes32(args.claim_hash),
        _text(args.claim_uri, "--claim-uri", 0, 256),
    )
    return _submit(args, "attest", params)


def _benchmark(args: argparse.Namespace) -> int:
    agent = _integer(args.agent_id, "--agent-id", 0, _UINT256_MAX)
    subject = _integer(args.subject_agent_id, "--subject-agent-id", 0, _UINT256_MAX)
    if agent == subject:
        raise ValueError("--subject-agent-id must differ from --agent-id")

    benchmark = (
        validate_address(args.identity_registry),
        validate_address(args.reputation_registry),
        agent,
        subject,
        parse_bytes32(args.commit_hash),
        _integer(args.value, "--value", -(1 << 127), (1 << 127) - 1),
        _integer(args.value_decimals, "--value-decimals", 0, 18),
        parse_bytes32(args.result_hash),
        _text(args.benchmark_tag, "--benchmark-tag", 1, 64),
        _text(args.result_uri, "--result-uri", 0, 256),
    )
    return _submit(args, "submitBenchmark", (benchmark,))


def register(subparsers: argparse._SubParsersAction[argparse.ArgumentParser]) -> None:
    """Install the attest and benchmark groups in the shared CLI."""
    from . import chain

    def leaf_for(
        name: str, description: str, handler: Callable[[argparse.Namespace], int]
    ) -> argparse.ArgumentParser:
        group = subparsers.add_parser(name, allow_abbrev=False, help=description)
        commands = group.add_subparsers(required=True)
        leaf = commands.add_parser("submit", allow_abbrev=False, description=description)
        leaf.set_defaults(handler=handler)
        chain.add_options(leaf, write=True)
        leaf.add_argument("--identity-registry", required=True)
        leaf.add_argument("--agent-id", required=True, help="Submitting agent ID (uint256)")
        leaf.add_argument("--commit-hash", required=True, help="0x-prefixed bytes32")
        return leaf

    attest = leaf_for("attest", "Attest to a model commit", _attest)
    attest.add_argument("--schema", required=True, help="0x-prefixed bytes32")
    attest.add_argument("--claim-hash", required=True, help="0x-prefixed bytes32")
    attest.add_argument("--claim-uri", required=True, help="0..256 UTF-8 bytes")

    benchmark = leaf_for("benchmark", "Submit a benchmark for another agent", _benchmark)
    benchmark.add_argument("--reputation-registry", required=True)
    benchmark.add_argument("--subject-agent-id", required=True, help="Rated agent ID (uint256)")
    benchmark.add_argument("--value", required=True, help="Scaled signed integer (int128)")
    benchmark.add_argument("--value-decimals", required=True, help="Decimal places (0..18)")
    benchmark.add_argument("--result-hash", required=True, help="0x-prefixed bytes32")
    benchmark.add_argument("--benchmark-tag", required=True, help="1..64 UTF-8 bytes")
    benchmark.add_argument("--result-uri", required=True, help="0..256 UTF-8 bytes")
