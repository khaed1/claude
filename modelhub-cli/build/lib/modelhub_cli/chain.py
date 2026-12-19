"""The CLI's Sepolia RPC/wallet boundary. Imports and previews are offline.

ABIs are loaded lazily through the separately supplied, hash-verifying ABI
loader. No keys are accepted here: explicit sends use an RPC-managed wallet.
"""

from __future__ import annotations

import argparse
from functools import wraps
import json
import os
from typing import Any, Callable, ParamSpec, TypeVar
from urllib.parse import urlsplit

CHAIN_ID = 11155111
DEFAULT_ADDRESSES: dict[str, str] = {
    "ModelRegistry": "0x733e096be00cd6c20ef0ee06258f4bf48ff3324b",
    "AgentReputationAdapter": "0xfd79f7f9e45f8cdafa5950c000f3a83a83fac026",
    "SecurityStaking": "0xbdff2623234cc113f38011cffd5b0eb2c42a5ad5",
}
_OPTIONS = {
    "ModelRegistry": "registry",
    "AgentReputationAdapter": "adapter",
    "SecurityStaking": "staking",
}
_WRITES = {
    "ModelRegistry": ("createRepo", "pushCommit", "pushCommitBySig"),
    "AgentReputationAdapter": ("attest", "submitBenchmark"),
    "SecurityStaking": ("stakeWithTerms", "commitChallengeInRound"),
}
_DOMAIN_FIELDS = [("name", "string"), ("version", "string"),
                  ("chainId", "uint256"), ("verifyingContract", "address")]
_PUSH_FIELDS = [("repoId", "bytes32"), ("parentHash", "bytes32"),
                ("manifestCID", "string"), ("changelogURI", "string"),
                ("signer", "address"), ("nonce", "uint256"),
                ("deadline", "uint256"), ("roleEpoch", "uint64")]

__all__ = ["add_options", "address", "call", "submit", "sign_typed"]


class _Refusal(ValueError):
    """Only messages constructed here may cross the boundary."""


P = ParamSpec("P")
T = TypeVar("T")


def _sanitized(function: Callable[P, T]) -> Callable[P, T]:
    @wraps(function)
    def guarded(*args: P.args, **kwargs: P.kwargs) -> T:
        try:
            return function(*args, **kwargs)
        except _Refusal as exc:
            raise ValueError(str(exc)) from None
        except Exception:
            # RPC errors can contain credentials, calldata, or wallet internals.
            raise ValueError("Chain operation failed; check inputs, verified ABI, RPC and wallet. "
                             "A wallet request may have completed; inspect it before retrying.") from None
    return guarded


def add_options(leaf: argparse.ArgumentParser, *, write: bool) -> None:
    """Attach options to a leaf parser; resolve environment at operation time."""
    for option in ("rpc-url", "registry", "adapter", "staking"):
        leaf.add_argument("--" + option, default=None)
    if write:
        leaf.add_argument("--from", dest="sender", default=None)
        mode = leaf.add_mutually_exclusive_group()
        mode.add_argument("--dry-run", action="store_true", default=False)
        mode.add_argument("--send", action="store_true", default=False)


def _effective(args: Any, option: str, default: Any = None) -> Any:
    value = getattr(args, option, None)
    if value is not None:
        return value
    env = "MODELHUB_FROM" if option == "sender" else "MODELHUB_" + option.upper()
    return os.environ.get(env, default)


def sender(args: Any) -> str | None:
    """The sending account: ``--from``, else ``MODELHUB_FROM``, else None."""
    value = _effective(args, "sender")
    return value if isinstance(value, str) and value else None


def _address(args: Any, name: str) -> str:
    from .validation import validate_address

    if name not in _OPTIONS:
        raise _Refusal("Unknown contract name.")
    return validate_address(_effective(args, _OPTIONS[name], DEFAULT_ADDRESSES[name]))


@_sanitized
def address(args: Any, name: str) -> str:
    """Return CLI > environment > default address in EIP-55 form."""
    return _address(args, name)


def _sending(args: Any) -> bool:
    send = getattr(args, "send", False)
    dry_run = getattr(args, "dry_run", False)
    if type(send) is not bool or type(dry_run) is not bool or (send and dry_run):
        raise _Refusal("--send and --dry-run are mutually exclusive boolean flags.")
    return send


def _web3(args: Any = None) -> Any:
    from web3 import Web3

    if args is None:
        from web3.providers import BaseProvider

        # No AutoProvider discovery or ENS lookup, even for malformed params.
        return Web3(BaseProvider(), ens=None)
    url = _effective(args, "rpc_url")
    if not isinstance(url, str) or not url:
        raise _Refusal("An RPC URL is required (--rpc-url or MODELHUB_RPC_URL).")
    parsed = urlsplit(url)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise _Refusal("RPC URL must be an HTTP(S) endpoint.")
    return Web3(Web3.HTTPProvider(url, request_kwargs={"timeout": 30},
                                  exception_retry_configuration=None))


def _checked(w3: Any, args: Any, names: tuple[str, ...]) -> None:
    if w3.eth.chain_id != CHAIN_ID:
        raise _Refusal("RPC chain must be Ethereum Sepolia (11155111).")
    for name in names:
        if not w3.eth.get_code(_address(args, name)):
            raise _Refusal("No deployed code at effective " + name + " address.")


def _function(w3: Any, target: str, name: str, method: str,
              params: tuple[Any, ...]) -> tuple[Any, Any]:
    from .abi import load_abi

    if not isinstance(params, tuple):
        raise _Refusal("Contract parameters must be a positional tuple.")
    contract = w3.eth.contract(address=target, abi=load_abi(name))
    # Name lookup rejects missing or ambiguous functions; signature strings
    # cannot bypass the allowlist.
    function = contract.get_function_by_name(method)(*params)
    return contract, function


def _revert_data(exc: Exception) -> bytes | None:
    """The raw revert payload carried by a web3 contract error, if any."""
    data = getattr(exc, "data", None)
    if isinstance(data, dict):
        data = data.get("data")
    if isinstance(data, str) and data.startswith("0x"):
        try:
            return bytes.fromhex(data[2:])
        except ValueError:
            return None
    return None


def _describe_revert(name: str, exc: Exception) -> str:
    """Name the contract's custom error from the pinned ABI; never echo raw RPC text."""
    from eth_abi.abi import decode
    from eth_utils.crypto import keccak

    from .abi import load_abi

    data = _revert_data(exc)
    if data is None or len(data) < 4:
        return "the contract would revert (no error data returned)"
    for entry in load_abi(name):
        if entry.get("type") != "error":
            continue
        types = [i["type"] for i in entry.get("inputs", [])]
        if keccak(text=f"{entry['name']}({','.join(types)})")[:4] != data[:4]:
            continue
        try:
            values = decode(types, data[4:])
        except Exception:
            return f"the contract would revert with {entry['name']}"
        shown = ", ".join("0x" + v.hex() if isinstance(v, bytes) else str(v) for v in values)
        return f"the contract would revert with {entry['name']}({shown})"
    return "the contract would revert with unknown error 0x" + data[:4].hex()


@_sanitized
def call(args: Any, name: str, method: str, params: tuple[Any, ...]) -> Any:
    """Read a view/pure function, returning a decoded scalar or output tuple."""
    target = _address(args, name)
    w3 = _web3(args)
    _, function = _function(w3, target, name, method, params)
    if function.abi.get("stateMutability") not in ("view", "pure"):
        raise _Refusal("Reads require a view or pure ABI function.")
    _checked(w3, args, (name,))
    from web3.exceptions import ContractLogicError

    try:
        result = function.call()
    except ContractLogicError as exc:
        raise _Refusal("Read failed: " + _describe_revert(name, exc) + ".") from None
    return tuple(result) if len(function.abi.get("outputs", [])) != 1 else result


def _validate_write(name: str, method: str, params: tuple[Any, ...]) -> None:
    from .validation import validate_changelog_uri, validate_manifest_cid, validate_slug

    if name == "ModelRegistry":
        if method == "createRepo":
            validate_slug(params[0])
        else:
            validate_manifest_cid(params[2])
            validate_changelog_uri(params[3])


@_sanitized
def submit(args: Any, name: str, method: str, params: tuple[Any, ...]) -> dict[str, Any]:
    """Encode offline by default; explicitly --send preflights and asks wallet once."""
    send = _sending(args)
    target = _address(args, name)
    if method not in _WRITES[name]:
        raise _Refusal("Write method is not allowed for this contract.")
    if name == "SecurityStaking" and getattr(args, "force_v1_staking", False) is not True:
        raise _Refusal("Staking v1 is frozen pending v2 fixes (REL-01, same-commit voting, "
                       "SS-02, SS-06); requires --force-v1-staking even for preview.")
    w3 = _web3(args) if send else _web3()
    contract, function = _function(w3, target, name, method, params)
    if function.abi.get("stateMutability") != "nonpayable":
        raise _Refusal("Writes require a nonpayable ABI function.")
    _validate_write(name, method, params)
    data = contract.encode_abi(method, args=params)
    if not send:
        return {"sent": False, "to": target, "method": method, "data": data}
    from .validation import validate_address

    account = sender(args)
    if account is None:
        raise _Refusal("A sender is required to send (--from or MODELHUB_FROM).")
    account = validate_address(account)
    _checked(w3, args, tuple(_OPTIONS))
    transaction = {"from": account, "to": target, "data": data, "chainId": hex(CHAIN_ID)}
    from web3.exceptions import ContractLogicError

    try:
        w3.eth.call(dict(transaction))
    except ContractLogicError as exc:
        raise _Refusal("Preflight refused, nothing was sent: "
                       + _describe_revert(name, exc) + ".") from None
    # Dispatch directly to the provider: manager dispatch still runs middleware
    # which can estimate gas or add fields. The wallet owns these decisions.
    tx_hash = _wallet_request(w3, "eth_sendTransaction", [transaction])
    tx_hex = _hex_bytes(tx_hash, 32)
    return {"sent": True, "to": target, "method": method, "txHash": "0x" + tx_hex.hex()}


def _hex_bytes(value: Any, length: int) -> bytes:
    if isinstance(value, str) and value.startswith("0x"):
        result = bytes.fromhex(value[2:])
    elif isinstance(value, bytes):
        result = bytes(value)
    else:
        raise _Refusal("Wallet returned malformed hex data.")
    if len(result) != length:
        raise _Refusal("Wallet returned an unexpected data length.")
    return result


def _wallet_request(w3: Any, method: str, params: list[Any]) -> Any:
    response = w3.provider.make_request(method, params)
    if not isinstance(response, dict) or "error" in response or "result" not in response:
        raise _Refusal("Wallet request failed; inspect the wallet before retrying.")
    return response["result"]


@_sanitized
def sign_typed(args: Any, signer: str, typed_data: dict[str, Any]) -> bytes:
    """Sign only the pinned ModelRegistry v1 PushCommit with eth_signTypedData_v4."""
    if not _sending(args):
        raise _Refusal("Typed-data signing requires explicit --send.")
    from .validation import validate_address, validate_manifest_cid, validate_changelog_uri
    from eth_account.messages import encode_typed_data

    signer = validate_address(signer)
    # Copy through JSON before inspecting: the exact checked document is sent.
    document = json.loads(json.dumps(typed_data, allow_nan=False))
    expected_types = {key: [{"name": n, "type": t} for n, t in fields]
                      for key, fields in (("EIP712Domain", _DOMAIN_FIELDS), ("PushCommit", _PUSH_FIELDS))}
    if (set(document) != {"types", "primaryType", "domain", "message"}
            or document["primaryType"] != "PushCommit" or document["types"] != expected_types):
        raise _Refusal("Only the pinned ModelRegistry v1 PushCommit schema may be signed.")
    domain = document["domain"]
    if (set(domain) != {n for n, _ in _DOMAIN_FIELDS}
            or domain["name"] != "ModelRegistry" or domain["version"] != "1"
            or type(domain["chainId"]) is not int or domain["chainId"] != CHAIN_ID
            or validate_address(domain["verifyingContract"]) != _address(args, "ModelRegistry")):
        raise _Refusal("Typed-data domain must match the effective Sepolia ModelRegistry v1.")
    message = document["message"]
    if set(message) != {n for n, _ in _PUSH_FIELDS} or validate_address(message["signer"]) != signer:
        raise _Refusal("PushCommit fields and signer must match the requested signature.")
    validate_manifest_cid(message["manifestCID"])
    validate_changelog_uri(message["changelogURI"])
    encode_typed_data(full_message=document)  # Validate field values before wallet access.
    w3 = _web3(args)
    _checked(w3, args, tuple(_OPTIONS))
    signature = _wallet_request(w3,
        "eth_signTypedData_v4", [signer, json.dumps(document, separators=(",", ":"))])
    return _hex_bytes(signature, 65)
