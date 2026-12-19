# modelhub-cli end-to-end test on Ethereum Sepolia

Date: 2026-12-19. CLI: patched goal-3795 (`modelhub-cli/` in this repo). Registry:
`0x733e096be00cd6c20ef0ee06258f4bf48ff3324b`. Test wallet: `0x4b91078b2374c956A65F7Af0999CaE0a935E6821`
(key read from `$TESTNET_KEY`, never written anywhere).

The CLI never holds a key: on `--send` it asks the RPC endpoint's wallet (`eth_sendTransaction`,
`eth_signTypedData_v4`). For this test `signing-proxy.py` played that wallet on 127.0.0.1, signing with
`$TESTNET_KEY` and forwarding everything else to a public Sepolia RPC. The CLI ran unchanged.

## Transactions (all status 1)

| Step | CLI command | Tx | Block | Gas |
|---|---|---|---|---|
| Create BASE repo `e2e-test/demo-base` | `repo create --relation BASE --send` | `0x80d18c14f252a041f88046f153707c1a025b5c7bb78190c1560d27e92f4d6ddc` | 12,368,637 | 693,426 |
| First commit, direct | `commit push --send` | `0x51a0306e6851e3e0a17fd1a2614196c1aae07d470c1b2ca13598f9ae32b61cdc` | 12,368,638 | 1,585,744 |
| Create FINETUNE `e2e-test/demo-ft` on the base | `repo create --relation FINETUNE --base-repo-id … --send` | `0x31375230ecf0f62e5d6d752f5d57eac1a0424a361b32341b26ba77a4372ff4d0` | 12,368,639 | 925,293 |
| First commit, EIP-712 signed | `commit push --via-eip712 --send` (`pushCommitBySig`) | `0x8a5af44a0ebb220e5de84dee1d6e7f7f2efd899da148368d8a0444aebaa690c8` | 12,368,643 | 1,265,984 |

Repo ids: base `0xe1b064dcb2873dcd9484ec1a02799142639cd1deb1830fde5a6b95e12efb4687`,
fine-tune `0x99c267b892ba5b1a6c1c9928e13cd016aec9d5e9182a30fca8512fddf9247864`.

## Read back from the chain (public RPC, not the proxy)

- `repoCount` = 2; `repoIdsPage` lists both.
- Base: owner = test wallet, relation BASE, 1 commit, `derivativesPage` = [fine-tune].
- Fine-tune: relation FINETUNE, `baseRepoId` = base, 1 commit, signer nonce advanced 0 → 1.
- Head commits store the exact manifest CIDs below, author = test wallet, parent = zero.
- Before signing, the CLI's EIP-712 digest was compared with the contract's `hashPushCommit`: identical
  (`0x7c9f2325…0b34`).

## Refused without sending (no gas spent)

| Input | Result |
|---|---|
| Same slug again | refused by preflight `eth_call`, but with a generic message ("a wallet request may have completed") instead of `RepoAlreadyExists` |
| Stale `--parent-hash` | refused: "stale --parent-hash … current head is …" |
| `ipns://` manifest CID | refused: mutable names are not accepted |

## Manifests and CIDs

`pin` hashes a bundle (the manifest with the README text embedded), not the bare manifest. The CIDs are raw-codec
CIDv1 of those bundle files, so pinning the files here reproduces them exactly:

| File | CID on chain |
|---|---|
| `base.bundle.json` | `bafkreic3r7ju4jdqtgjawelc2oiucj3xxlktffljdh7kyypkwirzjazltq` |
| `ft.bundle.json` | `bafkreiaftlfsi4bvsznd42jf3hefhe646zgi4xgsz4vlshn53474aw6cw4` |

**Pinned on Pinata (2026-12-19)** with `pinFileToIPFS` and `cidVersion: 1`. Pinata returned exactly these CIDs,
so no CAR upload was needed. Checks:
- `gateway.pinata.cloud/ipfs/<CID>` serves both files byte for byte.
- Fetched as raw blocks (`?format=raw`) and the CID recomputed locally: both verified.
- `ipfs.io`, `dweb.link` and `w3s.link` answered 429 (rate limit on the test machine's shared IP), not a content error.

Pinata is a single company-run copy. For resilience also pin them elsewhere, e.g. from your own machine:
`ipfs add --cid-version 1 --raw-leaves base.bundle.json`.

## Torrents (2026-12-19)

`modelhub torrent create` run on both test models (trackers: opentrackr, demonii), with `--write-manifest`.
Files are in `torrent/`.

| Model | Info hash (v1) | New bundle CID (pinned on Pinata) |
|---|---|---|
| base `model-q8_0.gguf` | `756cd430468be2f580f035d93b5b1b27ca232c86` | `bafkreigzbgvrbe3wqbtiv4s5vg3ldn6ovjocfiadj3bcc3l2odytarxqmy` |
| ft `model-q4_k_m.gguf` | `c31db97550b90379dca4c018eecdde4ad8b0d69a` | `bafkreiajmbcvp3fkknzbqapvypxgf6tx2445g5i7nytgq5th5m3y5h2fva` |

Checks:
- `manifest verify` passes on both new manifests.
- `torf` reads both torrents with the same info hash, and `verify` against the files is True.
- Pinata returned the CIDs the CLI computed; the Pinata gateway serves both bundles byte for byte.

**Second commits on chain (block 12,368,785, both status 1):** each repo's head now points to its torrent bundle.

| Repo | Method | Tx | Gas | New head (parent = first commit) |
|---|---|---|---|---|
| base | `pushCommit` | `0x5a055a1fee3a9404e564348aa1019c7da74c45b992032163b2dd70086fe9c1d4` | 1,057,937 | `0x4e8e781d0a205c71318d535e738fd3b1faaa5d76aa23ff42116557fe4e3bc750` |
| ft | `pushCommitBySig` | `0x6b00d7ca29271269ddb1327dc83d2a70dbf47e26320307af94d240d4f354d0c4` | 1,080,528 | `0x92124bec548e72612dee95be858e763e6f3ff2ddc5d4c8ba6ae9b1f924efa1ba` |

Read back on the public RPC: `commitCount` = 2 for both, parents are the first commits
(`0xca96dd22…51c3`, `0x563b24e2…0165`), the stored CIDs are the Pinata ones above.

Not done: no seeding (the files exist only on the test machine, so the magnets have no peers yet).

## Filecoin Onchain Cloud on Calibration (2026-12-19)

`modelhub filecoin upload ... --send --fund --https-mirrors --write-manifest` on both test models (input: the
torrent manifests), test wallet as payer, signing through `signing-proxy.py` with `PROXY_CHAIN_ID=314159`.
Funding came from the ChainSafe Calibration faucet (100 tFIL, 15 USDFC). Files are in `filecoin/`.

| Model | PieceCID | Providers (data sets) | Funding tx |
|---|---|---|---|
| base | `bafkzcibeydkqgdot4pkhcdodup25fy4pxjcckdrwwvdwfyo7trpywa37xapjuc4ug4` | 9 (63943), 2 (63944) | `0xdadc73b5dab2273463939c12ef8fcab83ad0da02ac9abc01972f1568bbe6b36e` (deposit 1.2407 USDFC + operator approval) |
| ft | `bafkzcibdybhayyszthwvxhp56peylcobowxbpxljx6nxypx2bbaebv62p567j2aq` | 9 (63943), 2 (63944) | `0x1427888ce0c48fc2204040af2b1e70c6dac83463b416c6dc7506b9a99c7602b5` (top-up 0.0000000015 USDFC) |

Checks:
- Without `--fund` both runs stopped before uploading and named the deposit needed.
- Both copies of each file downloaded from the providers' retrieval URLs have the manifest's SHA-256.
- `manifest verify` passes on both new manifests; each shard now has bittorrent-v1, filecoin and two https sources.
- The second upload reused the same two data sets (source tag `modelhub`).
- Cost of the run: about 0.0001 tFIL gas and 1.24 USDFC moved into Filecoin Pay (mostly lockup, not spent).

The test signer had to be fixed, not the CLI: the SDK sends every Warm Storage type with each typed-data request,
which `eth_account` cannot resolve; the signer now keeps only the types the primary type uses. Real wallets accept it.

**Pinned and pushed (third commits, both status 1).** Bundles pinned on Pinata (CIDs match the CLI's; the gateway
serves them byte for byte), then pushed as each repo's new head:

| Repo | Bundle CID | Tx | Block | Gas | New head |
|---|---|---|---|---|---|
| base | `bafkreihcggrcev3bpw5ngxdwgghsrbpwogym54skiudknbo6f77uo4ec2a` | `0xaacd2522d0ae2df06d9589273fbb9fd9271e805ba0d7b49e319cfc45fb1b9a97` (`pushCommit`) | 12,368,954 | 1,057,937 | `0x9d350d44e86be286516d0fee69b1ac6943cbedc31bc8c777a7a28b551a074cb4` |
| ft | `bafkreicppm6kupbmg5slde4gjg3iwex7v6kpe5dqhej7hapy5ezxvj2j64` | `0x6c7de74ca0a33a4f3b51984a9eda69775c91d50d9be7c3c0dad1aa71a9252d74` (`pushCommitBySig`) | 12,368,955 | 1,080,516 | `0xd03ad2cd3044539fc7c9cfabac1c8df97d617a42bfebfbf223b6d4a2b26937c6` |

Read back: `commitCount` = 3 for both, parents are the torrent commits, stored CIDs as above. The first try of the
ft push was refused by the RPC ("replacement transaction underpriced": the test signer reused the nonce of the
still-unseen base tx); nothing was sent, and the retry after the base tx confirmed went through.

## Issues found

1. ~~Reverts are not decoded~~ **Fixed:** a duplicate slug now reports `RepoAlreadyExists` and says nothing was sent.
2. ~~`--via-eip712 --send` ignores `MODELHUB_FROM`~~ **Fixed:** it now uses `--from`, else `MODELHUB_FROM`.
3. Gas is high for string storage: a commit with a 59-byte CID and 66-byte changelog URI used 1.59M gas.
   Fine on Sepolia; on mainnet, an L2 or shorter fields matter.
4. Goal 3 note: the on-chain CID points to the bundle, whose `readme` also has a `content` field.

Not tested: the adapter (`attest`, `submitBenchmark` need an ERC-8004 agent), ERC-1271 wallets, real IPFS/Arweave uploads,
staking writes (frozen by design).

Wallet balance after both rounds: about 7.795 Sepolia ETH (gas price was near zero).
