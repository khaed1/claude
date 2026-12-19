# ModelHub roadmap

The plan: finish the testnet phase, refine until the results are trustworthy, then decide on mainnet. The token
and governance come in v2, after the archive has real usage and cost data.

## Phase 1: testnet (now)

| Part | Where | Status |
|---|---|---|
| Contracts (ModelRegistry, AgentReputationAdapter, SecurityStaking) | Sepolia, from `identity-md-launches/launch-3792-…` @ 26d45bc | Deployed and tested end to end (`e2e-sepolia/REPORT.md`). Staking frozen by design. |
| CLI (`modelhub-cli/`, patched goal-3795) | this repo | manifest, pin, repo/commit (direct + EIP-712), torrent, Filecoin (Calibration), `hf import`. 785 tests, mypy strict. |
| Web UI (Goal 3, 489c3d9c; change f89494b6) | `identity-md-launches/goal-3809-…` @ 4056e5b | Completed. UI fixes merged in v2: 704 tests pass, build reproduces the committed dist/ byte for byte, release/verify.mjs OK, live Sepolia checked with no errors. Not published yet. |
| Archiver (Goal 4, d8424b59) | `identity-md-launches/goal-3813-…` @ 06918c0 | Completed, judge accepted (1 info). 563 tests pass. Live e2e passed on Calibration + Sepolia: 2 models archived and registered (`goal4-e2e/REPORT.md`). |
| Archive pilot | `hf-archive/` | SmolLM2-135M archived through the full pipeline; registered as `archive/huggingfacetb/smollm2-135m-instruct`. |

### Open items in phase 1

- [x] Goal 3 UI fixes (v2, 4056e5b): header readable, tabs styled, front matter hidden (hash still on original bytes), mobile badge fixed, entry bundle 399 kB.
- [x] Publish the web UI on IPFS: pinned on Pinata, CID `bafybeih2up7nbko4fpad6ffaixzua76mvivjk34fjskaa5blwgcoxcfckq` (matches release/manifest.json).
      Working link: https://bafybeih2up7nbko4fpad6ffaixzua76mvivjk34fjskaa5blwgcoxcfckq.ipfs.dweb.link/ (explorer, model card, files checked on live Sepolia, 1280px and 390px, no console errors).
- [ ] `modelhub.imd.site`: still 404. The imd website job ran without the `ipfs` field; asked the imd dev.
- [ ] UI refinement pass with the imd `impeccable` skill (after the site is published).
- [ ] Cleanup: remove `src/FrontMatter.sol` / `test/FrontMatter.t.sol` (added only to satisfy the contracts skill); fix `release/manifest.json` commit field (says 443cab6).
- [x] Review the Goal 4 result and run its end-to-end script on Calibration and Sepolia (passed; see `goal4-e2e/REPORT.md`).
- [ ] Archiver setup before a scheduled run:
  - [ ] Dedicated archive wallet (its own key, used by nothing else), funded with less than the budget caps:
        USDFC balance + Filecoin Pay deposit below `usdfc_per_month`, ETH below `eth_gas_per_day`. Top it up on a schedule.
  - [ ] Monitor the JSON `report` after every pass and re-arm failed revisions with `retry` (Filecoin copies can fail).
  - [ ] Expect one Sepolia write at a time: N new models need about N rounds of receipt waits.
  - [ ] Do not enable the shipped timer (`run --send`) until the above is in place.
- [ ] Run the archiver for a while on testnet with 10–20 small and medium models; measure cost per TB,
      time per GB and failure rate.
- [ ] Seed the test torrents from a machine that stays on (home PC or seedbox).
- [ ] Gate the archive by licence, with one person who knows the licences reviewing the allowlist.

## Before mainnet (all must be done)

**Contracts**
- [ ] Fix or formally accept the open review items: REL-01, same-commit voting, SS-02 residual, SS-06.
- [ ] Decide whether staking ships at all in v1 or stays frozen.
- [ ] External security review of whatever is deployed.
- [ ] Decide the chain. A commit costs about 1.06–1.6M gas (string storage). On Ethereum L1 that is expensive;
      options are an L2, or storing less on chain (e.g. only the manifest CID).

**Storage and distribution**
- [ ] Filecoin mainnet: payer wallet, USDFC funding plan, a monthly budget cap, and a runway in stablecoins.
- [ ] Decide the archiver's mainnet spending limits: how much it may spend per day (ETH gas) and per month (USDFC).
      The archiver refuses to run if its wallet holds more than the remaining budget, so these caps also set how much
      the dedicated archive wallet may hold and how often it must be topped up from the treasury.
- [ ] At least one always-on seeder; a second pinning service besides Pinata.
- [ ] Ask about Filecoin Plus (datacap for open public data), which could make storage almost free.

**Product and operations**
- [ ] UI deployed to IPFS (+ ENS) with the mainnet addresses; gateway and RPC defaults that don't rate-limit.
- [ ] Written takedown policy (the registry and storage can't be censored; the hosted frontend can hide entries).
- [ ] An "official" badge: a model owner proves a wallet by a file in their own HF repo.
- [ ] Public monthly report: what was archived, TB stored, what it cost.
- [ ] Legal advice on the archive licences and, later, on the token.

## v2 (after mainnet)

**Token and governance**
- Token launched through IMD. Proposal so far: 5% of supply to the archive treasury, 1% trading fee to the
  treasury.
- Governance decides only the archive priority queue and the budget split (storage / seeding / new models).
  The licence allowlist, denylist and takedowns stay outside the vote.
- Limit whale control: per-wallet cap, quadratic voting, or refundable stakes on suggestions.
- Treasury in a public multisig; part converted to stablecoins early to keep 12–24 months of storage paid;
  fees top up the reserve.
- Nothing on the site needs the token: browsing, downloading and publishing stay token-free, and the token
  lives on its own page.

**Archiver and CLI**
- Priority list input for the archiver (produced by governance, Snapshot or a contract).
- BitTorrent v2 / hybrid torrents (`infoHashV2`).
- ERC-1271 (contract wallet) signing for `pushCommitBySig`.
- More storage providers in the manifest (Arweave for small manifests; others as needed).
- Reputation: real attestations and benchmarks (needs an ERC-8004 agent).

## Decisions log

- 2026-12-19: token and governance moved to v2; finish testnet testing first.
- 2026-12-19: archive under `archive/<owner>/<name>`, never the original name; mirror only allowlisted licences.
- 2026-12-19: storage strategy is torrent (free, needs seeders) + Filecoin (paid, provable) + IPFS for manifests.
- 2026-12-19: brand is **Tessera**; redesign canvas and design system approved as the base.
- 2026-12-19: model details and profiles are hybrid: free signed IPFS docs, plus a small ownerless `TesseraPointers` contract for the write-once model/dataset type, indexer anchors and an optional on-chain pointer.
- 2026-12-19: community discussions run on Nostr, with indexers keeping copies on IPFS (Phase 3).
- 2026-12-19: archive repos are owned by a multisig (Safe) and the bot is only a maintainer; `ClaimEscrow` comes later.
- 2026-12-19: PyPI name is `tessera-hub` (it installs the `tessera` command); a PEP 541 request for `tessera` runs alongside.
