# AppMonkey ledger — AegisVault marketing refresh, 2026-11-28

Session cap 120, stop at 100. **Used: 63.** Wasted: 4 (check_ads_now calls 2–5, sent in parallel before the first refusal was seen).
Raw results: `data/appmonkey/` (file column). Revenue and downloads are AppMonkey model estimates, shown low/mid/high per month, US App Store, as of 2026-11-28.

| # | tool | input | why | result (one line) | file |
|---|---|---|---|---|---|
| 1 | get_app | 417571834 | baseline figures for Private Photo Vault | rev 2.6M/6.4M/16M; dl 1.3M/3.2M/8.0M; IAP $6.99–39.99 | `appmonkey/get_app_417571834_private-photo-vault.json` |
| 2 | get_app | 510873505 | baseline figures for Keepsafe | rev 530K/1.3M/3.3M; dl 340K/840K/2.1M; IAP $4.99–35.99 (monthly $9.99, yearly $23.99) | `appmonkey/get_app_510873505_keepsafe.json` |
| 3 | get_app | 1186436980 | baseline figures for Privault | rev 16K/41K/100K; dl 18K/45K/110K; $3.49/mo, $24.99/yr, $45.99 lifetime, $2.99 remove ads | `appmonkey/get_app_1186436980_privault.json` |
| 4 | get_app | 1449239240 | baseline figures for SPV | rev 27K/67K/170K; dl 17K/44K/110K; IAP $4.99–39.99 | `appmonkey/get_app_1449239240_spv.json` |
| 5 | get_app | 1174964304 | baseline figures for Secret Photo Album SA | rev 27K/67K/170K; dl 13K/34K/84K; IAP $1.99–51.99 | `appmonkey/get_app_1174964304_secret-photo-album-sa.json` |
| 6 | get_app | 1195429570 | baseline figures for Safe Lock | rev 34K/85K/210K; dl 17K/42K/100K; IAP $4.99/19.99/29.99 (name returned in Korean storefront) | `appmonkey/get_app_1195429570_safe-lock.json` |
| 7 | get_app | 523488488 | baseline figures for Hide it Pro | rev 34K/84K/210K; dl 16K/41K/100K; Password Reset $4.99, Cloud $9.99 | `appmonkey/get_app_523488488_hide-it-pro.json` |
| 8 | get_app | 471303390 | baseline figures for KYMS | rev 11K/28K/69K; dl 5.5K/14K/34K; $4.99 premium, $4.99 remove ads | `appmonkey/get_app_471303390_kyms.json` |
| 9 | get_app | 6758529311 | baseline figures for Vaultaire | rev 960/2.4K/6K; dl 1.1K/2.7K/6.8K; $1.99/wk … $99.99 family lifetime | `appmonkey/get_app_6758529311_vaultaire.json` |
| 10 | get_app | 6759755376 | baseline figures for Obscura (1st) | not held yet; store_now 4.59★, 32 ratings, released 2026-03-08; figures pending | `appmonkey/get_app_6759755376_obscura_first.json` |
| 11 | get_app | 6759598232 | baseline figures for Inner Gallery (1st) | not held yet; store_now 4.75★, 8 ratings, released 2026-02-25; figures pending | `appmonkey/get_app_6759598232_inner-gallery_first.json` |
| 12 | get_app | 6748964835 | baseline figures for LocalOne Vault | paid $0.99, 2 ratings, Productivity; rev 0/0/0 | `appmonkey/get_app_6748964835_localone-vault.json` |
| 13 | revenue_trend | 417571834 (week) | momentum for PPV | flat at 6.4M since 2026-09-19; step from 4.4M mid-Sept (model step, same week as Keepsafe); 'gaining' +45% | `appmonkey/revenue_trend_417571834_private-photo-vault.json` |
| 14 | revenue_trend | 510873505 (week) | momentum for Keepsafe | flat at 1.3M since 2026-09-19; step from ~0.9M; 'gaining' +44% | `appmonkey/revenue_trend_510873505_keepsafe.json` |
| 15 | revenue_trend | 1186436980 (week) | momentum for Privault | 41K flat since Oct; 'declining' −40% from Aug peaks; low confidence | `appmonkey/revenue_trend_1186436980_privault.json` |
| 16 | revenue_trend | 1449239240 (week) | momentum for SPV | 100K→59K in Oct, back to 67K; 'declining' −33%; low confidence | `appmonkey/revenue_trend_1449239240_spv.json` |
| 17 | revenue_trend | 6758529311 (week) | momentum for Vaultaire | $230→$2.4K Sept→Nov; 'gaining' +944%; low confidence | `appmonkey/revenue_trend_6758529311_vaultaire.json` |
| 18 | find_competitors | 417571834, limit 25 | find vault apps we missed | matched on 'pic': 24 of 25 are photo editors; only Keepsafe relevant | `appmonkey/find_competitors_417571834_private-photo-vault.md` |
| 19 | find_competitors | 6758529311, limit 25 | find vault apps we missed | empty (keyword 'vaultaire' only) | `appmonkey/find_competitors_6758529311_vaultaire.json` |
| 20 | analyze_niche | ['photo vault'], limit 50 | market size | 121 apps, total mid $8.85M/mo, top $6.5M, median $220, saturation high, 43% stale | `appmonkey/analyze_niche_photo-vault.md` |
| 21 | analyze_niche | ['hide photos'], limit 25 | market size | 77 apps, total mid $619K/mo, top $160K, median $340, 51% stale | `appmonkey/analyze_niche_hide-photos.md` |
| 22 | analyze_niche | ['private photo vault'], limit 25 | market size | 42 apps, total mid $6.83M/mo, top $6.5M, median $92, 34% stale | `appmonkey/analyze_niche_private-photo-vault.md` |
| 23 | developer_apps | 510873505 | portfolio / cross-promo for Keepsafe | 1 app; Meta ads on file 0 | `appmonkey/developer_apps_keepsafe.json` |
| 24 | developer_apps | 417571834 | portfolio / cross-promo for Legendary Software Labs | 2 apps (PPV + SV PRO 10K/26K/65K); Meta 0 | `appmonkey/developer_apps_legendary-software-labs.json` |
| 25 | developer_apps | 1174964304 | portfolio / cross-promo for BP Mobile | 13 apps, 10.7M/27.4M/67.4M total; iScanner 22M mid; SA is 0.2%; Meta 0 | `appmonkey/developer_apps_bp-mobile.json` |
| 26 | developer_apps | 1449239240 | portfolio / cross-promo for Maple Labs | 31 apps, 210K/532K/1.3M; median 876 days since update; Meta 0 | `appmonkey/developer_apps_maple-labs.json` |
| 27 | developer_apps | 6758529311 | portfolio / cross-promo for Wraxle | 2 apps (Vaultaire + a quiz game); Meta 0 | `appmonkey/developer_apps_wraxle.json` |
| 28 | app_ads | 417571834 | Meta ads for PPV | no ads on file; AppMonkey has not checked this app | `appmonkey/ad_checks_meta.md` |
| 29 | app_ads | 510873505 | Meta ads for Keepsafe | no ads on file; AppMonkey has not checked this app | `appmonkey/ad_checks_meta.md` |
| 30 | app_ads | 1186436980 | Meta ads for Privault | no ads on file; AppMonkey has not checked this app | `appmonkey/ad_checks_meta.md` |
| 31 | app_ads | 1449239240 | Meta ads for SPV | no ads on file; AppMonkey has not checked this app | `appmonkey/ad_checks_meta.md` |
| 32 | app_ads | 1174964304 | Meta ads for SA | no ads on file; AppMonkey has not checked this app | `appmonkey/ad_checks_meta.md` |
| 33 | app_ads | 1195429570 | Meta ads for Safe Lock | no ads on file; AppMonkey has not checked this app | `appmonkey/ad_checks_meta.md` |
| 34 | app_ads | 523488488 | Meta ads for Hide it Pro | no ads on file; AppMonkey has not checked this app | `appmonkey/ad_checks_meta.md` |
| 35 | app_ads | 471303390 | Meta ads for KYMS | no ads on file; AppMonkey has not checked this app | `appmonkey/ad_checks_meta.md` |
| 36 | app_ads | 6758529311 | Meta ads for Vaultaire | no ads on file; AppMonkey has not checked this app | `appmonkey/ad_checks_meta.md` |
| 37 | check_ads_now | 510873505 | live Meta check (Keepsafe) | refused: shared monthly live-check allowance used up | `appmonkey/ad_checks_meta.md` |
| 38 | check_ads_now | 417571834 | live Meta check | refused: same allowance message (WASTED: sent in parallel with the first) | `appmonkey/ad_checks_meta.md` |
| 39 | check_ads_now | 1449239240 | live Meta check | refused: same allowance message (WASTED: sent in parallel with the first) | `appmonkey/ad_checks_meta.md` |
| 40 | check_ads_now | 1174964304 | live Meta check | refused: same allowance message (WASTED: sent in parallel with the first) | `appmonkey/ad_checks_meta.md` |
| 41 | check_ads_now | 6758529311 | live Meta check | refused: same allowance message (WASTED: sent in parallel with the first) | `appmonkey/ad_checks_meta.md` |
| 42 | ad_pressure | 510873505 | relative Meta ad index | no advertising on record (not in tracked cohort) | `appmonkey/ad_checks_meta.md` |
| 43 | ad_pressure | 417571834 | relative Meta ad index | no advertising on record (not in tracked cohort); other 7 skipped | `appmonkey/ad_checks_meta.md` |
| 44 | browse_ads | app_name='vault', sort running | vault ads across apps | no ads with a picture match | `appmonkey/browse_ads_app-name-vault_running.json` |
| 45 | browse_ads | category photo-video, sort running | category context | 14 ads; editors/AI; longest 143 days (SCRL); no vault app | `appmonkey/browse_ads_photo-video_running.json` |
| 46 | browse_ads | category utilities, sort running | category context | 14 ads; longest 222 days (ClapTrack); no vault app; Swipewipe (camera-roll cleaner) via web funnel | `appmonkey/browse_ads_utilities_running.json` |
| 47 | get_app | 6759755376 | Obscura full figures (2nd call) | rev 140/360/900; $6.99/mo, $29.99/yr, $39.99 lifetime | `appmonkey/get_app_6759755376_obscura.json` |
| 48 | get_app | 6759598232 | Inner Gallery full figures (2nd call) | rev 31/77/190; à-la-carte IAP incl. Panic PIN $9.99, Lifetime $99.99 | `appmonkey/get_app_6759598232_inner-gallery.json` |
| 49 | get_app_screenshots | 1174964304 (3) | store page for SA | Hide/100% SECURE; Cloud Backup (honeymoon couple); Custom Icon | `appmonkey/get_app_screenshots_first3.md` |
| 50 | get_app_screenshots | 6759755376 (3) | store page for Obscura | Encrypted. Secure. Yours / Open-source encryption / decoy 'under pressure' | `appmonkey/get_app_screenshots_first3.md` |
| 51 | get_app_screenshots | 6759598232 (3) | store page for Inner Gallery | Hide your private photos / No one else can open it / Spaces | `appmonkey/get_app_screenshots_first3.md` |
| 52 | get_app_screenshots | 6748964835 (3) | store page for LocalOne Vault | raw TestFlight screens; 'Export All Photos' visible | `appmonkey/get_app_screenshots_first3.md` |
| 53 | get_app_screenshots | 1335877157 (3) | store page for App Lock · Secret Photo Vault (new) | Hide photos+contacts / Cloud Backup with bikini imagery | `appmonkey/get_app_screenshots_first3.md` |
| 54 | analyze_keywords | (a) name + subtitle + keyword field | score current ASO | 21 unigrams at 4.76% each; 'photo vault' bigram absent (name yields 'photo file','file vault') | `appmonkey/analyze_keywords_a_name-subtitle-keywordfield.json` |
| 55 | analyze_keywords | (b) draft description | score draft description | top: photos/vault/videos 4.62%, private 3.85%, iphone 3.85%, export 3.08% | `appmonkey/analyze_keywords_b_draft-description.json` |
| 56 | analyze_keywords | (c) six subtitle candidates | compare subtitles | 'photo vault' 3×, 'private photo vault' 1×; 'encrypted' 2× | `appmonkey/analyze_keywords_c_alt-subtitles.json` |
| 57 | exploding_categories | revenue, 30 days, limit 30 | context | Photo & Video $667M tracked, −0.2%; Utilities $205M, −1.35% | `appmonkey/exploding_categories_revenue_30d.json` |
| 58 | revenue_movers | gainers, 30 days, limit 50 | context | no vault app in top 50; AI video, cleaners, VPN growing | `appmonkey/revenue_movers_gainers_30d.md` |
| 59 | early_bird | category Photo & Video, limit 8 | optional context | 1 card (DanceHit AI dance); nothing privacy-related | `appmonkey/early_bird_photo-video.json` |
| 60 | get_app | 1335877157 | check new competitor App Lock · Secret Photo Vault found by analyze_niche | rev 61K/150K/380K; $4.99/wk, $24.99/yr; 719 ratings, 4.12★ | `appmonkey/get_app_1335877157_app-lock-secret-photo-vault.json` |
| 61 | get_app | 6446200267 | check new competitor Calculator Lock (ZipoApps) found by analyze_niche | rev 37K/92K/230K; no IAP listed; 23,413 ratings | `appmonkey/get_app_6446200267_calculator-lock-zipoapps.json` |
| 62 | get_app | 1254051789 | check new competitor Unlock (Relentless) found by analyze_niche | rev 1.6K/3.9K/9.8K (niche view said 37K); $0.99–19.99 | `appmonkey/get_app_1254051789_unlock-app-photo-locker.json` |
| 63 | get_app | 1165276801 | check new competitor Calculator# (NewSoftwares) found by analyze_niche | rev 3.4K/8.5K/21K (niche view said 54K); $4.99 | `appmonkey/get_app_1165276801_calculator-hide-photos.json` |

## Not done and why
- ad_pressure for 7 competitors: skipped, see `ad_checks_meta.md`.
- check_ads_now: shared monthly live-check allowance exhausted. Re-run next month for Keepsafe and PPV (2 calls), then app_ads for both (2 calls).
- analyze_niche pages beyond the first (offset 50 for 'photo vault'): summary already covers all 121 apps; not needed.
- get_app for SV PRO, PV (867586326), Vault NQ (513852898), Secret Safe Lock Vault Manager (936358951): niche figures used instead (4 calls saved).

## Reuse rules for the next session
- Do not repeat any call above; read the file.
- Figures differ between get_app and analyze_niche for the same app on the same day (see notes in the niche files). Use get_app per app; use analyze_niche only for totals.
