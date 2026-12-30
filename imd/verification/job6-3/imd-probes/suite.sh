set -eu
cd "$1"
node --test --test-concurrency=1 \
  test/admission-r7-curation.test.mjs test/admission-r7-held.test.mjs \
  test/admission-r7-recusal.test.mjs test/admission-r7-time.test.mjs \
  test/admission-history.test.mjs test/admission-outcomes.test.mjs \
  test/admission-authz.test.mjs
