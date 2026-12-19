# Release check

`checks/test_release.py` is a repeatable, offline distribution check for
`modelhub-cli`. It is **not** collected by a plain `python -m pytest`
(`testpaths = ["tests"]`). Run it explicitly after the wave's sources are merged.

## What it does

1. Copies the merged sources (`pyproject.toml`, `README.md`, `src/`, `tests/`,
   plus licence/`MANIFEST.in`/`setup.cfg` if present) into a clean temporary
   directory. Caches, `build/`, `dist/`, `*.egg-info` and `test/scratch/` are left out.
2. Builds the sdist and wheel with `python -m build --no-isolation`.
3. Inspects both archives: metadata (`Name`, `Version`, `Requires-Python >=3.11`,
   the six runtime requirements, `Typing :: Typed`), `entry_points.txt`
   (`modelhub` and `modelhub-cli` → `modelhub_cli.cli:main`), `py.typed`,
   `validation.py`, `abi.py`, `manifest.py`, `chain.py`, `eip712.py`, `cli.py`,
   `abis/SHA256SUMS` and the three ABI JSON arrays.
4. Installs the wheel with `pip install --no-index --no-deps --target <tmp>`.
   It then runs the installed package from a temporary working directory, with
   a minimal environment (temporary `HOME`/`XDG_*`, no inherited `PYTHONPATH`,
   no RPC or key variables). A `sitecustomize` network guard is also loaded.
   Any socket connect or DNS lookup fails, and the attempt fails the test.
5. Pins the ABIs (published 26d45bc of
   `identity-md-launches/launch-3792-deploy-goal-s-three-contracts`):

   | file | bytes | sha256 |
   |---|---|---|
   | ModelRegistry.json | 24033 | abd4a4bc3fec791c6230877c01e99605e0ae51de211f05724279f2ec05e97481 |
   | AgentReputationAdapter.json | 14614 | a330c2e492b3289a882d3574c3e6111aad142b3e1bf75fefeccbe9fc8a81b162 |
   | SecurityStaking.json | 43555 | d2f0c7273f4802dfd99d1c5e55d3007b2a1be886f2c1035aa06a1e705e669be8 |

   It also checks that `SHA256SUMS` agrees, and that
   `modelhub_cli.abi.load_abi(name)` (name without `.json`) returns each file's
   array.
6. Smoke flow through the actual parser (`python -m modelhub_cli`):
   - `--help` via `modelhub`, `modelhub-cli` and `python -m modelhub_cli`.
   - `manifest build DIR --out PATH --slug acme/test`, using a tiny `.gguf` and
     a `README.md`. The manifest must contain `modelhub.manifest/1`, the slug,
     and the shard's SHA-256 and size.
   - `manifest verify PATH DIR` passes. It must fail and name the shard when a
     byte is flipped, and fail with "missing" when the shard is removed. The
     files are restored and verify passes again.
   - `pin PATH --provider dry-run --readme FILE` returns JSON with
     `manifestCID`. The installed `validation.validate_manifest_cid` must
     accept it.
   - `commit push --repo-id ID --parent-hash HASH --manifest-cid CID --dry-run`
     must refuse `ipns://` and `http(s)://` values (exit ≠ 0, message mentions
     "mutable"). With the pinned CID it must return `sent=false` and calldata
     starting `0xf17cad3f` (pushCommit) that contains the arguments.
   - `repo create --slug acme/base-model --relation BASE --dry-run` must return
     `sent=false` and data starting `0x13a1dff0` (createRepo) containing the
     slug.
   - `staking stake-with-terms --commit-hash H --token A --amount 10
     --expected-terms-hash H --dry-run` must fail, name `--force-v1-staking`,
     and produce no `stakeWithTerms` calldata.

CLI JSON keys (`manifestCID`, `sent`, `data`) are looked up anywhere in the
JSON document printed on stdout.

## Foundation vs integration tests

- `test_foundation_*` (4 tests) need only the packaging foundation. They use no
  fakes and pass on the current trunk.
- `test_integration_*` (9 tests) need the peer modules and the ABIs. They
  **fail** (never skip) until those are merged.

## Setup

Python 3.11+, with runtime, test and build tools already installed (the check
downloads nothing):

```sh
python3 -m venv test/scratch/venv
. test/scratch/venv/bin/activate
python -m pip install -e '.[test]'   # pytest, build, runtime deps
python -m pip install 'setuptools>=69' wheel   # needed by --no-isolation
```

## Run

```sh
python -m pytest                                   # unit tests (tests/)
python -m pytest checks/test_release.py            # full release check
python -m pytest checks/test_release.py -k foundation   # foundation only
```

`MODELHUB_RELEASE_SOURCE=/path/to/tree` checks another source tree instead of
this repository.
