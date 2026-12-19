# Hugging Face archive: first live test

`modelhub hf import HuggingFaceTB/SmolLM2-135M-Instruct --exclude 'onnx/*' --download` (2026-12-19):

- Resolved `main` to commit `12fd25f77366fa6b3b4b768ec3050bf629380bac`; licence `apache-2.0`.
- 16 files, 272,588,676 bytes, fetched in about 20 s. 4 LFS files matched HF's SHA-256, 12 small files matched
  their git blob ids.
- `manifest verify` passes. A rerun kept all 16 files and wrote a byte-identical manifest.
- `torrent create` on the result: info hash `c71b62554f5ffc78567a896f359d8356d6b62e3c` (multi-file, 1,040 pieces).

Previews (no download) of other repos:

| Repo | Licence | Gated | Size after duplicate-format filter |
|---|---|---|---|
| Qwen/Qwen2.5-0.5B-Instruct | apache-2.0 | no | 1.0 GB, one `main` build |
| Qwen/Qwen2.5-0.5B-Instruct-GGUF | apache-2.0 | no | 5.4 GB, 9 GGUF builds with quantization read from names |
| meta-llama/Llama-3.2-1B | llama3.2 | yes | 2.5 GB (`original/*.pth` dropped; LICENSE and USE_POLICY kept) |
| mistralai/Mistral-7B-Instruct-v0.3 | apache-2.0 | no | 14.5 GB (`consolidated.safetensors` dropped; was 29 GB) |


## Full pipeline run (2026-12-19)

| Step | Command | Result |
|---|---|---|
| 1. Import | `hf import ... --download` | `smollm2-135m-instruct.manifest.json`, 16 files verified against HF |
| 2. Torrent | `torrent create ... --tracker (opentrackr, demonii) --write-manifest` | info hash `c71b62554f5ffc78567a896f359d8356d6b62e3c`, 1,040 pieces of 256 KiB; `torf` gives the same hash and verifies the files |
| 3. Filecoin (Calibration) | `filecoin upload ... --send --fund --https-mirrors` | 15 shards, 2 copies each (providers 9 and 2), all complete; top-up 0.0015 USDFC, tx `0x08ae7c862cf4a384a27e1565026c2d556dc8139108bf0d43c34f094f1c408be1` |
| 4. Bundle + Pinata | `pin --provider dry-run --bundle-out`, `pinFileToIPFS` | `bafkreiet5yke4muhclkxo224lv77imzbqmmjbhr6apd4ibzd3oshc4zyze` (16,584 bytes); Pinata returned the same CID; gateway copy identical |
| 5. Repo | `repo create --slug archive/huggingfacetb/smollm2-135m-instruct --relation BASE --send` | repoId `0x60b4db8204edba600219df0d07243a9edca6b897717d8c58a498263a15c878ee`, tx `0x3b1573a7f86f3f4ee5823854fb8ade7a6d6eb10b4dd07e1376c60afdbb468b63`, block 12,369,258, gas 829,471 |
| 6. Commit | `commit push --manifest-cid <bundle> --send` | head `0xddde756aef17cf2c2f60ccbb9c4db08a9015566ed25297b49377bee8106f4756`, tx `0xc39d3da454853f9f413a7b2b2ab110a50c822ce6874e15a98d099cdce4b02f60`, block 12,369,259, gas 1,145,473 |

Checks: `model.safetensors` (269 MB) downloaded back from the second Filecoin provider has the manifest's SHA-256
(`5af571cb…ab8c`); `manifest verify` passes on every manifest; the registry now has 3 repos and returns the slug,
author (test wallet) and CID above.

Every shard in the final manifest has four sources: the magnet (`&so=<index>`), the Filecoin PieceCID and two
provider https URLs. The manifest links to `huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct/tree/12fd25f7…`.

Timing: the Filecoin step took about 26 minutes, nearly all of it waiting for one on-chain commit per file
(the 269 MB upload itself took a few minutes). Since fixed: `filecoin upload --parallel 4` (the default) uploads
files concurrently so commits are batched; a 15-file test model (20 MB + 14 small files, random data) then took
5.5 minutes, all 15 complete on both providers, weights re-downloaded with the right SHA-256. Not seeded by
BitTorrent (no peer yet).

Files here: the manifests at each stage, the bundle that is on chain, the `.torrent`, and the Filecoin upload result.
