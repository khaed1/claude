# C. Profiles, metadata edits, community and the data layer: how they can work without a server

Written 19 Dec 2026. Sources: contracts in `src/c3/src` (ModelRegistry, AgentReputationAdapter, SecurityStaking), the old web UI (`goal-3809-…`), the new design screens, and the web links cited below. I sent no transactions and read no keys.

## 0. Starting facts

- **The registry keeps very little.** ModelRegistry stores, for each repo, `owner`, `pendingOwner`, `maintainer`, `roleEpoch`, `relation`, `baseRepoId` and the head commit. Each commit stores `manifestCID`, `changelogURI` and `author`. The events are `RepoCreated`, `CommitPushed`, `RepoOwnershipTransferred`, `RepoMaintainerSet` and `RoleEpochBumped`. There is no field for a description, tags or a profile. The registry is immutable, so all of that has to live in new small contracts or in off-chain signed data.
- **The old UI does not scale to the design.** It reads the chain with view calls only: `repoCount`, then `repoIdsPage` in pages of up to 100, through PublicNode's Sepolia RPC, and fetches files from `gateway.pinata.cloud` with CID checks. That works for a few hundred repos. It cannot produce "12,480 models" with facet counts, because task, size and licence live inside each manifest on IPFS, so filtering would mean 12k fetches per visit.
- **"Sign in" needs no server.** [SIWE / ERC-4361](https://eips.ethereum.org/EIPS/eip-4361) exists so a *server* can issue a session cookie. A static site has no server and no session to protect, because every write is signed on its own. So:
  - "Sign in" means connecting the wallet (EIP-1193 `eth_requestAccounts`). Showing the "Edit profile" button is purely cosmetic; security comes from the signature on each save.
  - Use one SIWE-style signature only to authorise a **session key**: a key made in the browser, allowed to sign *social* actions (post, like, hide) for e.g. 7 days. That avoids a wallet pop-up for every reply. Profile and metadata saves stay signed by the wallet itself.
  - On IPFS gateways the page's origin changes with each gateway and CID, so SIWE's `domain` check means little. Rely on a fixed EIP-712 domain instead (`name: "Tessera"`, `chainId`) and on the limited scope of the session key.
  - Smart-contract wallets need [ERC-1271](https://eips.ethereum.org/EIPS/eip-1271) and [ERC-6492](https://eips.ethereum.org/EIPS/eip-6492) signature checks, which are one `eth_call` each.

## 1. One building block: the "Tessera signed object"

Profiles, metadata edits, posts, likes, hide lists and follows can all use **one format**:

```
{ type: "profile" | "repoMeta" | "post" | "reaction" | "muteList" | "follow" | "proposal" | "approval",
  signer: 0x…, seq / createdAt, prev: <CID of previous version or null>,
  target: repoId | commitHash | postCID, roleEpoch (repoMeta only), body: {...} }
+ EIP-712 signature (or session-key signature + wallet delegation)
```

- **Storage:** the object is put on IPFS as dag-json, and its CID is computed in the browser.
- **Transport:** the hard problem is how other people find the object without a company server. The recommended transport (detailed in section 3) is publishing to **several Nostr relays plus any number of open-source Tessera indexers**. Both are run by independent people and can be reached from a browser.
- **Anchoring (optional but important):** any indexer can periodically put the Merkle root of the objects it has seen into a tiny `Anchor` contract (`anchor(root, cid)` emits an event). This proves an object existed by a certain block, at a cost of one transaction per batch, not per user. This is what makes the roleEpoch rule in section 2 work.

## 2. Profiles

### Where the pointer to a profile lives

| Option | Cost to user | Censorship resistance | Discoverable by a static client? | Notes |
|---|---|---|---|---|
| (a) `ProfileRegistry.setProfile(cid)` event | One tx. Roughly 30k gas, which is a few cents at ~1 gwei on L1 ([Dec 2026 gas](https://coinstats.app/news/c575365bda9960666f4b27a7cd3d6d7cc4ebf18130c505ee766931593fa91e72_Ethereum-Gas-Fees-Explained-How-Gas-Is-Calculated-and-What-a-Transaction-Costs-Today/); spikes to ~8 gwei), under $0.01 on an L2 | Highest | Yes: `getLogs` filtered by address, or a view call | Contradicts the design's "free". Use it as an optional "Pin to chain". |
| (b) ENS text records ([ENSIP-5](https://docs.ens.domains/ensip/5): `description`, `url`, `com.github`; `avatar` per [ENSIP-12](https://docs.ens.domains/ensip/12)) | L1 tx per record | High | Yes, but only for wallets that have an ENS name | Read these as a *fallback* and for the name/avatar. Don't require ENS. |
| (c) EAS attestations ([Sepolia EAS](https://cdn.jsdelivr.net/npm/@ethereum-attestation-service/eas-contracts@1.9.0/deployments/sepolia/EAS.json) `0xC267…815e`) | On-chain: a tx that stores data. Off-chain: free | On-chain: high | On-chain: yes. Off-chain: same discovery problem as (d); the easscan index is a company service | Gives nothing (a) doesn't. Off-chain EAS is just EIP-712, so the schema could be borrowed for compatibility. |
| (d) Signed doc spread through relays and indexers | Free | Medium-high (many relays and indexers; client merges them) | Yes, if at least one source still carries it | Matches the design. Risk: a source can hold back a *newer* doc. Mitigate with `seq` and by querying more than one source. |

**Recommendation:** use (d) as the main path, with (b) read for name and avatar. Offer (a) as an optional "keep on chain" action through a generic `Pointers` contract that is also used for metadata (below). If (a) exists, it wins over (d) only when its `seq` is higher.

### Link verification ("each one names this wallet")

The profile doc claims a link. The linked page must contain the text `tessera:0x7a3f…c2d1`. **Each visitor's browser checks this directly.** I tested the CORS headers from this sandbox:

| Link | Endpoint the browser reads | Browser-readable? |
|---|---|---|
| GitHub gist | `gist.githubusercontent.com/<user>/<id>/raw` (the profile stores the gist id) | Yes. `access-control-allow-origin: *` (tested). Raw is not subject to the API's 60 requests/hour limit; the [REST API also allows CORS](https://docs.github.com/en/enterprise-cloud@latest/rest/using-the-rest-api/using-cors-and-jsonp-to-make-cross-origin-requests). Also check that the gist's owner equals the claimed handle, which comes from the URL path. |
| Hugging Face profile | `huggingface.co/api/users/<u>/overview`, field `details` (the bio) | Yes. HF echoes back the page's origin (tested). The HTML profile page has no CORS header. |
| Hugging Face repo file | `huggingface.co/<repo>/resolve/main/tessera.txt` | Yes (tested). This is better for orgs, because it proves write access to the repo. |
| Own website | `/.well-known/tessera.txt` | Usually **no**: arbitrary sites don't send CORS headers. |
| Own website, DNS fallback | TXT record `tessera=0x…` read through DoH (`cloudflare-dns.com`, `dns.google`) | Yes, `*` (tested). DoH providers are third parties, but the browser can query two of them. |

**How to show results honestly:**
- Show a badge per link with the source and time: "Checked by your browser just now", "Couldn't check (site blocks browsers / rate-limited)", or "Doesn't name this wallet".
- Indexers may cache their own check results, labelled "checked by indexer X on <date>".
- Never show a blanket "verified" that was decided once, centrally.

### Other profile elements

- **"Joined March 2026":** the block time of the wallet's first registry event or first anchored object.
- **"Follow":** keep it private by default (stored in the browser). Optionally publish it as a `follow` object.
- **"Publisher facts":** model counts, the 2 maintainers and the bond total all come from registry and SecurityStaking events. "Pulls" cannot be measured honestly (see section 4).

## 3. Model metadata edits (ModelEdit)

**The doc:** `repoMeta { repoId, roleEpoch, prev, body: {purpose, description, tags, task, languages, links} }`, signed by the owner or maintainer. Following the `prev` links gives the edit history.

**Authorization is the hard part.** An off-chain doc has no trustworthy timestamp. A maintainer who has been removed could sign a new doc and put the old `roleEpoch` in it. Rule for a doc with `roleEpoch = e`:
1. The signer must have been owner or maintainer during epoch e. The client can work this out exactly by replaying `RoleEpochBumped`, `RepoMaintainerSet` and `RepoOwnershipTransferred` for the repo.
2. **And** one of these holds:
   - e equals the current `roleEpoch` (read with `getRepo`), or
   - the doc's CID was included in an `Anchor` batch mined before the block where epoch e ended.

**What the hub displays:** the newest valid doc in the current epoch; if there is none, the newest anchored doc from an earlier epoch; if there is none, the README inside the manifest.

**Consequences:**
- Edits stay free and instant.
- A change of maintainer or a transfer makes unanchored edits stale. This is safe, and the new writer simply re-saves.
- The licence stays inside the versioned manifest, as the design already says.

**Pointer:** same as profiles, via relays and indexers. Optionally use a `Pointers.setMeta(repoId, cid)` contract that checks `registry.isRepoWriter(repoId, msg.sender)` on-chain, which settles authorization without any epoch logic. It can also accept a signature submitted by anyone (`setMetaBySig`), so a volunteer relayer can pay the fee.

**Recommendation:** use free signed docs with the epoch-plus-anchor rule, and offer the `Pointers` contract as the optional "on-chain" path. Keep the new contracts on the **same chain as the registry**, so the `isRepoWriter` check is a direct call.

## 4. Community (discussions, proposals, hide)

### Options compared

| Stack | Gasless | Survives without a Tessera server | Identity = the user's Ethereum wallet | Status, Dec 2026 | Verdict |
|---|---|---|---|---|---|
| EIP-712 JSON on IPFS + on-chain anchor per post | No: ~30–60k gas per post. Fractions of a cent on an L2, but a separate chain | Yes | Yes | n/a | Too costly and slow per post. Batch anchoring by indexers gives most of the benefit. |
| **EIP-712 objects carried on Nostr relays + indexers** | Yes | Yes. Hundreds of independent relays, reachable from the browser over WebSocket | Yes, via the signature *inside* the event | Nostr is active | **Recommended** |
| Farcaster (channels per model, mini-apps) | Mostly, but an FID registration and storage are needed | Partly. Snapchain has few operators | An FID linked to a custody address | Sold to [Neynar in Jan 2026](https://www.theblock.co/news/deals/2026-01-21-haun-backed-neynar-acquires-farcaster-after-founders-pivot-to-wallet-app-386549); a further sale was reported in [Oct 2026](https://dealroom.co/news/163046-balaji-s-network-school-buys-farcaster-rebrands-it-network-state-protoco/) (one source only) | Optional cross-posting only. Ownership is unstable. |
| Lens | Sponsored | Lens Chain | Lens account | [Moved from Aave to Mask Network in 2026](https://regional-front.cointelegraph.com/news/aave-transfers-lens-protocol-stewardship-to-mask-network) | Same concern; an extra chain. |
| XMTP | Apps pay fees | Moving to a decentralized network ([update](https://blog.xmtp.org/xmtps-decentralization-update-jan-2026/)) | Yes | Built for private messaging | Not suited to public forums. Could be used later for DMs. |
| Ceramic / OrbisDB | Yes | Node operators | DID derived from the wallet | [ComposeDB deprecated; team moved to Textile/Recall](https://blog.ceramic.network/the-future-of-ceramic-focusing-on-recall/) | Avoid. |
| EAS off-chain | Yes | Has no transport of its own | Yes | Active | Useful as a *format* idea, not as a network. |
| Waku | Yes | Yes | Any key | [Store is "best-effort", no guaranteed availability](https://docs.waku.org/learn/concepts/protocols) | Useful for live updates, not for keeping posts. |

### Key-type issue with Nostr

Nostr events must carry a BIP-340 Schnorr signature ([NIP-01](https://github.com/nostr-protocol/nips/blob/master/01.md)). Ethereum wallets cannot produce one. So:
- The browser's session key is a Nostr key. The wallet signs a one-time EIP-712 delegation: "key K may post as 0x… until T, for social actions only".
- Each event puts the Tessera signed object (or a reference to it) in `content`, with tags `["r", repoId]` and `["e", parentId]`.
- Relays only check the Schnorr signature. **Tessera clients check the wallet delegation and ignore events without one.**
- [NIP-46](https://github.com/nostr-protocol/nips/blob/master/46.md) (a remote signer) is not needed.

### Posting flow

1. Compose the post.
2. The session key signs it. The first time, the wallet signs the delegation.
3. The client publishes to the user's relay list. Defaults are a few public relays plus a relay run by the Tessera project, as one of many.
4. The client also POSTs the object to 2–3 indexers, which pin it on IPFS and include it in their next anchor batch.

### Reading flow

1. Subscribe to `#r=<repoId>` on several relays, and ask indexers for the thread.
2. Merge the results and drop duplicates by object id.
3. Check the delegation and signature, plus ERC-1271 for smart wallets.
4. Build threads from the `parent` field.
5. Apply the viewer's hide list.

### Spam without KYC

- **Per-viewer hide:** a hide list kept in the browser, optionally published as a signed `muteList`. Users can subscribe to other people's lists, e.g. the publisher's or a curator's.
- **Default ranking:** the client ranks posts from wallets with *some* on-chain history first: a published repo, an attestation, a bond, an ENS name, or an older funded wallet.
- **Unknown wallets:** their posts are folded under "N posts from new wallets". Relays may also require [NIP-13 proof of work](https://github.com/nostr-protocol/nips/blob/master/13.md).
- **Indexers and relays may refuse content**, but none of them can stop another one from carrying it.

### Proposals and approvals

- **Proposal:** a `proposal { target: repoId, baseCommit, draftManifestCID, summary }`, where the files were uploaded by the proposer (`tessera propose`).
- **Approval:** an `approval { proposalCID }` signed by anyone. Approvals from the owner or maintainer, from publishers of derivative models, and from evaluator agents get special labels.
- **"Became version 2"** is derived deterministically, so no one has to "mark" it. It is shown when a later `CommitPushed` has `manifestCID == draftManifestCID`, or when its `changelogURI = "tessera:proposal:<CID>"` (adopt this as a CLI convention).

## 5. Data layer: lists, search, trending, counts

| Option | Verdict |
|---|---|
| Browser scanning via RPC | Fine for chain tail-sync and spot checks. Public RPCs cap `getLogs` ranges and rate-limit requests. Manifests would still be 12k IPFS fetches. Use as the **verifier**, not the source. |
| The Graph | Sepolia has no clear indexing-rewards support ([reward eligibility, 2026](https://thegraph.com/blog/rewards-eligibility-oracle/)). The gateway needs an API key in the browser. Fine as an extra for developers, but not a dependency. |
| Ponder (open source, self-hosted, [acquired by the Monad Foundation per Envio](https://docs.envio.dev/blog/best-blockchain-indexers-2026)) / Envio HyperIndex (source-available; needs a HyperSync token) | Use **Ponder or a plain open-source script** as the reference indexer that anyone can run. Avoid Envio because of its token dependency. |
| Static signed snapshot on IPFS + client-side search ([MiniSearch](https://github.com/lucaong/minisearch)) | **Recommended** as the main read path. |

### Recommended architecture: many independent indexers, verified by the client

1. **Open-source indexer (one command).** It reads registry, staking and reputation events, fetches and checks the manifests, and collects signed objects from relays. At block N it writes:
   - a sharded snapshot (repo rows plus facet counts, e.g. `shards/task=text-generation.json`), and
   - MiniSearch index shards of about 1–3 MB each.
2. **Deterministic chain part.** For the same block N, every honest indexer produces the same root CID for the *chain-derived* part. Each indexer signs `{block N, rootCID}` and posts it to the `Anchor` contract (or IPNS / its own ENS contenthash).
3. **What the client does:**
   - Picks the newest root signed by k of the n indexers in a list the user can edit.
   - Downloads the shards from any gateway, verifying them by CID.
   - Spot-checks a few rows against `getRepo` / `headOf`.
   - Scans `getLogs` from block N to the latest block to add anything newer.
4. **Off-chain parts are not deterministic** (likes, posts, metadata docs), because each indexer sees a different set. They are shipped together with the signed objects so the browser can re-check them. Show their counts as "at least".
5. **Fallback:** if no indexer is reachable, fall back to the old UI's paging over view calls ("Showing registry order; filters unavailable").

### Signals

- **Likes:** signed `reaction` objects, counted as one per wallet; a later "unlike" object replaces the earlier like. Likes are cheap to fake with many wallets, so offer "likes from wallets with history" as the default filter.
- **Trending:** a published formula over *verifiable* inputs: likes, new versions, derivative models, attestations, active seeders.
- **Pulls cannot be counted honestly.** Gateway logs belong to whoever runs the gateway, CLI "pull receipts" can be faked with many wallets, and BitTorrent peer counts are a live snapshot, not downloads. Show instead:
  - "38 peers sharing now", scraped by indexers from trackers and the DHT, and
  - optionally "~N downloads through Tessera-run mirrors", labelled as such.

## 6. Design element → mechanism, and wording fixes

| Design element | Mechanism | Honest? / Suggested wording |
|---|---|---|
| Sign in, "no account, no fee" | Wallet connect, plus an optional session-key delegation | OK |
| Profile "Sign and save · saved to IPFS, free" | Signed `profile` object → relays and indexers, pinned | Saving is OK. "Saved to IPFS" is only true while someone pins it → **"Signed and shared with the network. Free."** |
| "All 3 links verified: each one names this wallet" | Each visitor's browser fetches the link (gist raw / HF API / DoH) | **"3 links checked by your browser just now"**, with a per-link failure state. Websites need a DNS TXT record or a CORS-enabled file. |
| mira.eth name and avatar | ENS reverse plus forward resolution | OK (on Sepolia, use Sepolia ENS) |
| Follow | Local, or a public `follow` object | Say "Follow (saved in this browser)" unless published |
| Publisher facts: "38k pulls… estimated from peers seen and gateway requests" | Not measurable | **"Shared by 120 peers this week"** |
| Recent activity | Registry events plus anchored objects | OK |
| Archive "Claim this model … We check it" | The archive bot (a single operator) checks HF, then calls `transferRepoOwnership` | Trust is in the bot's operator → **"The archive bot checks it; its code is public."** For HF orgs, require the repo-file method. |
| ModelEdit "Free and instant … the hub shows the latest version signed by the owner or maintainer" | `repoMeta` with the epoch-plus-anchor rule | Add: "If the maintainer changes before an edit is anchored, re-save." |
| "Edits can't be removed, only replaced" | Edits that have been anchored are permanent | → **"Every edit is signed and linked to the one before it."** |
| Community "stored on IPFS and linked to this model", "copied by anyone who follows it" | Nostr relays plus indexer pins | "Copied by anyone who follows it" overstates it → **"Kept by several independent relays and indexers."** |
| "Nobody can delete someone else's post" | No global delete; a relay or indexer may drop a post | → **"Nobody can remove a post for everyone. Individual servers may choose not to carry it."** |
| "No gas", Hide | Session-key signatures; local hide list | OK |
| Proposal "2 approvals", "Became version 2" | Signed approvals; matched against `CommitPushed` | OK. Label whose approvals they are. |
| Models list 12,480, facets, Trending, search | Signed snapshots plus MiniSearch shards plus a chain tail-sync | Show "Index from block N, checked by 3 indexers". Define the Trending formula on a docs page. |
| "12.4k pulls this month" chart, "Up 18%" | Not measurable | Replace with a "peers sharing" chart, or "mirror downloads (Tessera mirrors only)" |
| Like 1.8k | Signed reactions | **"1.8k likes · 640 from wallets with history"** |
| Model tree counts | `derivativesPage` / snapshot | OK, verifiable |
| "Can't reach the registry → try another gateway" | Multiple RPCs and gateways in settings | OK. Also offer "another indexer". |

## 7. New pieces to build (none touch the immutable registry)

1. `Anchor` contract: `anchor(bytes32 root, string cid)`, with no admin. It is used by indexers, and by users who want to pin something themselves.
2. Optional `Pointers` contract: `setProfile(cid)`, `setMeta(repoId, cid)` checked with `isRepoWriter`, plus `…BySig` versions.
3. The signed-object spec (EIP-712 types) and a JS/Python library shared by the web UI and the CLI (`tessera post`, `tessera propose`, `tessera meta set`).
4. An open-source indexer that produces snapshots, search shards and anchors, and that anyone can run. Tessera runs one of many.
5. Web client changes: the relay pool, signature and delegation checks, the epoch rule, k-of-n snapshot selection with RPC spot checks, link checking in the browser, and the honest wording above.
