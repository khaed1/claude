# Tessera

**Open models, held by everyone.**

Tessera is a decentralized, non-KYC hub for AI models. Each model version is
recorded on a public registry (Ethereum Sepolia testnet today), and the files
are kept in many places at once: HTTPS mirrors, Filecoin storage providers,
IPFS and BitTorrent. The `tessera` command downloads a model from whichever
source works and checks every file against the fingerprint in the registry
record, so no single server has to be trusted.

Python 3.11 or newer.

## Quickstart

```sh
pip install tessera-hub

tessera pull HuggingFaceTB/SmolLM2-135M-Instruct
tessera verify ~/tessera/models/archive/huggingfacetb/smollm2-135m-instruct
```

`pull` prints where each file came from and saves to
`~/tessera/models/<name>` (change it with `--out DIR`). If a mirror sends a
copy that doesn't match, it says so, drops that mirror and uses the next one.
Stop it at any time; running the same command again resumes.

```text
archive/huggingfacetb/smollm2-135m-instruct version 1 (latest)
build main (safetensors): 15 files, 272.6 MB
manifest from gateway.pinata.cloud (hash checked)
[1/15] model.safetensors  269.1 MB  from Filecoin provider calib.ezpdpz.net  49.5s 5.4 MB/s  ok
...
done: 15 of 15 files match the registry record (272.6 MB, 272.6 MB downloaded in 57.7s)
```

More:

```sh
tessera pull timm/resnet18.a1_in1k@v1 --out ./resnet18   # a specific version
tessera pull NAME --build gguf-q4_k_m                    # one build of a model
tessera pull NAME --json                                 # machine-readable result
tessera verify ./resnet18 --proof                        # version id, manifest, block, signer
tessera --help
```

Names are matched without regard to case. Models mirrored from Hugging Face
live under `archive/`, and `pull` looks there too.
Full reference: [docs/pull.md](https://github.com/khaed1/claude/blob/main/modelhub-cli/docs/pull.md).

## Commands

| Group | Commands |
|---|---|
| Download | `pull`, `verify` |
| Publish | `manifest build/verify`, `torrent create`, `filecoin upload`, `pin`, `repo create`, `commit push` |
| Archive | `hf import` |
| Advanced | `attest`, `benchmark`, `staking` |
| Coming soon | `init`, `publish` (one step for the publish commands), `mirror hf:OWNER/NAME`, `seed` |

`pull` and `verify` only read. They need no wallet and no keys.

The old command names `modelhub` and `modelhub-cli`, and `import modelhub_cli`,
still work. `import tessera` gives the same code.

## Exit codes

`0` success, `1` error, `2` usage error, `130` interrupted. `pull`/`verify` add:
`3` model, version or build not found, `4` manifest unavailable or invalid,
`5` download incomplete (run again to resume), `6` local files missing or
different, `7` registry unreachable. Other commands may return their own status.

## Publishing (advanced)

The publish commands are expert tools. A one-step `tessera publish` is coming.

```sh
tessera hf import Owner/Model --download --out-dir ./my-model --manifest-out manifest.json
tessera manifest build ./my-model --out manifest.json --slug acme/base-model --spec spec.json
tessera manifest verify manifest.json ./my-model
tessera torrent create manifest.json ./my-model --out-dir ./torrents --write-manifest manifest.bt.json
tessera filecoin upload manifest.json ./my-model   # preview; --send uploads to Filecoin
tessera pin manifest.json --provider dry-run --readme ./my-model/README.md
tessera repo create --slug acme/base-model --relation BASE
tessera staking status
```

- **Default is an unsigned preview.** Writes and uploads happen only with `--send`.
- `commit push --repo-id 0x... --parent-hash 0x... --manifest-cid <cid> --via-eip712`
  signs `pushCommitBySig`; it needs a wallet and live reads of nonce/epoch.
- Configuration: `--rpc-url`, `--from`, `--registry`, `--adapter`, `--staking`
  override `MODELHUB_RPC_URL`, `MODELHUB_FROM`, `MODELHUB_REGISTRY`,
  `MODELHUB_ADAPTER`, `MODELHUB_STAKING`.
- Before sending, the CLI checks chain ID 11155111 and that each target address
  has deployed code. Manifest CIDs must be immutable IPFS CIDs or Arweave ids.

> **WARNING: SecurityStaking v1 held pending v2 fixes (REL-01, same-commit voting, SS-02, SS-06).**
> Staking is read-only by default. The only writes allowed are `stakeWithTerms`
> and `commitChallengeInRound`, and only with both `--force-v1-staking` and `--send`.

Contracts on Sepolia (chain ID 11155111): ModelRegistry
`0x733e096be00cd6c20ef0ee06258f4bf48ff3324b`, AgentReputationAdapter
`0xfd79f7f9e45f8cdafa5950c000f3a83a83fac026`, SecurityStaking
`0xbdff2623234cc113f38011cffd5b0eb2c42a5ad5`.

## Develop

```sh
python3 -m venv .venv && . .venv/bin/activate
python -m pip install -e '.[test]'
python -m pytest
```

Tests run offline with fake registry, gateways, mirrors, RPC, wallet and
uploads; no private keys or RPC URLs are bundled.

## Documentation

All in [docs/](https://github.com/khaed1/claude/tree/main/modelhub-cli/docs):
[pull and verify](https://github.com/khaed1/claude/blob/main/modelhub-cli/docs/pull.md) ·
[manifest](https://github.com/khaed1/claude/blob/main/modelhub-cli/docs/manifest.md) ·
[torrent](https://github.com/khaed1/claude/blob/main/modelhub-cli/docs/torrent.md) ·
[filecoin](https://github.com/khaed1/claude/blob/main/modelhub-cli/docs/filecoin.md) ·
[pin](https://github.com/khaed1/claude/blob/main/modelhub-cli/docs/pin.md) ·
[hf](https://github.com/khaed1/claude/blob/main/modelhub-cli/docs/hf.md) ·
[registry](https://github.com/khaed1/claude/blob/main/modelhub-cli/docs/registry.md) ·
[eip712](https://github.com/khaed1/claude/blob/main/modelhub-cli/docs/eip712.md) ·
[adapter](https://github.com/khaed1/claude/blob/main/modelhub-cli/docs/adapter.md) ·
[staking](https://github.com/khaed1/claude/blob/main/modelhub-cli/docs/staking.md) ·
[chain](https://github.com/khaed1/claude/blob/main/modelhub-cli/docs/chain.md) ·
[abi](https://github.com/khaed1/claude/blob/main/modelhub-cli/docs/abi.md) ·
[release check](https://github.com/khaed1/claude/blob/main/modelhub-cli/docs/release.md) ·
[publishing to PyPI](https://github.com/khaed1/claude/blob/main/modelhub-cli/docs/release-pypi.md)
