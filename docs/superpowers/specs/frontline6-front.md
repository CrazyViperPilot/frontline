# Frontline 6 – Frontlinie: Entscheidung „entfällt“

Paket **UX** aus [frontline6immersion](../plans/frontline6immersion.md), Teil „fachlicher Frontlinienentwurf“. Stand 2026-12-13.

## Entscheidung

**Daniel, 2026-12-13: Es gibt keine dynamische Frontlinie. Sie passt nicht zum Spiel.**

Gefragt wurde vor dem Ausarbeiten in einer Runde: Spielwirkung, Geltungsbereich, Sicht und Nebel. Die ersten beiden Antworten
(„Lagebild ohne Regel“, „nur Konfliktzone“) hat Daniel mit der dritten zurückgenommen: „Ich will die Frontlinie doch nicht, passt nicht
zum Spiel.“ Ein Entwurf (Einfluss, Stabilität, umkämpfte Gebiete, Save/Replay-Vertrag) wird deshalb nicht ausgearbeitet.

## Warum das trägt: Gebietsregeln, die es schon gibt

Die Bestandsaufnahme zeigt, dass das Spiel Gebiet schon mehrfach regelt. Eine Frontlinie wäre das sechste Konzept gewesen:

| Konzept | Was es regelt | Quelle |
|---|---|---|
| Konfliktzone (klassisch Kreis, Eroberung Quadrat 6600 px) und Hot Zone | Geld je Einheit, klassischer Punktebalken | `docs/prd/zone-gelaende.md` §7 |
| Flaggen A bis P, Tickets | Einnahme nach Einheitenmehrheit im Gebiet, Flaggengeld, Ticketverlust, Erscheinen an Flaggen | `docs/prd/eroberung.md`, `js/game/conquest.js` |
| Viertel bzw. Seiten (feste Karten) und Sperre | fremdes Viertel unbetretbar, bis `lockGrace` ohne Flagge abläuft | `docs/prd/eroberung.md`, `docs/prd/feste-karten.md`, `js/game/zonegeo.js` |
| Stadtgebiet und Baugebiet | wo die Stadt bauen darf (Hauptstadt, FOBs, Gebäude), Anschlusspflicht | `docs/prd/stadt.md` §15 „Baugebiet“, `js/game/city/cells.js` |
| FOB-Radien | Bauen, Nachfüllen, Lager | `docs/prd/ressourcen-bau.md` §3, §4 |
| Nebel des Krieges | was ein Team sieht; die KI übergeht ihn bei der Zielwahl | `docs/prd/steuerung-oberflaeche.md` §9, `docs/prd/ki.md` |

Das „Wo stehe ich?“ beantworten heute schon Flaggenleiste, Flaggengebiete in Besitzerfarbe (Karte und Minimap) und Viertelgrenzen. Die
Lagekarte aus dem UI-Vertrag ([frontline6-ux.md](frontline6-ux.md) §7) zeigt diese vorhandenen Gebiete auf der ganzen Karte, ohne neue Regel.

## Folgen für den Plan

Beim Integrieren von UX (Integrations-Commit) übernommen:

- **FRONT** entfällt: aus der Plantabelle in „Zurückgestellt“ verschoben (mit Datum und Begründung), aus dem Diagramm (`.md` und `.mmd`)
  und den Abhängigkeiten von **QA** entfernt.
- **ZOOM:** keine Frontlinienanzeige; die strategische Stufe ist die Lagekarte mit den vorhandenen Gebieten.
- **AISTR:** braucht keinen Frontlinienvertrag. Die KI-Ziele bleiben an Flaggen, Zone, Vierteln und Städten (heutige Regeln). Ihre Sicht
  (Nebel bei der Zielwahl übergehen) bleibt unverändert und wird in AISTR nur dokumentiert, nicht still geändert.
- **Spielstand, Replay, Prüfsummen:** kein neuer Zustand aus diesem Teil.
- `docs/prd/ideen.md` bekommt keinen Eintrag (Daniel will die Frontlinie nicht, auch nicht als Idee).
