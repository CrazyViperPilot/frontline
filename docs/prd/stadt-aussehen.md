# Frontline PRD – Stadt: Aussehen

> Teil des PRD, Abschnitte §15 (Gebäudebilder, Baustellen, Schilder, Karte). Einstieg und Übersicht aller Teile: [PRD.md](../../PRD.md).
> Neue Regeln hier im passenden Abschnitt eintragen, die Version in [docs/changelog.md](../changelog.md).

## 15. Stadt (Teil)

- **Schilder und Farben:** Über jedem Funktionsgebäude steht in 2D und isometrisch ein rundes **Schild** mit Symbol in seiner Farbe: Markt ⚖ gold,
  Werke (BM ⚒, Munition: drei Granaten, Raffinerie ⛽, Stahlwerk: Stahlträger im I-Profil, Kerosin-Raffinerie 🛢), Güterbahnhof 🚉 (Einfuhr),
  Kraftwerk ⚡, Universität 🎓, Rechenzentrum 🖥, Kaserne ⚔, Fabrikhalle 🔧, Heliport 🚁 (Militär oliv),
  Krankenhaus ✚ (rosa; weißes Dach mit rotem Kreuz).
  Es bleibt auf dem Bildschirm fast gleich groß (auch weit herausgezoomt zu finden) und liegt isometrisch über allen Dächern.
  **Wohnen** (privat) trägt ein kleines grünes Schild mit Haus, **Gewerbe** (kommerziell) ein kleines blaues mit Bürohaus.
  Dazu ist das Grundstück unter jedem Gebäude in der Farbe seiner Art getönt und breiter umrandet (Wohnen grün, Gewerbe blau, Markt gold, Militär oliv, Werke erdig);
  Gebäude lassen dafür einen schmalen Rand frei.
  In 2D haben Gewerbe-Dächer Blau statt Grau.
  Kaserne (zwei Blöcke mit Satteldach und Fahne), Fabrikhalle (Halle mit Toren) und Heliport (Landeplatz mit „H“ und Turm) haben eigene Modelle.
  Die Symbole stimmen mit der Werkzeugleiste überein.
- **Aussehen der Wohn- und Gewerbegebäude (1 × 1 und zusammengelegte Grundstücke):** Jedes Stadtgebäude hat je Ausbaustufe eigene 3D-Modelle
  (zeitgenössische Architektur wie in Deutschland und Polen, je drei Farbvarianten):
  - **Wohnen 1 × 1** (vier Bauarten je Stufe, gemischt je Zelle):
    Stufe 1 Einfamilienhaus mit Satteldach und Garage, moderne Bauhaus-Villa mit Gartenpool, Stadthaus/Toskanahaus, Klinker-Siedlungshaus;
    Stufe 2 Doppelhaus mit Walmdach, Sozialbau-Wohnblock (sanierter Plattenbau, vier Geschosse), Mehrfamilien-Stadtvilla mit Staffelgeschoss,
    Gründerzeit-Mietshaus;
    Stufe 3 fünfgeschossiger Wohnblock, sieben­geschossiges Sozialbau-Plattenbau-Hochhaus, Klinker-Wohnturm, Terrassen-Wohnhaus.
  - **Gewerbe 1 × 1** (vier Bauarten je Stufe, gemischt je Zelle):
    Stufe 1 Laden mit Markise und Café-Tischen, Nahversorger-/Bäckerei-Pavillon, modernes Büro-/Praxishaus, Klinker-Bistro;
    Stufe 2 Geschäftshaus mit zwei Läden und Werbetafel, Naturstein-&-Glas-Bürohaus, Boutique-Stadthotel, Klinker-Loft;
    Stufe 3 Bürohochhaus aus Glas, gestuftes Terrassen-Hochhaus, Anthrazit-Glas-&-Stahl-Turm, Naturstein-Finanzturm.
  - **Zusammengelegte Grundstücke (`CITY.plots`, `js/game/city/plots.js`, `js/render3d/townplots3d.js`):**
    Benachbarte unbeschädigte Wohn- oder Gewerbezellen derselben Stufe wachsen deterministisch mit Zufallsstreuung zu größeren Gebäuden zusammen.
    Bei **Gewerbe** u. a. `2 × 1`/`1 × 2` (Ladenzeile, Tankstelle, Geschäftshaus, Bankzentrale),
    `2 × 2` (Supermarkt mit Parkplatz, Autohaus, Bürokomplex mit Innenhof, Stadthotel, Büro-Doppelturm mit Skybridge, Business-Turm),
    `4 × 4` (Einkaufs-/Fachmarktzentrum) und `4 × 8`/`8 × 4` (großes Einkaufszentrum/Galeria mit Glas-Atrium und Parkplatz).
    Bei **Wohnen** `2 × 1`/`1 × 2` (Reihenhaus-Zeile, Doppel-Stadtvillen, Sozialbau-Riegel, großer Plattenbau-Riegel)
    und `2 × 2` (Park-Villa mit Pool, Landhaus-Anwesen, Wohnanlage mit Innenhof, Winkel-Plattenbau, Wohnturm-Ensemble).
    Wohnplätze, Arbeitsplätze, Strombedarf und Steuern entsprechen weiter der Zahl der belegten Zellen;
    als gemeinsames Ziel tragen sie `hp[Stufe] × (Breite × Höhe)^hpExp` Trefferpunkte.
    Wird ein solches Gebäude im Kampf zerstört, stürzen alle seine Zellen gleichzeitig zu Ruinen ein (bewusster Schwachpunkt);
    beim eigenen Räumen einer Einzelzelle trennt sich das Grundstück und die übrigen Zellen bleiben erhalten.
  - **Konfliktzone & Karteneditor (`CITY_HOUSE_STYLES` in `js/game/mapdata.js`, `js/game/map.js`, `js/render3d/maptown3d.js`, `js/editor/editor.js`):**
    Alle zeitgenössischen Wohn-, Gewerbe- und Großgebäude (1 × 1 bis 8 × 4-Einkaufszentrum) sind im Karteneditor gruppiert wählbar.
    Auf Zufallskarten werden sie punktsymmetrisch in moderne Quartiere und bebaute Großblöcke der Konfliktzone eingestreut,
    mit eigenen Besatzungs-HP und Plätzen ab 2 × 2 über `BALANCE.garrison.largeHouse`.
  **Markt** Wochenmarkt mit Ständen um einen Brunnen → Markthalle mit Tonnendach (Kupfer mit Patina), Rundbogenfenstern und Fächerfenster → dazu Uhrturm mit goldener Kugel und Fahne.
  **Rechenzentrum** Datenhalle mit Leuchtband, Lüftern, Notstrom und Zaun → mit Antenne und Rückkühlern → mit gläsernem Leitstand (Band in Teamfarbe), Gittermast und Dieseltanks.
  **Krankenhaus** Klinik mit Fensterbändern, rotem Kreuz und Krankenwagen → drei Geschosse mit gläserner Eingangshalle → vier Geschosse mit Hubschrauber-Landeplatz auf dem Dach.
  **Heliport** Landeplatz mit Randlichtern, Kontrollturm und Windsack → mit Tanklager → mit Hangar.
  **Güterbahnhof** (3 × 3, Paket „Import“): Betonhof mit Hauptgleis quer durch, Stichgleise zu den Seiten, an denen ein Gleis anschließt, Prellbock an geschlossener Seite,
  Bahnsteig mit gelben Kanten und Ladegleis mit Waggons (zwei, ab Stufe 2 drei); Lagerhalle mit Teamstreifen, Stufe 2 Sheddachhalle und Vordach, Stufe 3 Portalkran und Stellwerk.
  **Gleis** (flache Zelle): Schotterbett mit Schienen wie die Gleise der Karte, am Kartenrand führt es hinaus;
  gezeichnet von `drawCityRailTracks` (`js/render/citylayer.js`, Bild `js/render/bigbuild.js`).
  Im Winter liegt in Iso Schnee auf Dächern, Rasen und Bäumen.
  Schild und Rauch sitzen über dem höchsten Punkt des jeweiligen Bilds.
  Damit große Städte auf Handy und Tablet flüssig bleiben, wird jede Variante je Maßstab einmal gemalt und danach nur kopiert (`js/render/spritecache.js`:
  höchstens 6 ms Malen je Bild, was fehlt, kommt in den nächsten Bildern; Speicher begrenzt).
  **Materialfotos** (`js/render/materials.js`, CC0 in `textures/`): Wände aller gemalten Gebäude und Props bekommen Körnung aus einem Foto
  (Ziegel bei rötlich-braunen, Putz bei hellen, sonst Beton), Farbe und Licht bleiben; zu kleine Flächen bleiben glatt.
  Dächer ebenso, in Iso und 2D: geneigte als Dachziegel (dunkle wirken wie Schiefer), Shed- und Tonnendächer Wellblech, graue Flachdächer Kies.
  Großbauten (Kaserne, Fabrikhalle, Güterbahnhof) und Kartenprops auch: Container, Waggons, Tanks und Autos Lack mit Patina,
  Kisten, Paletten, Holzzäune und Bänke Holz, Betonmauern und Leitwände Beton, gerippte Hallen Wellblech; Einheiten bleiben ohne Foto.
  Nur Bild, Spielregeln unverändert.
  Code: `js/render/townhouses.js` (eingehängt in `citylayer.js` und `isobuild.js`).
- **Baustellen und Ruinen (Aussehen):** Eine ausgewiesene Zelle, die noch wächst, ist eine gemalte **Baustelle**; was man sieht, folgt dem Fortschritt in fünf Bauabschnitten (je 20 %):
  Baugrube mit Absteckpflöcken und Bagger → Bodenplatte mit Bewehrung und Betonmischer → Rohbau mit Fensteröffnungen und Gerüst → zweites Geschoss mit Deckenbändern → Dachstuhl mit Richtkranz.
  Ringsum Bauzaun mit Planen in der Zonenfarbe, dazu Baustellen-Toilette, Paletten mit Steinen und Sandhaufen;
  Wohnen mauert mit Kalksandstein, Putz oder Ziegel, Gewerbe und alles andere mit grauen Betonsteinen.
  **Großbauten** (Kraftwerk, Werke, Universität, Kaserne, Fabrikhalle) sind eine große Baustelle über alle ihre Zellen, ab der Bodenplatte mit Turmdrehkran und Baucontainer;
  im großen Rohbau stehen Stützen und ein Treppenkern, der über die Wände ragt.
  **Kaserne und Fabrikhalle** haben einen größeren Rohbau und dazu einen Lagerplatz mit Stahlträgern, Steinpaletten und Lkw; ihr Bauzaun fehlt, damit das Bild klein bleibt.
  Isometrisch für jede Drehung dasselbe Bild, in 2D dieselbe Baustelle von oben, im Winter verschneit; der Boden darunter ist Erde, leicht in der Zonenfarbe getönt.
  Über **eigenen** Baustellen steht ein kleiner (bei Großbauten über der hinteren Ecke des Rohbaus) **Fortschrittsbalken** (dunkle Spur, hell gefüllt;
  ganz rot = kein Straßenanschluss, wächst nicht), nicht beim Gegner.
  **Ruinen** zerstörter Stadtgebäude sind Schutthaufen aus Mauerresten,
  Balken und Trümmern in den Farben des Gebäudes (Wohnen wie ein eingestürztes Wohnhaus, Gewerbe wie eine Halle, sonst wie eine Fabrik; Großbau als ein großer Haufen), staubig statt verkohlt.
  Nur Bild, Spielregeln unverändert (`js/render/citysite.js`, Objekte und Balken in `citylayer.js`, Schutt mit `drawRubble` in `isobuild.js` und `drawWreckRubble` in `fx.js`).
- **Schaden in Stufen (Aussehen, Paket „Zerstörung – Grundlage“):** Stadtgebäude, Häuser der Kartenstadt und Militärgebäude zeigen ihren Schaden
  in drei Stufen (ab 25 %, 50 %, 75 % verlorener Trefferpunkte, `BALANCE.ruin3d.stages`): **1** Einschusslöcher in Gruppen und Rußfahnen über den Fenstern;
  **2** Löcher in Wänden und Dach mit verkohlten Rändern, innen dunkel, Licht fällt durch die Löcher (auch im Schatten);
  **3** großteils verkohlt, Dach weitgehend offen, mit brennenden Fenstern (HDR-Flammen), dichtem Rauch mit Feuerschein und Gefechtslicht.
  Beleuchtete Fenster werden nachts mit jeder Stufe weniger, ab Stufe 3 keine.
  Beim Stufenwechsel quellen Staub und Trümmer (Brocken, Ziegel, glitzerndes Glas) nach Gebäudegröße aus den Öffnungen;
  beim Einsturz (0 Trefferpunkte, Schutt) breitet sich eine Staubwalze am Boden mit kurzem Kamerawackeln aus (`BALANCE.fx3d.ruin`).
  Nur Bild, Spielregeln unverändert (`js/render3d/damage3d.js`, `js/render3d/fx3d.js`).
- **Universität als 3 × 3-Großbau:** Die Universität ist ein Gebäude über **3 × 3 Zellen** (`CITY.size.uni`), Preis **400 Geld je Universität** (nicht je Zelle).
  Im Baumodus antippen: das Quadrat folgt dem Finger und sitzt mittig auf der getippten Zelle;
  passt es dort nicht, rückt es um eine Zelle, sodass die getippte Zelle noch darin liegt (rot = passt nirgends).
  Alle neun Zellen müssen leer, ausweisbar und frei von Hindernissen sein, sonst „Universität braucht 3 × 3 freie Zellen“ (nichts bezahlt).
  Eine Straße an irgendeiner Außenzelle reicht zum Wachsen.
  Sie hat **eine** Stufe, **ein** Ziel (Trefferpunkte 900/1500/2400 = dreifach, Splash trifft sie einmal), Arbeitsplätze und Strombedarf wie bisher eine Uni-Zelle.
  Räumen irgendeiner ihrer Zellen entfernt die ganze Universität; zerstört wird das ganze Quadrat Ruine und wächst nach 30 s neu.
  Die KI setzt sie an eine Straße; findet sie keinen Platz, baut sie in diesem Takt etwas anderes.
  - **Aussehen:** Kuppelbau aus Sandstein mit Kupferkuppel (Patina), Säulenportalen mit Dreiecksgiebel an allen vier Seiten, Rasen und Bäumen im Hof;
    Stufe 2 dazu vier Flügel mit Ziegeldach (Kreuzform) und Laterne mit goldener Kuppel; Stufe 3 Ecktürme mit Schieferdach und Bannern in Teamfarbe, größere Kuppel.
    Fahne in Teamfarbe auf der Spitze.
    Die Anlage ist **vierfach symmetrisch**: isometrisch wird für jede Drehung der Karte dasselbe Bild gezeichnet (die Drehung muss nicht beachtet werden), 2D zeigt sie von oben.
    Code: `js/render/university.js`, Boden (Pflaster, Rasen) in `citylayer.js`.
- **Auf der Karte:** Straßen, Grundstücke und Gebäude sind in 2D und isometrisch zu sehen (Wohnen als Wohnhäuser, Gewerbe als Hallen, Werke als eigene 2 × 2-Anlagen; Größe nach Stufe).
  **Straßen ** sehen je nach Nachbarzellen wie Straßen aus: Asphalt mit Gehweg an den Seiten ohne Anschluss, weiße gestrichelte Mittellinie (gerade, in Kurven gebogen, in Sackgassen bis zur Mitte),
  Kurven mit runder Außenkante, T-Stücke und Kreuzungen frei mit Gehwegecken und Zebrastreifen in den Zellen davor; breite Straßenflächen (2 Zellen und mehr) bleiben ohne Linien.
  Asphalt und Gehwegplatten (auch auf Brücken) sind **Fotos** (CC0, `textures/`), je Jahreszeit umgefärbt:
  Herbst mit Laub, Winter heller mit Schneeflecken, Salz und Reif; bis die Bilder geladen sind, gelten gemalte Muster.
  Fertige Gebäude sind Hindernisse wie Häuser, Straßen und nur ausgewiesene Grundstücke sind begehbar.
  Steht beim Bau eine eigene oder fremde Bodeneinheit auf der Zelle, rückt sie zum nächsten freien Platz; steht ein anderes Gebäude dort, wartet die Zelle.
  Zellen unter und um jede Hauptstadt (64 px Rand, dort erscheinen neue Einheiten) und auf Bäumen, Wasser oder Häusern sind gesperrt;
  auf den gesperrten Zellen um die Hauptstadt liegt ihr Regierungsviertel (nur Bild, §9 „Isometrische Ansicht“).
  Seit v4.83 sind Stadtgebäude beschießbar (siehe „Angriff auf die Stadt“).
