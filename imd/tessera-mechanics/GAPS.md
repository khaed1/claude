# What's missing between the design and the live site (20 Dec 2026)

The models on the live site are **not mockups**. They are the 5 real repos on the Sepolia registry, all published earlier by the testnet wallet `0x4b91…6821`: 3 Hugging Face mirrors (SmolLM2, two timm models) and the `e2e-test/demo-base` and `demo-ft` pair. The artboards used sample data (Qwen3-8B, Mira Labs…). The site shows only what is really recorded, which is why it looks thin.

## 1. Missing from screens that already exist

| Screen | Design has | Live site has | How to add | Needs |
|---|---|---|---|---|
| Models: filters | Task, Runs on (memory), Parameters, Format, Licence, Language, Model tree, Availability | Model tree, Availability, Format | Task, licence, language and parameters already come from each README's front matter (the model page shows them). The list loads every manifest and counts them. "Runs on" is estimated from build size | Client only, now |
| Models: header search | Models, datasets, publishers | Model names only | Search names, task and tags in the loaded list. A full index comes with the indexer | Client now, indexer later |
| Models: sort | Trending, Most liked | Recently updated, Name | No honest trending signal yet. Add "Most copies", then "peers sharing now" once we have a seed tracker | Client |
| Model page: Community tab | Discussions, proposals | None | Signed posts on Nostr, copies on IPFS (approved decision 2) | Phase 3 |
| Model page: Evaluations | Signed scores | Hidden (0 attestations) | Real attestations from an agent on the `AgentReputationAdapter` | Test data, now |
| Model page: Security bond | "$1,200 backs this version" | Hidden | Configure `SecurityStaking`: a supported stablecoin (test USDC), a dispute resolver, and a multisig owner | Contract config, Phase 3 |
| Model page: likes | Like button | None | Signed reactions, then an indexer | Phase 2/3 |
| Home: Datasets column | Datasets | Empty state | Needs the model/dataset type (below) | Phase 2 (early) |

## 2. Screens not built yet

| Screen | What it needs | Phase |
|---|---|---|
| **Connect wallet + sign in** | wagmi/viem, injected wallets, Sepolia switch. Sign-in means connecting and signing a short message; there is no server | 2 |
| **Publisher profile** (`#/p/<address or ENS>`) | Lists by owner (registry reads), ENS name and avatar, a profile JSON signed and pinned on IPFS, links checked in the visitor's browser | 2 |
| **Edit profile** | Signs the profile JSON, pins it, and records the pointer: a free signed doc first, `TesseraPointers` once deployed | 2 |
| **Model owner editing** (ModelEdit) | The owner or maintainer signs a metadata doc. Change maintainer and two-step transfer are already in the registry (2 contract calls) | 2 |
| **Archive publisher page** + **Claim** | List of `archive/*` repos with their original authors. A claim checks the Hugging Face proof code, then the multisig calls `transferOwnership` and the author calls `acceptOwnership` | 2 |
| **Publish wizard** (web) | Connect wallet, files up to ~4 GB, manifest built in the browser, Filecoin upload through the Synapse SDK, registry `createRepo` / `pushCommit` signed by the wallet. Larger files go through the CLI | 2 |
| **Datasets list + dataset page** (viewer, splits) | Type field (in the manifest now, `TesseraPointers` later), dataset mirroring in the CLI, Parquet viewer in the browser | 2 |
| **Storage plans** (Keeper, Sponsor, Archive) | `StorageFund` on Filecoin EVM, Turbo for Arweave | 3 |
| **Community** | Nostr + IPFS, per-viewer hide lists | 3 |

## 3. Contracts and infrastructure

| Item | Status | Phase |
|---|---|---|
| `TesseraPointers` (type, anchors, optional pointers) | Design approved, not written | 2 |
| Archive repos owned by a Safe multisig, bot as maintainer | Not done; today one key owns everything | 2 |
| Open indexer (static snapshot on IPFS) | Not written. Five repos are fine without it; hundreds are not | 2 |
| `SecurityStaking` configuration | Not configured | 3 |
| `StorageFund` | Not written | 3 |
| ENS name + eth.limo | Waiting for the name | Now |

## 4. Test data plan: make every screen show real things

The site only proves the contracts work if it shows data we put there on purpose. Every step is a Sepolia/Calibration testnet transaction, covered by the existing testnet-key authorisation:

1. **Variety:** mirror ~10 more small open models covering different tasks (text, image, speech, embeddings), formats (Safetensors, GGUF, ONNX), licences and languages, including an Arabic one.
2. **Lineage:** one fine-tune, one quantized GGUF build and one adapter, each linked to its base, so the model tree and counts show up.
3. **Versions:** push a second and third version to one repo (README fix, new build) so the Versions tab and diffs show up.
4. **Several publishers:** create 2–3 fresh test wallets, fund them with a little Sepolia ETH from the testnet wallet, and publish from them, so profiles and avatars differ.
5. **Evaluations:** record 2–3 signed benchmark attestations on the adapter for one model.
6. **Datasets:** once the type field exists in the manifest, mirror 2 small open datasets.
7. **Ownership:** test a maintainer change and a two-step transfer between test wallets. That's the claim flow.
8. **Failure cases:** one repo whose mirror serves a wrong file, so the red "skipped" notice shows on the live site.

Each step has a check: it appears on the site at the right place, and `tessera pull` / `verify` pass.

## 5. Suggested order

1. **Now (client only):** full filters and search on Models, and the test data in section 4 (steps 1–3, 5, 8).
2. **Phase 2a:** connect wallet, publisher profiles (read-only first, then edit), multisig for the archive, manifest type field + datasets.
3. **Phase 2b:** `TesseraPointers`, owner editing, web publish wizard, claim flow, indexer.
4. **Phase 3:** community, storage plans, bonds.
