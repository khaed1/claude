# torrent

`torrent create` makes one BitTorrent v1 `.torrent` per manifest build, offline.

```sh
modelhub torrent create manifest.json ./my-model --out-dir ./torrents \
  --tracker udp://tracker.opentrackr.org:1337/announce \
  --web-seed https://mirror.example/my-model/ \
  --write-manifest manifest.bt.json
```

- **Layout.** A build with one shard and no `/` in its path becomes a single-file
  torrent named after the file. Any other build becomes a multi-file torrent whose
  folder name is the build id and whose files are the shard paths, in manifest order.
- **Checked against the manifest.** Every shard is read once; its size and SHA-256
  must match the manifest or nothing is written. Paths cannot leave `DIR`.
- **Deterministic.** No creation date, no `private` flag, `created by: modelhub-cli`.
  The same files and piece size always give the same info hash, so anyone can
  rebuild the torrent from the manifest and the files and get the same swarm.
- **Piece size.** Automatic: a power of two from 256 KiB to 16 MiB, aiming at about
  1,500 pieces. `--piece-size BYTES` overrides it (power of two, 16 KiB–16 MiB).
  Changing it changes the info hash.
- **Trackers and web seeds** (`--tracker`, `--web-seed`, each repeatable, at most 16)
  go in `announce`/`announce-list` and `url-list`. They are outside the info dict
  and do not change the info hash. Trackers: `http`, `https`, `udp`. Web seeds:
  `http`, `https`.
- **`--build ID`** (repeatable) limits the run to those builds.
- **`--write-manifest PATH`** writes a copy of the manifest with, for each build
  done: `bittorrent.infoHash` set (an existing `infoHashV2` is kept), and each shard's
  `bittorrent-v1` source replaced by `magnet:?xt=urn:btih:<hash>` (multi-file
  builds add `&so=<file index>`, BEP 53, so a client fetches just that shard). Other
  sources are kept. The input manifest is never changed. The new manifest has a new
  CID, so pin it and push it as a new commit.

Output (JSON on stdout): `torrents[]` with `id`, `infoHash`, `name`, `multiFile`,
`pieceLength`, `pieces`, `sizeBytes`, `magnet` (with `dn` and `tr`), `torrent`
path; plus `writtenManifest` and `writtenManifestSha256` when asked.

Limits: v1 only (no v2/hybrid hashes are produced). Making a torrent does not
share it: a client (qBittorrent, Transmission, …) must seed the files from `DIR`
with the `.torrent` until other peers have copies.

Compatibility: the tests pin info hashes computed independently with the `torf`
library for single-file and multi-file torrents.
