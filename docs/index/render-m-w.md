# Symbol-Index render (Teil 3 von 3, mood.js bis works.js)

Erzeugt von `npm run index` (tools/index.mjs), nicht von Hand ändern. Ordner: `js/render/`. Pfade relativ zu `js/render/`.

## mood.js (3.5 KB)
- MOOD_SETTINGS – Einstellungen des Startmenüs: aus, Zufall (aus dem Seed, nach Jahreszeit gewich…
- MOODS – mult: Farbe der Multiplikation (255 = unverändert) · glow: Lichtschein [r, g, b…
- pickMood(setting, seed, season) – Stimmung für diese Partie: setting 'off' | 'random' | feste Stimmung; Zufall de…
- drawMood(ctx, mood, cssW, cssH) – Stimmung über die Welt zeichnen (ctx in CSS-Pixeln, Transform = dpr)

## nature.js (23 KB)
- SPECIES – Baumarten
- forestKind(o) – Waldart (fest nach Lage des Walds): Laubwald, Nadelwald oder Mischwald
- forestSpecies(kind, u) – Art eines Baums im Wald nach Waldart; u ∈ [0, 1) ist der Zufall des Baums
- treeLook3d(t, season, out) – Aussehen eines Baums für die Ansicht 3D (render3d/trees3d.js), gleich gewürfelt…
- TREE_COLORS – Farben der Bäume für die Ansicht 3D: alle Laubpaletten (Reihenfolge fest), Rind…
- leafCanvas() – Kachelbares Blattmuster in Grau (128 = neutral) für den Mischmodus „overlay“
- bushLook3d(b, season, out) – Aussehen eines Buschs für die Ansicht 3D (render3d/nature3d.js), gleich gewürfe…
- BUSH_COLORS – Farben der Büsche für die Ansicht 3D: Farn je Jahreszeit, Beeren, Ruten, Schnee
- natureShadowIso(ctx, cam, o, t) – Hängt den Schatten eines Baums (t 1), Felsens (2) oder Buschs (13) als Ellipse…
- rockLook3d(o, season, out) – Fels für die Ansicht 3D: Variante v, Blickwinkel yaw in der Welt (Drehung 0 wie…
- animalLook3d(a, now) – Tier für die Ansicht 3D: Haltung wie drawAnimalIso (Gehbild, Galopp, Äsen), Sch…
- natureModels() – Für Tests: alle Felsen- und Tiermodelle (Körper) bauen, ohne zu malen

## paving.js (2.9 KB)
- drawPaving(ctx, town, S, inRect, at) – Alle Plätze und Bürgersteige einer Kartenstadt

## props.js (21 KB)
- drawMapCarShadowIso(ctx, cam, c, dpr) – Iso: Schatten eines Autos (Umriss von oben am Boden)
- drawBenchShadowIso(ctx, cam, b, dpr) – Iso: Schatten einer Bank (Umriss von oben am Boden)
- drawBaleShadowIso(ctx, cam, b, dpr) – Iso: Schatten eines Ballens (Umriss von oben am Boden)
- carLook3d(c, season, out) – Auto: { key, S, yaw, k, charred, tint } aus dem Modell „top“ (beide Seiten, bei…
- benchLook3d(b, season, out) – Parkbank: { key, S, yaw, k }
- baleLook3d(b, season, out) – Ballen: beide Stirnseiten mit Ringen (gemalt nur die vordere)
- crateSolids3d() – Versorgungskiste als Körper in Einheiten einer Kiste mit 16 Welt-Pixeln Kantenl…
- drawCrateGlow(ctx, cam, x, y, s, glow) – Schimmer unter einer Kiste am Boden (glow 0 … 1): bleibt gemalt, auch wenn die…

## refprops.js (30 KB)
- isRefSingle(kind) – Gibt es ein Modell dieser Art hier?
- refModel(kind, v, d, w, rubble) – Körper eines Einzelstücks der Raffinerie (Modellrichtung)

## reliefimg.js (5.0 KB)
- reliefLayers(relief, width, height) – Ebenen für das Geländebild der Karte (Größe = Karte × RELIEF_SCALE): mat = Mate…

## renderer.js (1.8 KB)
- Renderer (aus core.js) – Haupt-Renderer (docs/archiv/verlauf.md §5 render/renderer.js)
- MAX_DPR_SHARP (aus consts.js)
- MAX_DPR_FAST (aus consts.js)
- PIXEL_BUDGET_3D (aus consts.js)
- makeFogLayer (aus fog.js)
- fogTone (aus fog.js)
- blur121 (aus fog.js)
- updateFogLayer (aus fog.js)

## season.js (6.0 KB)
- seasonal(img, season, kind, f, variant) – Bild in der Jahreszeit (Sommer: das Bild selbst)
- roofSnowOn() – Liegt gerade Schnee (Iso-Stadt im Winter)? Für Rasen und Laub der Stadtgebäude…
- snowy(color) – Dachfarbe unter Schnee (Hex-Farbe); ohne Schnee unverändert

## spritecache.js (7.6 KB)
- spriteDpr() – Gerätepixel je CSS-Pixel des laufenden Bilds (für den Maßstab der Bilder)
- spriteMissed() – Fehlte in diesem Bild ein Bild (Budget)? Wer nur bei Bedarf neu zeichnet (Edito…
- clearSprites() – Alle Bilder verwerfen (z. B. wenn die Materialfotos geladen sind, materials.js)…
- spriteFrame(r) – Zu Beginn jedes Bilds aufrufen (Renderer): merkt die Gerätepixel, setzt das Zei…
- sprite(key, scale, bounds, paint) – Bild der Variante `key` für `scale` Gerätepixel je Einheit
- peek(key, scale) – Vorhandenes Bild der Variante `key` (Maßstab am nächsten an `scale`), ohne neu…
- setBlitSink(fn) – Abgriff für blit setzen oder mit null lösen: sink(ctx, img, x, y, w, h) bekommt…
- blit(ctx, e, x, y, f) – Eintrag e so zeichnen, dass sein Ankerpunkt bei (x, y) liegt; f = Zeichenkoordi…
- spriteStats() – Für Tests und Fehlersuche: Zahl der Bilder und Bildpunkte im Speicher

## sprites.js (6.9 KB)
- shade(hex, f) – Farbe abdunkeln (f = 0 unverändert, 1 schwarz)
- tint(hex, f) – Farbe aufhellen (f = 0 unverändert, 1 weiß)
- hexA(hex, a) – Hex-Farbe mit Alpha als rgba-String
- hpColor(frac) – Farbe für Lebensbalken: grün, gelb, rot
- fitText(ctx, text, x, y, px, zoom, maxW) – Text in Weltkoordinaten, Schriftgröße in Bildschirm-Pixeln (px), verkleinert be…
- drawBar(ctx, x, y, w, h, frac, color, px, ticks) – Lebensbalken (Welt-Maße)
- drawUnitSymbol(ctx, x, y, a, color, k, air, team)
- CRATE_MARK – Markierung (Gurtschloss, Minimap)
- drawCrate(ctx, x, y, s, zoom, glow) – Versorgungskiste von oben: olivgrüne Kiste (Kantenlänge s) mit zwei Gurten und…
- drawStar(ctx, x, y, r, zoom) – Goldener Stern (Kommandeur) mit Mittelpunkt (x, y), Radius r (Welt-Maße); gemal…

## stronghold.js (3.9 KB)
- worksMask(h) – Ausbauten eines Hauses als Bitmaske: 1 Sandsäcke, 2 MG-Nest, 4 Stacheldraht
- FORT_DIM – Maße und Farben der Ausbauten für render3d/mil3d.js (dieselben Werte wie das ge…

## terrain.js (23 KB)
- parkDeco(p) – Ausstattung eines Parks (deterministisch aus Lage und Größe): Bäume am Rand, vi…
- invalidateTerrain(map) – Karte wurde verändert (Editor): zwischengespeicherte Geländebilder verwerfen
- buildTerrain(map, mode) – Bodenbild: Bodenrauschen, Gelände (Fels, Seen, Schummerung), Hindernisse (Felse…
- drawMapObjects(ctx, map, S, iso, rng, paved, town, nature) – Straßen, Bahn, Stadt, Bäume und Hindernisse einer Karte auf ein Canvas (Maßstab…
- roadJunctions(roads) – Schnittpunkte und Stoßstellen der Straßen (Kreuzungen, T- und L-Einmündungen):…
- railList(town) – Gleise einer Karte: neue Form `rails` (freie Strecken) oder die ältere `rail` (…

## townhouses.js (7.3 KB)
- TEAM_SHOWN – Höhe des höchsten Punkts je Art und Stufe: cityspec.js TOWN_TALL (gemeinsam mit…
- RES_WALL
- RES_ROOF
- RES_ACC
- COM_FACADE
- COM_AWN
- COM_GLASS
- STALL
- MARKET_ROOF – Kupfer mit Patina
- MARKET_WALL
- DC_WALL
- DC_RIM
- DC_LED
- HOSP
- RED
- APRON
- beginTownFrame(ratio) – Zu Beginn jedes Bilds (Renderer): Gerätepixel je CSS-Pixel merken und das Zeitb…
- townLift(ck, level, pw, ph) – Höhe (Weltpixel) über dem höchsten Teil, für das Schild darüber (auch zusammeng…

## unitpaint.js (12 KB)
- ISO_SCALE – Übergröße der Einheitenmodelle gegenüber ihrer Grundfläche (gut erkennbar)
- FLAME – Nachbrenner: äußere Flamme und heller Kern (halbe Breite, Anteil der Länge, Far…
- unitBurn(m, u) – Zeigt eine Einheit ihren Nachbrenner bzw. Abgasschein (wie drawUnitIso)?
- drawUnitShadowIso(ctx, cam, u, p, dpr, now) – Schatten in Iso: Umriss des Modells von oben, flach auf den Boden gelegt (Boden…
- unitModelTypes() – Für Tests: alle Modelle bauen lassen (Körper, Maße), ohne zu malen
- unitModel (= modelOf)
- unitLook (= lookOf)
- PAINT – Malwerkzeug für andere gemalte Modelle (Tiere und Felsen in nature.js): Körper,…
- paintOf
- teamKey (= keyOf)
- SHOWROOM

## university.js (6.2 KB)
- OUTLINE
- DETAIL – darunter keine Fenster, Säulen und Rippen (Leistung, zu klein zum Sehen)
- lit(color, nu, nv, nh)
- FACE
- poly(g, pts, fill, stroke)
- box(g, u0, u1, v0, v1, h0, h1, wall, top, stroke) – Quader: sichtbar sind die Wand nach +v (links), nach +u (rechts) und das Dach
- pyramid(g, cu, cv, s, h, rh, color) – Pyramidendach (Turm) über dem Quadrat ±s um (cu, cv) ab Höhe h, Spitze rh höher…
- UNI_LAWNS – Rasen und Wege des Hofs (Weltkoordinaten relativ zur Mitte): vier Rasenflächen…
- UNI_DIM – Maße und Farben für die 3D-Ansicht (render3d/bigbuild3d.js): Stufen, Turm, Farb…

## ways.js (30 KB)
- STREET
- groundPattern(ctx, kind, season) – Muster für Boden-Flächen: 'asphalt', 'pavers' (Gehweg), 'dirt', 'rut', 'gravel'…
- patternMatrix(u) – Transformation eines Musters: flach (Weltkoordinaten) oder auf die Iso-Achsen u…
- invalidateWays() – Karte wurde an Ort und Stelle verändert (Editor): Feldwege, Gleise und Felder b…
- waysStamp() – Stand der Muster und der Karte (Wege, Gleise, Felder): Ansicht 3D malt ihre Bod…
- RAIL – Maße und Farben der Schienen (Ansicht 3D baut sie als Körper): halbe Spurweite,…
- drawWays(ren, ctx, season, skip) – Feldwege und Gleise unter allem anderen (direkt nach dem Boden)
- drawCityRails(ren, ctx, list, key, season, skip) – Gleise der Stadt zeichnen, mit denselben Farben und Maßen wie die Gleise der Ka…

## weatherfx.js (0.6 KB)
- windDrift(t) – Weg des Windes bis zur Zeit t (px, Integral von 14 + 22 · Böe): Flocken treiben…

## works.js (4.0 KB)
- WORKS_KINDS
- WORKS_GROUND – Boden unter dem fertigen Werk (sichtbar am Rand des Grundstücks)
- worksLift(kind, level) – Höhe (Weltpixel) über dem höchsten Teil, für das Schild darüber
- WORKS_PAL – Farben der Anlagen für die 3D-Werke (render3d/works3d.js), damit beide Darstell…
- worksSteam(kind, level) – Dampffahnen eines Werks: [u, v, Höhe, Größe] ab der Mitte (Kühltürme des Kraftw…
