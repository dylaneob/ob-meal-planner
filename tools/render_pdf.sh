#!/bin/zsh
set -e
DIR="${0:A:h}"
python3 "$DIR/mkrender.py" "$1" "$2" "$3"
rm -f "$4"
PROFILE="$(mktemp -d -t obrender)"; trap 'rm -rf "$PROFILE"' EXIT
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --user-data-dir="$PROFILE" --no-first-run --disable-gpu --no-pdf-header-footer \
  --run-all-compositor-stages-before-draw --virtual-time-budget=15000 --print-to-pdf="$4" "http://localhost:${OB_PORT:-8765}/_render-$3.html" 2>/dev/null \
  || [ -s "$4" ]
pdfinfo "$4" | grep Pages
T="$(mktemp -t obcopy).txt"; pdftotext -layout "$4" "$T" 2>/dev/null || true
HITS=$(python3 - "$T" <<'PY'
import re, sys
t = re.sub(r"\s+", " ", open(sys.argv[1]).read())
bad = [("em/en dash", r"[—–]"), ("template hedge", r"whichever your plan lists"), ("planner jargon", r"\bslots?\b|if (that|this) is your (carb|protein|pick|fat)"),
       ("'not X, it is Y'", r"\b(is not|isn't|are not|aren't) [^.,;]{1,40}[,;] (it|that|this)('s| is)\b"), ("filler", r"\bwhole game\b|\bon purpose\b|\bthe single biggest\b")]
out = []
for name, rx in bad:
    for m in re.finditer(rx, t, re.I):
        out.append("%s: ...%s..." % (name, t[max(0, m.start()-40):m.end()+40]))
print("\n".join(out[:12]))
PY
)
if [ -n "$HITS" ]; then echo "COPY CHECK: phrases to fix"; echo "$HITS"; else echo "copy check: clean"; fi
rm -f "$T"
python3 "$DIR/verify_pdf.py" "$4" || { echo "PDF CHECK FAILED: do not send this PDF"; exit 1; }
STEP_OUT=$(node "$DIR/checks/step_diff.js" "$2" 2>&1) && STEP_OK=1 || STEP_OK=0
echo "step check: $(echo "$STEP_OUT" | tail -1)"
[ "$STEP_OK" = 1 ] || { echo "$STEP_OUT" | head -40; echo "STEP CHECK FAILED: a hand-written recipe changed or a step reads broken; do not send this PDF"; exit 1; }
ANS="$DIR/../client-files/$3.answers.md"
[ -f "$ANS" ] || ANS="$DIR/../client-files/${3%%-*}.answers.md"
if [ -f "$ANS" ]; then
  FACT_OUT=$(node "$DIR/checks/client_facts.js" "$2" "$ANS" 2>&1) && FACT_OK=1 || FACT_OK=0
  echo "client check: $(echo "$FACT_OUT" | tail -1)"
  [ "$FACT_OK" = 1 ] || { echo "$FACT_OUT" | head -30; echo "CLIENT CHECK FAILED: a food the client said they avoid is on the plan; do not send this PDF"; exit 1; }
else
  echo "client check: no client-files/$3.answers.md (add the client's own answers to check the foods against them)"
fi
