"""Offline release check for the assembled ``tessera-hub`` distribution (formerly ``modelhub-cli``).

Run explicitly after the wave is merged::

    python -m pytest checks/test_release.py

The check copies the merged sources into a clean temporary directory, builds
the sdist and wheel with ``python -m build --no-isolation``, inspects both
archives, installs the wheel into a temporary ``--target`` with
``pip --no-index --no-deps`` and drives the *installed* package (console
scripts and ``python -m modelhub_cli``) from outside ``src/`` with networking
disabled. No downloads happen: build tools, runtime and test dependencies must
already be installed in the interpreter running pytest.

Tests named ``test_foundation_*`` only need the packaging foundation
(``pyproject.toml``, ``__init__``/``__main__``/``py.typed``) and use no fakes.
Tests named ``test_integration_*`` need every peer module (``abi.py``,
``manifest.py``, ``chain.py``, ``eip712.py``, ``cli.py``) and the pinned ABIs;
they fail, never skip, until those are merged.

``MODELHUB_RELEASE_SOURCE`` may point at another source tree to check
(default: the repository containing this file).
"""

from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
import textwrap
from typing import Any, Iterator
import zipfile

import pytest

ROOT = Path(os.environ.get("MODELHUB_RELEASE_SOURCE") or Path(__file__).resolve().parents[1])
PACKAGE = "modelhub_cli"
DIST_NAME = "tessera_hub"
SCRIPTS = ("tessera", "modelhub", "modelhub-cli")
RUNTIME_REQUIREMENTS = (
    "web3<8,>=7",
    "eth-account<0.14,>=0.13.6",
    "eth-abi<6,>=5",
    "eth-utils<6,>=5",
    "multiformats<0.4,>=0.3.1",
    "requests<3,>=2.32",
)
FOUNDATION_FILES = ("__init__.py", "__main__.py", "py.typed", "validation.py")
FEATURE_MODULES = ("abi.py", "manifest.py", "chain.py", "eip712.py", "cli.py")
# Published 26d45bc ABIs of launch-3792-deploy-goal-s-three-contracts.
ABI_PINS: dict[str, tuple[int, str]] = {
    "ModelRegistry.json": (
        24033, "abd4a4bc3fec791c6230877c01e99605e0ae51de211f05724279f2ec05e97481"),
    "AgentReputationAdapter.json": (
        14614, "a330c2e492b3289a882d3574c3e6111aad142b3e1bf75fefeccbe9fc8a81b162"),
    "SecurityStaking.json": (
        43555, "d2f0c7273f4802dfd99d1c5e55d3007b2a1be886f2c1035aa06a1e705e669be8"),
}
# Selectors derived from the pinned ModelRegistry ABI.
CREATE_REPO_SELECTOR = "0x13a1dff0"  # createRepo(string,bytes32,uint8)
PUSH_COMMIT_SELECTOR = "0xf17cad3f"  # pushCommit(bytes32,bytes32,string,string)

# Valid, non-secret fixture values for dry-run encoding only.
REPO_ID = "0x" + "1f" * 32
PARENT_HASH = "0x" + "2e" * 32
COMMIT_HASH = "0x" + "3d" * 32
TERMS_HASH = "0x" + "4c" * 32
TOKEN = "0x" + "5b" * 20
MUTABLE_IDS = (
    "ipns://k51qzi5uqu5dlvj2baxnqndepeb86cbk3ng7n3i46uzyxzyqj2xjonzllnv0v8",
    "https://example.org/manifest.json",
    "http://example.org/manifest.json",
)
NET_MARKER = "MODELHUB-RELEASE-CHECK: network access attempted"

SOURCE_ITEMS = ("pyproject.toml", "README.md", "LICENSE", "LICENSE.txt",
                "MANIFEST.in", "setup.cfg", "src", "tests")
IGNORED = shutil.ignore_patterns("__pycache__", "*.pyc", "*.egg-info",
                                 "build", "dist", ".pytest_cache")

NETWORK_GUARD = textwrap.dedent(f"""
    import socket as _socket

    def _blocked(*args, **kwargs):
        import sys
        sys.stderr.write({NET_MARKER!r} + "\\n")
        raise OSError({NET_MARKER!r})

    _socket.socket.connect = _blocked
    _socket.socket.connect_ex = _blocked
    _socket.socket.sendto = _blocked
    _socket.create_connection = _blocked
    _socket.getaddrinfo = _blocked
""")


# --------------------------------------------------------------------- helpers
def _clean_env(home: Path, pythonpath: list[Path] | None = None) -> dict[str, str]:
    env = {
        "PATH": os.environ.get("PATH", "/usr/bin:/bin"),
        "HOME": str(home),
        "XDG_CONFIG_HOME": str(home / ".config"),
        "XDG_CACHE_HOME": str(home / ".cache"),
        "TMPDIR": str(home),
        "LANG": "C.UTF-8",
        "LC_ALL": "C.UTF-8",
        "PYTHONDONTWRITEBYTECODE": "1",
        "PYTHONIOENCODING": "utf-8",
        "PIP_NO_INDEX": "1",
        "PIP_NO_INPUT": "1",
        "PIP_DISABLE_PIP_VERSION_CHECK": "1",
        "PIP_CONFIG_FILE": os.devnull,
        "NO_PROXY": "*",
    }
    if pythonpath:
        env["PYTHONPATH"] = os.pathsep.join(str(p) for p in pythonpath)
    return env


def _run(cmd: list[str], cwd: Path, env: dict[str, str],
         timeout: int = 120) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, cwd=cwd, env=env, capture_output=True,
                          text=True, check=False, timeout=timeout)


def _find(obj: Any, key: str) -> Iterator[Any]:
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k == key:
                yield v
            yield from _find(v, key)
    elif isinstance(obj, list):
        for item in obj:
            yield from _find(item, key)


def _strings(obj: Any) -> Iterator[str]:
    if isinstance(obj, str):
        yield obj
    elif isinstance(obj, dict):
        for k, v in obj.items():
            yield k
            yield from _strings(v)
    elif isinstance(obj, list):
        for item in obj:
            yield from _strings(item)


def _one(obj: Any, key: str) -> Any:
    found = list(_find(obj, key))
    assert found, f"no {key!r} in CLI JSON output: {obj!r}"
    return found[0]


def _json_out(result: subprocess.CompletedProcess[str]) -> Any:
    try:
        return json.loads(result.stdout)
    except json.JSONDecodeError as exc:  # pragma: no cover - failure path
        raise AssertionError(
            f"stdout is not JSON ({exc}):\n{result.stdout}\nstderr:\n{result.stderr}"
        ) from exc


# -------------------------------------------------------------------- fixtures
@pytest.fixture(scope="module")
def work(tmp_path_factory: pytest.TempPathFactory) -> Path:
    return tmp_path_factory.mktemp("modelhub-release")


@pytest.fixture(scope="module")
def dists(work: Path) -> dict[str, Path]:
    """Build sdist + wheel from a clean copy of the merged sources."""
    assert (ROOT / "pyproject.toml").is_file(), f"no pyproject.toml in {ROOT}"
    copy = work / "source"
    copy.mkdir()
    for name in SOURCE_ITEMS:
        src = ROOT / name
        if src.is_dir():
            shutil.copytree(src, copy / name, ignore=IGNORED)
        elif src.is_file():
            shutil.copy2(src, copy / name)
    outdir = work / "dist"
    home = work / "home-build"
    home.mkdir()
    env = _clean_env(home)
    result = _run([sys.executable, "-m", "build", "--no-isolation",
                   "--outdir", str(outdir), str(copy)], cwd=work, env=env, timeout=300)
    assert result.returncode == 0, f"build failed:\n{result.stdout}\n{result.stderr}"
    wheels = sorted(outdir.glob("*.whl"))
    sdists = sorted(outdir.glob("*.tar.gz"))
    assert len(wheels) == 1 and len(sdists) == 1, sorted(outdir.iterdir())
    return {"wheel": wheels[0], "sdist": sdists[0], "source": copy}


@pytest.fixture(scope="module")
def project(dists: dict[str, Path]) -> dict[str, Any]:
    import tomllib
    with (dists["source"] / "pyproject.toml").open("rb") as stream:
        return tomllib.load(stream)["project"]


@pytest.fixture(scope="module")
def wheel_names(dists: dict[str, Path]) -> set[str]:
    with zipfile.ZipFile(dists["wheel"]) as zf:
        return set(zf.namelist())


@pytest.fixture(scope="module")
def sdist_names(dists: dict[str, Path]) -> set[str]:
    with tarfile.open(dists["sdist"]) as tf:
        names = tf.getnames()
    roots = {n.split("/", 1)[0] for n in names}
    assert len(roots) == 1, roots
    return {n.split("/", 1)[1] for n in names if "/" in n}


@pytest.fixture(scope="module")
def installed(work: Path, dists: dict[str, Path]) -> dict[str, Path]:
    """Install the wheel into an isolated target with no index and no deps."""
    target = work / "target"
    home = work / "home"
    home.mkdir()
    guard = work / "guard"
    guard.mkdir()
    (guard / "sitecustomize.py").write_text(NETWORK_GUARD, encoding="utf-8")
    result = _run([sys.executable, "-m", "pip", "install", "--no-index", "--no-deps",
                   "--no-compile", "--target", str(target), str(dists["wheel"])],
                  cwd=work, env=_clean_env(home))
    assert result.returncode == 0, f"pip failed:\n{result.stdout}\n{result.stderr}"
    run_dir = work / "run"
    run_dir.mkdir()
    return {"target": target, "home": home, "guard": guard, "cwd": run_dir}


def _env(inst: dict[str, Path]) -> dict[str, str]:
    return _clean_env(inst["home"], [inst["guard"], inst["target"]])


def _py(inst: dict[str, Path], code: str) -> subprocess.CompletedProcess[str]:
    return _run([sys.executable, "-c", code], cwd=inst["cwd"], env=_env(inst))


def _cli(inst: dict[str, Path], *args: str) -> subprocess.CompletedProcess[str]:
    result = _run([sys.executable, "-m", PACKAGE, *args], cwd=inst["cwd"], env=_env(inst))
    assert NET_MARKER not in result.stderr, f"network access attempted: {args}"
    return result


# ------------------------------------------------- foundation (runnable now)
def test_foundation_wheel_metadata(project: dict[str, Any], wheel_names: set[str],
                                   dists: dict[str, Path]) -> None:
    version = project["version"]
    assert dists["wheel"].name == f"{DIST_NAME}-{version}-py3-none-any.whl"
    dist_info = f"{DIST_NAME}-{version}.dist-info"
    with zipfile.ZipFile(dists["wheel"]) as zf:
        metadata = zf.read(f"{dist_info}/METADATA").decode("utf-8")
    headers = [line for line in metadata.split("\n\n", 1)[0].splitlines()]
    assert "Name: tessera-hub" in headers
    assert f"Version: {version}" in headers
    assert "Requires-Python: >=3.11" in headers
    requires = {h.split(": ", 1)[1] for h in headers if h.startswith("Requires-Dist: ")}
    base = {r for r in requires if "extra ==" not in r}
    assert base == set(RUNTIME_REQUIREMENTS)
    assert "Classifier: Typing :: Typed" in headers
    for name in FOUNDATION_FILES:
        assert f"{PACKAGE}/{name}" in wheel_names, name
    assert not any(n.startswith(("tests/", "test/", "checks/")) for n in wheel_names)


def test_foundation_wheel_entry_points(project: dict[str, Any],
                                       dists: dict[str, Path]) -> None:
    dist_info = f"{DIST_NAME}-{project['version']}.dist-info"
    with zipfile.ZipFile(dists["wheel"]) as zf:
        text = zf.read(f"{dist_info}/entry_points.txt").decode("utf-8")
    lines = [line.replace(" ", "") for line in text.splitlines() if line.strip()]
    assert lines[0] == "[console_scripts]"
    for script in SCRIPTS:
        assert f"{script}=modelhub_cli.cli:main" in lines


def test_foundation_sdist_contents(sdist_names: set[str]) -> None:
    for name in ("pyproject.toml", "README.md", "PKG-INFO"):
        assert name in sdist_names, name
    for name in FOUNDATION_FILES:
        assert f"src/{PACKAGE}/{name}" in sdist_names, name
    assert not any(n.startswith(("test/scratch", ".git/")) for n in sdist_names)


def test_foundation_install_target(installed: dict[str, Path]) -> None:
    target = installed["target"]
    for script in SCRIPTS:
        assert (target / "bin" / script).is_file(), script
    result = _py(installed, "import json, modelhub_cli as m; "
                 "print(json.dumps([m.__file__, m.__version__]))")
    assert result.returncode == 0, result.stderr
    location, version = json.loads(result.stdout)
    assert Path(location).resolve().is_relative_to(target.resolve())
    assert not Path(location).resolve().is_relative_to(ROOT.resolve())
    assert version
    assert (Path(location).parent / "py.typed").is_file()


# ------------------------------------- integration (needs merged peer files)
def test_integration_archives_contain_features_and_abis(
        wheel_names: set[str], sdist_names: set[str]) -> None:
    for name in (*FEATURE_MODULES, "abis/SHA256SUMS", *(f"abis/{a}" for a in ABI_PINS)):
        assert f"{PACKAGE}/{name}" in wheel_names, f"wheel lacks {name}"
        assert f"src/{PACKAGE}/{name}" in sdist_names, f"sdist lacks {name}"


def test_integration_installed_abis_match_pins(installed: dict[str, Path]) -> None:
    abis = installed["target"] / PACKAGE / "abis"
    sums: dict[str, str] = {}
    for line in (abis / "SHA256SUMS").read_text(encoding="utf-8").splitlines():
        if line.strip():
            digest, name = line.split(maxsplit=1)
            sums[name.lstrip("*")] = digest
    assert set(ABI_PINS) <= set(sums), sums
    for name, (size, digest) in ABI_PINS.items():
        data = (abis / name).read_bytes()
        assert len(data) == size, name
        assert hashlib.sha256(data).hexdigest() == digest, name
        assert sums[name] == digest, name
        parsed = json.loads(data)
        assert isinstance(parsed, list) and parsed, name


def test_integration_load_abi(installed: dict[str, Path]) -> None:
    names = [n.removesuffix(".json") for n in ABI_PINS]
    result = _py(installed, textwrap.dedent(f"""
        import json
        from modelhub_cli.abi import load_abi
        print(json.dumps({{n: list(load_abi(n)) for n in {names!r}}}))
    """))
    assert result.returncode == 0, result.stderr
    loaded = json.loads(result.stdout)
    abis = installed["target"] / PACKAGE / "abis"
    for name in names:
        assert loaded[name] == json.loads((abis / f"{name}.json").read_bytes()), name
    registry = {e.get("name") for e in loaded["ModelRegistry"] if e.get("type") == "function"}
    assert {"createRepo", "pushCommit", "pushCommitBySig"} <= registry


@pytest.mark.parametrize("how", ["tessera", "modelhub", "modelhub-cli", "-m"])
def test_integration_entry_points_help(installed: dict[str, Path], how: str) -> None:
    if how == "-m":
        cmd = [sys.executable, "-m", PACKAGE, "--help"]
    else:
        cmd = [str(installed["target"] / "bin" / how), "--help"]
    result = _run(cmd, cwd=installed["cwd"], env=_env(installed))
    assert result.returncode == 0, result.stderr
    assert "usage" in result.stdout.lower()
    for command in ("manifest", "pin", "repo", "commit", "attest", "benchmark", "staking"):
        assert command in result.stdout, command
    assert NET_MARKER not in result.stderr


def test_integration_manifest_pin_and_commit_flow(installed: dict[str, Path],
                                                  work: Path) -> None:
    model = work / "model"
    model.mkdir()
    gguf = model / "tiny.Q4_K_M.gguf"
    gguf_bytes = b"GGUF\x03\x00\x00\x00" + bytes(range(256)) * 4
    gguf.write_bytes(gguf_bytes)
    readme = model / "README.md"
    readme.write_text("# acme/test\n\nTiny release-check model.\n", encoding="utf-8")
    manifest = work / "out" / "manifest.json"
    manifest.parent.mkdir()

    built = _cli(installed, "manifest", "build", str(model), "--out", str(manifest),
                 "--slug", "acme/test")
    assert built.returncode == 0, built.stderr
    doc = json.loads(manifest.read_text(encoding="utf-8"))
    strings = list(_strings(doc))
    assert "modelhub.manifest/1" in strings
    assert "acme/test" in strings
    digest = hashlib.sha256(gguf_bytes).hexdigest()
    assert any(digest in s for s in strings), "gguf sha256 missing from manifest"
    assert len(gguf_bytes) in list(_find(doc, "sizeBytes")), "gguf sizeBytes missing"

    ok = _cli(installed, "manifest", "verify", str(manifest), str(model))
    assert ok.returncode == 0, ok.stdout + ok.stderr

    # Tamper: same size, one flipped byte.
    gguf.write_bytes(gguf_bytes[:-1] + bytes([gguf_bytes[-1] ^ 0xFF]))
    try:
        bad = _cli(installed, "manifest", "verify", str(manifest), str(model))
        assert bad.returncode != 0, bad.stdout
        assert gguf.name in bad.stdout + bad.stderr
    finally:
        gguf.write_bytes(gguf_bytes)
    # Missing shard.
    gguf.rename(work / "moved.gguf")
    try:
        gone = _cli(installed, "manifest", "verify", str(manifest), str(model))
        assert gone.returncode != 0, gone.stdout
        out = (gone.stdout + gone.stderr).lower()
        assert gguf.name.lower() in out and "missing" in out
    finally:
        (work / "moved.gguf").rename(gguf)
    again = _cli(installed, "manifest", "verify", str(manifest), str(model))
    assert again.returncode == 0, again.stdout + again.stderr

    pinned = _cli(installed, "pin", str(manifest), "--provider", "dry-run",
                  "--readme", str(readme))
    assert pinned.returncode == 0, pinned.stderr
    cid = _one(_json_out(pinned), "manifestCID")
    check = _py(installed, "import sys; from modelhub_cli.validation import "
                f"validate_manifest_cid as v; print(v({cid!r}))")
    assert check.returncode == 0, check.stderr
    assert check.stdout.strip() == cid

    for mutable in MUTABLE_IDS:
        refused = _cli(installed, "commit", "push", "--repo-id", REPO_ID,
                       "--parent-hash", PARENT_HASH, "--manifest-cid", mutable,
                       "--dry-run")
        assert refused.returncode != 0, refused.stdout
        assert "mutable" in (refused.stdout + refused.stderr).lower(), mutable

    pushed = _cli(installed, "commit", "push", "--repo-id", REPO_ID,
                  "--parent-hash", PARENT_HASH, "--manifest-cid", cid, "--dry-run")
    assert pushed.returncode == 0, pushed.stderr
    out = _json_out(pushed)
    assert _one(out, "sent") is False
    data = _one(out, "data").lower()
    assert data.startswith(PUSH_COMMIT_SELECTOR)
    assert REPO_ID[2:] in data and PARENT_HASH[2:] in data
    assert cid.encode("ascii").hex() in data


def test_integration_repo_create_dry_run(installed: dict[str, Path]) -> None:
    result = _cli(installed, "repo", "create", "--slug", "acme/base-model",
                  "--relation", "BASE", "--dry-run")
    assert result.returncode == 0, result.stderr
    out = _json_out(result)
    assert _one(out, "sent") is False
    data = _one(out, "data").lower()
    assert data.startswith(CREATE_REPO_SELECTOR)
    assert b"acme/base-model".hex() in data


def test_integration_staking_write_requires_force(installed: dict[str, Path]) -> None:
    result = _cli(installed, "staking", "stake-with-terms", "--commit-hash", COMMIT_HASH,
                  "--token", TOKEN, "--amount", "10", "--expected-terms-hash",
                  TERMS_HASH, "--dry-run")
    assert result.returncode != 0, result.stdout
    assert "--force-v1-staking" in result.stdout + result.stderr
    # No stakeWithTerms(bytes32,address,uint256,bytes32) calldata is produced.
    assert "3d043ac6" not in (result.stdout + result.stderr).lower()
