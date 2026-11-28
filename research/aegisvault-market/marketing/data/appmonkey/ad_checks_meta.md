# Meta ad lookups — 2026-11-28

## app_ads (9 calls, images=2 or 3)
Every one of the 9 competitors returned the same status:
"No ads are on file for this app, which does not mean it does not advertise: AppMonkey has not looked, or none of the ads it has seen link to this app. check_ads_now will look."
Apps: 417571834 PPV · 510873505 Keepsafe · 1186436980 Privault · 1449239240 SPV · 1174964304 SA · 1195429570 Safe Lock · 523488488 Hide it Pro · 471303390 KYMS · 6758529311 Vaultaire.

## check_ads_now (5 calls)
510873505, 417571834, 1449239240, 1174964304, 6758529311 all returned:
{"started":false,"state":"none","checks_left_today":10,"message":"The shared monthly allowance for live ad checks is used up, so no new check can start. Call app_ads to read what is on file."}
The first refusal should have stopped the batch; calls 2–5 were wasted (sent in parallel).

## ad_pressure (2 calls; remaining 7 skipped)
510873505 and 417571834: "has no advertising on record. That means AppMonkey is not collecting ads for it, or none of its ads could be tied to it — not that it is advertising nothing. Ads are collected for a cohort of momentum apps..."
Skipped the other 7: if the two largest apps are outside the tracking cohort, the smaller ones are very unlikely to be in it.

## developer_apps field "apps_advertising_on_meta_now"
0 for Keepsafe, Legendary (PPV), BP Mobile (13 apps), Maple Labs (31 apps), Wraxle (Vaultaire). Same caveat: 0 means none on file in AppMonkey, not "no ads".

## Conclusion
Meta ad data for vault competitors is UNKNOWN, not "none". Re-check next month after the shared live-check allowance resets (check_ads_now first on Keepsafe, then PPV).
