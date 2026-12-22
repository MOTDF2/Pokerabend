#!/usr/bin/env bash
# Prüft die App: Syntax des Inline-JavaScripts und alle Browser-Tests (Playwright, iPhone 13).
# Aufruf aus dem Repo-Ordner: bash tests/run.sh [Ausgabeordner für Screenshots/PDFs]
# Ein Test gilt als bestanden, wenn er ohne Abbruch endet und jede Zeile «Fehler: …» leer ist («Fehler: []»).
cd "$(dirname "$0")/.." || exit 1
OUT="${1:-$(mktemp -d)}"; mkdir -p "$OUT"
awk '/<script>/{f=1;next}/<\/script>/{f=0}f' index.html > "$OUT/app.js"
if node --check "$OUT/app.js"; then echo "Syntax: ok"; else echo "Syntax: FEHLER"; exit 1; fi
# Je 4 Tests gleichzeitig (jeder mit eigenem Browser), Ausgabe danach in fester Reihenfolge
ls tests/[0-9]*.js | xargs -P 4 -I{} sh -c 'n=$(basename "$1" .js); timeout 300 node "$1" "$2" > "$2/$n.log" 2>&1; echo $? > "$2/$n.exit"' _ {} "$OUT"
fail=0
for t in tests/[0-9]*.js; do
  n=$(basename "$t" .js)
  if [ "$(cat "$OUT/$n.exit" 2>/dev/null)" = 0 ] && grep -q '^Fehler: ' "$OUT/$n.log" && ! grep '^Fehler: ' "$OUT/$n.log" | grep -vq '^Fehler: \[\]$'; then
    echo "ok      $n"
  else
    echo "FEHLER  $n (Log: $OUT/$n.log)"; fail=1
  fi
done
echo "Ausgabe: $OUT"
exit $fail
