Build modelhub-archiver: a Python 3.11 service that mirrors popular open models from Hugging Face into the non-KYC model hub on autopilot, using modelhub-cli for every step.

CLI: pip install "git+https://github.com/khaed1/claude@52fa7147737b82518e279953b16fff5dee46dcd4#subdirectory=modelhub-cli". Call it as a subprocess and parse its JSON stdout. Don't fork or reimplement it.

References (same commit):
- CLI docs: https://github.com/khaed1/claude/tree/52fa7147737b82518e279953b16fff5dee46dcd4/modelhub-cli/docs
- Full manual run on SmolLM2-135M (commands, CIDs, txs, timings): https://github.com/khaed1/claude/blob/52fa7147737b82518e279953b16fff5dee46dcd4/imd/hf-archive/README.md

Pipeline per model, each stage recorded so a crash resumes where it stopped:
1. Discover: HF /api/models sorted by downloads (config: limit, pipeline tags, min downloads, max bytes per repo).
2. hf import preview, then --download (licence allowlist and HF hash checks happen there; a refusal is logged and skipped, never overridden).
3. torrent create --write-manifest (trackers from config); copy the .torrent to a watch folder for an external seeding client.
4. filecoin upload --send --parallel 4 --https-mirrors --write-manifest; --fund only within budget.
5. pin: build the bundle with pin --bundle-out, upload it (Kubo via pin --provider ipfs, or Pinata pinFileToIPFS with cidVersion 1), and refuse unless the returned CID equals the CLI's.
6. Registry on Sepolia: read repoIdOf(slug) and headOf with web3 and the CLI's pinned ABI (modelhub_cli/abis); repo create --relation BASE if absent, then commit push with the head as parent.

Rules:
- Slugs stay archive/<owner>/<name> as the CLI makes them.
- A new HF commit on an archived repo becomes a new registry commit; an unchanged one is skipped.
- A denylist file (repo ids) is honoured before any download, and takedowns stop re-archiving.
- No keys anywhere: Sepolia and Filecoin signing go through wallet RPC URLs (--rpc-url), like the CLI.
- Budgets in config: USDFC per month, ETH gas per day, bytes per day, disk high-water mark. The run stops cleanly when one is reached.
- Default is dry-run (plan only); spending needs --send.
- Local files are kept while seeding is configured, else deleted after a verified upload.

State: SQLite with one row per (repo, HF commit) holding the stage, sizes, infoHash, PieceCIDs, bundle CID, tx hashes, costs and the last error. Commands: run, status, retry <repo>, report (JSON).

Deliver:
- typed code (mypy --strict);
- pytest with fakes for HF, the CLI and chains (no network), covering resume after each stage, budget stops, denylist, CID mismatch and new-revision commits;
- a README runbook;
- a systemd timer and a Dockerfile;
- an e2e script for Calibration and Sepolia with 2 small models (under 1 GB) that the requester runs with their own wallet RPCs, printing tx hashes, CIDs and timings.

Out of scope: a BitTorrent client, frontend changes, contract changes, mainnet.
