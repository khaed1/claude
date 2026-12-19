Build modelhub-web: a static, IPFS-deployable, Hugging Face-style UI for the non-KYC AI model hub on Ethereum Sepolia (11155111). Vite + React + TypeScript, viem, relative paths, hash routing, no backend, so dist/ can be pinned to IPFS and served via ENS.

Contracts (ABIs from github.com/identity-md-launches/launch-3792-deploy-goal-s-three-contracts abi/*.json at 26d45bc689fe20edbc608eb0ce85fbf14816e75d; RPC, gateways, addresses overridable):
- ModelRegistry 0x733e096be00cd6c20ef0ee06258f4bf48ff3324b
- AgentReputationAdapter 0xfd79f7f9e45f8cdafa5950c000f3a83a83fac026
- SecurityStaking 0xbdff2623234cc113f38011cffd5b0eb2c42a5ad5 (read-only, no write UI)

Data: read lists from view functions, not eth_getLogs: repoCount/repoIdsPage, derivativesPage, commitHashesPage, getRepo, slugOf, repoIdOf(slug) for search, getCommit(headOf(repoId)).manifestCID; adapter attestationCountOf/attestationIdAt/getAttestation and benchmarkCountOf/benchmarkIdAt/getBenchmark per commitHash. Cache in IndexedDB. ModelRelation enum order: BASE, FINETUNE, QUANTIZED, ADAPTER, MERGE.

Manifest: TypeScript types must match modelhub.manifest/1 exactly as modelhub-cli writes it: top level schema, name, license, links [{rel, href}], hardware {minRamGb, minVramGb (nullable), accelerators[], notes}, readme {uri, sha256}, mergeParents[] (commit hashes), builds[]; build {id, format, quantization?, bittorrent? {infoHash?, infoHashV2?}, sizeBytes, sha256, shards[]}; shard {index, path, sizeBytes, sha256, sources[{type, ref}]} with types bittorrent-v1, bittorrent-v2, ipfs, arweave, filecoin, sia, swarm, walrus, https; unknown types shown as unverified mirrors. Accept only immutable manifestCIDs (IPFS CID or Arweave id), fetch through trustless/verified retrieval that checks the CID, and reject a manifest over 1 MiB or with the wrong schema.

Views:
1. Explorer: search by slug, filter by relation, format, quantization, minVramGb; direct repoId/commitHash lookup.
2. Model card: README, repo owner, maintainer, pending owner, roleEpoch, commit history via parentHash, lineage tree via baseRepoId and derivatives. Label "registry: ownerless"; show the repo owner address beside every slug (slugs are first-come and prove nothing); a parent never endorses a derivative; mergeParents are unverified claims.
3. Files: per-build tabs, sizes, sha256 copy, magnet links from infoHash, sources list, and the CLI command modelhub-cli manifest verify for full checks; in-browser streaming hash only for files under 2 GB.
4. Reputation: attestations and benchmarks per commit, grouped by registry address, warning that anyone can deploy a registry and records are claims, not audits.
5. Staking: owner, treasury, disputeResolver, disputeThreshold, supported tokens, and a permanent "Frozen (v1 held): REL-01, same-commit voting, SS-02, SS-06" banner.

Deliverables: typed code, unit tests (manifest validator, CID checks, ABI decoding, mocked RPC), a production build, and docs/IPFS_DEPLOY.md (pinning dist/, ENS contenthash).
