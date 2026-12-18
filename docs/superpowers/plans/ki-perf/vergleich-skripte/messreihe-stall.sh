#!/usr/bin/env bash
# Paket „Vergleich“: Nachmessung zum Bildabstand ~100 ms (Stall-Sonde, ohne/mit CDP-Tracing) und zur GC im Modus
# strategic (Allokations-Stichprobe). Stände A und B abwechselnd, nie parallel.
# Aufruf (Git Bash, Windows nativ): bash messreihe-stall.sh <projekte-ordner> <daten-ordner>
set -u
P=${1:-/c/Users/daniel/Documents/Projekte}
D=${2:-$P/vgl-daten}
S=$P/frontline-vgl-b/docs/superpowers/plans/ki-perf/vergleich-skripte
export NODE_PATH=C:/Users/daniel/pw/node_modules
mkdir -p "$D"
ort() { if [ "$1" = b ]; then echo "$P/frontline-vgl-b"; else echo "$P/frontline-vgl-a"; fi; }
stall() { # stand name args...
  local s=$1 name=$2; shift 2
  echo "=== $(date +%T) $s $name ==="
  (cd "$(ort "$s")" && node "$S/frames-stall.mjs" "$@" --json "$D/$s-$name.json" --stall-json "$D/$s-$name-loaf.json") > "$D/$s-$name.log" 2>&1
  echo "    Ende $(date +%T), Exit $?"
}
# 1. Ohne Tracing (--no-gc): bleibt der Abstand? Hauptfaden beschäftigt (LoAF) oder frei?
for s in a b; do stall $s stall-3d --seeds 7,3 --runs 1 --stress 20 --mode 3d --duration 120 --no-gc; done
for s in a b; do stall $s stall-strategic --seeds 7 --runs 1 --stress 20 --mode strategic --duration 120 --no-gc; done
# 2. Mit Tracing (wie die Hauptreihe), nur B, zum Vergleich
stall b stall-3d-gc --seeds 7 --runs 1 --stress 20 --mode 3d --duration 120
# 3. Allokations-Stichprobe strategic, Seed 7, 60 s
for s in a b; do
  echo "=== $(date +%T) $s gc-alloc ==="
  (cd "$(ort "$s")" && node "$S/gc-alloc.mjs" --seed 7 --stress 20 --sec 60 --mode strategic --out "$D/$s-gc-alloc.json") > "$D/$s-gc-alloc.log" 2>&1
  echo "    Ende $(date +%T), Exit $?"
done
echo "=== $(date +%T) fertig ==="
