#!/usr/bin/env bash
# Paket „Vergleich“: Browser-Messreihe, Stände A (main 3cc57563) und B (perf/integration) strikt abwechselnd.
# Aufruf (Git Bash, Windows nativ): bash messreihe-browser.sh <projekte-ordner> <daten-ordner>
# Rohdaten-JSON landen im Daten-Ordner außerhalb des Repos (nicht einchecken).
set -u
P=${1:-/c/Users/daniel/Documents/Projekte}
D=${2:-$P/vgl-daten}
W=$P/frontline-vgl-b/docs/superpowers/plans/ki-perf/vergleich-skripte/frames-programme.mjs
export NODE_PATH=C:/Users/daniel/pw/node_modules
mkdir -p "$D"
lauf() { # stand nr name args...
  local s=$1 n=$2 name=$3; shift 3
  local dir=$P/frontline-vgl-a; [ "$s" = b ] && dir=$P/frontline-vgl-b
  echo "=== $(date +%T) $s$n $name ==="
  (cd "$dir" && node "$W" "$@" --json "$D/$s$n-$name.json" --prog-json "$D/$s$n-$name-prog.json") > "$D/$s$n-$name.log" 2>&1
  echo "    Ende $(date +%T), Exit $?"
}
# 1. Grafik, Minute 20–22, Seeds 7/3/11
for n in 1 2 3; do
  for s in a b; do lauf $s $n 3d --seeds 7,3,11 --runs 1 --stress 20 --mode 3d --duration 120; done
done
# 2. Früher Spielverlauf, Minute 2–7, Seed 7
for n in 1 2 3; do
  for s in a b; do lauf $s $n frueh --seeds 7 --runs 1 --stress 2 --mode 3d --duration 300; done
done
# 3. GC-Prüfung ohne WebGL (strategic), Seed 7
for s in a b; do lauf $s 1 strategic --seeds 7 --runs 1 --stress 20 --mode strategic --duration 120; done
echo "=== $(date +%T) fertig ==="
