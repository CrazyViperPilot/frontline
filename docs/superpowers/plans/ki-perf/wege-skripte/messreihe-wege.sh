#!/bin/bash
# Paket WEGE, Phase 2: Vorher/Nachher abwechselnd, je Seed 3 Läufe à 120 s (Minute 20), danach die frühe Partie (Seed 7, stress 2, 300 s).
# Aufruf: bash messreihe-wege.sh <Wurzel-vorher> <Wurzel-nachher> <Ausgabeordner>
# Fenster sichtbar, Rechner ruhig. Je Lauf eine JSON-Datei von ki-frames und eine vom Haken (frames-wege.mjs).
VOR=$1; NACH=$2; OUT=$3
mkdir -p "$OUT"
export NODE_PATH=C:/Users/daniel/pw/node_modules
S="$NACH/docs/superpowers/plans/ki-perf/wege-skripte/frames-wege.mjs"
lauf() { # Stand Name Wurzel Seed Stress Dauer Nr
  (cd "$3" && node "$S" --seeds "$4" --runs 1 --stress "$5" --mode 3d --duration "$6" --no-gc --quiet --json "$OUT/$1-$2-k.json" --wege-json "$OUT/$1-$2-w.json" > "$OUT/$1-$2.log" 2>&1)
  echo "fertig $1-$2 $(date +%H:%M:%S)"
}
for r in 1 2 3; do
  for seed in 7 3 11; do
    lauf vor "s$seed-r$r" "$VOR" "$seed" 20 120
    lauf nach "s$seed-r$r" "$NACH" "$seed" 20 120
  done
done
lauf vor "frueh7" "$VOR" 7 2 300
lauf nach "frueh7" "$NACH" 7 2 300
echo "ALLES FERTIG"
