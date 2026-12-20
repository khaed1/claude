"""``tessera`` console entry point (re-exports :mod:`modelhub_cli.cli`)."""

from modelhub_cli.cli import EXIT_ERROR, EXIT_OK, EXIT_USAGE, build_parser, main

__all__ = ["main", "build_parser", "EXIT_OK", "EXIT_ERROR", "EXIT_USAGE"]
