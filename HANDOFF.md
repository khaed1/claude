# Tessera: handoff

Start here. This page explains the whole project: what it is, what exists, where every piece lives, the
rules to follow, and what comes next. Last updated 2026-12-21.

> **Branch:** all of the work is on **`claude/kind-shannon-ipnors`** of `github.com/khaed1/claude`, not on `main`.
> `main` holds only an unrelated guide (the root `README.md` is about running an IMD worker on a VPS; ignore it).
> Snapshot used for this page: commit `db3dfa4`.

---

## 1. What Tessera is

**Tessera** ("Open models, held by everyone.") is a censorship-resistant, non-KYC, decentralized hub for AI
models (and later datasets): think Hugging Face, but nobody can delete a model or lock people out.

- Every model **version** is a commit recorded in an **ownerless, immutable registry contract** (Ethereum
  Sepolia testnet today).
- The commit points to a **manifest** on IPFS (`modelhub.manifest/1`) that lists every file with its SHA-256,
  and where to get it: HTTPS mirrors, **Filecoin** storage providers, **IPFS**, **BitTorrent**, Arweave.
- Clients (the `tessera` CLI and the static web app) download from whichever source works and **check every
  file against the manifest**, so no server has to be trusted.
- **Decentralization is the top priority.** Prefer designs where no single company, key or server can block,
  edit or delete anything. The hosted frontend may hide entries; the registry and storage can't be censored.

The project started as a series of jobs ("goals") built by the **imd.fun** AI-worker swarm (IdentityMD).
Their outputs were reviewed, patched and continued in this repository.

---

## 2. Where everything is

| Path | What |
|---|---|
| `HANDOFF.md` | This page |
| `imd/ROADMAP.md` | Phases, open items, pre-mainnet checklist, v2 (token), **decisions log** |
| `imd/tessera-mechanics/README.md` | How the system works now, what contracts/off-chain parts are still needed, approved decisions |
| `imd/tessera-mechanics/GAPS.md` | Design vs site inventory: missing pieces per screen, unbuilt screens, build order |
| `imd/tessera-mechanics/{A,B,C,D}-*.md` | Four review reports (contracts, storage, social/data, clients) |
| `imd/e2e-sepolia/` | First end-to-end test on Sepolia (`REPORT.md`) and **`signing-proxy.py`** (the only thing that reads a private key) |
| `imd/goal4-e2e/REPORT.md` | Archiver (Goal 4) end-to-end run on Calibration + Sepolia |
| `imd/hf-archive/` | How a Hugging Face model is archived (pipeline description + the SmolLM2 pilot files) |
| `imd/testnet-seed/` | Testnet data: `REPORT.md` (all txs), `seed.json` (tx hashes, PieceCIDs), exact on-chain `bundles/`, `eval/` |
| `imd/goal*-*.md`, `imd/job2-*.md` | The original briefs sent to imd.fun |
| `modelhub-cli/` | Python CLI, published as **`tessera-hub`** on PyPI (command `tessera`; `modelhub` still works) |
| `tessera-web/` | Static web app (Vite + React 19 + TS), deployed to IPFS. `RELEASES.md` lists every pinned CID |
| `research/` | Unrelated earlier research; not part of Tessera |
| `LICENSE` | Apache 2.0 (also `modelhub-cli/LICENSE`) |

### Build and test

```bash
cd modelhub-cli && python3.11 -m venv .venv && .venv/bin/pip install -e '.[test]' && .venv/bin/python -m pytest -q
```
```bash
cd tessera-web && npm ci && npx tsc -b && npx vitest run && npm run build
```

Last results: CLI 836 tests pass, `mypy --strict` clean, `twine check --strict` passes. Web: 782 tests pass,
build OK. (System Python may lack `eth_abi`; use a venv.)

---

## 3. Contracts (built by imd.fun, deployed on Sepolia, chain id 11155111)

Source: **https://github.com/identity-md-launches/launch-3792-deploy-goal-s-three-contracts** at commit
`26d45bc` (public). Foundry project: `src/`, `test/`, `docs/SPEC.md`, `docs/DEPLOY.md`, `docs/audit/`,
`launch.json` (deploy order and constructor arguments), ABIs in `abi/`. Copies of the ABIs used by the
clients are in `modelhub-cli/src/modelhub_cli/abis/` and `tessera-web/src/chain/`.

| Contract | Address | Owner | Notes |
|---|---|---|---|
| **ModelRegistry** | `0x733e096be00cd6c20ef0ee06258f4bf48ff3324b` | **none** (ownerless, immutable, no pause, delete, blacklist or upgrade) | The core. EIP-712 domain `ModelRegistry` v1 |
| **AgentReputationAdapter** | `0xfd79f7f9e45f8cdafa5950c000f3a83a83fac026` | none | Links ERC-8004 agents' attestations and benchmarks to registry commits |
| **SecurityStaking** | `0xbdff2623234cc113f38011cffd5b0eb2c42a5ad5` | single wallet `0xf8ad…cdc7` (Ownable2Step) | **Frozen by design.** No stablecoin and no dispute resolver configured, so `stake`, `stakeWithTerms`, `fundBounty` revert. Uses the `BountyPool` library (`src/staking/BountyPool.sol`, not a separate deployment) |

### ModelRegistry in short

- **Repos** are identified by a lowercase, permanent **slug** (`owner/name`, archives use `archive/<hf-owner>/<name>`).
  `repoIdOf(slug)` → `repoId` (bytes32). A repo has `owner`, `pendingOwner`, `maintainer`, `roleEpoch`,
  `relation` (BASE, FINETUNE, QUANTIZED, ADAPTER, MERGE) and `baseRepoId` (lineage, the "model tree").
- **Commits** form a chain per repo: `pushCommit` (direct) or `pushCommitBySig` (EIP-712, relayed;
  `hashPushCommit` gives the digest, `nonces` the signer nonce). `headOf(repoId)`, `commitHashAt`,
  `commitHashesPage`, `getCommit(hash)` → `manifestCID`, author, parent, timestamp.
- **Roles:** the owner or the maintainer can push. `setMaintainer`; `transferRepoOwnership` + `acceptRepoOwnership`
  (two-step). Accepting clears the maintainer and bumps `roleEpoch`.
- **Listing:** `repoCount`, `repoIdsPage`, `derivativesPage(repoId)` (children in the model tree).
- A commit costs about 1.06–1.6M gas (strings stored on chain). Chain choice for mainnet is still open.

### AgentReputationAdapter in short

- `attest(...)` (integrity/claims) and `submitBenchmark(...)` (scores) against a commit, by an **ERC-8004 agent**.
  Identity and reputation registries are passed per call. Reads: `attestationCountOf`, `attestationIdAt`,
  `getAttestation`, `benchmarkCountOf`, `benchmarkIdAt`, `getBenchmark`.
- `submitBenchmark` needs a subject agent with a **different owner** from the evaluator.
- The testnet seed used the public ERC-8004 v2.0.0 registries on Sepolia: Identity
  `0x8004A818BFB912233c491871b3d84c89A494BD9e`, Reputation `0x8004B663056A597Dffe9eCcC1965A193B7388713`
  (evaluator agent #12938, subject #12939).

### SecurityStaking in short

Commit-reveal challenges with a bond, 70/20/10 slash split, N-of-M EIP-712 verdicts. Owner may only
`setTreasury`, `addSupportedStablecoin` (append-only), `setDisputeResolver`, `tuneEconomicParams` (bounded).
**Open review items before it can ship: REL-01, same-commit voting, SS-02 residual, SS-06.** The web app shows
a permanent "frozen" banner; the CLI blocks writes unless `--force-v1-staking`.

### Contracts still to build (approved plan, see `imd/tessera-mechanics/README.md`)

| Contract | Chain | Purpose | Phase |
|---|---|---|---|
| `TesseraPointers` (ownerless, tiny) | Sepolia, later mainnet/L2 | Latest signed details link per repo, write-once model/dataset **type**, "withdrawn version" flag, wallet → profile link, indexer Merkle anchors | 2b |
| `StorageFund` | Filecoin EVM | Per-repo storage payer with no withdraw; anyone can top up; bonded keeper bots renew/repair | 3 |
| `ClaimEscrow` (optional) | Sepolia | Safer claims of archive mirrors by original authors | before mainnet |

---

## 4. imd.fun goals (where each part came from)

All repos are public under `github.com/identity-md-launches/`.

| Goal | Repo @ commit | What | State |
|---|---|---|---|
| Goal 1 | `launch-3792-deploy-goal-s-three-contracts` @ `26d45bc` | The three contracts above, deployed on Sepolia | Done; e2e tested (`imd/e2e-sepolia/REPORT.md`) |
| Goal 2 | `goal-3795-build-python-3-11-cli` @ `48cec2e` | Python CLI: manifest, pin, repo/commit (direct + EIP-712), staking status | Done; heavily extended here in `modelhub-cli/` (torrent, Filecoin, `hf import`, `pull`, `verify`) |
| Goal 3 (job 489c3d9c, change f89494b6) | `goal-3809-build-modelhub-web-static-ipfs-deployabl` @ `4056e5b` | Static IPFS web UI | Done; imported and fully restyled here as `tessera-web/` |
| Goal 4 (job d8424b59) | `goal-3813-build-modelhub-archiver-python-3-11` @ `06918c0` | Hugging Face archiver (budget caps, Filecoin, registry) | Done, judge accepted; e2e passed (`imd/goal4-e2e/REPORT.md`). Not running on a schedule yet |

Token and governance are **v2** (after mainnet), see `imd/ROADMAP.md`.

---

## 5. What is live now

**Sepolia registry: 17 repos.**
- 9 real Hugging Face mirrors under `archive/…`: SmolLM2-135M-Instruct, its GGUF quantizations and a LoRA
  adapter, timm resnet18 / mobilenetv3 / efficientnet_b0, yolos-tiny, whisper-tiny, distilbert + its SST-2
  fine-tune, opus-mt-ar-en, all-MiniLM-L6-v2.
- 3 test publishers from fresh wallets (`mira-labs/…`, `nadia-dev/…` with 3 versions, `oasis-ml/…`).
- 2 early e2e repos (`e2e-test/demo-base`, `demo-ft`).
- First evaluations (SST-2 accuracy 91.06%, CPU latency, integrity), a maintainer change and a two-step
  ownership transfer, and a deliberately bad HTTPS mirror (efficientnet) that clients detect and route around.

Every repo was pulled and verified with `tessera pull` / `tessera verify`. Details: `imd/testnet-seed/REPORT.md`.

**Storage:** files on Filecoin **Calibration** (2 copies, providers `calib.ezpdpz.net` and `calib2.ezpdpz.net`,
which allow browser CORS + Range), manifests pinned on **Pinata**, torrents created (no permanent seeder yet).

**Web app:** latest pin `bafybeifxzn7ww2el5rpipm4fmjoxl333uanyu3d7uyuirzhpoq7e2hnz5e`.
Open it via `https://<cid>.ipfs.dweb.link/` (subdomain gateway). Path gateways like Filebase add a CSP that
blocks the RPC; Pinata's gateway refuses HTML. Long-term: an ENS name + eth.limo. Release history: `tessera-web/RELEASES.md`.

**PyPI:** `tessera-hub` 0.2.0 is ready. Publishing is by GitHub Actions Trusted Publishing
(`.github/workflows/publish-tessera-hub.yml`, triggered by tag `tessera-hub-v*`, environment `pypi`).
**Waiting on the owner** to create the PyPI pending publisher and the GitHub `pypi` environment; see
`modelhub-cli/docs/release-pypi.md`. Don't push the tag until the owner says so.

**Design:** brand book, design system and 16 screens were made as claude.ai artifacts by the previous session
(Design System: https://claude.ai/artifact/MNvoEm6Me3aeRjyExsmtPE, canvas "Tessera, hub redesign":
https://claude.ai/artifact/RGDvZ12q2byvQzi5estSrH). They may be private to the owner. Tokens used in code:
lapis `#2140b5`, vermilion `#e0482a`; fonts Schibsted Grotesk, JetBrains Mono, Readex Pro (self-hosted);
availability strip always in the order BitTorrent, Filecoin, Arweave, IPFS, HTTPS mirror.

---

## 6. Wallets (public addresses only)

| Role | Address |
|---|---|
| Main testnet wallet (publishes archive mirrors, pays Calibration storage) | `0x4b91078b2374c956A65F7Af0999CaE0a935E6821` |
| Test publisher W1 (created `mira-labs/…`) | `0x314fa29556383B326cD71196302A381Eed306A9f` |
| Test publisher W2 (`nadia-dev/…`, was maintainer of `mira-labs/…`) | `0xf298A855dE81d3De359A3347f1447E8055210AEA` |
| Test publisher W3 (`oasis-ml/…`, current owner of `mira-labs/…`) | `0x4B70994428436d76B230b25D849b8E18d422312E` |

**No private key is in this repository, and none may ever be added.** The main key is given to a session by
the owner as the environment variable `TESTNET_KEY`. The CLI never holds a key: with `--send` it asks the RPC
endpoint to sign, and `imd/e2e-sepolia/signing-proxy.py` plays that wallet on 127.0.0.1, reading the key from
the environment. The three test-wallet keys were kept only in the previous session's temporary scratch space, never in the
repo; assume they are lost and make new test wallets if you need them (fund each with a few cents of Sepolia ETH).

---

## 7. Rules (from the owner, still in force)

1. `TESTNET_KEY` may be used for **Sepolia and Filecoin Calibration testnet** transactions only. Never print it,
   log it, or write it to a file; only the signing proxy reads it.
2. **No mainnet transaction of any kind** without the owner's explicit permission. That includes setting an ENS
   contenthash. The owner plans to buy a `.eth` name (`tessera.eth` is taken; `tesserahub.eth` was suggested)
   and set the testnet wallet only as its ENS **Manager**.
3. The repo is **public**. Never commit keys, personal data or the owner's email.
4. Don't send paid or signed imd.fun orders on the owner's behalf. Draft them for the owner to send.
5. Don't put review findings or new ideas on the roadmap until the owner decides. Present options with pros,
   cons and a recommendation; log only approved decisions in `imd/ROADMAP.md`.
6. Don't open a pull request or push to `main` unless the owner asks. Commit on the working branch.
7. The owner writes Egyptian/Gulf Arabic (sometimes English). Answer in the language they used.

---

## 8. Decisions already made (2026-12-19)

- Name **Tessera**; the redesign and design system are the base. Logo simplification and polish come later.
- Model details and profiles: **hybrid**. Free signed EIP-712 JSON docs on IPFS, plus the small ownerless
  `TesseraPointers` contract.
- Community: **Nostr**, with indexers keeping copies on IPFS (Phase 3).
- Archive repos: owned by a **Safe multisig**, the archive bot is only maintainer; `ClaimEscrow` later.
- PyPI: **`tessera-hub`** (installs `tessera`); a PEP 541 request for `tessera` in parallel.
- Licence: **Apache 2.0**.
- Storage: torrent (free, needs seeders) + Filecoin (paid, provable) + IPFS for manifests; Arweave optional.
- Archive only allowlisted licences, under `archive/<owner>/<name>`, never the original name.

---

## 9. Next steps

From `imd/tessera-mechanics/GAPS.md` section 5:

1. **Phase 2a (next):** connect wallet; publisher profiles (read-only first, then edit); move archive repos to a
   multisig owner; add a model/dataset **type** to the manifest, then datasets. The ownership-transfer screen must
   warn that accepting removes the maintainer.
2. **Phase 2b:** `TesseraPointers`, owner editing of details, web publish wizard, claim flow, open indexer
   (signed IPFS snapshots; also fixes the slow first load of the Models list).
3. **Phase 3:** community on Nostr, storage plans / `StorageFund`, configure staking bonds.
4. Ongoing: permanent torrent seeder, a second pinning service, run the archiver on testnet for a while, PyPI
   release, ENS name.

## 10. Known issues

- Models list first load is ~18 s (the Pinata gateway is slow per manifest); repeat visits are ~1 s (manifests
  kept in IndexedDB and re-hashed against their CID).
- The CLI tries HTTPS mirrors before Filecoin; the web app tries Filecoin first.
- Filecoin pieces can't be smaller than 127 bytes; tiny files are skipped there and pinned on IPFS instead.
- Hashes are per file, not per piece; files above ~2 GB should go through the CLI, not the browser.
- Some upstream model cards lack metadata (opus-mt has no task or language; the Swedish LoRA says `language: is`).
- One web test (`reputation.test.tsx`) failed once under load and passed on reruns; watch for flakiness.
- `modelhub-cli/pyproject.toml` project URLs point to `main`, where the code isn't yet: merge the branch to `main`
  (or change the URLs) before the first PyPI release, or the PyPI page links will 404.
- `modelhub.imd.site` is still 404 (pending with the imd dev).
