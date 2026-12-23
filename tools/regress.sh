#!/bin/zsh
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP="${APPDIR:-$ROOT/app}"
CHECKS="$ROOT/tools/checks"
JOBS="${OB_REGRESS_JOBS:-12}"
TMP="$(mktemp -d -t obregress)"
trap 'rm -rf "$TMP"' EXIT
failed=0
SECONDS=0

first() { printf '%s\n' "$1" | grep -E -m1 -- "$2"; }
num()   { printf '%s\n' "$1" | sed -nE "s/.*$2.*/\1/p"; } # the number that $2 captures in $1
report() {
  if [[ $2 -eq 0 && -n $3 && $4 == 0 ]]; then
    printf '%-14s ok    %s\n' "$1" "$3"
  else
    printf '%-14s FAIL  %s\n' "$1" "${3:-no summary line (exit $2)}"
    printf '%s\n' "$5" | sed 's/^/    /'
    failed=1
  fi
}
step() {
  local name=$1; shift
  "$@" > "$TMP/$name.out" 2>&1; echo $? > "$TMP/$name.st"
}

if [[ -n $OB_REGRESS_SERIAL ]]; then
  mode="serial"
  step lint    node "$APP/lint-templates.js"
  step harness node "$APP/harness-node.js" 40 12
  step cal4    node "$CHECKS/cal4.js"
  step steps   node "$CHECKS/stepamounts.js"
  step titles  node "$CHECKS/titlecheck.js"
else
  mode="$JOBS processes"
  mkdir "$TMP/days"
  pids=()
  for (( k = 0; k < JOBS; k++ )); do
    node "$CHECKS/prebuild_days.js" 12 $k $JOBS "$TMP/days/days-$k.json" > "$TMP/days/log-$k" 2>&1 &
    pids+=($!)
  done
  for (( k = 0; k < JOBS; k++ )); do
    wait ${pids[k+1]} || { echo "day cache: share $k failed, the checks build its days themselves"; sed 's/^/    /' "$TMP/days/log-$k" | head -8; }
  done
  export OB_DAYCACHE="$TMP/days" OB_DAYCACHE_JS="$CHECKS/daycache.js"
  step lint    node "$APP/lint-templates.js" &
  step harness node "$APP/harness-node.js" 40 12 &
  step cal4    node "$CHECKS/cal4.js" &
  step steps   node "$CHECKS/stepamounts.js" &
  step titles  node "$CHECKS/titlecheck.js" &
  wait
fi
[[ -n $OB_REGRESS_KEEP ]] && mkdir -p "$OB_REGRESS_KEEP" && cp "$TMP"/*.out "$OB_REGRESS_KEEP"/
res() { out=$(<"$TMP/$1.out"); st=$(<"$TMP/$1.st"); }

res lint
line=$(first "$out" '^TEMPLATE LINT:')
report "template lint" $st "$line" "$(num "$line" ' ([0-9]+) errors')" "$out"

res harness
line=$(printf '%s\n' "$out" | node -e 'const s=require("fs").readFileSync(0,"utf8"), j=JSON.parse(s.slice(s.indexOf("\n{")+1));
  console.log(`ran ${j.ran} | dayFails ${j.dayFails} | totalFailures ${j.totalFailures}`)' 2>/dev/null)
report "harness" $st "$line" "$(num "$line" 'totalFailures ([0-9]+)')" "$out"

res cal4
line=$(first "$out" '^days [0-9]+ [|]')
days=$(num "$line" 'days ([0-9]+) [|]'); outside=$(num "$line" 'calories: ([0-9]+)')
report "cal4" $st "$line" "$(( ${outside:-1} + 400 - ${days:-0} ))" "$out"

res steps
line=$(first "$out" 'amount disagrees with the list:')
report "step amounts" $st "$line" "$(num "$line" 'disagrees with the list: ([0-9]+)')" "$out"

res titles
line=$(first "$out" 'title names a food the list does not have:')
report "titles" $st "$line" "$(num "$line" 'does not have: ([0-9]+)')" "$out"

printf 'regress: %ss (%s)\n' $SECONDS "$mode"
exit $failed
