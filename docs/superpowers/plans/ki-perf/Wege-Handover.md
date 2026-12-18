# Übergabe: Paket WEGE

Stand 18.12.2026, Branch `perf/wege` (von `origin/main` d98c4a61), Worktree `../frontline-wege`. Bericht: `Wege.md`.

## Stand

- **Phase 1 (Ursache) fertig.** Nur Doku und Hilfsskripte, `js/` unverändert, nichts nach `main`.
- **Phase 2 (Umsetzung) wartet auf Freigabe** des Weges (siehe unten).

## Ergebnis in einem Satz

Die Spitze (20–31 ms) ist der erste `paint` einer Kachel nach einer Straßenänderung der Stadt: `drawRoads` (`js/render/citylayer.js:1093`) baut die
Pfade **aller** Straßen der Karte neu (`buildRoads`, 2306 Kartenstraßenzellen + Stadt), zu zwei Dritteln `Path2D.closePath` (wächst mit der Teilpfadzahl);
`ways3d.update` selbst kostet sonst 0,1 ms je Bild, Gleise und Allokationen sind unerheblich.

## Entscheidung für Daniel

Der Eingriff liegt in `js/render/citylayer.js`, also **außerhalb** der Grenze „nur `js/render3d/**`“. Vorschlag: **A1** (`closePath` in den Straßenpfadbauern weglassen,
Neuaufbau ≈ 25 → ≈ 8 ms) **und A2** (Pfade je 16×16-Zellen-Kachel mit Eingangskennzahl, nur betroffene Kacheln neu: < 2 ms), jeweils mit Gleichheitstest
`test/wege-gleich.test.js` (Befehlsfolge der Pfade je Kachel gegen vollen Neuaufbau, Aufzeichner-Ersatz für `Path2D` in Node). Ohne Freigabe für `citylayer.js` bleibt in
`ways3d.js` kein Hebel gegen die Spitze.

## Wiederholen

```sh
export NODE_PATH=C:/Users/daniel/pw/node_modules
S=docs/superpowers/plans/ki-perf/wege-skripte
node $S/frames-wege.mjs --seeds 7 --runs 1 --stress 20 --mode 3d --duration 180 --no-gc --json ../wege-daten/k7.json --wege-json ../wege-daten/w7.json
node $S/auswerten-wege.mjs ../wege-daten/w7.json 19 99
node $S/prof-wege.mjs --seed 7 --stress 20 --sec 100 --kind cpu --out ../wege-daten/cpu7b.json
node $S/zaehlen-wege.mjs 7 30
```

Fenster sichtbar lassen, Rechner ruhig, vor jeder Messung Daniel fragen. Große JSON bleiben in `../wege-daten` (außerhalb des Repos).

## Hinweise

- `--kind heap` mit Intervall 1 KiB hängt (Heap-Profiler zu schwer); 16 KiB und 90 s laufen.
- Nach der Änderung zu erwarten: nicht alle CPU-teuren Bilder sind Wege (Seed 7: 5 von 10); der Rest ist Static-Cache/rebuildTown (Folgepaket).
- Nebenbefund: `drawCityGround` läuft jedes Bild (0,57 ms, hohe Allokation in `cells`), Kandidat „Stadtgrund“.
- Browser-Stall bei ~120 s nach dem Laden liegt in diesen Fenstern, `frames-stall.mjs` erkennt ihn; in `update` taucht er nicht auf.
