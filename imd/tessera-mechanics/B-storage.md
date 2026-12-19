# B. How Tessera's storage plans can actually work, decentralized

Checked 2026-12-19. Sources are linked inline. Live prices were read from public endpoints today: the Turbo payment API, an Arweave gateway, and CoinGecko.

## 0. Summary

- **Community.** Already works: torrents, IPFS manifests, HTTPS sources. The weak spot is who seeds. The fix is to make the paid Filecoin copy act as a permanent web seed and IPFS provider, with volunteer seeders and swarm seeders on top.
- **Keeper.** Should not be a company. Build it from Filecoin Onchain Cloud (FOC) parts that already run on mainnet: Filecoin Pay holds the money, Warm Storage runs the service, and PDP proofs show the data is still held. Add one small Tessera contract, `StorageFund`, on Filecoin's EVM (FEVM), to act as each model's payer. Storage is a running payment stream, not a "deal" that must be renewed. Filecoin health checks are the on-chain PDP proofs, so we do not need our own checkers for Filecoin.
- **Sponsor.** Filecoin Pay already has `deposit(token, to, amount)`, so anyone can top up any payer account. The "paid until" date can be computed from the chain.
- **Archive.** The publisher's or sponsor's own wallet pays Turbo (ar.io) in ETH, Base ETH or USDC and signs the upload with the same Ethereum key. Nobody holds the money for them. It costs about **$25–38 per GiB** today, so it only suits small files.
- **What to change in the design:** "deals renewed", "health checks every 6 hours", "Tessera seeds for N days", "slow first byte (minutes)" for Filecoin, and the `pip install tessera` name. Section 6 has the details.

## 1. Which networks exist today (Dec 2026)

| Network | Service to use | Status today | Who keeps it alive |
|---|---|---|---|
| Filecoin | **Filecoin Onchain Cloud**: Warm Storage + PDP + Filecoin Pay, through the Synapse SDK | Live on mainnet since 26 Mar 2026 ([blog](https://filecoin.io/blog/filecoin-onchain-cloud-is-live-on-mainnet)). Our CLI already uses it on Calibration (`@filoz/synapse-sdk@3`). | Storage providers (SPs), paid per epoch from the payer's Filecoin Pay account. They are paid only for periods they proved ([Filecoin Pin docs](https://docs.filecoin.io/build-on-filecoin/cookbook/filecoin-pin)). |
| IPFS (pinning) | Pinata (used now), Filebase, own Kubo node, or **Filecoin Pin**, which stores an IPFS CID on FOC with PDP ([repo](https://github.com/filecoin-project/filecoin-pin), still pre-v1) | **Storacha shut down 31 May 2026** ([IPFS newsletter](https://newsletter.ipfs.tech/archive/u1f333-ipfs-newsletter-mainnet-improvements-web/)). **Infura IPFS shut down 15 Aug 2026** ([Filecoin blog](https://filecoin.io/blog/Infuras-IPFS-Service-is-Shutting-Down-August-15-2026)). Shipyard, which ran ipfs.io and dweb.link, is winding down ([Cointelegraph](https://cointelegraph.com/news/shipyard-winds-down-ipfs-protocol-labs-funding)). Do not rely on any single pinner or public gateway. | Whoever pins |
| Arweave | **Turbo** (ar.io/ArDrive) bundler. It accepts ETH, Base ETH, USDC, Base USDC, POL and SOL ([ar.io docs](https://docs.ar.io/build/upload/turbo-credits/); live `payment.ardrive.io/info`). Direct L1 needs AR and an Arweave key. | Live | One-time endowment payment |
| BitTorrent | Our torrents, BEP-19 web seeds (`url-list`) | Live | Seeders |
| HTTPS mirror | SP retrieval URLs (the CLI's `--https-mirrors`) and any volunteer server | Live | Mirror operator, or the SP while it is paid |

**What this means for the design:** the "IPFS" copy should be backed by at least two different pinners, plus Filecoin Pin when it reaches v1. Otherwise one company decides whether the IPFS dot on the availability strip is green.

## 2. Community plan (free)

How it works now:
1. `modelhub torrent create` makes v1 torrents with public trackers. This is proven on Sepolia ([REPORT](/home/user/claude/imd/e2e-sepolia/REPORT.md)).
2. The bundle and manifest go to IPFS (Pinata today).
3. **Key fix: when a Filecoin copy exists, add the SP retrieval URLs as BEP-19 web seeds.** Then the torrent always has at least one seed for as long as anyone pays for Filecoin. No volunteer is needed, and no Tessera server either. Caveat: SPs serve by PieceCID (`/piece/<cid>`), and BEP-19 for multi-file torrents expects folder paths. So either make one torrent per shard, or put a stateless path-to-piece redirect in front, which anyone can run. Filecoin Pin likewise makes SPs serve the content over IPFS, so the IPFS dot is also covered.

**"Tessera seeds each new upload for N days" is a promise from a company.** A decentralized version, in order of how realistic it is:
- **Seeding by default.** Every `tessera pull` keeps seeding until a share ratio or time limit is reached, and the user can turn it off. The design's own "everyone who downloads shares" line already implies this.
- **Swarm seeding.** imd.fun worker agents run `tessera seed --new-uploads --days N`. These are many independent operators, not Tessera. Bandwidth cannot be proven cheaply on-chain. The honest version is an incentive with spot checks: a checker asks for random pieces from a worker's listed peer ID. A worker that answers earns a small reward from a community pool, and its availability attestation is recorded (section 3.5). This is later work. The roadmap still has "at least one always-on seeder" unchecked.
- **The Filecoin web seed** from step 3. This is the only option that is guaranteed.

Suggested wording: *"New uploads are seeded by the volunteer swarm and by everyone who downloads. If the model has a Filecoin copy, that copy also seeds."*

## 3. Keeper as a protocol

### 3.1 What FOC already gives us (no new code)
- **Filecoin Pay** ([source](https://github.com/FilOzone/filecoin-pay/blob/main/src/FilecoinPayV1.sol)):
  - Each payer account holds USDFC.
  - The Warm Storage contract is an approved "operator". It opens a *rail*, a payment stream from payer to SP, and charges a rate per epoch.
  - About 30 days of payments stay locked, so an SP keeps getting paid for a while even after the money runs out.
  - Anyone can call `settleRail`.
  - **Anyone can call `deposit(token, to, amount)` to credit another address.** This is the sponsor primitive.
- **PDP.** Each SP answers random on-chain challenges every proving period, which is about daily ([docs](https://docs.filecoin.io/build-on-filecoin/filecoin-onchain-cloud)). Missed periods are recorded as skipped and are not paid. This is the health check for Filecoin, and it runs on-chain, so nobody needs to trust a checker.
- **Session keys** ([guide](https://mintlify.com/FilOzone/synapse-sdk/guides/session-keys)). The payer account registers a key that may sign `CreateDataSet` and `AddPieces` until an expiry time, while the payer stays the root account. Because registering is an ordinary transaction, **a contract can be the payer** and let a bot sign uploads for it. We must check this on Calibration (section 7).

**So "renewal" is the wrong idea.** FOC storage has no end date. It continues while the payer account has money. Keeper's job is to keep the payer funded and to fix failed copies.

### 3.2 `StorageFund` contract (one contract, one balance per repo)
**Where it lives: Filecoin FEVM** (Calibration for testnet, mainnet chain 314 later). Reasons:
- Filecoin Pay, Warm Storage, PDPVerifier and USDFC all live there.
- A fund on Base or Sepolia would need a bridge for every top-up and every repair, with a bridge operator in the loop.
- USDFC moves between chains only through Axelar/Squid ([launch PR](https://www.accessnewswire.com/newsroom/en/blockchain-and-cryptocurrency/usdfc-official-launch-on-the-filecoin-network-1029405)). It is not native on Base, so Base gains nothing.

How it works:
- **Separate payer per repo.** `StorageFund` creates a minimal proxy for each `repoId`. Each proxy is a separate Filecoin Pay payer. The proxy approves Warm Storage as operator once. It has **no withdraw path except refunds** (section 4), so nobody holds the money, not even the publisher.
- **Link to the Sepolia registry without a bridge.** The registry already checks EIP-712 `PushCommit` signatures. The fund can check the *same* signature with `ecrecover` on FEVM: the domain names the Sepolia chain ID and registry address, which is just data. That proves the repo writer approved `manifestCID` X for commit H.
- **Which files may be paid for.** The writer also signs `StoragePlan{repoId, commitHash, piecesRoot}`, where `piecesRoot` is a Merkle root of the PieceCIDs and sizes from that manifest's `filecoin` sources. Only those pieces may be paid for.
- **Keeper bots** are anyone who posts a bond. A bot gets a short-lived session key from the proxy. It uploads (and later repairs) from any copy that matches the manifest SHA-256, the way the CLI already re-checks every shard. It earns a small fee per successful upload or repair, for example 1–3%, paid once PDP shows the new pieces were proven.
- **Optimistic audit.** Anyone can call `audit(dataSetId)`. The fund reads the active pieces from PDPVerifier. If a piece is not under `piecesRoot`, the fund terminates that data set and slashes the bot's bond to the reporter. This is needed because session keys cannot be limited to specific CIDs.
- **Spending is limited to:** USDFC into its own Filecoin Pay account, keeper fees, and refunds. Nothing else.

### 3.3 Proof of health

| Copy | Who checks | How it shows on chain |
|---|---|---|
| Filecoin | The chain itself (PDP) | PDPVerifier events. The UI reads them directly, for "proved they hold it today". |
| Arweave | Nobody needed. Check once that the tx ID is in a block and its data hash matches. | — |
| BitTorrent / IPFS / HTTPS | Independent checker agents. They fetch random pieces, compare each with the manifest SHA-256 (the registry stores the manifest CID, and the manifest stores the hashes), and sign a report. | Reports stored on IPFS. Only *state changes* (copy lost or copy restored) are written on chain, through the existing `AgentReputationAdapter.attest(identityRegistry, agentId, commitHash, schema, claimHash, claimURI)` with schema `tessera.availability/1`. Writing every 6-hour check to Sepolia or Ethereum would cost too much gas. Checkers need an ERC-8004 agent identity, which fits the imd swarm agents. |

### 3.4 Repair flow (matches the design's timeline)
1. The SP misses PDP periods. Anyone can see this on chain, so it needs no "confirmation from two more checkers".
2. Any keeper bot calls `startRepair(repoId, dataSetId)`. The fund checks the skipped periods in PDPVerifier.
3. The bot creates a new data set with a different SP. The data comes from the second FOC copy (SP-to-SP pull, which the CLI already uses for copies), from BitTorrent, or from HTTPS. Every piece is hash-checked first, and the PieceCID must match `piecesRoot`.
4. The fund terminates the old rail and pays the fee once the new data set's first proof lands.

The "two more checkers" rule only applies to the BitTorrent, IPFS and HTTPS copies. For those, "repair" means re-seeding or re-pinning, paid from the fund only if the plan covers it.

## 4. Sponsor and Archive

**Sponsor (Filecoin part)**
- Anyone calls `FilecoinPay.deposit(USDFC, proxyOf(repoId), amount)`, or `StorageFund.sponsor(repoId, amount)` so we get an event with the sponsor's address.
- ETH holders: the web app swaps ETH to USDFC with a route aggregator (Squid) before depositing. "Pay with ETH" works for Filecoin only through that swap. The sponsor also needs a little FIL for gas on FEVM, or an aggregator route that delivers USDFC directly.
- **"Paid until"** = now + (available funds ÷ the account's lockup rate) + the ~30-day lockup window. Both numbers come from Filecoin Pay's account view.
- **Refunds:** do not offer them per sponsor. Tracking shares per sponsor adds complexity and lets someone withdraw and grief the fund. Offer one rule instead: if a repo is `withdrawn`, or its fund holds more than 5 years of storage, the surplus can be moved to another repo's fund chosen by the writer. Simpler still: say "no refunds" plainly.

**Archive (Arweave)**
- The publisher's own CLI or browser wallet signs ANS-104 data items with its **Ethereum key**. Turbo accepts Ethereum signatures and payment in ETH, Base ETH or USDC.
- Sponsors can buy Turbo credits for someone else's address (the price API has a `destinationAddress` parameter).
- No Tessera custody, and no contract needed.
- After the upload, the `ar://` ID goes into a new manifest commit as an `arweave` source.
- Turbo is one company, but once data is on Arweave L1 it does not depend on Turbo. Any ANS-104 bundler can stand in for it, and direct L1 with AR is the fallback.
- The CLI's `pin --provider arweave --signed-tx` can already post a pre-signed transaction, but it does not create one yet.

## 5. Built vs missing

| Piece | In the CLI / contracts today | Testnet MVP (next) | Later |
|---|---|---|---|
| Torrents | `torrent create`, v1 info hash in manifest | Add SP URLs as web seeds; `tessera seed` daemon | Swarm seeding incentive |
| IPFS | `pin` to Kubo-compatible API, Pinata proven | Second pinner (Filebase or own Kubo) | Filecoin Pin when v1 |
| Filecoin | `filecoin upload --send --fund --copies 2`, PieceCID v2, Calibration proven ([goal4](/home/user/claude/imd/goal4-e2e/REPORT.md)) | `filecoin status` command (read PDP proofs and the account's "paid until"); Sponsor = plain `deposit(to=publisher payer)` with **no new contract**. Downside: the publisher could withdraw it, so label it "goes to the publisher's storage account". | `StorageFund` proxies, session keys, keeper bonds, audit |
| Arweave | Post a pre-signed transaction only | Turbo upload with the ETH key for manifest + model card (<100 KiB is historically free; check) | Version archive UI |
| Health | `manifest verify` (local) | Checker script → signed JSON on IPFS | `attest` on state change; checker rewards |
| Repair | `retry` after incomplete copies (archiver) | Manual `filecoin repair` | Permissionless keeper fees |
| Contracts | Registry has no payment logic (on purpose: immutable, ownerless) | none | `StorageFund` on FEVM. The registry stays untouched. |

## 6. Wording to fix

| Design text | Problem | Suggested |
|---|---|---|
| "Filecoin deals, renewed before they end" | FOC has no deal end. It runs while funded. | "Paid copies on Filecoin, kept while the fund lasts" |
| "Health checks on every copy, every 6 hours" | Who checks? We can't promise a schedule for volunteers. | "Filecoin providers prove on-chain every day that they hold it. Independent checkers spot-check the other copies." |
| "Tessera seeds each new upload for [N] days" | One company makes the promise | See section 2 |
| "Slow first byte (minutes)" for Filecoin | Warm Storage keeps data unsealed and serves over HTTPS in seconds | "Quick HTTPS from storage providers" |
| "Filecoin storage for 12 months / Until Dec 2027" | Money is prepaid into the fund. An SP is only guaranteed about 30 days. | "Funded for about 12 months" |
| "Filecoin copy confirms in about 1 hour" | Calibration took 2.5–3.5 min per model, and the first proof comes within about a day | "Stored in minutes, first proof within a day" |
| "Confirmed from two more checkers" for Filecoin | The chain already shows the missed proof | Keep the rule for BitTorrent, IPFS and HTTPS only |
| "Pay with USDFC or ETH" | ETH needs a swap for Filecoin. Arweave takes ETH directly. | Keep, with a footnote |
| Piece CID `baga6ea4…` | The CLI writes PieceCID v2 `bafkzcib…` | Use v2 |
| `pip install tessera` | **The names `tessera` and `tessera-cli` are both already taken on PyPI** (checked today) | Pick another name, e.g. `tessera-hub`, or ship as `modelhub-cli` with a `tessera` command |
| "Keeps copies… paid for by the Tessera project" (PublisherArchive) | Tessera pays: a company running a service | "Paid from the archive's community storage fund" |

## 7. Prices for the [PRICE] placeholders (19 Dec 2026)

| Item | Price | Source |
|---|---|---|
| Filecoin Warm Storage | **2.5 USDFC per TiB per month per copy.** The default 2 copies make **~$5/TiB per month (~$4.55/TB)**, plus a small fee per data set ($0.024–0.12 per month; sources disagree). Optional CDN egress costs $14/TiB. This is "early-adopter" pricing and may rise. | [FOC blog](https://filecoin.io/blog/introducing-filecoin-onchain-cloud), [storage costs](https://685f8365-synapse-dev.filoz.workers.dev/developer-guides/storage/storage-costs.md) |
| Example from Publish screen: 16.4 GB, 12 months, 2 copies | ≈ **$1–2.5 USDFC** in total | computed |
| Arweave direct L1 | 11.36 AR per GiB × $2.16 = **~$24.5/GiB (~$22.9k/TB)** | live `arweave.net/price/1073741824`, CoinGecko |
| Arweave through Turbo (ETH/USDC) | 35% "infrastructure fee", so **~$37.7/GiB** (0.0244 ETH per GiB at $1,549 per ETH) | live `payment.ardrive.io/v1/price/ethereum/1e18` |
| Example: 16.4 GB Arweave archive | ~$375 direct, ~$576 through Turbo | computed |
| IPFS pinning service | Pinata $20/month for 1 TB, overage $0.035–0.07/GB. Filebase ~$0.05/GB. So **$0.02–0.07 per GB per month**. | [Pinata blog](https://pinata.cloud/blog/pinatas-new-pricing-no-more-pin-limits-more-storage-for-less), [Filebase](https://filebase.com/pinata-alternative) |

Suggested display: Keeper = "≈ $5 per TB per month + gas". Archive = "≈ $25–40 per GB, once". Do not show a monthly price for "Keeper" separately from size. Show **price per TB per month × the model's size**.

**Still to check on Calibration before building `StorageFund`:**
1. Warm Storage accepts a contract as `payer` when the uploads are signed with a session key.
2. The current fee per data set.
3. That Squid or Axelar has an ETH→USDFC route into FEVM.
