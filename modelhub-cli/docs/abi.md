# Sepolia deployment ABIs

The CLI bundles the original arrays from [launch-3792 at commit 26d45bc689fe20edbc608eb0ce85fbf14816e75d](https://github.com/identity-md-launches/launch-3792-deploy-goal-s-three-contracts/tree/26d45bc689fe20edbc608eb0ce85fbf14816e75d/abi) for chain 11155111. Each raw download passed the byte count and SHA-256 checks before inclusion. The files retain their published formatting.

| Contract | Bytes | SHA-256 |
| --- | ---: | --- |
| ModelRegistry | 24033 | `abd4a4bc3fec791c6230877c01e99605e0ae51de211f05724279f2ec05e97481` |
| AgentReputationAdapter | 14614 | `a330c2e492b3289a882d3574c3e6111aad142b3e1bf75fefeccbe9fc8a81b162` |
| SecurityStaking | 43555 | `d2f0c7273f4802dfd99d1c5e55d3007b2a1be886f2c1035aa06a1e705e669be8` |

## Use

```python
from modelhub_cli.abi import load_abi

registry = load_abi("ModelRegistry")
```

`load_abi(name: str) -> list[dict[str, Any]]` accepts exactly the names in the table, case sensitive and without extensions. It reads package resources offline, checks the raw bytes against independent pins in `abi.py`, then parses a fresh array. An unknown name, unreadable file, digest mismatch, malformed JSON or invalid array raises `ValueError`. Restore the published files or reinstall a verified distribution if integrity checks fail.

For `submitBenchmark`, pass one tuple in the component order recorded in the ABI. For staking status, iterate indices from zero up to but excluding `supportedStablecoinCount()` and call `supportedStablecoinAt(index)`. Keep v1 staking read-only by default. Before sending, the caller must verify chain ID 11155111 and deployed code at each configured address. ABI integrity alone cannot establish either property.

## Reproduce verification

From the checkout root, with the test dependencies installed, run the offline checks.

```sh
(cd src/modelhub_cli/abis && wc -c *.json && sha256sum -c SHA256SUMS)
python -B -m pytest -q tests/test_abi.py
```

For an independent source comparison, run the following from the checkout root. Compare byte counts against the table. The final loop compares the downloads directly with the packaged files.

```sh
set -e
base=https://raw.githubusercontent.com/identity-md-launches/launch-3792-deploy-goal-s-three-contracts/26d45bc689fe20edbc608eb0ce85fbf14816e75d/abi
mkdir -p test/scratch
dest=$(mktemp -d test/scratch/verify-abi.XXXXXX)
for name in ModelRegistry AgentReputationAdapter SecurityStaking; do
    curl -fsSL "$base/$name.json" -o "$dest/$name.json"
done
wc -c "$dest"/*.json
cp src/modelhub_cli/abis/SHA256SUMS "$dest/"
(cd "$dest" && sha256sum -c SHA256SUMS)
for file in "$dest"/*.json; do
    cmp "$file" "src/modelhub_cli/abis/$(basename "$file")"
done
```

If raw downloads fail, retrieve the same path at the full commit using the GitHub Contents API, decode its base64 content and repeat both checks. Reject any mismatch. Regenerating from Solidity or reformatting JSON can change the digest.
