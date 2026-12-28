# F9 — cost of full-ledger rescans on real PostgreSQL 17 (measurement only, no optimisation)

Script: `measure.mjs` (this directory), run against worktree `r2-holdpriv` (the F6/F10 fix applied, so
`submit` by a non-curator is held and `publishHeld` is the curator's publish path). Raw rows: `results.jsonl`.

Setup: PostgreSQL 17 from `pgrun.sh 17` on 127.0.0.1, one fresh schema, the delivered `pg` driver, one process,
no other load (load average < 2). The ledger is grown with real verified intakes (`publishIntake`, ~6 revisions
each); every other intake holds a seal, so roughly half the intakes keep one sealed Finding that the sealed-text
check must read. At each size, each operation is timed 3 times (median shown; the first publish and decide of
each size are instead timed as the writer-lock wait of a concurrent empty writer transaction).

| ledger revisions | intakes (held seals) | submit, held (ms) | publishHeld (ms) | decide (ms) | getArchiveRecord (ms) | search (ms) | search by type (ms) | writer lock held by decide (ms) | by publish (ms) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 106 | 16 (8) | 2.4 | 20 | 23 | 15 | 14 | 16 | 36 | 23 |
| 1,006 | 165 (83) | 2.3 | 101 | 102 | 76 | 79 | 94 | 102 | 96 |
| 5,008 | 831 (416) | 2.5 | 427 | 419 | 360 | 355 | 437 | 423 | 413 |
| 20,008 | 3,330 (1,665) | 2.8 | 1,993 | 1,903 | 1,537 | 1,543 | 1,870 | 1,927 | 1,749 |

Building the 20,008-revision ledger took 253 s (intake publication also grows with the ledger).

## Reading

- Every curator write (decide, publishHeld, and by the same code path assess/review/determine/policy) and every
  public view (getArchiveRecord, search) is linear in ledger size: about **0.08–0.1 ms per revision**, so ~1 s
  per 10,000 revisions. There is no plateau: 4x revisions gives ~4.3–4.7x time from 5k to 20k.
- A write holds the store-wide writer lock (`LOCK TABLE tessera_lock IN EXCLUSIVE MODE`) for its whole
  transaction, so the lock is held for the full rescan: ~0.4 s at 5k revisions, ~1.9 s at 20k. Every other
  writer (intake publication, release, other admissions) queues behind it; writes are serialised, so write
  throughput is bounded by ~1/(rescan time): ~2.4 writes/s at 5k, ~0.5 writes/s at 20k.
- Public reads do not take the writer lock but cost the same linear rescan per call (1.5 s at 20k), so read
  capacity per core falls the same way.
- The held submitter path (F6) is constant (~2.5 ms): it reads no ledger and no seals.
- The test harness's PostgreSQL `statement_timeout` is 10 s; at this slope a single decide would approach it near
  ~100,000 revisions, and the 8 s `lock_timeout` of queued writers would trip earlier under concurrent writes.

## Verdict

Not a correctness problem and not limiting at today's sizes: below ~1,000 revisions every operation is ≈0.1 s.
It is a real, measured scaling risk rather than a hypothetical one: the cost is strictly linear, the writer lock
is held for the full rescan, and at 5,000 revisions (≈800 intakes) writes already serialise at ~0.4 s each and
public views cost ~0.35–0.45 s; at 20,000 revisions (≈3,300 intakes) ~2 s writes and ~1.5–1.9 s reads. For an
archive expecting thousands of intakes this becomes user-visible and throughput-limiting before ~5,000–10,000
revisions. Recommended (not done, per instruction): schedule incremental/indexed state (current heads per
collection, seal text index) before the ledger reaches a few thousand revisions; re-measure with this script.
