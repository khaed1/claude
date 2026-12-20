# `tessera pull` and `tessera verify`

Both commands only read. They use no wallet, hold no keys and send no
transactions.

## `tessera pull NAME[@vN]`

```text
tessera pull NAME[@vN] [--build NAME] [--out DIR]
             [--source auto|https|filecoin|arweave|ipfs|bittorrent]
             [--gateway URL ...] [--rpc-url URL ...] [--registry ADDRESS] [--json]
```

What happens:

1. **Find the version on the registry.** `repoId = keccak256(NAME)`, then
   `headOf(repoId)` for the latest version, or `commitHashAt(repoId, N-1)` for
   `@vN` (`@v2` and `@2` both work). `getCommit` gives the manifest CID, the
   signer and the time.
   - Registry names are lower case only (the contract allows `a-z 0-9 - _ . /`),
     so `Qwen/Qwen3-8B` is looked up as `qwen/qwen3-8b`.
   - A name without `archive/` is also tried as `archive/<name>`, where models
     mirrored from Hugging Face live. The output says when this happened.
2. **Fetch the manifest** from IPFS gateways, in order: any `--gateway`, then
   `TESSERA_GATEWAYS` (comma list) or the built-in list (Pinata, Filebase,
   trustless-gateway.link, ipfs.io, dweb.link). Each block is fetched raw
   (`?format=raw`) and its hash is compared with the CID, so a gateway cannot
   change the manifest. A gateway that fails or serves different bytes is
   skipped. The manifest is then checked with the normal manifest rules. A
   README embedded by `tessera pin` must match its SHA-256 and is saved next
   to the files.
3. **Pick a build**: `--build NAME`, else the first build in the manifest.
4. **Download every file** of that build. For each file, sources are tried
   in this order:
   - `https`: plain HTTPS mirrors;
   - `filecoin`: a Filecoin storage provider's retrieval URL (an `https`
     source whose URL holds one of the file's Filecoin PieceCIDs);
   - `arweave`: through arweave.net;
   - `ipfs`: the file's CID through each gateway.

   `--source KIND` uses only that kind. BitTorrent (magnet) sources are not
   used: the package has no BitTorrent client. `--json` lists the magnet links
   under `unusedSources` for use in any torrent client.

   The SHA-256 is computed while the data arrives. If a source sends more
   bytes than the manifest lists, or the finished copy does not match, that
   source is dropped for this file and the next one is used. The output says
   so plainly:

   ```text
   mirror m1.example served a copy of model.safetensors that doesn't match; used Filecoin provider sp2.example instead
   ```

   Data goes to `<file>.part`. If the connection drops, the same source is
   asked to continue with an HTTP `Range` request (up to 3 times); after an
   interruption, running the same command again continues from the `.part`
   file. If a resumed copy does not match, the file is fetched once more from
   the start before the source is blamed. A file is moved into place only
   after its hash matches. Files already present with the right hash are kept.
5. **Write `.tessera.json`** in the output folder (see below).

Default output folder: `~/tessera/models/NAME` (`TESSERA_HOME` changes
`~/tessera`). Paths in the manifest can never write outside the folder.
`pull` checks free disk space first.

Registry reads go to `--rpc-url` values, then `TESSERA_RPC_URL` /
`MODELHUB_RPC_URL` (comma lists), then public Sepolia endpoints (PublicNode,
dRPC, 1RPC). The first endpoint that answers with chain id 11155111 and has
code at the registry address is used. `--registry` (or `TESSERA_REGISTRY`)
changes the registry address.

Progress goes to stderr. With `--json`, stderr stays quiet and stdout holds
one JSON object: `ok`, `exitCode`, `slug`, `version`, `latestVersion`,
`commitHash`, `manifestCID`, `manifestSource`, `manifestHashChecked`, `build`,
`out`, `readme`, `files[]` (`path`, `sizeBytes`, `status`, `source`,
`resumedFrom`, `bytesDownloaded`, `seconds`, `skipped[]`), `unusedSources`,
`bytesDownloaded`, `seconds`, `notes`. On an error it is
`{"ok": false, "exitCode": N, "error": "..."}`.

## `tessera verify PATH`

```text
tessera verify PATH [--slug NAME[@vN]] [--build NAME] [--proof]
               [--gateway URL ...] [--rpc-url URL ...] [--registry ADDRESS] [--json]
```

Hashes the files in `PATH` and compares them with the manifest the registry
points to. Without `--slug`, the version is read from `PATH/.tessera.json`
(the exact commit that was pulled, not "latest"). The manifest is fetched
again from the registry and gateways; the local copy of nothing is trusted.

The build checked is `--build`, else the one in `.tessera.json`, else every
build that has at least one file in the folder.

```text
16 of 16 files match archive/huggingfacetb/smollm2-135m-instruct version 1 (272.6 MB)
```

A newer version on the registry is mentioned. `--proof` adds:

```text
Version:                v1 of 1
Version id:             0xddde756a...4756
Manifest:               bafkreiet5yke4muhclkxo224lv77imzbqmmjbhr6apd4ibzd3oshc4zyze
Manifest fetched from:  gateway.pinata.cloud (hash checked)
Registry:               0x733E...324B on Ethereum Sepolia (chain 11155111)
Block:                  12369259
Transaction:            https://sepolia.etherscan.io/tx/0xc39d...2f60
Signed by:              0x4b91...6821
Published:              2026-12-19 11:35:00 UTC
```

The block and transaction are found from the commit time (about 25 reads);
they are left out if the endpoint does not answer.

## `.tessera.json`

```json
{
  "schema": "tessera.pull/1",
  "slug": "archive/huggingfacetb/smollm2-135m-instruct",
  "version": 1,
  "repoId": "0x60b4...",
  "commitHash": "0xddde...",
  "manifestCID": "bafkrei...",
  "build": "main",
  "registry": "0x733E...",
  "chainId": 11155111,
  "complete": true,
  "pulledAt": "2026-12-19T23:57:54+00:00",
  "client": "tessera-hub 0.2.0"
}
```

## Exit codes

| Code | Meaning |
|---|---|
| 0 | Done; every file matches |
| 1 | Error: bad input, disk, `--source bittorrent`, unexpected failure |
| 2 | Usage error |
| 3 | Not found: no such model, version or build |
| 4 | Manifest unavailable (no gateway had a matching copy) or invalid |
| 5 | `pull`: some files had no source with a matching copy. Partial files are kept; run again to resume |
| 6 | `verify`: files missing or different |
| 7 | The registry could not be reached (every RPC endpoint failed) |
| 130 | Interrupted |

## Python

```python
import tessera
tessera.main(["pull", "timm/resnet18.a1_in1k", "--out", "./resnet18"])
```

`import tessera` and `import modelhub_cli` are the same code. A smaller Python
API (`tessera.pull(...)`, `load_dataset`) is planned.

## Not yet

- BitTorrent download inside the CLI (optional extra later; magnets work in any client today).
- Several files in parallel; per-piece hashes inside a file (the manifest has one SHA-256 per file).
- `init`, `publish`, `mirror hf:...`, `seed`.
