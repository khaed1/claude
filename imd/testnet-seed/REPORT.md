# Testnet seed data (2026-12-20)

Real test data published to the Tessera registry on Ethereum Sepolia, with storage on Filecoin Calibration, so every
screen of the web app shows real things. Plan: `tessera-mechanics/GAPS.md` section 4. Pipeline as in
`hf-archive/README.md`: `hf import --download` → `torrent create` → `filecoin upload --send --fund --https-mirrors`
(2 copies, providers 9 and 2) → `pin --bundle-out` + Pinata `pinFileToIPFS` (CID checked against the CLI's) →
`repo create --send` → `commit push --send`. Signing went through `e2e-sepolia/signing-proxy.py` on 127.0.0.1
(one instance per wallet and chain). No key was printed, logged or written to this repo.

Registry `0x733E096BE00CD6c20EF0Ee06258F4Bf48FF3324B`: `repoCount` went from 5 to **17** (12 new repos, 15 commits).

Wallets (all testnet):

| Name | Address | Role |
|---|---|---|
| main | `0x4b91078b2374c956A65F7Af0999CaE0a935E6821` | archive publisher, Filecoin payer for every upload |
| W1 "mira-labs" | `0x314fa29556383B326cD71196302A381Eed306A9f` | publisher; owner who sets a maintainer and transfers |
| W2 "nadia-dev" | `0xf298A855dE81d3De359A3347f1447E8055210AEA` | publisher; maintainer of W1's repo |
| W3 "oasis-ml" | `0x4B70994428436d76B230b25D849b8E18d422312E` | publisher; evaluator agent owner; new owner of W1's repo |

W1–W3 are fresh keys generated for this run (kept outside the repo, mode 600), funded with 0.02 Sepolia ETH each:
`0x90da1200…389e`, `0x1d452891…2752`, `0xd247fc5a…c290` (full hashes in the run log; all status 1).

## Repositories

| # | Slug | Task | Relation (base) | Publisher | Size | Versions | Pull / verify |
|---|---|---|---|---|---|---|---|
| 1 | `archive/timm/efficientnet_b0.ra_in1k` | image classification | BASE | main 0x4b91…6821 | 21.4 MB | 1 | pull ok 2/2 (bad mirror skipped), verify 3/3 |
| 2 | `archive/hustvl/yolos-tiny` | object detection | BASE | main 0x4b91…6821 | 26.0 MB | 1 | pull ok, verify 4/4 |
| 3 | `archive/openai/whisper-tiny` | speech recognition | BASE | main 0x4b91…6821 | 155.4 MB | 1 | pull ok, verify 12/12 |
| 4 | `archive/distilbert/distilbert-base-uncased` | fill-mask (text) | BASE | main 0x4b91…6821 | 268.7 MB | 1 | pull ok (1 file via IPFS), verify 7/7 |
| 5 | `archive/distilbert/distilbert-base-uncased-finetuned-sst-2-english` | text classification | FINETUNE of `archive/distilbert/distilbert-base-uncased` | main 0x4b91…6821 | 268.1 MB | 1 | pull ok, verify 6/6 |
| 6 | `archive/helsinki-nlp/opus-mt-ar-en` | translation ar→en (Arabic) | BASE | main 0x4b91…6821 | 311.5 MB | 1 | pull ok, verify 8/8 |
| 7 | `archive/bartowski/smollm2-135m-instruct-gguf` | text generation, GGUF Q4_K_M + Q8_0 | QUANTIZED of `archive/huggingfacetb/smollm2-135m-instruct` | main 0x4b91…6821 | 250.3 MB | 1 | pull ok (Q4_K_M), verify 2/2 |
| 8 | `archive/jekunz/smollm-135m-lora-fineweb-swedish` | text generation, LoRA (PEFT) | ADAPTER of `archive/huggingfacetb/smollm2-135m-instruct` | main 0x4b91…6821 | 234.9 MB | 1 | pull ok, verify 8/8 |
| 9 | `archive/sentence-transformers/all-minilm-l6-v2` | sentence embeddings | BASE | main 0x4b91…6821 | 91.6 MB | 1 | pull ok (3 files via IPFS), verify 13/13 |
| 10 | `mira-labs/arabic-english-translator` | translation ar→en (test repack) | BASE | W1 0x314f…6A9f | 311.5 MB | 2 | pull v2 ok, verify 8/8 |
| 11 | `nadia-dev/smollm2-135m-gguf` | text generation, GGUF Q3_K_M (+Q5_K_M in v3) | QUANTIZED of `archive/huggingfacetb/smollm2-135m-instruct` | W2 0xf298…0AEA | 205.6 MB | 3 | pull v3 Q5 ok 2/2; pull @v1 ok 2/2 |
| 12 | `oasis-ml/minilm-l6-embeddings-onnx` | sentence similarity, int8 ONNX | QUANTIZED of `archive/sentence-transformers/all-minilm-l6-v2` | W3 0x4B70…312E | 23.7 MB | 1 | pull ok, verify 10/10 |

Archive slugs (`archive/<hf-owner>/<name>`) are byte-for-byte mirrors of one Hugging Face commit (licence apache-2.0
for all; every file matched HF's SHA-256 or git blob id). The three test-wallet repos are honest repacks of the same
upstream files; each README starts with "Test repo for Tessera testnet" and names the source and licence.
Publisher of #10 is W1, but after the ownership test (below) its owner is W3.

Lineage now on chain: `archive/huggingfacetb/smollm2-135m-instruct` has 3 derivatives (GGUF mirror, LoRA adapter,
nadia-dev GGUF); `distilbert-base-uncased` has 1 (the SST-2 fine-tune); `all-minilm-l6-v2` has 1 (oasis-ml ONNX).
Formats: safetensors, GGUF (4 quantizations), ONNX, PyTorch `.bin`. Languages: English, Arabic (opus-mt, mira-labs),
Swedish (LoRA; its upstream card says `is`).

### Transactions and manifests (Sepolia)

| Slug | repoId | Create tx | Commit tx per version (author) | Head manifest CID (bundle) |
|---|---|---|---|---|
| `archive/timm/efficientnet_b0.ra_in1k` | `0x6c0dcac74689bccc12d3ca46ae0a13ca0e210c29b3587119c3a9ea94ccc43881` | `0x1ccafb92374621ccdf49d75b2c2232a4654f0979c51f81813bd02dd1c2267f1c` | v1: `0xa62a2b1305c3f005d9a3b1341e3b0e4c86db18a4ae2a57f83ad50e820a5d575b` (main) | `bafkreifqr3ykkblhpmsx7b3riddczwoziwj5wesitgbmahypdzyj3wyahq` |
| `archive/hustvl/yolos-tiny` | `0xdf20f731378c3a2a5146b511629523af69c93de01a5e9df9691b47d187fd7cef` | `0xd4c49620af1f7b01dd30f28692d73bf75cf178ff79a4340f94e79025afe02d82` | v1: `0x226ece20499a7d8129be4bae32ad3a4d0825095fc1f57eb809599ed4bbafcfbc` (main) | `bafkreibkcbyrukths5x3javinwfig2pvz2ubflwb2e7spfklchfqiunsqa` |
| `archive/openai/whisper-tiny` | `0xd8b5c24c71b8097a0031ee10696475f03dd3339f55df9d76307cf86d4bc0d871` | `0x52b707fb383253d53c70772bde14ffa7dbb91c62e8d8fc302a8093c999b0f204` | v1: `0x65e6eaa08423d8fedf5a7c5308f89a04d1bea1888753113d52da9790bd27bd1c` (main) | `bafkreihqr6tnczdu3nrzyskzb7durlcdx5ylmbxmcl4x4cdczusfd4wcgm` |
| `archive/distilbert/distilbert-base-uncased` | `0x5951b66b2c3d6fa02864c5875faa30c986ae4eeb2c67f18d6e50635d2cb2ee6d` | `0xbae8ee634ed2f3dec5133b324fb49003ec7a4455287659956c4863fd399c5f9b` | v1: `0x301f5a715ec564c75f77cf415db02711dcff7eea461736493b58fb711fc93eb0` (main) | `bafkreidztxz7nmqrscxjbsoape25nf6fgfpzdeepklfgxwmbtxifywz7aq` |
| `archive/distilbert/distilbert-base-uncased-finetuned-sst-2-english` | `0x082338c54c1a5f38dfac7aba146caf6b18fa578e32fc4da4d35307502e8a8138` | `0x2d6bbbd8cd70924338c169c666cb3b1ba46f1753b299e02be39eef5b81cc04f6` | v1: `0x7d013d252cff3c77527a6f6400b15fa5dbe22a5268ba39a538757d80731c6806` (main) | `bafkreigs2gigxk6qqu5wgcrjmtivxvkpf364wxvch2phcszqljqg7ihhri` |
| `archive/helsinki-nlp/opus-mt-ar-en` | `0xb567135f3f6d362e04ec58ab884182e26d969216de0dd8ec5e46fddf0c8a4414` | `0x94e1bf35528f1f6ae2e5e6416b65136970dff0c3dc31977702a8ec89144762ef` | v1: `0x94d8c545eb2c3426e6e14ab90780f95434fdeccf73388f651a68c864ceffe6ee` (main) | `bafkreigdnvfnl4ut3pharjcod3a4ri3kt4xtsks6muhnhte475insljpti` |
| `archive/bartowski/smollm2-135m-instruct-gguf` | `0x568411cef4bfa834c9dc23f404cd64a3ed31c768f8e82736b8b920807c74288b` | `0x53e99b511e5e7eb25a7c3c66f6bdf78571437ae90199768e8fb22662662e52d8` | v1: `0xd554ac72e930943a081e4d439aab3e26329c8a18ef43cbace0f29c11a9f70516` (main) | `bafkreihp3tam7eeya5jn7t3d5e3x7ap72dhj467ui524ayykdak7b3lov4` |
| `archive/jekunz/smollm-135m-lora-fineweb-swedish` | `0xcabdcec04df2d714abe4d7303f792d75011efe392b7ccd400ee10bea36c4d6b4` | `0x8d4d8b22c705e4a3635f47cdfe2d6712ebc8cf9600b19450b557674b227c0690` | v1: `0x4ac1dd0d091716219a60ff885079657685e6daa307a05709dac4564e4705766b` (main) | `bafkreiaij2ffere2vcgln3uxhkdby37pxweshckzqcjpes3nb4i5dgipje` |
| `archive/sentence-transformers/all-minilm-l6-v2` | `0x49d6d0e2a572976983818e6170440e145e9077e36fc648e8e36c86cd4fc7fb55` | `0x30ea9a55b104523f64b7632ae5ad804483e216358b49540670f99c01f25045b3` | v1: `0xf0d675c0b2bd4124d477fe8d86d86f8c74ad218c2bf414339bc12905faa44702` (main) | `bafkreid4d4dng5zyyfe7ictrhceazpzfvvxa5qlswnc46pjybd2zgkrnui` |
| `mira-labs/arabic-english-translator` | `0x8a35eccf7c7a0e3d75771cbc308fd8e91019a77a74be3378adc09fe5efb61754` | `0xdb6f8ba1425c57488647b201aed006aac494809ffc0857cf580d998f36a0faa0` | v1: `0x495a0054e454d186c79e8c50efd7d480b1ec287d3f2091e1da954ff2e011e56d` (W1)<br>v2: `0x29274c8a629ed8da67b69f079fa8e42746590e7136f616c53450c52592634839` (W2) | `bafkreibkmeuhwydx57qn3xcj7nuoxvtiyk6ek62yo4jzepczq65xdxyi2u` |
| `nadia-dev/smollm2-135m-gguf` | `0xc100dd9e472bb7519ae46e87f7600e36d9faee975de1a599ac1cf86c0d24a40d` | `0xabc83dcb46ed9c3c0243923078afc8b0f4da92ac6ccc059bd4387c82363d1b05` | v1: `0x8647a21117a369a80e0ada1620f6a8c22764d133d4321f69622dcd1cbf3ef1b2` (W2)<br>v2: `0xe5b0534cbb69aac22ee7f7d18fc244a3f6d73b9c9a59c90ebb0dea52b57cb09f` (W2)<br>v3: `0x7cdc8c1bb3d4e688179b09ba21389cb1adef93e40516d5acb4b87384644b5814` (W2) | `bafkreibuwk6h3lgip22f4eddf6e33lkw5ahecpilwibtobg2ehcs3gb4z4` |
| `oasis-ml/minilm-l6-embeddings-onnx` | `0xac2ef73436fb2477456163dbadd7e47131c07412773c010dd42ddb7b0fd0f34f` | `0xa0013fef2dcbf5b08ad405897f7dfb1e8325f7fdf593c01ff429b953b1e167d8` | v1: `0xa350d6d4407792d180c4c9fa5efb674304738fa10d942c8943e8dd795553cd8d` (W3) | `bafkreib4iumkdupmxkuvosa65uw4vey736qmhmpmzfdo27n7bawuzbqr54` |

### Storage (Filecoin Calibration, BitTorrent)

Every file has a magnet (`&so=<index>` for multi-file torrents), a Filecoin PieceCID and both providers' https
retrieval URLs. Full per-file PieceCIDs are in [`seed.json`](seed.json); the on-chain bundles are in
[`bundles/`](bundles/). The weights:

| Slug | Weights file → Filecoin PieceCID (providers 9 + 2) | Torrent info hash | Calibration funding tx |
|---|---|---|---|
| `archive/timm/efficientnet_b0.ra_in1k` | model.safetensors: `bafkzcibfwde5qbiumqd5vj454prktddgtpd2ikyfwef2o6zyfhsgeiuqttnp6v5uiaha` | `379647c6f4953b7d3bab493794e20b57e0e25a4e` | `0x24e838693190e5699d19dd01eca302b9109107b44d35dca4706a29798ba5792f` |
| `archive/hustvl/yolos-tiny` | model.safetensors: `bafkzcibf7cx34ayuyvjnq2hadc4upf4pwvktcoc7zbhv6qymtfhyos4stnt56jeyjumq` | `929c7b5da13f0d0e4ab608a04d09b00206cb85fb` | `0xbde56b892f5bfdc894095e006edaa29058d7c2a478d279ca142b82e8fd98a1b7` |
| `archive/openai/whisper-tiny` | model.safetensors: `bafkzcibf3d3pwnqxru4nyhqvr4f2heko6mf5nw2gtbzmmgwtukl6fgztqlbadafplmja` | `a5309f97956af15cf5c072f11238ccf01ed340b7` | `0x699c6b12f8d3be5c2132bbce3d0d53b8c840ea3cd79bbfef5d9d2acb7e4d4b3b` |
| `archive/distilbert/distilbert-base-uncased` | model.safetensors: `bafkzcibfwcvz27qyotn6hcykvxqnn3npjnzvtpaxjvtrbzpygros5od6au6bnki6nihq` | `7fba1ea8ec3261487039f6c538c3b1c16baba15e` | none needed |
| `archive/distilbert/distilbert-base-uncased-finetuned-sst-2-english` | model.safetensors: `bafkzcibfsltki7qyytrpuflzhwmrupmb72sfr3tjuac6bpkvhsio7mgslz52qqrodmia` | `48bec5e52d3bd3a2cca7aa2ac1c21da80986607b` | `0x7f96944fd6062087692c5af43edf06c4672e8178eebb1b39181bb05fa90d1066` |
| `archive/helsinki-nlp/opus-mt-ar-en` | pytorch_model.bin: `bafkzcibf7oh2o2yyf7625kxi5itbsvepvpxatbspiwcblhbmrj6ete4ko3wiacaahaaa` | `b308993d780d795a3fd3b17fadd6bfe7b1efac0c` | none needed |
| `archive/bartowski/smollm2-135m-instruct-gguf` | SmolLM2-135M-Instruct-Q4_K_M.gguf: `bafkzcibfudezwdiw4hkqjjpprrotenqqynnezopc4zkao7qqhhuztuccrkoezmgqveha`<br>SmolLM2-135M-Instruct-Q8_0.gguf: `bafkzcibfuc27soixtfnosmvrgybqc7r3hztdwqnaputaqhsuqzc3aj4oqtbx2exvauqa` | `70686b28b5e1f523baa01387a9dfccc3fef83e74`<br>`3e80700565140ed03f6a641e31b8061667705d95` | `0xee0ab686498635a6d553a8fee674baf0a92a4abaf7ff1fc331701c5bafd15d85` |
| `archive/jekunz/smollm-135m-lora-fineweb-swedish` | adapter_model.safetensors: `bafkzcibf3cc2meixqb2aufwmcbfm5wvuuzzke32g55ool5od7skwe4bq2pqxlkl65i4a` | `8f0526070cb8917b73d45cc488e177dd4e7b4459` | `0xd836c2910b7d8ebd4917edf6857a24a9e096480d8ce97ab04839528b71d283b8` |
| `archive/sentence-transformers/all-minilm-l6-v2` | model.safetensors: `bafkzcibf5dvjkfawlxtnocj56wm5sk2g52lsxpzm4ul2bp5ik4yvjmgkyu3fs5llsira` | `9615177eeb0473e8c42d159c69e8d66cdbdee75f` | `0xb4a33c8591798124c95901fd09a1f0e814150e2070be16f95920bcde8250bff0` |
| `mira-labs/arabic-english-translator` | pytorch_model.bin: `bafkzcibf7oh2o2yyf7625kxi5itbsvepvpxatbspiwcblhbmrj6ete4ko3wiacaahaaa` | `b308993d780d795a3fd3b17fadd6bfe7b1efac0c` | `0x5fe3c685f6803a94b902455e798b2a9b700292e589b3e29bcd137e21e307f99b` |
| `nadia-dev/smollm2-135m-gguf` | SmolLM2-135M-Instruct-Q3_K_M.gguf: `bafkzcibfude7ieqw2zmd6clwglmq77nnqcoqkquwnd4qem4pdeagma55euqq3cezouja`<br>SmolLM2-135M-Instruct-Q5_K_M.gguf: `bafkzcibfudoykcqwyfeonoh3ajv6eou555fl5wjs4necsmslg265wld2tngvoph67qba` | `8566e6e082da5f2c2d4fcad338a85717e5a61b12`<br>`6c87318642599d9891080814d26aa621638f27f7` | `0x3f112d07d65b374b51716f6e1cf3fb50c008766b0c7a0dbc1e738f796015187c`<br>none needed |
| `oasis-ml/minilm-l6-embeddings-onnx` | model_qint8_avx512.onnx: `bafkzcibf7pgpebauir2blkoam3rt57s2ychdbvsko754nfij7qdm3ceqogvz6fqxf45q` | `03f4e0fd5f458f38b5e862fd7a18d0d8140b9788` | `0x79c5ea1c71404dea27969aa1a90dbce125c3e78bcee0fe524b38846bbedf41f2` |

Files under 127 bytes cannot be a Filecoin piece. Seven such files (tokenizer and sentence-transformers configs in
distilbert, SST-2, opus-mt, mira-labs, MiniLM and oasis-ml) were pinned on Pinata as raw CIDv1 blocks (CID checked
locally) and listed as `ipfs` sources; `tessera pull` fetched them from the gateway with a matching hash.

## Versions

`nadia-dev/smollm2-135m-gguf` (all commits by W2):

| Version | Change | Manifest CID | Commit tx |
|---|---|---|---|
| v1 | Q3_K_M build | `bafkreib4mqnjhqwtlifob2t74polmdm4nwmsmhtsul7rjhhfutenx3rj3y` | `0x8647a21117a369a80e0ada1620f6a8c22764d133d4321f69622dcd1cbf3ef1b2` |
| v2 | README fix (context length 2048 → 8192, base model credited) | `bafkreidg5a2so5hgwp53x6mudgiab7zsy6yr2mtg6gfnuk2uhtjouz655i` | `0xe5b0534cbb69aac22ee7f7d18fc244a3f6d73b9c9a59c90ebb0dea52b57cb09f` |
| v3 | adds the Q5_K_M build (and a row in the README table) | `bafkreibuwk6h3lgip22f4eddf6e33lkw5ahecpilwibtobg2ehcs3gb4z4` | `0x7cdc8c1bb3d4e688179b09ba21389cb1adef93e40516d5acb4b87384644b5814` |

`tessera pull nadia-dev/smollm2-135m-gguf@v1` gets the Q3_K_M file and says "a newer version exists (v3)".
`mira-labs/arabic-english-translator` also has 2 versions: v1 by the owner W1, v2 (README "Maintainers" section,
files unchanged) by the maintainer W2.

## Evaluations (AgentReputationAdapter `0xFd79F7F9e45F8CDaFa5950c000F3A83A83FAC026`)

Uses the public ERC-8004 v2.0.0 registries on Sepolia: Identity `0x8004A818BFB912233c491871b3d84c89A494BD9e`
("AgentIdentity", permissionless `register(string)`), Reputation `0x8004B663056A597Dffe9eCcC1965A193B7388713`
(`getIdentityRegistry()` returns that identity registry). No fake registry was deployed.

Agents registered for this run (registration files pinned on IPFS, copies in [`agents/`](agents/)):

| Agent | agentId | Owner | Registration file | Tx |
|---|---|---|---|---|
| Tessera testnet evaluator | 12938 | W3 | `ipfs://bafkreigux76rf3l4sqpzmn3pkgtr7sg2gudfz5ru5a23xs2zh5mkhjz3li` | `0x056b17fa1f5a5a357b438b1f916d3109c636debbf225d66ae1ddec9b7ad90acf` |
| Tessera testnet archive publisher | 12939 | main | `ipfs://bafkreia2xgr6x5mvdhn6ucuti3o6msozs5oyrr7urroeexka7xevxso6uy` | `0x363931a5da4d062747e196a333e5fb4f5fc3e3cf404d6675da371878fdbc825c` |

Subject model: `archive/distilbert/distilbert-base-uncased-finetuned-sst-2-english` v1, commit
`0x5bc5ead66be6ce68678e3dbec31b09d3648dc781993253d7b22d543f4912cf92`. The scores are **measured, not copied**: the
model was downloaded with `tessera pull` (verified against the registry), then run over the 872 SST-2 validation
sentences (`stanfordnlp/sst2@8d51e7e`, parquet SHA-256 `fb00fe00…9529`) with a plain-numpy DistilBERT forward pass
([`eval/sst2_eval.py`](eval/sst2_eval.py)): 794 correct = **91.06 %** (the upstream card reports 91.3 %), median
latency 359.9 ms per sentence (numpy float32, one thread, batch 1). Result file:
`ipfs://bafkreibn7llsfddtc5q4cjzmq5dd2mupllurmpdjhp5p4kiyrmg6afarsi` ([`eval/sst2-eval.json`](eval/sst2-eval.json)); its
SHA-256 is the `resultHash`.

All sent by W3 as agent 12938, status 1, read back with `getAttestation` / `getBenchmark`:

| Record | Content | Tx |
|---|---|---|
| attestation 0 | schema `keccak256("tessera.integrity/1")` = `0x5d2c7984…4ae1`; claim: every file matched the manifest after `tessera pull` ([`eval/sst2-integrity.json`](eval/sst2-integrity.json), `ipfs://bafkreiatatbc3r5qahsegq4e2tkq6i7l4libeuxocmyng3uaiajyt462r4`, claimHash = its SHA-256) | `0x2355ae54b9131dd9fbb595d6e51a340744f4b26b46a22e86b0c19808696baab6` |
| benchmark 0 | `sst2-validation-accuracy-pct` = 9106 / 10^2 = 91.06; subject agent 12939; feedbackIndex 1 | `0x25246cc918674577503857479db6d20e6631e08d496b018a6d11a064c1d12980` |
| benchmark 1 | `cpu-latency-ms-median` = 35987 / 10^2 = 359.87 ms; subject agent 12939; feedbackIndex 2 | `0xeccd79f680e5543353ef23faf171dda7f004fe2c0f35545007fcf86f5f749ad3` |

These are the first records on the adapter (`attestationCount` 1, `benchmarkCount` 2).

## Ownership (on `mira-labs/arabic-english-translator`, repoId `0x8a35eccf…1754`)

| Step | Sender | Tx | Result read back |
|---|---|---|---|
| `setMaintainer(repo, W2)` | W1 (owner) | `0x2608461db82013b1e5f890e870edfb55f22d36cde79ae763e2ae83c02b5d96cf` | maintainer W2, `isRepoWriter(W2)` true, roleEpoch 1 → 2 |
| `pushCommit` v2 | W2 (maintainer) | `0x29274c8a629ed8da67b69f079fa8e42746590e7136f616c53450c52592634839` | commitCount 2, author W2 |
| `transferRepoOwnership(repo, W3)` | W1 | `0xbd497a0c9bb69cb8b50a74637bcced0c7189086f119450313d405c1f2b156d8a` | pendingOwner W3; owner still W1; W3 not yet a writer |
| `acceptRepoOwnership` by W2 | W2 | not sent | refused at gas estimation: `NotPendingRepoOwner(repo, W2)` |
| `acceptRepoOwnership(repo)` | W3 | `0x6fc9f754835cb2a038f0b69be6c7c37612da4172a6d3323d317c1b499267b300` | owner W3, pendingOwner 0, **maintainer cleared**, roleEpoch 3; W1 and W2 no longer writers |

## Failure case (on `archive/timm/efficientnet_b0.ra_in1k`)

A same-size (578 B) copy of `config.json` with `num_classes` changed to 9999 was pinned on Pinata
(`bafkreihwdb43l4h5uavs5dae3nnqke6vrggjorleqce46gfyyhytrkiazy`, copy in [`eval/bad-mirror-config.json`](eval/bad-mirror-config.json))
and listed as the first `https` source of `config.json`:
`https://gateway.pinata.cloud/ipfs/bafkreihwdb43l4h5uavs5dae3nnqke6vrggjorleqce46gfyyhytrkiazy` (serves CORS). Both
Filecoin copies are correct. `tessera pull timm/efficientnet_b0.ra_in1k` prints:

```text
  mirror gateway.pinata.cloud served a copy of config.json that doesn't match; used Filecoin provider calib.ezpdpz.net instead
done: 2 of 2 files match the registry record (21.4 MB, 21.4 MB downloaded in 18.0s)
```

On the website the browser tries Filecoin first, so a normal download succeeds without touching the bad mirror. The
red notice appears in the Files tab when the per-file source check is run on `config.json` (it fetches every source).

## Balances

| | Before | After |
|---|---|---|
| main, Sepolia ETH | 7.795306998 | 7.735306997 (0.06 sent to W1–W3; gas ≈ 6e-10 ETH at ~21 wei gas price) |
| W1 / W2 / W3, Sepolia ETH | 0 | 0.0199999999 / 0.0199999999 / 0.0199999998 |
| main, Calibration tFIL | 99.99964 | 99.99919 (≈ 0.00045 gas) |
| main, USDFC in wallet | 13.7557 | 12.2853 (1.47 deposited into Filecoin Pay) |
| main, Filecoin Pay account | (not read at start) | funds 1.0378 USDFC, of which 0.5616 locked; lockup rate ≈ 2.94e-6 USDFC/epoch |

Data uploaded to Filecoin: about 2.3 GB of pieces, 2 copies each. Downloads from Hugging Face: about 2.0 GB.

## Problems found

1. **`filecoin upload` refused any model with a file under 127 bytes** (`sentence_bert_config.json` is 53 B, and many
   repos ship a 42–48 B `tokenizer_config.json`). Fixed in modelhub-cli commit `221fef9`: such files are still checked
   against the manifest, then skipped with a warning and listed in `skippedTooSmall`; test added; docs updated; the full
   suite passes (823). Publishers still have to give those files another source (here: Pinata IPFS pins).
   A later `tessera publish` should do that automatically.
2. **Pinata wraps the upload in a directory when `pinataMetadata.name` contains `/`.** The returned CID was a
   `bafybei…` directory instead of the bundle's `bafkrei…` raw CID, so it did not match the CLI. Names without `/` fix
   it. The stray wrapper pin was removed. Worth noting in `pin` docs and in any publish helper.
3. **Filecoin Calibration provider 9 failed every primary commit for about 35 minutes** (opus-mt and the GGUF mirror
   failed twice each with "Commit failed", provider 2 succeeded). The CLI correctly refused to write a manifest with
   1 of 2 copies; a later rerun worked. The bridge reports only `"Commit failed"` and drops the SDK's `cause`, so the
   reason is not visible; it should pass `cause` through (a scratch copy of the bridge did that for diagnosis).
4. **Source order differs between CLI and web.** `tessera pull` tries `https` mirrors before Filecoin, the browser
   tries Filecoin first. So the bad mirror shows on every CLI pull, but on the site only after the per-file source check.
5. **Accepting ownership clears the maintainer** (role epoch bump). Sensible, but the UI should say so before a transfer.
6. **Benchmarks need an unrelated subject agent.** `submitBenchmark` writes ERC-8004 feedback about a
   `subjectAgentId` that must have a different owner; here the feedback lands on the archive publisher's agent
   (12939). The web app's reputation view exists at `#/m/<slug>/reputation` but no tab links to it.
7. **Upstream metadata quirks mirrored as-is**: opus-mt-ar-en's README has no `pipeline_tag` (only `tags: translation`),
   so the site may show no task; the Swedish LoRA's card says `language: is`.
8. A plain ETH transfer to a fresh address used 204,600 gas on Sepolia (later ownership calls used 35k–131k).
   Harmless at current prices, but unexpected.
9. Not done: datasets (step 6 of the plan; the manifest has no type field yet) and BitTorrent seeding (magnets have no
   peers; only Filecoin, HTTPS and IPFS copies serve files today).

## Files here

- `REPORT.md` (this file), `seed.json` (every repo: repoId, txs, versions, builds, all PieceCIDs, info hashes).
- `bundles/`: the exact bundle bytes on chain for each version (their raw CIDs are the manifest CIDs above).
- `eval/`: evaluation script, result and integrity files, and the wrong `config.json` used by the failure case.
- `agents/`: the two ERC-8004 registration files.
