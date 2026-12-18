#!/usr/bin/env bash
# Paket „Vergleich“: Node-Messreihe, Stände A (main 3cc57563) und B (perf/integration) strikt abwechselnd.
# Aufruf (Git Bash, Windows nativ): bash messreihe-node.sh <projekte-ordner> <daten-ordner>
set -u
P=${1:-/c/Users/daniel/Documents/Projekte}
D=${2:-$P/vgl-daten}
mkdir -p "$D"
dir() { [ "$1" = b ] && echo "$P/frontline-vgl-b" || echo "$P/frontline-vgl-a"; }
log() { echo "=== $(date +%T) $* ==="; }
# 3. ki-profil natur (Baugebietsregeln an), Minute 20–30: je Seed 3 Zeitläufe raw im Wechsel
for n in 1 2 3; do
  for seed in 3 7 11; do
    for s in a b; do
      log "$s$n profil natur raw seed $seed"
      (cd "$(dir $s)" && node tools/ki-profil.mjs node --seed $seed --mode natur --level raw --quiet --json "$D/$s$n-profil-$seed.json") > "$D/$s$n-profil-$seed.log" 2>&1
    done
  done
done
# 3b. je Seed einmal: transport.build-Zählung (--level full, deterministisch) und Heap-Churn (raw + --inspector)
for seed in 3 7 11; do
  for s in a b; do
    log "$s profil natur full seed $seed"
    (cd "$(dir $s)" && node tools/ki-profil.mjs node --seed $seed --mode natur --level full --quiet --json "$D/$s-profil-full-$seed.json") > "$D/$s-profil-full-$seed.log" 2>&1
    log "$s profil natur inspector seed $seed"
    (cd "$(dir $s)" && node tools/ki-profil.mjs node --seed $seed --mode natur --level raw --inspector --quiet --json "$D/$s-profil-insp-$seed.json") > "$D/$s-profil-insp-$seed.log" 2>&1
  done
done
# 4. ganzer Tick in Browser-Reihenfolge, Minute 20–30
for n in 1 2 3; do
  for s in a b; do
    log "$s$n simbench browser"
    (cd "$(dir $s)" && node tools/f6-simbench.mjs browser --seeds 3,7,11 --from 20 --to 30 --json) > "$D/$s$n-simbench.json" 2> "$D/$s$n-simbench.err"
  done
done
# 4b. Ticks mit KI (Planziel p95 < 16,7 ms): natur 3× im Wechsel, browser 1× je Stand
T=$P/frontline-vgl-b/docs/superpowers/plans/ki-perf/vergleich-skripte/tick-ki.mjs
for n in 1 2 3; do
  for s in a b; do
    log "$s$n tick-ki natur"
    (cd "$(dir $s)" && node "$T" natur --seeds 3,7,11 --from 20 --to 30) > "$D/$s$n-tickki-natur.json" 2> "$D/$s$n-tickki-natur.err"
  done
done
for s in a b; do
  log "$s tick-ki browser"
  (cd "$(dir $s)" && node "$T" browser --seeds 3,7,11 --from 20 --to 30) > "$D/$s-tickki-browser.json" 2> "$D/$s-tickki-browser.err"
done
# 5. Ergebnisgleichheit KI-Kennzahlen
for s in a b; do
  log "$s metrics"
  (cd "$(dir $s)" && npm run --silent metrics) > "$D/$s-metrics.txt" 2>&1
done
log fertig
