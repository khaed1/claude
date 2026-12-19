# Goal 3 change: UI fixes + build defaults

Paste the block below into the "Change" form on the Goal 3 page (489c3d9c).

```
Fix three UI bugs seen on live Sepolia at 443cab6 (e.g. #/model/0x60b4db8204edba600219df0d07243a9edca6b897717d8c58a498263a15c878ee):

1. Model card header: the slug, the owner address and the "slugs are first-come and prove nothing" line render squashed and overlapping, so they can't be read. Make them readable at 1280px and 390px: the slug wraps, the address is monospace with normal letter spacing, and the warning sits on its own line.

2. Tabs on the model route (Model card / Files / Reputation) render as unstyled run-together text ("Model cardFilesReputation"). Style them like the ui-tabs component, with the active tab marked and keyboard focus visible.

3. README: YAML front matter (the --- ... --- block at the top) is shown as text and a bullet list. Strip it before rendering, but keep the SHA-256 check on the original bytes.

Minor:
- The Sepolia chain badge is clipped at 390px wide.
- The JS bundle is over 500 kB; lazy-load the markdown and verification code.

Build defaults (both tested on live Sepolia: the site reads the registry and shows "Manifest verified" with them):
- Default VITE_RPC_URL to https://ethereum-sepolia-rpc.publicnode.com (the current default gets rate-limited).
- Default VITE_IPFS_GATEWAY_URL to https://gateway.pinata.cloud/ipfs/ (ipfs.io returned 429; the gateway must serve CAR responses for manifest verification).
- Keep both overridable via env, and document them in the README and .env.example.
Publish: after the fixes are merged, publish the site to IPFS. Build with these values, run release/verify.mjs before pinning, pin dist/ as CIDv1, and report the CID and a gateway link.

Tests:
- a render test for each fix;
- a test that the build uses the new defaults when the env vars are unset;
- Playwright screenshots at 1280px and 390px of the explorer, model card and files views, using fixtures, so the layout can be checked.
```
