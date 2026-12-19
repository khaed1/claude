"""Shared command dispatcher for ``modelhub`` / ``modelhub-cli``.

Feature modules are imported lazily while building the parser; each exposes
``register(subparsers)`` and sets a ``handler`` default on its leaf parsers.
Dispatch performs no network or wallet initialization itself.
"""

from __future__ import annotations

import argparse
import importlib
import sys
from collections.abc import Callable, Sequence
from typing import Any

from . import __version__

__all__ = ["main", "build_parser", "FEATURE_MODULES", "EXIT_OK", "EXIT_ERROR", "EXIT_USAGE"]

EXIT_OK = 0
EXIT_ERROR = 1
EXIT_USAGE = 2
EXIT_INTERRUPTED = 130

FEATURE_MODULES: tuple[str, ...] = (
    "modelhub_cli.manifest",
    "modelhub_cli.torrent",
    "modelhub_cli.filecoin",
    "modelhub_cli.hf",
    "modelhub_cli.pin",
    "modelhub_cli.registry",
    "modelhub_cli.adapter",
    "modelhub_cli.staking",
)

Importer = Callable[[str], Any]


class _Parser(argparse.ArgumentParser):
    def __init__(self, *args: Any, **kwargs: Any) -> None:
        kwargs.setdefault("allow_abbrev", False)
        super().__init__(*args, **kwargs)


def build_parser(
    modules: Sequence[str] = FEATURE_MODULES,
    importer: Importer = importlib.import_module,
) -> argparse.ArgumentParser:
    parser = _Parser(
        prog="modelhub",
        description="Non-KYC AI model hub CLI for Ethereum Sepolia (chainId 11155111).",
        epilog="Writes are unsigned previews unless --send is given. "
        "WARNING: SecurityStaking v1 held pending v2 fixes (REL-01, same-commit voting, SS-02, SS-06).",
    )
    parser.add_argument("--version", action="version", version=f"%(prog)s {__version__}")
    subparsers = parser.add_subparsers(dest="command", metavar="COMMAND", parser_class=_Parser)
    subparsers.required = True
    for name in modules:
        module = importer(name)
        register = getattr(module, "register", None)
        if not callable(register):
            raise RuntimeError(f"feature module {name} has no register()")
        register(subparsers)
    return parser


def _sanitize(exc: BaseException) -> str:
    text = str(exc).splitlines()[0] if str(exc) else exc.__class__.__name__
    # never echo long hex blobs (possible keys/signatures)
    import re

    text = re.sub(r"0x[0-9a-fA-F]{64,}", "0x<redacted>", text)
    return text[:500]


def main(
    argv: Sequence[str] | None = None,
    *,
    modules: Sequence[str] = FEATURE_MODULES,
    importer: Importer = importlib.import_module,
) -> int:
    args_list = list(sys.argv[1:] if argv is None else argv)
    try:
        parser = build_parser(modules, importer)
    except (ImportError, RuntimeError) as exc:
        print(f"error: CLI unavailable: {_sanitize(exc)}", file=sys.stderr)
        return EXIT_ERROR
    try:
        args = parser.parse_args(args_list)
    except SystemExit as exc:  # --help/--version (0) or usage error (2)
        code = exc.code
        return code if isinstance(code, int) else (EXIT_OK if code is None else EXIT_USAGE)
    handler = getattr(args, "handler", None)
    if not callable(handler):
        parser.print_usage(sys.stderr)
        print("error: incomplete command", file=sys.stderr)
        return EXIT_USAGE
    try:
        result = handler(args)
    except KeyboardInterrupt:
        print("error: interrupted", file=sys.stderr)
        return EXIT_INTERRUPTED
    except (ValueError, OSError) as exc:
        print(f"error: {_sanitize(exc)}", file=sys.stderr)
        return EXIT_ERROR
    if result is None:
        return EXIT_OK
    if isinstance(result, bool) or not isinstance(result, int):
        print("error: handler returned a non-integer status", file=sys.stderr)
        return EXIT_ERROR
    return result
