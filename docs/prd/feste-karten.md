# Frontline PRD – Feste Karten (East Europe Railway, Village, Office City)

> Teil des PRD. Einstieg und Übersicht aller Teile: [PRD.md](../../PRD.md). Eroberung allgemein: [eroberung.md](eroberung.md).

## Feste Karten

- Im Startmenü unter **Karte** gibt es neben Zufall und gespeicherten Karten **„Feste Karten“**: Karten, die mit dem Spiel kommen
  (Register `js/data/maps/index.js`). Die Auswahl zeigt eine Beschreibung und eine **Vorschau** (Gelände, Wege, Bahn, Gebäude,
  Leitungen, Flaggen mit Buchstaben, Startpunkte in Teamfarben, Grenzen der Baugebiete). „Im Editor öffnen“ lädt sie in den
  Karteneditor; Speichern legt dort eine eigene Kopie an, die feste Karte bleibt unverändert.
- Eine Karte hat **2 bis 4 Startpunkte**; Team *i* startet am Startpunkt *i* (Blau, Rot, Grün, Gelb). In der Eroberung spielen höchstens
  so viele Spieler, wie die Karte Startpunkte hat; klassisch immer die ersten beiden.
- **Eigene Flaggen** (`flags`, höchstens 16, Buchstaben in Kartenreihenfolge, optional mit Namen): Statt des 4 × 4-Rasters gilt in der
  Eroberung ein **Kreis** mit Halbmesser `r` um jeden Mast als Flaggengebiet (Vorgabe `mapFlagR` 520 px, erlaubt `mapFlagRange`
  250–1000 px). Gebiete liegen ganz im Quadrat der Konfliktzone und halten `mapFlagGap` 120 px Abstand. Zonengeld bringt weiter das
  ganze Quadrat, auch zwischen den Flaggen. Meldungen nennen Buchstabe und Name („Rot nimmt Flagge A (Gehöft) ein“), die Leiste oben
  zeigt den Namen als Hinweis.
- **Baugebiete an den Seiten** (`layout: 'sides'`): Außerhalb der Zone teilen die Diagonalen durch die Ecken der Zone die Karte in vier
  Seiten; jede gehört dem Spieler, dessen Startpunkt dort liegt (sonst wie die Viertel der Eroberung: gesperrt für andere, die Stadt baut
  nur dort). Ohne Angabe bleibt es bei den Ecken (Kreuz durch die Kartenmitte).
- Zufallskarten ändern sich dadurch nicht.

## East Europe Railway

Eigene Karte in der Art einer osteuropäischen Bahnstrecke, normale Kartengröße (11 072 px), **7 Flaggen**, **bis zu 4 Spieler**, je einer
an jeder Kartenseite: Blau Süden, Rot Norden, Grün Westen, Gelb Osten. Ein Fluss läuft von einem See in der Nordost-Ecke zu einem See in
der Südwest-Ecke durch die Zone; eine **Bahnlinie** von West nach Ost kreuzt ihn auf einer **Eisenbahnbrücke** in der Mitte (Gleis statt
Fahrbahn, Fahrzeuge kommen trotzdem hinüber, zerstörbar wie jede Brücke). Dazu zwei Straßenbrücken und zwei Furten.

| Flagge | Ort |
|---|---|
| A Gehöft | Norden, Hof mit Feldern am bewaldeten Hügel |
| B Bahnhof | Nordwest, Bahnhof mit Bahnsteig und Güterzug |
| C Dorf | Westen, Dorf an der Kreuzung |
| D Bahnbrücke | Mitte, an der Eisenbahnbrücke |
| E Umspannwerk | Osten, umzäuntes Umspannwerk, Weiler |
| F Fabrik | Südost, **große Fabrikhalle** an der Bahn mit Schornsteinen und Silos (besetzbar für 16 Soldaten, 3000 LP), Hallen, Mauer |
| G Steinbruch | Süden, Felsen und Brecherhallen am Berg |

Hochspannungsleitungen auf **großen Strommasten** laufen vom Umspannwerk über die Karte (Masten blockieren wie kleine Gebäude, die Seile
sind nur Bild). Blau und Rot stehen sich punktsymmetrisch gegenüber, ebenso Grün und Gelb. Die Karte entsteht mit
`node tools/maps/east-europe-railway.mjs`.

## Village

Feste Karte nach dem Vorbild des Hunsrück-Dorfs **Horn** (Rhein-Hunsrück-Kreis, Rheinland-Pfalz; 440 m ü. NHN), normale Kartengröße
(11 072 px), **7 Flaggen**, **bis zu 4 Spieler** an den vier Kartenseiten (`layout: 'sides'`: Blau Süden, Rot Norden, Grün Westen, Gelb
Osten). Die Dorfmitte von Horn – der gepflasterte **Dorfplatz** an der Kreuzung von Hauptstraße (K 39), Wilhelm-Oertel-Straße und
Simmerner Straße (K 40) – liegt exakt in der Mitte der Konfliktzone (5536, 5536). Rings um den historischen Ortskern mit
Fachwerk-Quereinhäusern, Gemeindehaus, Seitenstraßen („An der Port“, „Am Budenbacher Weg“) und Gärten liegen Äcker, Viehweiden und
bewaldete Hunsrück-Höhenzüge.

| Flagge | Ort |
|---|---|
| A Dorfplatz | Mitte der Konfliktzone, gepflasterter Dorfplatz mit Brunnen, Bushaltestelle, Gemeindehaus und Wohnhäusern |
| B Kirche | Norden (Wilhelm-Oertel-Straße), Evangelische Kirche mit Turm, barocker Bruchstein-Friedhofsmauer und historischem Brunnen |
| C Horner Burg | Westen, mittelalterliche Turmhügelburg (Motte) am Klingelbach-Quellteich |
| D Feuerlöschteich | Osten (K 39), Dorf-Löschteich, Freiwillige Feuerwehr und Osthof |
| E Laubacher Höhe | Nordosten, bewaldeter Hunsrück-Höhenzug Richtung Laubach mit Grillhütte und Feldscheune |
| F Klingelbach-Höhe | Südwesten, bewaldeter Höhenzug mit Aussiedlerhof und Feldern |
| G Simmerner Straße | Süden (K 40), südlicher Ortseingang mit Bauernhöfen und Viehweiden |

Die Karte entsteht wiederholbar mit `node tools/maps/village.mjs`.

## Office City

Feste Karte als **Großstadt mit Wolkenkratzern**, normale Kartengröße (11 072 px), **7 Flaggen**, **bis zu 4 Spieler** an den vier
Kartenseiten (`layout: 'sides'`: Blau Süden, Rot Norden, Grün Westen, Gelb Osten), punktsymmetrisch. Die Konfliktzone ist ein
**Straßenraster** (Blöcke 512 px, Straßen 64 px, Ringstraße um die Stadt); nur die beiden Hauptachsen führen ins Vorland zu den
Startpunkten, dazu vier Feldwege aus den Ecken des Rings. Häuser sperren wie überall (besetzbar, große ab 2 × 2 mit mehr Plätzen und
Trefferpunkten); Wege durch die Stadt sind die Straßen und die Gassen in der Mitte jedes Blocks.

- **Kern:** gepflasterte Blöcke mit Wolkenkratzern (Glas-Wolkenkratzer, Art-déco-Hochhaus, Prisma-Turm, Nadelturm) und kleinen Plätzen.
- **Bürogürtel:** Büroriegel, Kontorhäuser, Büro-Campus, Bürowürfel und Parkhäuser.
- **Am Ring:** Wohnblocks und Wohnriegel der Spielerstadt, kleine Parks.
- **Zwei Bahnlinien** Nord–Süd durch die Stadt mit Bahnhof, Bahnsteig und Güterzug (Messe im Westen, Hauptbahnhof im Osten).
- Im Vorland Alleen an den Hauptachsen, Wälder in den Ecken, sanfte Hügel.

| Flagge | Ort |
|---|---|
| A Zentralplatz | Mitte, gepflasterter Platz mit Brunnen zwischen Wolkenkratzern und Nadeltürmen |
| B Bankenviertel | Norden, Art-déco-Hochhäuser und Glastürme |
| C Messe | Westen, Messebahnhof an der westlichen Bahnlinie |
| D Hauptbahnhof | Osten, Hauptbahnhof an der östlichen Bahnlinie |
| E Stadtpark | Nordosten, Park mit Teich |
| F Business-Park | Südwesten, Büro-Campus mit Teich |
| G Altstadt | Süden, Kontorhäuser, Altbauten und Mietshäuser |

Die Karte entsteht wiederholbar mit `node tools/maps/office-city.mjs`; Fotos im Spiel: `node tools/cityshots.mjs`.

## Karteneditor

- Werkzeuge **Start Grün** und **Start Gelb** (dritter und vierter Startpunkt; nur der letzte lässt sich löschen), **Flagge** (Größe und
  Name im Infofeld), **Fabrikhalle** (groß) und **Strommast** (Masten derselben Leitung werden der Reihe nach verbunden; „Neue Leitung“
  beginnt eine weitere).
- Die gewählte Konfliktzone schaltet **Baugebiete in den Ecken / an den Seiten** um. Gestrichelt zeigt der Editor das Quadrat der
  Eroberung und die Grenzen der Baugebiete.
- Haustypen **Wolkenkratzer** (Glas-Wolkenkratzer 2 × 2, Art-déco-Hochhaus 2 × 2, Prisma-Turm 2 × 2, Nadelturm 1 × 1) und
  **Bürogebäude** (Büroriegel 2 × 1, Kontorhaus 2 × 1, Büro-Campus 2 × 2, Bürowürfel 1 × 1, Parkhaus 2 × 1) als eigene Gruppen beim
  Werkzeug Haus. Sie gibt es nur auf Karten aus dem Editor und festen Karten (Zufallskarten bleiben unverändert); Fenster leuchten nachts
  wie bei den anderen Häusern, Foyers und Kronen hell, Spitzen mit rotem Flugwarnlicht. Spielregeln wie jedes Haus der Kartenstadt.
- **„Als feste Karte“** lädt die Karte als JS-Datei für `js/data/maps/` herunter (Rezept: `docs/rezepte/feste-karte.md`).
