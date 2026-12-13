# frontline6immersion – Review und Prompts

Gehört zu [frontline6immersion.md](frontline6immersion.md). Stand 2026-12-12, geprüft gegen `main` (v5.428).
Teil 1 ist die Review des Plans, Teil 2 die Regeln für jede Sitzung, Teil 3 die Prompts, die Daniel pro Paket in eine neue Sitzung gibt.
Die Empfehlungen aus Teil 1 sind am 2026-12-12 in den Plan übernommen; der LLM-Pilot ist zurückgestellt. Zweitreview vom 2026-12-13: Die ergänzten Regeln in Teil 2/3 und im aktuellen Plan haben Vorrang vor historischen Empfehlungen in Teil 1.

## Teil 1: Review

### Gesamturteil
Ziel, Grenzen und Qualitätsregeln passen zum Repo (DOM-freie Simulation, `game.issue`, `js/data`, Release nur über `npm run release`).
Die Paketliste wurde aber offenbar **ohne Blick in die Feature-Landkarte** geschrieben: Mehrere Pakete beschreiben Funktionen, die es
schon gibt. Dazu kommen ein paar Abhängigkeiten, die zu streng oder falsch herum sind, und Prozessregeln, die viel Pflegeaufwand
erzeugen. Mit den Korrekturen unten wird der Plan kürzer und verlässlicher.

### A. Pakete, die Vorhandenes nachbauen würden
| Paket | Was es schon gibt | Empfehlung |
|---|---|---|
| REPLAY | Paket „Replays“ (PRD §16a): `game/replay.js`, `replayplay.js`, `ui/replayfile.js`; Seed, Startoptionen, Spielerbefehle je Schritt, Prüfsummen alle `BALANCE.replay.sumEvery` s, KI rechnet neu, Fortsetzen nach Spielstand | Auf **Lückenprüfung (S)** kürzen; Aufzeichnung externer Entscheidungen gehört ins LLM-Paket. WORK und LLM hängen dann nicht mehr an einem großen Paket |
| ERR | `core/loop.js` fängt Fehler in update/render schon ab, meldet jeden einmal in der Konsole, das Spiel **läuft weiter** (bewusste Entscheidung) | Bleibt, aber als Änderung dieses Verhaltens: Simulationsfehler pausieren mit Bericht und Replay-Export, Renderfehler weiter wie bisher |
| TRUST | `docs/prd/konto.md` sagt schon ausdrücklich „kein vollständiger Betrugsschutz“, Partie-Infos „Anzeige, kein Beleg“; signierte Tokens in `api/match.php`; es gibt keine Rangliste | Auf **Prüfung (S)** kürzen; nur Lücken in Tests/Doku schließen. Erst bei geplanter Rangliste wieder groß |
| GLB | Pilot existiert: `?modelle=glb`, Kampfpanzer aus `.glb`, `render/units/meshunit.js`, `tools/glb2mesh.mjs` | Den **vorhandenen Piloten bewerten** (übernehmen, erweitern oder entfernen), nicht neu anfangen |
| FX, GEO, GRADE | Rauch, Nachrauch, Staubring, Erdklumpen, Trümmer, Fahrspuren, Brandringe; Bodenflecken, Gras im Wind, Baumvielfalt, Wasser; HDR, Tonkurve, Bloom, Höhennebel, Lichtschächte, Gefechtslicht | Bleiben, brauchen aber **konkrete Ziele aus ART** („was genau sieht heute falsch aus“) statt „natürlicher“ |
| GRP, ZOOM | Formationen (`game/formation.js`), Kontrollgruppen Strg+0–9, Detailstufen beim Herauszoomen, Zoom 0,35–3 | Ausdrücklich darauf aufbauen (steht bei GRP schon, bei ZOOM fehlt es) |

### B. Abhängigkeiten
- **FRONT** hängt an AUTO, ZOOM, STYLE. Fachlich braucht es nur AISTR (KI-Reaktion) und ZOOM (Darstellung). AUTO und STYLE weg,
  dann kann FRONT eine Welle früher starten. Vorher aber eine **Entwurfsentscheidung mit Daniel**: Es gibt schon Konfliktzone, Flaggen und
  Tickets, Stadtgebiet, Seiten-Baugebiete und Viertel-Sperre. Ohne klare Abgrenzung entsteht ein sechstes Gebietskonzept.
- **GRP** hängt an ERR: kein fachlicher Grund. Die Abstimmung mit dem Spielstand ist eine Dateifrage, keine Abhängigkeit.
- **WORK** sollte zuerst ein **Mess-Gate nach BAS** sein: BAS misst die Simulationszeit unter Last (`?stress`, Node-Skript). Liegt sie weit
  unter dem Bildbudget, wird WORK direkt als No-Go abgeschlossen, statt bis Welle 4 als offener L-Block mitzulaufen.
- **Licht vor Material:** GRADE (Licht, Tonkurve) kommt nach GEO/BLD/MAT/FX. Farben und Materialien werden dann unter einem Licht
  abgestimmt, das sich danach noch ändert. Empfehlung: ART legt die Licht- und Tonkurven-Basis fest, GRADE ist nur noch die Feinabstimmung.

### C. Lücken
- **„Größere Armeen“** steht im Ziel, aber kein Paket ändert Einheitenlimit (300 bzw. 500 Plätze, `BALANCE.slotCap`) oder misst
  Leistung bei mehr Einheiten. BAS soll das messen; Daniel entscheidet, ob das Limit steigt (eigenes Paket) oder ob das Ziel nur
  „weniger Mikromanagement“ heißt.
- **REL:** `tools/release.mjs` erhöht nur die Nebenversion (v5.428 → v5.429). „6.0“ braucht eine Option `--major` mit Test in
  `test/release.test.js`; das gehört ins REL-Paket.
- **SND:** Der Ton wird komplett mit WebAudio erzeugt, ohne Audiodateien (PRD §14, keine Lizenzfragen). Funkmeldungen mit Stimme
  brechen dieses Prinzip, das muss Daniel entscheiden (Sprachsynthese des Browsers, Samples oder nur Funkgeräusch).
- **LLM:** Ein Sprachmodell im Browser braucht entweder ein lokales Modell oder einen API-Schlüssel beim Spieler; beides
  widerspricht „offline, keine CDNs“ ohne klare Opt-in-Regel. Außerdem zeichnet das Replay nur Spieler-Befehle auf (`noteCommand`);
  KI-Teams rechnen beim Abspielen neu. LLM-Ratschläge müssen deshalb eigens aufgezeichnet werden, sonst ist das Replay kaputt.
- **Echte Geräte** (iPad, Android) kann kein Agent prüfen. Diese Schritte als Daniels Aufgabe kennzeichnen, mit Checkliste aus BAS.

### D. Prozess
- **Drei Statusquellen** (Tabelle, eingebettetes Diagramm, `.mmd`) je Statuswechsel synchron halten ist fehleranfällig und erzeugt
  Konflikte bei parallelen Agenten. Empfehlung: Status nur in der Tabelle; Diagramm(e) zeigen nur die Abhängigkeiten.
- **Genaue Modellbezeichnung im Repo:** Claude-Sitzungen schreiben keine Modell-IDs in Dateien, die ins Repo gehen. Die Prompts lassen
  deshalb die Rolle aus der CLAUDE.md-Tabelle eintragen (Opus/Sonnet/Haiku bzw. Anbieter und Rolle).
- **Status-Commit auf main** passt zum Ablauf in CLAUDE.md („Zusammenführen … nach main pushen“). Cloud-Sitzungen pushen aber nur
  mit ausdrücklicher Erlaubnis auf einen anderen Branch als ihren eigenen; die Prompts enthalten diese Erlaubnis.
- **Golden-Prüfsummen:** AISTR, STYLE, FRONT, AUTO ändern das KI-Verhalten und damit `test/golden.test.js` und die Kennzahlen von
  `npm run metrics`. Das ist gewollt, muss aber je Paket begründet und mit `npm run metrics -- --update` gesetzt werden. AIREF und alle
  Grafikpakete dürfen sie **nicht** ändern; das ist ihr wichtigstes Abnahmekriterium.
- Dateiname ohne Datum (andere Pläne: `2026-12-04-….md`): unkritisch, nur uneinheitlich.

### E. Vorgeschlagene Reihenfolge (nach Korrektur)
| Welle | Pakete |
|---|---|
| 0 | BAS (mit Bestandsaufnahme und Worker-Gate) |
| 1 | ERR, ART (mit Licht-Basis), AIREF, UX, SND, REPLAY-Prüfung, TRUST-Prüfung, WORK-Gate |
| 2 | GEO, BLD, MAT, FX, GLB-Bewertung; GRP; AISTR |
| 3 | GRADE; AUTO, ZOOM, STYLE |
| 4 | FRONT (nach AISTR, ZOOM, Entwurf mit Daniel); WORK nur bei Go (LLM zurückgestellt) |
| 5–6 | QA, REL |

## Ergänzung zum Review (2026-12-13)

- Replay-Prüfsummen müssen neue deterministische Zustände tatsächlich erfassen; Golden- und Metrikreferenzen getrennt behandeln.
- WORK und REPLAY sind vor GRP/AISTR verbindliche Architektur-/Vertrags-Gates; ein begründetes No-Go ist ausreichend. Produktive Worker-Migration nur nach gesonderter Freigabe und Anpassung des Plans.
- ERR stoppt sofort und schützt reguläre Spielstände und Wertung; Debug-Fortsetzung nur ausdrücklich.
- Fachlicher Frontlinienentwurf in UX vor GRP/AISTR, Umsetzung später in FRONT.
- Kuratierte Referenzbilder dauerhaft sichern; optionale bekannte Modellbezeichnung zusätzlich zur Rolle.
- Drittreview (2026-12-13): Koordination über Claim-Dateien und Integrationssperre statt Status-Commits in der Tabelle; Status WARTET für ausstehende Freigaben; Referenzbilder höchstens 300 KB je Bild und 10 MB insgesamt (WebP oder JPEG).

## Teil 2: Für jedes Paket (gilt in jeder Sitzung)

1. `CLAUDE.md` vollständig lesen (gilt für jedes Werkzeug, siehe `AGENTS.md`), `git fetch origin main`. Letzten Lauf des Workflows
   „Test“ auf `main` prüfen; ist er rot, nicht integrieren: Reparatur über `_main-rot.md` (Claim-README) oder Daniel melden.
2. Plantabelle prüfen: Paket OFFEN, alle Abhängigkeiten FERTIG (WARTET reicht nicht). In `frontline6immersion-claims/` prüfen: keine
   Datei `<ID>.md`, keine Überschneidung deiner Schreibdateien mit fremden Claims. Sonst abbrechen und melden.
3. **Claim** genau nach `frontline6immersion-claims/README.md`: nur die Datei `<ID>.md` anlegen, committen, nach `main` pushen.
   Abgewiesener Push → neu lesen; ist das Paket inzwischen belegt, abbrechen. Tabelle und Protokoll jetzt **nicht** ändern.
   **Daniel erlaubt mit diesem Auftrag Pushes nach `main` für Claim-, Sperr- und Integrations-Commits; Force-Push nie.**
4. Arbeiten auf dem Branch der Sitzung. Vor jeder Änderung messen (an echten Seeds, gegen die Baseline aus BAS in
   `docs/superpowers/plans/frontline6immersion-baseline.md`). Keine erfundenen Zahlen.
5. Repo-Regeln: Werte nach `js/data/` mit deutschem Kommentar, neue Browserdateien in `sw.js` `ASSETS` und in die `CLAUDE.md` des
   Ordners, `docs/changes/`-Eintrag (eine Zeile), PRD-Themendatei, Hilfe (`js/ui/helptext.js`, `js/ui/menu/start-html.js`),
   Feature-Landkarte, `npm run docs`, `npm run index` wo nötig.
6. Tests: Pakettests, `npm run test:quick`, vor dem Push `npm test`. KI/Wirtschaft zusätzlich `npm run metrics` und `npm run econ`.
   Grafik zusätzlich `npm run bench3d -- --json` und `npm run smoke -- --device all`, Vorher-/Nachher-Fotos der Referenzszene.
   Golden-Prüfsummen nur bei begründeter Regel- oder Prüfschemaänderung neu setzen, im Commit begründen. GRP/AISTR/STYLE/AUTO müssen neue relevante deterministische Zustände in Save/Replay und Prüfsummen erfassen; gezielte Negativtests ergänzen. KI-Zustand bei Aufnahme und Wiedergabe konsistent erfassen. Replay-/Save-Format und alte Dateien nach dem REPLAY-Vertrag behandeln. Metrikreferenzen und Golden-Prüfsummen getrennt aktualisieren.
7. Zusammenführen, nur unter der Integrationssperre (`_integration.md`, Claim-README): `git fetch origin main`, Paket-Branch auf
   den neuesten `main` bringen (merge, kein Force-Push), `npm run release`, `npm test`; im selben Commit Plantabelle auf FERTIG bzw.
   WARTET, Fortschrittsprotokoll-Zeile (Commit, Testnachweis, Kennzahlen vorher/nachher), eigene Claim-Datei und `_integration.md`
   löschen; nach `main` pushen. Wird der Push trotz Sperre abgewiesen: nichts erzwingen, neu holen, Release und Tests wiederholen;
   nach dem dritten Fehlschlag Sperre lösen und Daniel melden.
8. Anhalten und Daniel fragen bei: neuer Spielregel, die der Plan nicht nennt; Dateien mit Lizenz (Modelle, Töne, Texturen); Umfang
   deutlich über der Schätzung; Konflikt mit einem laufenden Paket; Schreibdatei, die ein fremder Claim hält.
9. Abschlussbericht an Daniel (höchstens 150 Wörter): was geändert, Messwerte vorher/nachher, offene Punkte, was Daniel selbst prüfen
   muss (echte Geräte, Optik).

## Teil 3: Prompts

Jeder Prompt beginnt mit diesem Kopf (hier einmal ausgeschrieben, in jedem Prompt mit dem Paket-Kürzel):

> Paket **<ID>** aus dem Plan frontline6immersion. Lies zuerst `CLAUDE.md`, dann in `docs/superpowers/plans/frontline6immersion.md`
> den Abschnitt zu <ID> und in `docs/superpowers/plans/frontline6immersion-prompts.md` „Teil 1“ und „Teil 2: Für jedes Paket“, und
> halte dich an Teil 2 und `frontline6immersion-claims/README.md`. Du darfst für Claim-, Sperr- und Integrations-Commits nach `main` pushen, nie mit Force.

### BAS – Baseline und Abnahmeziele (Opus, Messungen an Haiku-Hilfsagenten)
```
[Kopf mit BAS]
Ziel: Messbasis und verbindliche Zielbudgets für Frontline 6 in docs/superpowers/plans/frontline6immersion-baseline.md.
1. Bestandsaufnahme: Für jedes der 23 Pakete in docs/feature-landkarte.md und im Code nachsehen, was schon existiert. Tabelle
   „Paket | vorhanden (Datei, PRD) | echte Lücke | Empfehlung: bauen / kürzen / streichen“. Teil 1 der Prompt-Datei ist der Startpunkt,
   prüfe ihn nach.
2. Grafik: npm run bench3d -- --json für alle Szenen, Schatten mid und high; Ergebnisse als Tabelle (Draw, Schatten, Dreiecke, KB,
   Upl/B). Referenzfotos mit npm run smoke -- --device all für Tag, Nacht, Regen, Schnee (URL-Parameter aus docs/testen.md), ein fester
   Seed und eine feste Kamera, die ART übernimmt. Smoke-Fotos nach .smoke/; kleine kuratierte, komprimierte Auswahl eigener Spielszenen nach docs/superpowers/plans/frontline6immersion-references/ committen (WebP/JPEG, höchstens 300 KB je Bild, 10 MB insgesamt). Relative Links, Seed, Kamera, Version, Wetter und Detailstufe dokumentieren; übrige Smoke-Artefakte nicht committen.
3. Simulation: Node-Skript (new Game mit 4 KIs, Eroberung, Seeds 3, 7, 11) misst ms je Spielschritt bei steigender Einheitenzahl bis zum
   Limit (BALANCE.slotCap, Eroberung 500). Daraus das Worker-Gate: Schwelle festlegen und sagen, ob WORK Go oder No-Go ist.
4. KI und Wirtschaft: npm run metrics und npm run econ, Werte und erlaubte Toleranzen je Kennzahl festhalten.
5. Geräte: Checkliste für Daniel (URL ?stress=1&perf=1, was in F3 abzulesen ist, iPad/Android/Desktop), Felder für seine Werte leer lassen.
6. „Größere Armeen“: messen, wo das Limit heute greift; Frage an Daniel formulieren (Limit erhöhen oder nur weniger Mikromanagement).
Abnahme: Baseline-Datei mit Messwerten, Budgets (Grafik je Szene, ms je Schritt, KI-/Wirtschaftstoleranzen), Bestandsaufnahme,
Worker-Gate und Liste der vorgeschlagenen Plan-Änderungen. Den Plan selbst nur nach Daniels Zustimmung ändern.
Keine Codeänderungen am Spiel.
```

### ERR – Simulationsfehler sicher behandeln (Sonnet)
```
[Kopf mit ERR]
Ausgangslage: js/core/loop.js fängt Fehler in update und render in guard() ab, meldet jeden einmal in der Konsole und lässt das Spiel
weiterlaufen. Ein Fehler mitten im Simulationsschritt lässt aber einen halb gerechneten Zustand zurück.
Ziel:
1. Fehler in update (Simulation): laufende Tick-Schleife sofort abbrechen (auch bei mehreren fälligen Schritten), pausieren (loop.paused), Zustand als inkonsistent markieren und onSimError(err) einmal aufrufen. loop.js bleibt
   ohne DOM-Zugriff außer requestAnimationFrame.
2. Fehler in render: Verhalten wie bisher (einmal melden, weiterlaufen), zusätzlich ein Zähler für die Messanzeige (ui/perfmeter.js).
3. UI (js/ui, neue kleine Datei oder Pausenmenü): Meldung mit GAME_VERSION (js/version.js), Seed, game.steps, game.time, Fehlertext
   und Stack (gekürzt); Diagnosebericht kopieren/exportieren, Replay bis zum letzten vollständig abgeschlossenen Tick exportieren (nur sofern verlässlich), inkonsistenten Zustand getrennt als Diagnose exportieren, letzten gültigen Stand laden oder neu starten. Reguläres Speichern, Autosave/Cloud-Save und Match-Wertung für den fehlerhaften Lauf sperren. „Trotzdem weiter“ ausschließlich im Debug-Modus nach ausdrücklicher Bestätigung, Sperren bleiben bestehen. Texte deutsch, Hilfe ergänzen.
4. Tests in Node: update wirft → pausiert, Rückruf genau einmal; render wirft → läuft weiter; zweiter gleicher Fehler → keine zweite Meldung; mehrere fällige Schritte → kein weiterer update nach Fehler; fehlerhafter Zustand überschreibt keinen gültigen Stand und wird nicht gewertet.
5. PRD (steuerung-oberflaeche oder ton-speichern) um einen Absatz ergänzen, Feature-Landkarte eine Zeile.
Nicht: Simulation in js/game ändern, Fehler verschlucken, Golden-Prüfsummen ändern.
```

### ART – Art Direction und Referenzszene (Opus, Umsetzung kleiner Anpassungen Sonnet)
```
[Kopf mit ART]
Ziel: Eine verbindliche Bildsprache, an der GEO, BLD, MAT, FX und GRADE abgenommen werden.
1. Referenzszene aus BAS übernehmen (Seed, Kamera, Zoom 0,5 / 1 / 2, Tag/Nacht/Regen/Schnee). Fotos mit npm run smoke.
2. Fotos ehrlich bewerten: je Bereich (Boden, Vegetation, Gebäude, Einheiten, Effekte, Licht) die drei auffälligsten Schwächen mit
   Bildausschnitt benennen. Panzer und F-16 als gelungene Referenz beschreiben: was genau sie gut macht.
3. Datei docs/prd/art-direction.md (oder unter docs/architektur/, wenn Daniel das lieber will): Farbpalette (Gelände, Gebäude, Einheiten)
   mit Hex-Werten, Teammarkierungen für Blau/Rot/Grün/Gelb (lesbar weit herausgezoomt, auch bei Rot-Grün-Schwäche), Materialregeln
   (Glanz, Abnutzung), Licht- und Tonkurven-Basis je Stimmung.
4. Licht-Basis jetzt festlegen: Werte in render3d/lights3d.js, sun3d.js und post3d.js prüfen und, falls nötig, als kleine Änderung
   setzen, damit GEO/BLD/MAT/FX unter dem endgültigen Licht abgestimmt werden. Vorher/Nachher-Fotos.
5. Für jedes Grafikpaket 3 bis 5 prüfbare Ziele formulieren (z. B. „Wiese bei Zoom 1 zeigt mindestens zwei Farbtöne, kein sichtbares
   Kachelmuster“), mit Draw-Call-/Dreiecksbudget aus BAS.
Abnahme: Daniel gibt Dokument und Referenzfotos frei, bevor GEO/BLD/MAT/FX starten. Kuratierte Sollbilder im Referenzordner aus BAS dauerhaft sichern. Golden-Prüfsummen unverändert.
```

### AIREF – Kampf-KI modularisieren (Sonnet)
```
[Kopf mit AIREF]
Ausgangslage: js/ai/army/combat.js hat rund 2 300 Zeilen; die Methoden werden über Object.assign an die Klasse AI (js/ai/ai.js)
gehängt (Armee, Angriffswellen, Rückzug, Artillerie, Späher, Flanke, Häuserkampf, Kommandeur, Jets, Minen, U-2).
Ziel: Reine Umstrukturierung ohne Verhaltensänderung.
1. Zuerst Liste aller Methoden mit Zeilenzahl und Gruppierung nach Verantwortung (z. B. waves.js, retreat.js, artillery.js, scouts.js,
   housefight.js, air.js), dazu Querverweise zwischen den Gruppen. Plan kurz an Daniel, dann umsetzen.
2. In kleinen Schritten verschieben; nach jedem Schritt test:fast und node --test --test-reporter=dot test/golden.test.js.
3. Öffentliche Schnittstellen und Methodennamen bleiben gleich; snapshot()/restoreMemory() und Spielstände unverändert.
4. Neue Dateien: sw.js ASSETS, js/ai/CLAUDE.md (höchstens 4 KB), Feature-Landkarte (mehrere Zeilen nennen ai/army/combat.js),
   npm run index, npm run deadcode.
Abnahme: Golden-Prüfsummen und npm run metrics exakt gleich wie vorher (Ausgabe vorher/nachher im Nachweis), npm test grün,
keine Datei über ca. 600 Zeilen. Kein docs/changes-Eintrag nötig, wenn sich für Spieler nichts ändert (dann im Commit so sagen).
```

### UX – Bedienkonzept und Informationshierarchie (Opus)
```
[Kopf mit UX]
Ziel: UI-Vertrag für GRP, AUTO, ZOOM und FRONT sowie fachlicher Frontlinienentwurf vor GRP/AISTR. Keine Codeänderung.
1. Bestand erfassen (docs/prd/steuerung-oberflaeche.md, ui/controller.js, ui/hud/): Kontrollgruppen Strg+0–9, Formationen,
   Befehlskarte und Wischleiste, untätige LKW (V), Minimap, Detailstufen, Pausenmenü, Touch-Gesten.
2. Entwurf in docs/superpowers/specs/frontline6-ux.md: Verbandskarte (was zeigt sie, wo sitzt sie auf Desktop, iPad, Telefon),
   Automatik-Schalter je Verband und global, Zoomstufen (nah, taktisch, strategisch: was wird ab welchem Zoom wie gezeigt),
   Anzeige der Frontlinie. Progressive Offenlegung: was sieht ein Neuling, was erst auf Wunsch.
3. Für jede neue Bedienung: Maus, Tastatur, Touch; Konflikte mit bestehenden Tasten prüfen (helptext.js).
4. Skizzen als ASCII oder kleine HTML-Mockups unter docs/superpowers/specs/ (nicht vom Spiel geladen).
5. Fachlicher Frontlinienentwurf in docs/superpowers/specs/frontline6-front.md: bestehende Gebietsregeln abgrenzen, Einfluss/Stabilität/umkämpfte Gebiete, Versorgung/Wirtschaft ohne Doppelwertung, KI-Ziele/Sicht, Darstellung und Save/Replay-Vertrag festlegen. Keine Implementierung.
Abnahme: Daniel gibt UI-Vertrag und fachlichen Frontlinienentwurf frei. Offene Fragen am Ende als Liste.
```

### SND – Sound und Atmosphäre (Sonnet)
```
[Kopf mit SND]
Ausgangslage: Alle Töne werden mit WebAudio erzeugt, es gibt keine Audiodateien (js/audio/sound.js, engines.js, engine-scene.js,
music.js; PRD ton-speichern §14). Dieses Prinzip bleibt, außer Daniel entscheidet anders.
Vor dem Bauen Daniel fragen: Funkmeldungen nur als Funkgeräusch mit Piepton, oder mit Stimme über die Sprachsynthese des Browsers
(offline nicht überall verfügbar)? Keine Audiodateien ohne seine Zustimmung.
Ziel:
1. Entfernung: Tiefpass und Lautstärke nach Abstand zur Bildmitte und Zoom, ferne Gefechte dumpf.
2. Umgebung: Wind, Regen/Schnee aus dem Wetter, Vögel am Tag, Grillen nachts, Stadtgeräusch nahe der Stadt; dezent.
3. Motoren: vorhandene Motorgeräusche nach Abstand und Zahl begrenzen.
4. Musik: Übergänge der dynamischen Musik (BATTLE_TYPES) weicher.
5. Messen: Zahl gleichzeitiger Audio-Knoten im langen Lauf (npm run smoke -- --long 20) vorher/nachher; Obergrenze festlegen.
Tests: test/sound und test/music erweitern; Schalter F2 schaltet weiterhin alles aus.
```

### GEO – Terrain und Landschaft (Sonnet)
```
[Kopf mit GEO]
Grundlage: Ziele für GEO aus der ART-Datei, Budget aus der Baseline. Dateien: js/render3d/ground3d.js, grass3d.js, nature3d.js
(trees3d.js nur nach Absprache mit BLD/MAT). Vorhanden: Bodenflecken, Wegsaum, Gras im Wind, Baumvielfalt, Wasser, Fahrspuren.
1. Referenzszene vorher fotografieren, bench3d vorher.
2. ART-Ziele einzeln umsetzen: Farbvariation des Bodens, Übergänge Wiese/Acker/Weg/Ufer, Bodendetails. Zufall im Bild nur über feste
   Hashes der Lage, nie Math.random (Bilder je Seed gleich).
3. Alle Detailstufen (Niedrig, Mittel, Hoch) prüfen; „Niedrig“ darf nicht teurer werden.
4. Vorher/Nachher-Fotos für Daniel, bench3d innerhalb des Budgets.
Nicht: js/game ändern, Karten oder Golden-Prüfsummen ändern, gemeinsame Shader (shade3d.js, post3d.js) ohne Absprache mit MAT/GRADE.
```

### BLD – Gebäude und Stadt (Sonnet)
```
[Kopf mit BLD]
Grundlage: ART-Ziele für Gebäude, Budget aus der Baseline. Dateien: js/render3d/townstyles3d.js, town3d.js (damage3d.js,
bigbuild3d.js nur, wenn ein ART-Ziel es verlangt). Vorhanden: Gebäudevielfalt, Mehrzell-Grundstücke, Materialfotos, Schadensstufen.
1. Stadt der Referenzszene bei Zoom 0,5 / 1 / 2 fotografieren.
2. Proportionen, Fassadenalterung, Dachvariation nach ART umsetzen.
3. Lesbarkeit prüfen: Wohnen, Werke, Großbauten, Lager, Fliegerhorst müssen weit herausgezoomt unterscheidbar bleiben; Fotos mit
   Beschriftung, welcher Typ was ist.
4. Grobformen (Fernform, Schattenwerfer) mitziehen; bench3d im Budget.
Nicht: Stadtregeln in js/game ändern, Golden-Prüfsummen ändern.
```

### MAT – Einheiten und Materialien (Sonnet)
```
[Kopf mit MAT]
Grundlage: ART-Ziele für Einheiten, Budget aus der Baseline. Dateien: js/render3d/units3d.js, shade3d.js, solids3d.js
(render/units/unitpaint.js für Lack). Panzer und F-16 sind die Referenz: nur ändern, wenn ein ART-Ziel es ausdrücklich verlangt.
1. Einheitenschau (npm run preview) und Referenzszene vorher.
2. Tarnfarben natürlicher, Teammarker dezent, aber für vier Teams auch weit herausgezoomt eindeutig (ART-Regel, Rot-Grün-Schwäche).
3. Oberflächen: Abnutzung, Schmutz unten, Glanz nach ART; Instancing über Teams erhalten.
4. shade3d.js ist geteilt: Änderungen dort im Fortschrittsprotokoll ankündigen, GEO/BLD informieren.
Abnahme: Vorher/Nachher-Fotos, bench3d im Budget, Golden unverändert.
```

### FX – Gefechtsatmosphäre (Sonnet)
```
[Kopf mit FX]
Grundlage: ART-Ziele für Effekte, Partikelbudget aus der Baseline. Datei: js/render3d/fx3d.js (tracks3d.js nach Absprache).
Vorhanden: Explosion, Leuchtspur, weicher Rauch, Nachrauch, Staubring, Erdklumpen, Trümmer, Brand, Fahrspuren, Brandringe.
1. Langer Lauf vorher (npm run smoke -- --long 20): Zahl aktiver Teilchen und Lebensdauern über die Zeit messen.
2. Rauch, Staub, Erde und Kampfspuren nach ART verbessern; gleiche Wirkung lieber mit weniger Teilchen.
3. Obergrenze je Detailstufe in den Daten festhalten; langer Lauf nachher darf nicht anwachsen.
Abnahme: Fotos/kurze Bildfolgen vorher/nachher, Teilchenzahl im Budget, Golden unverändert.
```

### GRP – Persistente Verbände (Sonnet, Entwurf vorab mit Opus prüfen lassen)
```
[Kopf mit GRP]
Grundlage: UI-Vertrag aus UX (docs/superpowers/specs/frontline6-ux.md, §2–§5 und §9), abgeschlossene WORK-Architekturentscheidung und REPLAY-Vertrag. Vorhanden: game/formation.js, Kontrollgruppen Strg+0–9
(prüfen, ob sie nur im UI oder im Spielzustand liegen).
Ziel: Verbände als Teil des Spielzustands, damit Spielstand, Replay und später AUTO/ZOOM sie nutzen können.
1. Datenmodell: game.groups je Team (id, Name, Sollstärke je Einheitentyp, Formation, Status: bereit / im Gefecht / geschwächt /
   aufgefüllt). Werte (Schwellen für Status) nach js/data/balance.js.
2. Befehle über game.issue nach docs/rezepte/neuer-befehl.md: Verband bilden, umbenennen, Einheiten zufügen/entfernen, auflösen,
   Gruppenbefehl (Ziel, Formation).
3. Verlust: tote Einheiten fallen heraus; leerer Verband bleibt mit Sollstärke bestehen (für AUTO), Auflösen nur per Befehl.
4. Spielstand: Migration nach docs/architektur/spielstand.md, alte Spielstände laden ohne Verbände. Replay: Befehle laufen über
   game.issue und werden damit aufgezeichnet; Test, dass ein Replay mit Verbandsbefehlen gleiche Prüfsummen ergibt.
5. UI nach UX-Vertrag; Strg+0–9 weiter nutzbar.
Tests: Bilden, Verlust, Auflösen, Speichern/Laden, Replay. PRD steuerung-oberflaeche, Hilfe, Feature-Landkarte.
Neue Verbandszustände in stateValue/stateSum aufnehmen und Abweichungstests ergänzen; bestehendes KI-Verhalten unverändert. Golden-Referenzen nur bei notwendiger Prüfschemaänderung begründet aktualisieren.
```

### AISTR – Strategische KI-Ebene (Opus Entwurf, Sonnet Umsetzung)
```
[Kopf mit AISTR]
Ausgangslage: AI.think() (js/ai/ai.js) arbeitet jeden Denkschritt dieselbe Reihenfolge ab (Baustellen, Verteidigung, Rückzug,
Expansion, Forschung, Produktion, …, Armee); Werte je Schwierigkeit in BALANCE.difficulty, weitere in js/data/ai.js.
Voraussetzung: AIREF, UX, WORK und REPLAY fertig; Architektur-/Replay-Verträge beachten. Eine Frontlinie gibt es nicht (Daniel 2026-12-13, docs/superpowers/specs/frontline6-front.md).
Ziel: Eine Strategieebene darüber, die Ziele und Ressourcenprioritäten setzt; die Fachmodule lesen diese Prioritäten.
1. Entwurf (Opus, kurz, docs/superpowers/specs/frontline6-aistr.md): Ziele (z. B. ausbauen, Wirtschaft, Forschung, Luft, Angriff auf
   Ziel X, Verteidigen), wie oft neu bewertet wird, welche Fachmodule welche Priorität lesen, welche Information die KI nutzt (gleiche
   Regeln wie der Spieler: welche Sicht hat sie heute? Bestand dokumentieren, nicht stillschweigend ändern). Daniel zeigen.
2. Umsetzung: deterministisch (makeRng/Team), Zustand in snapshot()/restoreMemory(), Werte in js/data/ai.js.
3. Messen vorher/nachher: npm run metrics, KI gegen KI über mindestens 10 Seeds; neue Kennzahlen für Strategiewechsel in
   tools/metrics.mjs.
4. Spitzen glätten (aus BAS, Baseline §3, §8): Die Teams denken bereits versetzt (AI-Konstruktor: timer und cityTimer je Team, seit
   v5.93). Die Spitzen kommen aus einem einzelnen think() einer KI. Zuerst je Phase von think() messen (aiRaid, aiDefend, aiCity,
   snapshot, defend, … Armee), welche teuer ist. Dann die Arbeit eines Denkschritts feiner auf mehrere Simulationsschritte verteilen
   (z. B. Phasen reihum, Stadt-KI nicht im selben Schritt wie die Armee), deterministisch, Zustand in snapshot()/restoreMemory().
   Vorher/nachher: Zeit von game.update und KI getrennt je Schritt (Muster in Baseline §3), Seeds 3, 7, 11, 10 Spielminuten; Zahl der
   Schritte über 16,7 ms durch KI darf nicht steigen (heute Seed 7: 14 von 12 000), Ziel deutlich weniger; KI-Stärke wie in der Abnahme.
   Kein Gewinn ohne Komplexität: Gibt es keine einzelne teure Phase, die sich mit einer kleinen Änderung (z. B. Phasenzähler in think(),
   wenige Dutzend Zeilen) verschieben lässt, oder sinken die Spitzen kaum, die Verteilung weglassen und Messwerte samt Begründung ins
   Fortschrittsprotokoll schreiben. Das ist ein gültiger Abschluss dieses Schritts.
Abnahme: KI mindestens so stark wie vorher (Siegquote gegen alte KI über die Seeds), sichtbare Zielwechsel in den Kennzahlen,
Golden und metrics begründet neu gesetzt (npm run metrics -- --update), npm test grün. PRD ki.
```

### REPLAY – Lückenprüfung (Sonnet oder Haiku)
```
[Kopf mit REPLAY]
Ausgangslage: Replays gibt es (Paket „Replays“, PRD §16a): js/game/replay.js, replayplay.js, ui/replayfile.js, test/replay.
Ziel: Prüfen, ob die Kriterien des Plans erfüllt sind, und nur Lücken schließen.
1. Je Kriterium (Seed, Version, Startsnapshot, tickgenaue externe Befehle, Prüfsummen, KI rechnet neu, keine doppelten Befehle,
   Versionskompatibilität, offline abspielen) Fundstelle in Code oder Test nennen oder als Lücke markieren.
2. Lücken nur schließen, wenn klein (S); größere als Vorschlag an Daniel.
3. Aufzeichnung externer KI-Entscheidungen (für einen späteren LLM-Pilot): hier nur notieren, wo sie anschließen müsste.
4. Verbindlichen Replay-/Save-Vertrag für GRP/AISTR/STYLE/AUTO festhalten: stateValue/stateSum um neue relevante deterministische Zustände erweitern, KI-Zustand bei Aufnahme und Wiedergabe konsistent verfügbar machen, Negativtests, Versionierung und Verhalten bei alten Dateien definieren. Keine umfangreiche Vorabimplementierung.
5. Lücke aus BAS schließen (Baseline §1, §8): Passagiere (u.passengers von Hubschraubern und Schützenpanzern, alive = false, nicht in
   game.units) in stateValue aufnehmen, z. B. je Träger die Liste [id, type, hp, …] der Passagiere. Negativtest: Passagier-hp ändern →
   andere stateSum. Golden-Prüfsummen begründet neu setzen (Prüfschemaänderung), REPLAY_FORMAT nach dem eigenen Vertrag behandeln.
Abnahme: Tabelle Kriterium → Nachweis und Vertrag im Fortschrittsprotokoll oder verlinkter Spezifikation. Ohne Lücken als FERTIG („bereits vorhanden“) abschließen.
```

### TRUST – Kontowirtschaft und Vertrauensgrenze (Sonnet, Opus liest gegen)
```
[Kopf mit TRUST]
Ausgangslage: api/match.php (signierter Match-Start, Tokens, Kasse), docs/prd/konto.md mit den Abschnitten „Ehrlichkeit“ und
„Grenzen des Schutzes“. Es gibt keine Rangliste.
Ziel: Prüfen und Lücken schließen, keine neue Serverlogik.
1. Bedrohungsmodell als kurzer Abschnitt in docs/prd/konto.md, falls nicht schon vollständig: was der Server verhindert (Melden ohne
   Start, Doppeln, unmögliche Sprünge, fremde Tokens), was nicht (veränderter Browser).
2. Tests der Token-Grenzen prüfen (test/match, test/kasse): abgelaufen, verbraucht, fremdes Konto, geänderte Kasse. Fehlende ergänzen.
3. Prüfen, dass UI und Statistik Ergebnisse nirgends als „geprüft“ darstellen.
4. Regel festhalten: Rangliste oder kompetitive Wertung erst mit serverseitiger Prüfung (eigenes Paket, Daniels Freigabe).
Abnahme: Doku und Tests; keine PHP-Logikänderung ohne Daniel.
```

### GRADE – Grafik integrieren und abstimmen (Sonnet)
```
[Kopf mit GRADE]
Voraussetzung: GEO, BLD, MAT, FX fertig. Dateien: js/render3d/post3d.js, lights3d.js (sun3d.js, fog3dpost.js, bloom3d.js nach Bedarf).
1. Referenzszene in allen Stimmungen (Tag, Dämmerung, Nacht, Regen, Schnee, Winter) und Detailstufen fotografieren.
2. Feinabstimmung gegen die ART-Datei: Tonkurve, Farbbalance, Licht, Nebel, Bloom; nur kleine Schritte, keine neue Licht-Basis.
3. Lesbarkeit: Einheiten und Teammarker in jeder Stimmung erkennbar, auch auf „Niedrig“.
4. bench3d und Fotos vorher/nachher; Daniel prüft auf seinen Geräten (Checkliste aus BAS).
Abnahme: Daniels Freigabe der Fotos, Budget eingehalten, Golden unverändert.
```

### GLB – Bewertung des GLB-Piloten (Sonnet)
```
[Kopf mit GLB]
Ausgangslage: Modelle aus Dateien gibt es als Pilot: ?modelle=glb, Kampfpanzer aus .glb, js/render/units/meshunit.js,
tools/glb2mesh.mjs, test/meshunit.
1. Vorhandenen Piloten messen: Dateigröße, Dreiecke (bench3d), Ladezeit, Aussehen neben den prozeduralen Modellen (Fotos), Lizenz
   der Quelle (im Repo dokumentiert?), LOD weit herausgezoomt.
2. Entscheidungsvorlage an Daniel: (a) als Standard übernehmen, (b) für ein weiteres schwaches Modell nutzen (welches, nach ART),
   (c) Pilot entfernen.
3. Nur bei (a) oder (b) umsetzen. Neue Modelle nur mit klarer Lizenz (z. B. CC0) und nur aus einer Quelle, die Daniel liefert oder
   freigibt; Dateien ins Repo und in sw.js, offline prüfen.
Abnahme: Entscheidung dokumentiert; ein No-Go ist ein gültiger Abschluss.
```

### AUTO – Optionale Routineautomatisierung (Sonnet, Entwurf mit Opus)
```
[Kopf mit AUTO]
Voraussetzung: GRP fertig; UI-Vertrag aus UX. Zuerst vorhandene Automatiken erfassen (Soldaten-Nachschub, Alarmrotte
game/scramble.js, Werkstatt game/workshop.js, LKW-Ladungsarten, Ausbildungswarteschlange, Forschung) und Lücken benennen.
Entwurfsfrage (mit Opus, dann Daniel): Automatik läuft in der Simulation (js/game, Schalter als Befehle über game.issue, damit
Spielstand und Replay stimmen). Nicht im UI, sonst weicht das Replay ab.
Ziel, je Verband bzw. global ein- und ausschaltbar, Standard aus:
1. Sollstärke auffüllen (Ausbildung aus der Verbandssollstärke).
2. Reparatur: Fahrzeuge unter einer Schwelle zur Werkstatt bzw. zum Bergepanzer.
3. Nachschub: LKW zum Verband, wenn Vorräte niedrig.
4. Stadtprioritäten, Luftbereitschaft (an scramble anknüpfen), Forschungswarteschlange.
Jeder manuelle Befehl übersteuert die Automatik für die betroffene Einheit. Schwellen in js/data.
Tests je Automatik, Replay-Test mit Automatik an. Golden unverändert (KI-Spiele nutzen sie nicht), sonst begründen.
```

### ZOOM – Strategische Zoomstufen (Sonnet)
```
[Kopf mit ZOOM]
Voraussetzung: GRP und UX fertig. Vorhanden: Zoom 0,35–3, Detailstufen beim Herauszoomen, Minimap, Fernformen in 3D.
Ziel nach UX-Vertrag:
1. Drei Stufen nach docs/superpowers/specs/frontline6-ux.md §7: nah und taktisch in 3D (Grenzen in js/data, Verbandsabzeichen bei weitem Zoom),
   strategisch = Lagekarte der ganzen Karte (M, Knopf an der Minimap, weiter herauszoomen), kein tieferer 3D-Zoom.
2. Lagekarte: Einheiten eines Verbands als ein Symbol mit Stärke und Status; Einheiten ohne Verband nach Lage gebündelt.
   Rahmen- und Tippauswahl auf Symbolen wählt den Verband.
3. Versorgungsnetz einblendbar: Straßen, Lager, LKW-Ströme (Daten aus game/transport.js, game/logistics.js, nur lesen).
4. Minimap passt dazu; Touch (Zwei-Finger-Zoom) und Maus.
5. bench3d bei Zoom 0,35 vorher/nachher und mit offener Lagekarte; strategische Ansicht muss billiger sein als heute.
Renderer liest nur. Tests für Bündelung und Auswahl in Node, Fotos aller drei Stufen.
```

### STYLE – KI-Persönlichkeiten (Sonnet)
```
[Kopf mit STYLE]
Voraussetzung: AISTR fertig (Strategieebene mit Gewichten).
1. Sechs Profile als Gewichtssätze in js/data/ai.js: Aggressor, Verteidiger, Ökonom, Technologe, Luftwaffe, Opportunist; getrennt
   von der Schwierigkeit (BALANCE.difficulty bleibt für Denktakt, Schwellen).
2. Auswahl: je KI zufällig aus dem Seed oder fest im Startmenü (docs/rezepte/neue-startoption.md; Regel 9: im Menü an, in new Game()
   ohne Angabe aus = bisheriges Verhalten). Profil in Spielstand, Replay-Startoptionen und AI-snapshot.
3. Messen: KI gegen KI, je Profil mindestens 10 Seeds; Kennzahlen (Zeit bis zum ersten Angriff, Anteil Wirtschaft/Forschung/Luft,
   Zahl der Expansionen) müssen sich je Profil klar unterscheiden und je Seed gleich bleiben.
4. Eroberung mit drei KIs: unterschiedliche Profile sichtbar machen (Name im HUD oder Endstatistik).
Abnahme: Kennzahltabelle je Profil im Nachweis, Golden unverändert (ohne Angabe kein Profil), PRD ki, Hilfe.
```

### FRONT – Dynamische Frontlinie (entfällt)
Am 2026-12-13 von Daniel gestrichen („passt nicht zum Spiel“, docs/superpowers/specs/frontline6-front.md). Der Prompt bleibt nur als Verlauf stehen; nicht starten.
```
[Kopf mit FRONT]
Voraussetzung: AISTR und ZOOM fertig (AUTO und STYLE sind keine fachliche Voraussetzung, siehe Review).
Freigegebenen fachlichen Entwurf aus UX (docs/superpowers/specs/frontline6-front.md) prüfen. Bei Abweichungen Daniel erneut fragen; keinen neuen Entwurf ohne Abstimmung. Umsetzung: Berechnung in js/game (neues Modul nach docs/rezepte/neues-spielsystem.md), Werte in
js/data, Spielstand-Migration, Prüfsumme in stateSum aufnehmen, Messung der Rechenzeit gegen das Simulationsbudget aus BAS.
Abnahme: Tests (Stabilität, Wirkung, Speichern/Laden, Replay), metrics/Golden begründet neu, PRD eroberung oder eigene Datei.
```

### WORK – Web-Worker-Pilot (Opus, Messung Haiku)
```
[Kopf mit WORK]
Zuerst das Worker-Gate aus der Baseline lesen.
- Ist es No-Go: Begründung mit Messwerten (ms je Schritt bei vollem Limit gegen Bildbudget, auch Daniels Gerätewerte) ins
  Fortschrittsprotokoll, Status FERTIG (No-Go). Kein Code.
- Ist es Go: Prototyp auf eigenem Branch. Game läuft im Worker, Hauptthread bekommt Zustand als Schnappschuss plus Änderungen;
  Befehle gehen per Nachricht hin. Prüfen: gleiche Prüfsummen (stateSum) wie im Hauptthread über mehrere Seeds, Latenz eines Befehls,
  Übertragungskosten je Bild, Speicher. SharedArrayBuffer nur, wenn der Webspace COOP/COEP-Header setzen kann (docs/betrieb.md prüfen).
  Ergebnis als Go/No-Go-Vorlage an Daniel. Verbindlichen Architekturvertrag (Befehle, Zustandsbesitz, Snapshot/Deltas, Save/Replay, Fehlerbehandlung) dokumentieren, bevor GRP/AISTR starten. Produktive Übernahme nur nach ausdrücklicher Freigabe und separatem Paket samt aktualisierten Abhängigkeiten; Prototyp nicht auf main übernehmen. WORK erst mit dokumentierter Architekturentscheidung FERTIG.
```

### LLM – zurückgestellt
Der LLM-General-Pilot ist am 2026-12-12 auf Daniels Wunsch aus dem Plan genommen (siehe Plan, Abschnitt „Zurückgestellt“). Bei Wiederaufnahme zuerst eine Entscheidungsvorlage: Laufort des Modells, Offline-Regel, nur validierte Strategieratschläge, tickgenaue Aufzeichnung im Replay.

### QA – Integration und Abnahme (Opus, Testläufe Haiku)
```
[Kopf mit QA]
Voraussetzung: alle anderen Pakete FERTIG oder als No-Go abgeschlossen.
1. npm test, npm run metrics, npm run econ, npm run bench3d -- --json gegen die Toleranzen und Budgets der Baseline; Tabelle
   vorher (BAS) / nachher.
2. npm run smoke -- --device all und --long 20 je Gerät; Konsole ohne Fehler.
3. Spielstände aus v5.x laden (Migrationen von GRP, AUTO, STYLE), Replay einer neuen Partie mit Verbänden, Automatik, KI-Profilen abspielen, Prüfsummen gleich; Negativtests müssen gezielte Änderungen dieser Zustände erkennen.
4. PWA: offline starten, test/assets grün, alle neuen Dateien in sw.js.
5. Hilfe, Startmenü-Texte, PRD und Feature-Landkarte gegen die gebauten Funktionen lesen.
6. Checkliste für Daniel: echte Geräte, Optik je Stimmung, Bedienbarkeit Touch, Balance mit den KI-Profilen.
Blocker in kleinen Fix-Paketen beheben oder als Liste an Daniel. Abnahme: alles grün, Liste der Restpunkte leer oder von Daniel akzeptiert.
```

### REL – Frontline 6.0 Release (Opus)
```
[Kopf mit REL]
Voraussetzung: QA fertig und Daniels ausdrückliche Abnahme von Grafik und Spiel.
1. tools/release.mjs erhöht heute nur die Nebenversion. Option --major ergänzen (v5.x → v6.0), Test in test/release.test.js,
   Doku in docs/betrieb.md bzw. CLAUDE.md-Befehle. Kein Handeintrag in js/version.js oder CACHE_VERSION.
2. Release-Eintrag in docs/changes/ (ohne Versionsnummer), git pull origin main, npm run release -- --major, npm test, Push nach main.
3. Workflow „Test“ und Deploy auf main prüfen (docs/betrieb.md); Spiel auf dem Webspace öffnen und Version prüfen.
4. Plan auf FERTIG setzen und nach docs/archiv/ verschieben (mit Verweis in docs/archiv/README.md).
```
