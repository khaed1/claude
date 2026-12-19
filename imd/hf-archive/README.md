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

The manifest is `smollm2-135m-instruct.manifest.json`. Not pinned, not on chain, files not committed.
