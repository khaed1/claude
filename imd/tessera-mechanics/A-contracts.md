# A. Can the deployed contracts power the new Tessera design?

Scope: ModelRegistry, SecurityStaking and AgentReputationAdapter (source in `scratchpad/src/c3`), checked against the design artboards in `scratchpad/canvas/project`. Paths below are relative to `src/c3` unless they say otherwise. No transactions were sent. I did a few read-only `eth_call`s on Sepolia (public RPC) to see what is live right now.

**Live state on Sepolia (read 2026-12-19):** `repoCount()` = 5. On SecurityStaking: `supportedStablecoinCount()` = 0, `disputeResolver()` = 0x0, `positionCount()` = 0, and `owner()` and `treasury()` are both `0xf8ad…cdc7`. On the Adapter: 0 attestations and 0 benchmarks.

**Short answer:** The registry already covers the core of the design: repos, versions, lineage, owner and maintainer, two-step transfer, signed pushes and proofs. Everything social or editable lives off-chain by design: description, tags, links, profiles, likes, pulls and discussions. Most gaps can be filled with **one small new events-first contract placed next to the registry**. No new registry is needed. **Security bonds do not work today**: the staking contract has never been configured (no token, no dispute panel).

---

## 1. What the contracts actually do

### 1.1 ModelRegistry (ownerless, immutable)

**Data it stores** (`src/interfaces/IModelRegistry.sol:14-43`)
- One `Repo` record per `repoId = keccak256(slug)`, with these fields:
  - `owner` (the "cold" key) and `pendingOwner`
  - `maintainer` (the "hot" key; only one)
  - `roleEpoch`, `createdAt`, `commitCount`
  - `relation`, one of BASE / FINETUNE / QUANTIZED / ADAPTER / MERGE
  - `baseRepoId` and `headCommitHash`
- One `Commit` record per commit: `commitHash`, `parentHash`, `repoId`, `index`, `timestamp`, `author`, `manifestCID` (1-128 bytes) and `changelogURI` (up to 256 bytes).
- Lists: all repo ids, each repo's derivatives, and each repo's commit history (`ModelRegistry.sol:26-34`).

**What it does not store:** any kind or type (model vs dataset), name, description, tags, licence or metadata. All of that sits only in the manifest JSON behind `manifestCID`.

**Functions**

| Function | Who can call it | Effect |
|---|---|---|
| `createRepo(slug, baseRepoId, relation)` (`:41-70`) | anyone, first come | Caller becomes owner. Slug rules: 3-96 characters of `a-z0-9-_./`, lower case only (`ModelHubSpec.sol:98-108`). BASE must have no base; every other relation must have one (`:120-122`). The base must exist. Lineage can never be changed afterwards. |
| `transferRepoOwnership(repoId, newOwner)` (`:73-77`) | owner | Sets `pendingOwner`. Calling it with 0x0 cancels. The offer never expires, and a new call overwrites the old one. |
| `acceptRepoOwnership(repoId)` (`:80-96`) | the pending owner | Swaps the owner, **clears the maintainer**, bumps `roleEpoch`. |
| `setMaintainer(repoId, m)` (`:99-107`) | owner | Sets or clears the maintainer and always bumps the epoch (this also cancels any signed pushes still waiting). |
| `pushCommit(...)` (`:112-118`) | owner or maintainer | Linear history only: `parentHash` must equal the current head (`:343-344`). |
| `pushCommitBySig(..., signer, deadline, sig)` (`:121-135`) | anyone relays it; the signer must be the owner or maintainer at execution time | EIP-712 `PushCommit`, which includes the nonce and `roleEpoch` (`ModelHubSpec.sol:24-26`). Works with smart-contract wallets through ERC-1271. |
| `invalidateNonce(repoId)` (`:144-151`) | anyone (affects only their own nonce) | Cancels that caller's own outstanding signed pushes. |

**Views:** `getRepo`, `slugOf`, `derivativesPage`, `commitHashesPage`, `headOf`, `commitHashAt`, `isRepoWriter`, `roleEpoch` and others (`:156-300`). The derivative and commit lists are paginated, at most 100 entries per call.

**Events** (`IModelRegistry.sol:47-65`):
- `RepoCreated(repoId, owner, baseRepoId, relation, slug)`, with **`baseRepoId` indexed**
- `CommitPushed(...)`
- `RepoOwnershipTransferStarted` and `RepoOwnershipTransferred`
- `RepoMaintainerSet`, `RoleEpochBumped`, `NonceInvalidated`

**Powers:** the maintainer has the same content power as the owner, since both can push any manifest. Only the owner can change the maintainer or transfer the repo. There are no "BySig" versions of create, transfer, accept or setMaintainer, so each of these needs a transaction from the owner (or pending owner) address itself.

### 1.2 SecurityStaking (Ownable2Step, configurable)

- **Owner controls** (`SecurityStaking.sol:113-157`): `setTreasury`, `addSupportedStablecoin` (append-only, at most 32), `setDisputeResolver(resolver, N)` and `tuneEconomicParams`. The bounds are: minimum stake 10 to 1M coins (starts at 100), challenge period 1 to 14 days (starts at 7), bounty fee up to 15% (starts at 5%).
- **Staking:** `stake` / `stakeWithTerms(commitHash, token, amount, termsHash)` (`:180-220`). Anyone can stake on **any existing commit**, the publisher included. Each position is tied to one commit (one version) and copies the current terms at the moment of staking.
- **Bounties:** `fundBounty(commitHash, token, amount)` (`:223-238`) shares a bounty among that commit's stakers.
- **Release:** `release` (`:241-260`) returns stake plus bounty to the auditor after `challengeDeadline`.
- **Challenge flow:**
  - `commitChallenge` / `commitChallengeInRound`: the challenger posts a bond of 10% of the stake (`:277-301`).
  - `revealChallenge` within 1 day (`:304-326`).
  - `resolveDispute` / `resolveDisputeWithAward`: an N-of-M EIP-712 verdict from the panel of the `IDisputeResolver` contract (ERC-8004 agents) (`:343-395`).
  - If upheld, the stake is split 70% whistleblower, 20% treasury, 10% dispute fee. If rejected, the bond goes 90% to the treasury and 10% as dispute fee. If the oracle stays silent for 14 days, everyone is refunded.
- **Payouts:** all payouts are pull-credits, collected with `withdraw`.
- **Views:** `totalStaked(commitHash, token)` gives the live stake per version. `getPosition` gives per-position state.
- **Today none of this can run.** Until a stablecoin and a resolver are set, `stake` and `fundBounty` revert (`SPEC.md:239`). Both are 0 on Sepolia. No dispute-resolver contract exists anywhere in the repo (`docs/DEPLOY.md:27`).

### 1.3 AgentReputationAdapter (ownerless, immutable)

- **`attest(identityRegistry, agentId, commitHash, schema, claimHash, claimURI)`** (`AgentReputationAdapter.sol:32-65`). Any authority of an ERC-8004 agent can record a claim about any existing commit: the agent's owner, an approved address, an operator or the agent wallet (`:163-172`). `schema` is free-form, for example `keccak256("modelhub.audit.safe/1")`.
- **`submitBenchmark(BenchmarkInput)`** (`:67-130`). Records a numeric score with `benchmarkTag`, `value`/`decimals` and a result URI and hash. It also writes ERC-8004 reputation feedback about a separate `subjectAgentId`, which must be a different agent with a different owner (`:87-93`). A model is not an agent, so this "subject" is awkward for model evaluations. The subject's owner can also block it (`SPEC.md:644`).
- **Indexes:** `attestationIdAt` and `benchmarkIdAt` per commit.
- **Not verified:** whichever identity registry the caller passes in is accepted without checks. Anyone can deploy a fake registry and call their agent "evals.agent" (`docs/audit/adapter.md:60-66`). So "Verified" really means "signed by agent X in registry Y", and the client has to decide which registries to trust.

---

## 2. Screen-by-screen support matrix

Legend: **Yes** = works today from chain data plus the manifest. **Partly** = possible but awkward or incomplete. **No** = needs something new.

### Model page (Model, ModelFiles, ModelVersions)

| Design feature | On-chain today? | How | What is missing |
|---|---|---|---|
| Name "qwen/Qwen3-8B" | Partly | `slugOf`, which is always lower case | Mixed-case display name must come from manifest or metadata. Namespaces are not reserved: anyone can register `qwen/...` first. |
| Purpose, description, tags, task, languages, params | No | — | Not in the manifest schema (`modelhub-cli/docs/manifest.md`) and not on-chain. Needs signed metadata (V2-1). |
| Licence chip | Yes | manifest `license`, per commit | Locked to a version, exactly as the design wants. |
| README "matches what the publisher signed" | Yes | manifest `readme.sha256` | — |
| Version N, updated X ago, published by | Yes | `commitCount`, `Commit.timestamp`, `Commit.author` | "Published by qwen" needs a profile (V2-2). For archived commits the author is the archive bot. |
| Versions list, proof (version id, manifest CID, block, signer) | Yes | `CommitPushed` log (block number), `getCommit` | — |
| Pin a version `@v2` | Yes | `commitHashAt(repoId, 1)` | — |
| Files, builds, fingerprints, Get it | Yes | manifest builds and shards, sha256, bittorrent | "Last change in version X" is worked out by comparing manifests. |
| Where it lives, copies, health | No (off-chain) | manifest `sources` lists where copies are | Live health comes from off-chain checkers. Paid storage is the storage-funding agent's area. |
| Model tree: "Trained from" | Yes | `Repo.baseRepoId` | — |
| Fine-tunes 41 / Quantized 18 / Adapters 9 / Merges 3 | Yes | `RepoCreated` filtered by indexed `baseRepoId`, grouped by `relation`, or `derivativesPage` + `getRepo` | Counts are **self-declared and can be spammed** (anyone can attach a repo to any base). Clients should also count by owner or bond. A MERGE has only one on-chain parent; the others are in the manifest `mergeParents`. |
| Evaluations "Signed by evals.agent, 79.5" | Partly | `benchmarkIdAt(commit)` + `getBenchmark`, or `attest` with an eval schema | Needs an ERC-8004 identity and reputation registry plus a dummy `subjectAgentId`. "Verified" should read "Signed". Clients need a list of identity registries they trust. |
| Self-reported benchmarks | Yes (off-chain) | README | — |
| Security "$1,200 bond backs this version" | Partly (blocked) | `totalStaked(commit, token)` summed over `supportedStablecoinAt` | Cannot be used until the owner adds a token and a resolver. A bond **disappears after 7 days** when the auditor releases it, so the badge needs wording like "backed until <date>". |
| Pulls 12.4k, Likes 1.8k | No, and should stay off-chain | — | Estimates from peers and gateways. Likes are signed messages and can be faked with many wallets (sybil). |
| "Verified" badge next to the name | No | — | Undefined. It must be an off-chain check (HF, ENS or domain proof) or a trusted attestation (V2-4). |
| Storage FAQ: "publisher can mark a version as withdrawn" | No | — | Needs an event (V2-1 `VersionStatus`). |

### ModelEdit

| Design feature | On-chain today? | How | What is missing |
|---|---|---|---|
| Edit description, tags, links "free, by signing" | No | — | There is no on-chain hook. Option 1: an off-chain EIP-712 document on IPFS (free, but hard to find without an indexer). Option 2: an anchor event, relayed (V2-1). |
| Licence changes need a new version | Yes | new `pushCommit` with a new manifest | — |
| Base model changes with a new version | **No: design conflict** | `baseRepoId` is set once in `createRepo` and never changes (`ModelRegistry.sol:55-65`) | The UI must say "base model is permanent; a different base needs a new repo". The ModelEdit "What changes how" list is wrong on this point. |
| Who can edit: owner + maintainer | Yes | `getRepo().owner/maintainer`, `isRepoWriter` | Only one maintainer slot ("maintained by 2 wallets" means owner + maintainer). |
| Change maintainer | Yes | `setMaintainer` (owner only, bumps epoch) | — |
| Two-step transfer of ownership | Yes, exactly | `transferRepoOwnership` → `acceptRepoOwnership` | The accept step clears the maintainer. Offers never expire. |
| Edit history | Partly | versions from `CommitPushed`; role changes from events | Metadata edit history needs the V2-1 events. |

### Publisher (profile)

| Design feature | On-chain today? | How | What is missing |
|---|---|---|---|
| Display name, bio, links, avatar | No | ENS is read directly | Needs a profile pointer (V2-2). Link verification ("the site names this wallet") is checked off-chain by clients. |
| Models list, datasets count | Partly | `RepoCreated` indexed by `owner`, plus `RepoOwnershipTransferred` | Model vs dataset needs `kind` (V2-1/V2-3). |
| Activity (published, edited, added copy, added bond) | Partly | `CommitPushed`, `Staked` | Edits need V2-1. Copies need the storage contract. |
| $3,400 in bonds | Partly (blocked) | `Staked` / `Released` events | Same block as above. |
| Sign in by signing a message | Yes (off-chain) | SIWE, no contract | — |

### PublisherArchive (claim flow)

| Design feature | On-chain today? | How | What is missing |
|---|---|---|---|
| Archive bot publishes mirrors | Yes | `createRepo("archive/<owner>/<name>")` + push | — |
| Credits the original HF author | Partly | manifest `links[rel=source]` (`modelhub-cli/docs/hf.md:19-21`) | No structured author field. Add `origin` to the manifest or attest it on-chain (V2-4). |
| Claim: sign in → prove HF account → accept | Partly | the two-step `transferRepoOwnership` / `acceptRepoOwnership` exists exactly | The **archive key decides every claim and must send one tx per claim**. That is centralized (see section 4). |
| After a claim the page is "qwen/Qwen3-8B" | **No** | slug is permanent | The slug stays `archive/qwen/qwen3-8b` forever. Only a display alias in metadata is possible. |
| "Versions and history move with the model" | Yes | the repo keeps its commits | Old commits still show the archive address as author. The UI should label them "mirrored by Tessera Archive". |

### Publish and Storage

| Design feature | On-chain today? | How | What is missing |
|---|---|---|---|
| Create repo + Version 1 | Yes | `createRepo` + `pushCommit` | Two txs. "Registry record: Free" is wrong: it costs gas. Gasless is only possible through an ERC-4337 paymaster, because `createRepo` has no signed variant. |
| Optional security bond | Partly (blocked) | the publisher can call `stakeWithTerms` on its own commit | Needs configuration. In this design the publisher is just one possible "auditor". |
| Filecoin / Arweave / Keeper / Sponsor | No | — | Storage-funding agent. Hooks are listed in V2-5. |

### Datasets (Dataset, Datasets)

| Design feature | On-chain today? | How | What is missing |
|---|---|---|---|
| Datasets as first-class repos | Partly | a dataset can be a BASE repo with a manifest | **No kind field anywhere.** Datasets and models share one slug space and one list. A derived dataset (filtered, translated) would have to misuse FINETUNE. |
| Subsets, splits, rows, columns, viewer | No (manifest) | — | Needs new manifest fields (`kind: dataset`, `splits`, `format: parquet`, `rows`). |
| "Used by models" (self-reported) | Partly | manifest `links[rel=dataset]` (`SPEC.md:181`) | Should be a structured `datasets: [repoId]` field so it can be indexed. |

### ModelCommunity

| Design feature | On-chain today? | Notes |
|---|---|---|
| Signed posts on IPFS, hide poster, no gas | No (off-chain by design) | Discussion-anchor agent. |
| Proposal "becomes version 2" | Yes | The proposer prepares the manifest. The owner signs `pushCommitBySig`; anyone (even the proposer) relays and pays the gas. Use `changelogURI` to point to the proposal. |

---

## 3. Proposed minimal "v2" set (all of it sits next to the existing registry)

The rule throughout: **keep ModelRegistry as it is.** New contracts are ownerless and immutable, they read the registry for authorization, and they are events-first.

### V2-1 `RepoMetadata`: editable details, kind, withdrawn flag (new, small, recommended)

**Why:** the design's "free signed edits", edit history, the withdraw flag and dataset kind all need one canonical, ordered, discoverable record. With off-chain documents alone, clients cannot find the latest one without trusting an indexer. This contract gives an ordered anchor, and any party can relay it.

```solidity
interface IRepoMetadata {
    event MetadataUpdated(bytes32 indexed repoId, address indexed signer, uint64 roleEpoch, uint256 nonce, string cid);
    event KindDeclared(bytes32 indexed repoId, uint8 kind);          // 0 model, 1 dataset, 2 space...
    event VersionStatus(bytes32 indexed repoId, bytes32 indexed commitHash, uint8 status, string reasonURI); // 1 withdrawn, 2 deprecated, 0 normal

    function updateMetadata(bytes32 repoId, string calldata cid) external;              // requires registry.isRepoWriter(repoId, msg.sender)
    function updateMetadataBySig(bytes32 repoId, string calldata cid, address signer,
        uint256 deadline, bytes calldata sig) external;                                    // EIP-712, nonce + registry.roleEpoch in the digest; anyone relays
    function declareKind(bytes32 repoId, uint8 kind) external;                            // owner only, write-once
    function setVersionStatus(bytes32 repoId, bytes32 commitHash, uint8 status, string calldata reasonURI) external; // writer; commit must belong to repo
    function latestMetadata(bytes32 repoId) external view returns (string memory cid, address signer, uint64 at);
    function kindOf(bytes32 repoId) external view returns (bool declared, uint8 kind);
}
```

**How it works**
- Authorization uses `IModelRegistry.isRepoWriter`, `getRepo().owner`, `roleEpoch` and `repoOfCommit`. Because the epoch is in the digest, a removed maintainer's signed edits stop working.
- The metadata JSON (`tessera.metadata/1`) holds `displayName`, `purpose`, `description`, `tags[≤12]`, `task`, `languages`, `links`, `params`, `alias`.
- The design's "free and instant" promise still holds. The wallet signs, and the client shows the document straight away from IPFS. A relayer (the Tessera gateway or anyone) anchors it later, which costs about 30-50k gas. The relayer cannot forge or reorder edits, only delay them, and the user can always submit it themselves.

**Datasets:** `declareKind` plus a required manifest field `kind` in `modelhub.manifest/2`. Clients use the on-chain kind when it is declared and otherwise fall back to the first commit's manifest. Lineage relations stay as they are. For datasets, read FINETUNE as "derived".

### V2-2 `ProfileRegistry`: wallet profile (new, tiny)

```solidity
event ProfileUpdated(address indexed account, string cid, uint256 nonce);
function setProfile(string calldata cid) external;
function setProfileBySig(address account, string calldata cid, uint256 deadline, bytes calldata sig) external; // ERC-1271 aware
function profileOf(address account) external view returns (string memory cid, uint64 at);
```

The profile JSON holds display name, bio, links and avatar. ENS stays the source for names and avatars when present. Link verification is done by clients (the website or HF profile must name the wallet). No admin, no deletion: a profile is only ever replaced. This could be merged into V2-1 as one "TesseraMeta" contract to save one deployment.

### V2-3 Datasets: no registry change

As covered in V2-1: `KindDeclared` plus the manifest fields `kind`, `splits[]`, `rows`, `columns` and `datasets: [repoId]` (training data). This is a **CLI and manifest schema change**, not a contract change.

### V2-4 `ClaimEscrow`: make archive claims less dependent on one key (new, optional but recommended)

**Why:** today the archive owner key alone decides who the real author is and must send each `transferRepoOwnership` itself.

```solidity
event ClaimRequested(bytes32 indexed repoId, address indexed claimant, string proofURI, uint64 executableAt);
event ClaimContested(bytes32 indexed repoId, address indexed by, string evidenceURI);
event ClaimExecuted(bytes32 indexed repoId, address indexed claimant);
function adopt(bytes32 repoId) external;                 // calls registry.acceptRepoOwnership after the archive offered the repo
function requestClaim(bytes32 repoId, address claimant, string calldata proofURI,
    bytes[] calldata attestorSigs) external;             // M-of-N attestors (e.g. ERC-8004 agents) confirm the HF proof
function contest(bytes32 repoId, string calldata evidenceURI) external;
function executeClaim(bytes32 repoId) external;          // after a 3-day delay if not contested: registry.transferRepoOwnership(repoId, claimant)
function setBotMaintainer(bytes32 repoId) external;      // keeps the hot archive bot as maintainer until claimed
```

The escrow becomes the owner of archived repos. The bot pushes upstream updates as maintainer only. The claimant then calls `acceptRepoOwnership` themselves, which is the design's "accept the transfer" step. Without this contract, the minimum safe setup is: owner = a Safe multisig, bot = maintainer.

Optionally, the same attestors can record `attest(schema="tessera.origin/1")` linking the archive repo to its HF origin. That gives a structured, on-chain "original author" credit.

### V2-5 Hooks the storage-funding contract should use (handled by another agent)

- Key everything by `(repoId, commitHash)` and check `commitExists` / `repoOfCommit`.
- Read `getCommit(commitHash).manifestCID` so storage proofs can name the exact pieces.
- Emit `StorageFunded(repoId, commitHash, network, payer, amount, until)` so the model page can show "kept until".
- Note: Filecoin payments in USDFC happen on Filecoin, which cannot call the Sepolia registry. Either treat ids as opaque and verify off-chain, or deploy the fund on the same chain as the registry.

### V2-6 Discussion anchor (handled by another agent)

Only if needed: `event Posted(bytes32 indexed repoId, bytes32 indexed threadId, address indexed author, string cid)`. The design says "no gas", so this is optional batching.

### What needs **no** contract

Likes, pulls, follow, hide poster, link verification, sign-in (SIWE), search and filters. A public, open-source indexer (a subgraph, or a CLI `index` command) rebuilds everything from events, and anyone can run one.

### Staking: configuration, not code

1. Owner calls `addSupportedStablecoin` (Sepolia USDC or a test token).
2. A real `IDisputeResolver` with an ERC-8004 panel is deployed, and `setDisputeResolver(resolver, N)` is called.
3. Ownership of the staking contract moves to a multisig, with the treasury set to a splitter (`SPEC.md` section 9 warns that the treasury can hold positions open).

---

## 4. Risks and bugs that would break the designed UX

1. **Bonds are dead on Sepolia.** No token and no resolver, so the "Add a security bond" step and the Security panel will revert or show $0. Also, SecurityStaking has an **owner EOA (the same address as the treasury)**. That is a centralization point that conflicts with "decentralized first".
2. **The bond badge is temporary.** An auditor can `release` after `challengeDeadline` (7 days, `SecurityStaking.sol:247`), and then `totalStaked` for that version drops. The copy "You get the bond back when the challenge window ends" and "$1,200 backs this version" need a "until <date>" state. A new version needs a new bond.
3. **Archive key centralization.** The bot address `0x4b91…6821` owns every mirror. If it is compromised, an attacker can offer all of them to itself (`transferRepoOwnership` followed by its own accept). If it is lost, nothing can ever be claimed. Each claim is a manual tx by that key. Fix: V2-4, or at least a Safe owner plus a bot maintainer.
4. **The slug never changes.** A claimed `archive/qwen/qwen3-8b` can never become `qwen/qwen3-8b`, yet the design shows the claimed model under `qwen/`. Meanwhile anyone can squat `qwen/qwen3-8b` today (first come, `ModelRegistry.sol:49-50`). "Verified" and display aliases must come from metadata plus off-chain proofs, and the UI should warn about look-alike namespaces.
5. **The base model cannot change.** The ModelEdit screen lists "Base model" under "new version". On-chain it is permanent.
6. **Author attribution.** In the mockups, the versions and replies of claimed models show "Published by qwen" but "Signed by 0x4b91…6821" (the archive bot). The UI must show who actually signed each commit.
7. **Lineage counts can be spammed.** Anyone can declare any repo as their base. Rank or filter derivatives by owner reputation, bond or pulls. Do not show raw counts as an endorsement.
8. **"Verified" evaluations.** The Adapter accepts any identity registry and does not verify scores. Show "Signed by", and keep a client-side list of trusted ERC-8004 registries. `submitBenchmark` needs an unrelated `subjectAgentId` that the subject's owner can block. For model evals, `attest` with an eval schema is simpler.
9. **Spec mismatch:** `mergeParents` holds repoIds in `SPEC.md:183` but commit hashes in `modelhub-cli/docs/manifest.md:86`. Pick one before indexers depend on it.
10. **"Registry record: Free"** in Publish is wrong (gas for `createRepo` + `pushCommit`). Signed relaying works for later pushes only.
11. **Pending offers never expire.** A forgotten `pendingOwner` stays valid forever. The claim UI should cancel stale offers with `transferRepoOwnership(id, 0x0)`.
