"""Offline ABI resources for the Sepolia deployment at 26d45bc."""

from hashlib import sha256
from importlib import resources
import json
from typing import Any, Final

# Keep the trust anchor independent of the distributed SHA256SUMS file.
_SHA256: Final = {
    "ModelRegistry": "abd4a4bc3fec791c6230877c01e99605e0ae51de211f05724279f2ec05e97481",
    "AgentReputationAdapter": "a330c2e492b3289a882d3574c3e6111aad142b3e1bf75fefeccbe9fc8a81b162",
    "SecurityStaking": "d2f0c7273f4802dfd99d1c5e55d3007b2a1be886f2c1035aa06a1e705e669be8",
}


def load_abi(name: str) -> list[dict[str, Any]]:
    """Load a fresh verified ABI, raising ValueError for invalid names or data."""
    if not isinstance(name, str) or name not in _SHA256:
        raise ValueError(f"Unknown ABI {name!r}. Choose one of {', '.join(_SHA256)}.")

    filename = f"{name}.json"
    try:
        root = resources.files("modelhub_cli")
        raw = root.joinpath("abis", filename).read_bytes()
    except OSError as exc:
        raise ValueError(
            f"Missing or unreadable abis/{filename}. Reinstall modelhub-cli."
        ) from exc

    if sha256(raw).hexdigest() != _SHA256[name]:
        raise ValueError(
            f"SHA-256 mismatch for {filename}. Restore the original 26d45bc ABI."
        )

    try:
        entries = json.loads(raw)
    except ValueError as exc:
        raise ValueError(f"Invalid JSON in {filename}. Restore the original ABI.") from exc
    if not isinstance(entries, list) or not entries or not all(
        isinstance(entry, dict) and isinstance(entry.get("type"), str)
        for entry in entries
    ):
        raise ValueError(f"Expected a nonempty array of typed ABI objects in {filename}.")
    return entries
