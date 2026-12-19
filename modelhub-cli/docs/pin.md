# Pin a manifest and README

`modelhub pin` creates one UTF-8 JSON document. The default is an offline
preview, even when you select a storage provider and supply an endpoint.

```sh
modelhub pin manifest.json --provider dry-run
modelhub pin manifest.json --provider ipfs --readme docs/README.md --dry-run
modelhub pin manifest.json --provider ipfs --endpoint "$KUBO_BASE" --send
```

A successful invocation writes one JSON object to stdout. It contains the
selected `provider`, a string `manifestCID` and a boolean `published`.
For **every preview**, including Arweave, the identifier is a bare IPFS
CIDv1 computed locally over the bundle using the raw codec and SHA-256.
`published` is false. Do not treat this identifier as evidence of storage.

Only `--send` with an explicit HTTP(S) base URL can upload. Choose a trusted
endpoint, preferably over HTTPS. Omit the API suffix, credentials, query and
fragment. Redirects are disabled. The connect and read timeouts are 10 and
60 seconds respectively. `--send` conflicts with `--dry-run` and cannot be
used with the `dry-run` provider.

On successful submission, `published` is true and the identifier uses
`ipfs://` or `ar://`. This indicates provider acceptance. Check availability
and any required confirmations separately. A timeout or invalid reply can
occur after the server received the data. Check provider status before
retrying. The command makes no Ethereum calls and uploads no model shards.

## Bundle bytes

The input must pass `manifest.validate_manifest`. The output keeps the
manifest at the top level, including its schema, builds and unknown fields.
An existing `readme` object retains its metadata. Two fields are set from
the file on disk.

* `readme.content` contains the exact UTF-8 text, including line endings.
* `readme.sha256` contains the lowercase hex SHA-256 of the original bytes.

The default file is `README.md` beside the manifest. Use `--readme PATH` to
choose another file. Embedded text alone is insufficient. A supplied
`readme.sha256`, `readmeSha256` or `readme_sha256` must match the file.
The serializer sorts object keys recursively, preserves array order and
uses compact JSON without ASCII escaping or a trailing newline. Duplicate
input keys are rejected. The command leaves the originals untouched.
`--bundle-out PATH` writes the exact bundle bytes to a **new** file before
any upload. It refuses to overwrite an existing file.

## IPFS

The Kubo provider sends one multipart file named `manifest.json` to
`/api/v0/add` with `pin=true` and `cid-version=1`. The returned `Hash` must
be an immutable IPFS CID. Kubo's chunking and UnixFS encoding can produce a
different CID from the preview. Keep the node or pinning service available
and account for any hosting fees. Only use a Kubo API you trust.

## Arweave

1. Export the bundle offline.

   ```sh
   modelhub pin manifest.json --provider arweave --bundle-out bundle.json
   ```

2. Use an external Arweave signer and a funded wallet. Review the fee
   (`reward`) and sign a data-only transaction containing **exactly** the
   exported bytes. Save the complete signed transaction as `signed.json`.
   Keep private keys out of both files. The target must be an empty string
   and quantity must be the string `"0"`. Storage fees still apply.
3. Check the signed file offline and then submit it with the same inputs.

   ```sh
   modelhub pin manifest.json --provider arweave --signed-tx signed.json --dry-run
   modelhub pin manifest.json --provider arweave --signed-tx signed.json \
     --endpoint "$ARWEAVE_BASE" --send
   ```

The command checks canonical unpadded base64url `data` and `signature`, the
exact data bytes, decimal string `data_size` when present, and that `id` is
the base64url SHA-256 of the decoded signature. It forwards the signed JSON
to `/tx` and requires HTTP 200, 201 or 202 with `OK` or a JSON object with the
matching `id`. It does not sign, verify the signature cryptographically,
check the data root, estimate fees, upload chunks or wait for mining.
Use a gateway supporting inline data and verify the transaction independently.

## Provider integration

Call `modelhub_cli.providers.register_provider(name, instance)` before
`modelhub_cli.pin.register(subparsers)`. The registry allows replacement
of built-ins with transports for the same scheme. The name `dry-run` is
reserved. For example, to add another name for Kubo, use

```python
from modelhub_cli.providers import Kubo, register_provider

register_provider("local-kubo", Kubo())
```

A `Provider` declares a class-level `scheme` of `"ipfs"` or `"ar"` and
implements `upload(bundle: bytes, *, endpoint: str, signed_tx: Transaction | None) -> str`.
The command validates Arweave transaction data before dispatch and passes
`None` for IPFS. Return a bare or matching scheme-qualified immutable ID
only on acceptance. Raise `ValueError` on rejection. The handler validates
the identifier with the shared validator and rejects mutable references,
wrong schemes and mismatched transaction IDs. Previews never call the transport.
