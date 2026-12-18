Requester note for goal 558c61cb (modelhub-cli):

1. ABI source. The deployed 26d45bc source and ABIs are public at github.com/identity-md-launches/launch-3792-deploy-goal-s-three-contracts (commit 26d45bc689fe20edbc608eb0ce85fbf14816e75d), files abi/ModelRegistry.json, abi/SecurityStaking.json, abi/AgentReputationAdapter.json. Use these, not the goal-3791 trunk abi/ (its SecurityStaking ABI predates the launcher revision: no commitChallengeInRound). Record their SHA-256 in docs/contracts.md and check each address has code on chain 11155111 before any send.

2. Immutable manifest references only. `commit push` and `pin` must accept only an IPFS CIDv1 (or CIDv0) or a 43-char Arweave tx id as manifestCID, and refuse ipns://, http(s):// and any other mutable or unparseable value with a clear error. The contract checks only length (1-128 bytes), so the CLI is the guard.

3. Storage-agnostic manifest. Each shard keeps one sha256 and size plus `sources: [{type, ref}]`, where type is one of bittorrent-v1, bittorrent-v2, ipfs, arweave, filecoin, sia, swarm, walrus, https, and unknown types are kept but ignored by verify. `pin` uses a provider plug-in interface (ipfs, arweave, dry-run now); new providers must not change the manifest format. Verification is always by sha256, never by trusting a source.

4. Staking writes, if --force-v1-staking is ever used: only stakeWithTerms (with currentTermsHash read at the same block) and commitChallengeInRound; never plain stake or commitChallenge.
