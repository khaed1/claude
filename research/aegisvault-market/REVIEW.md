# AegisVault — Market Pain Research and Architecture Review

Plain-text summary of the work done so far. The full visual reports are in `reports/`:

- `reports/vault-pains.html`: market complaint map. Published at https://claude.ai/artifact/CpauF3QxsDZsKAXxPf7DkQ
- `reports/aegis-review.html`: AegisVault architecture review, updated for commit `df2d80e`. Published at https://claude.ai/artifact/FNnkd7dH1ke67w9BcDZF2K

The product repo is `khaed1/aegisvault`, private. It contains documentation only; no application code exists yet. Phase 1 is a focused iOS **Library** product: encrypted photos, videos, files, and audio, held locally.

## 1. Market pain research (App Store reviews)

**Sample:** 1,429 written reviews of 18 local photo-vault apps. Cloud services (Google Photos, Dropbox, and similar) were excluded. Reviews come from 10 English-speaking storefronts. 513 reviews are negative (1–3★), including 300 one-star reviews.

**Limits of the data:** Apple's public review RSS now returns one page of 50 reviews and throttles quickly. Most of the sample is the "most helpful" reviews embedded in public App Store pages, which skew long and negative. Themes were tagged with keyword regexes and checked by manually reading samples. Treat percentages as a ranking, not a precise measurement.

**Competitors:** App IDs, names, US rating, and rating count are in `data/competitors_all.json`. The 18 analysed:

Private Photo Vault (417571834), Keepsafe (510873505), Privault (1186436980), SPV Secret Photo Vault (1449239240), Secret Photo Album SA (1174964304), PV Secret Photo Album (867586326), Calculator# Hide Photos (1165276801), Secret Photo Vault Lock Photos (448033053), SV Private Photo Vault PRO (427701370), Safe Lock (1195429570), Hide it Pro (523488488), KYMS (471303390), Secret Photo Album ++ (1459036428), 1Locker (1462756877), Best Secret Folder (488030828), InCalc (1136259225), Darkbox (1259156494), Calculator Lock by Zipo (6446200267).

Also looked at: Photo Vault - Vaultaire (6758529311, Wraxle LLC), a newer direct competitor with 72 ratings averaging 4.67.

**Complaint themes (share of negative reviews mentioning each; apps affected out of 18):**

| Theme | % of negative | Apps |
|---|---|---|
| Price / subscription / paywall | 28.7% | 18 |
| Crashes / bugs | 20.7% | 16 |
| Import slow or files lost / quality | 18.1% | 17 |
| Support unresponsive | 17.7% | 18 |
| Organization (folders, move, bulk select) | 16.6% | 17 |
| Permanent data loss | 12.5% | 15 |
| Cannot export / back up | 11.5% | 15 |
| Locked out / forgot password | 10.1% | 16 |
| Ads | 8.0% | 14 |
| Update broke the app | 7.2% | 16 |
| Lost everything when changing phone | 3.9% | 12 |

**Key insights:**

1. **Hostage paywalls** drive the angriest reviews. At least 12 apps demand payment to view, export, recover deleted items, or reset a password after a trial. There are 23 complaints about trials that were not disclosed.
2. **Star averages hide the pain.** Store ratings range from 4.39 to 4.85, yet 15–62% of written reviews are negative; Keepsafe is the worst at 62%.
3. **Users fear losing their photos more than being snooped on.** Encryption is praised in only 9 of 916 positive reviews. The most praised features are video support (113), ease of use (111), folders and albums (103), and disguise/calculator mode (69).
4. **The market gap:** every competitor sells "safe from prying eyes". Nobody sells "your photos are always yours, never lost, never held hostage".

## 2. AegisVault architecture review

**Strengths:** byte-for-byte integrity from import through export (PD-03); export as a right; full rollback of interrupted imports; honest security claims (P-PR-07, P-020, P-021); no telemetry or ads (PD-16); Trash and folders from day one (PD-01, PD-11); versioned storage with migrations.

**Adopted after the review (commit `df2d80e`, 2026-11-27):**

- **PD-18:** no paywall on viewing, export, Trash restore, recovery, or transfer to a new device.
- **P-018 amended:** backup, restore, and moving to a new device are now required in Phase 1.
- **P-022:** prefer validating Apple's iPhone backup and Quick Start for that.
- **PD-21:** performance budgets, tested against 10,000 items and 4 GB videos.
- **PD-22:** basic video playback.
- **PD-23:** encrypted thumbnail cache.
- **PD-24:** update and migration safety.
- **PD-25:** in-app Help and Support, plus a future AI support assistant on the website.
- **PD-26:** coercion resistance as a long-term objective, with no Phase 1 claim.
- **PD-27:** basic audio recording.
- **Scope:** Credentials and AutoFill moved to Phase 2; security research is time-boxed.

**Still open / risks:**

1. **P-022 is unvalidated** and is not in the vertical slice. Spike it early on real devices.
2. **iCloud quota:** the free tier is 5 GB, and the app cannot verify that an OS backup succeeded. It needs an honest continuity-status screen and a non-iCloud fallback.
3. **Stale docs:** README.md and PRODUCT_VISION §6–7 still list Credentials and AutoFill in Phase 1. PD-19 and PD-20 have no records.
4. **Audio recording (PD-27)** is in the first slice while video is not.
5. **Recovery UX:** a 33-word SLIP-39 phrase per vault is heavy for non-technical users.

## 3. Marketing-relevant constraints from the AegisVault docs

These constraints apply to any marketing plan:

- **No telemetry or undisclosed analytics (PD-16).** Attribution must rely on privacy-preserving sources such as App Store Connect analytics, Apple Search Ads, and SKAdNetwork/AdAttributionKit. No third-party ad SDKs.
- **Honest claims (P-PR-07).** Never claim invisibility, being unhackable, or protection against a compromised unlocked OS.
- **Coercion protection (PD-26)** must not be marketed until independently validated.
- **PD-18** (never holding data hostage) is a ready-made differentiator.
- Phase 1 runs on **iOS only**.
