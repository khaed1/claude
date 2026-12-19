"""Offline wallet boundary tests: real web3 v7 codec, isolated ABI/RPC doubles."""
from __future__ import annotations

import argparse
import copy
import json
import os
from pathlib import Path
import subprocess
import sys
from types import ModuleType, SimpleNamespace
from typing import Any
from urllib.parse import urlunsplit
from uuid import uuid4

from eth_abi import encode
import pytest
from web3 import Web3
from web3.providers import BaseProvider

from eth_utils.crypto import keccak

from modelhub_cli import chain
from modelhub_cli.validation import validate_address, raw_cid


def fn(name: str, inputs: list[str], outputs: list[str] | None = None,
       mutability: str = "nonpayable") -> dict[str, Any]:
    return {"type": "function", "name": name, "stateMutability": mutability,
            "inputs": [{"name": f"p{i}", "type": t} for i, t in enumerate(inputs)],
            "outputs": [{"name": f"r{i}", "type": t} for i, t in enumerate(outputs or [])]}


ABI = [fn("createRepo", ["string", "bytes32", "uint8"]),
       fn("pushCommit", ["bytes32", "bytes32", "string", "string"]),
       fn("pushCommitBySig", ["bytes32", "bytes32", "string", "string", "address", "uint256", "bytes"]),
       *[fn(n, ["uint256"]) for n in ("attest", "submitBenchmark", "stakeWithTerms", "commitChallengeInRound")],
       fn("owner", [], ["address"], "view"),
       fn("pair", [], ["uint256", "bool"], "pure"),
       fn("array", [], ["uint256[]"], "view"),
       fn("forbidden", ["uint256"]),
       {"type": "error", "name": "RepoAlreadyExists", "inputs": [{"name": "repoId", "type": "bytes32"}]}]


class Transport(BaseProvider):
    def __init__(self) -> None:
        super().__init__()
        self.requests: list[tuple[str, Any]] = []
        self.chain_id = chain.CHAIN_ID
        self.missing: set[str] = set()
        self.failure: str | None = None
        self.output = encode(["address"], [chain.DEFAULT_ADDRESSES["ModelRegistry"]])
        self.signature = "0x" + bytes(range(65)).hex()
        self.tx_hash = "0x" + bytes(range(32)).hex()
        self.revert: str | None = None

    def make_request(self, method: str, params: Any) -> Any:
        self.requests.append((method, copy.deepcopy(params)))
        if method == self.failure:
            return {"jsonrpc": "2.0", "id": 1, "error": {
                "code": -32000, "message": "secret-provider-token: revert private calldata"}}
        if method == "eth_chainId":
            result = hex(self.chain_id)
        elif method == "eth_getCode":
            result = "0x" if params[0] in self.missing else "0x6000"
        elif method == "eth_call" and self.revert is not None:
            return {"jsonrpc": "2.0", "id": 1, "error": {
                "code": 3, "message": "execution reverted: secret-provider-token", "data": self.revert}}
        elif method == "eth_call":
            result = "0x" + self.output.hex()
        elif method == "eth_sendTransaction":
            result = self.tx_hash
        elif method == "eth_signTypedData_v4":
            result = self.signature
        else:
            raise AssertionError("Unexpected RPC: " + method)
        return {"jsonrpc": "2.0", "id": 1, "result": result}


@pytest.fixture(autouse=True)
def environment(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in ("RPC_URL", "REGISTRY", "ADAPTER", "STAKING", "FROM"):
        monkeypatch.delenv("MODELHUB_" + name, raising=False)


@pytest.fixture
def abi(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    names: list[str] = []
    module = ModuleType("modelhub_cli.abi")
    def load_abi(name: str) -> list[dict[str, Any]]:
        names.append(name)
        return copy.deepcopy(ABI)
    module.load_abi = load_abi  # type: ignore[attr-defined]
    monkeypatch.setitem(sys.modules, "modelhub_cli.abi", module)
    return names


@pytest.fixture
def transport(monkeypatch: pytest.MonkeyPatch, abi: list[str]) -> Transport:
    transport = Transport()
    w3 = Web3(transport)
    monkeypatch.setattr(chain, "_web3", lambda args=None: w3)
    return transport


def args(**kwargs: Any) -> SimpleNamespace:
    return SimpleNamespace(**kwargs)


def repo_params() -> tuple[Any, ...]:
    # The zero hash here is the contract's BASE sentinel, never a wallet address.
    return ("test-model", bytes(32), 0)


def sender() -> str:
    return validate_address(chain.DEFAULT_ADDRESSES["ModelRegistry"])


def wallet_requests(t: Transport) -> list[tuple[str, Any]]:
    return [(m, p) for m, p in t.requests if m in ("eth_sendTransaction", "eth_signTypedData_v4")]


@pytest.mark.parametrize("write", [False, True])
def test_options(write: bool) -> None:
    parser = argparse.ArgumentParser()
    chain.add_options(parser, write=write)
    parsed = parser.parse_args([])
    assert all(getattr(parsed, n) is None for n in ("rpc_url", "registry", "adapter", "staking"))
    if write:
        assert parsed.sender is None and parsed.send is False and parsed.dry_run is False
        assert parser.parse_args(["--from", sender(), "--send"]).sender == sender()
        with pytest.raises(SystemExit):
            parser.parse_args(["--send", "--dry-run"])
    else:
        with pytest.raises(SystemExit):
            parser.parse_args(["--send"])


@pytest.mark.parametrize("name,option", list(chain._OPTIONS.items()))
def test_address_precedence(monkeypatch: pytest.MonkeyPatch, name: str, option: str) -> None:
    assert chain.address(args(), name) == validate_address(chain.DEFAULT_ADDRESSES[name])
    values = list(chain.DEFAULT_ADDRESSES.values())
    monkeypatch.setenv("MODELHUB_" + option.upper(), values[1])
    assert chain.address(args(), name) == validate_address(values[1])
    assert chain.address(args(**{option: values[2]}), name) == validate_address(values[2])
    with pytest.raises(ValueError):
        chain.address(args(**{option: ""}), name)


@pytest.mark.parametrize("name,value", [("Unknown", None), ("ModelRegistry", "bad"),
                                      ("ModelRegistry", "0x" + "0" * 40)])
def test_bad_addresses(name: str, value: Any) -> None:
    with pytest.raises(ValueError):
        chain.address(args(registry=value), name)


@pytest.mark.parametrize("dry_run", [False, True])
def test_preview_is_offline(transport: Transport, dry_run: bool) -> None:
    result = chain.submit(args(dry_run=dry_run), "ModelRegistry", "createRepo", repo_params())
    assert result == {"sent": False, "to": sender(), "method": "createRepo",
                      "data": Web3().eth.contract(abi=ABI).encode_abi("createRepo", args=repo_params())}
    json.dumps(result)
    assert transport.requests == []


def test_conflicting_flags_refused(transport: Transport) -> None:
    for options in (args(send=True, dry_run=True), args(send="yes"), args(dry_run=1)):
        with pytest.raises(ValueError):
            chain.submit(options, "ModelRegistry", "createRepo", repo_params())
    assert transport.requests == []


@pytest.mark.parametrize("method", ["stakeWithTerms", "commitChallengeInRound"])
@pytest.mark.parametrize("force", [None, False, 1, "true"])
def test_staking_requires_literal_force(transport: Transport, method: str, force: Any) -> None:
    with pytest.raises(ValueError, match="frozen"):
        chain.submit(args(force_v1_staking=force), "SecurityStaking", method, (1,))
    assert transport.requests == []


@pytest.mark.parametrize("name,method", [(n, m) for n, methods in chain._WRITES.items() for m in methods])
def test_allowed_writes(transport: Transport, name: str, method: str) -> None:
    params = repo_params() if method == "createRepo" else (1,)
    if method.startswith("pushCommit"):
        params = (bytes(32), bytes(32), raw_cid(b"manifest"), "")
        if method.endswith("BySig"):
            params += (sender(), 123, b"signature")
    result = chain.submit(args(force_v1_staking=True), name, method, params)
    assert result["sent"] is False and result["data"].startswith("0x")
    assert transport.requests == []


@pytest.mark.parametrize("name,method", [("ModelRegistry", "forbidden"),
    ("AgentReputationAdapter", "pushCommit"), ("SecurityStaking", "stake"),
    ("SecurityStaking", "commitChallenge"), ("ModelRegistry", "createRepo(string,bytes32,uint8)")])
def test_disallowed_writes(transport: Transport, name: str, method: str) -> None:
    with pytest.raises(ValueError, match="not allowed"):
        chain.submit(args(send=True, force_v1_staking=True), name, method, (1,))
    assert transport.requests == []


def test_successful_send_payload_and_order(transport: Transport) -> None:
    result = chain.submit(args(send=True, sender=sender()), "ModelRegistry", "createRepo", repo_params())
    assert result == {"sent": True, "to": sender(), "method": "createRepo", "txHash": transport.tx_hash}
    sends = wallet_requests(transport)
    assert len(sends) == 1
    payload = sends[0][1][0]
    assert set(payload) == {"from", "to", "data", "chainId"}
    assert payload["from"] == sender() and payload["to"] == sender()
    assert payload["chainId"] == hex(chain.CHAIN_ID)
    preflight = next(p for m, p in transport.requests if m == "eth_call")
    assert preflight[0] == {k: payload[k] for k in ("from", "to", "data")}
    assert [p[0] for m, p in transport.requests if m == "eth_getCode"] == [
        chain.address(args(), n) for n in chain.DEFAULT_ADDRESSES]
    assert transport.requests[-1][0] == "eth_sendTransaction"


@pytest.mark.parametrize("missing", list(chain.DEFAULT_ADDRESSES))
def test_each_missing_code_blocks_send(transport: Transport, missing: str) -> None:
    transport.missing.add(chain.address(args(), missing))
    with pytest.raises(ValueError, match="No deployed code"):
        chain.submit(args(send=True, sender=sender()), "ModelRegistry", "createRepo", repo_params())
    assert not wallet_requests(transport)


@pytest.mark.parametrize("sender_value", [None, "", "invalid", "0x" + "0" * 40])
def test_sender_required(transport: Transport, sender_value: Any) -> None:
    with pytest.raises(ValueError):
        chain.submit(args(send=True, sender=sender_value), "ModelRegistry", "createRepo", repo_params())
    assert not wallet_requests(transport)


def test_sender_env_override(transport: Transport, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MODELHUB_FROM", chain.DEFAULT_ADDRESSES["AgentReputationAdapter"])
    chain.submit(args(send=True), "ModelRegistry", "createRepo", repo_params())
    assert wallet_requests(transport)[0][1][0]["from"] == validate_address(os.environ["MODELHUB_FROM"])


@pytest.mark.parametrize("failure", ["eth_chainId", "eth_getCode", "eth_call", "eth_sendTransaction"])
def test_rpc_failures_sanitized_no_retries(transport: Transport, failure: str) -> None:
    transport.failure = failure
    with pytest.raises(ValueError) as error:
        chain.submit(args(send=True, sender=sender()), "ModelRegistry", "createRepo", repo_params())
    assert "secret-provider-token" not in str(error.value)
    assert "private calldata" not in str(error.value)
    assert error.value.__suppress_context__
    assert len([m for m, _ in transport.requests if m == failure]) == 1
    assert len(wallet_requests(transport)) == (1 if failure == "eth_sendTransaction" else 0)


def test_read_target_only_and_decoding(transport: Transport) -> None:
    transport.missing.add(chain.address(args(), "SecurityStaking"))
    assert chain.call(args(), "ModelRegistry", "owner", ()) == sender()
    assert [p[0] for m, p in transport.requests if m == "eth_getCode"] == [sender()]
    transport.output = encode(["uint256", "bool"], [9, True])
    assert chain.call(args(), "ModelRegistry", "pair", ()) == (9, True)
    transport.output = encode(["uint256[]"], [[1, 2]])
    assert chain.call(args(), "ModelRegistry", "array", ()) == [1, 2]
    assert not wallet_requests(transport)


def test_read_nonview_and_missing_target(transport: Transport) -> None:
    with pytest.raises(ValueError, match="view or pure"):
        chain.call(args(), "ModelRegistry", "createRepo", repo_params())
    assert transport.requests == []
    transport.missing.add(sender())
    with pytest.raises(ValueError, match="No deployed code"):
        chain.call(args(), "ModelRegistry", "owner", ())
    assert not wallet_requests(transport)


def typed() -> dict[str, Any]:
    return {"types": {key: [{"name": n, "type": t} for n, t in fields]
                      for key, fields in (("EIP712Domain", chain._DOMAIN_FIELDS), ("PushCommit", chain._PUSH_FIELDS))},
            "primaryType": "PushCommit", "domain": {"name": "ModelRegistry", "version": "1",
                "chainId": chain.CHAIN_ID, "verifyingContract": sender()},
            "message": {"repoId": "0x" + bytes(32).hex(), "parentHash": "0x" + bytes(32).hex(),
                "manifestCID": raw_cid(b"manifest"), "changelogURI": "", "signer": sender(),
                "nonce": 0, "deadline": 123, "roleEpoch": 1}}


def test_signing_payload(transport: Transport) -> None:
    document = typed()
    assert chain.sign_typed(args(send=True), sender(), document) == bytes(range(65))
    assert document == typed()
    assert len(wallet_requests(transport)) == 1
    method, params = wallet_requests(transport)[0]
    assert method == "eth_signTypedData_v4" and params[0] == sender()
    assert json.loads(params[1]) == document
    assert len([m for m, _ in transport.requests if m == "eth_getCode"]) == 3


@pytest.mark.parametrize("options", [args(), args(dry_run=True), args(send=True, dry_run=True)])
def test_sign_preview_refused(transport: Transport, options: Any) -> None:
    with pytest.raises(ValueError):
        chain.sign_typed(options, sender(), typed())
    assert transport.requests == []


@pytest.mark.parametrize("field,value", [("name", "Other"), ("version", "2"),
    ("chainId", 1), ("verifyingContract", chain.DEFAULT_ADDRESSES["SecurityStaking"])])
def test_sign_wrong_domain(transport: Transport, field: str, value: Any) -> None:
    document = typed()
    document["domain"][field] = value
    with pytest.raises(ValueError):
        chain.sign_typed(args(send=True), sender(), document)
    assert transport.requests == []


@pytest.mark.parametrize("mutation", ["primary", "schema", "extra", "signer", "uint", "cid", "hash"])
def test_sign_invalid_document(transport: Transport, mutation: str) -> None:
    document = typed()
    if mutation == "primary": document["primaryType"] = "Other"
    elif mutation == "schema": document["types"]["PushCommit"][-1]["type"] = "uint256"
    elif mutation == "extra": document["message"]["other"] = 1
    elif mutation == "signer": document["message"]["signer"] = chain.DEFAULT_ADDRESSES["SecurityStaking"]
    elif mutation == "uint": document["message"]["roleEpoch"] = 2**64
    elif mutation == "cid": document["message"]["manifestCID"] = "ipns://mutable"
    elif mutation == "hash": document["message"]["repoId"] = "0x" + "12" * 33
    with pytest.raises(ValueError):
        chain.sign_typed(args(send=True), sender(), document)
    assert transport.requests == []


@pytest.mark.parametrize("name", list(chain.DEFAULT_ADDRESSES))
def test_sign_each_missing_code(transport: Transport, name: str) -> None:
    transport.missing.add(chain.address(args(), name))
    with pytest.raises(ValueError, match="No deployed code"):
        chain.sign_typed(args(send=True), sender(), typed())
    assert not wallet_requests(transport)


@pytest.mark.parametrize("operation", ["read", "send", "sign"])
def test_chain_mismatch(transport: Transport, operation: str) -> None:
    transport.chain_id = 1
    with pytest.raises(ValueError, match="Sepolia"):
        if operation == "read": chain.call(args(), "ModelRegistry", "owner", ())
        elif operation == "send": chain.submit(args(send=True, sender=sender()), "ModelRegistry", "createRepo", repo_params())
        else: chain.sign_typed(args(send=True), sender(), typed())
    assert not wallet_requests(transport)


def test_provider_configuration(monkeypatch: pytest.MonkeyPatch) -> None:
    captured: list[Any] = []
    def provider(url: str, **kwargs: Any) -> Transport:
        captured.append((url, kwargs))
        return Transport()
    monkeypatch.setattr(Web3, "HTTPProvider", provider)
    hostname = uuid4().hex + ".invalid"
    url = urlunsplit(("https", hostname, "", "", ""))
    monkeypatch.setenv("MODELHUB_RPC_URL", url)
    chain._web3(args())
    assert captured[-1] == (url, {"request_kwargs": {"timeout": 30}, "exception_retry_configuration": None})
    override = urlunsplit(("https", "override." + hostname, "", "", ""))
    chain._web3(args(rpc_url=override))
    assert captured[-1][0] == override
    monkeypatch.delenv("MODELHUB_RPC_URL")
    with pytest.raises(ValueError, match="RPC URL"):
        chain._web3(args())


def test_lazy_imports() -> None:
    root = str(Path(__file__).resolve().parents[1] / "src")
    result = subprocess.run([sys.executable, "-I", "-S", "-B", "-c",
        f"import sys; sys.path.insert(0, {root!r}); import modelhub_cli.chain; "
        "assert 'web3' not in sys.modules; assert 'modelhub_cli.abi' not in sys.modules; "
        "assert 'modelhub_cli.validation' not in sys.modules"],
        capture_output=True, text=True, timeout=15)
    assert result.returncode == 0, result.stderr


@pytest.mark.parametrize("operation,failure", [
    ("read", "eth_chainId"), ("read", "eth_getCode"), ("read", "eth_call"),
    ("sign", "eth_chainId"), ("sign", "eth_getCode"), ("sign", "eth_signTypedData_v4")])
def test_read_sign_rpc_failure(transport: Transport, operation: str, failure: str) -> None:
    transport.failure = failure
    with pytest.raises(ValueError) as error:
        if operation == "read": chain.call(args(), "ModelRegistry", "owner", ())
        else: chain.sign_typed(args(send=True), sender(), typed())
    assert "secret-provider-token" not in str(error.value)
    assert len([m for m, _ in transport.requests if m == failure]) == 1
    assert len(wallet_requests(transport)) == (1 if failure == "eth_signTypedData_v4" else 0)


@pytest.mark.parametrize("operation", ["send", "sign"])
def test_transport_exception(transport: Transport, monkeypatch: pytest.MonkeyPatch, operation: str) -> None:
    def fail(*unused: Any) -> Any:
        raise OSError("private-provider-credentials")
    monkeypatch.setattr(transport, "make_request", fail)
    with pytest.raises(ValueError) as error:
        if operation == "send": chain.submit(args(send=True, sender=sender()), "ModelRegistry", "createRepo", repo_params())
        else: chain.sign_typed(args(send=True), sender(), typed())
    assert "private-provider-credentials" not in str(error.value)
    assert not wallet_requests(transport)


@pytest.mark.parametrize("operation", ["send", "sign"])
def test_wallet_malformed_result(transport: Transport, operation: str) -> None:
    transport.signature = "0x12"
    transport.tx_hash = "not-hex"
    with pytest.raises(ValueError):
        if operation == "send": chain.submit(args(send=True, sender=sender()), "ModelRegistry", "createRepo", repo_params())
        else: chain.sign_typed(args(send=True), sender(), typed())
    assert len(wallet_requests(transport)) == 1


def test_all_effective_overrides_are_checked(transport: Transport, monkeypatch: pytest.MonkeyPatch) -> None:
    values = list(chain.DEFAULT_ADDRESSES.values())
    for name, option in chain._OPTIONS.items():
        monkeypatch.setenv("MODELHUB_" + option.upper(), values[(list(chain._OPTIONS).index(name) + 1) % 3])
    settings = args(send=True, sender=sender(), registry=values[2])
    chain.submit(settings, "ModelRegistry", "createRepo", repo_params())
    assert [p[0] for m, p in transport.requests if m == "eth_getCode"] == [
        chain.address(settings, n) for n in chain.DEFAULT_ADDRESSES]
    assert wallet_requests(transport)[0][1][0]["to"] == chain.address(settings, "ModelRegistry")


def test_sign_effective_registry(transport: Transport) -> None:
    settings = args(send=True, registry=chain.DEFAULT_ADDRESSES["AgentReputationAdapter"])
    document = typed()
    with pytest.raises(ValueError):
        chain.sign_typed(settings, sender(), document)
    assert transport.requests == []
    document["domain"]["verifyingContract"] = chain.address(settings, "ModelRegistry")
    assert chain.sign_typed(settings, sender(), document) == bytes(range(65))


@pytest.mark.parametrize("value", ["ipns://mutable", "https://mutable.invalid/manifest", ""])
def test_push_mutable_cids_refused(transport: Transport, value: str) -> None:
    with pytest.raises(ValueError):
        chain.submit(args(send=True, sender=sender()), "ModelRegistry", "pushCommit",
                     (bytes(32), bytes(32), value, ""))
    assert transport.requests == []


def test_abi_failure_is_sanitized(transport: Transport, monkeypatch: pytest.MonkeyPatch) -> None:
    def fail(name: str) -> Any:
        raise ValueError("private-file-path: ABI checksum mismatch")
    monkeypatch.setattr(sys.modules["modelhub_cli.abi"], "load_abi", fail)
    with pytest.raises(ValueError) as error:
        chain.submit(args(send=True, sender=sender()), "ModelRegistry", "createRepo", repo_params())
    assert "private-file-path" not in str(error.value)
    assert transport.requests == []


def test_offline_web3_has_no_auto_provider() -> None:
    w3 = chain._web3()
    assert type(w3.provider) is BaseProvider
    assert w3.ens is None


@pytest.mark.parametrize("params", [[], ("bad-slug!", bytes(32), 0), ("valid-slug",)])
def test_invalid_params(transport: Transport, params: Any) -> None:
    with pytest.raises(ValueError):
        chain.submit(args(), "ModelRegistry", "createRepo", params)
    assert transport.requests == []


def test_absent_staking_force(transport: Transport) -> None:
    with pytest.raises(ValueError, match="frozen"):
        chain.submit(args(), "SecurityStaking", "stakeWithTerms", (1,))
    assert transport.requests == []


@pytest.mark.parametrize("name,method", [("AgentReputationAdapter", "attest"),
    ("AgentReputationAdapter", "submitBenchmark"), ("SecurityStaking", "stakeWithTerms"),
    ("SecurityStaking", "commitChallengeInRound")])
def test_other_contract_send(transport: Transport, name: str, method: str) -> None:
    result = chain.submit(args(send=True, sender=sender(), force_v1_staking=True), name, method, (1,))
    assert result["sent"] is True
    assert wallet_requests(transport)[0][1][0]["to"] == chain.address(args(), name)
    assert len(wallet_requests(transport)) == 1


def test_preflight_revert_names_custom_error_and_sends_nothing(transport: Transport) -> None:
    repo_id = bytes(range(32))
    selector = keccak(text="RepoAlreadyExists(bytes32)")[:4]
    transport.revert = "0x" + (selector + repo_id).hex()
    with pytest.raises(ValueError) as error:
        chain.submit(args(send=True, sender=sender()), "ModelRegistry", "createRepo", repo_params())
    message = str(error.value)
    assert "RepoAlreadyExists(0x" + repo_id.hex() + ")" in message
    assert "nothing was sent" in message
    assert "secret-provider-token" not in message
    assert not wallet_requests(transport)


def test_preflight_revert_with_unknown_selector(transport: Transport) -> None:
    transport.revert = "0xdeadbeef"
    with pytest.raises(ValueError, match="unknown error 0xdeadbeef"):
        chain.submit(args(send=True, sender=sender()), "ModelRegistry", "createRepo", repo_params())
    assert not wallet_requests(transport)


def test_read_revert_names_custom_error(transport: Transport) -> None:
    selector = keccak(text="RepoAlreadyExists(bytes32)")[:4]
    transport.revert = "0x" + (selector + bytes(32)).hex()
    with pytest.raises(ValueError, match="Read failed: the contract would revert with RepoAlreadyExists"):
        chain.call(args(), "ModelRegistry", "owner", ())
