# Symbol-Index render (Teil 2 von 3, iso.js bis props.js)

Erzeugt von `npm run index` (tools/index.mjs), nicht von Hand ändern. Ordner: `js/render/`. Pfade relativ zu `js/render/`.

## iso.js (Fortsetzung)
- setIsoAt(ctx, cam, dpr, sx, sy, wx, wy, scale) – Transform: Weltpunkt (wx, wy) landet im Bildschirmpunkt (sx, sy), Boden isometr…
- setUprightAt(ctx, cam, dpr, sx, sy, wx, wy) – Transform: aufrecht (nicht verzerrt), Weltpunkt (wx, wy) landet in (sx, sy); Ma…
- setIsoGround(ctx, cam, dpr) – Bodenebene der ganzen Welt isometrisch (Gelände, Zone, Nebel …); mit Gelände au…
- drawRotBox(ctx, cam, cx, cy, len, wid, ang, h, color, opts) – Quader um (cx, cy) mit Länge `len` (entlang `ang`) und Breite `wid`, beliebig g…
- fitText
- hexA

## isobuild.js (6.3 KB)
- hexA
- RUBBLE_VARIANTS – Zahl der Zufallsvarianten des Schutts: Iso und 3D zeigen dieselbe (die 3D-Ansic…
- rubbleVariant(b) – Zufallsvariante 0 … 15 des Schutts bei b.x, b.y
- rubbleRng(seed) – Zufallsfolge (LCG) aus einem 32-Bit-Wert: Schutt und seine Hügel (Iso und 3D gl…
- rubblePlan(b, burnt, v) – Plan des Schutts, rein und ohne Kamera: alle Teile örtlich ab der Mitte (b.x, b…

## isokit.js (5.2 KB)
- poly
- box
- lit
- FACE
- OUTLINE
- DETAIL
- pyramid
- shade
- tint
- snowy
- roofSnowOn
- frustum(g, u, v, r0, r1, h0, h1, color, top) – Kegelstumpf (r0 unten, r1 oben) mit Mitte (u, v) von h0 bis h1; r0 = r1 ergibt…
- band(g, u, v, r, h0, h1, color) – Farbiges Band rund um einen Zylinder (nur die vordere Hälfte), von h0 bis h1.
- coneRoof(g, u, v, r, h, rh, color) – Flaches Kegeldach über einem Zylinder (Öltank): Spitze rh über dem Rand
- circle(ctx, x, y, r, fill)
- ball(ctx, x, y, r, color) – Kreis mit Licht von links oben (Tank, Turm von oben)
- GLASS – ---------- Farben, Zufall, Zeichenkontext und Bauteile (isometrisch) ----------
- SILL
- LAWN
- LAWN2
- HEDGE
- PATH
- PAVE
- PLAZA
- ASPH
- DECK – Flachdach (Dachpappe, Kies)
- WHITE
- CAR_COLORS
- LEAF
- rnd(n)
- clampLv(lv)
- k3(n)
- rectF(c, x0, y0, x1, y1, fill)
- polyF(c, pts, fill)

## landmarks.js (2.9 KB)
- PYLON_TALL – Höhe des Gittermasts mit Reserve (Weltpx; Umriss-Test der 3D-Geometrie)
- PLANT_TALL – Höhe der großen Fabrikhalle mit Reserve (Weltpx; Umriss-Test der 3D-Geometrie)
- PYLON_WIRES – Aufhängepunkte der Leiterseile eines Masts: [quer (Weltpx entlang der Traverse)…
- pylonNet(buildings) – Masten einer Karte nach Linie in Kartenreihenfolge, je Mast die Richtung der Li…
- PLANT_BRICK (= BRICK) – Für render3d/maptown3d.js (Ansicht 3D): Farben der Fabrikhalle und Maße des Mas…
- PLANT_CLAD (= CLAD) – Für render3d/maptown3d.js (Ansicht 3D): Farben der Fabrikhalle und Maße des Mas…
- PLANT_ROOF (= ROOF) – Für render3d/maptown3d.js (Ansicht 3D): Farben der Fabrikhalle und Maße des Mas…
- PLANT_SKY (= SKY) – Für render3d/maptown3d.js (Ansicht 3D): Farben der Fabrikhalle und Maße des Mas…
- PLANT_STEEL (= STEEL) – Für render3d/maptown3d.js (Ansicht 3D): Farben der Fabrikhalle und Maße des Mas…
- PY – Für render3d/maptown3d.js (Ansicht 3D): Farben der Fabrikhalle und Maße des Mas…

## mappreview.js (3.3 KB)
- drawMapPreview(canvas, map) – Zeichnet die Karte `map` in das Canvas `canvas` (ganze Fläche)

## mapprops.js (14 KB)
- propLooksOf(props, st, version) – Aussehen aller sichtbaren Props: [{ i, x, y, kind, mask, along, gate, rubble, v…
- forgetPropLooks(props) – Zwischengespeichertes Aussehen und Zellindex einer Prop-Liste verwerfen (Editor…
- propLooks(g, team, all) – Aussehen der Props einer Partie für `team`: der Zustand, den das Team zuletzt g…
- FLAG_MARK – Farbe des Fahnentuchs in den Körpern für die Ansicht 3D: render3d/props3d.js er…
- propSolids3d(o, season) – Körper eines Props für die Ansicht 3D (render3d/props3d.js): { S, key, yaw } in…
- propFlagColor(g, o) – Farbe der Fahne eines Props: in der Eroberung der Besitzer der nächsten Flagge…
- drawPropShadowIso(ctx, cam, o, season, dpr) – Iso: Schatten eines Props, scharf begrenzt nach links unten
- drawPropsMini(ctx, looks, minPx) – Minimap (Weltkoordinaten, Transformation gesetzt): Kacheln als Zellen, Einzelst…

## maptown.js (21 KB)
- setMapTown(map) – Zu Beginn jedes Bilds (Renderer): Felder der Karte merken (Gehöfte erkennt man…
- mapPylons(map) – Strommasten der Karte mit Richtung und Nachfolger (pylonNet), neu berechnet, we…
- drawHouseYard(ctx, b, zoom, season, rot, no3dShadow) – Iso, Bodendurchgang (seit Paket „Wohnhaus“): Hof, Vorplatz, Weg und Schatten ei…
- houseYardTrees(b, rot)
- drawPark(ctx, p, zoom, season, rails) – Park p als Bodenbild: in 2D mit der Kamera-Transformation, iso mit der Bodentra…
- drawMapTownMini(ctx, town, season) – Minimap: Parks und Gebäude der Karte als Flächen (je Farbe ein Pfad); Weltkoord…
- mapInfo (= infoOf)
- towerSide
- q8
- TW
- TW_SIDE
- TW_HUT
- TW_RADAR
- TW_ANT
- TW_LAMP
- TW_LEG
- TW_DECK
- TW_GRATE
- TW_WALL
- TW_RIM
- TW_ROOF
- TW_GLASS
- TW_RAIL
- PLASTER
- TILES
- SLATE
- BRICK
- SHUTTER
- TIMBER
- FACH_WALL
- NEU_WALL
- NEU_ACC
- BARN
- HALL_WALL
- HALL_BAND
- METAL_ROOF
- FACT_WALL
- FACT_ROOF
- SKY
- CONC
- YARD
- CONTAINER
- ALT_WALL
- ALT_ROOF
- ALT_STONE
- ALT_QUOIN
- ALT_H
- ALT_RH
- altPlan
- spots
- pylonYaw(b) – Richtung der Traversen eines Masts (Bogenmaß, Welt, ungerundet) für die Ansicht…

## marks.js (18 KB)
- drawSelectMark(ctx, e, z, hover, scale) – Auswahl- bzw. Hover-Markierung eines Objekts am Boden
- drawDragFrame(ctx, d) – Auswahlrahmen beim Aufziehen (Bildschirmkoordinaten, Transformation auf DPR): F…
- drawGauge(ctx, x, y, w, h, frac, color, px, ticks) – Balken mit dunkler Platte (1 Bildschirmpixel Rand), dunkelgrauem leerem Teil, F…
- drawCargoGauge(ctx, x, y, w, h, parts, px) – LKW-Ladung: ein Balken mit den Sorten nebeneinander (parts = [[Anteil 0..1, Far…
- drawStarMark(ctx, x, y, r, zoom) – Kommandeursstern mit Mittelpunkt (x, y) in Welt, r = Radius in Weltmaßen, zoom…
- drawCareMark(ctx, x, y, z) – Grünes Kreuz mit weißem Rand und dunklem Saum: wird geheilt oder repariert
- drawNoAmmoMark(ctx, x, y, z) – Warnzeichen „ohne Munition“: rotes Dreieck mit dunklem Saum und weißem Ausrufez…
- drawMoveRing(ctx, x, y, k, z) – Wegziel am Boden (Weltkoordinaten auf der Bodenebene): Ring mit dunklem Saum wä…
- drawSlotMark(ctx, x, y, z, alpha) – Formationsplatz am Boden: kleiner grüner Punkt mit dunklem Rand und hellem Kern…
- strokeTrail(ctx, color, w, dash) – Linie mit dunklem Saum: der Aufrufer baut den Pfad (beginPath, moveTo/lineTo),…
- drawArrowHead(ctx, x, y, ang, s, color, px) – Pfeilspitze am Boden: Spitze bei (x, y) in Richtung ang, Länge s; Füllung mit d…
- drawFootRing(ctx, x, y, r, color, px) – Ring am Boden um einen Punkt (Anfang einer Route, Fuß des Sammelpunkts): dunkle…
- drawRallyFlag(ctx, x, y, f) – Sammelpunkt-Fahne (einmal gemalt, Bildschirmpixel): Mast mit Knauf und ein gold…

## materials.js (7.6 KB)
- MATS – Material: Datei, Weltpixel je Kachel, Deckkraft des Fotos
- materialsReady() – Sind die Fotos geladen? (Vorschau-Werkzeuge warten darauf.)
- wallMat(color) – Material einer Wand aus ihrer Farbe: rötlich-braun Ziegel, hell Putz, sonst Bet…
- roofMat(color, def) – Material eines geneigten Dachs: Dachziegel (dunkle wirken wie Schiefer), sonst…
- flatMat(color) – Material eines Flachdachs: Kies bei grauen Farben, sonst keins (Rasen, Plätze ……
- texture(g, pts, mat, O, X, Y) – Foto des Materials mat auf die Fläche pts (Bildschirmpunkte, schon in der Fläch…
- texturePolys(ctx, polys, mat, O, X, Y) – Foto über mehrere Flächen auf einmal (polys: Listen von Bildschirmpunkten), z.…
- texWall(g, pts, face, plane, mat) – Foto auf eine Iso-Wand: Fläche 's' (Ebene v = plane, Achse u) oder 'e' (Ebene u…
- texFlat(g, pts, h, mat) – Foto auf eine waagrechte Iso-Fläche in Höhe h

## milprops.js (17 KB)
- isMilSingle(kind) – Gibt es ein Einzelstück-Modell für diese Art?
- milModel(kind, v, d, w, rubble, flag, open) – Körper eines Einzelstücks in Modellrichtung (x entlang der Länge)
- move

## milspec.js (6.3 KB)
- MIL_SPEC – Je Typ: height = Höhe des Hauptkörpers (Lebensbalken, Rauch, Antippen; iso.js b…
- MIL_TYPES
- TALL – Höchster Punkt über der Gebäudemitte (Weltpixel, mit Reserve): Umriss-Test der…
- SAND – Farben (gemalt und 3D gleich)
- HESCO – Drahtkörbe mit Sand (Vlies khaki)
- FILL – Sand oben in den Körben
- OLIVE
- CANVAS – Zeltplane
- DIRT
- GRAVEL
- PAD – Betonplatte
- CONC – Beton der Mauern
- GUN
- RED
- STEEL
- STEEL_HI
- STEEL_DK
- WARN
- WALL_H – Maße von Mauer und Tor
- PIL_H – Betonpfeiler (höher als die Mauer)
- LEAF_TOP – Oberkante des Torflügels
- LEAF_A0 – Flügel und Träger beginnen am Pfeiler (a = −16 … −8,6) und reichen bis zur Torf…
- SITE_H – Höhe des fertigen Rohbaus je Typ auf der Baustelle (Weltpixel)
- milHeight(type) – Höhe des Hauptkörpers (iso.js buildingHeight); undefined, wenn kein Militärgebä…
- wallParts(m) – Teile eines Mauerstücks: [u0, u1, v0, v1, Pfeiler?]
- setMilWalls(list) – Mauern und Tore merken (je Bild, für die Verbindungen zu den Nachbarn)
- milVariant(b) – Variante ohne Drehung der Ansicht (Mauer: Nachbarn in Weltrichtung 1 = +x, 2 =…
- milDamaged(b) – Beschädigt (unter halber Gesundheit: Ruß bzw. dunkler)? 1 oder 0.
- isMilBuilding(b) – Zuständig für b (Militärgebäude außer der Hauptstadt)?

## minimap.js (11 KB)
- class Minimap
  - constructor(canvas, game, camera, team)
  - setMaxDpr(max) – Obergrenze der Pixeldichte setzen (Bildauflösung) und die Minimap sofort neu au…
  - resize() – Canvas-Pufferung an CSS-Größe und DPR anpassen (höchstens maxDpr)
  - view() – Abbildung Welt → Minimap (CSS-Pixel) als [a, b, c, d, e, f] wie ctx.setTransfor…
  - toWorld(mx, my) – Minimap-Position (CSS-Pixel im Canvas) → Weltkoordinate (Umkehrung von view, au…
  - render()
  - cityImage(c, color) – Kleines Bild (eine Zelle = ein Pixel) von Gebiet und Gebäuden einer Stadt

## mood.js (3.4 KB)
- MOOD_SETTINGS – Einstellungen des Startmenüs: aus, Zufall (aus dem Seed, nach Jahreszeit gewich…
- MOODS – mult: Farbe der Multiplikation (255 = unverändert) · glow: Lichtschein [r, g, b…
- pickMood(setting, seed, season) – Stimmung für diese Partie: setting 'off' | 'random' | feste Stimmung; Zufall de…
- drawMood(ctx, mood, cssW, cssH) – Stimmung über die Welt zeichnen (ctx in CSS-Pixeln, Transform = dpr)

## nature.js (22 KB)
- SPECIES – Baumarten
- forestKind(o) – Waldart (fest nach Lage des Walds): Laubwald, Nadelwald oder Mischwald
- forestSpecies(kind, u) – Art eines Baums im Wald nach Waldart; u ∈ [0, 1) ist der Zufall des Baums
- treeLook3d(t, season) – Aussehen eines Baums für die Ansicht 3D (render3d/trees3d.js), gleich gewürfelt…
- TREE_COLORS – Farben der Bäume für die Ansicht 3D: alle Laubpaletten (Reihenfolge fest), Rind…
- leafCanvas() – Kachelbares Blattmuster in Grau (128 = neutral) für den Mischmodus „overlay“
- bushLook3d(b, season) – Aussehen eines Buschs für die Ansicht 3D (render3d/nature3d.js), gleich gewürfe…
- BUSH_COLORS – Farben der Büsche für die Ansicht 3D: Farn je Jahreszeit, Beeren, Ruten, Schnee
- natureShadowIso(ctx, cam, o, t) – Hängt den Schatten eines Baums (t 1), Felsens (2) oder Buschs (13) als Ellipse…
- rockLook3d(o, season) – Fels für die Ansicht 3D: Variante v, Blickwinkel yaw in der Welt (wie drawRockI…
- animalLook3d(a, now) – Tier für die Ansicht 3D: Haltung wie drawAnimalIso (Gehbild, Galopp, Äsen), Sch…
- natureModels() – Für Tests: alle Felsen- und Tiermodelle (Körper) bauen, ohne zu malen

## paving.js (2.9 KB)
- drawPaving(ctx, town, S, inRect, at) – Alle Plätze und Bürgersteige einer Kartenstadt

## props.js (20 KB)
- drawMapCarShadowIso(ctx, cam, c, dpr) – Iso: Schatten eines Autos (Umriss von oben am Boden)
- drawBenchShadowIso(ctx, cam, b, dpr) – Iso: Schatten einer Bank (Umriss von oben am Boden)
- drawBaleShadowIso(ctx, cam, b, dpr) – Iso: Schatten eines Ballens (Umriss von oben am Boden)
