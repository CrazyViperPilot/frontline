# frontline6immersion – Frontline 6.0 / Immersive Warfare

Stand: 2026-12-12 · Ausgangspunkt: Review v5.427 · Planstatus: **OFFEN** (0/23 fertig).
Dieser Plan ist keine Implementierungsfreigabe für einzelne Features. Daniel startet die Pakete ausdrücklich. Bestehende geparkte Ideen bleiben bis dahin geparkt.

## Ziel und Grenzen
Realistischere Grafik und Atmosphäre, größere Armeen ohne unnötiges Mikromanagement, strategisch unterscheidbare KI, zuverlässige und wartbare Simulation. Die zivile Wirtschaft bleibt das Rückgrat der Armee. Browser/PWA, three.js, Singleplayer, Touch und Maus bleiben erhalten; kein Engine-Wechsel, keine neuen Einheitentypen oder Rohstoffe als Selbstzweck. Bestehende Funktionen zuerst prüfen und verbessern statt duplizieren.

## Status und Agenten
Die Tabelle „Arbeitspakete“ ist die **einzige** Statusquelle. Das Diagramm zeigt nur Abhängigkeiten und ändert sich beim Statuswechsel nicht.
- OFFEN: nicht begonnen (auch wenn durch Abhängigkeiten blockiert).
- GESTARTET: Modellrolle laut CLAUDE.md-Tabelle (Opus/Sonnet/Haiku bzw. Anbieter und Rolle, keine genaue Modell-ID), Sitzung, Branch, Startdatum, aktueller Fortschritt. Kein behaupteter Start nur durch Planung.
- FERTIG: Abnahmebedingungen erfüllt, Tests bestanden, auf main integriert; Commit und Testnachweis eintragen. Bei Prüf-, Gate- und Pilotpaketen ist eine dokumentierte No-Go-Entscheidung bzw. „bereits vorhanden“ mit Nachweis ebenfalls ein Abschluss.
- Claim vor der Implementierung: main aktualisieren, Status prüfen, Paket und exklusive Schreibdateien im Fortschrittsprotokoll reservieren, Status-Commit auf main. Ein Paket pro Sitzung, eigene Branches. Statusänderungen und Integration seriell; keine parallelen Änderungen derselben Dateien.
- Abhängigkeit bedeutet FERTIG, nicht nur GESTARTET. Wellen sind frühestmögliche Startgruppen, keine Kalendertermine.
- Prompts je Paket und Regeln für jede Sitzung: [frontline6immersion-prompts.md](frontline6immersion-prompts.md).

## Arbeitspakete
S/M/L = relativ geschätzter Umfang, keine Zeitgarantie. Korrigiert nach Review vom 2026-12-12 (Bestand geprüft, Abhängigkeiten bereinigt).

| ID | Welle | Paket | Abhängig von | Modell-Empfehlung | Umfang | Status | Modellrolle / Sitzung / Branch / Datum | Nachweis |
|---|---:|---|---|---|---|---|---|---|
| BAS | 0 | Baseline, Bestandsaufnahme, Abnahmeziele | — | Opus + Haiku | S | OFFEN | — | — |
| ERR | 1 | Simulationsfehler sicher behandeln | BAS | Sonnet | S | OFFEN | — | — |
| ART | 1 | Art Direction, Referenzszene, Licht-Basis | BAS | Opus + Sonnet | S | OFFEN | — | — |
| AIREF | 1 | Kampf-KI modularisieren | BAS | Sonnet | M | OFFEN | — | — |
| UX | 1 | Bedienkonzept und Informationshierarchie | BAS | Opus | S | OFFEN | — | — |
| SND | 1 | Sound und Atmosphäre | BAS | Sonnet | M | OFFEN | — | — |
| REPLAY | 1 | Replay-Lückenprüfung | BAS | Sonnet/Haiku | S | OFFEN | — | — |
| TRUST | 1 | Vertrauensgrenze der Kontowirtschaft prüfen | BAS | Sonnet + Opus | S | OFFEN | — | — |
| WORK | 1 | Web-Worker-Gate (Prototyp nur bei Go) | BAS | Opus + Haiku | S (Go: L) | OFFEN | — | — |
| GEO | 2 | Terrain und Landschaft | ART | Sonnet | M | OFFEN | — | — |
| BLD | 2 | Gebäude und Stadt | ART | Sonnet | M | OFFEN | — | — |
| MAT | 2 | Einheiten und Materialien | ART | Sonnet | M | OFFEN | — | — |
| FX | 2 | Gefechtsatmosphäre | ART | Sonnet | M | OFFEN | — | — |
| GLB | 2 | Vorhandenen GLB-Piloten bewerten | ART | Sonnet | S | OFFEN | — | — |
| GRP | 2 | Persistente Verbände | UX | Sonnet | L | OFFEN | — | — |
| AISTR | 2 | Strategische KI-Ebene | AIREF | Opus + Sonnet | L | OFFEN | — | — |
| GRADE | 3 | Grafik-Feinabstimmung | GEO, BLD, MAT, FX | Sonnet | M | OFFEN | — | — |
| AUTO | 3 | Optionale Routineautomatisierung | GRP | Sonnet | L | OFFEN | — | — |
| ZOOM | 3 | Strategische Zoomstufen | GRP, UX | Sonnet | M | OFFEN | — | — |
| STYLE | 3 | KI-Persönlichkeiten | AISTR | Sonnet | M | OFFEN | — | — |
| FRONT | 4 | Dynamische Frontlinie (Entwurf mit Daniel zuerst) | AISTR, ZOOM | Opus + Sonnet | L | OFFEN | — | — |
| QA | 5 | Integration und Abnahme | ERR, SND, REPLAY, TRUST, WORK, GLB, GRADE, AUTO, STYLE, FRONT | Opus + Haiku | L | OFFEN | — | — |
| REL | 6 | Frontline 6.0 Release | QA | Opus | S | OFFEN | — | — |

## Umfang und Abnahmekriterien je Paket
### BAS – Baseline, Bestandsaufnahme, Abnahmeziele
Bestandsaufnahme je Paket (was existiert schon, echte Lücke). Feste Seeds, Referenzbilder bei Tag/Nacht/Wetter, Desktop/iPad/Android, KI- und Wirtschaftsmetriken, bench3d, Simulationszeit je Schritt bis zum Einheitenlimit (Worker-Gate). Messwerte und verbindliche Zielbudgets in `frontline6immersion-baseline.md`. Frage an Daniel: Heißt „größere Armeen“ Einheitenlimit erhöhen (eigenes Paket) oder nur weniger Mikromanagement?

### ERR – Simulationsfehler sicher behandeln
`core/loop.js` fängt Fehler heute ab und lässt das Spiel bewusst weiterlaufen. Neu: Simulationsfehler pausieren, Diagnose mit Version/Seed/Schritt/Zustand und Replay-Export; Renderfehler weiter wie bisher (einmal melden), mit Zähler; Regressionstests.

### ART – Art Direction, Referenzszene, Licht-Basis
Palette, Teammarkierungen (vier Teams, weit herausgezoomt, Rot-Grün-Schwäche), Material- und Lichtreferenz; Panzer/F-16 als erhaltenswerte Referenz. Legt die Licht- und Tonkurven-Basis fest, damit GEO/BLD/MAT/FX unter dem endgültigen Licht abgestimmt werden. Je Grafikpaket prüfbare Ziele. Daniel nimmt Vergleichsbilder ab.

### AIREF – Kampf-KI modularisieren
`ai/army/combat.js` nach Verantwortlichkeiten aufteilen; Verhalten, Golden-Prüfsummen, `npm run metrics` und öffentliche Schnittstellen exakt unverändert.

### UX – Bedienkonzept und Informationshierarchie
UI-Vertrag für Verbandskarte, Automatik-Schalter, Zoomstufen und Frontlinie; Maus/Touch, progressive Offenlegung; baut auf Kontrollgruppen, Formationen, Befehlskarte und Detailstufen auf.

### SND – Sound und Atmosphäre
`audio/`: Distanzfilter, Umgebungs- und Motorgeräusche, Übergänge der dynamischen Musik. Ton bleibt mit WebAudio erzeugt (keine Audiodateien, PRD §14); Funkmeldungen mit Stimme nur nach Daniels Entscheidung.

### REPLAY – Replay-Lückenprüfung
Replays gibt es (PRD §16a, `game/replay.js`). Je Kriterium (Seed, Version, Start, tickgenaue Befehle, Prüfsummen, KI rechnet neu, offline) Nachweis oder Lücke; nur kleine Lücken schließen. Ohne Lücken: FERTIG „bereits vorhanden“.

### TRUST – Vertrauensgrenze prüfen
`api/match.php`, `docs/prd/konto.md` („Ehrlichkeit“, „Grenzen des Schutzes“): Bedrohungsmodell vervollständigen, Token-Grenzen testen, nirgends „geprüft“ anzeigen. Keine neue Serverlogik; Rangliste erst mit serverseitiger Prüfung als eigenes Paket.

### WORK – Web-Worker-Gate
Entscheidung mit den Messwerten aus BAS. No-Go: begründet abschließen. Go: Prototyp mit Snapshot/Deltas, gleiche Prüfsummen, Latenz/Transferkosten; Übernahme nur nach Daniels Freigabe.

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
Strategieziele und Ressourcenprioritäten über der bestehenden Fach-KI (`AI.think`); deterministisch, gleiche Regeln, Zustand im Spielstand; KI-vs-KI-Verhaltensmetriken. Golden/metrics begründet neu.

### GRADE – Grafik-Feinabstimmung
`post3d.js`/`lights3d.js`: Feinabstimmung auf der ART-Licht-Basis über alle Stimmungen und Detailstufen; Vorher/Nachher-Bilder, Lesbarkeit, Performance.

### AUTO – Optionale Routineautomatisierung
Sollstärke, Nachschub, Reparatur, Stadtprioritäten, Luftbereitschaft, Forschungswarteschlange; läuft in der Simulation, Schalter als Befehle (Save/Replay); vorhandene Automatiken ergänzen; Standard aus, manuell übersteuerbar.

### ZOOM – Strategische Zoomstufen
Nah, taktisch, strategisch auf den vorhandenen Detailstufen; Symbolaggregation je Verband, Versorgungsnetz, Minimap; Touch/Maus und Auswahl.

### STYLE – KI-Persönlichkeiten
Aggressor, Verteidiger, Ökonom, Technologe, Luftwaffe, Opportunist als Gewichtssätze der Strategieebene; getrennt von Schwierigkeit, je Seed reproduzierbar, messbar unterschiedlich.

### FRONT – Dynamische Frontlinie
Zuerst Entwurf mit Daniel: Abgrenzung zu Konfliktzone, Flaggen/Tickets, Stadtgebiet, Baugebieten, Viertel-Sperre. Dann Gebietskontrolle mit stabiler Berechnung, umkämpften Zonen, Versorgungswirkung ohne Doppelwertung, KI-Reaktion über AISTR, Anzeige über ZOOM; Save-Migration.

### QA – Integration und Abnahme
Gesamttests, KI-/Wirtschaftsmetriken und bench3d gegen BAS, Browser-Smoke und lange Läufe, Laden alter Spielstände, Replay, PWA, visuelle Abnahme, Balancing mit KI-Profilen; Daniel prüft reale Geräte; Blocker beheben.

### REL – Frontline 6.0 Release
Daniel nimmt ab. `tools/release.mjs` um `--major` ergänzen (mit Test), dann Release-Mechanik gemäß CLAUDE.md, vollständige Tests, main/Deploy prüfen; keine manuelle Versionsänderung.

## Zurückgestellt
- **LLM-General-Pilot** (vorher Paket LLM, Welle 4): am 2026-12-12 auf Daniels Wunsch aus dem Plan genommen. Bleibt Idee in `docs/prd/ideen.md` (2026-10-27). Offene Punkte bei Wiederaufnahme: Laufort (lokal oder API mit Spielerschlüssel) gegen Offline/keine CDNs, nur validierte Strategieratschläge statt Befehle, Ratschläge müssen tickgenau im Replay aufgezeichnet werden (Replays enthalten heute nur Spielerbefehle).

## Reihenfolge und Parallelität

| Welle | Parallel ausführbare Stränge (nach Freigabe und Dateireservierung) |
|---|---|
| 0 | BAS zuerst: Bestandsaufnahme, Messung, Zieldefinition, Worker-Gate. |
| 1 | ERR, ART, AIREF, UX, SND; kurze Prüfpakete REPLAY, TRUST, WORK-Gate. |
| 2 | GEO, BLD, MAT, FX, GLB (Grafik, getrennte Dateien); GRP; AISTR. |
| 3 | GRADE; AUTO, ZOOM, STYLE. |
| 4 | FRONT (nach Entwurf mit Daniel); WORK-Prototyp nur bei Go. |
| 5–6 | QA als Integrations-Gate, danach REL. |

Empfohlen: höchstens drei implementierende Agents gleichzeitig plus ein Mess-/Testagent. Grafik-Pakete bearbeiten getrennte Dateien, koordinieren aber gemeinsame Shader (`shade3d.js`, `post3d.js`), Renderer, BALANCE und sw.js über das Fortschrittsprotokoll. AUTO und ZOOM teilen Controller/HUD-Dateien: nur seriell schreiben. GRP und FRONT ändern beide den Spielstand: Migrationen seriell. Gemeinsame Integration (PRD, Hilfe, Feature-Landkarte, sw.js, Release) seriell. Keine Parallelität erzwingen, wenn die Schreibmengen kollidieren.

## Abhängigkeitsdiagramm
Eigenständige Quelle: [frontline6immersion.mmd](frontline6immersion.mmd). Nur Abhängigkeiten, kein Status; bei Planänderungen beide gleich halten.

```mermaid
flowchart TD
  BAS["BAS: Baseline und Abnahmeziele"]
  ERR["ERR: Simulationsfehler sicher behandeln"]
  ART["ART: Art Direction, Referenzszene, Licht-Basis"]
  AIREF["AIREF: Kampf-KI modularisieren"]
  UX["UX: Bedienkonzept und Informationshierarchie"]
  SND["SND: Sound und Atmosphäre"]
  REPLAY["REPLAY: Replay-Lückenprüfung"]
  TRUST["TRUST: Vertrauensgrenze prüfen"]
  WORK["WORK: Web-Worker-Gate und Pilot"]
  GEO["GEO: Terrain und Landschaft"]
  BLD["BLD: Gebäude und Stadt"]
  MAT["MAT: Einheiten und Materialien"]
  FX["FX: Gefechtsatmosphäre"]
  GLB["GLB: GLB-Pilot bewerten"]
  GRP["GRP: Persistente Verbände"]
  AISTR["AISTR: Strategische KI-Ebene"]
  GRADE["GRADE: Grafik-Feinabstimmung"]
  AUTO["AUTO: Optionale Routineautomatisierung"]
  ZOOM["ZOOM: Strategische Zoomstufen"]
  STYLE["STYLE: KI-Persönlichkeiten"]
  FRONT["FRONT: Dynamische Frontlinie"]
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
  AIREF --> AISTR
  GEO --> GRADE
  BLD --> GRADE
  MAT --> GRADE
  FX --> GRADE
  GRP --> AUTO
  GRP --> ZOOM
  UX --> ZOOM
  AISTR --> STYLE
  AISTR --> FRONT
  ZOOM --> FRONT
  ERR --> QA
  SND --> QA
  REPLAY --> QA
  TRUST --> QA
  WORK --> QA
  GLB --> QA
  GRADE --> QA
  AUTO --> QA
  STYLE --> QA
  FRONT --> QA
  QA --> REL
```

## Verbindliche Qualitätsregeln
- Vor jedem Paket CLAUDE.md lesen, aktuellen main und CI prüfen. Messungen vor Änderungen an realen Seeds. Nicht auf rotem main weiterbauen.
- Erst Bestand prüfen (Feature-Landkarte, Code), dann bauen: Vorhandenes erweitern statt duplizieren.
- Simulation DOM-frei und deterministisch, Spieler/KI nur über game.issue, Renderer liest nur; Konfigurationswerte in js/data. Keine CDNs; Browserdateien im Service Worker registrieren.
- Änderungen an PRD, Hilfe, Feature-Landkarte, Modulindex und docs/changes gemäß Repo-Regeln; npm run docs/index wo erforderlich. Versionsvergabe ausschließlich npm run release beim Zusammenführen.
- Pakettests, npm run test:quick, npm test vor Push; bei KI/Wirtschaft npm run metrics/econ, bei Grafik npm run bench3d und npm run smoke -- --device all. Reale Zielgeräte prüft Daniel (Checkliste aus BAS). Testergebnisse und Commit im Statusnachweis.
- Golden-Prüfsummen: AIREF und Grafikpakete ändern sie nicht; KI-Pakete (AISTR, STYLE, FRONT, AUTO) nur begründet mit npm run metrics -- --update.
- Baseline legt quantitative Framezeit-, Speicher-, KI- und Wirtschaftstoleranzen fest; keine erfundenen Messwerte. Kein Paket fertig bei ungeklärter Regression.
- Worker- und GLB-Pilot: Go/No-Go nach Messung; kein verpflichtender Umbau ohne Nutzen. Keine Rangliste oder kompetitive Kontowirtschaft ohne serverseitige Vertrauensprüfung.
- Release-Gate: alle Pakete fertig oder als begründete No-Go-Entscheidung abgeschlossen, keine offenen Release-Blocker, Daniel hat Grafik/Gameplay abgenommen.

## Fortschrittsprotokoll
| Datum | Paket | Änderung | Modell / Agent | Commit / Nachweis |
|---|---|---|---|---|
| 2026-12-12 | PLAN | Plan erstellt; keine Implementierung begonnen | GPT-6.2 (Planung) | — |
| 2026-12-12 | PLAN | Review übernommen: REPLAY, TRUST, GLB, WORK gekürzt; Abhängigkeiten GRP, FRONT, QA korrigiert; Licht-Basis zu ART; Status nur in der Tabelle; LLM zurückgestellt | Opus-Rolle (Review) | frontline6immersion-prompts.md |
