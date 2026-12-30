set -eu
for k in clean leap space hour compact; do
 node legacy.mjs "$k" "db-$k" linked
 echo "exit $?"
done
node legacy.mjs leap db-independent independent
echo "exit $?"
set -eu
for k in clean space compact; do
 node legacy.mjs "$k" "used-$k" used
 echo "exit $?"
done
