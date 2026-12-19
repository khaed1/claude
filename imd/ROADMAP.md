# ModelHub roadmap

The plan: finish the testnet phase, refine until the results are trustworthy, then decide on mainnet. The token
and governance come in v2, after the archive has real usage and cost data.

## Phase 1: testnet (now)

| Part | Where | Status |
|---|---|---|
| Contracts (ModelRegistry, AgentReputationAdapter, SecurityStaking) | Sepolia, from `identity-md-launches/launch-3792-…` @ 26d45bc | Deployed and tested end to end (`e2e-sepolia/REPORT.md`). Staking frozen by design. |
| CLI (`modelhub-cli/`, patched goal-3795) | this repo | manifest, pin, repo/commit (direct + EIP-712), torrent, Filecoin (Calibration), `hf import`. 785 tests, mypy strict. |
| Web UI (Goal 3, 489c3d9c) | `identity-md-launches/goal-3809-…` @ 443cab6 | Completed, judge accepted. All views built; 637 tests; reads live Sepolia with no errors. Three UI bugs remain (below). |
| Archiver (Goal 4, d8424b59) | `identity-md-launches/goal-3813-…` | In progress: 7 of 19 items accepted; layout, config, systemd and Dockerfile done; core being built. |
| Archive pilot | `hf-archive/` | SmolLM2-135M archived through the full pipeline; registered as `archive/huggingfacetb/smollm2-135m-instruct`. |

### Open items in phase 1

- [ ] Goal 3 UI fixes (the judge accepted without them; still present at 443cab6):
  - [ ] Model card header: slug, owner and "slugs prove nothing" text squashed and unreadable.
  - [ ] Tabs (Model card / Files / Reputation) unstyled.
  - [ ] README YAML front matter shown as text.
  - [ ] Minor: chain badge clipped on mobile; JS bundle over 500 kB.
- [ ] Review the Goal 4 result and run its end-to-end script on Calibration and Sepolia.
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
