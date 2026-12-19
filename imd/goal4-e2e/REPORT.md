# Goal 4 archiver: live testnet e2e (2026-12-19)

Archiver: `identity-md-launches/goal-3813-build-modelhub-archiver-python-3-11` @ `06918c0`, with modelhub-cli @ `52fa714`.
Ran `scripts/e2e_testnet.py --send` against Filecoin Calibration and Sepolia, with the testnet wallet
`0x4b91078b2374c956A65F7Af0999CaE0a935E6821` behind a local signing RPC. Pin provider: Pinata.

## Result: both models archived and registered

| Model (HF commit) | Torrent infoHash | Bundle CID | Sepolia repoId | Head commit |
|---|---|---|---|---|
| timm/mobilenetv3_small_100.lamb_in1k (`76b303e`) | `d199c110…2c65` | `bafkreiec2f4526t37bmgneatpcwojpoazqqxiqpsyh7mbkkes57vbzf5ge` | `0x58e62758…8c28` | `0xb8c51d8a…7fe0` |
| timm/resnet18.a1_in1k (`491b427`) | `5ebc7c60…f67f` | `bafkreiermswmateyy2edrsonb2je6hhwacadkq47nezfurux2xmgupntqi` | `0x5c2c3470…ee16` | `0x8221d2ba…0223` |

Transactions:
- mobilenet: Calibration funding `0xdbc3c0e9…40dc`, `0xd0be2912…d4b2`; Sepolia repo create `0x95ea74de…f01c`, commit push `0x832a6d4d…50ed`.
- resnet18: Calibration funding `0x48c11a14…6c93`; Sepolia repo create `0x8ddb83a0…9ff7`, commit push `0xa910d29d…cbf4`.

Independent checks:
- Registry `repoCount` is 5. For both slugs, `getCommit(headOf(repoIdOf(slug)))` holds the bundle CID above.
- The resnet18 bundle fetched from IPFS is `modelhub.manifest/1`, licence apache-2.0. Each shard has bittorrent-v1, filecoin and 2 https mirror sources.
- `model.safetensors` (46,807,446 bytes) re-downloaded from both Calibration providers: SHA-256 matches the manifest and the Hugging Face LFS sha256.

Cost: 0.00195 USDFC, about 0.000000087 Sepolia ETH in gas, 57.1 MB uploaded. Filecoin upload took 147–210 s per model.
Wall time: 16:14–16:34 UTC across 5 passes.

## What happened along the way

1. **USDFC budget stop (by design).** The archiver counts the whole payer wallet (≈13.76 USDFC) as exposure and
   refused with "payer exposure exceeds remaining USDFC budget; use a dedicated payer". The upload itself needed
   ≈0.0017 USDFC. Raised `usdfc_per_month` to 20 USDFC for this test.
2. **Incomplete Filecoin copy.** mobilenet's `config.json` (586 B) got 1 of 2 copies (the secondary provider failed).
   The archiver marked the revision failed and did not publish. `modelhub-archiver retry` re-armed it; the next pass succeeded.
3. **ETH gas budget stop (report limit 3, confirmed).** Each Sepolia write reserves the sender's whole balance
   (≈7.8 ETH), so a 0.01 ETH/day cap blocks any over-funded sender. Raised `eth_gas_per_day` to 10 ETH for this test.
4. **One write at a time.** Because a write holds the whole balance until its receipt settles, the second model waits
   for the first model's receipts. Two extra passes were needed (the script's own resume look-ups count here).

## Notes for a production run

- Use a dedicated payer and sender with balances below the monthly USDFC and daily gas caps. Otherwise the caps block every run.
- Expect occasional incomplete Filecoin copies on Calibration; schedule `retry` or watch the JSON report (report limit 2).
- With one write at a time, N new models need about N rounds of receipt waits on Sepolia.
