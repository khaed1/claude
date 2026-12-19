# Sepolia RPC and wallet boundary

`modelhub_cli.chain` is the only wallet/RPC boundary. Python 3.11+ and web3
v7 are required. Importing the module and generating transaction previews do
not connect to an RPC or wallet. There is no default RPC endpoint or sender.

Effective settings are resolved for each operation: a CLI value takes precedence
over its environment variable, which takes precedence over the default below.
Explicit empty values fail validation rather than falling back. Addresses use
`validation.validate_address`: nonzero hexadecimal addresses only, valid EIP-55
when mixed case, returned checksummed. ENS names are not accepted.

| Setting | CLI | Environment | Default |
| --- | --- | --- | --- |
| RPC | `--rpc-url` | `MODELHUB_RPC_URL` | Required for reads/signs/sends |
| Registry | `--registry` | `MODELHUB_REGISTRY` | `0x733e096be00cd6c20ef0ee06258f4bf48ff3324b` |
| Adapter | `--adapter` | `MODELHUB_ADAPTER` | `0xfd79f7f9e45f8cdafa5950c000f3a83a83fac026` |
| Staking | `--staking` | `MODELHUB_STAKING` | `0xbdff2623234cc113f38011cffd5b0eb2c42a5ad5` |
| Sender | `--from` | `MODELHUB_FROM` | Required for sends |

Use an HTTP(S) Sepolia RPC endpoint you trust. Reads require `eth_chainId` to
equal **11155111** and nonempty `eth_getCode` at the effective target. Signing
and sending require those checks at **all three effective addresses**, including
overrides. These checks establish chain and code presence, not deployed bytecode
identity; choose overrides carefully. Registry and adapter defaults are ownerless.

For writes, supply a wallet-enabled RPC endpoint that supports
`eth_sendTransaction` and, for signed pushes, `eth_signTypedData_v4`.
An ordinary hosted read-only RPC may not offer these methods. The requested
sender/signing account must be available to that wallet, and the transaction
sender needs Sepolia ETH for gas. Unlock or approve accounts using the wallet's
own controls. This module never reads or stores private keys or seed phrases,
imports accounts, or unlocks a wallet. A signature signer may differ from the
transaction sender when a relayer sends `pushCommitBySig`.

`--send` is the only authorization for a wallet request. Without it, including
with explicit `--dry-run`, `submit` only validates and encodes calldata offline.
The flags are mutually exclusive and both default to false. `sign_typed` refuses
preview mode entirely. Setting an RPC or sender alone never authorizes a write.

Before sending, the boundary performs `eth_call` with the same `from`, `to`, and
`data` as the eventual transaction. The transaction also specifies Sepolia
`chainId` as a JSON-RPC hex quantity. It has no `value`, gas, fee, or nonce fields;
the wallet chooses transaction execution parameters. Wallet dispatch bypasses
web3 transaction middleware to preserve this payload. The HTTP provider has a
30-second request timeout and retries disabled. Failures and revert details
become sanitized `ValueError`s; raw provider messages may contain credentials or
calldata and are not exposed. A timeout or malformed response after a wallet
request can leave an unknown outcome: inspect the wallet before retrying.

SecurityStaking v1 is **FROZEN / READ-ONLY BY DEFAULT**, pending v2 fixes for
REL-01, same-commit voting, SS-02, and SS-06. The staking component owns
`--force-v1-staking`; the boundary requires
`getattr(args, 'force_v1_staking', False) is True` even for a staking preview.
The only allowed writes are:

| Contract name | Methods |
| --- | --- |
| `ModelRegistry` | `createRepo`, `pushCommit`, `pushCommitBySig` |
| `AgentReputationAdapter` | `attest`, `submitBenchmark` |
| `SecurityStaking` | `stakeWithTerms`, `commitChallengeInRound` |

Function names are exact and contract-specific; signature strings, legacy
staking methods, transfers, approvals, and administrative writes are rejected.
Only ABI `nonpayable` functions are accepted for writes. Only ABI `view`/`pure`
functions are accepted for reads. Registry pushes also validate immutable IPFS
CIDs or Arweave transaction IDs and changelog length before wallet access.

The lazy `abi.load_abi(name)` integration must return the verified list of ABI
dicts from `abi/*.json` at
[`26d45bc689fe20edbc608eb0ce85fbf14816e75d`](https://github.com/identity-md-launches/launch-3792-deploy-goal-s-three-contracts/tree/26d45bc689fe20edbc608eb0ce85fbf14816e75d/abi)
in `identity-md-launches/launch-3792-deploy-goal-s-three-contracts`, with recorded
SHA-256 checksums. There is no fallback ABI, network ABI download, or use of
goal-3791 trunk ABIs. Loader errors fail closed, including during preview.

SHA-256 of the published raw JSON bytes at that commit (the ABI loader owns
packaging and checksum enforcement):

| ABI file | SHA-256 |
| --- | --- |
| `ModelRegistry.json` | `abd4a4bc3fec791c6230877c01e99605e0ae51de211f05724279f2ec05e97481` |
| `AgentReputationAdapter.json` | `a330c2e492b3289a882d3574c3e6111aad142b3e1bf75fefeccbe9fc8a81b162` |
| `SecurityStaking.json` | `d2f0c7273f4802dfd99d1c5e55d3007b2a1be886f2c1035aa06a1e705e669be8` |

The exported component interface is:

```python
add_options(leaf, *, write: bool) -> None
address(args, name: str) -> str
call(args, name: str, method: str, params: tuple) -> object
submit(args, name: str, method: str, params: tuple) -> dict
sign_typed(args, signer: str, typed_data: dict) -> bytes
```

`add_options` attaches the four connection/address options to an argparse leaf.
For `write=True` it also attaches `--from` (`args.sender`) and the two mode flags.
Contract names are exactly the three names in the table. Parameters are positional
tuples, not lists. `call` returns the ABI-decoded scalar for one output, or a tuple
for multiple outputs (a single array output retains web3's decoded list).
`submit` returns JSON-ready `{sent: false, to, method, data}` with `0x` calldata
in preview, or `{sent: true, to, method, txHash}` on a successful wallet request.
It does not wait for mining or claim transaction success.

`sign_typed` accepts the full JSON-ready EIP-712 document, signs through
`eth_signTypedData_v4`, and returns 65 signature bytes. It permits only the pinned
`PushCommit` schema, with the `ModelRegistry` / `1` domain, Sepolia chain ID, the
effective registry as `verifyingContract`, and a message signer matching the
requested signer. Unexpected fields or types are rejected. Use the standard
ordered domain fields `name`, `version`, `chainId`, `verifyingContract` and ordered
PushCommit fields `repoId:bytes32`, `parentHash:bytes32`, `manifestCID:string`,
`changelogURI:string`, `signer:address`, `nonce:uint256`, `deadline:uint256`,
`roleEpoch:uint64`. The caller builds these values using current on-chain state;
the registry's send preflight enforces authorization, nonce, deadline and epoch.

For example, with the CLI component installed and configured:

```sh
# Set MODELHUB_RPC_URL and MODELHUB_FROM to your endpoint and wallet account.
modelhub repo create --slug example-model --relation BASE --dry-run
modelhub repo create --slug example-model --relation BASE --send
modelhub staking status
```

For a component-level read using the same leaf options:

```python
import argparse
from modelhub_cli import chain

parser = argparse.ArgumentParser()
chain.add_options(parser, write=False)
args = parser.parse_args()
print(chain.call(args, "SecurityStaking", "owner", ()))
```

Focused offline validation: `python -B -m pytest tests/test_chain.py -q`.
The tests use an isolated ABI-loader double, web3 v7's real codec, and an in-memory
JSON-RPC provider. They do not use keys, contact public RPCs, or upload anything.
