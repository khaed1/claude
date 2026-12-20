"""Shared command dispatcher for ``tessera`` (and the old ``modelhub`` / ``modelhub-cli``).

Feature modules are imported lazily while building the parser; each exposes
``register(subparsers)`` and sets a ``handler`` default on its leaf parsers.
Dispatch performs no network or wallet initialization itself.
"""

from __future__ import annotations

import argparse
import importlib
import os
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
    "modelhub_cli.pull",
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

PROG = "tessera"
LEGACY_PROGS = frozenset({"modelhub", "modelhub-cli"})
# Top-level help sections; commands not listed fall under "Other".
COMMAND_GROUPS: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("Download", ("pull", "verify")),
    ("Publish", ("manifest", "torrent", "filecoin", "pin", "repo", "commit")),
    ("Archive", ("hf",)),
    ("Evaluations and staking (advanced)", ("attest", "benchmark", "staking")),
)
COMING = "Coming soon: init, publish, mirror hf:OWNER/NAME, seed."


class _Parser(argparse.ArgumentParser):
    def __init__(self, *args: Any, **kwargs: Any) -> None:
        kwargs.setdefault("allow_abbrev", False)
        super().__init__(*args, **kwargs)


class _RootParser(_Parser):
    """Top-level parser whose help lists commands in sections."""

    commands: Any = None

    def format_help(self) -> str:
        text = super().format_help()
        if self.commands is None:
            return text
        helps = {a.dest: a.help or "" for a in self.commands._choices_actions}
        names = list(self.commands.choices)
        if not names:
            return text
        width = max(len(n) for n in names) + 2
        lines: list[str] = []
        placed: set[str] = set()
        for title, members in COMMAND_GROUPS:
            present = [n for n in members if n in self.commands.choices]
            if not present:
                continue
            lines.append(f"{title}:")
            lines.extend(f"  {n.ljust(width)}{helps.get(n, '')}" for n in present)
            lines.append("")
            placed.update(present)
        rest = [n for n in names if n not in placed]
        if rest:
            lines.append("Other:")
            lines.extend(f"  {n.ljust(width)}{helps.get(n, '')}" for n in rest)
            lines.append("")
        lines.append(COMING)
        marker = "positional arguments:"
        head, sep, tail = text.partition(marker)
        if not sep:
            return text + "\n" + "\n".join(lines) + "\n"
        # Replace argparse's flat COMMAND list with the grouped one.
        _, _, after = tail.partition("\n\n")
        return head + "\n".join(lines) + "\n\n" + after


def _prog_name() -> str:
    name = os.path.basename(sys.argv[0]) if sys.argv and sys.argv[0] else ""
    return name if name in LEGACY_PROGS else PROG


def build_parser(
    modules: Sequence[str] = FEATURE_MODULES,
    importer: Importer = importlib.import_module,
    prog: str = PROG,
) -> argparse.ArgumentParser:
    parser = _RootParser(
        prog=prog,
        description="Tessera: open models, held by everyone. Download and check models "
        "from the Tessera registry on Ethereum Sepolia (chainId 11155111), or publish your own.",
        epilog="Publishing commands are unsigned previews unless --send is given. "
        "WARNING: SecurityStaking v1 held pending v2 fixes (REL-01, same-commit voting, SS-02, SS-06).",
    )
    parser.add_argument("--version", action="version", version=f"%(prog)s {__version__}")
    subparsers = parser.add_subparsers(dest="command", metavar="COMMAND", parser_class=_Parser)
    subparsers.required = True
    parser.commands = subparsers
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
        parser = build_parser(modules, importer, _prog_name())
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
