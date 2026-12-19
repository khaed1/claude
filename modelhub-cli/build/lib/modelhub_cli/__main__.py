"""Run the shared CLI entry point with ``python -m modelhub_cli``."""

if __name__ == "__main__":
    from .cli import main

    raise SystemExit(main())
