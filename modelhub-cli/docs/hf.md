# hf

`hf import` archives a Hugging Face model repository at one pinned commit and writes a
`modelhub.manifest/1` for it. It is the first step of the archive pipeline:

```sh
modelhub hf import HuggingFaceTB/SmolLM2-135M-Instruct --exclude 'onnx/*'          # preview
modelhub hf import HuggingFaceTB/SmolLM2-135M-Instruct --exclude 'onnx/*' --download \
  --out-dir ./smol --manifest-out smol.manifest.json
modelhub torrent create smol.manifest.json ./smol --out-dir ./torrents --write-manifest smol.bt.json
modelhub filecoin upload smol.bt.json ./smol --send ...   # then pin + commit push
```

- **Pinned.** `OWNER/NAME[@REV]` (branch, tag or commit) is resolved to a commit once, and every
  download uses that commit, so the archive is exactly one revision.
- **Verified against Hugging Face.** Large (LFS/Xet) files must match HF's SHA-256; small files
  must match their git blob id (SHA-1 of `"blob <size>\0" + content`). A file that differs is
  deleted and the run fails. Files already on disk that match are kept, so a rerun resumes.
- **Never the original name.** The slug is `archive/<owner>/<name>` (lower case) unless `--slug`
  is given, and a slug starting with the original owner is refused. The manifest links to the
  source with `{"rel": "source", "href": "https://huggingface.co/<repo>/tree/<commit>"}`, and
  README.md becomes the manifest readme.
- **Licences.** Only allowlisted licence ids are archived: permissive (Apache-2.0, MIT, BSD, ISC,
  CC0, CC-BY/BY-SA, MPL, (L/A)GPL-3.0, OpenRAIL variants) and Llama/Gemma licences, whose
  redistribution conditions (ship the licence and notices) an archive of the whole repo meets.
  Anything else, `other:<name>`, or no licence is refused until `--allow-license ID` is passed
  after reading the terms. Private and disabled repos are refused.
- **Files.** `.gitattributes` is skipped. When `.safetensors` exist, the same weights in other
  formats (`pytorch_model*.bin`, `*.pt(h)`, `tf_model*.h5`, `flax_model*.msgpack`) and
  `consolidated*.safetensors` next to HF-format shards are dropped (`--keep-all-formats` keeps
  them). `--include` / `--exclude` take globs; `--max-bytes` refuses big repos.
- **Builds.** Each GGUF file (or `-0000N-of-0000M` split set) is a build with its quantization
  read from the name; other weights form one `main` build. Support files (config, tokenizer,
  licence) go into every build, so each build is usable and carries its licence.
- **Gated models** need `HF_TOKEN` (and accepted terms). The token is sent only as a header to
  the endpoint (`--endpoint` / `HF_ENDPOINT`, https only) and never printed.

Output (JSON): `repo`, `commit`, `license`, `gated`, `slug`, `source`, `files`, `totalBytes`,
`builds[]`; with `--download` also `fetched`, `kept`, `manifest`, `manifestSha256`,
`hfSha256Matched`, `blobIdMatched`.
