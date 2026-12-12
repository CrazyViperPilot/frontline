# frontline6immersion – Frontline 6.0 / Immersive Warfare

Stand: 2026-12-12 · Ausgangspunkt: Review v5.427 · Planstatus: **OFFEN** (0/24 fertig).
Dieser Plan ist keine Implementierungsfreigabe für einzelne Features. Daniel startet die Pakete ausdrücklich. Bestehende geparkte Ideen bleiben bis dahin geparkt.

## Ziel und Grenzen
Realistischere Grafik und Atmosphäre, größere Armeen ohne unnötiges Mikromanagement, strategisch unterscheidbare KI, zuverlässige und wartbare Simulation. Die zivile Wirtschaft bleibt das Rückgrat der Armee. Browser/PWA, three.js, Singleplayer, Touch und Maus bleiben erhalten; kein Engine-Wechsel, keine neuen Einheitentypen oder Rohstoffe als Selbstzweck. Bestehende Funktionen zuerst prüfen und verbessern statt duplizieren.

## Status und Agenten
Diese Tabelle ist die führende Statusquelle. Mermaid-Datei und eingebettetes Diagramm im selben Commit synchronisieren.
- OFFEN: nicht begonnen (auch wenn durch Abhängigkeiten blockiert).
- GESTARTET: tatsächliches Modell (genaue Modellbezeichnung), Agent/Sitzung, Branch, Startdatum und aktueller Fortschritt eintragen. Kein behaupteter Start nur durch Planung.
- FERTIG: Abnahmebedingungen erfüllt, Tests bestanden, auf main integriert; Commit und Testnachweis eintragen. Bei optionalen Piloten ist eine dokumentierte No-Go-Entscheidung ebenfalls ein Abschluss.
- Modelle in der Spalte Empfehlung sind Vorschläge gemäß CLAUDE.md; tatsächliches Modell erst beim Start eintragen. Opus = Entwurf/Abnahme, Sonnet high = Implementierung, Haiku high = Messung/Tests. Gleichwertige Modelle anderer Anbieter nach Bedarf.
- Claim vor der Implementierung: main aktualisieren, Status prüfen, Paket und exklusive Schreibdateien reservieren, Status-Commit auf main. Ein Paket pro Sitzung, eigene Branches/Worktrees. Statusänderungen und Integration seriell; keine parallelen Änderungen derselben Dateien.
- Abhängigkeit bedeutet FERTIG, nicht nur GESTARTET. Wellen sind frühestmögliche Startgruppen, keine Kalendertermine. Ein freies Paket darf starten, sobald alle Vorgänger fertig sind und keine Dateikonflikte bestehen.

## Arbeitspakete
S/M/L = relativ geschätzter Umfang, keine Zeitgarantie. Alle Pakete sind initial offen.

| ID | Welle | Paket | Abhängig von | Modell-Empfehlung | Umfang | Status | Tatsächliches Modell / Agent / Branch / Datum | Nachweis |
|---|---:|---|---|---|---|---|---|---|
| BAS | 0 | Baseline und Abnahmeziele | — | Opus + Haiku | S | OFFEN | — | — |
| ERR | 1 | Simulationsfehler sicher behandeln | BAS | Sonnet | S | OFFEN | — | — |
| ART | 1 | Art Direction und Referenzszene | BAS | Opus + Sonnet | S | OFFEN | — | — |
| AIREF | 1 | Kampf-KI modularisieren | BAS | Sonnet | M | OFFEN | — | — |
| UX | 1 | Bedienkonzept und Informationshierarchie | BAS | Opus | S | OFFEN | — | — |
| SND | 1 | Sound und Atmosphäre | BAS | Sonnet | M | OFFEN | — | — |
| GEO | 2 | Terrain und Landschaft | ART | Sonnet | M | OFFEN | — | — |
| BLD | 2 | Gebäude und Stadt | ART | Sonnet | M | OFFEN | — | — |
| MAT | 2 | Einheiten und Materialien | ART | Sonnet | M | OFFEN | — | — |
| FX | 2 | Gefechtsatmosphäre | ART | Sonnet | M | OFFEN | — | — |
| GRP | 2 | Persistente Verbände | UX, ERR | Sonnet | L | OFFEN | — | — |
| AISTR | 2 | Strategische KI-Ebene | AIREF | Opus + Sonnet | L | OFFEN | — | — |
| REPLAY | 2 | Replay und Diagnose | ERR | Sonnet | M | OFFEN | — | — |
| TRUST | 2 | Kontowirtschaft und Vertrauensgrenze | BAS | Opus + Sonnet | S | OFFEN | — | — |
| GRADE | 3 | Grafik integrieren und abstimmen | GEO, BLD, MAT, FX | Sonnet | M | OFFEN | — | — |
| GLB | 3 | GLB-Modell-Pilot | MAT | Sonnet | M | OFFEN | — | — |
| AUTO | 3 | Optionale Routineautomatisierung | GRP | Sonnet | L | OFFEN | — | — |
| ZOOM | 3 | Strategische Zoomstufen | GRP, UX | Sonnet | M | OFFEN | — | — |
| STYLE | 3 | KI-Persönlichkeiten | AISTR | Sonnet | M | OFFEN | — | — |
| FRONT | 4 | Dynamische Frontlinie | AUTO, ZOOM, STYLE | Opus + Sonnet | L | OFFEN | — | — |
| WORK | 4 | Web-Worker-Pilot | REPLAY, GRP, AISTR | Opus + Sonnet | L | OFFEN | — | — |
| LLM | 4 | LLM-General-Pilot | STYLE, REPLAY | Opus + Sonnet | M | OFFEN | — | — |
| QA | 5 | Integration und Abnahme | GRADE, GLB, SND, FRONT, WORK, LLM, TRUST | Opus + Haiku | L | OFFEN | — | — |
| REL | 6 | Frontline 6.0 Release | QA | Opus | S | OFFEN | — | — |

## Umfang und Abnahmekriterien je Paket
### BAS – Baseline und Abnahmeziele
Feste Seeds, Referenzbilder bei Tag/Nacht/Wetter, Desktop/iPad/Android, KI- und Wirtschaftsmetriken, Framezeiten; bestehende Features gegen Review abgleichen. Messwerte und verbindliche Zielbudgets dokumentieren.

### ERR – Simulationsfehler sicher behandeln
core/loop.js: Simulationsfehler pausieren, Diagnose mit Version/Seed/Tick/Zustand; Renderfehler getrennt behandeln; Regressionstests.

### ART – Art Direction und Referenzszene
Palette, Teammarkierungen, Material- und Lichtreferenz; Panzer/F-16 als erhaltenswerte Referenz; Vergleichsbilder abnehmen.

### AIREF – Kampf-KI modularisieren
ai/army/combat.js nach Verantwortlichkeiten aufteilen; Verhalten, Seed-Ergebnisse und öffentliche Schnittstellen unverändert halten.

### UX – Bedienkonzept und Informationshierarchie
Maus/Touch, progressive Offenlegung, Verbandskarte, Automatik-Schalter und Zoomstufen als UI-Vertrag; vorhandene Funktionen wiederverwenden.

### SND – Sound und Atmosphäre
audio/: Distanzfilter, Funkmeldungen, Motor-/Umgebungsgeräusche, bestehende dynamische Musik verbessern; Lautstärke und Offline-Fähigkeit prüfen.

### GEO – Terrain und Landschaft
ground3d.js, grass3d.js, nature3d.js: natürliche Farbvariation, Übergänge, Bodendetails; Draw-Call-Budget einhalten.

### BLD – Gebäude und Stadt
townstyles3d.js, town3d.js: Proportionen, Fassadenalterung, Dachvariation; Lesbarkeit der Gebäudetypen erhalten.

### MAT – Einheiten und Materialien
units3d.js, shade3d.js, solids3d.js: natürliche Tarnung, dezente Teammarker, Oberflächen; gute Panzer/F-16 nicht unnötig ersetzen.

### FX – Gefechtsatmosphäre
fx3d.js: Rauch, Staub, Erde, Kampfspuren; Lebensdauer und Partikelbudget messen.

### GRP – Persistente Verbände
Formationen zu persistenten Verbänden mit Namen, Sollstärke, Status und Gruppenbefehlen ausbauen; Command-API, Save-Migration, Tests für Verlust/Auflösung.

### AISTR – Strategische KI-Ebene
Strategieziele und Ressourcenprioritäten über bestehender Fach-KI; deterministisch, gleiche Regeln; KI-vs-KI-Verhaltensmetriken.

### REPLAY – Replay und Diagnose
Seed, Version, Startsnapshot, tickgenaue externe Befehle und Checksummen; KI deterministisch erneut laufen lassen, keine doppelten Befehle; Versionskompatibilität und Offline-Wiedergabe.

### TRUST – Kontowirtschaft und Vertrauensgrenze
api/match.php: Bedrohungsmodell, clientseitige Ergebnisse als unverifiziert kennzeichnen, Token-Grenzen testen; Server-Replay nur bei Wettbewerbsbedarf separat freigeben.

### GRADE – Grafik integrieren und abstimmen
post3d.js/lights3d.js: Farbabstimmung, Licht und Materialwirkung zusammenführen; Vorher/Nachher-Bilder, Lesbarkeit und Performance auf Zielgeräten.

### GLB – GLB-Modell-Pilot
Ein ausgewähltes schwaches Modell über vorhandenes glb2mesh-Werkzeug ersetzen, Lizenz/Größe/LOD prüfen; nur bei nachweisbarem Gewinn übernehmen.

### AUTO – Optionale Routineautomatisierung
Sollstärke, Nachschub, Reparatur, Stadtprioritäten, Luftbereitschaft und Forschungswarteschlange; vorhandene Automatiken ergänzen; jederzeit manuell übersteuerbar.

### ZOOM – Strategische Zoomstufen
Nah-, taktische und strategische Ansicht; Symbolaggregation, Minimap, Versorgungsnetz; Touch/Maus und Auswahl prüfen.

### STYLE – KI-Persönlichkeiten
Aggressor, Verteidiger, Ökonom, Technologe, Luftwaffe, Opportunist; getrennt von Schwierigkeit, reproduzierbare unterschiedliche Spielstile.

### FRONT – Dynamische Frontlinie
Gebietskontrolle ergänzend zu Flaggen/Tickets, stabile Grenzberechnung, umkämpfte Zonen, Versorgungsauswirkung und KI-Reaktion; keine Doppelwertung, Save-Migration.

### WORK – Web-Worker-Pilot
Nur bei gemessenem Simulationsengpass: Worker-Prototyp mit Snapshot/Deltas, deterministische Gleichheit, Latenz/Transferkosten; sonst begründet ohne Umbau abschließen.

### LLM – LLM-General-Pilot
Opt-in lokale/optionale Strategieberatung mit validiertem JSON, Zeitlimit und regelbasierter Rückfall-KI; keine direkten Spielbefehle; Offline-Standard bleibt erhalten, Replay protokolliert externe Entscheidungen.

### QA – Integration und Abnahme
Gesamttests, KI-/Wirtschaftsmetriken, Browser-Smoke und reale Geräte, Save/Replay, PWA, visuelle Abnahme, Balancing, Bedienbarkeit; Blocker beheben.

### REL – Frontline 6.0 Release
Daniel nimmt ab; Release-Mechanik gemäß CLAUDE.md, vollständige Tests, main/Deploy prüfen; keine manuelle Versionsänderung.


## Reihenfolge und Parallelität

| Welle | Parallel ausführbare Stränge (nach Freigabe und Dateireservierung) |
|---|---|
| 0 | BAS zuerst: Messung und Zieldefinition. |
| 1 | ERR (Core), ART (Grafik-Konzept), AIREF (KI), UX (UI-Konzept), SND (Audio). |
| 2 | GEO, BLD, MAT, FX (Grafik-Unterbereiche); GRP (Spiel/UI); AISTR (KI); REPLAY (Core); TRUST (Backend). |
| 3 | GRADE und GLB nur mit getrennten Dateien; AUTO, ZOOM und STYLE nach Vorgängern. |
| 4 | FRONT, WORK, LLM: Konzepte und Messungen parallel, Implementierung gemeinsamer Simulation/KI-Dateien seriell. |
| 5–6 | QA als Integrations-Gate, danach REL. |

Empfohlen: höchstens drei implementierende Agents gleichzeitig plus ein Mess-/Testagent. Grafik-Pakete können getrennte Dateien bearbeiten, müssen aber gemeinsame Shader, Renderer, BALANCE und sw.js koordinieren. AUTO und ZOOM können parallel entworfen werden; gemeinsame Controller/HUD-Dateien nur seriell. FRONT, WORK und LLM können dieselben KI-/Simulationsverträge betreffen: FRONT zuerst integrieren, Worker danach (falls sinnvoll), LLM danach bei Überschneidung. REPLAY und GRP stimmen Snapshot/Save-Verträge ab und schreiben gemeinsame Dateien seriell. Die gemeinsame Integration (PRD, Hilfe, Feature-Landkarte, sw.js, Konfiguration, Release) übernimmt jeweils ein Integrationsagent. Keine Parallelität erzwingen, wenn die tatsächlichen Schreibmengen kollidieren.

## Abhängigkeitsdiagramm
Eigenständige Mermaid-Quelle: [frontline6immersion.mmd](frontline6immersion.mmd).
Beim Statuswechsel Knotenlabel auf GESTARTET: Modell bzw. FERTIG ändern und die class-Zuordnung entsprechend aktualisieren.

```mermaid
flowchart TD
  BAS["BAS: Baseline und Abnahmeziele<br/>OFFEN"]
  ERR["ERR: Simulationsfehler sicher behandeln<br/>OFFEN"]
  ART["ART: Art Direction und Referenzszene<br/>OFFEN"]
  AIREF["AIREF: Kampf-KI modularisieren<br/>OFFEN"]
  UX["UX: Bedienkonzept und Informationshierarchie<br/>OFFEN"]
  SND["SND: Sound und Atmosphäre<br/>OFFEN"]
  GEO["GEO: Terrain und Landschaft<br/>OFFEN"]
  BLD["BLD: Gebäude und Stadt<br/>OFFEN"]
  MAT["MAT: Einheiten und Materialien<br/>OFFEN"]
  FX["FX: Gefechtsatmosphäre<br/>OFFEN"]
  GRP["GRP: Persistente Verbände<br/>OFFEN"]
  AISTR["AISTR: Strategische KI-Ebene<br/>OFFEN"]
  REPLAY["REPLAY: Replay und Diagnose<br/>OFFEN"]
  TRUST["TRUST: Kontowirtschaft und Vertrauensgrenze<br/>OFFEN"]
  GRADE["GRADE: Grafik integrieren und abstimmen<br/>OFFEN"]
  GLB["GLB: GLB-Modell-Pilot<br/>OFFEN"]
  AUTO["AUTO: Optionale Routineautomatisierung<br/>OFFEN"]
  ZOOM["ZOOM: Strategische Zoomstufen<br/>OFFEN"]
  STYLE["STYLE: KI-Persönlichkeiten<br/>OFFEN"]
  FRONT["FRONT: Dynamische Frontlinie<br/>OFFEN"]
  WORK["WORK: Web-Worker-Pilot<br/>OFFEN"]
  LLM["LLM: LLM-General-Pilot<br/>OFFEN"]
  QA["QA: Integration und Abnahme<br/>OFFEN"]
  REL["REL: Frontline 6.0 Release<br/>OFFEN"]
  BAS --> ERR
  BAS --> ART
  BAS --> AIREF
  BAS --> UX
  BAS --> SND
  ART --> GEO
  ART --> BLD
  ART --> MAT
  ART --> FX
  UX --> GRP
  ERR --> GRP
  AIREF --> AISTR
  ERR --> REPLAY
  BAS --> TRUST
  GEO --> GRADE
  BLD --> GRADE
  MAT --> GRADE
  FX --> GRADE
  MAT --> GLB
  GRP --> AUTO
  GRP --> ZOOM
  UX --> ZOOM
  AISTR --> STYLE
  AUTO --> FRONT
  ZOOM --> FRONT
  STYLE --> FRONT
  REPLAY --> WORK
  GRP --> WORK
  AISTR --> WORK
  STYLE --> LLM
  REPLAY --> LLM
  GRADE --> QA
  GLB --> QA
  SND --> QA
  FRONT --> QA
  WORK --> QA
  LLM --> QA
  TRUST --> QA
  QA --> REL
  classDef offen fill:#e5e7eb,stroke:#64748b,color:#111827
  classDef gestartet fill:#fef3c7,stroke:#b45309,color:#111827
  classDef fertig fill:#dcfce7,stroke:#15803d,color:#111827
  class BAS,ERR,ART,AIREF,UX,SND,GEO,BLD,MAT,FX,GRP,AISTR,REPLAY,TRUST,GRADE,GLB,AUTO,ZOOM,STYLE,FRONT,WORK,LLM,QA,REL offen
```

## Verbindliche Qualitätsregeln
- Vor jedem Paket CLAUDE.md lesen, aktuellen main und CI prüfen. Messungen vor Änderungen an realen Seeds. Nicht auf rotem main weiterbauen.
- Simulation DOM-frei und deterministisch, Spieler/KI nur über game.issue, Renderer liest nur; Konfigurationswerte in js/data. Keine CDNs; Browserdateien im Service Worker registrieren.
- Änderungen an PRD, Hilfe, Feature-Landkarte, Modulindex und docs/changes gemäß Repo-Regeln; npm run docs/index wo erforderlich. Versionsvergabe ausschließlich npm run release beim Zusammenführen.
- Pakettests, npm run test:quick, npm test vor Push; bei KI/Wirtschaft npm run metrics/econ, bei Grafik npm run bench3d und npm run smoke -- --device all. Zielgeräte zusätzlich real prüfen. Testergebnisse und Commit im Statusnachweis hinterlegen.
- Baseline legt quantitative FPS-/Framezeit-, Speicher-, KI- und Wirtschaftstoleranzen fest; keine erfundenen Messwerte. Kein Paket fertig bei ungeklärter Regression.
- Optionaler Worker/LLM/GLB-Pilot: Go/No-Go nach Messung; kein verpflichtender Umbau ohne Nutzen. Keine Rangliste oder kompetitive Kontowirtschaft ohne serverseitige Vertrauensprüfung.
- Release-Gate: alle Pakete fertig oder als begründete No-Go-Entscheidung abgeschlossen, keine offenen Release-Blocker, Daniel hat Grafik/Gameplay abgenommen.

## Fortschrittsprotokoll
| Datum | Paket | Änderung | Modell / Agent | Commit / Nachweis |
|---|---|---|---|---|
| 2026-12-12 | PLAN | Plan erstellt; keine Implementierung begonnen | GPT-6.2 (Planung) | — |
