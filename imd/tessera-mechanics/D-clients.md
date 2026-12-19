# D. Clients: how the web app and CLI deliver the Tessera design

Scope: the Python CLI (`/home/user/claude/modelhub-cli`), the old static web app (cloned to `/tmp/claude-0/s/737402252396/scratchpad/src/web`), the new artboards (`/tmp/claude-0/s/737402252396/scratchpad/canvas/project/*.dc.html`) and the registry interface (`/tmp/claude-0/s/737402252396/scratchpad/src/c3/src/interfaces/IModelRegistry.sol`). Nothing was sent on chain. The CLI's offline test suite passes: **772 passed** (Python 3 venv, `pytest -q`).

## Short answer

- The current CLI is a set of **expert tools for publishers**: `manifest build/verify`, `torrent create`, `filecoin upload`, `hf import`, `pin`, `repo create`, `commit push`, `staking`. The design's CLI is a **5-verb tool for normal people**: `pull`, `verify`, `init`, `publish`, `mirror`. The main missing piece is **`pull`**. The CLI cannot download anything today. Every design verb can be built on top of existing modules, and none of them needs a contract change. The registry already exposes `repoIdOf(slug)`, `headOf`, `commitHashAt` and `getCommit`, which is everything `pull` needs.
- The old web app is already the right base. It is Vite + React, uses hash routes, outputs static files to IPFS, uses viem, and verifies CAR files. It is read-only, with no wallet. Keep it and restyle it to the new design.
- Browser **downloads** with verification are realistic for small and medium files. For multi-GB models the browser should use **HTTPS/IPFS-gateway sources with hashing as the data arrives**, not BitTorrent. Steer people with big files to the CLI.
- Browser **publish** is realistic for the registry signature and for paid Filecoin storage through the wallet. It is **not** realistic for "seed on BitTorrent and IPFS from your machine" (that copy only lives while the tab stays open). The web flow needs an honest change there.
- PyPI name `tessera` is taken. Use a different distribution name such as **`tessera-hub`** (free today). It still installs the `tessera` command.

---

## 1. Command by command

| Design command | Existing CLI equivalent (exact) | Gap | Effort |
|---|---|---|---|
| `pip install tessera` | `pip install modelhub-cli` (not on PyPI yet) | Rename the distribution. `tessera` is taken, so see §6. Docs say "Python 3.9 or newer" but `pyproject` needs **>=3.11**: change the docs or support older Python | S |
| `tessera --version` | `modelhub --version` | Add a `tessera` entry in `[project.scripts]` and keep `modelhub` as an alias | S |
| `tessera pull smollm/SmolLM2-135M` | **None.** The pieces exist: `registry.repo_id_for_slug`, `manifest verify` (local only), `torrent create` (creating only, no client) | New command: slug → `repoIdOf` → `headOf` → `getCommit` → manifest CID → fetch manifest through IPFS gateways → choose a source (HTTPS mirror / IPFS gateway / BitTorrent through libtorrent if installed) → check every piece → resume → save under `~/tessera/models/<publisher>/<name>`. The design's "38 peers" line needs an optional BitTorrent backend (`libtorrent` wheel or call out to `aria2c`) | **L** |
| `--build gguf-q4_k_m` | Manifest already has builds (`--build ID` on torrent/filecoin) | Filter the manifest by build id | S (inside pull) |
| `--version 2` and `qwen/qwen3-8b@v2` | `commitHashAt(repoId, index)` exists on chain | Map "version N" to commit index N-1. Accept both forms. **Lower-case vs mixed case**: the artboards use both `qwen/qwen3-8b` and `qwen/Qwen3-8B`. Decide that slugs are case-insensitive (lower-case on chain) | S |
| `tessera verify <path>` | `modelhub manifest verify MANIFEST DIR` (needs a local manifest file) | Look up the manifest from the registry automatically (read `.tessera.json` written by pull, or ask "which model?"). Print "15 of 15 files match" and stop at the first mismatch | M |
| `tessera verify --proof` | none | Print the commit hash, manifest CID, per-file sha256, tx/explorer link | S |
| `tessera init ./my-model` | `manifest build DIR --out --slug` | Read README front-matter (name, licence, task), write a draft `tessera.json`, show a preview. There is a front-matter reader in the web repo (`FrontMatter.sol` / content) to copy the rules from | M |
| `tessera publish ./my-model --keep community` | `manifest build` → `torrent create` → `pin` → `repo create` → `commit push` (5 commands, each a preview unless `--send`) | One orchestrator that runs them in order, shows one summary and one confirmation, then signs. `--keep community` = torrent + IPFS seeding only. `--keep filecoin` reuses `filecoin upload --send --fund`. **Seeding needs a long-running process** (`tessera seed` daemon or tell the user to keep a torrent client open). Without one, "community" means nobody serves the files | **L** |
| `tessera mirror hf:meta-llama/...` | `modelhub hf import OWNER/NAME[@REV] --download` | Accept the `hf:` prefix. Chain into publish under `archive/…`. Licence and gated-model checks already exist (`--allow-license`) | M |
| `tessera mirror hf:datasets/...` | none (hf.py only handles model repos) | Add `repo_type=dataset` paths for the HF API. Datasets can be TB-sized (fineweb), so `--include` globs and a size cap are needed | M |
| `from tessera import load_dataset` | none | Small Python API: `pull()` + hand the local files to `datasets.load_dataset("parquet", data_files=…)`. Make `datasets` an optional extra. **Import-name clash**: the abandoned PyPI `tessera` (2017) also uses `import tessera`. Rare in practice, but worth knowing | M |
| (not in design) `staking`, `agent-reputation submit` | exist | Keep them as advanced commands (`tessera bond …`, `tessera eval …`). Hide them from the quickstart | S |

**Contract impact:** none needed for any row. Two optional extras would help later: (a) an on-chain or IPFS "version label" so `@v2` does not depend on commit order, and (b) a cheap publisher → repos index. Today that index can only be built by scanning `repoIdsPage` or `RepoCreated` logs, which is fine for hundreds of repos but slow for many thousands.

## 2. What a browser can honestly do in 2026

| Capability | Reality | Use it for |
|---|---|---|
| **WebTorrent** | Browsers only speak WebRTC. Normal torrent clients (qBittorrent, libtorrent, the CLI) are TCP/uTP and **cannot be reached from a browser**. Only "hybrid" peers bridge the two ([WebTorrent docs](https://cdn.jsdelivr.net/npm/webtorrent@3.0.16/README.md), [webtorrent-hybrid](https://www.npmjs.com/package/webtorrent-hybrid-electron)). WebTorrent does support **web seeds** (BEP 19 plain HTTPS URLs) | Possible, but the "38 peers" count in the design would almost always be 0 in a browser. Do **not** promise BitTorrent in the browser |
| **IPFS in browser** | `@helia/verified-fetch` fetches from **trustless gateways** and checks every block against its hash, so the gateway does not need to be trusted. It can run in a Service Worker ([IPFS blog](https://blog.ipfs.tech/verified-fetch/), [docs](https://ipfs.github.io/helia-verified-fetch/)). The **Service Worker Gateway** loads whole IPFS sites in this mode. FOSDEM 2026 warned that public gateways may be rate-limited ([slides](https://fosdem.org/2026/events/attachments/TRQ9LV-decentralized-to-doorsteps/slides/267235/decentral_g3k9ges.pdf)) | Manifests, READMEs, small files, and **multi-GB files when a fast trustless gateway exists** (Filecoin PDP providers' retrieval URLs and our own gateway) |
| **Hashing big files** | Streaming SHA-256 (`@noble/hashes`, already in the web repo) or BLAKE3 WASM in a Web Worker runs at roughly hundreds of MB/s on a laptop, without loading the file into memory. A 5 GB file takes about 10-40 s | "Verify on my machine" / "Check your copy" (ModelFiles): user picks the file(s), we hash in a worker with a progress bar. **Fully realistic** |
| **Saving multi-GB** | `showSaveFilePicker` + streaming write works **only in Chrome/Edge**. Firefox and Safari do not support it and oppose it ([caniuse](https://caniuse.com/mdn-api_window_showsavefilepicker), [web.dev](https://web.dev/articles/files/save-a-file)). OPFS works everywhere, but the data stays inside the browser's private storage, and quotas vary | Chrome/Edge: stream to disk while hashing, so it is verified as it arrives. Firefox/Safari: plain `<a download>` from the HTTPS mirror, then offer "Check your copy" afterwards |
| **Resume** | Possible with HTTP Range requests and saved progress (IndexedDB) in Chrome/Edge's file handle path. Not possible with a plain browser download that fails mid-way | CLI is the honest answer for resume |

**What the "Download model · 4.9 GB" button should honestly do:**

1. Chrome/Edge: download from the best HTTPS source (our mirror, a Filecoin PDP retrieval URL, or an IPFS trustless gateway), **hash while streaming**, write to the chosen file, and finish with "Verified" or "Mismatch: file deleted". If one mirror serves bad bytes, switch source. This is the ModelFiles "mirror-2 skipped" story, and it is true in this mode.
2. Firefox/Safari: a normal browser download from a mirror. The page then says "Not checked yet. Drop the file here to check it."
3. Above roughly 2 GB, show a calm hint under the button: "Large file. The CLI is faster, resumes, and uses BitTorrent." Keep "Use with CLI" one click away.
4. Change the design's source panel wording: in the browser, BitTorrent should read "Use a torrent client (magnet link)", not "Used for your download · 38 peers". Those words only fit the CLI.

## 3. Publishing from the browser

| Step in Publish.dc.html | Feasible in browser? | Notes |
|---|---|---|
| Add files (16.4 GB) | Reading: yes. Hashing: yes (worker) | Building the manifest and per-file sha256 in the browser is fine |
| Make a .torrent | Yes (WebTorrent `seed` / create-torrent produces a valid info-hash) | The **file is not reachable** by normal clients unless someone with a hybrid or normal client seeds it, and it is gone when the tab closes |
| "Seed on BitTorrent and IPFS: your machine shares the files" | **No, not in a durable way** | Must change. Options: (a) the free tier says "keep this tab open or run `tessera seed`", or (b) the free tier needs an IPFS pin the user controls, or (c) the free tier is CLI-only |
| IPFS pin via the user's own pinning token | Partly | The Pinning Service API pins a CID that is already online somewhere. It does not upload bytes. Uploading bytes needs a provider-specific upload API. Pinata allows 25 GB max per upload and recommends ≤15 GB, with resumable tus for >100 MB ([Pinata limits](https://docs.pinata.cloud/account-management/limits)). CORS for browser use is not guaranteed, and a token pasted into a page is exposed. Offer it as "bring your own pinning key", optional |
| Filecoin storage, 12 months | **Yes** | Synapse SDK runs in the browser with an injected wallet via viem. It stores 2 copies by default and needs USDFC plus a one-time operator approval ([Synapse browser example](https://www.mintlify.com/FilOzone/synapse-sdk/examples/browser-integration), [Filecoin Onchain Cloud docs](https://docs.filecoin.io/build-on-filecoin/filecoin-onchain-cloud)). That is two or three wallet prompts, plus the upload time for 16 GB through the browser. The CLI already uses this SDK through `js/filecoin_bridge.mjs` |
| Arweave permanent copy | Yes for small files, impractical for multi-GB (cost and bundler limits) | Offer it for the manifest + README (already done by `pin`), not for weights by default |
| HTTPS mirror "fills on first download" | Yes if the gateway pulls from Filecoin/IPFS | Needs a gateway operator, which is a soft centralization point. List it as replaceable |
| Sign registry record (`createRepo`, `pushCommit` EIP-712) | **Yes** | Same typed data as `eip712.py`. viem `signTypedData` |

**Recommended split**
- **Web:** create/edit the model page (metadata, README, licence), sign registry records, publish a *new version whose files are already online*, buy or renew Filecoin storage, transfer ownership or change maintainer, profiles, community posts. Browser upload is **allowed up to about 2-4 GB with Filecoin**, with clear time estimates.
- **CLI:** first upload of big weights, seeding, mirrors from Hugging Face, datasets.
- Change the Publish step 3 free tier text to: "Free: seeded while your computer runs `tessera seed` (or this tab stays open)."

## 4. Wallet and chain access in a static site

- **Library:** wagmi + viem (viem is already in the repo). Injected wallets (EIP-6963 discovery) work with no third party.
- **WalletConnect / Reown** needs a **projectId** from dashboard.reown.com and uses Reown's relay ([Reown docs](https://docs.reown.com/advanced/walletconnectmodal/options)). That is a central dependency. Make it optional: the button is hidden if no projectId is built in, and anyone can rebuild the site with their own.
- **SIWE (Sign-In with Ethereum):** there is no server, so there is no session to sign in to. Use it only where something must be signed off-chain (community posts, profile edits stored on IPFS). Otherwise the wallet signature on each action is the login.
- **Chain:** `wallet_switchEthereumChain` to Sepolia (11155111), falling back to `wallet_addEthereumChain`. Show a "Sepolia testnet" chip (already in the header design).
- **Read RPC fallback list:** viem `fallback()` transport. Use PublicNode first (CORS-friendly, per the old README), then a second and third public Sepolia RPC, plus a "custom RPC" field in settings saved to localStorage.
- **IPFS gateway fallback list:** keep the old app's rule (CAR responses only, no redirects). Pinata first (known to serve CAR), then other trustless gateways and Filecoin provider URLs, plus a user override. Never trust a gateway's bytes without checking the hash.

## 5. Architecture and phased plan

**Architecture:** keep **Vite + React + TypeScript** (the old repo). It builds to relative paths, which suits IPFS, and it already has CAR verification, viem reads and a cache. Use **hash routing** (`#/m/qwen/qwen3-8b/files`) so any gateway, subpath or `file://` works with no server rewrites. Deploy the `dist/` CID by pinning it to 2+ services plus Filecoin, then point **ENS `contenthash`** (for example `tessera.eth`, read through `eth.limo`) to it, or to an IPNS name for fast updates. Show the build CID in the footer so people can check it. Read-only data comes straight from contracts. Add an optional indexer later (any static JSON snapshot published to IPFS) for search and lists, with a direct chain read as the fallback.

**Broken or wrong links in the artboards** (the cause of "Publish goes to Docs"):

| Where | Link text | Goes to | Should go to |
|---|---|---|---|
| Header on Main, Models, Datasets, Dataset, Model, ModelFiles, ModelVersions, ModelCommunity, ModelEdit, Docs, Publisher, PublisherArchive, Storage (13 pages) | **Publish** | Docs.dc.html | Publish.dc.html |
| Footer on the same 13 pages, plus Publish | **Publish a model** | Docs.dc.html | Publish.dc.html |
| Model, ModelFiles, ModelVersions, MobileModel | publisher name "qwen" | Models.dc.html | Publisher page |
| Publisher | "mira on Hugging Face", "mira-labs", "miralabs.ai" | Docs.dc.html | External verified links |
| PublisherArchive | "tessera.dev/archive", "tessera/archive-bot" | Docs.dc.html | External / bot profile |
| ModelVersions | "View on block explorer" (x3) | itself | sepolia.etherscan.io tx |
| Docs | "Suggest a change on GitHub" | Docs.dc.html | GitHub |
| Docs sidebar (Install the CLI, Versions, Run with Ollama…) | | Docs.dc.html (all) | Separate doc pages or anchors |
| Models, Datasets | pagination 1/2/3/next | `#` | Real pages |
| Dataset | Files, Versions, Community, Viewer, Show proof, Other ways to get it | itself | Missing dataset sub-pages |
| MobileModel | "Download model · 4.9 GB" | itself | Download action |
| Model.dc.html | one icon link with no text | Docs.dc.html | Check what it is meant to be |

**Orphans:** Publisher.dc.html is reached only from ModelEdit. PublisherArchive.dc.html is reached from **no page**. Publish.dc.html is reached only from MobileHome, ModelEdit and Storage. Brand and the Research* pages are notes, so no links are expected there.

**Phases**

| Phase | Build | Accept when |
|---|---|---|
| **1. Browse + model page + CLI parity** (about 3-5 weeks) | Restyle the web app to the design: Home, Models, Model, Files, Versions, Docs, Storage (read-only). Browser verified download (Chrome/Edge streaming + hashing), "Check your copy", magnet/IPFS/HTTPS links, Show proof. CLI: rename to `tessera`, `pull` (HTTPS + IPFS, BitTorrent optional), `verify` from the registry, `--proof`, `@vN`, `mirror hf:`; publish to PyPI via trusted publishing | Every link in the table above fixed. `tessera pull smollm/SmolLM2-135M` works on a clean machine from `pip install tessera-hub` and verifies. A deliberately corrupted mirror is skipped in both browser and CLI. The site works from 2 different gateways and via ENS. No wallet prompt anywhere in Phase 1 |
| **2. Publish, edit, profiles** (about 4-6 weeks) | `tessera init/publish/seed`. Web wallet connect, publish wizard (metadata + sign + Filecoin purchase, files ≤ about 4 GB), ModelEdit (maintainer, transfer), Publisher profile (ENS name/avatar plus an IPFS profile JSON signed by the owner; see the contracts track for whether this goes on chain) | A Sepolia model published from the CLI appears on the site within 1 minute (one block plus cache). A web publish of a 1 GB model completes with 2 Filecoin copies. Profile edits show for other visitors. A wrong chain gives a clear switch prompt, never a failed tx |
| **3. Community + storage plans** (later) | Discussions/proposals (signed posts on IPFS, optionally indexed), evaluations display (AgentReputationAdapter), "Keep it alive" sponsor/renew, archive claims, bonds once SecurityStaking v2 is ready | Posts survive the loss of any single gateway or indexer. Renewal extends Filecoin storage from the model page. Staking UI stays disabled until v2 is audited |

## 6. PyPI, names and the `tessera` command

**How PyPI works (plain language):** PyPI is the public shelf that `pip install` reads from. You make an account (with 2FA), and the **first person to upload a name owns it**. The modern safe way is **Trusted Publishing**: you tell PyPI "uploads for this project may come from GitHub repo X, workflow file Y". GitHub Actions then proves who it is with a short-lived token (`id-token: write`), so no password or API key is stored anywhere ([PyPI docs](https://docs.pypi.org/trusted-publishers/), [adding a publisher](https://docs.pypi.org/trusted-publishers/adding-a-publisher/), [packaging guide](https://packaging.python.org/guides/publishing-package-distribution-releases-using-github-actions-ci-cd-workflows/)). A "pending publisher" can be set up before the first upload, which reserves the name at the moment of the first release.

**Name status (checked 19 Dec 2026 via `pypi.org/pypi/<name>/json`):**

| Name | Status |
|---|---|
| `tessera` | Taken: Graphite dashboard, v0.10.0, last upload **Feb 2017** |
| `tessera-cli` | Taken: password manager, Feb 2026 |
| `tessera-ai` | Taken: AI security tests, Mar 2026 |
| `tessera-ml`, `pytessera` | Taken |
| **`tessera-hub`**, `tesserahub`, `tesserahq`, `tessera-models`, `tessera-net`, `tessera-p2p`, `get-tessera` | **Free** |

**PEP 541:** a name can be transferred if the project is abandoned (owner unreachable, no release for 12 months, no activity) **and** the requester shows a real need. Reuse for a *different* project has a higher bar: the new project must already be notable and the old one unused. Requests go to github.com/pypa/pypi-support ([PEP 541](https://peps.python.org/pep-0541/)). `tessera` (2017) might qualify later, but it is slow and uncertain. Do not plan on it.

**Recommendation:** distribution **`tessera-hub`** (`pip install tessera-hub`), import name **`tessera`** (`from tessera import load_dataset`), command **`tessera`**. The command name is independent of the PyPI name. Clash: anyone who also installed the 2017 `tessera` package would get two packages fighting over `import tessera`, which is very unlikely. Update Docs.dc.html to say `pip install tessera-hub`. Also reserve: npm `tessera` is taken (a 2024 tile server), so use the free `@tessera/*` scope or `tessera-hub`. Register a domain (the design shows `tessera.dev`, so check availability) and the ENS name `tessera.eth` or a variant, since the site will live there.

Sources: [WebTorrent](https://cdn.jsdelivr.net/npm/webtorrent@3.0.16/README.md) · [verified-fetch](https://blog.ipfs.tech/verified-fetch/) · [Service Worker Gateway](https://blog.ipfs.tech/2024-shipyard-improving-ipfs-on-the-web/) · [caniuse showSaveFilePicker](https://caniuse.com/mdn-api_window_showsavefilepicker) · [Synapse SDK browser](https://www.mintlify.com/FilOzone/synapse-sdk/examples/browser-integration) · [Filecoin Onchain Cloud](https://docs.filecoin.io/build-on-filecoin/filecoin-onchain-cloud) · [Pinata limits](https://docs.pinata.cloud/account-management/limits) · [Reown projectId](https://docs.reown.com/advanced/walletconnectmodal/options) · [PyPI trusted publishers](https://docs.pypi.org/trusted-publishers/) · [PEP 541](https://peps.python.org/pep-0541/)
