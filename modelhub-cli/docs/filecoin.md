# filecoin

`filecoin upload` stores the shards of a manifest on Filecoin Onchain Cloud
(Warm Storage with PDP proofs), paid in USDFC. Default network: Calibration
(chain 314159); `--network mainnet` for chain 314.

```sh
# Preview (offline, the default): re-checks every shard, prints the plan
modelhub filecoin upload manifest.json ./my-model

# Upload
npm install --prefix ~/synapse @filoz/synapse-sdk@3 viem   # once
modelhub filecoin upload manifest.json ./my-model --send \
  --rpc-url http://127.0.0.1:8545 --from 0xYourAddress --synapse-dir ~/synapse \
  --fund --https-mirrors --write-manifest manifest.fc.json
```

- **Checked against the manifest.** Every shard's size and SHA-256 are re-checked before
  anything is sent, and the size again right before each upload. Paths cannot leave `DIR`.
  A piece must be 127 bytes to 63.5 GiB (the PDP limit). Files under 127 bytes
  are checked but not uploaded (listed in `skippedTooSmall`, with a warning); give them another
  source, such as an IPFS pin or an https mirror.
- **No key in the CLI.** Uploads go through the official Synapse SDK (JavaScript), run by a
  small Node bridge shipped in the package (`modelhub_cli/js/filecoin_bridge.mjs`). The SDK is
  given only an address, so the wallet behind `--rpc-url` signs every transaction and EIP-712
  message (`eth_sendTransaction`, `eth_signTypedData_v4`).
- **Payment.** Storage is paid from the payer's Filecoin Pay account in USDFC. If the account
  needs a deposit or the Warm Storage operator approval, the run stops before uploading and
  prints the amount; `--fund` allows that deposit (a USDFC permit plus one transaction).
  The wallet also needs FIL for gas.
- **Copies.** `--copies N` (default 2, at most 8) storage providers per piece. The first stores
  the data, the others pull it from the first. If fewer copies than asked are made, the run
  exits 1 and the manifest is not written.
- **`--write-manifest PATH`** writes a copy of the manifest with a `filecoin` source on each
  uploaded shard; the ref is the PieceCID (v2, `bafkzcib…`). `--https-mirrors` also adds each
  provider's `https://` retrieval URL as an `https` source. Existing sources are kept; the input
  manifest is never changed. The new manifest has a new CID: pin it and push a new commit.
- **Parallel uploads.** `--parallel N` (default 4, at most 16) files are uploaded at once. While any
  upload is in flight the SDK keeps the add-pieces window open, so finished pieces share one on-chain
  commit instead of waiting for one commit each. On Calibration, 15 files took 5.5 minutes with
  `--parallel 4`, against about 1.5 minutes per file one at a time.
- **Data sets.** Uploads are tagged with source `modelhub`, so later uploads from the same payer
  reuse the same data sets.
- Configuration: `--rpc-url` / `MODELHUB_FILECOIN_RPC_URL`, `--from` / `MODELHUB_FROM`,
  `--synapse-dir` / `MODELHUB_SYNAPSE_DIR` (a folder with `@filoz/synapse-sdk` and `viem`
  installed). Needs Node.js 20 or later.

Output (JSON): `shards`, `totalBytes`, and with `--send` `payer`, `fundingTx`, and per file
`pieceCid`, `complete`, `copies[]` (`providerId`, `dataSetId`, `pieceId`, `role`,
`retrievalUrl`) and `failedAttempts[]`.

Storage is paid per month while the Filecoin Pay account has funds; it is not permanent.
Download from a copy's `retrievalUrl` (or any provider holding the PieceCID) and check the
SHA-256 from the manifest (`modelhub manifest verify`).
