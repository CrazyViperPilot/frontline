# §18 Bildsprache und Art Direction (Frontline 6)

Gehört zum [PRD](../../PRD.md) und zum Plan [frontline6immersion](../superpowers/plans/frontline6immersion.md).
Verbindliche gestalterische Grundlage für die Grafikpakete **GEO**, **BLD**, **MAT**, **FX** und **GRADE**.
Grundprinzip: geerdete, mitteleuropäische Militär- und Stadtoptik (gedämpfte Natur- und Tarnfarben, klare Silhouetten, ehrliche Abnutzung).
Spielbarkeit geht vor Fotorealismus: Einheiten, Teams und Gebäudetypen müssen bis Zoom 0,5 in jeder Stimmung auf einen Blick lesbar bleiben.

## 1. Referenzszene (erweitert aus BAS)

Alle Vorher/Nachher-Abnahmen nutzen dieselbe reproduzierbare Referenzszene aus der [Baseline §2](../superpowers/plans/frontline6immersion-baseline.md).
Aufruf über `openGame` aus `tools/smoke.mjs` mit `?debug=1&seed=7&detail=high&shake=0` plus Wetter und Stimmung.
Die Kamera wird über `window.__frontline.session().camera` (`x`, `y`, `zoom`) gesetzt, die Schleife für das Foto pausiert.

- **Basis Blau:** `(850, 10355)` bei Zoom `0,5` / `1` / `2` (Regierungsviertel, Fabrik, Werkstatt, Kaserne, Lager, Panzer, IFV, Infanterie, Wiese).
- **Kartenmitte (Stadt):** `(5536, 5536)` bei Zoom `0,5` / `1` / `2` (Hot Zone, Bahnstrecke mit Zug, Parks, Wohn-, Gewerbe- und Industriehäuser, Straßen).
- **Gefecht (neu in ART):** Kartenmitte `(5536, 5536)` bei Zoom `1` und `2` (Tag, Abend, Nacht).
  Aufbau deterministisch: je Team Blau und Rot 3 `tank`, 1 `ifv` (`x ± 160..195`), 6 `rifleman`, 2 `at` (`x ± 115..135`), Befehl `attackMove` auf Mitte.
  Zwei naheliegende Häuser werden auf `15 %` (Stufe 3, Brand) und `45 %` HP (Stufe 2, Einschläge) gesetzt; dann genau 120 Schritte (`6,0 s`, `dt = 0,05`) rechnen.
- **Einheitenschau:** `node tools/unitpreview.mjs tank f16 …` im selben 3D-Renderer für alle vier Teams und Spielgröße.

### Kuratierte Referenz- und Sollbilder (`frontline6immersion-references/`)

Ergänzt die 12 BAS-Vorher-Fotos im selben Ordner (zusammen 22 JPEG, 3,14 MB; jedes Bild unter 300 KB, Ordner damals unter 5 MB; Grenze seit 2026-12-13 10 MB, Entscheidung Daniel).

| Datei | Wetter / Stimmung | Ausschnitt und Zoom | Zweck (Vorher/Nachher, Bereich) |
|---|---|---|---|
| [art-seed7-tag-basis-z2.jpg](../superpowers/plans/frontline6immersion-references/art-seed7-tag-basis-z2.jpg) | summer, clear / day | Basis `(850, 10355)`, Z 2 | Nahreferenz Boden, Gras, Kugelbäume, Panzer, Infanterie |
| [art-seed7-tag-mitte-z2.jpg](../superpowers/plans/frontline6immersion-references/art-seed7-tag-mitte-z2.jpg) | summer, clear / day | Mitte `(5536, 5536)`, Z 2 | Nahreferenz Straße, Park, Bäume, Ziegel-/Putzfassaden |
| [art-seed7-tag-gefecht-z1.jpg](../superpowers/plans/frontline6immersion-references/art-seed7-tag-gefecht-z1.jpg) | summer, clear / day | Gefecht Mitte, Z 1 | Gefecht Tag (Licht-Basis), Brandhaus, Panzer Blau vs. Rot |
| [art-seed7-tag-gefecht-z2.jpg](../superpowers/plans/frontline6immersion-references/art-seed7-tag-gefecht-z2.jpg) | summer, clear / day | Gefecht Mitte, Z 2 | Nahreferenz Gefecht, Brand, Teamlack, fehlende Kampfspuren |
| [art-seed7-nacht-basis-z1-soll.jpg](../superpowers/plans/frontline6immersion-references/art-seed7-nacht-basis-z1-soll.jpg) | summer, clear / night | Basis `(850, 10355)`, Z 1 | **Sollbild Licht-Basis** gegen BAS `seed7-nacht-basis-z1.jpg` |
| [art-seed7-nacht-mitte-z0.5-soll.jpg](../superpowers/plans/frontline6immersion-references/art-seed7-nacht-mitte-z0.5-soll.jpg) | summer, clear / night | Mitte `(5536, 5536)`, Z 0,5 | **Sollbild Licht-Basis** gegen BAS `seed7-nacht-mitte-z0.5.jpg` |
| [art-seed7-nacht-gefecht-z1-soll.jpg](../superpowers/plans/frontline6immersion-references/art-seed7-nacht-gefecht-z1-soll.jpg) | summer, clear / night | Gefecht Mitte, Z 1 | **Sollbild Licht-Basis** Nachtgefecht, Einheiten und Brand lesbar |
| [art-seed7-abend-mitte-z0.5-soll.jpg](../superpowers/plans/frontline6immersion-references/art-seed7-abend-mitte-z0.5-soll.jpg) | autumn, clear / evening | Mitte `(5536, 5536)`, Z 0,5 | **Sollbild Licht-Basis** gegen BAS `seed7-abend-mitte-z0.5.jpg` |
| [art-seed7-schnee-basis-z2.jpg](../superpowers/plans/frontline6immersion-references/art-seed7-schnee-basis-z2.jpg) | winter, snow / day | Basis `(850, 10355)`, Z 2 | Beleg grüne Rasenstreifen, Sommer-Kugelbäume, Schneekörnung |
| [art-ref-panzer-f16.jpg](../superpowers/plans/frontline6immersion-references/art-ref-panzer-f16.jpg) | 3D-Vorschau (`unitpreview`) | `tank` & `f16`, 4 Teams | **Qualitätsreferenz** Form, Proportion, Material und Markierung |

## 2. Ehrliche Fotobewertung (Ist-Stand)

Je Bereich die drei auffälligsten Schwächen mit genauem Bildausschnitt als Arbeitsgrundlage für die Folgepakete.

### Boden (GEO)
1. **Grüne Rasenstreifen im Winter:** In `seed7-schnee-basis-z1.jpg` und `art-seed7-schnee-basis-z2.jpg` (links hinter der Fabrikverwaltung und um die Kaserne) bleiben Rasenflächen knallgrün.
   Ursache: fehlende Winterfarbe in `bigplan.js` (Kaserne `#8ea364`, Fabrik `#86a05e`) sowie feste Grüntöne in `citylayer.js` (Universität `#76a65a`, Lichtungen `#6b7442`).
2. **Harte Grundstückskanten und verwaschene Nah-Wiese:** In `art-seed7-tag-basis-z2.jpg` (Mitte) stößt der helle Rechteckrasen des Regierungsviertels messerscharf an dunkle Wildwiese.
   Wo 3D-Gras aussetzt (um die Infanterie unten Mitte), wirkt die Bodentextur wie verschmierte olivbraune Wolken ohne Feinzeichnung.
3. **Körniger „Beton“-Schnee und glatter Einheitsasphalt:** In `art-seed7-schnee-basis-z2.jpg` (rechts) erzeugt die Sommer-Grasbüschel-Bumpmap im Schnee graues Grieseln statt glatter Verwehungen.
   In `art-seed7-tag-mitte-z2.jpg` sind Straßenflächen eintönig graubraun ohne Fahrspuren, Risse, Randsteinschmutz oder Übergang zum Bankett.

### Vegetation (GEO / BLD)
1. **Kugel-Lollipop-Bäume auf Grundstücken:** In `art-seed7-tag-basis-z2.jpg` und `art-seed7-schnee-basis-z2.jpg` (Regierungsviertel) wirken die Baukasten-Kugelbäume wie Plastik-Stecknadeln.
   Im Winter behalten sie grüne Kronen mit weißer Kappe, direkt neben dem kahlen 3D-Laubbaum links an der Fabrik.
2. **Nackter Stammfuß ohne Übergang:** In `art-seed7-tag-mitte-z2.jpg` (Park um die Bahn) stecken Baumstämme und Fichtenkegel unvermittelt im Rasen ohne Wurzelansatz, Unterholz oder Falllaub.
3. **Sichtbare Graskanten im Nahzoom:** In `art-seed7-tag-basis-z2.jpg` und `art-seed7-tag-gefecht-z2.jpg` bricht das 3D-Gras (`grass3d.js`) an Raster- und Wegkanten abrupt ab.
   Einheitlich kurze Halmbüschel wirken bei Zoom 2 eher wie grünes Rauschen als wie unregelmäßige Gras- und Krautgruppen.

### Gebäude und Stadt (BLD)
1. **Sterile, ungealterte Fassaden und Dächer:** In `art-seed7-tag-mitte-z2.jpg` (Ziegelhaus links, Lagerhalle unten rechts) und `art-seed7-tag-basis-z2.jpg` (Fabrik) fehlen
   Sockelschmutz und Dachpatina.
   Fenster liegen teils wie flache, sich wiederholende Aufkleber auf ungegliederten Kastenwänden.
2. **Künstlicher Modellbahn-Rasen:** In `art-seed7-tag-basis-z2.jpg` und `seed7-tag-mitte-z1.jpg` leuchten Grundstücksrasen (`#86b35c`/`#92bd67`) zu hell und regelmäßig gestreift gegen
   die Naturwiese.
3. **Wiederholte Dachsilhouetten bei Zoom 0,5:** In `seed7-tag-mitte-z0.5.jpg` verschmelzen Lagerhallen, Gewerbe und Wohnhäuser in ähnlichen Graubraun- und Rosttönen.
   Ohne Dachvariation (Farbton, Aufbauten, Alterung) trennen sich Gebäudeklassen aus der Distanz erst auf den zweiten Blick.

### Einheiten (MAT)
1. **Vollflächige Spielzeug-Teamfarben (vor allem Grün und Rot):** In `art-ref-panzer-f16.jpg` und `art-seed7-tag-gefecht-z2.jpg` sind rote Panzer ziegelrot-braun und grüne Panzer
   giftgrün lackiert.
   Grün verschwindet auf Sommerwiese; bei Rot-Grün-Schwäche fallen Rot (`#e5484d`) und Grün (`#3fb950`) fast zusammen (gemessener Machado-Abstand nur `0,117`).
2. **Infanterie als knallblaue Spielfiguren:** In `art-seed7-tag-basis-z2.jpg` (unten Mitte) wirken die 22 Schützen durch blaue Westen und Helme in starrem Raster wie einfarbige Spielfiguren.
3. **Zu sauberer Lack ohne Bodenabnutzung:** In `art-seed7-tag-gefecht-z2.jpg` (Panzer neben dem Zug) zeigen Ketten und Unterwanne keinerlei Staub, Schlamm oder Kantenabrieb trotz Geländefahrt.

### Effekte (FX)
1. **Dünner, kurzer Brandrauch am Tag:** In `art-seed7-tag-gefecht-z1.jpg` (brennendes Haus links) steigt über einem lichterloh brennenden Stufe-3-Haus nur ein blasser, kurzer Schleier auf.
2. **Harte dreieckige Flammenzungen:** In `art-seed7-tag-gefecht-z2.jpg` (Haus links) wirken Fensterflammen wie scharfkantige orange Dreiecke ohne dunklen Rußkragen und weichen Glutkern.
3. **Kaum bleibende Gefechtsspuren am Boden:** In `art-seed7-tag-gefecht-z2.jpg` haben 16 Soldaten und 8 Panzer 6 Sekunden gekämpft, doch Park und Straße zeigen kaum Rußringe,
   Staubdunst oder Kettennarben.

### Licht und Nachbearbeitung (ART / GRADE)
1. **Nacht zuvor zu dunkel für Einheiten:** In BAS `seed7-nacht-basis-z1.jpg` und dem Vorher-Nachtgefecht verschwanden rote und blaue Panzer im blauschwarzen Nebel (`fog.night.max =
   0,60`, `vig = 0,28`).
   *Behoben in ART-Licht-Basis* (siehe §6; Sollbilder `art-seed7-nacht-*-soll.jpg`).
2. **Abgedunkeltes, unscharfes unteres und oberes Bilddrittel:** In BAS `seed7-abend-mitte-z0.5.jpg` und `seed7-tag-mitte-z0.5.jpg` verschmierten Tilt-Shift (`radius = 4,5`) und starke
   Vignette die Ränder.
   *Tilt-Shift und Vignette in ART entschärft*; der zusätzliche dunkle HUD-Verlauf `.bottom` in `css/style.css` bleibt UI-Sache (GRP/ZOOM).
3. **Abendrot verschluckt Teamfarben:** In BAS `seed7-abend-basis-z1.jpg` färbte starkes Orange (`mult [255,214,178]`, `glow 0,26`) blaue Panzer grau und rote Panzer braun.
   *In ART gemildert*; Feinschliff über alle Detailstufen (inkl. „Niedrig“ ohne Post) übernimmt GRADE.
   *In GRADE umgesetzt* (siehe §6 und [GRADE-Vergleich](../superpowers/plans/frontline6immersion-references/grade-pruefnachweis.md)):
   Abendrot und Mondlicht tragen weniger Farbstich, Gefechtslicht-Flecken brennen nicht mehr aus.

### Gelungene Referenz: Kampfpanzer (`tank`) und F-16 (`f16`)

Siehe [art-ref-panzer-f16.jpg](../superpowers/plans/frontline6immersion-references/art-ref-panzer-f16.jpg) sowie die Panzer in `art-seed7-tag-basis-z2.jpg`.
Beide Modelle werden **nicht** ersetzt, sondern setzen den Maßstab für MAT:

- **Kampfpanzer (`js/render/units/armor.js`):**
  - *Unverwechselbare Silhouette:* flache, breite Wanne mit abgeschrägtem Bug, angewinkelter Mehrfacetten-Turm (`loft`), langes 120-mm-Rohr mit Rauchabsauger, Staukorb und Seitenschürzen.
  - *Tonwert-Staffelung:* klares Zusammenspiel aus Grundkörper (`body`), hellem Turmdach (`light`), dunklem Motordeck/Luken/Staukorb (`dark`) und gebrochenen Tarnflecken (`camo`).
  - *Werkstoff-Kontraste:* dunkles Waffenmetall (`GUN`), graue Optiken/Gitter (`METAL`), glänzendes Optikglas (`GLASS`) und olive Ladung im Staukorb trennen Baugruppen schon bei Zoom 1.
- **F-16 (`js/render/units/jets.js`):**
  - *Realistische, entsättigte Grundfarbe:* Rumpf und Flügel nutzen `mix(P.air, '#9aa3a8', 0.5)` – echtes Flugzeug-Grau mit nur leichtem Teamstich statt Spielzeug-Vollfarbe.
  - *Vorbildliche Teammarkierung:* klare Staffelstreifen in `P.mark` ausschließlich an Flügelspitzen und Seitenleitwerk-Kopf; lesbar ohne den Realismus des Jets zu zerstören.
  - *Präzise Detailhierarchie:* spitzes dunkles Radom, glänzende Tropfenkanzel (`GLASS`), Baucheinlauf, Außenlasten (AGM/AIM) mit eigenem Material und realistisches Fahrwerk am Boden.

## 3. Verbindliche Farbpalette (Hex)

Alle Werte sind Ziel-Grundfarben im sRGB-Raum **vor** Lichtstimmung und Nachbearbeitung.
Regel: Natur- und Bauflächen bleiben unter 38 % Sättigung; hohe Sättigung ist **ausschließlich** für Teammarkierungen, Gefechtsfeuer und HUD reserviert.

### Gelände (GEO)

| Fläche | Sommer | Herbst | Winter | Hinweis |
|---|---|---|---|---|
| Wiese Grundton | `#586942` | `#746c44` | `#cfd7df` | gedämpftes Oliv, nie knalliges Rasengrün |
| Wiese satt / Senke | `#465934` | `#5d5c38` | `#c1ccd6` | feuchte Stellen, Übergang zu Bäumen |
| Wiese trocken / Kuppe | `#77764b` | `#8f7b4c` | `#dde3e9` | sonnige Kuppen, trockene Flecken |
| Erde / Acker / Bankett | `#635643` | `#5b4e3c` | `#b8bec4` | weicher Saum zwischen Wiese und Weg |
| Fels (Schatten → Licht) | `#585550` – `#948e82` | `#585550` – `#948e82` | `#6c737c` – `#d2dae2` | Schichtbänke mit warmem Ockerstich `#9b8c74` |
| Ufer / Kies / Sand | `#998c68` | `#8f8262` | `#ccd4dc` | feuchter Saum 15 % dunkler am Wasser |
| Wasser (flach → tief) | `#4c8280` – `#17334d` | `#467274` – `#162d44` | `#527c88` – `#182f46` | Eisrand Winter `#ccdce6` |
| Asphalt / Hauptstraße | `#4e5252` | `#4b4e4e` | `#63696e` | abgenutzt `#5f6260`, Fahrspur `#434646` |
| Schotter / Feldweg | `#8c816d` | `#827662` | `#c5cbd1` | unregelmäßiger Rand, keine harte Linie |

### Gebäude und Stadt (BLD)

| Werkstoff | Hex-Bereich | Winter-Regel | Einsatz |
|---|---|---|---|
| Wohnputz warm / hell | `#ddd4c2`, `#cfc2ab`, `#c7cbc9` | Wand unverändert, Sockel leicht dunkler | Wohnen 1–3, Kartenstadt |
| Klinker / Ziegelwand | `#8f5140`, `#7c483b`, `#9b624b` | Wand unverändert, Fugen sichtbar | Altbau, Klinker-Stile, Kaserne |
| Beton / Industrie | `#9a9b96`, `#848784`, `#6d7174` | horizontale Flächen 72 % Schnee `#e2e8f0` | Fabrik, Werke, Bunker, Lager |
| Ziegeldach / Schiefer | `#964a38`, `#784b3a`, `#4c545c` | Schneedecke `#e2e8f0` (First/Windkante dünner) | Wohnen, Kaserne, Kartenstadt |
| Blechdach / Flachdach | `#7b8388`, `#6a7074`, `#85837c` | Schneedecke `#e2e8f0`, Technik/Kanten frei | Werke, Hallen, Gewerbe |
| Fenster Tag / Nacht | `#365068` (Tag) / `#ffbe6e` (Nacht) | kein Schnee (`snow: false`), Glasglanz | alle Gebäude (`BALANCE.lights3d.windowColor`) |
| Grundstücksrasen | `#6a854b` / `#738d53` (max. +8 % hell) | **zwingend Schnee** `#d8e0e6` (wie Gelände) | nie knallgrün im Winter (`bigplan.js`, `citylayer.js`) |

### Einheiten-Grundtöne und Werkstoffe (MAT)

Vorbild F-16: Militärfahrzeuge tragen eine **gedämpfte, realistische Grundtarnung** mit nur dezenter Team-Temperatur statt Vollflächen-Signalfarbe.

| Rolle / Werkstoff | Hex-Wert | Glanzklasse (`BALANCE.gloss3d.classes`) | Einsatz |
|---|---|---|---|
| Fahrzeug-Grundton Blau | `#5b6a78` (dunkel `#3f4b57`, hell `#758594`) | `paint` | NATO-Blaugrau (Wanne, Turm) |
| Fahrzeug-Grundton Rot | `#695c55` (dunkel `#4a403b`, hell `#83756c`) | `paint` | Warmes Erd-Anthrazit (kein Ziegelrot!) |
| Fahrzeug-Grundton Grün | `#546458` (dunkel `#3b473e`, hell `#6d7f71`) | `paint` | Gedämpftes Feldgrau-Oliv (kein Giftgrün!) |
| Fahrzeug-Grundton Gelb | `#867c64` (dunkel `#625a47`, hell `#a1967c`) | `paint` | Sand-Wüstentarn (hellster Rumpfton) |
| Luftfahrzeuge (alle Teams) | `#848d94` + 20 % Teamstich | `paint` | wie F-16: graue Zelle, Team nur an Markern |
| Ketten / Laufwerk | `#2a2c2e` + Bodenschmutz `#5a5042` | `metal` (unten matt) | Ketten, Laufrollen, Schürzenunterkante |
| Waffenrohr / Beschläge | `#2e3235` / `#41464a` | `metal` | Rohre, MGs, Luken, Antennen, Düsen |
| Glas / Kanzeln / Optiken | `#48647a` (F-22 `#977c3f`) | `glass` | Kanzeln, Periskope, Scheiben |
| Reifen / Planen / Uniform | `#2b2d2f` / `#555e44` / `#5c5a52` | `matte` | Räder, LKW-Planen, Soldaten-Tarnanzug |

## 4. Teammarkierungen (4 Teams, Zoom 0,5, Rot-Grün-Schwäche)

Die heutigen Farben (`BALANCE.teamColors`: `#3d8bfd`, `#e5484d`, `#3fb950`, `#e3b341`) brechen bei Rot-Grün-Schwäche ein:
Nach Machado-Simulation (Stärke 1,0) fällt der Abstand Rot–Grün bei Deuteranopie auf `0,117` und Grün–Gelb bei Protanopie auf `0,102`.

Verbindliche **Ziel-Teamfarben** (für MAT, HUD, Minimap und ZOOM; Umsetzung im Code in MAT):

| Team | Ziel-Hex | Leuchtdichte `Y` | Form-Code (Zoom 0,5 / Symbol / Marker) | Wirkung Deuteranopie | Wirkung Protanopie |
|---|---|---|---|---|---|
| **Blau** (0) | `#3b82f6` | `0,235` | **Dreieck / Einzelbalken** (`▲`, 1 Querstreifen) | klares Mittelblau | klares Mittelblau |
| **Rot** (1) | `#c9362c` | `0,152` | **Raute / Doppelstreifen** (`◆`, 2 parallele Balken) | dunkles warmes Braun | dunkles Braun-Grau |
| **Grün** (2) | `#1ea886` | `0,300` | **Quadrat / Kreuz** (`■`, Block/Winkel) | helles kühles Türkis-Grau | helles kühles Grau-Türkis |
| **Gelb** (3) | `#f0c946` | `0,607` | **Kreis / Punkt** (`●`, heller Ring/Block) | sehr helles Goldgelb | sehr helles Hellgelb |

**Gemessene Trennschärfe (minimaler euklidischer sRGB-Abstand zwischen allen 6 Paaren):**
- Normal: `0,478` (heute `0,422`, +13 %).
- Deuteranopie: `0,400` (heute `0,117`, **3,4× besser**).
- Protanopie: `0,429` (heute `0,102`, **4,2× besser**).

**Verbindliche Einsatzregeln:**
1. **Dunkler Kontrastrand:** Jedes Team-Abzeichen, Symbol bei Zoom 0,5 (`drawUnitSymbol`) und taktische Fahrzeug-Markierung liegt auf oder neben einem dunklen Rahmen `#14181c` (mind. 1 px).
2. **Flächenregel am 3D-Modell:** Maximal 10–18 % der sichtbaren Oberseite tragen `P.mark` (Turm-Erkennungsplatte, Flügelspitzen, Seitenleitwerk, Motorhauben-Balken, Fahne).
   Der Rest bleibt realistische Tarnfarbe (§3); Ausnahme sind Ausstellungsstücke (`SHOWROOM` sandfarben).
3. **Infanterie:** Soldaten tragen eine gedeckte Tarnuniform (`#5a6148` bzw. Winter `#cfd5da`) mit klarem Schulter-/Helmband in Teamfarbe plus dunklem Kontrast – keine einfarbigen
   blauen/roten Spielfiguren.
4. **Form vor Farbe bei Zoom 0,5:** Ab Detailstufe Symbol und auf der Lagekarte (ZOOM) tragen die vier Teams zwingend die Form-Codes (`▲`, `◆`, `■`, `●`), sodass die Zuordnung auch rein
   grau eindeutig bleibt.

## 5. Materialregeln (Glanz und Abnutzung)

Alle 3D-Shader nutzen die Klassen in `BALANCE.gloss3d.classes` (`shade3d.js`). Neue Klassen dürfen nur hinten angefügt werden.

| Klasse | `gloss` / `metal` | Verbindlicher Einsatz | Abnutzungs- und Winterregel |
|---|---|---|---|
| `matte` | `0,00 / 0,00` | Boden, Stoff, Reifen, Uniform, Rauch, Erde | Schmutz/Ruß ohne Glanz |
| `plaster` | `0,05 / 0,00` | Putz, Beton, Gehwege | Sockel 0–15 % Höhe um 15–22 % abgedunkelt (`ao`/Schmutz) |
| `brick` | `0,10 / 0,00` | Ziegel, Klinker, Dachziegel | Fugen- und Wettervariation, First/Traufe abgesetzt |
| `leaves` | `0,25 / 0,00` | Baumkronen, Büsche | im Winter unter Schnee auf `matte` gedämpft |
| `paint` | `0,45 / 0,00` | Fahrzeuglack, Flugzeugrumpf, Container | Lackfoto (`armor`/`paint`) + Staub/Schlamm in unteren 25 % |
| `sheet` | `0,55 / 0,50` | Wellblech, Hallendächer, Kräne | leichte Dachflecken/Rostspuren, im Winter schneegedämpft |
| `metal` | `0,70 / 1,00` | Kanonenrohre, Ketten, Felgen, Düsen | scharfer Sonnenglanz, bei Ketten durch Staub gebrochen |
| `wet` / `puddle` | `0,85` / `0,97`, `0` | nasser Asphalt, Regenpfützen | nur bei Regen (`uWet > 0`), spiegelt Himmel und Gefechtslicht |
| `glass` | `0,95 / 0,00` | Fenster, Kanzeln, Optiken | Himmelsspiegelung stark; beleuchtete Nachtfenster kaum |

## 6. Licht- und Tonkurven-Basis (in ART festgelegt)

Festgelegt in `js/render3d/post3d.js`, `js/render/mood.js` (`MOODS`) und `js/data/balance.js` (`BALANCE.post3d`, `BALANCE.gloss3d`, `BALANCE.shadows3d`, `BALANCE.lights3d`),
damit **GEO, BLD, MAT und FX** unter dem endgültigen Licht abgestimmt werden.
`js/render3d/sun3d.js` und `js/render3d/lights3d.js` wurden geprüft: ihre Shader- und Schattenlogik bleibt unverändert, abgestimmt wurden nur die Datenwerte und der stimmungsabhängige
Kontrast in `post3d.js`.

### Verbindliche Werte je Stimmung

| Parameter | Morgen | Tag | Abend | Nacht | Quelle |
|---|---|---|---|---|---|
| `MOODS.*.mult` | `[255, 242, 234]` | `[255, 255, 255]` | `[255, 230, 205]` | `[188, 200, 238]` | `js/render/mood.js` |
| `MOODS.*.glow` (Stärke) | `0,18` | `0,05` | `0,20` | `0,14` | `js/render/mood.js` |
| `MOODS.*.vig` (Rand) | `0,09` | `0,06` | `0,13` | `0,15` | `js/render/mood.js` |
| `post3d.mood.*.hazeK` | `0,34` | `0,28` | `0,30` | `0,28` | `BALANCE.post3d.mood` |
| `post3d.mood.*.sat` / `warm` | `1,03` / `+0,03` | `1,02` / `+0,02` | `1,10` / `+0,03` | `1,08` / `0` | `BALANCE.post3d.mood` |
| `post3d.mood.*.contrast` | `0,16` | `0,18` | `0,16` | `0,10` | `BALANCE.post3d.mood` |
| `post3d.fog.mood` (`k` / `max`) | `0,045` / `0,45` | `0,010` / `0,30` | `0,026` / `0,40` | `0,028` / `0,38` | `BALANCE.post3d.fog` |
| `shadows3d.opacity` | `0,35` | `0,40` | `0,34` | `0,16` | `BALANCE.shadows3d.opacity` |
| `lights3d.elev` / `flash.mood` | `0,42` / `0,55` | `0,62` / `0,35` | `0,38` / `0,85` | `0,62` / `1,00` | `BALANCE.lights3d` |
| `gloss3d.sun` | `[255, 222, 190]` | `[255, 248, 235]` | `[255, 190, 130]` | `[72, 88, 124]` | `BALANCE.gloss3d.sun` |

- **Tonkurve (`BALANCE.post3d.hdr`):** `knee: 0,95`, `whiten: 0,25` bleiben verbindliche Basis (Schnee verliert unter 1 Farbstufe, Feuerkerne und Laternen > 1 laufen weich Richtung Weißgelb).
- **Bloom (`BALANCE.post3d.bloom`):** `k: 0,6`, `threshold: 1`, `knee: 0,5` bleibt; nur echte Lichtquellen (`BALANCE.post3d.emit`) gehen über 1.
- **Tilt-Shift (`BALANCE.post3d.dof`):** `band: 0,32`, `reach: 0,38`, `radius: 2,6`, `zoomFar: 0,6`, `zoomNear: 1,6`, `min: 0,05` – entschärft die starke Randunschärfe im unteren und
  oberen Bilddrittel.
- **Gefechtslicht als Bodenfleck (`BALANCE.lights3d.flash.spotK`, GRADE):** `0,65` – Mündungsfeuer, Explosionen und Brände, die nicht als 3D-Punktlicht laufen (auf Detailstufe „Niedrig“ alle),
  addieren ohne Tonkurve direkt auf 8 Bit und brannten bei Abendrot zu gelben Scheiben aus; mit `0,65` bleiben Einheiten im Schein sichtbar.
- **Leistung (`bench3d`):** Vorher und nachher exakt zahlengleich über alle 5 Szenen und Zoomstufen (0 zusätzliche Draw-Calls, 0 zusätzliche Dreiecke, Detailstufe „Niedrig“ unberührt).

## 7. Prüfbare Abnahmeziele für die Folgepakete

Für **alle** Grafikpakete gilt das Basisbudget aus [Baseline §6](../superpowers/plans/frontline6immersion-baseline.md):
- `test/golden.test.js`, `npm run metrics` und `npm run econ` bleiben **exakt zahlengleich**.
- `bench3d` gegen BAS §2 (je Szene/Zoom): Draw und Schatten-Draw höchstens **+10 %**, Dreiecke und S-Drei höchstens **+15 %**, Geometriespeicher (MB) höchstens **+15 %**, Upl/B
  höchstens **+5 absolut**.
- Detailstufe „Niedrig“ darf nicht teurer werden als in BAS; Zufall im Bild nur über feste Lage-Hashes (nie `Math.random()`).

### GEO – Terrain und Landschaft (`ground3d.js`, `grass3d.js`, `nature3d.js`)
1. **Winter ohne grüne Inseln:** Auf `art-seed7-schnee-basis-z2.jpg` und `seed7-schnee-basis-z1.jpg` zeigen weder Kaserne, Fabrik, Universität noch Lichtungen unverschneite grüne
   Rasenstreifen (`bigplan.js`/`citylayer.js`-Übergabe mit BLD abstimmen).
2. **Mehrfarbige Wiese ohne Kachelmuster und weicher Schnee:** Wiese bei Zoom 1 und 2 (`art-seed7-tag-basis-z2.jpg`) zeigt mindestens zwei klar lesbare natürliche Farbtöne
   (saftig/trocken/Bankett) ohne erkennbare Wiederholungskachel; Schnee bei Zoom 2 verliert das graue Gras-Grieseln zugunsten weicher Verwehungen.
3. **Saubere Übergänge Wiese / Weg / Baumfuß:** Straßenränder (`ways3d.js`), Grundstückskanten und Baumfüße (`art-seed7-tag-mitte-z2.jpg`) erhalten sichtbare Bankette/Saumübergänge
   statt messerscharfer Rechteckkanten; 3D-Gras blendet an Rändern weich statt rasterhart aus.
4. **Budget:** `seed7-mitte` Z 1 ≤ 111 Draw / ≤ 411 k Tris, Z 0,5 ≤ 173 Draw / ≤ 883 k Tris; `wald` Z 1 ≤ 38 Draw / ≤ 559 k Tris, Z 0,5 ≤ 96 Draw / ≤ 588 k Tris; `winter-bruecke` Upl/B
   ≤ 13 (Z 0,5).

### BLD – Gebäude und Stadt (`townstyles3d.js`, `town3d.js`, `bigbuild3d.js`)

Im BLD-Stand betonen dunkle Traufen und helle Firste die Dachform. Die Gartenkronen erhalten im Winter mattes, entsättigtes Laub
und Schnee auf den Oberseiten. Gebäude behalten ihre vorhandenen Typen und Varianten. [Bildvergleich und Messwerte](../superpowers/plans/frontline6immersion-references/bld-pruefnachweis.md)

1. **Fassadenalterung und Sockelschmutz:** In `art-seed7-tag-mitte-z2.jpg` und `art-seed7-tag-basis-z2.jpg` zeigen Wohn-, Gewerbe- und Industriefassaden abgedunkelte Sockelzonen,
   leichte Putz-/Ziegelvariation und weniger sterile Fensterreihen.
2. **Dachvariation und Typ-Lesbarkeit bei Zoom 0,5:** In `seed7-tag-mitte-z0.5.jpg` sind Wohnen (warme Ziegel-/Schieferdächer), Gewerbe (Flach-/Glasdächer mit Aufbauten), Werke/Hallen
   (Blech-/Sheddächer mit Schloten) und Lager/Fliegerhorst anhand beschrifteter Abnahmefotos sofort trennbar.
3. **Natürliche Grundstücke und Winter-Bäume:** Rasenflächen auf Stadtgrundstücken folgen der Palette `#6a854b`/`#738d53` (Sommer) bzw. `#d8e0e6` (Winter); Garten-Kugelbäume verlieren
   im Winter ihr Sommergrün oder nutzen wintertaugliche Kronen (`art-seed7-schnee-basis-z2.jpg`).
4. **Budget:** `seed3-kartenstadt` Z 1 ≤ 97 Draw / ≤ 490 k Tris, Z 0,5 ≤ 148 Draw / ≤ 834 k Tris; `seed7-mitte` Z 0,5 ≤ 173 Draw / ≤ 883 k Tris / ≤ 30,1 MB; Fernformen (`coarse`) und
   Schattenwerfer (`CAST`) mitziehen.

### MAT – Einheiten und Materialien (`units3d.js`, `shade3d.js`, `solids3d.js`, `unitpaint.js`)
*Umgesetzt im Paket MAT (Beschreibung: [Einheiten, §„Teams“](einheiten.md), Test `test/mat.test.js`); `shade3d.js` blieb unverändert, der Schmutz liegt im Einheiten-Shader (`units3d.js`).*
1. **Natürliche Tarnung nach F-16-/Panzer-Vorbild:** Alle Bodenfahrzeuge nutzen gedämpfte Militär-Grundtöne aus §3 statt Vollflächen-Teamfarbe; `tank` und `f16` behalten ihre Geometrie
   unverändert (nur Lack/Marker angleichen).
2. **4-Team-Lesbarkeit und Rot-Grün-Schwäche:** Blau `#3b82f6`, Rot `#c9362c`, Grün `#1ea886`, Gelb `#f0c946` plus Form-Codes (`▲`, `◆`, `■`, `●`) und dunkler Rand `#14181c`;
   Abnahmefoto mit allen 4 Teams auf Sommerwiese, Schnee und bei Nacht (Zoom 0,5 und 1) sowie Rot-Grün-Prüfung.
3. **Infanterie und Bodenabnutzung:** Soldaten tragen gedeckte Uniform mit klarem Team-Schulter-/Helmmarker statt einfarbiger Spielfigur (`art-seed7-tag-basis-z2.jpg`); Fahrzeuge
   erhalten sichtbare Schmutz-/Staubabdunklung an Ketten und Unterwanne (`art-seed7-tag-gefecht-z2.jpg`).
4. **Budget und Instancing:** Instancing über alle Teams bleibt erhalten; `stress` Z 1 ≤ 120 Draw / ≤ 565 k Tris / ≤ 20,7 MB / Upl/B ≤ 29, Z 0,5 ≤ 170 Draw / ≤ 912 k Tris; Änderungen an
   `shade3d.js` im Fortschrittsprotokoll ankündigen.

### FX – Gefechtsatmosphäre (`fx3d.js`, `tracks3d.js`)
1. **Dichter, gerichteter Brand- und Gefechtsrauch:** In `art-seed7-tag-gefecht-z1.jpg` und `art-seed7-tag-gefecht-z2.jpg` erzeugt ein brennendes Stufe-3-Haus eine klar lesbare,
   sonnenbeleuchtete Rauchsäule statt blassem Schleier; Flammen erhalten weichen Kern und Rußkragen.
2. **Sichtbare Kampfspuren und Bodenstaub:** Nach einem 6-s-Panzergefecht (`art-seed7-tag-gefecht-z2.jpg`) bleiben Ruß-/Kraterränder, Staubaufwirbelungen und Kettenspuren deutlich
   sichtbar, ohne Einheiten-Silhouetten zu verdecken.
3. **Stabile Teilchenzahl im langen Lauf:** Obergrenzen je Detailstufe in `BALANCE.fx3d` festhalten; Messung über `npm run smoke -- --long 20` zeigt nach Minute 5 kein weiteres
   Anwachsen aktiver Teilchen oder Lebensdauern.
4. **Budget:** `fx3d.js` bleibt bei 1 Draw-Call (InstancedBufferGeometry); `stress` Draw/Tris/Upl/B im BAS-Budget (§6), Detailstufe „Niedrig“ (`particles: 0,35`) nicht teurer.

### GRADE – Grafik-Feinabstimmung (`post3d.js`, `lights3d.js`, `fog3dpost.js`, `bloom3d.js`)
1. **Feinschliff auf der ART-Licht-Basis:** Nach Fertigstellung von GEO, BLD, MAT und FX nur kleine Korrekturen an Tonkurve, Farbbalance, Nebel und Bloom über alle 6
   Stimmungen/Wetterlagen (`tag`, `morgen`, `abend`, `nacht`, `regen`, `schnee`) – kein Umbau der Licht-Basis.
2. **Lesbarkeit auf allen Detailstufen:** Vorher/Nachher-Fotos auf `low`, `mid` und `high` belegen, dass Einheiten und alle vier Teammarker in jeder Stimmung lesbar bleiben,
   insbesondere bei Nacht auf `low` (ohne Post/Bloom).
3. **Schnee- und Lichter-Balance:** Keine ausgefressenen weißen Flächen im Winter (Schneekontrast erhalten), keine grellen Lichtscheiben bei Nachtfenstern und Explosionen (`knee: 0,95`
   und `emit` sauber ausbalanciert).
4. **Budget und Geräteprüfung:** `bench3d` innerhalb BAS §6, `npm run smoke -- --device all` ohne Konsolenfehler, Abnahme durch Daniel auf echten Geräten (Checkliste Baseline §7).
