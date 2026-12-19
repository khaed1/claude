# modelhub-cli

Python 3.11+ CLI for the non-KYC AI model hub on Ethereum Sepolia
(chain ID **11155111**): offline model manifests, storage pinning, and
ModelRegistry / AgentReputationAdapter / SecurityStaking commands using the
published `26d45bc` ABIs from
`identity-md-launches/launch-3792-deploy-goal-s-three-contracts`
(commit `26d45bc689fe20edbc608eb0ce85fbf14816e75d`).

> **WARNING: SecurityStaking v1 held pending v2 fixes (REL-01, same-commit voting, SS-02, SS-06).**
> Staking is read-only by default. The only writes allowed are `stakeWithTerms`
> and `commitChallengeInRound`, and only with both `--force-v1-staking` and `--send`.

## Install and test

```sh
python3 -m venv test/scratch/venv
. test/scratch/venv/bin/activate
python -m pip install -e '.[test]'
python -m pytest
```

Tests run offline with mocked RPC, wallet and uploads; no private keys or RPC
URLs are bundled.

## Entry points

`modelhub`, `modelhub-cli` and `python -m modelhub_cli` all call
`modelhub_cli.cli:main(argv=None) -> int`. `--help` and `--version` have no side
effects; option abbreviations are disabled. Exit codes: `0` success, `1` user or
I/O error (sanitized message on stderr, no traceback), `2` usage error, `130`
interrupted; any other value is the command's own status. Commands print JSON
to stdout and warnings to stderr.

## Sepolia workflow (offline examples)

```sh
modelhub hf import Owner/Model --download --out-dir ./my-model --manifest-out manifest.json   # archive from Hugging Face
modelhub manifest build ./my-model --out manifest.json --slug acme/base-model --spec spec.json
modelhub manifest verify manifest.json ./my-model
modelhub torrent create manifest.json ./my-model --out-dir ./torrents --write-manifest manifest.bt.json
modelhub filecoin upload manifest.json ./my-model   # preview; --send uploads to Filecoin
modelhub pin manifest.json --provider dry-run --readme ./my-model/README.md
modelhub repo create --slug acme/base-model --relation BASE
modelhub staking status
```

- **Default is an unsigned preview.** Writes and uploads happen only with `--send`
  (e.g. `pin ... --provider ipfs --send`, `commit push ... --send`).
- `commit push --repo-id 0x... --parent-hash 0x... --manifest-cid <cid> --via-eip712`
  signs `pushCommitBySig` (ModelRegistry v1 domain, nonce, deadline, epoch); it
  needs a wallet and live reads of nonce/epoch.
- Configuration: `--rpc-url`, `--from`, `--registry`, `--adapter`, `--staking`
  override `MODELHUB_RPC_URL`, `MODELHUB_FROM`, `MODELHUB_REGISTRY`,
  `MODELHUB_ADAPTER`, `MODELHUB_STAKING`.
- Before sending, the CLI checks chain ID 11155111 and that each target address
  has deployed code. Manifest CIDs must be immutable IPFS CIDs or Arweave tx ids;
  `ipns://`, `http(s)://` and other mutable references are refused.
- Forced staking: `staking stake-with-terms ... --force-v1-staking --send` and
  `staking commit-challenge-in-round ... --force-v1-staking --send` only.

Pinned addresses: ModelRegistry `0x733e096be00cd6c20ef0ee06258f4bf48ff3324b`,
AgentReputationAdapter `0xfd79f7f9e45f8cdafa5950c000f3a83a83fac026`,
SecurityStaking `0xbdff2623234cc113f38011cffd5b0eb2c42a5ad5`.

## Documentation

- [docs/abi.md](docs/abi.md)
- [docs/chain.md](docs/chain.md)
- [docs/manifest.md](docs/manifest.md)
- [docs/pin.md](docs/pin.md)
- [docs/torrent.md](docs/torrent.md)
- [docs/filecoin.md](docs/filecoin.md)
- [docs/hf.md](docs/hf.md)
- [docs/registry.md](docs/registry.md)
- [docs/eip712.md](docs/eip712.md)
- [docs/adapter.md](docs/adapter.md)
- [docs/staking.md](docs/staking.md)
- [docs/release.md](docs/release.md)
