# HUD: DOM-Neubauten in der Kopfleiste vermeiden (Versuch 1)

Basis: `origin/main` bei `3cc57563` (Branch `perf/hud`, Worktree `../frontline-hud`).
Code-Commit: `3e0f2397` (Diff-Guards, Test, Skripte, erste Doku), Symbol-Index: `cbd4d1e7`.
Umgebung: Linux 6.6.87.2-microsoft-standard-WSL2, Node `v24.16.0`, Playwright `1.66.0`, Chromium Headless Shell `160.0.8195.19`.
**Software-WebGL (SwiftShader), keine GPU-Messung.** Die Layout-Zahlen sind deshalb nur relativ aussagekräftig; `?perf=1` schreibt zusätzlich 4×/s das Messfeld (außerhalb von `#hud`) und erzeugt allein rund 240 Layouts je Minute.
Browserstart brauchte lokal vier nachgeladene Systembibliotheken (`LD_LIBRARY_PATH=/tmp/pwlibs/root/usr/lib/x86_64-linux-gnu`: libnspr4, libnss3, libnssutil3, libasound2); das Repo selbst wurde dafür nicht geändert.

## Änderung

- `js/ui/hud/top.js`: Diff-Guards über eine WeakMap je Element für `textContent`, `innerHTML`, `style`-Eigenschaften, `title` und `classList.toggle`. Geschrieben wird nur, wenn sich der erzeugte String/Wert gegenüber dem zuletzt geschriebenen ändert. Inhalte, Reihenfolge, Tooltip-Texte, Farben und der 200-ms-Takt bleiben gleich.
- `test/hud-diff.test.js`: prüft mit Fake-Elementen ohne DOM, dass ein zweiter Aufruf mit unveränderten Werten nicht erneut schreibt und geänderte Werte schreiben.
- `docs/superpowers/plans/ki-perf/hud-skripte/hud-zaehlen.mjs`: 60-s-Messung bei `/?stress=5&perf=1&seed=7` (MutationObserver auf `#hud` für DOM-Schreibvorgänge, CDP `Performance.getMetrics` für `LayoutCount`/`RecalcStyleCount` und Dauer).
- `docs/superpowers/plans/ki-perf/hud-skripte/hud-vergleich.mjs`: HUD-Inhalte zu festen Simulationszeitpunkten (t = 0, 1, 2 Spielminuten, `?debug=1&seed=7`, Schleife pausiert und deterministisch weitergerechnet) sowie Fotos.
- `docs/index/ui-hud.md`: mit `npm run index` aktualisierte Dateigröße von `top.js`.
- Rohwerte (`ergebnis-vorher.json`, `ergebnis-nachher.json`, `vergleich-vorher.json`, `vergleich-nachher.json`): beim Release entfernt (keine Messrohdaten im Baum), mit den Befehlen unten neu erzeugbar.

## Befehle

```sh
# Messung vorher und nachher (je 3 Läufe à 60 s, nacheinander)
LD_LIBRARY_PATH=/tmp/pwlibs/root/usr/lib/x86_64-linux-gnu \
  node docs/superpowers/plans/ki-perf/hud-skripte/hud-zaehlen.mjs --runs 3 --seconds 60 \
  --out docs/superpowers/plans/ki-perf/hud-skripte/ergebnis-vorher.json
# (nach der Änderung analog mit ergebnis-nachher.json)

# Visuelle Prüfung: HUD-Inhalte und Fotos (je vorher/nachher)
LD_LIBRARY_PATH=/tmp/pwlibs/root/usr/lib/x86_64-linux-gnu \
  node docs/superpowers/plans/ki-perf/hud-skripte/hud-vergleich.mjs \
  --out docs/superpowers/plans/ki-perf/hud-skripte/vergleich-vorher.json --shots /tmp/hud-vorher-shots
# (nach der Änderung analog mit vergleich-nachher.json und /tmp/hud-nachher-shots)

# Browser-Rundgang Eroberungs-HUD
LD_LIBRARY_PATH=/tmp/pwlibs/root/usr/lib/x86_64-linux-gnu node tools/smoke-conquest.mjs

# Tests
node --test --test-reporter=dot test/hud-diff.test.js test/eroberungs-hud.test.js
npm run test:quick
npm test
```

## Rohwerte der Messung (60 s, `/?stress=5&perf=1&seed=7`)

Zählung: ein MutationRecord auf `#hud` inklusive Teilbaum = ein DOM-Schreibvorgang; `childList` = Knoten ersetzt/angehängt, `addedNodes` = neu eingefügte Knoten. `Layouts`/`Recalc` aus CDP `Performance.getMetrics` als Differenz über die 60 s. Angaben in ms sind Summen über 60 s.

### Vorher

| Lauf | Records | childList | Attribute | addedNodes | Layouts | Recalc | Layout ms | Recalc ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 2242 | 1577 | 665 | 1990 | 290 | 290 | 47,805 | 40,193 |
| 2 | 1858 | 1307 | 551 | 1650 | 238 | 238 | 39,865 | 34,469 |
| 3 | 1738 | 1222 | 516 | 1529 | 225 | 225 | 40,003 | 33,559 |
| **Median** | **1858** | **1307** | **551** | **1650** | **238** | **238** | **40,003** | **34,469** |

### Nachher

| Lauf | Records | childList | Attribute | addedNodes | Layouts | Recalc | Layout ms | Recalc ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 819 | 215 | 604 | 297 | 263 | 263 | 24,442 | 32,846 |
| 2 | 881 | 231 | 650 | 320 | 283 | 283 | 26,804 | 35,296 |
| 3 | 869 | 229 | 640 | 318 | 278 | 278 | 26,004 | 35,246 |
| **Median** | **869** | **229** | **640** | **318** | **278** | **278** | **26,004** | **35,246** |

Einordnung: DOM-Schreibvorgänge insgesamt −53 %, `childList` (die früheren `innerHTML`-Neubauten von Zone/Hot Zone) −82 %, neu eingefügte Knoten −81 %. Die Layout-Dauer sinkt um 35 % (40,0 → 26,0 ms); `LayoutCount` schwankt (238 → 278, Bereiche überlappen 225–290 bzw. 263–283) und wird hier vom Messfeld `?perf=1` (4 Texteingaben/s ≈ 240 Layouts/min) dominiert, ist also kein belastbarer Nachweis für den HUD-Anteil. Übrige ~640 Attribut-Mutationen stammen aus anderen HUD-Dateien (u. a. `hidden` an `.spawn-pick`/`.auto-panel`, `data-rows`/`data-hint-*` in `commands.js`) und waren nicht Teil dieses Versuchs.

## Visuelle Gleichheit

- `hud-vergleich.mjs` vorher/nachher: **identisch** für t = 0, 1 und 2 Spielminuten (`top`, `.res-row`, `.pts`, `[data-zone]`, `[data-hot]`, `.clock`, `[data-cap]`-Stil; `gameTime` exakt gleich, 0 Browserfehler).
- Fotos `?debug=1&seed=7` bei 1 und 2 Spielminuten (1280 × 800, Software-WebGL): HUD unten und links pixelgleich; in der oberen Leiste weichen nur 41 bzw. 36 von 1 024 000 Pixeln um höchstens 6/255 ab (Textkantenglättung; HUD-Inhalte laut DOM-Vergleich identisch).
- `node tools/smoke-conquest.mjs`: grün („Ticketanzeige, Flaggenknöpfe und klassische Punkte geprüft“), Fotos in `.smoke/eroberungs-hud/`.
- `node --test test/hud-diff.test.js test/eroberungs-hud.test.js`: grün.

## Tests

- `npm run test:quick`: 49 Tests, 49 bestanden, 0 fehlgeschlagen.
- `npm test`: 1550 Tests, 1540 bestanden, 0 fehlgeschlagen, 10 übersprungen (Exit 0, ca. 170 s). Hinweise des Runners: drei bestehende Tests ohne „[langsam]“ über 8 s (`assets.test.js`, `index3d.test.js`, `imports.test.js`), keine Fehler.

## Nicht ausgeführte Prüfungen

- Keine echte GPU-, FPS- oder Gerätemessung (nur Software-WebGL headless, Desktop-Profil 1280 × 800); keine Aussage zu realen Layoutkosten auf Mobilgeräten.
- Kein `npm run smoke` über alle Geräte (`desktop`/`tablet`/`phone`), kein langer Belastungstest (`?stress=30`), keine 5-Minuten-Langzeitmessung der Layouts.
- Keine Änderung an `flowpanel`/weiteren HUD-Dateien; deren Attributschreibvorgänge wurden nur im Rahmen der Messung beobachtet, nicht umgebaut.
