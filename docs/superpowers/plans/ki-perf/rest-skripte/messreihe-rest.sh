#!/bin/bash
# Paket REST-SPITZEN, Phase 1: Messreihe im Wurzelordner des zu messenden Stands (hier perf/static = HEAD dieses Zweigs).
# Je Seed (7, 3, 11) 2 Runden à 150 s bei Minute 20 (stress 20), abwechselnd „schlank“ (nur Bilddaten, Zahlen ohne Profil-Aufschlag)
# und „Profil“ (CPU-Profil mit Zeitabgleich); danach die frühe Partie (Seed 7, stress 2, 300 s), schlank und Profil.
# Aufruf: bash messreihe-rest.sh <Ausgabeordner>      Fenster sichtbar, Rechner ruhig (Daniel bestätigt vor dem Start).
OUT=$1
mkdir -p "$OUT"
export NODE_PATH=C:/Users/daniel/pw/node_modules
SK=docs/superpowers/plans/ki-perf/rest-skripte/frames-rest.mjs
lauf() { # Name Art(schlank|prof) Seed Stress Dauer
  P=""; [ "$2" = prof ] && P="--rest-prof"
  node $SK --rest-out "$OUT/$1-$2" $P --seeds "$3" --runs 1 --stress "$4" --mode 3d --duration "$5" --no-gc --quiet --json "$OUT/$1-$2-k.json" > "$OUT/$1-$2.log" 2>&1
  echo "fertig $1-$2 $(date +%H:%M:%S)"
}
for r in 1 2; do
  for seed in 7 3 11; do
    lauf "s$seed-r$r" schlank "$seed" 20 150
    lauf "s$seed-r$r" prof "$seed" 20 150
  done
done
lauf frueh7 schlank 7 2 300
lauf frueh7 prof 7 2 300
echo "ALLES FERTIG"
