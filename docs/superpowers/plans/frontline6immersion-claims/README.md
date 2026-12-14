# Claims für frontline6immersion

Ein Paket gilt als belegt, sobald hier `<ID>.md` auf `main` liegt. Git macht das Anlegen exklusiv: Legen zwei Agenten dieselbe Datei an,
wird der zweite Push abgewiesen oder erzeugt einen add/add-Konflikt. Wer so verliert, gibt das Paket auf (nie Force-Push, nie die fremde
Datei überschreiben). Gilt für jeden Agenten (Claude Code, Codex, Antigravity, …).

## Ablauf
1. `git fetch origin main`, auf `origin/main` aufsetzen. Prüfen: `<ID>.md` existiert nicht, Paket in der Plantabelle OFFEN, alle
   Abhängigkeiten FERTIG, keine Überschneidung der eigenen Schreibdateien mit den Schreibdateien anderer Claims.
2. `<ID>.md` nach der Vorlage anlegen, **nur diese Datei** committen („Claim <ID>“), `git push origin HEAD:main`.
3. Push abgewiesen: `git fetch origin main`, eigenen Claim-Commit verwerfen (`git reset --hard origin/main`, vorher sicherstellen, dass
   sonst nichts Eigenes in diesem Stand liegt), Schritt 1 neu. Liegt `<ID>.md` jetzt schon da: Paket ist vergeben, abbrechen und melden.
4. Während der Arbeit: Feld „Stand“ und „Letzte Meldung“ bei wichtigen Schritten aktualisieren (nur die eigene Datei, eigener Commit).
5. Bei der Integration: Plantabelle auf FERTIG (oder WARTET) setzen, Fortschrittsprotokoll-Zeile ergänzen, eigene Claim-Datei löschen;
   alles im Integrations-Commit.
   Protokollzeilen kommen in die Tabelle **direkt unter „## Fortschrittsprotokoll“** (vor den Abschnitten „### <ID>-Prüfnachweis“),
   nie in die Tabelle eines Nachweises. Längere Nachweise (Messwerte, Bilder, Befehle) als eigener Abschnitt
   „### <ID>-Prüfnachweis“ unterhalb dieser Tabelle.
6. Abbruch: Claim-Datei löschen und Grund im Fortschrittsprotokoll vermerken.

## Integrationssperre
Vor `npm run release` auf `main` die Datei `_integration.md` anlegen (Inhalt: Paket, Agent, Zeit UTC), nur sie committen und pushen,
wie beim Claim. Liegt sie schon da und ist jünger als 45 Minuten: warten bzw. später erneut versuchen. Älter: Daniel fragen, nicht
selbst löschen. Nach dem erfolgreichen Integrations-Push (der sie löscht) ist main wieder frei. Schlägt die Integration fehl: Datei
in einem eigenen Commit löschen.

## Rotes main
Wer `main` reparieren will, belegt `_main-rot.md` genauso. Nur ein Agent repariert; die anderen integrieren nicht, solange die Datei liegt.

## Verwaiste Claims
Ein Claim, dessen „Stand“ älter als 3 Tage ist, gilt als verwaist. Nur Daniel gibt ihn frei (Datei löschen) oder weist ihn neu zu.

## Vorlage `<ID>.md`
```
# Claim <ID>
- Agent/Werkzeug: Claude Code | Codex | Antigravity | …
- Modellrolle: Entwurf/Abnahme | Umsetzung | Messung (optional freigegebener Modellname, keine internen IDs)
- Sitzung: <Link oder Kennung, falls vorhanden>
- Branch: <branch>
- Start: <YYYY-MM-DD>
- Stand: <YYYY-MM-DD>
- Schreibdateien (exklusiv): <Pfade oder Ordner>
- Gemeinsame Dateien (nur beim Integrieren): sw.js, docs/feature-landkarte.md, js/ui/helptext.js, PRD-Datei …
- Letzte Meldung: <ein Satz>
```
