# Übergabe: Paket VERGLEICH

Stand 18.12.2026, Branch `perf/vergleich` (von `origin/perf/integration` 90706df5). Nur Doku und Hilfsskripte, kein `js/`.

## Ergebnis in einem Satz

B (perf/integration) ist ergebnisgleich zu A (main 3cc57563). Außerhalb der Streuung ist B nirgends schlechter, abgesehen
von zwei GC-Kennzahlen ohne Bildwirkung. Die Abnahme ist möglich. Offen sind CPU-teure Rendering-Bilder (5,0/min statt
≤ 1, vor allem ways3d) und ein Browser-Stall von ~100 ms etwa 120 s nach dem Laden, den das Spiel nicht verursacht.
Details: `Vergleich.md`, Rohwerte: `Vergleich-Rohwerte.md`.

## Dateien

| Datei | Inhalt |
|---|---|
| `Vergleich.md` | Bericht: Umgebung, Befehle, Zieltabelle, Ursachen, GC, Empfehlungen, Einschränkungen |
| `Vergleich-Rohwerte.md` | alle Rohwerte je Lauf und Seed, Top-10 langsamer Bilder, Stall-Sonde, Allokationen, metrics |
| `vergleich-skripte/messreihe-browser.sh` | 3d ×3, früh ×3, strategic ×1 je Stand im Wechsel (~90 min) |
| `vergleich-skripte/messreihe-node.sh` | ki-profil raw/full/inspector, f6-simbench, tick-ki, metrics (~70 min) |
| `vergleich-skripte/messreihe-stall.sh` | Stall-Sonde ohne/mit Tracing, Allokations-Stichprobe strategic (~25 min) |
| `vergleich-skripte/frames-programme.mjs` | Hülle um ki-frames: zählt Shader-Programme (`renderer.gl.info.programs`) |
| `vergleich-skripte/frames-stall.mjs` | Hülle um ki-frames: LoAF, longtask, rAF-Abstände > 50 ms, Zeit seit Laden |
| `vergleich-skripte/tick-ki.mjs` | ganze Ticks mit/ohne KI und mit Stadt-KI (natur, browser), stateSum |
| `vergleich-skripte/gc-alloc.mjs` | CDP-Allokations-Stichprobe je Funktion/Datei |
| `vergleich-skripte/auswertung-browser.mjs`, `auswertung-node.mjs` | Tabellen (Median, Spannweite, Effekt nur ohne Überlappung) |

## Wiederholen

```sh
git worktree add --detach ../frontline-vgl-a 3cc57563
git -C ../frontline-vgl-a checkout perf/vergleich -- tools/ki-frames.mjs tools/ki-profil.mjs tools/f6-takt.mjs tools/f6-simbench.mjs
git worktree add ../frontline-vgl-b perf/vergleich
S=../frontline-vgl-b/docs/superpowers/plans/ki-perf/vergleich-skripte
bash $S/messreihe-browser.sh /c/Users/daniel/Documents/Projekte /c/Users/daniel/Documents/Projekte/vgl-daten
bash $S/messreihe-node.sh    /c/Users/daniel/Documents/Projekte /c/Users/daniel/Documents/Projekte/vgl-daten
bash $S/messreihe-stall.sh   /c/Users/daniel/Documents/Projekte /c/Users/daniel/Documents/Projekte/vgl-daten
node $S/auswertung-browser.mjs ../vgl-daten; node $S/auswertung-node.mjs ../vgl-daten
```

Playwright über `NODE_PATH=C:/Users/daniel/pw/node_modules` (setzen die Skripte). Fenster sichtbar lassen, Rechner ruhig.
Die Rohdaten-JSON bleiben außerhalb des Repos.

## Hinweise für Folgepakete

- **WEGE:** Hebel für Ziel 1. ways3d kostet 25–31 ms zu festen Spielzeiten, z. B. Seed 7 bei 1262,0 s und 1278,3 s.
  Damit lässt sich gezielt nachstellen (`ki-frames --seeds 7 --stress 20 --mode 3d`, Fenster Minute 21,0–21,4).
- **Danach Static-Cache bzw. rebuildTown:** 73 von 115 CPU-teuren Bildern laufen mit einem Neuaufbau zusammen.
- **Stadt-D** ist zurückgestellt: transport.build ≈ 80 ms je 10 Spielminuten in aiCity.
- **Kennzahl „Bilder > 25 ms“** taugt auf 143-Hz-Schirmen mit 60-fps-Begrenzung nicht: Der Takt erzeugt 28-ms-Abstände.
  Besser ist die CPU-Arbeit je Bild (`overWork`, `jankWork16_7`).
- **Browser-Stall bei ~120 s nach dem Laden:** fällt in ki-frames-3d-Läufen auf Spielminute ≈ 21,2–21,3 und kann dort mit
  einer Spielursache verwechselt werden. Mit `frames-stall.mjs` lässt er sich erkennen (blockierend 0 ms).
- f6-simbench, Teilfeld `simulation`: in 2 von 3 B-Läufen (Seed 7) unplausibel klein. Für Vergleiche nur `total` und `ai` nutzen.
