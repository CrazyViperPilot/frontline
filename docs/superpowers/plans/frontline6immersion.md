# frontline6immersion – Frontline 6.0 / Immersive Warfare

Stand: 2026-12-16 (REL integriert, wartet auf Daniels Abnahme) · Ausgangspunkt: Review v5.427 · Planstatus: **OFFEN** (22/23 fertig, REL wartet; FRONT entfällt).
Dieser Plan ist keine Implementierungsfreigabe für einzelne Features. Daniel startet die Pakete ausdrücklich. Bestehende geparkte Ideen bleiben bis dahin geparkt.

## Ziel und Grenzen
Realistischere Grafik und Atmosphäre, weniger Mikromanagement bei heutiger Armeegröße (Entscheidung Daniel 2026-12-13: kein höheres Einheitenlimit), strategisch unterscheidbare KI, zuverlässige und wartbare Simulation. Die zivile Wirtschaft bleibt das Rückgrat der Armee. Browser/PWA, three.js, Singleplayer, Touch und Maus bleiben erhalten; kein Engine-Wechsel, keine neuen Einheitentypen oder Rohstoffe als Selbstzweck. Bestehende Funktionen zuerst prüfen und verbessern statt duplizieren.

## Status und Agenten
Mehrere Werkzeuge (Claude Code, Codex, Antigravity …) arbeiten gleichzeitig. Darum gibt es genau zwei Quellen, die sich nicht überschneiden:
- **Laufende Arbeit:** je Paket eine Claim-Datei in [frontline6immersion-claims/](frontline6immersion-claims/README.md). Nur dort wird ein Paket belegt, nur dort stehen Fortschritt und Schreibdateien. Das Anlegen ist über Git exklusiv.
- **Ergebnis:** die Tabelle „Arbeitspakete“ (OFFEN, WARTET, FERTIG) und das Fortschrittsprotokoll. Beide werden **nur im Integrations-Commit** geändert, der unter der Integrationssperre läuft, also nie von zwei Agenten zugleich.
- Ein Paket ist GESTARTET, wenn seine Claim-Datei auf main liegt; die Tabelle zeigt dann weiter OFFEN. Das Diagramm zeigt nur Abhängigkeiten.
- WARTET: Arbeit integriert, aber eine Freigabe durch Daniel fehlt (BAS-Budgets, ART-Bilder, UX-Verträge, WORK/GLB-Entscheidung, Optik). Abhängige Pakete starten erst nach FERTIG. Daniels Freigabe wird mit Datum im Fortschrittsprotokoll vermerkt (durch Daniel oder einen Agenten in seinem Auftrag) und setzt das Paket auf FERTIG.
- FERTIG: Abnahmebedingungen erfüllt, Tests bestanden, auf main integriert; Commit und Testnachweis im Protokoll. Bei Prüf-, Gate- und Pilotpaketen ist eine dokumentierte No-Go-Entscheidung bzw. „bereits vorhanden“ mit Nachweis ebenfalls ein Abschluss.
- Modellangabe im Claim: Rolle (Entwurf/Abnahme, Umsetzung, Messung); konkrete Modellbezeichnung optional, sofern bekannt und zur Offenlegung freigegeben; keine internen IDs, nichts raten.
- Abhängigkeit bedeutet FERTIG. Wellen sind frühestmögliche Startgruppen, keine Kalendertermine. Ein Paket je Sitzung, eigener Branch, nie Force-Push auf main.
- Prompts je Paket und Regeln für jede Sitzung: [frontline6immersion-prompts.md](frontline6immersion-prompts.md).

## Arbeitspakete
S/M/L = relativ geschätzter Umfang, keine Zeitgarantie. Korrigiert nach Review vom 2026-12-12 (Bestand geprüft, Abhängigkeiten bereinigt).

| ID | Welle | Paket | Abhängig von | Modell-Empfehlung | Umfang | Status | Modellrolle (optional Modellname) / Sitzung / Branch / Datum | Nachweis |
|---|---:|---|---|---|---|---|---|---|
| BAS | 0 | Baseline, Bestandsaufnahme, Abnahmeziele | — | Opus + Haiku | S | FERTIG | Claude Code, Entwurf/Abnahme (Opus-Rolle) / Branch claude/busy-mccarthy-y1o3mn / 2026-12-13 | [Baseline](frontline6immersion-baseline.md); Budgets von Daniel freigegeben 2026-12-13; npm test 1458 grün (bf39634) |
| ERR | 1 | Simulationsfehler sicher behandeln | BAS | Sonnet | M | FERTIG | Codex, Umsetzung / codex/err / 2026-12-14 | v5.440 · [ERR-Prüfnachweis](#err-prüfnachweis) · Daniel gibt ERR am 2026-12-15 frei |
| ART | 1 | Art Direction, Referenzszene, Licht-Basis | BAS | Opus + Sonnet | S | FERTIG | Antigravity, Entwurf/Abnahme / Branch antigravity/art-direction / 2026-12-13 | von Daniel freigegeben 2026-12-13; [Art Direction](../../prd/art-direction.md), 10 Bilder in [frontline6immersion-references/](frontline6immersion-references/) (3,14 MB gesamt); Licht-Basis v5.430 (6335c61); bench3d/Golden/metrics/econ zahlengleich; CI Test & KI-Partien grün |
| AIREF | 1 | Kampf-KI modularisieren | BAS | Sonnet | M | FERTIG | Codex, Umsetzung / codex/airef / 2026-12-13 | [Prüfnachweis](#airef-prüfnachweis) · 56 Methoden, Golden und Kennzahlen gleich |
| UX | 1 | Bedienkonzept (UI-Vertrag); Frontlinie entfällt | BAS | Opus | S | FERTIG | Claude Code, Entwurf/Abnahme (Opus-Rolle) / Branch claude/cool-cori-iy42i2 / 2026-12-13 | [UI-Vertrag](../specs/frontline6-ux.md), [Skizze](../specs/frontline6-ux-mockup.html), [Frontlinie entfällt](../specs/frontline6-front.md); von Daniel freigegeben 2026-12-13 (M für die Lagekarte); npm test 1458 grün (a00b3fb) |
| SND | 1 | Sound und Atmosphäre | BAS | Sonnet | M | FERTIG | Codex, Umsetzung / Branch codex/snd / 2026-12-13 | v5.433 · 62225ae9, e472ad82 · npm test 1482 grün · 161 von 256 Knoten · von Daniel freigegeben am 2026-12-13 (5e34c6de) |
| REPLAY | 1 | Replay-Lückenprüfung | BAS | Sonnet/Haiku | S | FERTIG | Claude Code, Entwurf/Abnahme (Opus-Rolle) / Branch claude/youthful-goldberg-as53si / 2026-12-13 | [Replay-Vertrag](../specs/frontline6-replay.md); Passagiere in der Prüfsumme (v5.429); npm test 1461 grün; metrics zahlengleich |
| TRUST | 1 | Vertrauensgrenze der Kontowirtschaft prüfen | BAS | — | S | FERTIG | Codex, Umsetzung und Abnahme / codex/trust / 2026-12-15 | v5.443 · [TRUST-Prüfnachweis](#trust-prüfnachweis) · Daniel gibt TRUST am 2026-12-15 frei |
| WORK | 1 | Web-Worker-Gate und Architekturvertrag (Prototyp nur bei Go) | BAS | Opus + Haiku | S (Go: L) | FERTIG | Entscheidung Daniel, eingetragen von Claude Code / 2026-12-13 | No-Go (Baseline §4): Simulation ≈ 5 ms je Schritt in der KI-Partie, Spitzen aus KI-Denkschritten; Main-Thread-Architektur bleibt, kein Worker-Vertrag nötig |
| GEO | 2 | Terrain und Landschaft | ART | Sonnet | M | FERTIG | Antigravity, Umsetzung / Branch antigravity/geo / 2026-12-13 | v5.434 · cf43c5c, b8e7875, bcf9b9d, 4ed3ac7 · [Vorher/Nachher](#geo-prüfnachweis) · 6 Bilder `geo-…` (Ordner 4,69 MiB) · bench3d im Budget, Niedrig unverändert · Golden/metrics/econ zahlengleich · von Daniel freigegeben 2026-12-13 (e932ebd) |
| BLD | 2 | Gebäude und Stadt | ART | — | M | FERTIG | Claude Code, Umsetzung / claude/bld / 2026-12-15 | v5.441 · 38290657 · [Prüfnachweis](#bld-prüfnachweis) · Daniel gibt frei 2026-12-15 |
| MAT | 2 | Einheiten und Materialien | ART | Sonnet | M | FERTIG | Claude Code, Umsetzung (Sonnet-Rolle) / Branch claude/serene-sagan-ofdxd1 / 2026-12-13 | [Art Direction §3–§7](../../prd/art-direction.md), [Einheiten](../../prd/einheiten.md); 6 Bilder `mat-…` in [frontline6immersion-references/](frontline6immersion-references/); bench3d stress im Budget; Golden/metrics/econ zahlengleich; von Daniel freigegeben 2026-12-13 |
| FX | 2 | Gefechtsatmosphäre | ART | Sonnet | M | FERTIG | Claude Code, Umsetzung / claude/fx / 2026-12-14 | v5.439 · [Prüfnachweis](#fx-prüfnachweis) · 4 Bilder `fx-…` · Teilchen Höchstlast Hoch +4 %, Mittel +5 %, Niedrig gleich · bench3d, Golden, metrics gleich · von Daniel freigegeben 2026-12-15 |
| GLB | 2 | Vorhandenen GLB-Piloten bewerten | ART | Sonnet | S | FERTIG | Antigravity, Entwurf/Abnahme / Branch antigravity/glb / 2026-12-14 | v5.436 · [Prüfnachweis](#glb-prüfnachweis) · 4 Vergleichsfotos `glb-…` · Daniel entscheidet **(c) Pilot entfernen (No-Go)**; `?modelle=glb`, `heavytank.js`, `meshunit.js`, `glb2mesh.mjs` und Tests entfernt |
| GRP | 2 | Persistente Verbände | UX, WORK, REPLAY | Sonnet | L | FERTIG | Claude Code, Entwurf/Abnahme (Opus-Rolle) / Branch claude/admiring-planck-et2sos / 2026-12-13 | [Entwurf](../specs/frontline6-grp.md), [PRD §8b](../../prd/verbaende.md); Verbände im Spielzustand, 7 Befehle, Verbandsleiste und -karte v5.431; Golden/metrics/econ zahlengleich; von Daniel freigegeben 2026-12-13 |
| AISTR | 2 | Strategische KI-Ebene | AIREF, UX, WORK, REPLAY | Opus + Sonnet | L | FERTIG | Claude Code, Umsetzung / claude/friendly-gauss-bogjhi / 2026-12-14 | [Prüfnachweis](#aistr-prüfnachweis) · Duell 20/40 wie alt · Daniel gibt frei 2026-12-14 |
| GRADE | 3 | Grafik-Feinabstimmung | GEO, BLD, MAT, FX | Sonnet | M | FERTIG | Claude Code, Umsetzung / claude/grade / 2026-12-15 | v5.444 · df7e494 · [GRADE-Prüfnachweis](#grade-prüfnachweis) · 6 Bilder `grade-…` · bench3d zahlengleich · Daniel gibt frei 2026-12-15 |
| CITYPERF | 3 | Stadt-KI-Spitzen senken | AISTR | Sonnet | S | FERTIG | Claude Code, Umsetzung / claude/cityperf / 2026-12-15 | v5.442 · 932aa5d · [Prüfnachweis](#cityperf-prüfnachweis) · KI-Spitzen Eroberung 4 → 0, sicherer Höchstwert 34,1 → 13,0 ms · Prüfsummen, metrics, econ gleich · Daniel gibt frei 2026-12-15 |
| AUTO | 3 | Optionale Routineautomatisierung | GRP | Sonnet | L | FERTIG | Codex, Entwurf und Umsetzung / Branch codex/auto / 2026-12-14 | v5.435 · [Entwurf](../specs/frontline6-auto.md) · [Prüfnachweis](#auto-prüfnachweis) · Daniel gibt AUTO am 2026-12-14 frei |
| ZOOM | 3 | Strategische Zoomstufen | GRP, UX | Sonnet | M | FERTIG | Codex, Entwurf und Umsetzung / codex/zoom / 2026-12-14 | [Entwurf](../specs/frontline6-zoom.md) · [Prüfnachweis](#zoom-prüfnachweis) · von Daniel auf Geräten freigegeben 2026-12-14 · Überarbeitung nach Frontline 6 vorgemerkt (ideen.md) |
| STYLE | 3 | KI-Persönlichkeiten | AISTR | Sonnet | M | FERTIG | Claude Code, Entwurf/Abnahme und Umsetzung / claude/style / 2026-12-15 | v5.445 · [Prüfnachweis](#style-prüfnachweis) · 6 Persönlichkeiten messbar verschieden · Schwer bleibt ohne Strategie (Duelle 14–19 von 40) · Daniel gibt frei 2026-12-15 |
| QA | 5 | Integration und Abnahme | ERR, SND, REPLAY, TRUST, WORK, GLB, GRADE, AUTO, STYLE, CITYPERF | Opus + Haiku | L | FERTIG | Claude Code, Entwurf/Abnahme / claude/qa / 2026-12-15 | v5.448 · [Prüfnachweis](#qa-prüfnachweis) · a–i geprüft, 3 Fehler behoben (Offline-Start, Einheiten-Bildzeit, KI-LKW pendelte) · Befund: Leicht schlägt Normal und Schwer, Ruckeln im Belastungstest · Daniel 2026-12-16 freigegeben |
| REL | 6 | Frontline 6.0 Release | QA | Opus | S | WARTET | Claude Code, Umsetzung und Messung / claude/rel / 2026-12-16 | v6.0 · 7d9793ad · [REL-Prüfnachweis](#rel-prüfnachweis) |

## Umfang und Abnahmekriterien je Paket
### BAS – Baseline, Bestandsaufnahme, Abnahmeziele
Bestandsaufnahme je Paket (was existiert schon, echte Lücke). Feste Seeds, Referenzbilder bei Tag/Nacht/Wetter, Desktop/iPad/Android, KI- und Wirtschaftsmetriken, bench3d, Simulationszeit je Schritt bis zum Einheitenlimit (Worker-Gate). Messwerte und verbindliche Zielbudgets in `frontline6immersion-baseline.md`. Kleine kuratierte Referenzbildauswahl dauerhaft in `docs/superpowers/plans/frontline6immersion-references/` sichern (nur eigene Spielszenen, komprimiert, mit Seed/Kamera/Version/Wetter/Detailstufe und relativen Links); übrige Smoke-Artefakte nicht committen. ART ergänzt freigegebene Sollbilder im selben Ordner. Frage an Daniel: Heißt „größere Armeen“ Einheitenlimit erhöhen (eigenes Paket) oder nur weniger Mikromanagement?

### ERR – Simulationsfehler sicher behandeln
`core/loop.js` fängt Fehler heute ab und lässt das Spiel bewusst weiterlaufen. Neu: beim ersten Simulationsfehler laufende Tick-Schleife sofort abbrechen (auch bei mehreren fälligen Schritten), Partie pausieren und als inkonsistent markieren; Diagnose mit Version/Seed/Schritt/Zustand und Replay-Export bis zum letzten vollständig abgeschlossenen Tick, sofern verlässlich; Fehlerzustand nur getrennt als Diagnose exportieren, niemals regulären Spielstand oder Cloud-/Autosave überschreiben, keine Match-Wertung. Letzten gültigen Stand laden oder neu starten; Weiterlaufen ausschließlich explizit im Debug-Modus, ohne Wertung oder reguläres Speichern des fehlerhaften Laufs. Renderfehler weiter wie bisher (einmal melden), mit Zähler; Regressionstests.

### ART – Art Direction, Referenzszene, Licht-Basis
Palette, Teammarkierungen (vier Teams, weit herausgezoomt, Rot-Grün-Schwäche), Material- und Lichtreferenz; Panzer/F-16 als erhaltenswerte Referenz. Legt die Licht- und Tonkurven-Basis fest, damit GEO/BLD/MAT/FX unter dem endgültigen Licht abgestimmt werden. Je Grafikpaket prüfbare Ziele. Daniel nimmt Vergleichsbilder ab.

### AIREF – Kampf-KI modularisieren
`ai/army/combat.js` nach Verantwortlichkeiten aufteilen; Verhalten, Golden-Prüfsummen, `npm run metrics` und öffentliche Schnittstellen exakt unverändert.

### UX – Bedienkonzept und Informationshierarchie
UI-Vertrag für Verbandskarte, Automatik-Schalter und Zoomstufen (Ergebnis: [frontline6-ux.md](../specs/frontline6-ux.md); strategisch = Lagekarte); Maus/Touch, progressive Offenlegung; baut auf Kontrollgruppen, Formationen, Befehlskarte und Detailstufen auf. Zusätzlich fachlicher Frontlinienentwurf mit Daniel in `docs/superpowers/specs/frontline6-front.md`: Abgrenzung zu bestehenden Gebietsregeln, Versorgung/Wirtschaft, KI-Zielvertrag, Darstellung, Sicht und Save/Replay-Vertrag. Daniel gibt beide Entwürfe frei, bevor GRP/AISTR starten; FRONT implementiert später.
**Daniel, 2026-12-13:** Die dynamische Frontlinie entfällt (passt nicht zum Spiel); Begründung und Abgrenzung in [frontline6-front.md](../specs/frontline6-front.md). Paket FRONT gestrichen.

### SND – Sound und Atmosphäre
`audio/`: Distanzfilter, Umgebungs- und Motorgeräusche, Übergänge der dynamischen Musik. Ton bleibt mit WebAudio erzeugt (keine Audiodateien, PRD §14); Funkmeldungen mit Stimme nur nach Daniels Entscheidung.

### REPLAY – Replay-Lückenprüfung
Replays gibt es (PRD §16a, `game/replay.js`). Je Kriterium (Seed, Version, Start, tickgenaue Befehle, Prüfsummen, KI rechnet neu, offline) Nachweis oder Lücke; nur kleine Lücken schließen. Zusätzlich verbindlichen Vertrag für Prüfsummen, neue Simulationszustände, Replay-/Save-Versionierung und alte Dateien definieren (GRP/AISTR/AUTO/STYLE; FRONT entfällt; Ergebnis: [frontline6-replay.md](../specs/frontline6-replay.md)); Tests müssen Zustandsabweichungen gezielt erkennen. Ohne Implementierungslücke: FERTIG „bereits vorhanden“, mit dokumentiertem Vertrag. **Aus BAS (Daniel 2026-12-13):** Eingestiegene Einheiten (Passagiere von Hubschraubern und Schützenpanzern) fallen aus `game.units` und damit aus `stateValue`; sie in die Prüfsumme aufnehmen, mit Negativtest (geänderter Passagier → andere Prüfsumme). Golden-Prüfsummen ändern sich dadurch begründet (Prüfschemaänderung).

### TRUST – Vertrauensgrenze prüfen
`api/match.php`, `docs/prd/konto.md` („Ehrlichkeit“, „Grenzen des Schutzes“): Bedrohungsmodell vervollständigen, Token-Grenzen testen, nirgends „geprüft“ anzeigen. Keine neue Serverlogik; Rangliste erst mit serverseitiger Prüfung als eigenes Paket.

### WORK – Web-Worker-Gate
Entscheidung mit den Messwerten aus BAS. No-Go: begründet abschließen; Main-Thread-Architektur bleibt. Go: isolierter Prototyp mit Snapshot/Deltas, gleiche Prüfsummen, Latenz/Transferkosten; verbindlicher Vertrag für Befehle, Zustandsbesitz, Snapshot/Deltas, Save/Replay und Fehlerbehandlung vor GRP/AISTR festlegen. Entscheidung über Übernahme mit Daniel; ein produktiver Umbau braucht ausdrücklich freigegebenes, separat geplantes Paket mit Abhängigkeiten vor den betroffenen Implementierungen. WORK erst nach dokumentierter Architekturentscheidung FERTIG; kein unfertiger Prototyp auf main.

### GEO – Terrain und Landschaft
`ground3d.js`, `grass3d.js`, `nature3d.js`: ART-Ziele (Farbvariation, Übergänge, Bodendetails) auf vorhandenen Bodenflecken, Gras, Bäumen; Draw-Call-Budget einhalten.

### BLD – Gebäude und Stadt
`townstyles3d.js`, `town3d.js`: Proportionen, Fassadenalterung, Dachvariation; Lesbarkeit der Gebäudetypen erhalten.

### MAT – Einheiten und Materialien
`units3d.js`, `shade3d.js`, `solids3d.js`: natürliche Tarnung, dezente, eindeutige Teammarker, Oberflächen; Panzer/F-16 nicht unnötig ersetzen.

### FX – Gefechtsatmosphäre
`fx3d.js`: vorhandenen Rauch, Staub, Erde, Kampfspuren nach ART verbessern; Teilchenzahl und Lebensdauer im langen Lauf messen und begrenzen.

### GLB – Vorhandenen GLB-Piloten bewerten
Pilot existiert (`?modelle=glb`, Kampfpanzer, `render/units/meshunit.js`, `tools/glb2mesh.mjs`). Größe, LOD, Lizenz, Aussehen messen; Entscheidung: übernehmen, ein weiteres Modell, oder entfernen. No-Go ist ein Abschluss.

### GRP – Persistente Verbände
Verbände im Spielzustand (Name, Sollstärke, Status, Formation), Befehle über `game.issue`, Save-Migration, Replay-Test, Tests für Verlust/Auflösung; Kontrollgruppen bleiben.

### AISTR – Strategische KI-Ebene
Strategieziele und Ressourcenprioritäten über der bestehenden Fach-KI (`AI.think`); deterministisch, gleiche Regeln, Zustand im Spielstand; KI-vs-KI-Verhaltensmetriken. Golden/metrics begründet neu. **Aus BAS (Daniel 2026-12-13):** Die Teams denken schon versetzt (`AI` Konstruktor, `timer` und `cityTimer` je Team, seit v5.93). Die Spitzen kommen aus einem einzelnen Denkschritt einer KI: dessen Arbeit feiner auf mehrere Simulationsschritte verteilen (z. B. Phasen von `think()` reihum, Stadt-KI und Armee nicht im selben Schritt), deterministisch und mit Zustand im Spielstand; vorher je Phase messen, welche teuer ist. Zeigt die Messung keinen klaren Gewinn (keine einzelne teure Phase, die sich mit kleiner Änderung verschieben lässt), entfällt die Verteilung: Messwerte und Begründung im Fortschrittsprotokoll, kein komplizierterer Code für seltene Spitzen. Abnahme mit `tools/f6-simbench.mjs` bzw. der Aufteilung Spiel/KI aus Baseline §3: Zahl der Schritte über 16,7 ms (heute Seed 7, 10 min: 14 durch KI, 2 durch das Spiel) nicht höher als vorher, Ziel deutlich weniger.

### CITYPERF – Stadt-KI-Spitzen senken
**Aus AISTR (Daniel 2026-12-13):** Jede KI-Spitze über 16,7 ms enthält die Stadt-KI (allein 11–43 ms), vor allem die Bahnhofssuche (bis 35 ms) und das Setzen der Stadtzellen (bis 30 ms). Beides billiger machen (z. B. Kandidaten zwischenspeichern, Suche begrenzen), ohne das Ergebnis zu ändern. Abnahme: Golden, metrics und econ zahlengleich; mit `tools/f6-simbench.mjs` bzw. Aufteilung Spiel/KI (Baseline §3, Seed 7, 10 min) kein KI-Schritt über 16,7 ms, mindestens deutlich weniger als vorher; Messwerte vorher/nachher als „### CITYPERF-Prüfnachweis“. Startet nach AISTR (gleiche Dateien in `js/ai`).

### GRADE – Grafik-Feinabstimmung
`post3d.js`/`lights3d.js`: Feinabstimmung auf der ART-Licht-Basis über alle Stimmungen und Detailstufen; Vorher/Nachher-Bilder, Lesbarkeit, Performance.

### AUTO – Optionale Routineautomatisierung
Sollstärke, Nachschub, Reparatur, Stadtprioritäten, Luftbereitschaft, Forschungswarteschlange; läuft in der Simulation, Schalter als Befehle (Save/Replay); vorhandene Automatiken ergänzen; Standard aus, manuell übersteuerbar.

### ZOOM – Strategische Zoomstufen
Nah, taktisch, strategisch nach dem UI-Vertrag aus UX (strategisch = Lagekarte der ganzen Karte, kein tieferer 3D-Zoom), auf den vorhandenen Detailstufen; Symbolaggregation je Verband, Versorgungsnetz, Minimap; Touch/Maus und Auswahl.

### STYLE – KI-Persönlichkeiten
Aggressor, Verteidiger, Ökonom, Technologe, Luftwaffe, Opportunist als Gewichtssätze der Strategieebene; getrennt von Schwierigkeit, je Seed reproduzierbar, messbar unterschiedlich.

### QA – Integration und Abnahme
Gesamttests, KI-/Wirtschaftsmetriken und bench3d gegen BAS, Browser-Smoke und lange Läufe, Laden alter Spielstände, Replay einschließlich gezielter Abweichungstests für neue Zustände, PWA, visuelle Abnahme, Balancing mit KI-Profilen; Daniel prüft reale Geräte; Blocker beheben.

### REL – Frontline 6.0 Release
Daniel nimmt ab. `tools/release.mjs` um `--major` ergänzen (mit Test), dann Release-Mechanik gemäß CLAUDE.md, vollständige Tests, main/Deploy prüfen; keine manuelle Versionsänderung.

## Zurückgestellt
- **FRONT – Dynamische Frontlinie** (vorher Welle 4): am 2026-12-13 von Daniel gestrichen, „passt nicht zum Spiel“. Keine Idee in `docs/prd/ideen.md`. Gebiet regeln weiter Konfliktzone, Flaggen/Tickets, Viertel-Sperre, Baugebiet und FOB-Radien ([frontline6-front.md](../specs/frontline6-front.md)); die Lagekarte (ZOOM) zeigt diese vorhandenen Gebiete.
- **LLM-General-Pilot** (vorher Paket LLM, Welle 4): am 2026-12-12 auf Daniels Wunsch aus dem Plan genommen. Bleibt Idee in `docs/prd/ideen.md` (2026-10-27). Offene Punkte bei Wiederaufnahme: Laufort (lokal oder API mit Spielerschlüssel) gegen Offline/keine CDNs, nur validierte Strategieratschläge statt Befehle, Ratschläge müssen tickgenau im Replay aufgezeichnet werden (Replays enthalten heute nur Spielerbefehle).

## Reihenfolge und Parallelität

| Welle | Parallel ausführbare Stränge (nach Freigabe und Dateireservierung) |
|---|---|
| 0 | BAS zuerst: Bestandsaufnahme, Messung, Zieldefinition, Worker-Gate. |
| 1 | ERR, ART, AIREF, UX (UI-Vertrag), SND; REPLAY-Vertrag, TRUST, WORK-Gate inkl. bedingtem Prototyp und Architekturentscheidung. |
| 2 | GEO, BLD, MAT, FX, GLB (Grafik, getrennte Dateien); GRP; AISTR. |
| 3 | GRADE; AUTO, ZOOM, STYLE. |
| 4 | — (FRONT entfällt, Daniel 2026-12-13) |
| 5–6 | QA als Integrations-Gate, danach REL. |

Empfohlen: höchstens drei implementierende Agents gleichzeitig plus ein Mess-/Testagent. Grafik-Pakete bearbeiten getrennte Dateien, koordinieren aber gemeinsame Shader (`shade3d.js`, `post3d.js`), Renderer, BALANCE und sw.js über das Fortschrittsprotokoll. AUTO und ZOOM teilen Controller/HUD-Dateien: nur seriell schreiben. GRP, AUTO und STYLE ändern den Spielstand: Migrationen seriell. Gemeinsame Integration (PRD, Hilfe, Feature-Landkarte, sw.js, Release) seriell. Keine Parallelität erzwingen, wenn die Schreibmengen kollidieren. WORK und REPLAY müssen vor GRP/AISTR abgeschlossen sein (bei WORK ist dokumentiertes No-Go ausreichend); AUTO/ZOOM erben die GRP-Abhängigkeiten. Gemeinsame Schnittstellen und Prüfsummenänderungen seriell integrieren. Bei konkurrierenden Claims: kein Force-Push, nach abgelehntem Push main neu lesen und Reservierung erneut prüfen.

## Abhängigkeitsdiagramm
Eigenständige Quelle: [frontline6immersion.mmd](frontline6immersion.mmd). Nur Abhängigkeiten, kein Status; bei Planänderungen beide gleich halten.

```mermaid
flowchart TD
  BAS["BAS: Baseline und Abnahmeziele"]
  ERR["ERR: Simulationsfehler sicher behandeln"]
  ART["ART: Art Direction, Referenzszene, Licht-Basis"]
  AIREF["AIREF: Kampf-KI modularisieren"]
  UX["UX: Bedienkonzept (UI-Vertrag)"]
  SND["SND: Sound und Atmosphäre"]
  REPLAY["REPLAY: Replay-Lückenprüfung"]
  TRUST["TRUST: Vertrauensgrenze prüfen"]
  WORK["WORK: Worker-Gate und Architekturvertrag"]
  GEO["GEO: Terrain und Landschaft"]
  BLD["BLD: Gebäude und Stadt"]
  MAT["MAT: Einheiten und Materialien"]
  FX["FX: Gefechtsatmosphäre"]
  GLB["GLB: GLB-Pilot bewerten"]
  GRP["GRP: Persistente Verbände"]
  AISTR["AISTR: Strategische KI-Ebene"]
  CITYPERF["CITYPERF: Stadt-KI-Spitzen senken"]
  GRADE["GRADE: Grafik-Feinabstimmung"]
  AUTO["AUTO: Optionale Routineautomatisierung"]
  ZOOM["ZOOM: Strategische Zoomstufen"]
  STYLE["STYLE: KI-Persönlichkeiten"]
  QA["QA: Integration und Abnahme"]
  REL["REL: Frontline 6.0 Release"]
  BAS --> ERR
  BAS --> ART
  BAS --> AIREF
  BAS --> UX
  BAS --> SND
  BAS --> REPLAY
  BAS --> TRUST
  BAS --> WORK
  ART --> GEO
  ART --> BLD
  ART --> MAT
  ART --> FX
  ART --> GLB
  UX --> GRP
  WORK --> GRP
  REPLAY --> GRP
  AIREF --> AISTR
  UX --> AISTR
  WORK --> AISTR
  REPLAY --> AISTR
  GEO --> GRADE
  BLD --> GRADE
  MAT --> GRADE
  FX --> GRADE
  GRP --> AUTO
  GRP --> ZOOM
  UX --> ZOOM
  AISTR --> STYLE
  ERR --> QA
  SND --> QA
  REPLAY --> QA
  TRUST --> QA
  WORK --> QA
  GLB --> QA
  GRADE --> QA
  AUTO --> QA
  STYLE --> QA
  AISTR --> CITYPERF
  CITYPERF --> QA
  QA --> REL
```

## Verbindliche Qualitätsregeln
- Vor jedem Paket CLAUDE.md lesen, aktuellen main und CI prüfen. Messungen vor Änderungen an realen Seeds. Nicht auf rotem main weiterbauen.
- Erst Bestand prüfen (Feature-Landkarte, Code), dann bauen: Vorhandenes erweitern statt duplizieren.
- Simulation DOM-frei und deterministisch, Spieler/KI nur über game.issue, Renderer liest nur; Konfigurationswerte in js/data. Keine CDNs; Browserdateien im Service Worker registrieren.
- Änderungen an PRD, Hilfe, Feature-Landkarte, Modulindex und docs/changes gemäß Repo-Regeln; npm run docs/index wo erforderlich. Versionsvergabe ausschließlich npm run release beim Zusammenführen.
- Pakettests, npm run test:quick, npm test vor Push; bei KI/Wirtschaft npm run metrics/econ, bei Grafik npm run bench3d und npm run smoke -- --device all. Reale Zielgeräte prüft Daniel (Checkliste aus BAS). Testergebnisse und Commit im Statusnachweis.
- Golden-Prüfsummen: AIREF und Grafikpakete ändern sie nicht. GRP, AISTR, STYLE und AUTO erweitern Save/Replay und `stateValue`/`stateSum` um alle neuen relevanten deterministischen Zustände (inkl. Sollstärken, Mitgliedschaft, Strategie-/Automatikzustand, KI-Gedächtnis soweit erforderlich); KI-Zustand muss bei Aufnahme und Wiedergabe konsistent verfügbar sein. Prüfsummenformat und Versionskompatibilität ausdrücklich prüfen, gezielte Negativtests für geänderte Zustände ergänzen. Golden-Referenzen nur bei begründeter Regel-/Prüfschemaänderung aktualisieren; `npm run metrics -- --update` nur für Metrikreferenzen, nicht als Ersatz für Golden-Tests.
- Baseline legt quantitative Framezeit-, Speicher-, KI- und Wirtschaftstoleranzen fest; keine erfundenen Messwerte. Kein Paket fertig bei ungeklärter Regression.
- Worker- und GLB-Pilot: Go/No-Go nach Messung; kein verpflichtender Umbau ohne Nutzen. Keine Rangliste oder kompetitive Kontowirtschaft ohne serverseitige Vertrauensprüfung.
- Release-Gate: alle Pakete fertig oder als begründete No-Go-Entscheidung abgeschlossen, keine offenen Release-Blocker, Daniel hat Grafik/Gameplay abgenommen.

## Fortschrittsprotokoll
| Datum | Paket | Änderung | Modell / Agent | Commit / Nachweis |
|---|---|---|---|---|
| 2026-12-16 | REL | `npm run release -- --major` (erster Eintrag v6.0, weitere zählen weiter, `--dry` geht auch); Eintrag „Frontline 6.0“; belegt, dass nichts an der Hauptversion 5 hängt (Spielstand v5.448 lädt und läuft in v6.0, Replay v5.448 wird mit der Versionsmeldung abgelehnt). Release v6.0 integriert. WARTET auf Daniels Abnahme (Startmenü zeigt v6.0, Offline-Start nach dem Update, alter Spielstand lädt). | Claude Code, Umsetzung und Messung | v6.0 · 7d9793ad · npm test 1548 grün · [REL-Prüfnachweis](#rel-prüfnachweis) |
| 2026-12-16 | QA | Daniel gibt Integration und Abnahme frei → FERTIG. | Daniel / eingetragen von Claude Code | v5.448 · 56e22e47 · [QA-Prüfnachweis](#qa-prüfnachweis) |
| 2026-12-16 | QA | Daniels Geräteprüfung (Desktop): KI-LKW pendelten an der Hauptstadt (Route Rathaus → Lager, seit „Rathaus und Lager“) → behoben, Test in `pickupai`; Ruckeln im Belastungstest nachgestellt (KI-Denkschritt plus Spielschritt über 16,7 ms, kein Rückschritt gegen BAS) → Befund 5 mit Vorschlag. QA bleibt WARTET (iPad, Handy). | Claude Code | v5.448 · [QA-Prüfnachweis](#qa-prüfnachweis) |
| 2026-12-15 | QA | Integration und Abnahme gegen BAS: npm test dreimal grün, metrics/econ, bench3d/simbench, sechs 60-min-Läufe, alte Spielstände, Replay mit Abweichungstests, alle Smoke-Varianten, Sichtprüfung, Balancing. Zwei Blocker behoben: Service Worker wurde nie registriert (Offline-Start), Einheiten-Geometrie je Bild neu gebaut (stress 35–60 → 1,6 ms); citynet-Prüfung begründet auf 10 Werke; `tools/f6-duel.mjs`, `tools/smoke-pwa.mjs`. Befunde: Leicht schlägt Normal (39/40) und Schwer (38/40), Blau-Seitenvorteil ≈ 70 %, Ökonom schickt festsitzende Einheiten erneut, FOB −25 %. → WARTET (Daniels Geräteprüfung). | Claude Code | v5.447 · [QA-Prüfnachweis](#qa-prüfnachweis) |
| 2026-12-15 | STYLE | Sechs KI-Persönlichkeiten (Aggressor, Verteidiger, Ökonom, Technologe, Luftwaffe, Opportunist) als Gewichtssätze der Strategieebene (`STYLE_*` in `js/data/ai.js`), je Seed über `game.rng` gezogen, nicht angezeigt, in Spielstand, Prüfsumme und Replay-Start; messbar verschieden (Zielanteile, erste Welle, Luft, Forschung). Schwer bleibt ohne Strategie: sechs Abstimmungen 14–19 von 40 Duellen, Ziel 20. Leicht und Schwer bitgleich. Golden `play` und metrics-Referenz begründet neu. Daniel gibt frei (2026-12-15) → FERTIG. | Claude Code, Entwurf/Abnahme und Umsetzung | v5.445 · d5c3a17 · npm test 1532 grün · [STYLE-Prüfnachweis](#style-prüfnachweis) |
| 2026-12-15 | GRADE | Daniel gibt die Grafik-Feinabstimmung frei → FERTIG. | Daniel / eingetragen von Claude Code | v5.444 · df7e494 · [GRADE-Prüfnachweis](#grade-prüfnachweis) |
| 2026-12-15 | GRADE | Feinabstimmung auf der ART-Licht-Basis: Abendrot und Mondlicht färben weniger (`MOODS.evening.mult`, `night.mult`, `post3d.mood.evening/night`), Gefechtslicht-Flecken gedämpft (`lights3d.flash.spotK`, Detailstufe „Niedrig“ ohne ausgebrannte Scheiben). Teamabstand nachts auf „Hoch“ +60 %, `bench3d` in allen Zeilen zahlengleich. Fotowerkzeug `tools/gradeshots.mjs`. WARTET auf Daniels Sicht- und Geräteprüfung. | Claude Code, Umsetzung | v5.444 · df7e494 · npm test 1525 grün · Smoke 7 Geräte 63/63 · [GRADE-Prüfnachweis](#grade-prüfnachweis) |
| 2026-12-15 | TRUST | Daniel gibt die Prüfung der Vertrauensgrenze der Kontowirtschaft frei → FERTIG. | Daniel / eingetragen von Codex | v5.443 · a1dbf6d9 · [TRUST-Prüfnachweis](#trust-prüfnachweis) |
| 2026-12-15 | TRUST | Vertrauensgrenze der Konto-Kasse und der Partie-Infos dokumentiert, Token-Ablehnungen getestet, Texte in Hilfe, Startmenü und Spielstatistik präzisiert. WARTET auf Daniels Freigabe. | Codex, Umsetzung und Abnahme | v5.443 · 48708d1e · npm test 1525 grün · [TRUST-Prüfnachweis](#trust-prüfnachweis) |
| 2026-12-15 | CITYPERF | Daniel gibt die Senkung der Stadt-KI-Spitzen frei → FERTIG. | Daniel / eingetragen von Claude Code | v5.442 · 932aa5d · [CITYPERF-Prüfnachweis](#cityperf-prüfnachweis) |
| 2026-12-15 | CITYPERF | Stationssuche der Stadt-KI (`parkSite`) mit Zwischenspeicher je Zelle, Feindnähe-Karte (`enemyNear`) zeilenweise gestempelt und ohne Zeichenkette geprüft; Messwerkzeug `tools/f6-cityperf.mjs`. Die vier reproduzierbaren KI-Spitzen (21–59 ms) entfallen, der sichere Höchstwert sinkt von 34,1 auf 13,0 ms (Eroberung, Seed 7, 10 min); einzelne Ausreißer im Kaltlauf bleiben. Ergebnisse identisch (Prüfsummen 6 Partien, metrics, econ). WARTET auf Daniels Freigabe. | Claude Code, Umsetzung | v5.442 · npm test 1518 grün · [CITYPERF-Prüfnachweis](#cityperf-prüfnachweis) |
| 2026-12-15 | BLD | Daniel gibt Gebäude und Stadt frei → FERTIG. | Daniel / eingetragen von Claude Code | v5.441 · 92ef6f7e · [BLD-Prüfnachweis](#bld-prüfnachweis) |
| 2026-12-15 | BLD | Fassadenalterung, unterscheidbare Dächer, Grundstücksrasen und Winterkronen. WARTET auf Daniels Sicht- und Geräteprüfung. | Claude Code, Umsetzung | v5.441 · 38290657 · 1517 Tests grün · [Prüfnachweis](#bld-prüfnachweis) |
| 2026-12-12 | PLAN | Plan erstellt; keine Implementierung begonnen | GPT-6.2 (Planung) | — |
| 2026-12-12 | PLAN | Review übernommen: REPLAY, TRUST, GLB, WORK gekürzt; Abhängigkeiten GRP, FRONT, QA korrigiert; Licht-Basis zu ART; Status nur in der Tabelle; LLM zurückgestellt | Opus-Rolle (Review) | frontline6immersion-prompts.md |
| 2026-12-13 | PLAN | Zweitreview: Replay-Vertrag, frühes Worker-Gate mit Architekturentscheidung, sichere Fehlerbehandlung, früher Frontlinienentwurf, dauerhafte Bildreferenzen, optionaler Modellname; Abnahme durch Daniel/Review-Agent ausstehend | GPT-6.2 (Planung) | — |
| 2026-12-13 | PLAN | Drittreview: Koordination für mehrere Werkzeuge (Claim-Dateien, Integrationssperre, Status WARTET, Tabelle nur beim Integrieren); ERR auf M; Zweitreview übernommen | Opus-Rolle (Review) | frontline6immersion-claims/README.md |
| 2026-12-13 | BAS | Baseline gemessen (bench3d, Referenzbilder, Simulationszeit mit neuem tools/f6-simbench.mjs, metrics, econ), Bestandsaufnahme, Worker-Gate (Vorschlag No-Go), Budgets; WARTET auf Daniels Freigabe der Budgets, Gerätewerte und Antwort zu „größere Armeen“ | Claude Code, Opus-Rolle | npm test 1458 grün, 0 Fehlschläge; test:quick grün |
| 2026-12-13 | BAS | Daniel gibt die Budgets (Baseline §6) frei → FERTIG. Gerätewerte (§7) nicht erhoben; Daniel entscheidet ohne sie | Daniel / eingetragen von Claude Code | Baseline |
| 2026-12-13 | WORK | Daniel: Worker No-Go → FERTIG. Architekturvertrag: Simulation bleibt im Hauptthread; GRP/AISTR bauen auf dem heutigen Spielzustand, Save und Replay auf | Daniel / eingetragen von Claude Code | Baseline §4 |
| 2026-12-13 | PLAN | Daniel: Ziel „weniger Mikromanagement“ bei heutiger Armeegröße, kein Paket für ein höheres Einheitenlimit | Daniel / eingetragen von Claude Code | Baseline §5 |
| 2026-12-13 | PLAN | Daniel: Baseline §8 Punkt 2 und 3 übernommen (REPLAY: Passagiere in die Prüfsumme; AISTR: KI-Denkschritte versetzen) | Daniel / eingetragen von Claude Code | Baseline §8 |
| 2026-12-13 | PLAN | Korrektur Daniel: Versatz der KI-Teams gibt es schon (v5.93); AISTR verteilt stattdessen die Arbeit innerhalb eines Denkschritts auf mehrere Schritte | Daniel / eingetragen von Claude Code | Baseline §4, §8 |
| 2026-12-13 | PLAN | Daniel: Worker bleibt No-Go (Abbild des Spielzustands 57 ms, Wiederherstellen 67 ms, 2,4 MB bei Minute 20; 47 UI-/Render-Dateien lesen das Spiel direkt). AISTR darf die Verteilung der KI-Arbeit begründet weglassen, wenn die Messung keinen klaren Gewinn zeigt | Daniel / eingetragen von Claude Code | — |
| 2026-12-13 | UX | UI-Vertrag für Verbände, Automatik und Zoomstufen (frontline6-ux.md, Skizze); Daniel entschied: Gruppe → Verband, strategisch = Lagekarte, globale Automatik in der Verbandsleiste. Keine Codeänderung. WARTET auf Daniels Freigabe des Vertrags (offen u. a.: M statt Tab für die Lagekarte) | Claude Code, Entwurf/Abnahme (Opus-Rolle) | npm test 1458 grün, 0 Fehlschläge; test:quick 45 grün |
| 2026-12-13 | PLAN | Daniel: keine dynamische Frontlinie („passt nicht zum Spiel“) → FRONT gestrichen (Zurückgestellt), aus Diagramm und QA-Abhängigkeiten entfernt; ZOOM zeigt keine Frontlinie, AISTR braucht keinen Frontlinienvertrag | Daniel / eingetragen von Claude Code | frontline6-front.md |
| 2026-12-13 | UX | Daniel gibt den UI-Vertrag frei → FERTIG. M für die Lagekarte, sonst die Empfehlungen: Lagekarte gedreht wie die Minimap, Abzeichen auch für einfache Gruppen, armeeweite Automatik zusätzlich in Forschungs-, Stadt- und Fliegerhorst-Bedienung | Daniel / eingetragen von Claude Code | frontline6-ux.md; test:quick grün |
| 2026-12-13 | REPLAY | Kriterien geprüft (alle vorhanden, Tabelle im Vertrag §1); Lücken geschlossen: Passagiere in `stateValue` (Prüfschemaänderung, Golden-Läufe nur an Prüfpunkten mit Passagieren an Bord neu, 120-s-Werte gleich), Passagier-Munition nach dem Laden (`restoreAccessors`, Ladefehler durch die neue Prüfsumme gefunden), Test für verschachtelte Befehle. Vertrag für GRP/AISTR/STYLE/AUTO: frontline6-replay.md (REPLAY_FORMAT 1 und SAVE_FORMAT 6 bleiben; KI-Zustand in der Prüfsumme mit AISTR). Vorschlag an Daniel: Prüfsumme um Tickets, Forschung, Wetter u. a. erweitern (§9) | Claude Code, Entwurf/Abnahme (Opus-Rolle) | 323f038, c01ff01; npm test 1461 grün, 0 Fehlschläge; metrics vorher = nachher (Summe Stahl 7116/4243 … Pkt 68/6) |
| 2026-12-13 | ART | Bildsprache in docs/prd/art-direction.md (§18, in PRD.md verlinkt), erweiterte Referenzszene (Zoom 2, Gefecht), ehrliche 6×3-Fotobewertung, Panzer/F-16-Referenz, Hex-Palette, rot-grün-sichere 4-Team-Markierungen (Machado Deuteranopie 0,400 statt 0,117; Protanopie 0,429 statt 0,102) und 10 kuratierte Referenz-/Sollbilder (je < 200 KB, Ordner 3,14 MB). Kleine Licht-Basis-Abstimmung (post3d.js, mood.js, BALANCE.post3d/gloss3d/shadows3d/lights3d: Nacht-Kontrast 0,08, weichere Vignette/Tilt-Shift, hellerer Mondschein/Spitzlichter, Nachtnebel max 0,38). Prüfbare Ziele für GEO, BLD, MAT, FX, GRADE. WARTET auf Daniels Freigabe von Dokument und Sollbildern | Antigravity, Entwurf/Abnahme | 275273c (v5.430); bench3d, Golden, metrics (Summe Stahl 7116/4243 … Pkt 68/6) und econ exakt zahlengleich zu BAS; 326/326 3D-/Render-/Doku-/Golden-/Altlasten-Tests + test:quick 45/45 grün; Browser desktop/tablet/phone 0 Fehler |
| 2026-12-13 | GRP | Verbände als Spielzustand (`game.squads`, `js/game/squads.js`): Platz, Name, Mitglieder, Sollstärke je Typ, Formation, „manuell“, Status bereit/im Gefecht/geschwächt/füllt auf (Schwellen `BALANCE.squad`), Platz `auto` für AUTO. Befehle squadForm, squadMembers, squadRename, squadTarget, squadFormation, squadRecall, squadDisband; Tote fallen heraus, leerer Verband bleibt bis Auflösen. Spielstand ohne neues Format (alte Stände laden ohne Verbände), `stateValue.squads` nur mit Verbänden (Negativtests Vertrag §6). Oberfläche: Verbandsleiste (Chips, Plus-Chip, Halten 0,5 s, Kontextmenü), Verbandskarte (Telefon: Fenster über ⋯), Strg/Umschalt+Ziffer, Replay nur lesend. Smoke-Fotos desktop, tablet, phone, ipadair, ipadairhoch. WARTET auf Daniels Prüfung auf iPad und Telefon | Claude Code, Entwurf/Abnahme (Opus-Rolle) | npm test 1471 grün, 0 Fehlschläge; metrics-Summen und econ Minute 25 gleich der Baseline (Stahl 7116/4243, Ausbildung 160/154, Stadt 1327/1022; econ Seed 3 26,4/65,4 · 58/58 · 2276/3056) |
| 2026-12-13 | ART | Daniel gibt Bildsprache (docs/prd/art-direction.md), Licht-Basis (v5.430) und Referenz-/Sollbilder frei → FERTIG. Folgepakete GEO, BLD, MAT, FX und GLB sind damit freigegeben | Daniel / eingetragen von Antigravity | 6335c61; docs/prd/art-direction.md; test:quick grün |
| 2026-12-13 | AIREF | combat.js von 2335 auf 257 Zeilen, acht neue Module. 56 Methodenkörper und Reihenfolge identisch. | Codex, Umsetzung | 89f978e, b3a32aa, d7f77a0 · [Vorher/Nachher](#airef-prüfnachweis) · npm test 1468 grün |
| 2026-12-13 | GRP | Daniel gibt GRP frei (Leiste, Chipgröße, Halten 0,5 s) → FERTIG. AUTO und ZOOM können starten | Daniel / eingetragen von Claude Code | — |
| 2026-12-13 | MAT | Vier Abnahmeziele aus art-direction §7, je ein Commit: **(1) Tarnung** Fahrzeug-Grundtöne nach §3 (Blaugrau, Erd-Anthrazit, Feldgrau-Oliv, Wüstensand), Luftfahrzeuge graue Zelle mit 20 % Teamstich; **(2) Lesbarkeit** `BALANCE.teamColors` auf `#3b82f6 #c9362c #1ea886 #f0c946`, Form-Codes ▲ ◆ ■ ● als Symbol (`drawUnitSymbol`, dunkler Rand, heller Saum, Richtungsstrich) und als Dachzeichen am Fahrzeug (`units/emblem.js`, Shader in `units3d.js`, Geometrie für alle Teams gleich), dunkle Randplatte `#14181c` um jede `P.mark`-Fläche (`solids3d.js`), Werte in `BALANCE.teamMark`; **(3) Infanterie** Uniform `#5a6148` (Winter `#cfd5da`, Schlüssel `camo: 'winter'`), Helmband und Schulterstücke in Teamfarbe; **(4) Schmutz** `BALANCE.unitDirt`, Vertex-Attribut `aDirt`, fleckig und weniger Glanz am Boden. `shade3d.js` unverändert, Panzer- und F-16-Geometrie unverändert. Rot-Grün-Foto (Machado Deuteranopie, Filter im Browser): vorher Rot und Grün gleich, nachher vier Formen; Rot bleibt dort der dunkelste Ton. Nachher-Bilder `mat-…` im Referenzordner (3,7 MB gesamt). Daniel gibt die Bilder frei → FERTIG | Claude Code, Umsetzung (Sonnet-Rolle) | 548f5ab, 4b526ee, a804b07 + Schmutz; bench3d stress Z 1: Draw 110 → 110, Schatten 107 → 107, Dreiecke 491 453 → 495 853 (+0,9 %), S-Drei 337 926 → 342 326, 20,56 → 20,61 MB, Upl/B 28 → 28; Z 0,5: Draw 155,2 → 155,2, Dreiecke 793 087 → 793 647, 27,77 → 27,80 MB, Upl/B 24,19 → 24,19; übrige Szenen Draw und Dreiecke gleich (Budget aus §7 eingehalten); `test/mat.test.js` neu; test:quick 45 grün |
| 2026-12-13 | SND | WebAudio mit Distanzfilter, Wetter, Tagesstimmung und Stadtverkehr, Funk ohne Stimme (5 s Abstand), höchstens acht Motoren und sanften Musikübergängen. WARTET auf Daniels Hörprobe. | Codex, Umsetzung | v5.433 · 62225ae9, e472ad82 · npm test 1482 und test:quick 45 grün. Golden, metrics und econ zahlengleich. F2 in Chromium geprüft. Beide Langläufe mit Seed 3 ohne Browserfehler. Spitze gleichzeitig belegter Knoten 159 → 161 bei Grenze 256, zusätzlicher Belastungstest 302 → 231. |
| 2026-12-13 | GEO | Vier ART-Ziele (§7 GEO) je Commit umgesetzt: **(1) Winter ohne grüne Raseninseln** (`bigplan.js` LAWN_SNOW/SAND_SNOW für Kaserne, Fabrik, ATC, MDepot; `citylayer.js` saisonale Grundstücke, Uni-Rasen, Lichtungen); **(2) Mehrfarbige Wiese ohne Kachelmuster & weicher Schnee** (`ground3d.js` gedrehte Dual-Scale-Details 512/787 ohne UV-Warp, mehrfarbige Bodenflecken, weiche Schneeverwehungen ohne `tuftLit`-Grieseln); **(3) Saubere Übergänge** (`citylayer.js`/`ways3d.js` zweistufiger Bankett-Saum inkl. Winter & Asphalt-Patina, `grass3d.js` bilineare Vegetationsmaske, Clumping, `lotCover` inkl. Regierungsviertel, Baumfuß-Büschel + 8-Tris-TreeBase ab Zoom 0,85, `nature3d.js` Sapling-Fuß & Fels-AO); **(4) Budget & Detailstufen** (`test/grass3d.test.js`, Niedrig unverändert). Zufall nur über Lage-Hashes. 6 Nachher-Bilder `geo-…` im Referenzordner (4,69 MiB gesamt). WARTET auf Daniels Bildfreigabe. | Antigravity, Umsetzung | v5.434 · cf43c5c, b8e7875, bcf9b9d, 4ed3ac7, 0a91369 · [Vorher/Nachher](#geo-prüfnachweis) · bench3d im Budget (Z1 +1 Draw, Z0,5 unverändert) · Golden/metrics/econ zahlengleich · test:quick 45 grün |
| 2026-12-13 | SND | Daniel gibt Ton und Atmosphäre frei → FERTIG. | Daniel / eingetragen von Codex | v5.433 · 5e34c6de · npm test 1482 grün · GitHub-Workflow „Test“ grün |
| 2026-12-13 | GEO | Daniel gibt Terrain und Landschaft frei (Vorher/Nachher-Bilder `geo-…`, v5.434) → FERTIG. BLD kann starten. | Daniel / eingetragen von Antigravity | v5.434 · e932ebd · GitHub-Workflows „Test“ und „KI-Partien“ grün · test:quick 45 grün |
| 2026-12-13 | PLAN | Daniel: Grenze des Referenzordners frontline6immersion-references/ von 5 MB auf 10 MB angehoben (je Bild weiter höchstens 300 KB) | Daniel / eingetragen von Claude Code | — |
| 2026-12-13 | GLB | GLB-Pilot (`?modelle=glb`, `heavytank.js`, CC0 32kda/OpenGameArt) gegen gebauten Kampfpanzer (`armor.js` + MAT) gemessen: `bench3d stress` Z 1 Draw 110 → 110, Schatten 107 → 107, Dreiecke 496 301 → 493 701 (−2 600; Einzelmodell 1 358 vs 1 295 Tris, aber 1 652 → 3 006 Ecken +82 %, GPU-Puffer 67,6 → 116,0 KB +71,5 %, `stress` +83,3 KB); PWA-Dateigröße 19,3 + 3,1 KB roh / 11,4 KB gzip für 1 Panzer (~14× größer als `armor.js` je Fahrzeug). Optik & MAT: kein Dach-Formcode (`!type.includes('@')`), kein dunkler `#14181c`-Rand, kein `GUN`/`GLASS`-Kontrast, stilisierte Sci-Fi-Silhouette. Entscheidungsvorlage (a) Standard / (b) anderes schwaches Modell / (c) Pilot entfernen — Empfehlung **(c) Pilot entfernen (No-Go)**. Keine Codeänderung. WARTET auf Daniels Entscheidung | Antigravity, Entwurf/Abnahme | d6b0f1f · [GLB-Prüfnachweis](#glb-prüfnachweis) · 4 Fotos `glb-…` (Ordner 5,4 MB) · `test/meshunit.test.js` 2/2 & `test:quick` 45/45 grün |
| 2026-12-13 | PLAN | Daniel: neues Paket CITYPERF (Stadt-KI-Spitzen: Bahnhofssuche, Stadtzellen) nach AISTR-Messung; AISTR verzichtet auf die Verteilung von think() | Daniel / eingetragen von Claude Code | — |
| 2026-12-14 | AUTO | Auffüllen bis Sollstärke, Werkstatt und Bergepanzer, LKW-Nachschub, Forschung weiterführen, Stadtprioritäten und Vorgabe für neue Jets. Verbandskarte, Zahnrad und Fachfenster angebunden. WARTET auf Daniels Spielprüfung. | Codex, Entwurf und Umsetzung | v5.435 · npm test 1497 grün · Golden, metrics und econ zahlengleich · Simulation Natur +0,83 %, p95 +0,23 %, Last 300 -8,97 % · [AUTO-Prüfnachweis](#auto-prüfnachweis) |
| 2026-12-14 | AUTO | Daniel gibt die Routineautomatik frei → FERTIG. | Daniel / eingetragen von Codex | v5.435 · 70c156fd · [AUTO-Prüfnachweis](#auto-prüfnachweis) |
| 2026-12-14 | GLB | Daniel entscheidet **(c) Pilot entfernen (No-Go)** → FERTIG. Datenmodul `heavytank.js` (CC0), `meshunit.js`, `tools/glb2mesh.mjs`, `test/meshunit.test.js`, `?modelle=glb`-Zweig (`main.js`, `unitpaint.js`, `solids3d.js`, `unitpreview.mjs`), `sw.js`-Einträge und Doku (`units/CLAUDE.md`, `docs/testen.md`, `rezept-einheiten.md`, `feature-landkarte.md`, `art-direction.md`) entfernt; `npm run index` und Release v5.436 (`CACHE_VERSION` frontline-v438). | Daniel / umgesetzt von Antigravity | v5.436 · [GLB-Prüfnachweis](#glb-prüfnachweis) · `test:quick` 45/45, 81/81 Render-/3D-/Golden-/Assets-/Form-Tests & `deadcode` (0 ungenutzt) grün |
| 2026-12-14 | ZOOM | Nah, taktisch und Lagekarte mit GRP-Symbolen, Bündeln, Stadt und Versorgung. WARTET auf Daniels Geräte- und Sichtprüfung. | Codex, Entwurf und Umsetzung | 786da88 · npm test 1500 grün · v5.437 · Smoke 63/63 · Stress 0,35 unverändert 202,5 Draws / 1 011 380 Dreiecke, Lagekarte 0 / 0 · [Nachweis](#zoom-prüfnachweis) |
| 2026-12-14 | AISTR | Strategieebene der KI (Normal): Ziele ausbauen/Wirtschaft/Forschung/Luft/Angriff/verteidigen alle 20 s mit Haltezeit 45 s, Prioritäten für Wellen, Reserve, FOB, Verteidigung, Forschung, Luft, Stadt, Ausbildung; Wellenziel FOB bei dreifacher Überzahl in der Zone. KI bindet sich ans Spiel, `stateValue` in der Prüfsumme. Leicht und Schwer bitgleich. Verteilung von think() entfällt (CITYPERF). WARTET auf Daniels Spielgefühl. | Claude Code, Umsetzung / claude/friendly-gauss-bogjhi | v5.438 · [Prüfnachweis](#aistr-prüfnachweis) · npm test grün |
| 2026-12-14 | FX | Gefechtsatmosphäre (nur Bild, Detailstufe Niedrig unverändert): dichte, geneigte Rauchsäule mit Licht- und Schattenseite (`BALANCE.fx3d.plume`), weiche Flammen mit gefedertem Rand und Rußkragen über der Fensteröffnung, Staubfahne hinter fahrenden Fahrzeugen (`trail`, `vehicleDust3d`), kräftigere Krater, Rußringe und Kettenspuren (`BALANCE.tracks3d`). Messskripte `tools/fxstress.mjs`, `tools/fxmeasure.mjs`. WARTET auf Daniels Sichtprüfung der Bilder. | Claude Code, Umsetzung (Sonnet-Rolle) | v5.439 · [FX-Prüfnachweis](#fx-prüfnachweis) · npm test 1515 grün · metrics und bench3d zahlengleich · Smoke Desktop, Tablet, Telefon grün |
| 2026-12-14 | ERR | Simulationsfehler stoppen den laufenden Tick, sichern Spielstände und Wertung und öffnen den Fehlerdialog. Zeichenfehler werden gezählt. WARTET auf Daniels Browser-Freigabe. | Codex, Umsetzung | v5.440 · a55f0328 · npm test 1512 bestanden · Smoke 9/9 · Golden, metrics und econ zahlengleich · [ERR-Prüfnachweis](#err-prüfnachweis) |
| 2026-12-14 | AISTR | Daniel gibt die Strategieebene frei (v5.438) → FERTIG. Akzeptiert: Rot-Munition +30 % (über ±25 %), Schwer ohne Strategie, Leicht schlägt Normal. Idee „Schwierigkeitsstufen überarbeiten“ in ideen.md. Eingetragen neben der BLD-Sperre (Limit bis 23 Uhr), die unverändert bleibt. | Daniel / eingetragen von Claude Code | v5.438 · [AISTR-Prüfnachweis](#aistr-prüfnachweis) |
| 2026-12-15 | ERR | Daniel gibt die Browser-Abnahme für ERR frei → FERTIG. | Daniel / eingetragen von Codex | v5.440 · 2dae1e59 · [ERR-Prüfnachweis](#err-prüfnachweis) |

### ERR-Prüfnachweis

- Messbasis `ee848a2b` nach AISTR, Umsetzung `a55f0328`, Integration nach FX (`d411c0be`) in v5.440. Golden 10/10 mit unveränderten Referenzen. `npm run metrics` für die Seeds 3, 7 und 11 vor und nach ERR zahlengleich (Stahl 5788/5001, Munition 10339/8957, Ausbildung 149/123, Punkte 57/24). `npm run econ -- --json …` über dieselben Seeds und 25 Spielminuten liefert bytegleiche Ergebnisdateien (SHA-256 beginnt mit `c4195d9000fcc1a7`).
- `npm test`: 1512 bestanden, 3 übersprungen, 0 fehlgeschlagen auf dem Integrationsstand nach FX. `npm run test:quick`: 45/45. `npm run smoke`: alle neun Schritte grün auf Desktop. In der Cloud mit System-Chromium, SwiftShader, reduzierter Grafik und verlängerten Playwright-Zeitgrenzen. Der Startklick wurde per DOM-Ereignis ausgelöst.
- `test/renderguard.test.js`: Mehrere fällige Schritte brechen beim ersten Update-Fehler ab, die Schleife pausiert und meldet einmal. Zeichenfehler werden je Auftreten gezählt, je Ausnahme einmal protokolliert, und weitere Bilder laufen.
- `node tools/smoke-err.mjs`: Normale gewertete Browserpartie mit vorhandenem Gerätestand und simuliertem Webspace. Nach Fehler mit bereits verändertem Spielzustand bleiben ID und Bytes des Gerätestands gleich. Kein weiterer Webspace-Save oder Eintrag für Wertung und Statistik. Fehlerdialog, Diagnoseexport, gültigen Stand laden, Neustart und Debug-Fortsetzen mit Bestätigung geprüft.
- Replay-Export bleibt für den fehlerhaften Lauf gesperrt. `game.steps` steigt schon am Anfang von `Game.update`. Die Replay-Aufzeichnung hat nur periodische Prüfsummen, und `replayBody` berechnet die Endsumme aus dem aktuellen Zustand. Bei einem Fehler mitten im Tick fehlt daher im Allgemeinen die belegbare Endsumme des letzten vollständigen Ticks. Eine Prüfsumme pro Tick würde zusätzliche Rechenzeit beanspruchen. Gemessen bei Tick 400 (Eroberung, vier Teams, 20 Aufrufe je Seed) für Seeds 3/7/11: 12,77/10,97/10,51 ms CPU je Prüfsumme. Der Diagnoseexport enthält den inkonsistenten Zustandsgraphen als separate JSON-Datei.
- **Daniels Browser-Abnahme:** [Fehlerdialog öffnen](https://phpexpert.de/frontline/?debug=1&seed=7&simerror=1). Im Startmenü „Starten“ wählen. Im 20. Simulationsschritt erscheint der Fehlerdialog. „Partie neu starten“ startet mit demselben Seed. „Trotzdem weiter (Debug)“ verlangt eine Bestätigung, die Speicher- und Wertungssperre bleibt bestehen. Daniel hat ERR am 2026-12-15 freigegeben.
| 2026-12-15 | FX | Daniel gibt die Gefechtsatmosphäre frei → FERTIG. Gerätemessung der Bildzeit (Baseline §7) bleibt bei Daniel. | Daniel / eingetragen von Claude Code | v5.439 · a55d999 · [FX-Prüfnachweis](#fx-prüfnachweis) |

### ZOOM-Prüfnachweis

- Ausgangsstand `87525c5`. Keine Änderung an Simulation, Befehlen, Spielstand oder Referenzwerten. Golden 10/10, `npm run metrics` und `npm run econ` für Seeds 3, 7 und 11 vor und nach ZOOM zahlengleich.
- `npm run docs`, `npm run index`, `npm run test:quick` 45/45, `test/zoom.test.js` 8/8. Auswahl, Zielbefehle und Sicht über den bestehenden Controller. Beim Öffnen per M und Wählen des Verbandes im Browser keine WebGL-Bilder.
- `npm run bench3d -- --json` vor/nach über 20 Läufe ohne Abweichung bei Draw-Calls, Dreiecken, Schatten, Geometrie und Uploads. Zusätzliche Stressreihe mit `--scene stress --levels --json` (120 Bilder, vorab 1,2 und 0,35 über ZOOMS). Werte pro Bild, stehend und beim Schwenk. Die Lagekarte überspringt WebGL. Canvas und HUD benötigen weiterhin CPU-Zeit.

| Stufe | Draw vorher → nachher | Dreiecke vorher → nachher |
|---|---|---|
| Nah 1,2 | 98 / 99 → gleich | 420 305 / 423 704 → gleich |
| Taktisch 0,5 | 155,2 / 165 → gleich | 793 647 / 813 405 → gleich |
| Taktisch 0,35 | 202,5 / 193,9 → gleich | 1 011 380 / 949 904 → gleich |
| Strategisch | bisher keine Lagekarte → 0 | bisher keine Lagekarte → 0 |

- Die taktische Untergrenze war schon teurer als die BAS-Reihe bei 0,5. Die weiteste Stufe (Lagekarte) bleibt unter dem Stressbudget.
- `npm run smoke -- --device all` mit System-Chromium, SwiftShader und verlängerten Playwright-Wartezeiten. Sieben Profile mit je neun erfolgreichen Schritten. Die 3D-Bildrate der Cloud lag bei 0,3 bis 0,5 Bildern/s. Es liefen mehrere Geräteprüfungen nacheinander, Änderungen während des Laufs betrafen insbesondere die separat geprüfte Lagekarte.
- Lagekarte separat im isolierten Chromium mit `?stress=1&seed=7&detail=mid&perf=1`, 10 s je Profil. Telefon 59,7 Bilder/s, längstes Bild 50 ms. iPad Air 53,0 Bilder/s, 133,3 ms. Über 20 s erneut 51,2 Bilder/s und 133,3 ms. Bei deaktivierter GPU-Komposition im selben Software-Browser 60,0 Bilder/s und 33,4 ms. Die Spitze überschreitet mit Standardkomposition das 100-ms-Ziel. Echte Geräte bleiben offen.
- Referenzbilder mit Seed 7, Tag, Basis Blau und hoher Detailstufe. [Vorher 0,5](frontline6immersion-references/zoom-vorher.jpg) · [Taktisch 0,5](frontline6immersion-references/zoom-taktisch.jpg) · [Nah 1,2](frontline6immersion-references/zoom-nah.jpg) · [Lagekarte](frontline6immersion-references/zoom-karte.jpg) · [Genordete Kontrolle](frontline6immersion-references/zoom-nord.jpg) · [Telefon mit Ebenen](frontline6immersion-references/zoom-telefon.jpg).
- Daniel prüft auf iPad und Android mit `?stress=1&perf=1` bei Detail „Mittel“ die Bildrate und das langsamste Bild (Ziel ≥ 30 Bilder/s, ≤ 100 ms). Im normalen Spiel bitte die Abzeichen unter 0,6, M, ⤢, Mausrad, Fingerspreizen und Verbandsbefehle testen.
| 2026-12-14 | ZOOM | Daniel gibt die Zoomstufen nach Geräteprüfung frei (v5.437) → FERTIG. Sperre von Codex (Limit) auf Daniels Anweisung übernommen. Daniel: Zoomstufen/Lagekarte nach Frontline 6 nochmals überarbeiten (in docs/prd/ideen.md, nicht in diesem Plan). | Daniel / eingetragen von Claude Code | v5.437 · 047f53d · Test, KI-Partien, Deploy grün |

### AIREF-Prüfnachweis

Ausgangsstand 6c22981, letzter Umbau d7f77a0. Je Schritt liefen `npm run test:fast` und die zehn Golden-Tests grün.
Die Zwischenstände wurden in separaten Kopien mit ergänzter Asset-Liste und erzeugtem Index geprüft.
Bei der Integration liefen `npm run index`, `npm run deadcode`, `npm run test:quick`, `npm run release` und `npm test`.
Keine neuen ungenutzten Exporte in den geänderten Modulen. Spielstände, KI-Speicher und Referenzdateien blieben durch AIREF unverändert.

Die Golden-Ausgabe ist bytegleich. Bei `npm run metrics` und `npm run econ` (25 Spielminuten, Seeds 3, 7, 11)
unterscheidet sich ausschließlich die Laufzeit im Kopf. Alle Werte je Seed und Team stimmen überein.
Die folgenden Ausgaben zeigen den isolierten Vergleich vor der Zusammenführung mit ART und GRP.

#### Vorher

```text
node --test --test-reporter=dot test/golden.test.js
..........

npm run metrics

> metrics
> node tools/metrics.mjs

KI-Kennzahlen (Blau/Rot), 15 min je Seed, 386 s:
Seed 3: Stahl 2259/1707 · Mun 3703/2860 · Ausb 56/44 · Absch 79/70 · FOB 5/5 · Stadt 410/448 · Häuser 4/3 · Sturm 2/7 · Werkroute 2/2 · Luftabw 0/0 · Pkt 12/5
Seed 7: Stahl 2134/1226 · Mun 4789/1859 · Ausb 57/54 · Absch 85/40 · FOB 5/3 · Stadt 455/289 · Häuser 10/1 · Sturm 0/0 · Werkroute 2/0 · Luftabw 0/1 · Pkt 30/1
Seed 11: Stahl 2723/1310 · Mun 4779/2330 · Ausb 47/56 · Absch 73/44 · FOB 5/5 · Stadt 462/285 · Häuser 6/2 · Sturm 0/8 · Werkroute 2/2 · Luftabw 0/1 · Pkt 26/0
Summe: Stahl 7116/4243 · Mun 13271/7049 · Ausb 160/154 · Absch 237/154 · FOB 15/13 · Stadt 1327/1022 · Häuser 20/6 · Sturm 2/15 · Werkroute 6/4 · Luftabw 0/2 · Pkt 68/6
Selten, diesmal nicht genutzt: Befehl mortarTarget
KI-Abdeckung: 76 Typen und Befehle genutzt; in tools/ai-gaps.mjs 51 selten, 13 nie
Keine Ausreißer.
```

#### Nachher

```text
node --test --test-reporter=dot test/golden.test.js
..........

npm run metrics

> metrics
> node tools/metrics.mjs

KI-Kennzahlen (Blau/Rot), 15 min je Seed, 289 s:
Seed 3: Stahl 2259/1707 · Mun 3703/2860 · Ausb 56/44 · Absch 79/70 · FOB 5/5 · Stadt 410/448 · Häuser 4/3 · Sturm 2/7 · Werkroute 2/2 · Luftabw 0/0 · Pkt 12/5
Seed 7: Stahl 2134/1226 · Mun 4789/1859 · Ausb 57/54 · Absch 85/40 · FOB 5/3 · Stadt 455/289 · Häuser 10/1 · Sturm 0/0 · Werkroute 2/0 · Luftabw 0/1 · Pkt 30/1
Seed 11: Stahl 2723/1310 · Mun 4779/2330 · Ausb 47/56 · Absch 73/44 · FOB 5/5 · Stadt 462/285 · Häuser 6/2 · Sturm 0/8 · Werkroute 2/2 · Luftabw 0/1 · Pkt 26/0
Summe: Stahl 7116/4243 · Mun 13271/7049 · Ausb 160/154 · Absch 237/154 · FOB 15/13 · Stadt 1327/1022 · Häuser 20/6 · Sturm 2/15 · Werkroute 6/4 · Luftabw 0/2 · Pkt 68/6
Selten, diesmal nicht genutzt: Befehl mortarTarget
KI-Abdeckung: 76 Typen und Befehle genutzt; in tools/ai-gaps.mjs 51 selten, 13 nie
Keine Ausreißer.
```

### SND-Prüfnachweis

Beide Messungen liefen in Chromium mit `npm run smoke -- --long 20 --scale 0.5 --query "detail=low&shadows=off&post=0"`.
Der Vergleich isoliert die Tonänderung vor dem Merge von AIREF und MAT. Der Volltest und die Simulationsvergleiche liefen auf dem zusammengeführten Release-Stand.
Eine externe Playwright-Messung zählte alle vom Spiel erzeugten AudioNodes ab ihrer Erzeugung, einschließlich geplanter Quellen und stummer Dauerschleifen.
Beim Quellenende entfielen die Quelle und nicht mehr genutzte Zwischenknoten. Der interne Zähler `frontlineSound.budget.peak` bestätigte die Spitze von 161.
Kamerafahrten und Bildzeiten unterscheiden sich zwischen Läufen. Die Spitzen sind Einzelmessungen.
Für den Zusatztest standen Fahrzeuge aller sechs Bauarten nahe der Bildmitte bei Zoom 1 auf Seed 3. Im selben Bild kamen 18 Gefechtsgeräusche hinzu.

### GEO-Prüfnachweis

Vergleich je Abnahmeziel aus [art-direction.md §7](../../prd/art-direction.md) (Detailstufe Hoch, Seed 7, 1280 × 800, feste Lage-Hashes ohne `Math.random`):

| Ziel | Vorher | Nachher | Nachweis / Bilder |
|---|---|---|---|
| **GEO 1 – Winter ohne grüne Inseln** | Grüne Rasenstreifen an Kaserne, Fabrik, Flughafen, Uni, Lichtungen und Grundstücken im Winter | Alle Anlagen-, Uni-, Lichtungs- und Grundstücksflächen nutzen Winterpalette (`LAWN_SNOW`, `LOT_WINTER`) | `geo-seed7-schnee-basis-z1.jpg`, `geo-seed7-schnee-basis-z2.jpg` vs. `seed7-schnee-basis-z1.jpg`, `art-seed7-schnee-basis-z2.jpg` |
| **GEO 2 – Mehrfarbige Wiese & weicher Schnee** | Sichtbare Kachelwiederholung in der Wiese, hartes `tuftLit`-Grieseln im Schnee | Gedrehte Dual-Scale-Details (512/787) ohne UV-Warp, mehrfarbige Bodenflecken, weiche Schneeverwehungen | `geo-seed7-tag-basis-z2.jpg`, `geo-seed7-schnee-mitte-z2.jpg` vs. `art-seed7-tag-basis-z2.jpg` |
| **GEO 3 – Übergänge Wiese/Weg/Baumfuß** | Harte Kanten an Straßen, Grundstücken und Baumstämmen; Gras auf Betonhöfen | Zweistufiger Bankett-Saum (inkl. Winter), Asphalt-Patina, bilineare Grasmaske mit `lotCover` (inkl. Regierungsviertel), Baumfuß-Büschel + TreeBase (ab Zoom 0,85), Sapling-Fuß & Fels-AO | `geo-seed7-tag-mitte-z2.jpg`, `geo-seed7-herbst-mitte-z2.jpg` vs. `art-seed7-tag-mitte-z2.jpg` |
| **GEO 4 – Budget & Detailstufen** | `seed7-mitte` Z1 101 Draw / 357 498 Tris, Z0,5 158 / 768 315; `wald` Z1 35 / 486 903, Z0,5 88 / 511 881; `winter-bruecke` Z0,5 Upl/B 8,00 | `seed7-mitte` Z1 102 Draw / 358 458 Tris (+0,27 %), Z0,5 158 / 768 315 (0 %); `wald` Z1 36 / 491 871 (+1,02 %), Z0,5 88 / 511 881 (0 %); `winter-bruecke` Z0,5 Upl/B 8,00 (0 %); Schatten `high` und `mid` unverändert; Detailstufe Niedrig unverändert (`grass3d` 0 Calls, `TreeBase` aus, `uSpots`/`uFringe` 0) | `bench3d --json` (`shadows=high` und `mid`), `test/grass3d.test.js`, Golden/metrics/econ zahlengleich |

### GLB-Prüfnachweis

Bewertung des vorhandenen Piloten (`?modelle=glb`, `js/render/units/meshunit.js`, `js/render/units/mesh/heavytank.js`, `tools/glb2mesh.mjs`) gegen den gebauten Kampfpanzer (`js/render/units/armor.js` nach MAT).

#### 1. Messwerte (Geometrie, `bench3d stress` mit `shadows=high`, Dateigröße, Lizenz)

| Kennzahl | Gebaut (`tank`, `armor.js` + MAT) | GLB-Pilot (`tank@glb`, `?modelle=glb`) | Differenz / Bewertung |
|---|---:|---:|---|
| Dreiecke Einzelmodell (Wanne + Turm) | 1 358 (828 + 530) | 1 295 (688 + 607) | −63 (−4,6 %) |
| Ecken Einzelmodell (`solidsToGeometry`) | 1 652 (1 088 + 564) | 3 006 (1 448 + 1 558) | **+1 354 (+82,0 %)** |
| GPU-Geometriepuffer Einzelmodell | 67,6 KB | 116,0 KB | **+48,4 KB (+71,5 %)** |
| `bench3d stress` Z 1 stehend (20 Panzer + 20 Wracks) | 110 Draw · 107 Schatten · 496 301 Tris · 18,02 MB · 24 Upl/B | 110 Draw · 107 Schatten · 493 701 Tris · 18,10 MB · 24 Upl/B | Draw/Upl gleich; −2 600 Tris; **+83,3 KB GPU** |
| `bench3d stress` Z 0,5 stehend | 154,2 Draw · 152,2 Schatten · 793 487 Tris · 25,20 MB | 154,2 Draw · 152,2 Schatten · 790 887 Tris · 25,28 MB | Draw gleich; kein eigenes Mesh-LOD |
| PWA-Dateigröße (`sw.js` Precache) | `armor.js` (5 Fahrzeuge): 11,2 KB roh / 3,5 KB gzip (~0,7 KB/Fzg.) | `heavytank.js` + `meshunit.js`: 22,4 KB roh / 11,4 KB gzip (1 Panzer) | **~14× größer** (gzip je Fahrzeug); `glb2mesh.mjs` 14,4 KB (Dev) |
| MAT-Integration (Tarnung, Marker, Schmutz) | Dach-Formcode (`▲ ◆ ■ ●`), dunkler Rand `#14181c`, `GUN`/`METAL`/`GLASS`, `aDirt` | Kein Dach-Formcode (`!type.includes('@')`), kein `#14181c`-Rand (`mix`), nur 3 Flat-Farben (Rohr in Tarnfarbe), `aDirt` aktiv | Klarer Rückschritt bei Lesbarkeit & Rot-Grün-Sicherheit |
| Lizenz & Herkunft im Repo | Eigenbau (Repo-Code) | Dokumentiert im Kopf & JSON von `heavytank.js`: „Heavy Tank (extra low poly RTS)“ von 32kda (OpenGameArt), **CC0**, keine `.glb`-Binärdatei im Repo | Lizenz sauber belegt |

#### 2. Vergleichsfotos (`frontline6immersion-references/`, Seed 7, Detailstufe Hoch, 4 Teams)

- [glb-unitpreview.jpg](frontline6immersion-references/glb-unitpreview.jpg) (142 KB): 3D-Einheitenschau `tank` vs. `tank@glb` (8 Winkel, 60°, alle 4 Teams, Ausstellung, Spielgröße).
- [glb-vergleich-z0.5.jpg](frontline6immersion-references/glb-vergleich-z0.5.jpg) (155 KB): Nebeneinander im Spiel bei **Zoom 0,5** mit MAT-Markern.
- [glb-vergleich-z1.jpg](frontline6immersion-references/glb-vergleich-z1.jpg) (144 KB): Nebeneinander im Spiel bei **Zoom 1** mit MAT-Markern.
- [glb-vergleich-z2.jpg](frontline6immersion-references/glb-vergleich-z2.jpg) (127 KB): Nebeneinander im Spiel bei **Zoom 2** mit MAT-Markern.

#### 3. Entscheidungsvorlage an Daniel

- **(a) Als Standard übernehmen:** Nicht empfohlen. Der gebaute Kampfpanzer ist laut [art-direction.md §2](../../prd/art-direction.md) die gelungene Referenz; `tank@glb` wirkt stilisiert (Rammbügel, Rundturm, Rohr in Rumpffarbe), bricht mit der mitteleuropäischen Bildsprache, verbraucht mehr GPU-Puffer und 14× mehr PWA-Volumen und verliert im aktuellen Stand MAT-Dachzeichen und Kontrastrand.
- **(b) Für ein anderes schwaches Modell nutzen:** Kein klarer Kandidat nach [art-direction.md §2](../../prd/art-direction.md). Die dort genannten Einheiten-Schwächen (Spielzeugfarben, Infanterie-Uniformen, fehlender Bodenschmutz) hat MAT bereits behoben; Infanterie braucht zudem Geh-Frames (von `glb2mesh.mjs` nicht unterstützt), und Garten-Kugelbäume gehören zu BLD (mit Winterregeln).
- **(c) Pilot entfernen (No-Go) — Empfehlung:** `?modelle=glb`, `meshunit.js`, `mesh/heavytank.js`, `test/meshunit.test.js` (und optional `tools/glb2mesh.mjs`) entfernen. Spart 22,4 KB roh (11,4 KB gzip) im PWA-Cache und beseitigt Sonderfälle (`wound`, `VARIANTS`, `!type.includes('@')`) ohne Optik- oder Leistungsverlust. Alternativ bei No-Go nur dokumentiert abschließen und Pilot unberührt lassen, falls Daniel das Experiment behalten will.
- **Entscheidung Daniel (2026-12-14):** **(c) Pilot entfernen** — vollständig umgesetzt in **v5.436** (`heavytank.js`, `meshunit.js`, `tools/glb2mesh.mjs`, `test/meshunit.test.js`, `?modelle=glb`-Zweig, `sw.js`-Precache und Doku entfernt; `npm run index`, `test:quick` 45/45, 81/81 Render-/3D-/Golden-/Assets-/Form-Tests und `deadcode` grün).

### AUTO-Prüfnachweis

- Ausgangsstand `ceeea216`, Release `v5.435`. AUTO-Schalter und Routineabläufe stehen im [Entwurf](../specs/frontline6-auto.md).
- `npm run docs`, `npm run index`, `npm run test:quick` und `npm test`: Vollsuite mit 1497 grünen Tests.
  Nach Ergänzung der Fuzz-Vorlagen und des Verzeichnisses der Spielerbefehle liefen die betroffenen Tests erneut grün.
  `test/auto.test.js` und `test/import.test.js` prüfen alle Routinen, manuelle Eingriffe, Massenschalter, Pause und die Prüfsummennegativtests.
  Das Replay zeichnet nur die Schalter auf und endet mit gleicher Prüfsumme. Die fortgesetzte Aufzeichnung samt laufender Ausbildung bleibt nach dem Laden bitgleich. SAVE_FORMAT 6 und REPLAY_FORMAT 1 gelten weiter.
- Golden-Referenzen bleiben gleich. `npm run metrics` und `npm run econ` für Seeds 3, 7 und 11 vor/nach AUTO zeilenweise zahlengleich.
  Metrics-Summen: Stahl 7116/4243, Munition 13271/7049, Ausbildung 160/154, Stadt 1327/1022.
  Econ Minute 25 (Einfuhr/s, Ausbildung, Einwohner): Seed 3 26,43/65,37 · 58/58 · 2276/3056, Seed 7 56,24/48,81 · 87/90 · 2161/2251, Seed 11 38,88/24,30 · 84/37 · 2880/1068.
- `npm run smoke -- --device all` erreichte im Cloud-Chromium beim Starten der 3D-Partie das Zeitlimit. Auch der Ausgangsstand blieb beim 3D-Partiestart stehen.
  Der vollständige Desktop-Rundgang lief in der vereinfachten 3D-Prüfszene grün. Ein separater Chromium-Prüflauf für HUD, Stadt, Forschung und Fliegerhorst war in allen sieben Geräteprofilen grün.
  Daniel gibt die Routineautomatik am 2026-12-14 frei.

Simulationsmessung auf demselben Cloud-Rechner. Für beide Stände wurden unveränderte Spielaufbauten, Schritte und Statistiken aus `tools/f6-simbench.mjs` im selben Prozess abwechselnd gemessen.
Die Zahlen sind Mittel über die drei Seeds 3, 7 und 11. Die absoluten Zeiten schwankten unter der parallelen Last der Prüfungen.

| Messung | Vorher | Nachher | Änderung | Budget |
|---|---:|---:|---:|---|
| Natur Minute 14–20, Mittel | 15,57 ms | 15,70 ms | +0,83 % | höchstens +10 % |
| Natur Minute 14–20, p95 | 35,71 ms | 35,80 ms | +0,23 % | höchstens +15 % |
| Last, 300 Zusatzeinheiten je Team, Mittel | 101,73 ms | 92,60 ms | -8,97 % | höchstens +10 % |

### AISTR-Prüfnachweis

Entwurf und Festlegungen: [frontline6-aistr.md](../specs/frontline6-aistr.md). Alter Stand zum Vergleich: origin/main vor AISTR als Worktree, gleiche Messskripte.

**Verteilung von think() entfällt.** Phasen von `think()`, Seed 7, Eroberung mit 4 KIs, 10 min: Jede KI-Spitze über 16,7 ms enthält die Stadt-KI (11–43 ms).
Davon kommen 6 von 10 Spitzen aus der Bahnhofssuche (`aiStation`, bis 35 ms), dazu das Setzen der Stadtzellen (`growCells`, bis 30 ms); Armee-Phasen liegen unter 1 ms.
Keine Phase lässt sich mit kleiner Änderung verschieben; die Kosten stecken in einem Aufruf. Folgepaket CITYPERF (Daniel 2026-12-13).

**KI-Spitzen** (Seed 7, 10 min, je zwei Läufe): KI-Schritte über 16,7 ms alt 8/9, neu 7/9. Alle Schritte über 16,7 ms alt 12/11, neu 18/19 (andere Partie, Spielanteil).
**Simulationszeit** (`f6-simbench natur`, Seeds 3/7/11, Minuten 14–20): Mittel 4,02 → 4,17 ms (+4 %), p95 6,47 → 6,68 ms (+3 %), Einheiten 166 → 171.

**Leicht und Schwer unverändert:** Prüfsummen alle 30 s über 240 s (Seeds 2 und 3) bitgleich mit dem alten Stand (Test `ai-strategie`); `metrics --ki easy,easy` zahlengleich.
Schwer mit Strategie war in Duellen schwächer (15–17 von 40 Siegen gegen alt, Bezug 20), deshalb `STRAT_DIFFS = ['normal']`.

**Stärke Normal** (Duell klassisch 30 min, 20 Seeds, neue KI je einmal als Blau und als Rot gegen die alte): 20 von 40 Siegen (12 als Blau, 8 als Rot),
Punkteanteil 0,64 als Blau und 0,34 als Rot; Bezug alt gegen alt 20 von 40 (Blau 13:7, Anteil 0,67). Eroberung 20 min, 10 Seeds (Zwischenstand): 9 von 20 gegen Bezug 10 von 20.
Gegen Leicht (10 Seeds): Leicht schlägt Normal alt wie neu in beiden Rollen (alt 1:9, neu 0:9 als Blau), bestehender Befund.

**Kennzahlen** (`npm run metrics`, neu: Zielwechsel, Zeitanteile je Ziel, Wellen, FOB-Wellen): 12 Seeds 15 min, 42 Zielwechsel in 24 Team-Partien,
FOB-Wellen in 8 von 24. Summen gegen alt (Blau/Rot): Stahl −6/+24 %, Munition −3/+30 %, Ausbildung +14/+9 %, FOB −12/−8 %, Stadt −9/0 %.
Rot-Munition liegt über ±25 % (Baseline §6): Rot ist im klassischen Modus die schwächere Seite und kämpft mit der Strategie mehr (Punkte Rot 88 statt 76).

**Golden und metrics-Referenz** getrennt neu gesetzt: Karten und Start gleich, nur `play` (Verhalten Normal und KI-Zustand in der Prüfsumme). metrics-Referenz: neue Kennzahlen;
bei 3 Seeds fehlen Rot-Sturm und der Befehl `land` (über 12 Seeds Streuung: Sturm in 6 statt 7 Seeds, `land` genutzt), `land` in `AI_GAPS` als selten.

**Korrektur aus dem Volltest:** citynet Seed 13 Team 0 kam auf 12 Werke statt 27, weil es arm und schwach 15 min im Ziel Forschung hing, ohne zu forschen.
Ziel Forschung zählt jetzt vor allem mit voller Kasse (`STRAT_TECH`): 23 Werke.

### FX-Prüfnachweis
Paket FX, Release v5.439, Zweig `claude/fx`. Geändert: `js/render3d/fx3d.js` (Shader der Flamme und des weichen Rauchs, Rauchsäule, Stufe-3-Brand, `trailVehicles`, `vehicleDust3d`), `js/render3d/tracks3d.js`, `js/render3d/renderer3d.js` (nur der Aufruf der Staubfahnen), `BALANCE.fx3d` und `BALANCE.tracks3d`. Die Simulation ist unberührt.

**1. Zahlengleichheit**
- `npm test`: 1515 von 1515 grün, 0 Fehlschläge nach Release und Merge von `main` (Golden und Replay-Prüfsummen unverändert; vor dem Merge 1508 von 1508), `npm run test:quick` 45 grün.
- `npm run metrics`: Summe wie in der Baseline (Stahl 7116/4243 · Munition 13271/7049 · Ausbildung 160/154 · Abschüsse 237/154 · FOB 15/13 · Stadt 1327/1022 · Häuser 20/6 · Sturm 2/15 · Werkroute 6/4 · Luftabwehr 0/2 · Punkte 68/6), keine Ausreißer.
- `npm run bench3d`: alle 20 Zeilen (Draw, Schatten, Dreiecke, S-Drei, Ecken, Bytes, Uploads) vor und nach FX identisch, `stress` Z 1: Draw 111, Schatten 107, Dreiecke 496 621, 20,61 MB, Upl/B 28. `bench3d` zeichnet keine Teilchen; der Effekt-Mesh bleibt bei einem Draw-Call (Instanzierung).

**2. Teilchenzahl** (`node tools/fxstress.mjs "detail=…"`: 20 brennende Stufe-3-Häuser, je Seite 18 Panzer und 18 Schützen im Gefecht, Seed 3, 20 Bilder je Zoom, vorher = Stand `62f05ca`)

| Stufe | Zoom | vorher max / Median | nachher max / Median |
|---|---|---|---|
| Hoch | 0,6 | 2114 / 1631 | 2206 / 1747 |
| Hoch | 1,6 | 2080 / 1792 | 2115 / 1913 |
| Mittel | 0,6 | 1865 / 1551 | 1951 / 1632 |
| Mittel | 1,6 | 1737 / 1624 | 1836 / 1720 |
| Niedrig | 0,6 | 1655 / 1430 | 1669 / 1430 |
| Niedrig | 1,6 | 1612 / 1484 | 1617 / 1483 |

Höchstlast Hoch +4 %, Mittel +5 %, Niedrig unverändert (Median gleich); `test/fx3d.test.js` prüft, dass Niedrig (softFx aus) weder Rußkragen noch Staubfahne noch mehr Rauchschwaden erzeugt (Säule wie vorher 8 Teilchen). Obergrenzen je Bild bleiben (`ruin.maxParticles` 640, `trail.max` 36 Fahrzeuge).
Langlauf (`node tools/fxmeasure.mjs 8 "detail=high"`, KI gegen KI, 15 Spielsekunden vorgespult, dann gezeichnet): höchstens 90 Teilchen je Bild, nach Minute 5 kein Anwachsen (Minute 5: 83, 6: 26, 7: 14, 8: 15); die Zufallsszene ist schwach, die Höchstlast oben die belastbare Zahl. `smoke --long 20` im Sandbox ohne GPU nicht sinnvoll (rund 1 Spielsekunde je Sekunde).

**3. Frametime** nicht gemessen: Der Sandbox hat keine GPU (Software-Rendering, rund 1 Bild/s, Smoke „Mittel 1,0 fps“), die Werte sind unbrauchbar. Die Gerätemessung (Baseline §7) bleibt bei Daniel; `FPS=1 node tools/fxstress.mjs "detail=mid"` liefert sie auf einem Gerät mit GPU.

**4. Browser**: `npm run smoke -- --device all` Desktop, Tablet, Telefon ohne Fehler (Telefon im zweiten Lauf, der erste lief ins Zeitlimit).

**5. Bilder** (`frontline6immersion-references/`, Seed 3, je Bild Vorher oben, Nachher unten, unter 300 KB, Ordner 6,8 MB)
- `fx-seed3-tag-gefecht-z1.6-vorher-nachher.jpg`: Rauchsäule und Flammen am Tag (Desktop, Hoch).
- `fx-seed3-winter-gefecht-z1.6-vorher-nachher.jpg`: dunkler Rauch auf Schnee (Desktop, Hoch).
- `fx-seed3-spuren-krater-z2.6-vorher-nachher.jpg`: Krater, Rußringe, Nachrauch (Desktop, Hoch).
- `fx-seed3-telefon-mittel-gefecht-vorher-nachher.jpg`: Telefon, Detail „Mittel“.

**6. Freigabe**: Daniel gibt FX am 2026-12-15 frei. Offen bleibt die Gerätemessung der Bildzeit (Baseline §7, `FPS=1 node tools/fxstress.mjs "detail=mid"` auf einem Gerät mit GPU); Staubfahne bewusst braun, auch im Schnee.

### BLD-Prüfnachweis

Integriert mit v5.441. `npm test` mit 1517 bestandenen Tests. Gebäudefamilien, Detailstufen und Schatten gegen BAS und ART geprüft. Fotos, Einzelwerte und Geräteprüfung stehen im [BLD-Vergleich](frontline6immersion-references/bld-pruefnachweis.md).

### CITYPERF-Prüfnachweis

Werkzeug: `tools/f6-cityperf.mjs` (`spitzen`, `profil`, `summe`, Seed 7, 10 min, Eroberung mit 4 KIs wie `f6-simbench natur`). Alter Stand zum Vergleich: Worktree von `main` vor CITYPERF, gleiche Skripte. Ein KI-Schritt zählt als Spitze nur, wenn er in **jedem** von drei Läufen derselben Partie über 16,7 ms liegt (Minimum über die Läufe); einzelne Ausreißer eines Laufs (Kaltstart, JIT) stehen getrennt.

**Ursachen vor dem Umbau** (V8-Profil der vier Spitzenschritte 6050, 7960, 9890, 10360; Zeiten mit Profil, daher höher als ohne):
- Alle vier Spitzen liegen in der **Stationssuche**: `aiStation` → `parkSite` macht 153 von 186 ms `aiCity` (82 %), je Schritt 15, 90 (kalt), 28 und 19 ms.
- In `parkSite` stecken 128 ms in `roadOk`: Die Suche prüfte dieselben Zellen für jede Lage des Grundrisses neu, 30 000 bis 72 000 Prüfungen je Aufruf bei 29 929 Zellen (je Zelle `canZone`, `buildWhy` mit `isExplored`, `cellFree` über alle Kacheln, `inDanger`).
- Darin wiederum `enemyNear` (Feindnähe-Karte): Jede Anfrage baute zuerst eine Zeichenkette (`join` über die Städte) für die Gültigkeitsprüfung (35 ms eigene Zeit, dazu `isExplored` 51 ms), und die Karte selbst wird je Spielschritt und Team neu gestempelt: 4,4–5,0 ms je Schritt, weil jede Stempelung alle (2·⌈500/Zelle⌉+1)² Zellen einzeln prüft.
- **Zellplatzierung** (`growCells`): 1–7 ms je Schritt (Profil), nie allein eine Spitze. Die im Plan genannten 30 ms ließen sich nicht nachstellen; sie bestehen im Kern aus denselben Zellprüfungen (`buildAllowed` → `buildWhy` → `enemyNear`) und werden durch die `enemyNear`-Änderung mit billiger.

**Umbau** (Ergebnisse unverändert): `parkSite` rechnet `open`, `roadOk`, `railOk`, `houseOk` je Zelle einmal je Aufruf (Zwischenspeicher je Aufruf), die Startzellen der Zufahrt kommen aus einer Maske der Zellen am Netz (aufsteigend wie vorher), billigste Prüfung zuerst, in der Lagensuche erst der Gleisabstand, dann die Hilfsfunktion. `enemyNear` prüft die Gültigkeit ohne Zeichenkette (`sameFoeVer`) und stempelt Scheiben zeilenweise als Bereich (`stampDisc`, Grenzzellen mit demselben Ausdruck wie früher; Test `cityperf.test.js` gegen die Zelle-für-Zelle-Rechnung).

**Zahlen** (CPU-Zeit dieses Rechners, drei Läufe je Modus, KI-Schritte über 16,7 ms; „sicherer Höchstwert“ = größtes Minimum über die Läufe, ohne Schritt 1):

| Modus (Seed 7, 10 min) | Spitzen in jedem Lauf vorher → nachher | sicherer Höchstwert vorher → nachher | Schritte über 16,7 ms je Lauf 1/2/3 vorher → nachher |
|---|---|---|---|
| Eroberung, 4 KIs (natur) | 4 (6050, 7960, 9890, 10360: 21–59 ms) → 0 | 34,1 → 13,0 ms | 16/7/4 → 5/1/0 |
| Eroberung, Spieler + 3 KIs | 2 (6900, 9300: 19–30 ms) → 0 | 23,2 → 8,3 ms | 5/3/2 → 1/0/0 |
| klassisch Duell | 2 (6260, 9560: 18–32 ms) → 0 | 22,6 → 9,7 ms | 4/2/2 → 0/0/0 |

Spielschritte über 16,7 ms: 0 in allen Läufen (vorher wie nachher; Schritt 1 mit kaltem JIT ausgenommen). Mittel der KI-Zeit je Schritt Eroberung 0,32/0,29/0,27 → 0,26/0,25/0,22 ms; `f6-simbench natur` Seed 7 Mittel 3,55 → 3,64 ms (innerhalb der Streuung), p95 6,12 → 6,53 ms.
**Rest:** Im ersten Lauf (kaltes JIT) und vereinzelt im zweiten liegen noch einzelne Schritte über der Grenze (natur: 5410 mit 28 ms, 9890 mit 26–28 ms); sie fehlen im dritten Lauf, die Speicherbereinigung erklärt sie nicht (unter 1 ms je Schritt), und 5410 steht schon im alten Stand. Der reproduzierbare Rechenaufwand liegt bei höchstens 13 ms. Offen bleibt der Straßentransport (`transportOf` baut nach jedem Bauauftrag neu: 1–2 ms je Neuaufbau, bis zu zwei im Schritt); er ist nicht Teil dieses Pakets.

**Ergebnisse identisch:** `stateSum` alle 30 s über 15 min bitgleich zwischen altem und neuem Stand: Eroberung 4 KIs Seeds 3, 7, 11, 13, Seed 7 mit Spieler + 3 KIs, Seed 7 klassisch (6 Partien × 30 Prüfsummen). `npm run metrics` (Seeds 3, 7, 11, 15 min): Ausgabe zeilengleich, keine Ausreißer; `npm run econ` (Seeds 3, 7, 11, 25 min, und Eroberung Seeds 3, 7): JSON-Dateien byteweise gleich. Golden-Test und Replay-Prüfsummen ohne neue Referenz, `npm test` 1516 Tests grün.

### TRUST-Prüfnachweis

- **Abgewiesen:** `test/matchphp.test.js` ruft `match_finish_action` mit einer PDO-Attrappe auf. Abgelaufener oder unbekannter Token, fehlerhafte Signatur und nicht numerischer Endstand ergeben 400. Ein fremdes Konto erhält 403, Wiederverwendung oder abweichende Start-Kasse 409. Die Fälle schreiben weder Kasse noch Statistik. Bei Ablehnung innerhalb der Transaktion prüft der Test den Rollback.
- **Grenze:** Der Server begrenzt den gemeldeten numerischen Kassenendstand auf 0 bis 5000 Geld und den Zuwachs auf 3000 je Wertung. Mit einem eigenen gültigen Token kann ein manipulierter Browser einen falschen Endstand und gültig formatierte Ergebnisdaten melden. Das folgt aus dem Handler und der Formatprüfung. Der Server simuliert die Partie nicht. Ungültige Statistikfelder werden `null`, wie die Tests zu `match_game_info` zeigen.
- **Anzeige:** `git grep` nach „geprüft“, „verifiziert“ und `verified` in den Quelltexten für Spiel und Website ergab keine entsprechende Auszeichnung von Partieergebnissen. Hilfe, Startmenü und „Meine Spiele“ erklären die Herkunft der Angaben. Die Rangliste steht als Idee in `docs/prd/ideen.md`.
- **Verifikation:** PHP-Syntax und Gleichheit der ausführbaren PHP-Tokens vor und nach der Änderung geprüft. `npm test` für die Integration von v5.443: 1525 bestanden, 0 fehlgeschlagen, 0 übersprungen. Die neuen Ablehnungstests verwenden eine PDO-Attrappe. Die MariaDB-Abläufe wurden für dieses Paket nicht erneut ausgeführt.

### GRADE-Prüfnachweis

Integriert mit v5.444. Ausführliche Tabellen, Bilder und offene Punkte: [GRADE-Vergleich](frontline6immersion-references/grade-pruefnachweis.md).

- **Geändert** (nur Daten und ein Faktor): `MOODS.evening.mult` `[255,222,188]` → `[255,230,205]`, `MOODS.night.mult` `[176,192,236]` → `[188,200,238]`, `post3d.mood.evening` (`hazeK 0,30`, `sat 1,10`, `warm +0,03`), `post3d.mood.night` (`sat 1,08`, `warm 0`, `contrast 0,10`), neu `lights3d.flash.spotK 0,65` (`lights3d.js`). `post3d.js`, Tonkurve, Bloom, Nebel und `emit` unverändert; Schnee und Nachtfenster zeigten keine ausgefressenen Flächen (höchstens 0,02 % über 0,95).
- **Fotos:** `tools/gradeshots.mjs`, Seed 7, Gefecht mit Gebäuden und Effekten, Teamreihe mit vier Teams, Einschläge; 6 Stimmungen, Desktop `high`/`mid`/`low` und Telefon; je 50 Fotos vorher (Stand 6f0c6c7) und nachher in `.smoke/grade/` (nicht im Repository), 6 Vorher/Nachher-Ausschnitte `grade-…` im Referenzordner (jetzt etwa 9,5 MiB).
- **Lesbarkeit:** kleinster Teamabstand der Panzerfarben nachts auf „Hoch“ 0,032 → 0,052, abends 0,037 → 0,042, übrige Stimmungen im Rauschen (±0,01); auf „Niedrig“ keine gelben Scheiben mehr bei Einschlägen (Abend).
- **Leistung:** `bench3d --frames 30 --json` (`--shadows high` und `mid`): Draw, Schatten-Draw, Dreiecke, S-Dreiecke, Ecken, Bytes und Uploads in allen 20 Zeilen beider Läufe gleich; Zeitsumme vorher 100,7 bis 115,9 ms, nachher 100,9 bis 112,0 ms (Rauschen). Detailstufe „Niedrig“ nicht teurer.
- **Tests:** `npm test` 1525 bestanden, 0 fehlgeschlagen; `npm run test:quick` 45 grün; `npm run smoke -- --device all` 63 von 63 Schritten auf 7 Geräten, Exit 0, keine Konsolenfehler. Golden in `npm test` grün; `metrics` und `econ` nicht neu gemessen, weil keine Datei der Simulation geändert wurde.
- **Offen:** Daniels Sicht- und Geräteprüfung (Baseline §7); Umfeldkontrast einzelner Panzer bei Regen und auf „Niedrig“ nachts bleibt schwach (Wetterschleier und Fahrzeuglack, nicht im Umfang von GRADE); auf dem Telefon quer deckt die Leiste A–P Einheiten im oberen Bilddrittel (UI).

### STYLE-Prüfnachweis

Sechs Persönlichkeiten als Gewichtssätze über dem Profil `default` aus AISTR (`STYLE_*` in `js/data/ai.js`, `styleProfile` in `strategy.js`):
je Ziel ersetzte Gewichte und Faktoren, dazu Faktoren für alle Ziele (`all`), neu der Faktor `fleet` (Zahl der Jets und Kampfhubschrauber)
und die Forschungsreihenfolge `first` (Luftwaffe: Hubschrauber und Jets zuerst, Verteidiger: Flugabwehr und Mörser). Gezogen beim Anlegen
der KI mit `game.rng` (je Seed gleich), nur für Stufen mit Strategie; dem Spieler nicht angezeigt. Persönlichkeit im Spielstand, in
`ai.stateValue()` (Prüfsumme) und in `start.ais[i].profile` der Aufzeichnung. Beim Abspielen wird trotzdem gezogen, damit `game.rng` gleich bleibt.

**Messbar verschieden** (`npm run metrics -- --stil X,X --seeds 1,…,10 --min 25`, beide Teams dieselbe Persönlichkeit, 20 Team-Partien je Zeile;
Ziele: E ausbauen, W Wirtschaft, F Forschung, L Luft, A Angriff, V verteidigen; Luft = Anteil am Geldwert neu ausgebildeter Einheiten):

| Persönlichkeit | Zielanteile % | erste Welle (Median) | Wellen je Team | Luft | Forschungen 25 min | Forschungen 15 min |
|---|---|---:|---:|---:|---:|---:|
| default (AISTR, nur alte Spielstände) | E43 A42 V8 F6 | 208 s | 4,1 | 27 % | 19,6 | 7,5 |
| Aggressor | A73 E25 F2 | 163 s | 10,0 | 32 % | 21,9 | – |
| Verteidiger | V48 A26 E19 F4 W3 | 219 s | 3,2 | 29 % | 19,1 | – |
| Ökonom | W74 E22 F2 V1 L1 | 214 s | 24,9 | 28 % | 19,4 | – |
| Technologe | F46 A27 E22 V4 | 208 s | 5,9 | 34 % | 21,3 | 9,9 |
| Luftwaffe | A38 E38 L13 V9 F1 | 208 s | 4,5 | 42 % | 20,6 | 9,7 |
| Opportunist | A62 E31 F6 V1 | 198 s | 7,3 | 33 % | 19,9 | – |

Jede Persönlichkeit hat ein eigenes Hauptziel oder eine eigene Spitze: Aggressor greift 45 s früher an und mehr als doppelt so oft; Verteidiger
verteidigt die Hälfte der Zeit und greift am seltensten an; Ökonom ist drei Viertel der Zeit im Ziel Wirtschaft (Stadt 8 377/8 074 Zellen
statt 7 168/6 476); Technologe ist fast die Hälfte der Zeit im Ziel Forschung (default 6 %) und forscht nach 15 min ein Drittel mehr; Luftwaffe hat den
höchsten Luftanteil (42 % statt 27 %, nach 15 min 15 % statt 7 %);
Opportunist greift viel an, baut aber die meisten FOBs (53/49 statt 45/36). Der Ökonom zählt viele Wellen (24,9): Zähler `lastWave` in
`tools/metrics.mjs`, spät in der Partie viele kleine Wellen; nicht weiter untersucht (offener Punkt).

**Schwer** (Duell klassisch 30 min, Seeds 1–20, neue Schwer-KI je einmal als Blau und als Rot gegen die alte Schwer-KI aus `origin/main`,
Sieg = Sieger oder mehr Punkte; Messskript im Arbeitsordner wie bei AISTR). Ziel: mindestens 20 von 40.

| Versuch | Schwer mit Strategie und Persönlichkeit | Siege | Blau/Rot | Punkteanteil Blau/Rot |
|---|---|---:|---:|---|
| 1 | wie Normal | 15/40 | 12/3 | 0,61/0,22 |
| 2 | Faktoren begrenzt: Angriff ≥ 1, Ausbildung ≥ 1, Reserve ≤ 1, Flotte ≤ 1,5 | 14/40 | 12/2 | 0,62/0,22 |
| 3 | alle Faktoren 1 (Ursachensuche: nur Ziehung und Forschungsreihenfolge) | 18/40 | 10/8 | 0,58/0,38 |
| 4 | nur kampfnahe Faktoren (Angriff, Reserve, Ausbildung, FOB, Festung) | 16/40 | 10/6 | 0,60/0,36 |
| 5 | nur Angriff ≥ 1, Ausbildung ≥ 1, Reserve ≤ 1 | 19/40 | 11/8 | 0,65/0,39 |
| 6 | wie 5, Angriff ≥ 1,15 | 19/40 | 11/8 | 0,60/0,36 |

Bezug alt gegen alt (AISTR): 20/40. Keine Abstimmung erreicht 20; die besten liegen im Rauschen von Versuch 3 (Strategie ohne Wirkung).
Wo die Strategie wirkt, schwächt sie Schwer (vor allem als Rot) oder ändert nichts Messbares. **Schwer bleibt ohne Strategie und ohne
Persönlichkeit** (`STRAT_DIFFS = ['normal']`), die Begrenzung je Schwierigkeit ist nicht im Code geblieben. Schwer und Leicht sind bitgleich
(Test `ai-strategie`, Prüfsummen vor AISTR).

**Golden und metrics** in eigenen Commits neu: Golden nur `play` (Karte, Fluss, Start gleich), weil Normal eine Persönlichkeit zieht und
mit ihr spielt. metrics (Seeds 3/7/11, 15 min) gegen die Referenz vor STYLE, Blau/Rot: Stahl −4/+13 %, Munition −6/+10 %, Ausbildung −9/−1 %,
Stadt −5/−2 %, alle in ±25 %; kein Ausfall in der Abdeckung.

**Stadt geschont** (aus `npm test`): Die erste Fassung ließ den Technologen in jedem Ziel doppelt so schnell forschen, die Luftwaffe
länger sparen und den Aggressor die Stadt langsamer ausbauen; dann fielen `citynet` (Seed 3 Luftwaffe 12 Werke, Seed 13 Technologe 14,
Grenze 15) und `ki-partie` Seed 8 (Aggressor ohne Stahl). Jetzt forscht der Technologe vor allem mit voller Kasse und nur im Ziel
Forschung schneller, die Luftwaffe spart kürzer, der Aggressor lässt die Stadt in Ruhe. Werke nach 20 min je Persönlichkeit als Team 0:
Seed 3 21–33, Seed 13 15–26 (Technologe 15, knapp an der Grenze). Der Mörsertest in `ai.test.js` lief bis 15 min ohne Abbruch beim Sieg
und hing, weil der Aggressor allein nach 13 min gewinnt; er endet jetzt auch beim Sieg (zwei Mörser ab 653 s).

**Tests** `test/ai-stil.test.js`: Ziehung je Seed gleich, alle sechs kommen vor; Leicht zieht nicht und lässt `game.rng` unberührt;
vorgegebene Persönlichkeit zieht trotzdem; Gewichtssatz und `all`; Negativtest Prüfsumme (Persönlichkeit geändert → andere Summe, zurück → gleich);
Spielstand; Replay-Start mit Persönlichkeit spielt ohne Abweichung.

### QA-Prüfnachweis

Prüfstand `claude/qa` gegen BAS (Zählwerte `bf396342`, v5.428; Spielstände v5.427 `ee038b80` und Planmitte v5.437 `047f53de`),
Budgets aus der Baseline §6. Messskripte im Arbeitsordner; im Repo neu `tools/f6-duel.mjs` und `tools/smoke-pwa.mjs`.

**Zwei Blocker behoben** (je ein Test, je ein Eintrag in `docs/changes/`):

| Blocker | Ursache | Korrektur | Test |
|---|---|---|---|
| Offline-Start (PWA): Service Worker nie registriert, Cache 0/323, ohne Netz kein Start | Seit dem Top-Level-`await import` des 3D-Renderers (`js/main.js`) ist `load` beim Registrieren schon vorbei | Registrieren sofort, wenn `document.readyState === 'complete'`, sonst bei `load` | `test/qa-pwa.test.js`, `tools/smoke-pwa.mjs` |
| Einheiten-Bildzeit: bench3d `stress` 35–60 ms statt ≈ 4 ms (Bisect: Bodenschmutz-Commit `3e52ca30`) | `geoOf` baute die Teamgeometrie samt Eckhöhen je Einheit und Bild neu | `geoOf` nimmt zuerst die zwischengespeicherte Teamgeometrie (`cachedTeamGeometry` in `solids3d.js`) | `test/qa-units3d.test.js` |

**a) npm test** – GRÜN. Drei volle Läufe: 1532/1532 (983 s, parallel zu Messläufen), 1539/1539 (1122 s, mit den neuen QA-Tests),
1540/1540 (490 s, ruhig). Kein wackelnder Test. Warnungen über 8 s nur unter Parallellast; ruhig liegen nur `ai-manoever` 6,6 s,
`replay` 5,8 s und `ai-hot-zone` 5,3 s über 5 s.

**b) metrics und econ** – GRÜN mit Befund. metrics (Seeds 3/7/11, 15 min, Summe Blau/Rot):

| Wert | BAS | jetzt | Abweichung |
|---|---|---|---|
| Stahl | 7116/4243 | 5580/5672 | −22/+34 %, Summe −1 % |
| Munition | 13271/7049 | 9693/9813 | −27/+39 %, Summe −4 % |
| Ausbildung | 160/154 | 136/122 | −15/−21 % |
| FOB | 15/13 | 12/9 | −20/−31 %, Summe −25 % |
| Stadt | 1327/1022 | 1086/1062 | −18/+4 % |
| Abschüsse | 237/154 | 202/205 | |
| Punkte | 68/6 | 58/27 | |

Abweichungen über 25 % nur je Seite: Normal zieht seit STYLE je Seed eine Persönlichkeit, Rot ist dadurch stärker (Punkte 6 → 27), die
Summen von Stahl und Munition bleiben gleich (−1 %, −4 %). Das Munitionsplus von Rot hat AISTR schon begründet. **Befund:** FOB
zusammen −25 % (28 → 21), an der Grenze; kleine Zahlen, kein Ausfall in der Abdeckung.
econ Minute 25 (3 Seeds × 2 Teams, gleiches Werkzeug auch im BAS-Stand): Einfuhr 43,3 → 48,9/s (+13 %), Ausbildung 69,0 → 61,5 (−11 %),
Einwohner 2282 → 2242 (−2 %), Lager unter 200 zusammen 39,4 → 35,3 % (Baumaterial 6 → 2, Munition 76 → 66, Metall 32 → 25,
Kerosin 84 → 83, Treibstoff 0 → 0). Alles in ±20 %, Unterversorgung besser.

**c) bench3d und simbench** – GRÜN nach Blocker 2. bench3d Zählwerte (Desktop `high`, Mobil-Emulation `mid`/`off` = Detail Mittel/Niedrig,
30 Bilder): Draw ≤ +3 %, Schatten-Draw ≤ 0 %, Dreiecke −2…+1 %, Schatten-Dreiecke −7…0 %, MB −4…−1 %, Upl/B ≤ +0,27; Niedrig nicht teurer
als BAS. Bildzeit `objects3d` high nach der Korrektur: Summe 18,0 → 18,0 ms, `stress` 1,78/1,21/1,71/1,30 → 1,63/1,00/1,44/1,17 ms
(vor der Korrektur 35–60 ms). simbench (ruhig, nacheinander): natur Seeds 3/7/11 Minute 14–20 Mittel 5,02 → 5,24 ms (+4 %, Budget +10 %),
p95 8,18 → 8,94 (+9 %, Budget +15 %), Höchstwert 61,6 → 42,6; last 300 Mittel ≈ 15,1 → 14,8 ms (−2 %), p95 ≈ 29,3 → 29,7.
KI-Schritte über 16,7 ms (cityperf `spitzen` Seed 7, 10 min, drei Läufe): 10/21/17 → 15/6/1, sicherer Höchstwert 32,9 → 19,9 ms,
größter 52,8 → 40,1 ms.

**d) Lange Läufe 60 min** – GRÜN. KI Normal gegen KI Normal mit Menüschaltern; Eroberung mit drei KIs; Speicherbereinigung alle 5 min:

| Lauf | Ende | Rechenzeit | Heap MB | Einheiten max | Fehler | Speichern und Laden |
|---|---|---|---|---|---|---|
| klassisch 3 | offen nach 60 min | 195 s | 20,0 → 27,5 | 261 | keine | 1,6 MB |
| klassisch 7 | Sieg Blau, Punkte, 3312 s | 195 s | 20,4 → 26,9 | 232 | keine | 1,6 MB |
| klassisch 11 | Sieg Blau, Punkte, 3043 s | 149 s | 20,7 → 26,6 | 233 | keine | 1,6 MB |
| Eroberung 3 | Sieg Rot, Tickets, 3260 s | 422 s | 21,5 → 28,6 | 504 | keine | 2,2 MB |
| Eroberung 7 | offen nach 60 min | 732 s | 21,3 → 32,1 | 725 | keine | 3,1 MB |
| Eroberung 11 | offen nach 60 min | 598 s | 21,6 → 29,8 | 571 | keine | 2,8 MB |

Effekte, Raketen und Wracks schwanken begrenzt, der Heap folgt der Einheitenzahl. `game.events` wächst nur im Lauf ohne Oberfläche,
weil `drainEvents` je Bild in `js/main.js` die Liste leert; im Browser wächst sie nicht.

**e) Alte Spielstände** – GRÜN. v5.427 klassisch Seed 3, v5.427 Eroberung mit vier Teams Seed 7, v5.437 klassisch Seed 11 (mit
Aufzeichnung, 264 Befehle) und v5.437 Eroberung Seed 3 (323 Befehle): geladen, 3 min weiter, gespeichert (1,9–3,7 MB), neu geladen
prüfsummengleich, Aufzeichnung ab dem Stand abgespielt ohne Abweichung. Alte Normal-KI lädt mit Profil `default`.

**f) Replay** – GRÜN. `test/qa-replay.test.js` (Seed 3, 125 s): eine Aufnahme mit Verband, Automatik-Schaltern (Versorgung, Stadt),
Passagieren im Schützenpanzer und gezogener Persönlichkeit spielt prüfsummengleich ab. Je Zustand ein Abweichungstest: Persönlichkeit
im Start verfälscht, Automatik-Schalter verfälscht, Strategieziel kurz vor der Prüfsumme verfälscht, Lebenspunkte eines Passagiers
verfälscht, Fehlerhalt (ERR) mitten im Schritt; jeder meldet die Abweichung.

**g) Browser** – GRÜN nach Blocker 1, Rundgang-Korrektur und Hinweis zur Rechenzeit. Software-WebGL im Container, etwa 1 Bild/s; Bildraten hier nur
Hinweis, die echten Werte bringt Daniels Geräteprüfung.
- `npm run smoke -- --device all`: desktop, tablet, phone, ipadair, ipadairhoch, ipadsafari alle Schritte ok, keine Browserfehler;
  ipadsafariquer im Gesamtlauf fünfmal „page.tap: Timeout“ (Playwright wartet auf ein ruhig stehendes Element, bei 1 Bild/s und
  Last zu lange; die Knöpfe sind frei, nichts verdeckt sie), allein wiederholt alle Schritte ok.
- `node tools/smoke-3d.mjs`: alles in Ordnung, keine Browserfehler.
- `npm run smoke -- --long 30`: kein Einfrieren und keine Fehler bis 14,5 Spielminuten (5 min: 91 Einheiten, 10 min: 102); dann
  bricht das Skript an seiner Zeitgrenze ab, weil 1 Bild/s die 30 Spielminuten nicht schafft. Die 60-min-Läufe aus d decken die Simulation ab.
- `node tools/smoke-err.mjs`, `smoke-conquest.mjs`: grün. `smoke-scramble.mjs` scheiterte schon im BAS-Stand mit „F-16 abgelehnt“
  (Forschung ist im Startmenü an); das Skript trägt die F-16 jetzt als erforscht ein, danach grün (Alarmstart ausgelöst).
- PWA (`tools/smoke-pwa.mjs`, desktop und phone): vor der Korrektur kein Service Worker, Cache 0/323, ohne Netz kein Start; danach
  Service Worker aktiv, Cache `frontline-v447` 323/323 Dateien (alle `ASSETS` aus `sw.js`, also auch alle neuen Dateien), offline Partie
  läuft, keine Browserfehler (nur `api/auth.php` offline gescheitert, gewollt). Alle seit v5.427 neuen oder geänderten JS-Dateien stehen in `ASSETS` (`test/assets.test.js`).

**h) Sichtprüfung** – GRÜN, ohne Befund. 60 Fotos, Detail Hoch: `tools/abnahmeshots.mjs` (Seed 3; Tag, Morgen, Abend, Nacht,
Regen, Winter; Kartenstadt nah, Stadt fern, eigene Basis, Gefecht mit zwei brennenden Häusern) und `tools/gradeshots.mjs` (Seed 7, alle
sechs Stimmungen, Gefecht und vier Teams) bei Zoom 2 (nah), 1 (taktisch) und 0,4 (Lagekarte unter `BALANCE.strategic.badges` 0,6).
Gegen `docs/prd/art-direction.md`: Winter ohne grüne Inseln und ohne ausgefressene Flächen (Schneekontrast bleibt, auch bei 0,4);
Wiese mehrfarbig ohne Kachelmuster; Dächer bei 0,4 nach Wohnen, Gewerbe und Hallen trennbar; Fassaden mit Sockelschmutz; Brandrauch als
lesbare Säule mit Flammenkern, Mündungsfeuer und Leuchtspur im Gefecht; Nacht mit warmen Fenstern ohne grelle Scheiben; Abend und
Morgen mit eigenem Farbton, Regen gedämpft. Fahrzeuge in Tarnton mit Teammarke (Infanterie ist auf den Fotos zu klein zum Bewerten). Die Lagekarten-Abzeichen
erscheinen nur für Gruppen und Verbände des Spielers (`js/ui/input.js`), die Fotoszenen haben keine; geprüft im ZOOM-Nachweis.
Kontaktbögen im Arbeitsordner.

**i) Balancing** – Persönlichkeiten GRÜN, Schwierigkeiten mit Befund. `tools/f6-duel.mjs`, klassisch 30 min mit
Menüschaltern; Sieg = Sieger oder mehr Punkte (alle Partien gingen über die Zeit und wurden nach Punkten gewertet).

Jede Persönlichkeit auf Normal gegen jede andere, Seeds 1–10, je Seed eine Partie, Seiten abwechselnd (`--einmal`):

| A gegen B | A gewinnt | A als Blau/Rot | | A gegen B | A gewinnt | A als Blau/Rot |
|---|---:|---|---|---|---:|---|
| Aggressor – Verteidiger | 7/10 | 3/4 | | Verteidiger – Luftwaffe | 6/10 (1 offen) | 4/2 |
| Aggressor – Ökonom | 5/10 | 4/1 | | Verteidiger – Opportunist | 5/10 | 3/2 |
| Aggressor – Technologe | 5/10 | 4/1 | | Ökonom – Technologe | 5/10 | 4/1 |
| Aggressor – Luftwaffe | 6/10 | 5/1 | | Ökonom – Luftwaffe | 6/10 | 4/2 |
| Aggressor – Opportunist | 6/10 | 4/2 | | Ökonom – Opportunist | 6/10 | 4/2 |
| Verteidiger – Ökonom | 6/10 | 4/2 | | Technologe – Luftwaffe | 7/10 | 4/3 |
| Verteidiger – Technologe | 5/10 | 4/1 | | Technologe – Opportunist | 6/10 | 4/2 |
| | | | | Luftwaffe – Opportunist | 4/10 | 3/1 |

Siege je Persönlichkeit aus 50 Partien: Aggressor 58 %, Technologe 56 %, Ökonom 52 %, Verteidiger 50 %, Opportunist 46 %, Luftwaffe 36 %.
Keine über 75 %, kein Paar über 7 von 10. **Befund Seitenvorteil:** Blau gewinnt rund 70 % der Partien zwischen gleich starken KIs
(A als Blau 58 von 75, A als Rot 27 von 75); Punkteanteil des Siegers als Blau meist 0,7–0,9, als Rot 0,25–0,5.

Schwierigkeiten (Seeds 1–20, je Seed beide Seiten, 40 Partien):

| Paarung | Siege der ersten | als Blau/Rot | Punkteanteil als Blau/Rot | Soll |
|---|---:|---|---|---|
| Schwer gegen Normal | 28/40 | 15/13 | 0,74/0,55 | erfüllt |
| Normal gegen Leicht | 1/40 | 1/0 | 0,21/0,15 | **nicht erfüllt** |
| Schwer gegen Leicht | 2/40 | 0/2 | 0,13/0,21 | (Bezug) |

**Befund „Leicht schlägt Normal“ gilt weiter, deutlicher als bei AISTR** (dort 10 Seeds, alt 1:9, neu 0:9 als Blau): Leicht gewinnt
39 von 40 gegen Normal und 38 von 40 gegen Schwer, obwohl Leicht 0,8 Einkommen hat. Nicht behoben (Auftrag; `docs/prd/ideen.md`
„Schwierigkeitsstufen überarbeiten“).

**Offene STYLE-Punkte**
- Ökonom 24,9 Wellen: **kein Zählerfehler** in `tools/metrics.mjs`; echtes Verhalten, für Daniel. Seeds 1–10, 25 min: Ökonom 25,9
  Wellen je Team (Median 11 Einheiten, Wert 3500), default 5,1, Aggressor 11,0. Je Seed 311, 9, 7, 11, 120, 25, 8, 9, 7, 12: zwei
  Ausreißer. 73 % der Welleneinheiten waren in den 120 s davor schon in einer Welle (default 2 %). Seed 1 ab 840 s: alle 2 s eine Welle
  im Ziel Wirtschaft; ein Panzer bei (1272, 10207) nimmt den Angriffsbefehl an, bewegt sich kaum und ist im nächsten Denkschritt wieder
  frei (vermutlich eingeschlossen; Mauerbau dort „Fläche bereits belegt“). Die KI schickt dieselben festsitzenden Einheiten immer wieder.
  Vorschlag: eine Einheit, die in einer Welle war und nicht vorankam, eine Zeit lang nicht neu einplanen.
- Technologe Seed 13 an der citynet-Grenze: Gewichte nicht geändert, Prüfung begründet auf **10 Werke** gesenkt (`test/citynet.test.js`,
  `CITYNET_WORKS`). Nachgemessen Seeds 3 und 13, 20 min, alle Persönlichkeiten beidseitig: Werke Team 0/Team 1 nach 20 min Seed 3
  13/18 (Luftwaffe) bis 35/23, Seed 13 15/47 (Technologe gegen Ökonom) bis 27/21; Seed 3 Technologe 13/39. Die Zahl hängt an der
  Persönlichkeit, nicht am Netz; die Prüfung soll zeigen, dass Werke über das Netz wachsen, nicht wie stark eine Persönlichkeit baut.
- Duellskript `tools/f6-duel.mjs` im Repo (neu gegen alt per `--alt REF` im git worktree, Seiten getauscht, Ergebnis X von 40; Zeile in
  `docs/testen.md`).

**Offene Befunde** (nicht im Code): 
1. **Leicht schlägt Normal und Schwer** (i): Normal gewinnt 1 von 40 gegen Leicht, Schwer 2 von 40; vorhandener Eintrag in `docs/prd/ideen.md`.
2. **Seitenvorteil Blau** (i): Zwischen gleich starken Persönlichkeiten gewinnt Blau rund 70 % (klassisch 30 min, Menüschalter).
3. **Ökonom schickt festsitzende Einheiten immer wieder** (STYLE-Punkt, Seeds 1 und 5): 311 und 120 Wellen in 25 min statt etwa 10.
4. **FOB −25 %** (b): metrics Seeds 3/7/11, Summe 28 → 21, genau an der Grenze.
5. **Ruckeln nach 10 min im Belastungstest** (Daniel, Desktop mit RTX 4070 Ti Super, `?stress=1&perf=1`): ohne Browser nachgestellt
   (Seed 7, Eroberung, vier KIs Normal, 30 min). Spielschritt im Mittel 2,7 ms (Minute 5) bis 5,5 ms (Minute 29); einzelne Schritte über
   16,7 ms, 0–7 je Minute, ab Minute 19 häufiger. Sie entstehen, wenn ein KI-Denkschritt (11–25 ms, alle 2 s je KI; davon nur rund 3 ms
   in den Armee-Methoden, der Rest in Stadt-KI und Lagebild) mit einem Spielschritt von 5–9 ms zusammenfällt; ein einzelner Ausreißer von
   223 ms kam im zweiten Lauf nicht wieder (Speicherbereinigung oder Übersetzung). Rechenzeit im Hauptthread, die Grafikkarte hilft nicht.
   Gegen BAS kein Rückschritt (c: Schritte über 16,7 ms weniger). Vorschlag wie Baseline §8.2: KI-Arbeit eines Denkschritts auf mehrere
   Simulationsschritte verteilen. Zur Bestätigung im Browser: Messanzeige beim Ruckeln (Simulation max gegen Zeichnen max).

**Geräteprüfung Daniel (Desktop, 2026-12-16):** Spiel „sieht richtig gut aus“; Ruckeln siehe Befund 5. Ein KI-LKW pendelte in der Stadt
rund 30 px vor und zurück: **behoben** (v5.448). Ursache seit „Rathaus und Lager“ (vor v5.427): Die KI plant Pendler ab dem Rathaus, `cmdRoute`
lädt am Lager; der nächste Denkschritt erkannte die Route nicht wieder (Rathaus ≠ Lager) und gab sie alle 2 s neu, der LKW kehrte jedes
Mal zum Laden um und lieferte nie. Im Belastungstest (Seed 7, 30 min) pendelten 8 LKW aller vier KIs, nach der Korrektur keiner.
Test `test/pickupai.test.js` („Route ab der Hauptstadt bleibt bestehen …“). metrics (Seeds 3/7/11) gegen QA: Stahl 5580/5672 → 6006/6462,
Munition 9693/9813 → 10476/11401, Ausbildung 136/122 → 147/142, FOB 12/9 → 10/11, Stadt 1086/1062 → 1234/1225; keine Ausreißer.

**Prüfliste für Daniel** (nach dem Deploy der Integration; je Gerät etwa 10 min):
1. **Messanzeige:** <https://phpexpert.de/frontline/?stress=1&perf=1> öffnen, warten bis die Partie läuft, Messanzeige ablesen
   (Fenster 2 s): einmal über der eigenen Stadt bei Zoom 1, einmal ganz herausgezoomt; Grafik „Mittel“ (Pausenmenü), dann „Hoch“.
   Werte in die Tabelle der Baseline §7 (Bilder/s, je Bild ms, langsamstes ms, Simulation und Zeichnen max). Erwartung: mit vielen Einheiten
   (`stress`) flüssig; vor der QA-Korrektur kostete das Zeichnen der Einheiten hier ein Vielfaches.
2. **Offline (PWA):** <https://phpexpert.de/frontline/> normal laden und eine Partie kurz starten, dann Flugmodus an, Seite neu laden
   (iPad und Handy: vom Home-Bildschirm öffnen) und eine Partie starten. Erwartung: Spiel startet ohne Netz.
3. **Partie im Startmenü** (Desktop, iPad, Handy): Schalter wie voreingestellt, Normal, 10 min spielen: Bauen, Ausbildung, ein Verband
   (Verbandsleiste), ein Automatik-Schalter (AUTO), Schützen in einen Schützenpanzer, herauszoomen bis zur Lagekarte und zurück.
   Erwartung: keine Fehlermeldung, kein Hänger, Lagekarten-Abzeichen bei Gruppen.
4. **Stimmungen und Gefecht** (Desktop): <https://phpexpert.de/frontline/?debug=1&mood=night> und `?debug=1&weather=winter&wx=snow`
   in der Nähe eines Gefechts mit brennendem Haus ansehen. Erwartung: Rauchsäule, warme Fenster, Schnee ohne grelle Flächen.
5. **Speichern und Laden** (ein Gerät): Partie speichern, neu laden, weiterspielen; dazu ein Stand aus v5.427 oder später, falls
   vorhanden. Erwartung: Stand läuft weiter.
6. **Fehlerdialog** (Desktop): <https://phpexpert.de/frontline/?debug=1&simerror=1>. Erwartung: Debug-Dialog mit Diagnoseexport,
   Speichern und Wertung gesperrt.

### REL-Prüfnachweis

**Version und Stand:** v6.0 (`js/version.js`), `CACHE_VERSION` `frontline-v451` (vorher v450), Commit 7d9793ad auf `main`. Vorgänger v5.449.
Eintrag `docs/changes/frontline-6.md` (eine Zeile, Themen: Grafik, Ton, Verbände, Automatik, Strategie-KI mit Persönlichkeiten, Zoomstufen
und Lagekarte, Replay, Fehlerhalt, Offline). `docs/changelog.md` nur durch `npm run release`.

**Schritt 2 – `--major`:** `applyRelease(log, sw, changes, { major })` in `tools/release.mjs`: der erste Eintrag bekommt die nächste Hauptversion
mit `.0`, weitere Einträge desselben Laufs zählen weiter (v6.1 …), `CACHE_VERSION` einmal + 1, `js/version.js` auf die oberste Version.
Ohne `--major` unverändert (Test: gleiches Ergebnis wie vorher). `--dry --major` zeigt `v6.0 ← docs/changes/frontline-6.md`,
`CACHE_VERSION → frontline-v451`. Tests in `test/release.test.js`: ein Eintrag → v6.0, drei Einträge → v6.0, v6.1, v6.2 (neueste oben),
`topVersion` nach 6.0 = [6, 0] und danach v6.1 bzw. v7.0, ohne `major` gleich wie bisher. Befehl in `docs/testen.md`.

**Schritt 3 – hängt etwas an der Hauptversion 5?** Gemessen im Code, nicht angenommen:

| Stelle | Befund |
|---|---|
| `GAME_VERSION` in `js/main.js` (`canContinue`, `replayError`, `startReplay`) | nur Gleichheit (`rep.version === version`, `head.version !== version`), keine Zerlegung in Haupt- und Nebenzahl |
| `js/ui/simerror.js`, `js/ui/menu/start-html.js`, `js/ui/replayfile.js`, `js/ui/saves.js` | zeigen die Zeichenkette an („Frontline v6.0“, „Version v6.0“, Dateiname) |
| Spielstände (`js/game/savegame.js`, `js/ui/saves.js`) | Laden prüft nur `SAVE_FORMAT` (6), nicht die Spielversion; `meta.version` ist Anzeige |
| `api/save.php` | `meta.version` nur Zeichenkette von 1 bis 16 Zeichen (`v6.0` = 4) |
| `sw.js` | `CACHE_VERSION` ist eine eigene Zahl, unabhängig von der Spielversion |
| Tests mit festen „v5.“-Mustern | `test/saves.test.js` (`v5.143` als Beispielmeta), `test/release.test.js` (Beispielverlauf): beide unabhängig von der echten Version |

Kein Blocker. Beleg `test/rel-major.test.js` (3 Tests): Ein in v5.448 aufgenommener und gespeicherter Stand (Seed 3, 30 s, KI Normal) lädt mit
gleicher Prüfsumme, `canContinue(…, 'v5.448')` wahr, `canContinue(…, 'v6.0')` falsch; Aufzeichnung neu mit dem geladenen Stand als Start (wie
`resumeGame`), 25 s weiter, Prüfsumme gleich der Partie ohne Speichern und Laden, Replay spielt ohne Abweichung ab. Ein Replay-Kopf v5.448
wird in v5.448 angenommen und in v6.0 abgelehnt mit „… mit Version v5.448 aufgenommen und spielt nur in genau dieser Version. Diese Version
ist v6.0.“ Dazu: v6.0 passt in die Anzeige (`describe`) und in die API-Grenze.

**Schritt 5 – Integration:** Sperre `_integration.md` am 2026-12-16 10:25 UTC belegt (vorher frei), `main` eingemischt (dazwischen lag nichts außer Claim und Sperre),
`npm run release -- --major` (v6.0, Cache v451), `npm test` vollständig: **1548/1548 grün**, Exit-Code 0, 446 s (davon 7 neue Tests: 4 in
`test/release.test.js`, 3 in `test/rel-major.test.js`). Erst danach gepusht; Sperre und Claim fallen im selben Commit weg.

**CI und Deploy für 7d9793ad (2026-12-16):** Workflows „Test“ und „KI-Partien“ auf `main` grün (ebenso auf `claude/rel`), „Deploy“ danach
grün (Lauf 49776957167, 10:39 UTC). Webspace geprüft: <https://phpexpert.de/frontline/sw.js> liefert `CACHE_VERSION = 'frontline-v451'`,
`js/version.js` liefert `GAME_VERSION = 'v6.0'` (daraus baut das Startmenü „Version v6.0“; Anzeige im Browser prüft Daniel).
**Daniel nimmt ab:** (1) Startmenü zeigt „Version v6.0“; (2) Offline-Start nach dem Update (einmal online laden, dann ohne Netz starten);
(3) ein alter Spielstand lädt und läuft weiter (die Aufzeichnung beginnt dabei neu, ein altes Replay aus v5.x lässt sich in v6.0 nicht
abspielen, mit Meldung).
