# Tessera web releases

| Date | Commit | IPFS CID | Pinned on |
|---|---|---|---|
| 2026-12-20 | a63d892 | `bafybeidm22sfxfqmnp7ffvf4yq6fm7gvwwmhvjrlxijjvc5arohaltarye` | Pinata |

## Opening it

- **Subdomain gateway (recommended):** https://bafybeidm22sfxfqmnp7ffvf4yq6fm7gvwwmhvjrlxijjvc5arohaltarye.ipfs.dweb.link/
- **IPFS Desktop / Brave:** `ipfs://bafybeidm22sfxfqmnp7ffvf4yq6fm7gvwwmhvjrlxijjvc5arohaltarye`
- **Path gateways** like Filebase serve the page but add a Content-Security-Policy (`default-src 'self'`) that stops the browser from reaching the Sepolia RPC. Pages load, but registry data doesn't. Pinata's public gateway refuses to serve HTML.
- **Long term:** an ENS name with a contenthash, opened through eth.limo, or a Pinata dedicated gateway.
