# Submitting attestations and benchmarks on Sepolia

Both commands target AgentReputationAdapter at
`0xfd79f7f9e45f8cdafa5950c000f3a83a83fac026` on chain 11155111 by default.
The ERC-8004 registry addresses are arguments to the adapter. The CLI never
submits either transaction directly to those registries.

## Preview a claim

Set the shell variables below to your ERC-8004 identity registry address,
agent ID, published commit hash, schema identifier and claim digest. Use
`0x` followed by 64 hex digits for every hash and for the schema. The CLI
expects the digests themselves and does not hash or upload the metadata.

```sh
modelhub attest submit \
  --identity-registry "$IDENTITY_REGISTRY" \
  --agent-id "$AGENT_ID" \
  --commit-hash "$COMMIT_HASH" \
  --schema "$SCHEMA" \
  --claim-hash "$CLAIM_HASH" \
  --claim-uri "$CLAIM_URI" \
  --dry-run
```

The adapter receives six positional arguments to `attest` (`0x56b450d2`).
All fields are required. Use `--claim-uri ''` for an empty URI.

## Preview a benchmark

Supply the corresponding reputation registry, the rated agent's ID, and
the digest and optional location of the result. Omitting both mode flags
selects the same unsigned offline preview as `--dry-run`.

```sh
modelhub benchmark submit \
  --identity-registry "$IDENTITY_REGISTRY" \
  --reputation-registry "$REPUTATION_REGISTRY" \
  --agent-id "$AGENT_ID" \
  --subject-agent-id "$SUBJECT_AGENT_ID" \
  --commit-hash "$COMMIT_HASH" \
  --value -125 \
  --value-decimals 2 \
  --result-hash "$RESULT_HASH" \
  --benchmark-tag "latency-delta-ms" \
  --result-uri "$RESULT_URI"
```

The ten fields form one tuple for `submitBenchmark` (`0x2ca8017c`).
The displayed score is `value / 10^valueDecimals`, so the example records
−1.25 ms. Supply the scaled integer in decimal form, from −2^127 through
2^127 − 1, and 0 through 18 decimal places. The CLI performs no rounding.
The tag must occupy 1–64 UTF-8 bytes. Both URI flags accept free-form
metadata of 0–256 UTF-8 bytes, including `--result-uri ''`.

## Authority and sending

Use nonzero registry addresses and unsigned decimal IDs from 0 through
2^256 − 1. The identity registry scopes the agent IDs. In both commands
`--agent-id` identifies the agent whose authority the adapter checks
against the transaction sender. For benchmarks, `--subject-agent-id` is
the agent receiving the rating and must differ from the submitting agent.
Specifying an ID or a sender address does not grant signing authority.

Review the JSON preview, then replace `--dry-run` or append the following
options with the shared wallet configured for the authorized sender.

```sh
--send --rpc-url "$SEPOLIA_RPC_URL" --from "$SENDER"
```

Use `--adapter` to override the target. The shared chain layer handles
network and code checks, simulation and signing. Offline previews cannot
establish sender authority, registry namespace compatibility, commit
existence or acceptance by the contracts. A simulation failure stops the
send. State can still change between simulation and mining. A successful
send prints one JSON result with a transaction hash, which does not
establish that the transaction was mined successfully.
