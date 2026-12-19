"""Storage transports for pin. Only the command decides whether to upload."""

from __future__ import annotations

from typing import ClassVar, Literal, Protocol

import requests

Scheme = Literal["ipfs", "ar"]
Transaction = dict[str, object]
_TIMEOUT = (10, 60)


class Provider(Protocol):
    """Return a bare or scheme-qualified immutable identifier on acceptance."""

    scheme: ClassVar[Scheme]

    def upload(
        self, bundle: bytes, *, endpoint: str, signed_tx: Transaction | None
    ) -> str: ...


def _check_response(response: requests.Response) -> None:
    response.raise_for_status()
    if response.status_code not in (200, 201, 202):
        raise ValueError(f"unexpected upload status {response.status_code}")


class Kubo:
    scheme: ClassVar[Scheme] = "ipfs"

    def upload(
        self, bundle: bytes, *, endpoint: str, signed_tx: Transaction | None
    ) -> str:
        response = requests.post(
            endpoint + "/api/v0/add",
            params={"pin": "true", "cid-version": "1"},
            files={"file": ("manifest.json", bundle, "application/json")},
            timeout=_TIMEOUT,
            allow_redirects=False,
        )
        _check_response(response)
        result = response.json()
        cid = result.get("Hash") if isinstance(result, dict) else None
        if not isinstance(cid, str):
            raise ValueError("Kubo did not return a Hash")
        return cid


class Arweave:
    scheme: ClassVar[Scheme] = "ar"

    def upload(
        self, bundle: bytes, *, endpoint: str, signed_tx: Transaction | None
    ) -> str:
        if signed_tx is None:
            raise ValueError("Arweave requires --signed-tx")
        response = requests.post(
            endpoint + "/tx", json=signed_tx, timeout=_TIMEOUT, allow_redirects=False
        )
        _check_response(response)
        tx_id = signed_tx["id"]
        if not isinstance(tx_id, str):
            raise ValueError("invalid transaction id")
        # Standard gateways acknowledge with OK. Also support an explicit id.
        if response.text.strip() != "OK":
            result = response.json()
            if not isinstance(result, dict) or result.get("id") != tx_id:
                raise ValueError("gateway did not acknowledge the signed transaction")
        return tx_id


PROVIDERS: dict[str, Provider] = {"ipfs": Kubo(), "arweave": Arweave()}


def register_provider(name: str, provider: Provider) -> None:
    """Install or replace a transport before constructing the argument parser."""
    if not name or name == "dry-run":
        raise ValueError("provider name must be nonempty and cannot be dry-run")
    if provider.scheme not in ("ipfs", "ar"):
        raise ValueError("unsupported provider scheme")
    if name in {"ipfs", "arweave"} and provider.scheme != (
        "ipfs" if name == "ipfs" else "ar"
    ):
        raise ValueError(f"wrong scheme for {name}")
    PROVIDERS[name] = provider
