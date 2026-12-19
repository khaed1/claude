# SecurityStaking v1

`SecurityStaking` on Sepolia is treated as frozen. `staking status` is read-only.
The CLI prints a warning for every handled staking command because v1 has
unresolved REL-01, same-commit voting, SS-02, and SS-06 concerns.

```sh
modelhub staking status --rpc-url "$SEPOLIA_RPC_URL"
```

Status reads `owner()`, `treasury()`, `disputeResolver()`,
`supportedStablecoinCount()`, and each `supportedStablecoinAt(i)`. A failed read
is reported alongside successful values and causes a nonzero result.

Writes are disabled unless `--force-v1-staking` is supplied. A forced preview
still requires the exact current terms or challenge round and goes through the
normal `--dry-run`/`--send` chain gate. Broadcasting requires both the force
flag and `--send`; simulation must succeed before broadcast. The only supported
writes are `stakeWithTerms` and `commitChallengeInRound`.

```sh
modelhub staking stake-with-terms --commit-hash 0x… --token 0x… \
  --amount 1000000 --expected-terms-hash 0x… --force-v1-staking --dry-run
modelhub staking commit-challenge-in-round --position-id 12 \
  --commitment 0x… --round 3 --force-v1-staking --dry-run
```

Amounts are raw token units (for a six-decimal token, `1000000` is one token).
The caller must arrange an ERC-20 allowance separately; this CLI intentionally
does not approve tokens, send ETH, or call alternate staking methods. The stake
terms hash must equal `currentTermsHash()` at preflight. The challenge round
must be exactly `getPosition(positionId)[8] + 1`; stale values fail before the
write. Challenge commitments must be nonzero. Position IDs and amounts are
positive uint256 values, and rounds are positive uint32 values.

Forced v1 transactions can still expose funds and users to the unresolved
contract risks. Review the deployed contract and current terms before forcing
any write.
