# Übergabe HUD-Diff-Guards

## Ziel
Unnötige DOM-Neubauten der HUD-Kopfleiste vermeiden (Versuch 1 aus `docs/superpowers/plans/ki-perf/Darstellung.md`), ohne Inhalt, Reihenfolge, Tooltips, Farben oder 200-ms-Takt zu ändern. Nur Oberfläche, keine Simulation, kein neues vom Browser geladenes Modul.

## Stand
Code, Test, Messskripte und Rohwerte liegen vor. Messung und visuelle Prüfung sind abgeschlossen; Tests `test:quick` und `npm test` werden vor dem Push ausgeführt (Ergebnis unten nachgetragen).

## Erledigt
- Vorher-Messung 3 × 60 s und Vorher-Snapshots/Fotos erstellt.
- `js/ui/hud/top.js`: WeakMap-Diff-Guards für Text, HTML, Stil, Titel und Klassen der Kopfleiste.
- Nachher-Messung 3 × 60 s und Nachher-Snapshots/Fotos erstellt; HUD-Inhalte identisch.
- Fake-Element-Test `test/hud-diff.test.js` ergänzt.
- Änderungseintrag `docs/changes/hud-diff.md` und Bericht `HUD.md` geschrieben.

## Offen
- `npm run test:quick` und `npm test` vor den Pushes abschließen und hier nachtragen.
- Optional als Folgeschritt: restliche Attributschreibvorgänge in anderen HUD-Dateien (`commands.js`, `info.js`, `squadbar.js`) prüfen; nicht Teil dieses Pakets.

## Entscheidungen mit Begründung
- Caches pro Element in einer WeakMap statt DOM-Lesen: kein zusätzlicher DOM-Zugriff, funktioniert mit Fake-Elementen und überlebt beliebige Hud-Instanzen, ohne neue Felder an jedem Element zu brauchen.
- Nur `top.js` geändert: Befund und Auftrag nennen die Kopfleiste; die dort erzeugten `innerHTML`-Neubauten und unbedingten Text-/Stilschreibungen sind beseitigt. Weitere Dateien bleiben unangetastet, um Risiko klein zu halten.
- `classList.toggle` mitgemerkt: verhindert unnötige Aufrufe, ändert aber die Semantik nicht (gleiche Klassen).
- Kein neues Browser-Modul; Skripte liegen nur unter `docs/` und werden nicht von der App geladen, `sw.js` bleibt unberührt.

## Geänderte Dateien
- `js/ui/hud/top.js`
- `test/hud-diff.test.js`
- `docs/changes/hud-diff.md`
- `docs/superpowers/plans/ki-perf/HUD.md`
- `docs/superpowers/plans/ki-perf/HUD-Handover.md`
- `docs/superpowers/plans/ki-perf/hud-skripte/hud-zaehlen.mjs`
- `docs/superpowers/plans/ki-perf/hud-skripte/hud-vergleich.mjs`
- `docs/superpowers/plans/ki-perf/hud-skripte/ergebnis-vorher.json`
- `docs/superpowers/plans/ki-perf/hud-skripte/ergebnis-nachher.json`
- `docs/superpowers/plans/ki-perf/hud-skripte/vergleich-vorher.json`
- `docs/superpowers/plans/ki-perf/hud-skripte/vergleich-nachher.json`

## Testergebnisse
- `node --test --test-reporter=dot test/hud-diff.test.js test/eroberungs-hud.test.js`: grün (4 Tests).
- `node tools/smoke-conquest.mjs`: grün.
- `npm run test:quick`: offen, wird vor dem ersten Push ausgeführt.
- `npm test`: offen, wird vor dem letzten Push ausgeführt.

## Risiken
- WeakMap-Cache geht davon aus, dass die betroffenen Elemente der Kopfleiste nur von `top.js` beschrieben werden; ein externes direktes Leeren/Überschreiben der Elemente würde erst beim nächsten geänderten Wert sichtbar. Im HUD gibt es dafür keine Stelle.
- `LayoutCount` ist in der Software-WebGL-Messung wegen `?perf=1`/PerfPanel verrauscht; die Verbesserung ist über DOM-Schreibvorgänge und Layout-Dauer belegt, nicht über LayoutCount.
- Textkantenglättung in Software-WebGL-Screenshots weicht um wenige Pixel minimal ab; HUD-DOM ist exakt gleich.

## Nächster Schritt
`npm run test:quick`, committen, `git push -u origin perf/hud`; danach `npm test` und letzten Push mit aktualisiertem Bericht/Übergabe.
