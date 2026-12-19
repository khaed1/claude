# Offline manifests: `modelhub manifest`

`manifest build` and `manifest verify` work entirely offline. They never open a
socket, read a wallet, or call an RPC endpoint. `verify` never resolves a source
`ref`; it only hashes local files.

Schema identifier: `modelhub.manifest/1`.

## Commands

```
modelhub-cli manifest build DIR --out PATH [--slug SLUG] [--spec JSON_FILE]
modelhub-cli manifest verify MANIFEST DIR
```

`build` hashes every shard and writes deterministic UTF-8 JSON (sorted keys,
two-space indent, trailing newline). Building the same inputs twice gives
identical bytes. It prints one JSON object to stdout:

```json
{
  "builds": [
    {"id": "demo-q8_0.gguf", "sha256": "…", "shards": 1, "sizeBytes": 2048}
  ],
  "manifestSha256": "…",
  "manifest": "/abs/path/manifest.json",
  "name": "demo-model",
  "ok": true
}
```

`verify` recomputes every shard size and SHA-256, and every build total and
the README hash when present. It reports all failures in one run, prints one
JSON object, and exits `0` when everything matches or `1` on any failure:

```json
{
  "ok": false,
  "checked": {"builds": 3, "shards": 3, "bytes": 3548},
  "failures": [
    {"kind": "missing", "build": "demo-q8_0.gguf", "path": "demo-q8_0.gguf", "detail": "missing"},
    {"kind": "sha256-mismatch", "build": "demo-q4_k_m-00001-of-00002.gguf",
     "path": "demo-q4_k_m-00001-of-00002.gguf", "detail": "expected …, found …"}
  ]
}
```

Failure kinds: `missing`, `not-regular-file`, `unsafe-path`, `size-mismatch`,
`sha256-mismatch`, `build-size-mismatch`, `build-sha256-mismatch`,
`readme-sha256-mismatch`. Build-level totals are checked only when every shard
of that build is present and inside the directory.

User errors (bad JSON, unsafe paths, invalid slug, missing shard at build time,
oversized files) raise `ValueError`. The CLI turns that into a message and a
nonzero exit. Warnings go to stderr. Stdout is always a single JSON object.

## Build without a spec

Every regular file under `DIR` becomes its own build, in sorted relative-path order:

* `README.md` at the top of `DIR` is excluded. It is hashed into `readme` when present.
* `.git`, `.hg` and `.svn` directories are excluded.
* The `--out` file and the `--spec` file are excluded even when they sit inside `DIR`.
* Symlinks are followed only when they resolve inside `DIR`. An escaping symlink is an error.
* Symlinked directories and non-regular files (FIFOs, sockets) are skipped with a warning.
* Build `id` is the relative path lowercased, with characters outside `a-z0-9._-` changed to `-`.
  If two files produce the same id, or the id would be invalid, pass a spec.
* `format` is the lowercase file extension (`gguf`, `safetensors`, …), or `binary` when there is none.
* `quantization` is omitted.
* `--slug` defaults to the directory name and must pass the slug rules.

## Build with a spec

`--spec JSON_FILE` gives explicit ordered multi-shard builds, several
quantizations, sources and metadata. Shards are indexed by their position in
the list (`0, 1, 2, …`). Sizes and hashes are computed, never supplied.

Spec keys (all optional except as noted):

| key | type | meaning |
|---|---|---|
| `name` | slug | repository slug. `--slug` overrides it with a warning. Falls back to the directory name. |
| `license` | string, 1..128 bytes | defaults to `NOASSERTION` with a warning |
| `links` | `[{rel, href}]` | `rel` is `[a-z][a-z0-9-]*`; a `changelog` href must pass the 256-byte changelog rule |
| `hardware` | object | `minRamGb`, `minVramGb` (number or null), `accelerators` (unique names), `notes`. Missing keys default to null, `[]`, `""`. |
| `mergeParents` | `["0x" + 64 hex]` | commit hashes for a MERGE repo; normalized to lowercase |
| `builds` | `[build]` | required in the spec for explicit builds. If omitted, builds are discovered as above. |

Build object (`id`, `format` and `shards` are required):

| key | type | meaning |
|---|---|---|
| `id` | `[a-z0-9][a-z0-9._-]{0,63}` | unique within the manifest |
| `format` | `[a-z0-9][a-z0-9+._-]{0,31}` | for example `gguf` |
| `quantization` | `[A-Za-z0-9][A-Za-z0-9._+-]{0,31}` | optional, for example `Q4_K_M` |
| `bittorrent` | `{infoHash?, infoHashV2?}` | at least one key when present; hex is normalized to lowercase |
| `shards` | non-empty array of shard objects | order is the shard index |

Shard object: `path` (required), `sources` (optional, default `[]`).

Limits: at most 256 builds, 4096 shards per build, 16 sources per shard, 512-byte
paths with 255-byte components, 32 links, 64 merge parents, and 1 MiB for
the manifest file and the spec file.

### Example spec

```json
{
  "name": "demo-model",
  "license": "apache-2.0",
  "links": [
    {"rel": "homepage", "href": "https://example.invalid/demo-model"},
    {"rel": "changelog", "href": "https://example.invalid/demo-model/CHANGELOG.md"}
  ],
  "hardware": {
    "minRamGb": 16,
    "minVramGb": 8,
    "accelerators": ["cuda", "metal"],
    "notes": "Q4_K_M fits in 8 GB VRAM; Q8_0 needs 12 GB."
  },
  "builds": [
    {
      "id": "q4-k-m",
      "format": "gguf",
      "quantization": "Q4_K_M",
      "bittorrent": {
        "infoHash": "0123456789abcdef0123456789abcdef01234567",
        "infoHashV2": "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
      },
      "shards": [
        {
          "path": "demo-q4_k_m-00001-of-00002.gguf",
          "sources": [
            {"type": "ipfs", "ref": "ipfs://bafkreihdwdcefgh4dqkjv67uzcmw7ojee6xedzdetojuzjevtenxquvyku"},
            {"type": "https", "ref": "https://example.invalid/mirror/demo-q4_k_m-00001-of-00002.gguf"}
          ]
        },
        {
          "path": "demo-q4_k_m-00002-of-00002.gguf",
          "sources": [{"type": "walrus", "ref": "walrus:opaque-blob-id"}]
        }
      ]
    },
    {
      "id": "q8-0",
      "format": "gguf",
      "quantization": "Q8_0",
      "shards": [
        {"path": "demo-q8_0.gguf", "sources": []}
      ]
    }
  ]
}
```

Build it and verify it:

```
modelhub-cli manifest build ./demo-model --spec spec.json --out ./demo-model/manifest.json
modelhub-cli manifest verify ./demo-model/manifest.json ./demo-model
```

The spec and output are excluded from any auto-discovered build even when they
sit inside the model directory. Explicit spec paths may not name them.

## Manifest output

```json
{
  "builds": [
    {
      "format": "gguf",
      "id": "q4-k-m",
      "quantization": "Q4_K_M",
      "bittorrent": {"infoHash": "0123…", "infoHashV2": "0123…"},
      "shards": [
        {"index": 0, "path": "demo-q4_k_m-00001-of-00002.gguf", "sha256": "…", "sizeBytes": 1000,
         "sources": [{"type": "ipfs", "ref": "ipfs://bafk…"}]}
      ],
      "sha256": "…",
      "sizeBytes": 1500
    }
  ],
  "hardware": {"accelerators": ["cuda", "metal"], "minRamGb": 16, "minVramGb": 8, "notes": "…"},
  "license": "apache-2.0",
  "links": [{"href": "https://example.invalid/demo-model", "rel": "homepage"}],
  "name": "demo-model",
  "readme": {"sha256": "…", "uri": "README.md"},
  "schema": "modelhub.manifest/1"
}
```

Keys are sorted. Each build has `sha256` over the concatenated shard bytes in index order.
`sizeBytes` on a build is the sum of its shard sizes.

## Sources

Known types: `bittorrent-v1`, `bittorrent-v2`, `ipfs`, `arweave`, `filecoin`,
`sia`, `swarm`, `walrus`, `https`.

* `ipfs`: a bare CIDv0/CIDv1 or `ipfs://<cid>`. Mutable names (`ipns://`) are refused.
* `arweave`: a 43-character transaction id, optionally `ar://`-prefixed.
* `https`: must start with `https://`.
* Other known types: any non-empty string without spaces.
* Unknown types: preserved exactly and ignored by `verify`.

Each source has exactly two keys, `type` and `ref`. Extra keys are refused.
`verify` never fetches, dials or resolves any ref.

## Validation rules

* Slug (`name`): 3..96 bytes, lowercase ASCII `a-z 0-9 - _ . /`, alphanumeric at both ends,
  using `validation.validate_slug`.
* Changelog: at most 256 UTF-8 bytes, using `validation.validate_changelog_uri`.
* Manifest CID (for `pin`): 1..128 bytes, immutable IPFS CID or Arweave id only,
  using `validation.validate_manifest_cid`.
* Hashes: 64 lowercase hex characters. infoHash: 40 lowercase hex. infoHashV2: 64.
* Paths: relative POSIX. Refused: absolute paths, `.` and `..` components, empty
  components, backslashes, `:`, control characters, and paths over the length limits.
* Shard `index` must equal its position (contiguous, zero-based).
* Build `sizeBytes` must equal the shard sum. Duplicate paths within a build are refused.
  Duplicate build ids are refused.
* JSON with duplicate object keys, `NaN` or `Infinity` is refused.
* Schema must be exactly `modelhub.manifest/1`. Unknown keys are refused at every level.

`validate_manifest(obj)` in `modelhub_cli.manifest` applies these checks and raises
`ValueError`. `pin` should call it before uploading.

## Python API

```python
from pathlib import Path
from modelhub_cli.manifest import build_manifest, verify_manifest, validate_manifest

doc = build_manifest(Path("demo-model"), slug="demo-model", spec=None, excluded=set())
validate_manifest(doc)
report = verify_manifest(doc, Path("demo-model"))
assert report["ok"]
```

`register(subparsers)` adds the `manifest` group. The top-level CLI should create
its parser with `allow_abbrev=False`, call `register(subparsers)`, and run
`args.handler(args)`. Each handler returns an int and raises `ValueError` for user errors.

## Not checked offline

* BitTorrent `infoHash` and `infoHashV2` are format-checked only. They cannot be
  recomputed from file bytes alone, because the info dictionary needs a piece length
  and layout that the manifest does not carry.
* Source refs are not resolved, fetched or pinned. Use `pin` for that.
* Files in `DIR` that the manifest does not list are not reported.
* The manifest CID and the on-chain `manifestCID` are not computed here; `pin` does that.
