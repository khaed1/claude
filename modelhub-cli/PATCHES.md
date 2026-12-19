# Patches on top of goal-3795

Source: github.com/identity-md-launches/goal-3795-build-python-3-11-cli @ 48cec2e876c011aacd737fab315f1027898f7ea3
(imd.fun goal d18e1cf9). Everything else is unchanged from that commit.

| File | Change | Why |
|---|---|---|
| tests/test_staking.py | `test_status_preserves_partial_reads`: removed the fixture's blanket `supportedStablecoinAt` failure | It failed every index, so the test could never see indexes 0 and 2 succeed. Test bug, code was right. |
| tests/test_staking.py | `test_forced_sends_are_forwarded_in_contract_argument_order`: read `params[3]` only for `stakeWithTerms` | `commitChallengeInRound` has 3 params, so building the fixture raised IndexError. Test bug. |
| checks/test_release.py | Look for the shard size under `sizeBytes`, not `size` | `sizeBytes` is the key in the contract SPEC §3.7 (`modelhub.manifest/1`) and in the CLI; the check was out of step. |
| src/modelhub_cli/eip712.py, validation.py | Import `keccak`, `to_hex`, `is_checksum_address`, `to_checksum_address` from their `eth_utils` submodules | Clears all 4 `mypy --strict` errors. |
| src/modelhub_cli/staking.py | `help=` text on `staking` and both frozen write commands; `warning` field in `staking status` JSON | The frozen state now shows in `--help` and in machine-readable output, not only on stderr. |

Checks (Python 3.13, offline): `pytest tests checks` 705 passed, 0 failed; `mypy --strict src/modelhub_cli` no issues.
Live read: `modelhub-cli staking status --rpc-url <sepolia rpc>` returns the deployed owner/treasury, no resolver, 0 tokens.

Not done: decoding custom errors on RPC reverts (e.g. `ResolverNotSet()`), separate wording for shard-ref vs manifestCID errors,
ERC-1271 signing for `pushCommitBySig` (EOA only), and any live `--send`, relay or IPFS/Arweave upload.
