# Tessera web releases

| Date | Commit | IPFS CID | Pinned on |
|---|---|---|---|
| 2026-12-20 | b45197d | `bafybeifxzn7ww2el5rpipm4fmjoxl333uanyu3d7uyuirzhpoq7e2hnz5e` | Pinata (faster list, Evaluations tab) |
| 2026-12-20 | 717d38b | `bafybeichlvh2j5drmdwx6jcbwadh5pz2gkjxqt7l5zpjdfolsngmshrfwm` | Pinata (filters + testnet seed data) |
| 2026-12-20 | a63d892 | `bafybeidm22sfxfqmnp7ffvf4yq6fm7gvwwmhvjrlxijjvc5arohaltarye` | Pinata |

## Opening it

- **Subdomain gateway (recommended):** https://bafybeifxzn7ww2el5rpipm4fmjoxl333uanyu3d7uyuirzhpoq7e2hnz5e.ipfs.dweb.link/
- **IPFS Desktop / Brave:** `ipfs://bafybeifxzn7ww2el5rpipm4fmjoxl333uanyu3d7uyuirzhpoq7e2hnz5e`
- **Path gateways** like Filebase serve the page but add a Content-Security-Policy (`default-src 'self'`) that stops the browser from reaching the Sepolia RPC. Pages load, but registry data doesn't. Pinata's public gateway refuses to serve HTML.
- **Long term:** an ENS name with a contenthash, opened through eth.limo, or a Pinata dedicated gateway.
