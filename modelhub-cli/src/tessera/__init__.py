"""Tessera: open models, held by everyone.

``import tessera`` is the public import name of the ``tessera-hub``
distribution. The code lives in the ``modelhub_cli`` package, which stays
importable for existing users and scripts; this package re-exports it.
Submodules are reachable as attributes (``tessera.pull``, ``tessera.manifest``,
...) and load lazily, so ``import tessera`` touches no network, wallet or
heavy dependency.
"""

from __future__ import annotations

import importlib
from types import ModuleType

from modelhub_cli import __version__

__all__ = ["__version__", "main"]

_SUBMODULES = frozenset({
    "abi", "adapter", "chain", "cli", "download", "eip712", "filecoin", "hf", "ipfs",
    "manifest", "pin", "pull", "regread", "registry", "staking", "torrent", "validation",
})


def main(argv: list[str] | None = None) -> int:
    """Run the ``tessera`` command line."""
    from modelhub_cli.cli import main as _main

    return _main(argv)


def __getattr__(name: str) -> ModuleType:
    if name in _SUBMODULES:
        module = importlib.import_module(f"modelhub_cli.{name}")
        globals()[name] = module
        return module
    raise AttributeError(f"module 'tessera' has no attribute {name!r}")


def __dir__() -> list[str]:
    return sorted({*globals(), *_SUBMODULES})
