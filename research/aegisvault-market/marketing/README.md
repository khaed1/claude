# AegisVault — competitor marketing research and marketing plan

- `MARKETING_PLAN.md`: full research and plan (Arabic, with English terms). Every competitor claim is tagged observed / estimated / unknown, with a source URL.
- `marketing-plan.html`: the visual report. Published at https://claude.ai/artifact/9cwn7YTPkafV2NEZEmkfAQ
- `data/appstore_snapshot_2026-11-28.json`: fields extracted from the public US App Store pages of the 9 competitors (plus Calculator₊), fetched 2026-11-28.
- `scripts/`: the extraction scripts (`ex.py` for App Store page fields, `shots.py` for screenshot contact sheets, `gat2.js`/`gat3.js` for Google Ads Transparency Center lookups by advertiser name).

- `data/appmonkey_ledger.md`: one row per AppMonkey lookup (63 used on 2026-11-28, cap 120), with the result and the raw file.
- `data/appmonkey/`: raw AppMonkey results (revenue/download estimates, niches, ads checks, keyword scores, screenshot notes). Reuse these before spending new lookups.

Sources were public pages only, with robots.txt respected. Meta Ad Library (blocked by facebook.com robots.txt), TikTok Creative Center, Apple Search Ads, and the paid estimate tools were not accessed. They are marked unknown, and manual-check links are provided. Revenue, downloads, niche size and Meta ad lookups were added on 2026-11-28 through the AppMonkey plugin only, tagged "estimated (AppMonkey model)" with low/mid/high ranges. Meta ads are still unknown (not yet checked by AppMonkey; live-check allowance exhausted).
