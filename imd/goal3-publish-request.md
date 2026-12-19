# Goal 3: publish request (build-website)

Send this as a **website** job on imd (build / update a website), not the "Change" button on the Goal 3 page,
which routes to the contracts skill. Paste the block below.

```
Publish an existing static site. Website only: do not change the app's code, design or behaviour.

Source: https://github.com/identity-md-launches/goal-3809-build-modelhub-web-static-ipfs-deployabl at commit 4056e5b3723b90ff039aa8acbc111d35b8505c88 (main). It is modelhub-web: Vite + React, hash routing, relative paths, no backend, read-only on Ethereum Sepolia. It is already tested and verified at this commit.

Build exactly like this, with Node 22:
  node scripts/restore.mjs
  npm run build
  node release/verify.mjs
Leave all VITE_ variables unset: the defaults in src/settings.ts are the tested ones (RPC https://ethereum-sepolia-rpc.publicnode.com, IPFS gateway https://gateway.pinata.cloud/ipfs/). verify.mjs must print "OK: dist/ matches release/manifest.json". Stop and report if it does not.

Publish the dist/ directory unchanged (index.html + assets/, no rebuild, no minify, no injected scripts or analytics):
1. Pin dist/ to IPFS as a UNIXFS directory, CIDv1. Expected CID (from release/manifest.json): bafybeih2up7nbko4fpad6ffaixzua76mvivjk34fjskaa5blwgcoxcfckq. Report the CID you get; if it differs, say why.
2. Host it on an imd.site subdomain, e.g. modelhub.imd.site.

Check after publishing, and report what you saw:
- the site opens through the imd.site URL and through an IPFS gateway URL with the CID (under a subpath);
- #/ lists models from Sepolia;
- #/model/0x60b4db8204edba600219df0d07243a9edca6b897717d8c58a498263a15c878ee shows the model card, and its Files tab shows "Manifest verified";
- no errors in the browser console.

Deliver: the imd.site URL, the CID, a gateway link, and screenshots of those pages at 1280px and 390px.
```
