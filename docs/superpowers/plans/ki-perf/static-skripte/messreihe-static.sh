#!/bin/bash
# Paket STATIC, Phase 2: Vorher/Nachher abwechselnd mit tools/ki-frames.mjs des jeweiligen Stands (ohne Haken, damit die Zeitnehmer nichts verfälschen).
# Je Seed 2 Runden à 150 s (Minute 20, stress 20), danach die frühe Partie (Seed 7, stress 2, 300 s).
# Aufruf: bash messreihe-static.sh <Wurzel-vorher> <Wurzel-nachher> <Ausgabeordner>
# Fenster sichtbar, Rechner ruhig (Daniel bestätigt vor dem Start).
VOR=$1; NACH=$2; OUT=$3
mkdir -p "$OUT"
export NODE_PATH=C:/Users/daniel/pw/node_modules
lauf() { # Stand Name Wurzel Seed Stress Dauer
  (cd "$3" && node tools/ki-frames.mjs --seeds "$4" --runs 1 --stress "$5" --mode 3d --duration "$6" --no-gc --quiet --json "$OUT/$1-$2-k.json" > "$OUT/$1-$2.log" 2>&1)
  echo "fertig $1-$2 $(date +%H:%M:%S)"
}
for r in 1 2; do
  for seed in 7 3 11; do
    lauf vor "s$seed-r$r" "$VOR" "$seed" 20 150
    lauf nach "s$seed-r$r" "$NACH" "$seed" 20 150
  done
done
lauf vor "frueh7" "$VOR" 7 2 300
lauf nach "frueh7" "$NACH" 7 2 300
echo "ALLES FERTIG"
