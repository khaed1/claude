# Job 6.1 — repair round 4 (`1bf63b5`)

Commit `1bf63b588d883a14a4b1ca1bceada47b9910ff75`, tree `f18cdfc2c1963a8e68cc539d51619dc8a66cf0c1`, parent `041155b`; 104 files +19,154/−134. Fix branch `r4-fix` `1b4bd81` (R3-1 content overlap by distinct sha256+size, at least half the recused package bytes; R3-2 direct one-hop relations, union removed; R3-3 documented; R3-4 uniform `received` after restore), squashed.
Failing first: r6 suite 32/44 fail on f9760cf (12 are controls); 44/44 after; admission 562/562.
Release in `release/`: bundle and patch rebuild tree `f18cdfc` in a fresh clone; fsck clean; 0 trailers.
Strict check one run **2531/2531**; PostgreSQL 16.15 / 17.12 / 18.7 **362/362** each.
Final independent review: sent to IMD (Job 6.2 brief).
