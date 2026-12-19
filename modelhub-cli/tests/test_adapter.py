"""Offline adapter tests using the two deployed ABI signatures."""

import argparse
import json
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from eth_abi import decode, encode
from eth_utils import function_signature_to_4byte_selector, to_checksum_address

import modelhub_cli
from modelhub_cli import adapter

ADAPTER = "0xfd79f7f9e45f8cdafa5950c000f3a83a83fac026"
IDENTITY = "0x" + "ab" * 20
REPUTATION = "0x" + "cd" * 20
COMMON = {
    "--identity-registry": IDENTITY,
    "--agent-id": "7",
    "--commit-hash": "0x" + "11" * 32,
}
FIELDS = {
    "attest": {
        **COMMON,
        "--schema": "0x" + "22" * 32,
        "--claim-hash": "0x" + "33" * 32,
        "--claim-uri": "claim metadata",
    },
    "benchmark": {
        **COMMON,
        "--reputation-registry": REPUTATION,
        "--subject-agent-id": "8",
        "--value": "-125",
        "--value-decimals": "2",
        "--result-hash": "0x" + "44" * 32,
        "--benchmark-tag": "quality",
        "--result-uri": "result metadata",
    },
}
ABI = {
    "attest": ("address", "uint256", "bytes32", "bytes32", "bytes32", "string"),
    "submitBenchmark": (
        "(address,address,uint256,uint256,bytes32,int128,uint8,bytes32,string,string)",
    ),
}


def argv(group, changes=None):
    fields = FIELDS[group] | (changes or {})
    return [group, "submit", *(part for pair in fields.items() for part in pair)]


@pytest.fixture
def cli(monkeypatch):
    def add_options(leaf, *, write):
        assert write is True
        for flag in ("--rpc-url", "--registry", "--adapter", "--staking"):
            leaf.add_argument(flag)
        leaf.add_argument("--from", dest="sender")
        mode = leaf.add_mutually_exclusive_group()
        mode.add_argument("--send", action="store_true")
        mode.add_argument("--dry-run", action="store_false", dest="send")
        leaf.set_defaults(send=False)

    def transport(args, name, method, params):
        assert name == "AgentReputationAdapter"
        assert isinstance(params, tuple)
        types = ABI[method]
        selector = function_signature_to_4byte_selector(f"{method}({','.join(types)})")
        data = selector + encode(types, params)
        result = {"sent": args.send, "to": args.adapter, "method": method}
        if args.send:
            result["txHash"] = "0x" + "55" * 32
        else:
            result["data"] = "0x" + data.hex()
        return result

    submit = Mock(side_effect=transport)
    chain = SimpleNamespace(add_options=add_options, submit=submit)
    monkeypatch.setattr(modelhub_cli, "chain", chain, raising=False)
    parser = argparse.ArgumentParser(allow_abbrev=False)
    adapter.register(parser.add_subparsers(required=True))
    return parser, submit


@pytest.mark.parametrize("group", FIELDS)
@pytest.mark.parametrize("mode", [[], ["--dry-run"], ["--send"]])
def test_submission(cli, capsys, group, mode):
    parser, submit = cli
    args = parser.parse_args(argv(group) + mode + ["--adapter", ADAPTER, "--from", IDENTITY])
    assert args.handler(args) == 0
    captured = capsys.readouterr()
    assert not captured.err
    result = json.loads(captured.out)
    submit.assert_called_once()
    namespace, _, method, params = submit.call_args.args
    assert namespace is args and args.sender == IDENTITY
    if group == "attest":
        assert method == "attest"
        assert params[0] == to_checksum_address(IDENTITY)
        selector = "0x56b450d2"
        expected = (IDENTITY, 7, b"\x11" * 32, b"\x22" * 32, b"\x33" * 32, "claim metadata")
    else:
        assert method == "submitBenchmark"
        assert len(params) == 1 and isinstance(params[0], tuple)
        assert params[0][:2] == (to_checksum_address(IDENTITY), to_checksum_address(REPUTATION))
        selector = "0x2ca8017c"
        expected = ((
            IDENTITY, REPUTATION, 7, 8, b"\x11" * 32, -125, 2,
            b"\x44" * 32, "quality", "result metadata",
        ),)
    assert result["method"] == method and result["to"] == ADAPTER
    assert result["sent"] is (mode == ["--send"])
    if result["sent"]:
        assert result["txHash"] == "0x" + "55" * 32
    else:
        assert result["data"][:10] == selector
        assert decode(ABI[method], bytes.fromhex(result["data"][10:])) == expected


@pytest.mark.parametrize("group", FIELDS)
def test_required_and_unabbreviated(cli, group):
    parser, submit = cli
    with pytest.raises(SystemExit):
        parser.parse_args([group])
    for flag in FIELDS[group]:
        tokens = argv(group)
        index = tokens.index(flag)
        with pytest.raises(SystemExit):
            parser.parse_args(tokens[:index] + tokens[index + 2:])
        tokens[index] = flag[:-1]
        with pytest.raises(SystemExit):
            parser.parse_args(tokens)
    submit.assert_not_called()


MAX_ID = (1 << 256) - 1


@pytest.mark.parametrize("group,flag,bad", [
    ("attest", "--identity-registry", "0x" + "00" * 20),
    ("attest", "--agent-id", "-1"),
    ("attest", "--agent-id", str(MAX_ID + 1)),
    ("attest", "--commit-hash", "0x1234"),
    ("attest", "--schema", "01" * 32),
    ("attest", "--claim-hash", "0x" + "gg" * 32),
    ("attest", "--claim-uri", "é" * 128 + "!"),
    ("benchmark", "--identity-registry", "invalid"),
    ("benchmark", "--reputation-registry", "0xab"),
    ("benchmark", "--agent-id", str(MAX_ID + 1)),
    ("benchmark", "--subject-agent-id", "-1"),
    ("benchmark", "--subject-agent-id", str(MAX_ID + 1)),
    ("benchmark", "--subject-agent-id", "007"),
    ("benchmark", "--commit-hash", "bad"),
    ("benchmark", "--result-hash", "0x" + "11" * 33),
    ("benchmark", "--value", str(1 << 127)),
    ("benchmark", "--value", str(-(1 << 127) - 1)),
    ("benchmark", "--value", "1.5"),
    ("benchmark", "--value-decimals", "-1"),
    ("benchmark", "--value-decimals", "19"),
    ("benchmark", "--benchmark-tag", ""),
    ("benchmark", "--benchmark-tag", "🚀" * 16 + "a"),
    ("benchmark", "--result-uri", "🚀" * 65),
])
def test_invalid(cli, capsys, group, flag, bad):
    parser, submit = cli
    args = parser.parse_args(argv(group, {flag: bad}) + ["--send"])
    with pytest.raises(ValueError):
        args.handler(args)
    submit.assert_not_called()
    assert not capsys.readouterr().out


@pytest.mark.parametrize("low", [True, False])
def test_boundaries(cli, capsys, low):
    parser, _ = cli
    agent, subject = (0, MAX_ID) if low else (MAX_ID, 0)
    value = -(1 << 127) if low else (1 << 127) - 1
    decimals = 0 if low else 18
    tag = "a" if low else "🚀" * 16
    uri = "" if low else "é" * 128
    for group in FIELDS:
        changes = {"--agent-id": str(agent)}
        if group == "attest":
            changes["--claim-uri"] = uri
        else:
            changes.update({
                "--subject-agent-id": str(subject), "--value": str(value),
                "--value-decimals": str(decimals), "--benchmark-tag": tag,
                "--result-uri": uri,
            })
        args = parser.parse_args(argv(group, changes))
        assert args.handler(args) == 0
        result = json.loads(capsys.readouterr().out)
        fields = decode(ABI[result["method"]], bytes.fromhex(result["data"][10:]))
        if group == "attest":
            assert (fields[1], fields[-1]) == (agent, uri)
        else:
            assert fields[0][2:4] == (agent, subject)
            assert fields[0][5:7] == (value, decimals)
            assert fields[0][-2:] == (tag, uri)


@pytest.mark.parametrize("group,error", [
    ("attest", "unauthorized agent"),
    ("benchmark", "registry namespace mismatch"),
])
def test_simulation_failure(cli, capsys, group, error):
    parser, submit = cli
    submit.side_effect = ValueError(error)
    args = parser.parse_args(argv(group) + ["--send"])
    with pytest.raises(ValueError, match=error):
        args.handler(args)
    submit.assert_called_once()
    assert not capsys.readouterr().out
