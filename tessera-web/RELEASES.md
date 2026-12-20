# Tessera web releases

| Date | Commit | IPFS CID | Pinned on |
|---|---|---|---|
| 2026-12-20 | 717d38b | `bafybeichlvh2j5drmdwx6jcbwadh5pz2gkjxqt7l5zpjdfolsngmshrfwm` | Pinata (filters + testnet seed data) |
| 2026-12-20 | a63d892 | `bafybeidm22sfxfqmnp7ffvf4yq6fm7gvwwmhvjrlxijjvc5arohaltarye` | Pinata |

## Opening it

- **Subdomain gateway (recommended):** https://bafybeichlvh2j5drmdwx6jcbwadh5pz2gkjxqt7l5zpjdfolsngmshrfwm.ipfs.dweb.link/
- **IPFS Desktop / Brave:** `ipfs://bafybeichlvh2j5drmdwx6jcbwadh5pz2gkjxqt7l5zpjdfolsngmshrfwm`
- **Path gateways** like Filebase serve the page but add a Content-Security-Policy (`default-src 'self'`) that stops the browser from reaching the Sepolia RPC. Pages load, but registry data doesn't. Pinata's public gateway refuses to serve HTML.
- **Long term:** an ENS name with a contenthash, opened through eth.limo, or a Pinata dedicated gateway.
