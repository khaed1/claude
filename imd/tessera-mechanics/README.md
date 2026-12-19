# Tessera: can the core mechanics run the new design?

Short answer: **yes, mostly.** The registry deployed on Sepolia already covers the core: repos, versions, lineage, owner and maintainer, two-step ownership transfer, and signed pushes. Nothing needs a new registry.

What is missing falls into three groups:

1. **One small new contract** for things the registry can't hold: details, profiles and anchors.
2. **One storage contract later**, on Filecoin's own chain.
3. **Client work:** the CLI `pull` command, the web app restyle, and an open indexer.

A few sentences in the design promise things nobody can honestly deliver, and need rewording.

The four detailed reports are in this folder:

| Report | Topic |
|---|---|
| [A-contracts.md](A-contracts.md) | What the 3 contracts do, a screen-by-screen support table, the v2 proposal and 11 risks |
| [B-storage.md](B-storage.md) | Keeper, Sponsor, Archive and seeding, built on Filecoin Onchain Cloud and Arweave, with real prices |
| [C-social-data.md](C-social-data.md) | Profiles, metadata edits, community, and lists/search without a server |
| [D-clients.md](D-clients.md) | CLI command gaps, what browsers can really do, PyPI naming, the 3-phase build plan, and broken links |

## 1. What already works, with no contract change

| Design feature | How |
|---|---|
| Versions, `@v2`, proof rows (version id, manifest, block, signer) | `ModelRegistry` commits and events |
| "Trained from", fine-tune/quantized/adapter/merge counts | `relation` and `baseRepoId`, counted from `RepoCreated` events. Anyone can attach a repo to any base, so counts can be inflated: show "from publishers with history" first |
| Owner plus maintainer, change maintainer, two-step transfer, "Claim this model" | `owner` / `maintainer` / `pendingOwner` / `acceptOwnership` exist exactly as designed |
| Evaluations ("signed by evals.agent") | `AgentReputationAdapter` attestations. "Verified" really means "signed by an agent on our trusted list", so the client keeps that list |
| Download plus "check every piece" | The manifest fingerprints. The CLI already builds them |
| Filecoin copies with daily proofs | Filecoin Onchain Cloud (live on mainnet since Mar 2026). The CLI already uses it on Calibration |

## 2. What needs building

### Contracts (all of them sit next to the existing registry)

| # | Contract | Chain | Why | When |
|---|---|---|---|---|
| 1 | **`TesseraPointers`** (ownerless, tiny). It merges the reports' `RepoMetadata`, `ProfileRegistry` and `Anchor` | Sepolia, later mainnet/L2 | It holds: the latest details link per repo (description, tags, links), signed by the owner or maintainer; a write-once **model/dataset type**; a "withdrawn version" flag; wallet → profile link; and a Merkle-root anchor so indexers can prove when posts existed | Phase 2 |
| 2 | **`StorageFund`** | Filecoin EVM | One payer account per repo with no withdraw path. Anyone can top it up (Sponsor). Keeper bots with a bond renew and repair storage and earn a fee. It checks the publisher's Sepolia signature, so no bridge is needed | Phase 3 |
| 3 | `ClaimEscrow` (optional) | Sepolia | Today the archive key alone decides every claim. A leak means every mirror can be taken, and a lost key means nothing can be claimed. At minimum, make a multisig the owner and keep the bot as maintainer only | Before mainnet |
| — | `SecurityStaking` | Sepolia | **Bonds can't work yet:** it has no supported stablecoin and no dispute resolver, so `stake` reverts. It is also owned by a single wallet. This needs configuration plus a resolver, not new code | Phase 3 |

### Off-chain, but still decentralized

- **One signed-object format** (EIP-712 JSON on IPFS) for profiles, details edits, posts, likes, proposals, approvals and hide lists.
- **Community:** these signed objects are carried on Nostr relays and copied to IPFS by indexers. Posting costs no gas. Each viewer keeps their own hide list, and posts from new wallets are folded.
- **Lists, search, trending:** an open-source indexer anyone can run. It publishes a sharded snapshot plus a search index on IPFS. The browser trusts a snapshot signed by k of n indexers from a list the user can edit, and spot-checks it against the chain.
- **Link verification** ("each link names this wallet"): checked by the visitor's own browser. That works for GitHub gists, the Hugging Face API and DNS TXT records.

### Clients

- **CLI:** `pull` is the biggest gap, because the CLI can't download yet. Then `verify`, `publish` (it chains the existing commands), `mirror hf:`, `@vN`, datasets, and `tessera seed`.
- **Web:** restyle the existing Vite + React static app to the new design, and deploy it on IPFS under an ENS name. Browser downloads go over HTTPS or trustless IPFS gateways with per-piece checks. Not BitTorrent: browsers can only reach WebRTC peers. Above about 2 GB, point people to the CLI.
- **PyPI:** `tessera` is taken (an abandoned 2017 package), and so are `tessera-cli` and `tessera-ai`. **`tessera-hub` is free.** `pip install tessera-hub` can still give the `tessera` command, published from GitHub Actions with Trusted Publishing.

## 3. Design text to change

| Now | Change to | Why |
|---|---|---|
| "Pulls 12.4k" | "N peers sharing now" | Downloads can't be counted honestly without a central server |
| "Tessera seeds each new upload for N days" | "Every download keeps seeding; storage providers act as web seeds" | It's a company promise |
| "Filecoin deals renewed before they end" / "health checks every 6 hours" | "Paid storage with daily on-chain proofs" | That's how Filecoin Onchain Cloud actually works |
| "Registry record: Free" | "Network fee ~$X" | It costs gas |
| "Nobody can delete someone else's post" | "Nobody can remove a post for everyone" | Relays can drop posts |
| "Verified" link badge | "Checked by your browser just now" | Honest about who checked |
| Archived "Published by qwen" after a claim | "Mirrored by the archive, now owned by qwen" | The old versions were signed by the bot |
| `archive/qwen/qwen3-8b` turns into `qwen/qwen3-8b` after a claim | The name stays. Show the owner instead | Registry names are permanent |
| ModelEdit lists "Base model" under "new version" | "Fixed when the model was created" | `baseRepoId` never changes |
| "$1,200 bond backs this version" | Add "backed until <date>" | Bonds can be withdrawn after 7 days |
| `pip install tessera` | `pip install tessera-hub` | The PyPI name is taken |
| Python 3.9+ | Python 3.11+ | What the package actually needs |

## 4. Prices (for the [PRICE] placeholders)

| Plan | Price, Dec 2026 |
|---|---|
| Keeper (Filecoin) | ~2.5 USDFC per TiB per month per copy (≈ $5/TiB with 2 copies). Early pricing, may go up |
| Archive (Arweave) | ~$25–40 per GB, once. Only suits small files and manifests |
| IPFS pinning | ~$0.02–0.07 per GB per month. Use at least 2 pinners (Storacha and Infura IPFS have shut down) |

## 5. Build order

1. **Phase 1 – browse and download.** Restyle the web app (Home, Models, Model, Files, Versions, Docs, Storage), browser download with checks, CLI `pull`/`verify`/`mirror`, publish `tessera-hub` to PyPI. No contract changes.
2. **Phase 2 – publish, edit, profiles.** Deploy `TesseraPointers`, web publish wizard, ModelEdit, profiles, a first indexer.
3. **Phase 3 – community and paid storage.** Nostr-based discussions, `StorageFund` on Filecoin EVM, sponsor/renew, claims through a multisig or `ClaimEscrow`, bonds once staking is configured.

## Decisions (approved 19 Dec 2026)

1. **Details and profiles: hybrid.** Every edit is a free signed document on IPFS. One small ownerless contract, `TesseraPointers`, holds three things: the write-once model/dataset type, periodic anchors posted by indexers, and an optional on-chain pointer for anyone who wants one.
2. **Community: Nostr**, with indexers keeping copies on IPFS. Phase 3.
3. **Archive ownership:** a multisig (Safe) owns the archive repos and the bot is only a maintainer. Build `ClaimEscrow` later and move ownership to it.
4. **PyPI: `tessera-hub`** (installs the `tessera` command). File a PEP 541 request for `tessera` alongside it.
