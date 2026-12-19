"""Offline registry and wallet tests for the Sepolia signed push path."""

import json
from argparse import Namespace
from unittest.mock import Mock, call

import pytest
from eth_abi import encode
from eth_account import Account
from eth_utils import keccak, to_checksum_address, to_hex

import modelhub_cli
from modelhub_cli import eip712

REGISTRY = "0x733e096be00cd6c20ef0ee06258f4bf48ff3324b"
SIGNER = to_checksum_address(f"0x{0xa11ce:040x}")
REPO = keccak(text="fixture-org/push-sig-vector")
PARENT = keccak(text="modelhub-cli/fixture/parent")
CID = "bafkreifadlckjyhtniqfm6hxs5uyjo6ok25iu4pusxg4lhfkpswlhaksxe"
URI = f"ipfs://{CID}/CHANGELOG.md"
COMMIT = (REPO, PARENT, CID, URI)
DEADLINE = 1800003600
NOW = DEADLINE - 3600
NAME = "ModelRegistry"


def registry_hash(registry, params, nonce, epoch):
    """Emulate Solidity abi.encode independently of eth-account."""
    repo, parent, cid, uri, signer, deadline = params
    domain_type = (
        "EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"
    )
    push_type = (
        "PushCommit(bytes32 repoId,bytes32 parentHash,string manifestCID,"
        "string changelogURI,address signer,uint256 nonce,uint256 deadline,uint64 roleEpoch)"
    )
    domain = keccak(encode(
        ["bytes32"] * 3 + ["uint256", "address"],
        [keccak(text=domain_type), keccak(text=NAME), keccak(text="1"), 11155111, registry],
    ))
    body = keccak(encode(
        ["bytes32"] * 5 + ["address", "uint256", "uint256", "uint64"],
        [keccak(text=push_type), repo, parent, keccak(text=cid), keccak(text=uri),
         signer, nonce, deadline, epoch],
    ))
    return keccak(b"\x19\x01" + domain + body)


@pytest.fixture
def args():
    return Namespace(sender=SIGNER.lower(), signer=None, deadline=None)


@pytest.fixture
def chain(monkeypatch, args):
    monkeypatch.setattr(eip712, "time", lambda: NOW)
    peer = Mock()
    monkeypatch.setattr(modelhub_cli, "chain", peer, raising=False)
    peer.address.return_value = REGISTRY
    peer.state = {"repoExists": True, "headOf": PARENT, "nonces": 7, "roleEpoch": 3}

    def read(options, name, method, params):
        assert options is args and name == NAME
        signer = to_checksum_address(args.signer or args.sender)
        if method == "hashPushCommit":
            assert params == (*COMMIT, signer, args.deadline or DEADLINE)
            return registry_hash(
                peer.address.return_value, params, peer.state["nonces"], peer.state["roleEpoch"]
            )
        assert params == ((REPO, signer) if method == "nonces" else (REPO,))
        return peer.state[method]

    peer.call.side_effect = read
    yield peer
    if not getattr(args, "send", False) or getattr(args, "dry_run", False):
        peer.sign_typed.assert_not_called()
        peer.submit.assert_not_called()


@pytest.mark.parametrize(("epoch", "digest"), [
    (3, "19455622ebe5d06326ce8c5115765e7ab049afac94505ea2404543595545c75f"),
    (4, "a4f46207231f67c50d91220ec73d107f7504115d134cde6efdb00758e5acb1f0"),
])
def test_preview_vectors(args, chain, epoch, digest):
    chain.state["roleEpoch"] = epoch
    result = json.loads(json.dumps(eip712.push_by_sig(args, *COMMIT)))
    assert set(result) == {"sent", "typedData", "digest"}
    assert result["sent"] is False
    assert result["digest"] == "0x" + digest
    data = result["typedData"]
    assert data["primaryType"] == "PushCommit"
    assert data["domain"] == {
        "name": NAME, "version": "1", "chainId": 11155111, "verifyingContract": REGISTRY,
    }
    assert data["message"] == {
        "repoId": to_hex(REPO), "parentHash": to_hex(PARENT), "manifestCID": CID,
        "changelogURI": URI, "signer": SIGNER, "nonce": 7, "deadline": DEADLINE,
        "roleEpoch": epoch,
    }
    chain.address.assert_called_once_with(args, NAME)
    assert [entry.args[2] for entry in chain.call.call_args_list] == [
        "repoExists", "headOf", "nonces", "roleEpoch", "hashPushCommit",
    ]


def test_dry_run_overrides_send_and_allows_equal_deadline(args, chain):
    args.send = args.dry_run = True
    args.sender, args.signer, args.deadline = None, SIGNER, NOW
    chain.address.return_value = Account.create().address
    result = eip712.push_by_sig(args, *COMMIT)
    assert result["sent"] is False
    assert result["typedData"]["domain"]["verifyingContract"] == chain.address.return_value
    assert result["typedData"]["message"]["deadline"] == NOW


@pytest.mark.parametrize("changes", [
    {"deadline": NOW - 1}, {"deadline": str(NOW)}, {"deadline": True},
    {"deadline": 2**256}, {"sender": None}, {"sender": None, "signer": SIGNER},
    {"sender": "bad", "signer": SIGNER}, {"signer": "bad"}, {"signer": ""},
])
def test_invalid_options(args, chain, changes):
    args.send = True
    vars(args).update(changes)
    with pytest.raises(ValueError):
        eip712.push_by_sig(args, *COMMIT)
    chain.call.assert_not_called()
    chain.sign_typed.assert_not_called()
    chain.submit.assert_not_called()


@pytest.mark.parametrize(("field", "value"), [
    ("repoExists", False), ("headOf", REPO), ("roleEpoch", 2**64), ("nonces", -1),
])
def test_invalid_state(args, chain, field, value):
    args.send = True
    chain.state[field] = value
    with pytest.raises(ValueError):
        eip712.push_by_sig(args, *COMMIT)
    chain.sign_typed.assert_not_called()
    chain.submit.assert_not_called()


def test_refuse_initial_digest_mismatch(args, chain):
    args.send = True
    chain.call.side_effect = [True, PARENT, 7, 3, REPO]
    with pytest.raises(ValueError, match="digest"):
        eip712.push_by_sig(args, *COMMIT)
    chain.sign_typed.assert_not_called()
    chain.submit.assert_not_called()


@pytest.fixture
def wallet(args, chain):
    account = Account.create()
    args.signer = account.address
    args.send = True
    wallet = Mock()

    def sign(options, signer, typed_data):
        assert options is args and signer == account.address
        wallet.signature = bytes(account.sign_typed_data(full_message=typed_data).signature)
        return wallet.signature

    wallet.side_effect = sign
    chain.sign_typed.side_effect = wallet
    return wallet


def test_relayer_send(args, chain, wallet):
    args.deadline = NOW + 100
    chain.submit.return_value = {
        "sent": True, "to": REGISTRY, "method": "pushCommitBySig", "txHash": to_hex(REPO),
    }
    result = eip712.push_by_sig(args, *COMMIT)
    assert result == chain.submit.return_value
    assert args.sender != args.signer
    wallet.assert_called_once()
    params = (*COMMIT, args.signer, args.deadline)
    assert chain.call.call_args_list.count(call(args, NAME, "hashPushCommit", params)) == 2
    chain.submit.assert_called_once_with(
        args, NAME, "pushCommitBySig", (*params, wallet.signature)
    )
    method = chain.submit.call_args.args[2]
    prototype = f"{method}(bytes32,bytes32,string,string,address,uint256,bytes)"
    assert to_hex(keccak(text=prototype)[:4]) == "0x173e7468"


@pytest.mark.parametrize(("field", "value"), [
    ("nonces", 8), ("roleEpoch", 4), ("headOf", REPO),
])
def test_drift_while_signing(args, chain, wallet, field, value):
    def sign(*params):
        chain.state[field] = value
        return wallet(*params)

    chain.sign_typed.side_effect = sign
    with pytest.raises(ValueError, match="digest|head"):
        eip712.push_by_sig(args, *COMMIT)
    wallet.assert_called_once()
    chain.submit.assert_not_called()


def test_expiry_while_signing(args, chain, wallet, monkeypatch):
    monkeypatch.setattr(eip712, "time", lambda: DEADLINE + 1 if wallet.called else NOW)
    with pytest.raises(ValueError, match="expired"):
        eip712.push_by_sig(args, *COMMIT)
    chain.submit.assert_not_called()


def test_wrong_wallet(args, chain):
    args.send = True
    chain.sign_typed.side_effect = lambda _, signer, data: Account.create().sign_typed_data(
        full_message=data
    ).signature
    with pytest.raises(ValueError, match="signer"):
        eip712.push_by_sig(args, *COMMIT)
    chain.submit.assert_not_called()


@pytest.mark.parametrize(("chain_id", "has_code", "reason"), [
    (1, True, "wrong chain ID"),
    (11155111, False, "missing registry code"),
    (11155111, True, "wallet refused"),
])
def test_sign_typed_refusal(args, chain, wallet, chain_id, has_code, reason):
    def guarded_sign(*params):
        if chain_id != 11155111:
            raise ValueError("wrong chain ID")
        if not has_code:
            raise ValueError("missing registry code")
        return wallet(*params)

    wallet.side_effect = ValueError("wallet refused")
    chain.sign_typed.side_effect = guarded_sign
    with pytest.raises(ValueError, match=reason):
        eip712.push_by_sig(args, *COMMIT)
    chain.sign_typed.assert_called_once()
    assert wallet.call_count == int(reason == "wallet refused")
    chain.submit.assert_not_called()


@pytest.mark.parametrize("signature", [None, b"short", bytes(65)])
def test_malformed_wallet_response(args, chain, signature):
    args.send = True
    chain.sign_typed.return_value = signature
    with pytest.raises(ValueError):
        eip712.push_by_sig(args, *COMMIT)
    chain.submit.assert_not_called()


def test_preview_refreshes_state(args, chain):
    first = eip712.push_by_sig(args, *COMMIT)
    chain.state.update(nonces=8, roleEpoch=4)
    second = eip712.push_by_sig(args, *COMMIT)
    assert first["digest"] != second["digest"]
    assert second["typedData"]["message"]["nonce"] == 8
    assert second["typedData"]["message"]["roleEpoch"] == 4


def test_send_reads_sender_from_environment(args, chain, wallet, monkeypatch):
    """--via-eip712 --send uses MODELHUB_FROM when --from is absent, like direct sends."""
    monkeypatch.setenv("MODELHUB_FROM", args.sender)
    args.sender = None
    args.deadline = NOW + 100
    chain.submit.return_value = {"sent": True}
    assert eip712.push_by_sig(args, *COMMIT) == {"sent": True}
    wallet.assert_called_once()
    chain.submit.assert_called_once()


def test_send_without_any_sender_is_refused(args, chain, wallet, monkeypatch):
    monkeypatch.delenv("MODELHUB_FROM", raising=False)
    args.sender = None
    with pytest.raises(ValueError, match="MODELHUB_FROM"):
        eip712.push_by_sig(args, *COMMIT)
    wallet.assert_not_called()
    chain.submit.assert_not_called()
