"""Offline checks for distribution metadata and import-safe entry points."""

from __future__ import annotations

import importlib
from pathlib import Path
import subprocess
import sys
import tomllib
from typing import Any

import pytest


ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="module")
def config() -> dict[str, Any]:
    with (ROOT / "pyproject.toml").open("rb") as stream:
        return tomllib.load(stream)


def test_project_metadata(config: dict[str, Any]) -> None:
    project = config["project"]
    assert project["name"] == "tessera-hub"
    assert project["requires-python"] == ">=3.11"
    assert project["readme"] == "README.md"
    assert (ROOT / project["readme"]).is_file()
    package = importlib.import_module("modelhub_cli")
    assert package.__version__ == project["version"]


@pytest.mark.parametrize(
    "requirement",
    [
        "web3>=7,<8",
        "eth-account>=0.13.6,<0.14",
        "eth-abi>=5,<6",
        "eth-utils>=5,<6",
        "multiformats>=0.3.1,<0.4",
        "requests>=2.32,<3",
    ],
)
def test_runtime_dependencies(config: dict[str, Any], requirement: str) -> None:
    assert requirement in config["project"]["dependencies"]


def test_no_extra_runtime_dependencies(config: dict[str, Any]) -> None:
    assert len(config["project"]["dependencies"]) == 6


def test_build_and_test_dependencies(config: dict[str, Any]) -> None:
    assert config["build-system"]["build-backend"] == "setuptools.build_meta"
    assert "setuptools>=77" in config["build-system"]["requires"]
    assert "wheel" in config["build-system"]["requires"]
    assert config["project"]["optional-dependencies"]["test"] == [
        "pytest>=8", "build>=1.2"
    ]


@pytest.mark.parametrize("script", ["tessera", "modelhub", "modelhub-cli"])
def test_console_entry_points(config: dict[str, Any], script: str) -> None:
    assert config["project"]["scripts"][script] == "modelhub_cli.cli:main"


def test_package_discovery_and_resources(config: dict[str, Any]) -> None:
    setuptools = config["tool"]["setuptools"]
    assert setuptools["package-dir"] == {"": "src"}
    assert setuptools["include-package-data"] is False
    assert setuptools["packages"]["find"] == {
        "where": ["src"],
        "include": ["modelhub_cli", "modelhub_cli.*", "tessera"],
        "namespaces": False,
    }
    assert set(setuptools["package-data"]["modelhub_cli"]) == {
        "py.typed", "abis/*.json", "abis/SHA256SUMS", "js/*.mjs"
    }
    assert setuptools["package-data"]["tessera"] == ["py.typed"]
    assert (ROOT / "src/modelhub_cli/py.typed").is_file()
    assert (ROOT / "src/tessera/py.typed").is_file()


def test_project_urls_point_to_repository(config: dict[str, Any]) -> None:
    urls = config["project"]["urls"]
    assert all(u.startswith("https://github.com/khaed1/claude") for u in urls.values())


def test_pytest_paths(config: dict[str, Any]) -> None:
    pytest_config = config["tool"]["pytest"]["ini_options"]
    assert pytest_config["testpaths"] == ["tests"]
    assert pytest_config["pythonpath"] == ["src"]
    assert "no:cacheprovider" in pytest_config["addopts"]


def run_isolated(code: str) -> subprocess.CompletedProcess[str]:
    """Exercise imports in a fresh interpreter without site configuration."""
    return subprocess.run(
        [sys.executable, "-I", "-S", "-B", "-c",
         f"import sys; sys.path.insert(0, {str(ROOT / 'src')!r});\n{code}"],
        capture_output=True,
        text=True,
        check=False,
        timeout=15,
    )


@pytest.mark.parametrize(
    "module", ["modelhub_cli", "modelhub_cli.__main__", "tessera", "tessera.__main__"]
)
def test_imports_without_cli_or_runtime_dependencies(module: str) -> None:
    result = run_isolated(f"""
class BlockRuntimeImports:
    def find_spec(self, fullname, path=None, target=None):
        if fullname.split('.')[0] in {{
            'web3', 'eth_account', 'eth_abi', 'eth_utils',
            'multiformats', 'requests'
        }} or fullname == 'modelhub_cli.cli':
            raise AssertionError('Unexpected import: ' + fullname)
sys.meta_path.insert(0, BlockRuntimeImports())
import importlib
importlib.import_module({module!r})
""")
    assert result.returncode == 0, result.stderr
    assert result.stdout == ""
    assert result.stderr == ""


def test_module_invocation_delegates_to_cli() -> None:
    result = run_isolated("""
import runpy
from types import ModuleType
fake_cli = ModuleType('modelhub_cli.cli')
def main():
    print('CLI main called')
    return 23
fake_cli.main = main
sys.modules['modelhub_cli.cli'] = fake_cli
runpy.run_module('modelhub_cli', run_name='__main__')
""")
    assert result.returncode == 23, result.stderr
    assert result.stdout == "CLI main called\n"
    assert result.stderr == ""


def test_tessera_reexports_version_and_submodules() -> None:
    result = run_isolated("""
import tessera, modelhub_cli
assert tessera.__version__ == modelhub_cli.__version__
import modelhub_cli.abi as v
assert tessera.abi is v
from tessera import abi
assert abi is v
try:
    tessera.nonexistent
except AttributeError:
    pass
else:
    raise SystemExit('expected AttributeError')
print('ok')
""")
    assert result.returncode == 0, result.stderr
    assert result.stdout == "ok\n"


def test_tessera_module_invocation_delegates_to_cli() -> None:
    result = run_isolated("""
import runpy
from types import ModuleType
fake_cli = ModuleType('modelhub_cli.cli')
fake_cli.main = lambda: 29
sys.modules['modelhub_cli.cli'] = fake_cli
runpy.run_module('tessera', run_name='__main__')
""")
    assert result.returncode == 29, result.stderr


def test_license_is_apache(config: dict[str, Any]) -> None:
    assert config["project"]["license"] == "Apache-2.0"
    assert config["project"]["license-files"] == ["LICENSE"]
