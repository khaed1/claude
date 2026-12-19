# Registry commands: `repo create` and `commit push`

These commands write to the `ModelRegistry` contract on Ethereum Sepolia
(chainId 11155111, default address pinned in the CLI, overridable with
`--registry`). The ABI is the one published at 26d45bc. Both commands
default to a dry run. Nothing is sent unless `--send` is given.

Implementation: `src/modelhub_cli/registry.py`. Tests: `tests/test_registry.py`.

## Repo create

```sh
modelhub repo create --slug acme/base-model --relation BASE
modelhub repo create --slug acme/base-model-q4 --relation QUANTIZED \
    --base-repo-id 0x73476c987d7c524fefe4d52e5c53e07141888994c81e339e494278847656548d
```

| Option | Meaning |
| --- | --- |
| `--slug SLUG` | Required. 3–96 bytes of `a-z 0-9 - _ . /`, starting and ending with `a-z` or `0-9`. Checked by `validation.validate_slug`. |
| `--relation` | Required. One of `BASE`, `FINETUNE`, `QUANTIZED`, `ADAPTER`, `MERGE`. Sent as the uint8 enum value 0–4 in that order. |
| `--base-repo-id HEX` | `bytes32` of the parent repo. Required for derivatives, forbidden for `BASE`. |

Relation rules:

- `BASE`: the base is encoded as 32 zero bytes. An explicit all-zero
  `--base-repo-id` is accepted. A nonzero base is refused.
- `FINETUNE`, `QUANTIZED`, `ADAPTER`, `MERGE`: `--base-repo-id` is required
  and must be nonzero. A missing or zero base is refused.
- With `--send` and a nonzero base, the CLI calls `repoExists(base)` first.
  If the base does not exist, nothing is sent.

On success the JSON result is the submit result with one extra top-level
field, `repoId`. It is `keccak256(UTF-8 slug)`. For example,
`acme/base-model` gives
`0x73476c987d7c524fefe4d52e5c53e07141888994c81e339e494278847656548d`.

## Commit push

Direct (EOA transaction, the default):

```sh
modelhub commit push --repo-id 0x<bytes32> --parent-hash 0x<bytes32> \
    --manifest-cid bafkrei... [--changelog-uri ipfs://...] [--send]
```

Signed (EIP-712 `pushCommitBySig`):

```sh
modelhub commit push --repo-id 0x<bytes32> --parent-hash 0x<bytes32> \
    --manifest-cid bafkrei... --via-eip712 [--signer 0x<address>] \
    [--deadline 1900000000] [--send]
```

| Option | Direct | `--via-eip712` |
| --- | --- | --- |
| `--repo-id HEX` | required, nonzero `bytes32` | same |
| `--parent-hash HEX` | required `bytes32` | same |
| `--manifest-cid CID` | required, see below | same |
| `--changelog-uri URI` | optional, default empty, at most 256 UTF-8 bytes | same |
| `--signer ADDRESS` | **refused** (signature-only) | optional EIP-712 signer, checksummed |
| `--deadline UNIX_SECONDS` | **refused** (signature-only) | optional, positive and below 2**256 |

Direct `pushCommit(repoId, parentHash, manifestCID, changelogURI)` with
`--send`:

1. `repoExists(repoId)` must be true.
2. `headOf(repoId)` is compared with `--parent-hash`:
   - No commits yet (head is zero): the parent must be zero.
   - Otherwise the parent must equal the head. Anything else is a stale
     parent and is refused.

Dry-run skips both reads, so a preview works offline.

The signed path hands the four validated values to
`eip712.push_by_sig(args, repo_id, parent_hash, manifest_cid, changelog_uri)`.
That function does its own chain checks. The registry does not read chain
state on this path. `--send` without `--deadline` prints a warning on stderr.

## Accepted manifest CIDs

`manifestCID` is checked before any RPC call or signature. Accepted values:

- a bare CIDv0 (`Qm…`, 46 characters) or CIDv1 (multibase base32, base58btc,
  base36, base16 or base64url) with an immutable codec (`dag-pb`, `raw`,
  `dag-cbor`, `dag-json`) and a complete hash (`sha2-256`, `sha2-512`,
  `sha3-256`, `sha3-512`, `blake2b-256`, `blake3`);
- `ipfs://<cid>` with the same CID rules;
- a bare 43-character Arweave transaction id, or `ar://<txid>`.

Refused: `ipns://`, `http(s)://`, paths, `?`, `#`, whitespace, non-ASCII,
identity or truncated multihashes, non-canonical encodings, and anything over
128 bytes.

## Output and errors

- Stdout: one JSON object. Warnings go to stderr.
- User errors raise `ValueError`. The CLI reports them and exits nonzero.
- Parsing uses `allow_abbrev=False`. Subcommands are required.

## Tests

```sh
python -m pytest tests/test_registry.py -q
```

The tests use a fake `chain` module and a fake `eip712` module, injected
through `sys.modules`. They cover the ABI selectors and the `repoId`, the
relation rules, the CID and changelog limits, stale and first parents,
`--send` gating, signature routing, and argparse behaviour.

## Integration gaps

- `chain.py`, `eip712.py`, `cli.py` and the ABI loader are written by other
  items. Until they land, `registry.register` cannot be imported for real
  use. The tests do not need them.
- `chain.add_options(leaf, write=True)` must add `--rpc-url`, `--registry`,
  `--adapter`, `--staking`, `--from` (dest `sender`), and a mutually exclusive
  `--dry-run` / `--send` pair with `send` defaulting to False.
- The function names `repoExists` and `headOf` are the ones this item uses.
  They must match the 26d45bc ABI once it is loaded.
