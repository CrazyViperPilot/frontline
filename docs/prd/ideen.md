# Frontline PRD – Geparkte Ideen (nicht bauen)

> Teil des PRD, Abschnitte §13. Einstieg und Übersicht aller Teile: [PRD.md](../../PRD.md).
> Neue Regeln hier im passenden Abschnitt eintragen, die Version in [docs/changelog.md](../changelog.md).

## 13. Geparkte Ideen (nicht bauen)

Ideen von Daniel, die festgehalten, aber **noch nicht umgesetzt** werden. Gebaut wird erst auf sein Zeichen, dann zuerst mit einem Vorschlag zur Ausgestaltung.

- **Rangliste mit serverseitiger Prüfung:** Die Rangliste soll Ergebnisse aus einer Partie erst aufnehmen, wenn der Server sie
  anhand des Spielverlaufs nachrechnen kann. Die heutige Kontostatistik beruht auf Browsermeldungen. Ein eigenes Paket klärt
  die Anforderungen an Spielversion, Startzustand und Befehlsverlauf sowie den Aufwand der Prüfung.
- **SimCity-Stadt** (2026-10-26): gewählt am 2026-10-31 als Zonenstadt, Schritt 1 gebaut in v4.75 (§15), Gebiet über die ganze Karte in v4.82.
  Aus Schritt 2 inzwischen gebaut: Angriff und Verteidigung der Stadt (v4.83), KI mit freier Planung (v4.85), Strom und Zufriedenheit/Sicherheit (v4.88).
  Verkehr ist seit v5.20 als Straßentransport gebaut (§15).
  Gebaut in v5.69: Werkslager, LKW laden am Werk (§15 „Werkslager“).
  Gebaut in v5.70 (P5b): Route ab Werk in der Oberfläche, die KI holt am Werk, „davon an Werken“ in der Ressourcenanzeige (§15).
- **Ganze Karte im SimCity-Stil** (2026-11-01, Mischung aus SimCity, Age of Empires II/Empire Earth und Wardogs; Entscheidung: Frontline erweitern, kein Frontline 2).
  Stufen: 1 Gebiet und Bauen direkt auf der Karte (gebaut in v4.82, §15), 2 Rohstofffelder, Minen,
  Metall und Markt (gebaut in v4.83; Rohstofffelder und Minen seit dem Paket „Import“ durch die Einfuhr ersetzt), 3 Strom und Zufriedenheit (gebaut in v4.88), 4 angreifbare Stadt (gebaut in v4.83),
  5 Zeitalter/Forschung mit Universität und Rechenzentrum (gebaut in v4.88), 6 KI mit freier Planung (gebaut in v4.85).
  Abgestimmte Ressourcen:
  - **Geld:** Konfliktzone und Hot Zone, Steuern, **Markt** (verkauft Überschüsse zu schlechtem Kurs, kauft im Notfall teuer zu).
  - **Treibstoff:** Ölquelle auf Ölfeldern der Karte, Raffinerie in der Stadt (Öl ohne eigene Anzeige). *Ersetzt (Paket „Import“, §15):* Öl kommt über die Einfuhr an die Raffinerie.
  - **Metall:** Erzmine an Erzvorkommen, Stahlwerk.
    Fahrzeuge und Hubschrauber kosten Geld plus Metall, Soldaten nur Geld (plus Einwohner).
    Das Munitionswerk macht Munition aus Metall.
    Metall bleibt im Hauptlager (LKW fahren weiter nur BM, MUN, TS).
    *Ersetzt (Paket „Import“, §15):* Erzmine und Hütte entfallen, Eisen kommt über die Einfuhr ans Stahlwerk; das Munitionswerk braucht Eisen und Sprengstoff aus der Einfuhr.
  - **Baumaterial:** Holzfäller am Wald, Steinbruch am Fels; für Gebäude, Mauern, Tore und Straßen (Straßen kosten dann BM statt Geld).
    *Ersetzt (Paket „Import“, §15):* Holzfäller und Steinbruch entfallen, Rohmaterial kommt über die Einfuhr ans BM-Werk.
  - **Universität:** Ohne sie ruht seit v5.04 jede Forschung; braucht Einwohner als Studenten.
  - **Rechenzentrum:** schaltet eine KI-Forschungsstufe frei (z. B. Aufklärungsdrohnen, KI-Zielerfassung, selbstständige Geschütztürme, Störsender);
    braucht mit Strom viel davon, lohnendes Angriffsziel.
  - **Einwohner als Truppen:** 1 Einwohner je Soldat, Fahrzeuge nach Besatzung (z. B. LKW 1, Panzer 3, Hubschrauber 2).
    Solange die Einheit lebt, fehlt er als Arbeiter; fällt sie, ist er weg.
    Ohne freie Einwohner keine Ausbildung.
  - **Flucht:** Wird in einer Wohnzelle der Konfliktzone oder ihren Nachbarzellen geschossen, ziehen Bewohner aus; nach etwa 60 s Ruhe kehren sie langsam zurück. Leere Häuser zahlen keine Steuern.
  - **Entschieden (v4.83):** Rohstofffelder werden nicht leer; die Förderung je Zelle ist durch die Arbeitsplätze der Anlage begrenzt.
    *Gegenstandslos seit dem Paket „Import“:* Es gibt keine Rohstofffelder mehr.
- **Lagerhallen per Gleis an den Güterbahnhof** (2026-11-18, Daniels Idee): Der Güterbahnhof nimmt Baumaterial, Munition und Treibstoff
  von der Straße auf und gibt sie über ein Gleis an Lagerhallen weiter (leistungsstarke Nachschublinie zur Front, lohnendes Angriffsziel).
  Gemessen im Paket „Zulauf nach Straße“: die Straßen der KI am Lager sind meist voll, die Straße ist der Engpass, das spricht dafür.
  Offen: Gleise sind heute nur ein Anschluss zum Kartenrand (keine Wegsuche zwischen Gebäuden, keine Kapazität), Knopf „Gleis zum Bahnhof“,
  KI legt Gleise, Gleise zerstörbar (Straßenkrieg), Zuordnung Bahnhof ↔ Halle. Plan: `docs/archiv/plan-lagerhallen.md`.
- **Häuserkampf ausbauen** (2026-10-27): Die Grundform gibt es seit v4.43 (§7 „Häuserkampf“: Infanterie besetzt Stadthäuser,
  schießt aus den Fenstern, Häuser stürzen unter Beschuss ein, die KI besetzt Häuser in der Zone).
  Stand 2026-10-30: Stürmen, Splitterschaden auf die Besatzung und Ausbau zur Stellung gebaut (v4.74).
  Gebaut in v5.66: Zonen-Nutzen und Ausguck besetzter Häuser, Ruinen als Deckung (§7).
  Gebaut in v5.67: Feuerbereich durch Fensterseiten, Stürmen und Ausbau durch die KI.
  Weiter geparkt: Nachschub-Vorteile besetzter Häuser, Kampf von Raum zu Raum (nicht empfohlen).
- **LLM für dynamische Gegner und Dialoge** (2026-10-27): Ein Sprachmodell soll im Spiel aktiv mitwirken, z. B. KI-Gegner, die auf die Lage reagieren, und Dialoge von Kommandeur und Meldungen.
  Offen: welches Modell und wo es läuft (Gerät oder Server, Offline-Tauglichkeit der PWA),
  Kosten und Datenschutz, wie die Antworten die Regeln nicht brechen, und ob die heutige KI als Rückfall bleibt.
- **Musik** (2026-10-29): Hintergrundmusik zum Ton aus §14 (bisher nur Geräusche).
  **Gebaut in v5.68** (§14, Paket P4): synthetisiert, je Lage ruhig oder Gefecht, Lautstärkeregler für Geräusche und Musik.
- **Versorgung über das Straßennetz** (2026-11-06, Daniels Wunsch; **gebaut im Paket „Straßen“**: Teil 1 Anschlusspflicht ans Straßennetz mit Baugebiet (§15 „Baugebiet“, Regel 5),
  Teil 2 Versorgung der Ausbildungsgebäude nach dem Vorschlag unten (§15 „Straßentransport“, „Versorgung der Ausbildung“); weiter geparkt: Lagerhallen und das übrige unter „Später“,
  Knopf „Straße zum Lager bauen“; Review: [Claude Doc](https://claude.ai/artifact/6g9N2pk42EE1pgh2GBWCry)): Gebäude, die etwas ausbilden (Kaserne, Fabrikhalle, Heliport, Stellplatz),
  sollen ihr Material über die Straße aus dem Lager der Hauptstadt bekommen statt „von selbst“ (heute zahlen sie direkt aus der Stadt, egal wo sie stehen).
  Je länger der Straßenweg zum Lager, desto langsamer die Versorgung, aber nie unter 30 %.
  - **Entschieden (Daniel):** zuerst nur das Lager der Hauptstadt; ohne Straßenweg 0 % (Ausbildung steht, rotes X wie bei Werken ohne Weg).
  - **Vorschlag:** Versorgungsgrad v = max(0,3; 1 − 0,006 × max(0; d − 15)), d = Straßenzellen des Wegs zum Lager (bis 15 Zellen 100 %, bei 40 85 %, bei 80 61 %, ab 132 30 %).
    Tempo = v × Stau-Faktor des Wegs.
    Der Ausbildungsfortschritt läuft mit diesem Tempo; Geld, Stahl und Einwohner werden wie heute beim Auftrag bezahlt.
    Jeder laufende Platz legt Stahl je s (Stahlkosten ÷ Ausbildungszeit × Tempo) als Last auf den Weg.
    Werte `CITY.supply = { free: 15, perCell: 0.006, min: 0.3 }`, dazu `CITY.transport.maxDist` von 160 auf etwa 260 (die Kartenmitte ist schon ohne Umwege 150 Zellen entfernt).
    Der Weg zum Lager wird in `js/game/transport.js` wie bei Tank und Munitionslager (`depot`) berechnet, die Länge ist `path.length`.
  - **Straßen der Karte:** Die Zonenstadt (2294 zusammenhängende Zellen) zählt als Straße für beide Teams, jedes Team rechnet seinen Verkehr für sich (kein gemeinsamer Stau).
    Die nächste Kartenstraße liegt von jeder Hauptstadt 79 Zellen entfernt (rund 790 Baumaterial für die eigene Anschlussstraße), bis zur Kartenmitte ist der Weg insgesamt rund 153 Zellen.
  - **Später (Daniel):** **Lagerhallen**,
    die sich automatisch über die Straße aus der Hauptstadt füllen und Material näher an die Front bringen (Ausbildungsgebäude daneben messen ihre Entfernung bis zur Lagerhalle).
    Außerdem Strom als Netz über die Straße (ohne Entfernungsabzug), Reparatur der Fabrikhalle sowie Kerosintank und Munitionslager mit demselben Abzug, durchtrennbare Straßen und Brücken.
  - **Straßen zerstören und räumen (2026-11-06, Daniels Wunsch; gebaut im Paket „Straßen“, Teil 3, §15 „Straßentransport“: Trefferpunkte je Zelle, Beschuss nur auf Befehl, Stadtstraßen ja,
    Brücken nein, Haubitze ja, Mörser nein, F-16 offen, KI räumt eigenen Schutt und greift keine Straßen an):** Alles mit Granaten oder Raketen soll Straßen zerstören können:
    **F-16** (Luft-Boden-Rakete), **Kampfhubschrauber AH-64** (Raketen),
    **Kampfpanzer**, **Schützenpanzer** (Granatwerfer) und **Panzerabwehrsoldat** (RPG).
    **Baufahrzeuge** können Straßen wegräumen.
    Vor dem Paket „Straßen“ waren Straßen für Waffen keine Ziele und gegnerische unangreifbar; heute regelt das `js/game/roadwar.js`.
    Der **Bagger** räumt schon seit v5.35 Straßen der Karte (6 s je Zelle, für beide Teams, nicht Brückenfahrbahnen) und eigene Stadtzellen, aber keine gegnerischen.
    Mit dieser Idee würde ein Treffer die Versorgungslinie kappen (Weg weg, Ausbildung steht, siehe oben).
    - **Offene Auslegung:** „wegräumen“ als Reparatur (zerstörte Zelle = Schutt oder Krater, Baufahrzeug und Bagger räumen ihn,
      die Straße ist wieder frei) oder als Abriss intakter Straßen (auch gegnerischer)?
      Entschieden (Daniel, 2026-11-06): beides.
      Baufahrzeuge räumen Schutt (Reparatur), und der **Bagger reißt auch intakte gegnerische Straßen ab** (Befehl Baggern G, gebaut: `diggable` in `js/game/excavator.js`).
    - **Entschieden (Kopfzeile oben), nur F-16 offen:** Straßenzelle mit Trefferpunkten oder ein fester Schaden je Treffer;
      Beschuss nur auf ausdrücklichen Befehl auf eine Zelle (Einheiten schießen nie von selbst auf Straßen);
      ob Kartenstraßen und Brücken auch zerstörbar sind (trifft beide Teams, Brücken wären echte Kampfziele); ob Haubitze (Panzerhaubitze) und Mörser dazugehören;
      wie die KI Straßen angreift, schützt und repariert; Anzeige gesperrter Zellen.
      Die Wege rechnen sich bei jeder Änderung neu (`c.ver`, wie beim Bagger).
  - **Gebaut im Paket „Straße zum Lager“:** Knopf „Straße zum Lager“ für den Spieler (§15 „Straßentransport“).
    **Gebaut im Paket „Ausbildung an der Lagerhalle“:** Ausbildungsgebäude messen ihre Versorgung auch bis zur Lagerhalle, die KI baut eine Kaserne daneben;
    Tests, die in Stadtgebäuden ohne Weg zum Lager ausbilden (`airbase`, `city`, `helipad`), brauchen einen Weg.
- **Test „Offenes Netz“ wieder scharf machen** (2026-12-01, Befund im Paket „Gemeinsame KI-Partien“): `test/citynet.test.js` prüft auf Seed 11,
  dass das Netz am Lager Ausgänge behält (Regel `keepsOutlets` in `js/ai/city/roads.js`). Gemessen: mit abgeschalteter Regel verläuft die
  Partie über 20 min bitgleich, mit Fluss und Forschung wie ohne Schalter; die Regel greift dort nie. Der Test läuft seitdem nur noch die
  10 min des Industrieparks. Braucht eine Aufstellung (Seed, enge Karte oder vorgebautes Netz), in der das Netz ohne Regel zuwächst.
- **Replays** (2026-12-06, Daniels Wahl aus dem Vergleich mit Age of Empires IV; **gebaut im Paket „Replays“**, §16a): Eine Partie als Seed, Startoptionen und Liste der Spielerbefehle
  mit Spielschritt aufzeichnen und später abspielen (Vorspulen, Pause, Blick jedes Teams). Grundlage ist da: Die Simulation ist je Seed deterministisch,
  jeder Eingriff läuft über `game.issue` (`js/game/game.js`), die KI rechnet beim Abspielen selbst wieder. Offen: Ablage (lokal, am Konto),
  Prüfsumme gegen Abweichung nach Versionswechsel (Replay nur mit gleicher Version), Abspielen ab einem Spielstand (§16). Nebennutzen:
  Fehler aus Partien von Spielern genau nachstellen.
- **Taste „untätige LKW“** (2026-12-06, Daniels Wahl aus dem Vergleich mit Age of Empires IV, dort der Knopf für untätige Dorfbewohner; **gebaut im Paket „Untätige LKW“**, Taste V, §8):
  Knopf im HUD mit Zahl und Taste, die nacheinander die eigenen LKW ohne Auftrag (`order.type === 'idle'`) wählt und die Kamera hinfährt;
  vielleicht auch für Baufahrzeuge. Nur Oberfläche (liest den Zustand, Regel 2), kein neuer Befehl.
- **KI plant Megawerke** (2026-12-11, Befund im Paket „Megawerk“): Die Stadt-KI bildet bisher zufällig nie ein Megawerk
  (gemessen über 25 min KI gegen KI auf Seeds 3, 7, 11: 0 zufällige 4 × 4-Quadrate gleicher Stufe-3-Werke;
  `CITY.parkPlan` stellt die Werke 2 × 4 entlang des Güterbahnhofs statt 2 × 2).
  Später könnte die Stadt-KI eigene 4 × 4-Blöcke aus vier gleichen Werken neben einem Güterbahnhof mit zweispuriger Anbindung planen.

- **Strategieziel der KI anzeigen** (2026-12-13, Daniel im Paket AISTR): Zeile im Gegner-Info-Panel mit dem aktuellen Ziel der KI (z. B. „greift an“), frühestens mit STYLE.
- **Zoomstufen überarbeiten** (2026-12-14, Daniel nach Freigabe von ZOOM v5.437): Die Zoomstufen und die Lagekarte sind gut,
  lassen sich aber noch besser machen. Erst angehen, wenn Frontline 6 fertig ist (nach REL); Ansatzpunkte: `docs/superpowers/specs/frontline6-zoom.md`.
- **Schwierigkeitsstufen überarbeiten** (2026-12-14, Daniel nach Freigabe von AISTR v5.438): Leicht schlägt Normal in beiden Rollen,
  Schwer läuft ohne Strategieebene (mit ihr schwächer). Stufen neu abstimmen; Messwerte: AISTR-Prüfnachweis im Plan frontline6immersion.
  QA (2026-12-16, 40 Partien je Paarung): Leicht schlägt Normal 39 von 40 und Schwer 38 von 40; Schwer schlägt Normal 28 von 40.
- **Seitenvorteil Blau** (2026-12-16, Befund QA, Daniel: als Idee festhalten): Zwischen gleich starken KI-Persönlichkeiten gewinnt Blau
  rund 70 % der Partien (klassisch 30 min mit Menüschaltern, 150 Partien, `tools/f6-duel.mjs`). Ursache offen (Startlage, Karte, Zone);
  Messwerte: QA-Prüfnachweis im Plan frontline6immersion.
- **KI schickt festsitzende Einheiten nicht immer wieder los** (2026-12-16, Befund QA, Daniel: als Idee festhalten): Der Ökonom startet
  auf manchen Seeds alle 2 s eine Welle mit denselben eingeschlossenen Einheiten (Seed 1: 311 Wellen in 25 min, Seed 5: 120, sonst etwa 10).
  Vorschlag: Einheiten, die in einer Welle waren und nicht vorankamen, eine Zeit lang nicht neu einplanen (`js/ai/army/waves.js`).
- **KI-Denkschritt verteilen gegen Ruckeln** (2026-12-16, Daniel bei der Geräteprüfung QA, Desktop): Im Belastungstest (`?stress=1`)
  ruckelt es ab etwa Spielminute 20, wenn ein KI-Denkschritt (11–25 ms) mit einem Spielschritt (5–9 ms) zusammenfällt. Vorschlag wie
  Baseline §8.2: die Arbeit eines Denkschritts (Stadt-KI, Lagebild, Armee) auf mehrere Simulationsschritte verteilen; Messwerte im QA-Prüfnachweis.
