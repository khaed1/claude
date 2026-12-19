"""Offline regression tests against the published 26d45bc deployment bytes."""

from hashlib import sha256
from importlib.resources import files
import json
from pathlib import Path
from typing import Any
from unittest.mock import patch

import pytest

from modelhub_cli import abi

PINS = {
    "ModelRegistry": (
        24033, "abd4a4bc3fec791c6230877c01e99605e0ae51de211f05724279f2ec05e97481"
    ),
    "AgentReputationAdapter": (
        14614, "a330c2e492b3289a882d3574c3e6111aad142b3e1bf75fefeccbe9fc8a81b162"
    ),
    "SecurityStaking": (
        43555, "d2f0c7273f4802dfd99d1c5e55d3007b2a1be886f2c1035aa06a1e705e669be8"
    ),
}


@pytest.mark.parametrize("name", PINS)
def test_published_bytes_and_loader(name: str) -> None:
    raw = files("modelhub_cli").joinpath("abis", f"{name}.json").read_bytes()
    assert (len(raw), sha256(raw).hexdigest()) == PINS[name]
    entries = abi.load_abi(name)
    assert entries == json.loads(raw)
    entries[0].clear()
    assert abi.load_abi(name) == json.loads(raw)


def test_checksum_manifest() -> None:
    sums = files("modelhub_cli").joinpath("abis", "SHA256SUMS").read_text("ascii")
    assert sorted(sums.splitlines()) == sorted(
        f"{digest}  {name}.json" for name, (_, digest) in PINS.items()
    )


def functions(name: str) -> dict[str, dict[str, Any]]:
    return {item["name"]: item for item in abi.load_abi(name) if item["type"] == "function"}


def test_registry_functions() -> None:
    registry = functions("ModelRegistry")
    assert {
        "createRepo", "repoIdOf", "getRepo", "getCommit", "headOf", "pushCommit",
        "pushCommitBySig", "hashPushCommit", "nonces", "roleEpoch",
        "DOMAIN_SEPARATOR", "eip712Domain",
    } <= registry.keys()
    assert [arg["type"] for arg in registry["pushCommitBySig"]["inputs"]] == [
        "bytes32", "bytes32", "string", "string", "address", "uint256", "bytes"
    ]


def test_adapter_benchmark_tuple() -> None:
    adapter = functions("AgentReputationAdapter")
    assert {"attest", "getAttestation", "getBenchmark", "submitBenchmark"} <= adapter.keys()
    benchmark = adapter["submitBenchmark"]
    (arg,) = benchmark["inputs"]
    assert arg["type"] == "tuple"
    assert [(c["name"], c["type"]) for c in arg["components"]] == [
        ("identityRegistry", "address"),
        ("reputationRegistry", "address"),
        ("agentId", "uint256"),
        ("subjectAgentId", "uint256"),
        ("commitHash", "bytes32"),
        ("value", "int128"),
        ("valueDecimals", "uint8"),
        ("resultHash", "bytes32"),
        ("benchmarkTag", "string"),
        ("resultURI", "string"),
    ]
    assert [out["type"] for out in benchmark["outputs"]] == ["uint256", "uint64"]


def test_staking_functions_and_token_enumeration() -> None:
    staking = functions("SecurityStaking")
    assert {
        "owner", "treasury", "disputeResolver", "stakeWithTerms",
        "commitChallengeInRound", "currentTermsHash", "stablecoinDecimals",
    } <= staking.keys()
    for name, inputs, output in [
        ("supportedStablecoinCount", [], "uint256"),
        ("supportedStablecoinAt", ["uint256"], "address"),
    ]:
        read = staking[name]
        assert read["stateMutability"] == "view"
        assert [arg["type"] for arg in read["inputs"]] == inputs
        assert [arg["type"] for arg in read["outputs"]] == [output]


@pytest.mark.parametrize("name", [
    "", "Unknown", "modelregistry", "ModelRegistry.json", "ModelRegistry ",
    "../ModelRegistry", "abis/ModelRegistry", "/SecurityStaking", r"..\ModelRegistry",
])
def test_reject_name_before_resource_lookup(name: str) -> None:
    with patch.object(abi.resources, "files") as lookup:
        with pytest.raises(ValueError, match="Unknown ABI"):
            abi.load_abi(name)
        lookup.assert_not_called()


@pytest.fixture
def fake_registry(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    root = tmp_path / "abis"
    root.mkdir()
    monkeypatch.setattr(abi.resources, "files", lambda package: tmp_path)
    return root / "ModelRegistry.json"


def test_missing_resource(fake_registry: Path) -> None:
    with pytest.raises(ValueError, match="Missing.*ModelRegistry.json"):
        abi.load_abi("ModelRegistry")


def test_corrupt_resource_rejected_before_parse(fake_registry: Path) -> None:
    raw = b"invalid"
    fake_registry.write_bytes(raw)
    fake_registry.with_name("SHA256SUMS").write_text(
        f"{sha256(raw).hexdigest()}  ModelRegistry.json\n"
    )
    with patch.object(abi.json, "loads") as parse:
        with pytest.raises(ValueError, match="SHA-256 mismatch"):
            abi.load_abi("ModelRegistry")
        parse.assert_not_called()


@pytest.mark.parametrize("raw", [b"{", b"{}", b"[]", b"[null]", b"[{}]", b'[{"type":1}]'])
def test_invalid_json_or_shape(
    fake_registry: Path, monkeypatch: pytest.MonkeyPatch, raw: bytes
) -> None:
    fake_registry.write_bytes(raw)
    # Reach the parser independently of the integrity check.
    monkeypatch.setitem(abi._SHA256, "ModelRegistry", sha256(raw).hexdigest())
    with pytest.raises(ValueError, match="Invalid JSON|array of typed ABI objects"):
        abi.load_abi("ModelRegistry")
