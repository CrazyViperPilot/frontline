# Frontline – Product Requirements

Echtzeit-Strategiespiel (RTS) im Browser, inspiriert vom Spielprinzip „FOB bauen, Ressourcen beschaffen, Nachschub fahren,
Konfliktzone halten“. Im Modus **Eroberung** (Standard, §7) spielt der Mensch (Blau) gegen 1 bis 3 Computergegner, jeder gegen jeden; klassisch zwei Parteien: Spieler (Blau) gegen Computer (Rot).

**Aufbau des PRD:** Diese Datei ist der Einstieg: Ziel, Spielablauf, Qualität, Priorisierung und die Übersicht unten.
Die Regeln je Thema stehen in eigenen Dateien unter [docs/prd/](docs/prd/), die Abschnittsnummern (§3 … §16) sind geblieben, damit
Verweise wie „PRD §15“ in Code und Doku weiter stimmen. **Für eine Änderung reicht: diese Datei plus die Themen-Datei(en) des Pakets.**
Der Änderungsverlauf steht in [docs/changelog.md](docs/changelog.md) (nur bei Bedarf lesen).

| § | Thema | Datei | Kurz |
|---|---|---|---|
| 3, 4, 5, 5a | Ressourcen, Logistik, FOB, Gebäude, Festung | [ressourcen-bau.md](docs/prd/ressourcen-bau.md) | Geld, Baumaterial, Munition, Treibstoff (auch Stahl, Kerosin); (weiter unten) |
| 6 | Einheiten, Waffen, Schaden | [einheiten.md](docs/prd/einheiten.md) | Rollen aller Einheiten, Wertetabellen (erzeugt mit `npm run docs`), Waffen je Panzerklasse, Treffer bis zum Abschuss |
| 7 | Konfliktzone, Gelände, Fluss, Bohrer | [zone-gelaende.md](docs/prd/zone-gelaende.md) | Zonenkontrolle, Punkte und Zonengeld; Hügel, Seen, Natur und Kleinkram der Karte; Fluss mit Brücken und Furten; Bohrer |
| 7 | Kisten, Zäune und Mauern, Hot Zone | [zone-objekte.md](docs/prd/zone-objekte.md) | Versorgungskisten; Zäune, Mauern und Props der Karte, Feldstellungen; wandernde Hot Zone; ausgebauter Sendemast |
| 7 | Feste Karten | [feste-karten.md](docs/prd/feste-karten.md) | Karten, die mit dem Spiel kommen (East Europe Railway): eigene Flaggen mit rundem Gebiet, 2 bis 4 Startpunkte, Baugebiete an den Kartenseiten, Vorschau im Startmenü, Editor-Werkzeuge |
| 7 | Eroberung | [eroberung.md](docs/prd/eroberung.md) | Modus mit 2 bis 4 Spielern, jeder gegen jeden: quadratische Konfliktzone mit 16 Flaggen, Tickets, gesperrte Viertel, Einheiten an Flaggen erscheinen lassen, KI in der Eroberung |
| 7 | Häuserkampf | [haeuserkampf.md](docs/prd/haeuserkampf.md) | Häuser besetzen, Stürmen, Ausbau zur Stellung, Zonengewicht, Ruinen als Deckung, Feuerbereich zur Straße, KI im Häuserkampf |
| 7 | Wetter, Jahreszeiten, Forschung | [wetter-forschung.md](docs/prd/wetter-forschung.md) | Wetterlagen und ihre Wirkung, Jahreszeiten; Forschungsbaum mit 10 Stufen und 11 Strängen nach Einheiten |
| 8, 9 | Steuerung, Oberfläche | [steuerung-oberflaeche.md](docs/prd/steuerung-oberflaeche.md) | Tasten und Befehle, HUD, Befehlskarte, Anzeigen, Iso-Ansicht, Endbildschirm |
| 8b | Formationen, Verbände | [verbaende.md](docs/prd/verbaende.md) | Formationen, Gruppen, Verbandsleiste und Verbände (Sollstärke, Status) |
| 9a | Karten, Editor | [karten-editor.md](docs/prd/karten-editor.md) | Zufallskarten und Karteneditor |
| 10 | KI-Gegner | [ki.md](docs/prd/ki.md) | Verhalten der KI je Thema: Schwierigkeit, Bauen, Ausbildung, Logistik, Angriff, Aufklärung, Eroberung |
| 10 | KI-Gegner: Luft, Stadt | [ki-luft-stadt.md](docs/prd/ki-luft-stadt.md) | Luft (Drohnen, Hubschrauber, Jets, Fliegerhorst), Truppentransport, Stadt-KI |
| 10 | KI-Konstanten | [ki-konstanten.md](docs/prd/ki-konstanten.md) | Alle Stellwerte der KI mit Wert und Bedeutung (erzeugt mit `npm run docs`): `js/data/ai.js`, `CITY.ai`, `BALANCE.difficulty`; nicht in der Suche (`.ignore`) |
| 13 | Geparkte Ideen | [ideen.md](docs/prd/ideen.md) | Ideen, die nur festgehalten werden (nicht bauen, Regel 8 in CLAUDE.md) |
| 14, 16 | Ton, Musik, Spielstand, Replays | [ton-speichern.md](docs/prd/ton-speichern.md) | Synthetisierte Geräusche und Musik, Lautstärke; Speichern und Laden; Replays (§16a) |
| 17 | Benutzerkonten | [konto.md](docs/prd/konto.md) | Gast spielt ohne Konto; (weiter unten) |
| 15 | Stadt (Kern) | [stadt.md](docs/prd/stadt.md) | Zonenstadt: Startviertel, Ausbildung in Kaserne/Fabrikhalle/Heliport, (weiter unten) |
| 15 | Stadt: Wirtschaft | [stadt-wirtschaft.md](docs/prd/stadt-wirtschaft.md) | Rohwaren und Import (Einfuhr am Kartenrand und über Güterbahnhof mit Gleis, Preise), Werke als 2 × 2-Großbauten, Ertrag, Stahl, Markt, Straßenkosten, Steuern, Ressourcenanzeige |
| 15 | Stadt: Aussehen | [stadt-aussehen.md](docs/prd/stadt-aussehen.md) | Schilder und Farben, gemalte 1 × 1-Gebäude, Baustellen und Ruinen, Universität als Bild, Darstellung auf der Karte |
| 15 | Stadt: Fliegerhorst, Heliport | [stadt-luft.md](docs/prd/stadt-luft.md) | Bahn, Rollfeld, Stellplätze, Tower, Kerosintank, Munitionslager, F-16; Heliport als Landeplatz |
| 15 | Stadt: Straßentransport | [stadt-transport.md](docs/prd/stadt-transport.md) | Wege über Straßen zum Lager und zu den Einfuhrpunkten, Kapazität und Stau, Pendler, Gewerbe-Absatz, Kerosin, Werkslager und LKW am Werk |
| 18 | Bildsprache, Art Direction | [art-direction.md](docs/prd/art-direction.md) | Farbpalette (Hex), Teammarkierungen für 4 Teams (Rot-Grün-Schwäche), Material- und Licht-Basis, Referenzszene und Abnahmeziele für GEO/BLD/MAT/FX/GRADE |

- **Ressourcen, Logistik, FOB, Gebäude, Festung:** Hauptstadt und vordere FOB-Lager, LKW, Nachfüllen, Soldaten-Nachschub; FOB-Fahrzeug und Bauradius;
  Militärgebäude; Festung mit Gefechtstürmen
- **Benutzerkonten:** Konto mit E-Mail und Passwort, Bestätigungslink, Passwort vergessen, Sitzungs-Cookie, Mailversand per SMTP (Backend, Spielstände
  am Konto, Oberfläche im Startmenü);
- **Benutzerkonten:** Kasse am Konto und signierter Match-Start (gewertete Partien nur mit Server-Token)
- **Stadt (Kern):** Großbauten, Heilen und Krankenhaus, Universität und Rechenzentrum, Strom, Zufriedenheit, Baugebiet, Bedienung, Wachstum, Einwohner
  (auch als Truppen), Flucht, Arbeit, Stadtgebäude wählen, Angriff auf die Stadt, Stadt-KI

## 1. Ziel & Rahmen

| | |
|---|---|
| Plattform | Google Chrome (Desktop), Safari auf dem iPad (Air M1), Android-Tablets/-Telefone im Querformat; installierbare PWA. Eingabe über Pointer-Events (Maus, Touch, Stift). |
| Steuerung | Maus + Tastatur oder Touch (Tippen, Ziehen, Zwei-Finger-Zoom) |
| Technik | Statische Web-App, Vanilla JS (ES-Module); Bild in 3D mit three.js (WebGL2, feste Kopie in `js/vendor/`), Oberfläche als Canvas 2D darüber; ohne WebGL2 eine Meldung statt des Spiels; kein Build-Schritt |
| Auslieferung | Eigenes privates Repo `frontline`, per GitHub Actions über FTP auf Daniels Webspace: <https://phpexpert.de/frontline/>; offline spielbar (PWA); immer neueste Version, wenn online |
| Sprache | Deutsch |
| Spieler | 1 Mensch gegen 1 bis 3 KIs (Eroberung, §7; klassisch 1 KI). Kein Multiplayer. |

Nicht im Umfang: Netzwerk-Multiplayer, Kampagne. Speichern laufender Partien gibt es (§16), ebenso Ton (Geräusche), Musik und Lautstärkeregler (§14).

## 2. Spielablauf

1. Startmenü: **Modus** (Eroberung · Klassisch, gemerkt; Standard Eroberung, §7), in der Eroberung **Computergegner** (1 bis 3) mit Schwierigkeit je Gegner (Leicht/Normal/Schwer),
   Siegpunkte (100 Standard; 25/50 für Schnellpartie; in der Eroberung stattdessen Tickets 75/150/300/1000),
   **Wetter** (Aus · Zufall · Sommer · Herbst · Winter, gemerkt; Standard Zufall, §7), **Forschung** (An/Aus, gemerkt; Standard An, §7),
   **Fluss** (An/Aus, gemerkt; Standard An, nur Zufallskarten, §7), **Baugebiet** der Stadt (An/Aus, gemerkt; Standard An, §15), **Ton** (An/Aus, gemerkt; Standard An, §14),
   **Karte** (Zufall · Gespeichert · Neue Karte, siehe Abschnitt 9a), Start.
2. Jede Partei startet in einer Ecke der großen Karte mit der **Hauptstadt** (Lager: Baumaterial, Munition, Treibstoff; gefüllt von den Werken der Stadt, die Rohwaren einführen, §15),
   Geld (800; angemeldet die Kasse des Kontos, §17), 1 Baufahrzeug, **3 LKW** (leer), **2 Kampfpanzern, 3 Schützenpanzern,
   22 Schützen und 7 Panzerabwehrsoldaten** (29 Soldaten, Startaufstellung nach Truppengattung getrennt um die FOB:
   Panzer vorn, Schützen links, Panzerabwehr rechts, LKW und Baufahrzeug hinten, Kommandeur dicht hinter der FOB; `BALANCE.startLayout`;
   aufgestellt erst nach dem Startviertel der Stadt, auf freien Plätzen).
   Zusammen belegen sie 52 der 300 Plätze des Einheitenlimits (klassisch; in der Eroberung 500, siehe §6 und §7).
3. Kaserne, Fabrikhalle und Heliport der Stadt bilden Einheiten aus (§15; gegen Geld, Fahrzeuge auch Stahl, und Einwohner;
   mit Forschung schaltet der Forschungsbaum Spezialeinheiten, schwere Fahrzeuge und Flugzeuge erst frei, ohne Forschung ist alles frei, §7).
   Man bringt Einheiten und Nachschub per LKW an die Front, gründet vordere FOBs (mit dem FOB-Fahrzeug)
   (Verschanzen mit Mauern und Tore, Mörser, Flak, Nachladen und Tanken) und hält die Zone.
4. In der Mitte liegt die **Konfliktzone** (eine Stadt).
   Klassisch ist sie ein großer Kreis: Wer dort mehr Spieler hat (Hot Zone doppelt), füllt den Punktebalken und bekommt Geld.
   In der Eroberung ist sie ein Quadrat aus 16 Flaggengebieten: Wer eine Flagge hält, bekommt Geld, und statt Punkten zählen Tickets (§7).
   In ihr wandert die **Hot Zone** (Abschnitt 7).
5. **Eroberung (§7):** Statt des Punktebalkens gibt es 16 Flaggen und Tickets; der letzte Spieler mit Tickets gewinnt. Klassisch:
   **Sieg:** zuerst die Siegpunktzahl (Standard 100) erreichen – oder der Gegner hat keine FOB und kein Baufahrzeug mehr.
   Der Endbildschirm zeigt danach die Statistik aller Teams (§9).

## 11. Qualitätsanforderungen

- 60 FPS bei ~200 Einheiten auf einem normalen Laptop. Simulation mit fester Schrittweite (20 Hz), unabhängig vom Rendern.
- Simulation ohne DOM lauffähig (Node-Tests, KI-gegen-KI-Durchlauf).
- Deterministisch bei gleichem Seed (`?seed=123`). `?debug=1`: Karte aufgedeckt, Ressourcen-Cheat, Geschwindigkeit bis 10×.
- Eigenständig nach den Regeln des Repos (eigenes Manifest, Service Worker mit Präfix `frontline-`, eigene Tests/Workflow).
- Service Worker network-first: online immer die neueste Version, offline aus dem Cache.

## 12. Priorisierung

- **Must:** alles in 2–9, KI aus 10, Sieg/Niederlage, Pause.
- **Should:** Nebel des Krieges, Kontrollgruppen, Doppelklick-Auswahl, Hilfe-Overlay, PWA/offline.
- **Could:** Statistik am Spielende (gebaut, §9 „Endbildschirm“). (Sound ist gebaut, §14.)

## Änderungsverlauf

Siehe [docs/changelog.md](docs/changelog.md) (neueste Version oben).
