Build a Python 3.11+ CLI package (`modelhub-cli`) for the non-KYC AI model hub targeting Ethereum Sepolia (chainId 11155111) using the published 26d45bc ABIs.

Pinned Sepolia addresses (read/verify at runtime; support CLI/env overrides):
- ModelRegistry: 0x733e096be00cd6c20ef0ee06258f4bf48ff3324b (ownerless, immutable)
- AgentReputationAdapter: 0xfd79f7f9e45f8cdafa5950c000f3a83a83fac026 (ownerless, append-only)
- SecurityStaking: 0xbdff2623234cc113f38011cffd5b0eb2c42a5ad5 (TREAT AS FROZEN/READ-ONLY BY DEFAULT)

Core commands:
1. `manifest build <dir> --out manifest.json`:
   - Produce `modelhub.manifest/1` JSON with repo metadata, links, hardware specs, multiple builds/quantizations, indexed shards, byte sizes, SHA-256 checksums, and optional BitTorrent v1/v2 infoHash fields.
   - Validate slug rules (3-96 lowercase ASCII, valid separators, alphanumeric ends) and manifest length bounds.
2. `manifest verify <manifest.json> <dir>`:
   - Recompute SHA-256 and sizes offline; report mismatches and missing shards.
3. `pin <manifest.json> --provider <ipfs|arweave|dry-run>`:
   - Upload/bundle manifest + README and return `manifestCID`.
4. `repo create --slug <slug> --relation <BASE|FINETUNE|QUANTIZED|ADAPTER|MERGE> [--base-repo-id 0x...]`
5. `commit push --repo-id 0x... --parent-hash 0x... --manifest-cid <cid> [--changelog-uri <uri>] [--via-eip712]`
   - Support direct EOA tx and EIP-712 `pushCommitBySig` (ModelRegistry v1 domain, nonce, deadline, epoch).
6. `attest submit` and `benchmark submit` targeting AgentReputationAdapter.
7. `staking status` (read-only): print owner, treasury, resolver, supported tokens, and a prominent warning that staking is held pending v2 fixes (REL-01, same-commit voting, SS-02, SS-06). Block staking/challenge writes unless `--force-v1-staking` is explicitly passed.

Deliverables:
- Clean `pyproject.toml`, typed modules (`manifest.py`, `chain.py`, `eip712.py`, `cli.py`), ABI loader expecting the 26d45bc JSON files, `--dry-run` / `--send` gating, and `pytest` unit tests using mocked RPC/ABI fixtures (no hardcoded private keys or RPC URLs).

Additional requirements:
- ABIs: the deployed 26d45bc source is github.com/identity-md-launches/launch-3792-deploy-goal-s-three-contracts (abi/*.json at 26d45bc689fe20edbc608eb0ce85fbf14816e75d). Do not use the goal-3791 trunk ABIs. Record ABI SHA-256s; check each address has code on 11155111 before sending.
- manifestCID: accept only IPFS CIDs and Arweave tx ids; refuse ipns://, http(s):// and other mutable values (the contract checks only length).
- Manifest shards: one sha256 and size plus sources [{type, ref}] (bittorrent-v1/v2, ipfs, arweave, filecoin, sia, swarm, walrus, https; unknown types preserved, ignored by verify). `pin` uses a provider plug-in interface.
- Any forced staking write uses only stakeWithTerms and commitChallengeInRound.
