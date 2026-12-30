set -eu
b=041155b02966ef9fd45548c729a893211d680340
git clone --no-checkout https://github.com/khaed1/Tessera.git base
git -C base cat-file -e "$b^{commit}"
u=https://raw.githubusercontent.com/khaed1/claude/c1a36b932a7c7806fcf0028701bfb1ebc32aaafb/imd/verification/job6-1
for n in 5 4; do
 mkdir r$n
 f=tessera-job-6.1-r$n
 (cd r$n
 for a in SHA256SUMS $f.bundle $f.patch; do curl -fLsS -A 'Mozilla/5.0' --retry 2 -O "$u/round$n/release/$a"; done
 cat SHA256SUMS
 sha256sum -c SHA256SUMS
 if [ "$n" = 5 ]; then echo "9d6d2d8b34746cdf7dca69639aa66518f9dc93d3dffc9e684b5ac6a9d51b5f75  $f.bundle" | sha256sum -c -; fi)
 (cd base
 git checkout -q --detach "$b"
 git bundle verify ../r$n/$f.bundle
 ref=refs/heads/job61-r4; if [ "$n" = 5 ]; then ref=refs/heads/job61-r5-release; fi
 git fetch ../r$n/$f.bundle "$ref"
 git show -s --format='%H %P %T' FETCH_HEAD
 if [ "$n" = 5 ]; then
 test "$(git show -s --format='%H %P %T' FETCH_HEAD)" = "1ab6b934103afcc72d7fd3659e297084303b39df $b fe8ecf46fa41e948857c000b0c329bb316d879ca"
 else test "$(git rev-parse FETCH_HEAD)" = 1bf63b588d883a14a4b1ca1bceada47b9910ff75; fi
 GIT_INDEX_FILE="$PWD/../idx$n"; export GIT_INDEX_FILE
 git read-tree "$b"
 git apply --cached ../r$n/$f.patch
 test "$(git write-tree)" = "$(git rev-parse FETCH_HEAD^{tree})"
 unset GIT_INDEX_FILE
 git worktree add -q --detach ../v$n FETCH_HEAD)
done
set -eu
export npm_config_cache="$PWD/cache"
for d in v4 v5; do
 (cd "$d"; npm ci --offline --ignore-scripts --no-audit --no-fund; node node_modules/typescript/bin/tsc -p tsconfig.json)
done
