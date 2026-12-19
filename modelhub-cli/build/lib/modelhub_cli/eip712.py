"""Preview or relay a ModelRegistry v1 PushCommit authorization on Sepolia."""

from argparse import Namespace
import os
from time import time
from typing import Any

from eth_account import Account
from eth_account.messages import encode_typed_data
from eth_utils.conversions import to_hex
from eth_utils.crypto import keccak

from . import validation

_REGISTRY = "ModelRegistry"


def _uint(value: int, field: str, bits: int = 256) -> int:
    if type(value) is not int or not 0 <= value < 2**bits:
        raise ValueError(f"{field} must be a uint{bits} integer")
    return value


def _typed_data(
    registry: str, repo_id: bytes, parent_hash: bytes, manifest_cid: str,
    changelog_uri: str, signer: str, nonce: int, deadline: int, epoch: int,
) -> dict[str, Any]:
    return {
        "domain": {
            "name": _REGISTRY,
            "version": "1",
            "chainId": 11155111,
            "verifyingContract": registry,
        },
        "primaryType": "PushCommit",
        "types": {
            "EIP712Domain": [
                {"name": "name", "type": "string"},
                {"name": "version", "type": "string"},
                {"name": "chainId", "type": "uint256"},
                {"name": "verifyingContract", "type": "address"},
            ],
            "PushCommit": [
                {"name": "repoId", "type": "bytes32"},
                {"name": "parentHash", "type": "bytes32"},
                {"name": "manifestCID", "type": "string"},
                {"name": "changelogURI", "type": "string"},
                {"name": "signer", "type": "address"},
                {"name": "nonce", "type": "uint256"},
                {"name": "deadline", "type": "uint256"},
                {"name": "roleEpoch", "type": "uint64"},
            ],
        },
        "message": {
            "repoId": to_hex(repo_id),
            "parentHash": to_hex(parent_hash),
            "manifestCID": manifest_cid,
            "changelogURI": changelog_uri,
            "signer": signer,
            "nonce": _uint(nonce, "nonce"),
            "deadline": deadline,
            "roleEpoch": _uint(epoch, "roleEpoch", 64),
        },
    }


def push_by_sig(
    args: Namespace, repo_id: bytes, parent_hash: bytes, manifest_cid: str,
    changelog_uri: str,
) -> dict[str, Any]:
    """Use validated commit inputs. Only an explicit send may access the wallet."""
    from . import chain

    send = getattr(args, "send", False) is True and not getattr(args, "dry_run", False)
    # Same rule as direct sends in chain.submit: --from, else MODELHUB_FROM.
    sender = getattr(args, "sender", None) or os.environ.get("MODELHUB_FROM") or None
    if send and sender is None:
        raise ValueError("--from (or MODELHUB_FROM) is required to send")
    if sender is not None:
        sender = validation.validate_address(sender)
    signer = getattr(args, "signer", None)
    if signer is None:
        signer = sender
    if signer is None:
        raise ValueError("provide --signer or --from")
    signer = validation.validate_address(signer)

    now = int(time())
    deadline = getattr(args, "deadline", None)
    if deadline is None:
        deadline = now + 3600
    if _uint(deadline, "deadline") < now:
        raise ValueError("deadline has expired")

    params = (repo_id, parent_hash, manifest_cid, changelog_uri, signer, deadline)

    def check_head() -> None:
        if chain.call(args, _REGISTRY, "headOf", (repo_id,)) != parent_hash:
            raise ValueError("parent hash does not match the repository head")

    def check_digest() -> None:
        if chain.call(args, _REGISTRY, "hashPushCommit", params) != digest:
            raise ValueError("hashPushCommit digest mismatch, refresh the preview")
        if deadline < int(time()):
            raise ValueError("deadline has expired")

    try:
        registry = chain.address(args, _REGISTRY)
        if chain.call(args, _REGISTRY, "repoExists", (repo_id,)) is not True:
            raise ValueError("repository does not exist")
        check_head()
        nonce = chain.call(args, _REGISTRY, "nonces", (repo_id, signer))
        epoch = chain.call(args, _REGISTRY, "roleEpoch", (repo_id,))
        typed_data = _typed_data(
            registry, repo_id, parent_hash, manifest_cid, changelog_uri,
            signer, nonce, deadline, epoch,
        )
        message = encode_typed_data(full_message=typed_data)
        digest = keccak(b"\x19" + message.version + message.header + message.body)
        check_digest()
        if not send:
            return {"sent": False, "typedData": typed_data, "digest": to_hex(digest)}

        signature = chain.sign_typed(args, signer, typed_data)
        if not isinstance(signature, bytes) or len(signature) != 65:
            raise ValueError("expected a 65-byte EOA signature")
        if Account.recover_message(message, signature=signature) != signer:
            raise ValueError("recovered signature does not match signer")

        # hashPushCommit uses the current nonce and role epoch, but a supplied parent.
        check_head()
        check_digest()
        return chain.submit(args, _REGISTRY, "pushCommitBySig", (*params, signature))
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError("signed commit push failed") from exc
