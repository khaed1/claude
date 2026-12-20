from __future__ import annotations

import argparse
import types

import pytest

from modelhub_cli import __version__, cli

CALLS: list[str] = []


def _leaf(sub, name, handler):
    p = sub.add_parser(name)
    p.add_argument("--flag")
    p.set_defaults(handler=handler)
    return p


def _fake_modules():
    def h_build(args):
        CALLS.append(f"build:{args.flag}")
        print('{"ok": true}')
        return 0

    def h_verify(args):
        raise ValueError("mismatch 0x" + "ab" * 32)

    def h_pin(args):
        raise FileNotFoundError("missing file")

    def h_status(args):
        return 3

    def reg_manifest(subparsers):
        m = subparsers.add_parser("manifest")
        s = m.add_subparsers(dest="sub", required=True)
        _leaf(s, "build", h_build)
        _leaf(s, "verify", h_verify)

    def reg_pin(subparsers):
        _leaf(subparsers, "pin", h_pin)

    def reg_staking(subparsers):
        m = subparsers.add_parser("staking")
        s = m.add_subparsers(dest="sub", required=True)
        _leaf(s, "status", h_status)

    def reg_empty(subparsers):
        subparsers.add_parser("repo")  # no handler

    return {
        "f.manifest": types.SimpleNamespace(register=reg_manifest),
        "f.pin": types.SimpleNamespace(register=reg_pin),
        "f.staking": types.SimpleNamespace(register=reg_staking),
        "f.repo": types.SimpleNamespace(register=reg_empty),
    }


def run(argv):
    mods = _fake_modules()
    return cli.main(argv, modules=tuple(mods), importer=mods.__getitem__)


def setup_function():
    CALLS.clear()


def test_default_modules_list():
    assert cli.FEATURE_MODULES == (
        "modelhub_cli.pull", "modelhub_cli.manifest", "modelhub_cli.torrent", "modelhub_cli.filecoin", "modelhub_cli.hf", "modelhub_cli.pin", "modelhub_cli.registry",
        "modelhub_cli.adapter", "modelhub_cli.staking",
    )


def test_registration_order_and_root_subparsers():
    seen = []

    def imp(name):
        def register(sp):
            assert isinstance(sp, argparse._SubParsersAction)
            seen.append(name)
        return types.SimpleNamespace(register=register)

    cli.build_parser(("a", "b"), imp)
    assert seen == ["a", "b"]


def test_routing_once(capsys):
    assert run(["manifest", "build", "--flag", "x"]) == 0
    assert CALLS == ["build:x"]
    assert capsys.readouterr().out.strip() == '{"ok": true}'


def test_handler_status_propagates():
    assert run(["staking", "status"]) == 3


def test_value_error_sanitized(capsys):
    assert run(["manifest", "verify"]) == 1
    err = capsys.readouterr().err
    assert "Traceback" not in err and "ab" * 32 not in err and "redacted" in err


def test_oserror_clean(capsys):
    assert run(["pin"]) == 1
    assert "missing file" in capsys.readouterr().err


def test_help_side_effect_free(capsys):
    assert run(["--help"]) == 0
    assert run(["manifest", "build", "--help"]) == 0
    assert CALLS == []
    assert "usage" in capsys.readouterr().out


def test_version(capsys):
    assert run(["--version"]) == 0
    assert __version__ in capsys.readouterr().out


@pytest.mark.parametrize("argv", [[], ["bogus"], ["pin", "--nope"], ["manifest", "build", "--fl", "x"], ["manifest"]])
def test_usage_errors(argv):
    assert run(argv) == 2
    assert CALLS == []


def test_missing_handler(capsys):
    assert run(["repo"]) == 2


def test_missing_register():
    assert cli.main([], modules=("x",), importer=lambda n: types.SimpleNamespace()) == 1


def test_import_error(capsys):
    def imp(n):
        raise ImportError("no module")
    assert cli.main(["pin"], modules=("x",), importer=imp) == 1
    assert "Traceback" not in capsys.readouterr().err
