# Architektur der Ansicht 3D (`js/render3d/`)

Ausgelagert aus `js/render3d/CLAUDE.md` (dort nur die Dateiliste). Lesen, wenn es um Durchläufe, Hooks der Iso-Maler,
Licht und Schatten oder Achsen und Kamera der Ansicht 3D geht. Plan und Stand der Pakete: `docs/archiv/plan-3d.md`.

## Schichtung
- Ansicht „3D“ ist die einzige Darstellung (`js/render3d/renderer3d.js`, Spiel und Editor); ohne WebGL2 Meldung (`ui/menu/nowebgl.js`).
- **Zwei Leinwände** (Paket „Zwei-Leinwände-Komposition 3D“, `screen3d.js`): Die deckende WebGL-Leinwand (`gl.domElement`, Klasse `.gl3d`,
  `pointer-events: none`) hängt im DOM direkt hinter der durchsichtigen 2D-Oberflächenleinwand (`#view` bzw. `#edview`). Alle 3D-Durchläufe
  laufen rein auf der GPU in einem Bildpuffer mit **null** `ctx.drawImage(gl.domElement, …)`-Kopien je Bild:
  `groundScene` → Bodenmarken-Quad (`decalCanvas` aus `isoGround`, `isoMarks`, `isoShadows`, `isoFxGround`) → optional Schattenkarte +
  `catcher` → `objScene` (Tiefenpuffer bleibt stehen) → Umrisslinien (`outline3d.js`: Gelände und Objekte nur als Tiefe in eine Textur, Linien an Tiefensprüngen; Detailstufe) → `fxScene` → `fogScene` → Wetterschleier + `weatherScene` → Lichtstimmung (`screen3d.drawMood`)
  → `lights3dPass` (Fenster `GLOW` + Lichtflecken additiv mit Nebeldämpfung im Shader). Auf der durchsichtigen 2D-Leinwand darüber bleiben
  nur `scratch` (bei Bedarf), `Schilder`, Minen, Wegziel, `Balken`, `Anzeigen` und im Editor Raster/Marken.
- „Objekte“: `objects3d` ruft `isoObjects(f, f.items)` einmal je Bild (vorab im Konstruktor gebundene 3D-Hooks, `baseHeight` einmal je Objekt, `cam.pin`/`unpin` nur bei 2D-Rückfall); `setBlitSink` macht aus jedem `blit` ein Billboard und berechnet `clipDepth` erst bei `bb.take`. Was nicht über `blit` malt (Detailstufen-Symbole, Kistenschimmer, Bau-Fortschritt, Rückfall bei `…3dOn = false`), landet auf einer 2D-Zwischenleinwand (`scratch`) mit Merker und umschließendem Rechteck (`markScratch`/`markScratchFull`): `clearRect` und `drawImage` laufen nur bei Bedarf und nur im betroffenen Rechteck.
- „Effekte“ (`fx3dPass`, `fx3d.js`): Bodenteile (`isoFxGround`) werden vor „Objekte“ mit in `decalCanvas` gemalt (liegen unter Einheiten und
  Nebel/Stimmung); Teilchen in `fxScene` direkt im WebGL-Bildpuffer ohne Löschen von Farbe oder Tiefe aus „Objekte“ (3D-Körper davor
  verdecken, Gelände nicht); dazu Kühlturm-Dampf (`steam3d`) und Rauch beschädigter Stadtgebäude (`citySmoke3d`, gesammelt über `fxExtra`
  in „Objekte“); Minen und Wegziel danach auf der 2D-Oberfläche (`isoMoveMark`).
- Einheiten (`unit3d`, `units3d.js`: je Modellteil ein `InstancedMesh` über alle Teams mit Team-Palette je Instanz und Lackfoto `armor`/`paint`, dazu Rotoren, Heckrotoren und Nachbrenner als durchscheinende `InstancedMesh`-Sätze `fxSets`), Fahrzeugwracks (`wreck3d`, `wrecks3d.js`: verkohlte Wanne und deterministisch verdrehter/abgesprengter Turm als `InstancedMesh`, sinkend über die Höhe, werfen Schatten auf `CAST`), Bäume (`tree3d`), Häuser, Werke und Großbauten (`house3d`), Regierungsgebäude (`hall3d`), Regierungsviertel (`quarter3d`) fragt
  `isoObjects` nur in „Objekte“; einen gemalten Rückfall gibt es nicht mehr.
- Großbauten bestehen in `cityBuildings` aus vielen Objekten (`bigpart`, je Körper) mit gemeinsamem `plan`: `Town3D` zeigt die Anlage einmal je Bild
  (Familie mit `at`), Bäume laufen über `trees3d.js`, Ausstellungsstücke (`p.t === 'unit'`, `showUnit`) über `units3d.js` (Slot `SHOWROOM`); das Viertel ein Mesh je Hauptstadt (Drehung und Maske der freien Gruppen). Einheit mit Mesh: Körper samt Rotoren und Nachbrenner als Mesh, Schatten wirft das Mesh.
- Props (t 6, 7, 8, 14, 16: Autos, Bänke, Kisten, Ballen, Props der Karte) über `prop3d(t, o)` und `crate3d` (`props3d.js`); Busch und Fels
  der Karte gehen über `nature3d`. Zäune, Mauern: je Kachel eine Instanz (Arme schon in der Kachel verbunden); Fahnentuch: Teamfarbe der Instanz (`aTeam`), geparkte Autos: Lackfarbe und Fugen je Instanz multipliziert (`aTint`, 4 Geometrien je Jahreszeit statt je Lackfarbe). Auch Stadthäuser (`TEAM_SHOWN`: `com3`, `market3`, `dc3`) tragen ihre Teamfarbe über `TEAM_WIN` + `instanceColor`. Alle eigenen 3D-Shader (`kit3d`, `units3d`, `props3d`/`bridge3d`, `nature3d`, `wrecks3d`) arbeiten einheitlich mit sRGB-Eckfarben (`solidsToGeometry` ohne Umrechnung nach sRGB im Fragment-Shader; nur `buildModelMesh` rechnet für `MeshLambertMaterial` der Vorschauen nach linear um).
- Militärgebäude (`type 4`, Art ohne Hauptstadt) über `mil3d(b, color)`, Ausbauten besetzter Häuser samt Altbau-Hof über `fort3d(h)`, wehende Hausfahne mit zwei Knicken über `flag3d(h, color, t)` (`mil3d.js`, `houseFlagGeometry`): Familie „mil“ in `town3d.js`, eine Geometrie je Art und Variante (Mauer: Nachbarmaske in Weltrichtung, Baustelle: Stufe, Schaden als Stufe je Instanz `aDmg`, Abschnitt „Zerstörung“, Fahne: je Masthöhe mit `yaw`-Wiegen im Wind), Teamfarbe der Instanz.
- Fliegerhorst (Körper `t 'ab'` der Großbauten `stand`, `atc`, `ktank`, `mdepot`; `airbase3d.js`): Familie „airbase“ in `town3d.js` wie „big“ (eine Instanz je Anlage über `at`, Teamfarbe der Instanz); Dach der Überdachung und Röhre des Shelters sind ein zweiter, halb durchsichtiger Satz (`glass`, `alpha`: Material mit `uOpacity`, ohne Tiefe und Schatten, `renderOrder` 5), damit der abgestellte Jet zu sehen bleibt. Boden bleibt gemalt (Durchlauf „Boden“).
- Baustellen der Stadt (`kind 'site'`, `site3d.js`) und Schutt (`cityruin` der Stadt, eingestürzte Häuser der Kartenstadt, Gebäude-Wracks als `ruin3d`; `rubble3d.js`, Hook `ruin3d(r, burnt, sink)` in `isoitems.js`): Familien „site“ und „ruin“ in `town3d.js`, eine Geometrie je Größe, Abschnitt, Variante und Farbe bzw. je Art, Maß, ausgebrannt und Schuttvariante (16, aus `rubblePlan` in `isobuild.js`, den auch das gemalte Bild nutzt); Familienfeld `scaleZ(b)` streckt die Höhe der Instanz (Wrack sinkt in den letzten `wreckFade` Sekunden ein statt zu verblassen). Boden der Baustelle (Erde) bleibt gemalt.
- Brücken und Furtstangen (`bridge3d.js`): je Brücke ein Netz in Brückenkoordinaten (Zustand im Schlüssel), Eintrag `t: 17` der Objektliste (`bridge3d(b)`) und `ford3d(p)` für `t: 12`; der Durchlauf „Boden“ malt dann nur Gischt (`drawBridgeIso(…, 'foam')`) und ohne Schattenkarte den Schatten (`bridge3dGround`); Einheiten stehen auf `b.deckH` (`groundHeight`).
- Straßen, Wege, Gleise, Felder, Pflaster (`ways3d.js`): Kacheln zu 512 Welt-px von oben gemalt (heutige Maler `drawWays`, `drawCityStreets`, `drawPaving`, flach) in Leinwände mit 0,5, 1 oder 2 Texeln je Welt-px, auf einem Netz mit den Dreiecken und Höhen des Bodens (Durchlauf „Gelände“, nach dem Wasser, Tiefentest); Neumalen nur bei geändertem Stand der Kachel, `budgetMs` je Bild; Schienen als Körper. Der Durchlauf „Boden“ malt sie dann nicht (`ways3dShown`).
- Wetter (`weather3d.js`, Durchlauf „Wetter“ über `weather3dPass`): Regen (Striche, Ringe am Boden) und Schnee (Flocken) als Teilchen aus festen Zufallswerten, Lage im Vertex-Shader aus Zeit, an die Welt gebunden (Kachel in Bildachsen); direkt im WebGL-Bildpuffer nach „Nebel“ mit Tiefentest gegen den Tiefenpuffer aus „Objekte“; Wetterschleier (`screen3d.drawVeil`) und Lichtstimmung (`screen3d.drawMood`) ebenfalls direkt in WebGL; nasser Boden: `uWet` in `ground3d.js` (`wetGround`) und `kit3d.js` (`setKitWet`).
- Kartenstadt (`maptown3d.js`): dieselbe Familienliste (`house3d`); Instanz mit Drehung und Streckung (`yaw`, `scale` der Familie), Leitung als Linien (`Wires3D`, ersetzt den gemalten Durchlauf „Leitungen“ über `wires3dShown`; lädt nur den belegten Bereich `0 … n` und nur bei Änderung der sichtbaren Masten oder Geländehöhen/Reliefversion hoch).
- Gelände-Kacheln (`ground3d.js`): Das Höhennetz (347 × 347 Punkte, 239 432 Dreiecke) liegt in 22 × 22 Kacheln zu 512 Welt-px (`tileIndex`, geteilte Attribute `position` und `aH`, `frustumCulled = true`, Hüllkörper `boundingBox`/`boundingSphere` von Hand aus `max(aH.x, uWater)`). `FS_GROUND3D` hat kein `discard` mehr (Dreiecke ganz unter `uWater − 0,6` entfallen in der Trocken-Indexliste; bei 3D-Wasser aus gilt die volle Liste). `Sun3D.catcher`, `Fog3D`, `Lights3D.mask` und `Ways3D` teilen `tile.geo`; Erdschnitt und Wasser bleiben Einzelnetze.
- Hochladen nur bei Änderung: statische Schichten über den Ausschnitt-Cache (`STATIC_CACHE_MARGIN`); `Billboards.end()` ohne Vierecke nur
  `visible = false`; `Bridge3D` merkt je Brücke Zustand (Schaden, Wiederaufbau, Jahreszeit, Relief samt Version, Fahrbahnhöhe) und Matrix, die
  Furtstangen ihre Lage, und setzt `needsUpdate` nur bei echter Änderung. Dreiecke zählt `trisOf(geo)` (`solids3d.js`, Index und `drawRange`).
- Indizierte Ecken (`index3d.js`): `Kit3D.geometry()`, `Geo.build()` (Bäume, Büsche), `solidsToGeometry` und `modelTeamGeometry` legen am Ende
  mit `indexGeometry` bitgleiche Ecken (alle Attribute) zusammen und setzen einen Index in alter Eckenfolge (Dreiecke, Reihenfolge, Gruppen
  und Bild gleich, Ecken −30 bis −50 %). Wer Attribute weiterreicht, muss den Index mitnehmen: `wrapGeo`, `wrapFadeGeo`, `withDmg` (`town3d.js`)
  übernehmen ihn, `withTeam` (`props3d.js`) hängt ihn mit `joinIndex` versetzt an, `hashOf` hasht ihn mit; vor `dispose()` einer Hülle
  `setIndex(null)`, sonst fällt der geteilte Index von der GPU. Zählen nur mit `trisOf`; Tests prüfen je Dreieck über `flat()` (`test/geohelp.js`).
- Messen: `npm run bench3d` (`tools/bench3d.mjs`) zählt in Node je Szene Draw-Calls (Ebene 0 und `CAST`), Dreiecke (Bild und Schattenkarte), Ecken, Geometriespeicher und
  Hochladungen je Bild (Attribut-Versionen) der `objScene`; Node-Umgebung für `Renderer3D` (Attrappen) in `tools/node3d.mjs`, auch für Tests.
- Deckende WebGL-Leinwand (`alpha: false`, ohne MSAA; Kantenglättung als Nachbearbeitung, „HDR-Bildkette“) im DOM direkt hinter `#view`/`#edview`; ein WebGL2-Kontext. `Renderer3D.syncRelief` setzt `camera.relief = reliefOf(map)`, Karten ohne Höhengelände bekommen ein flaches `Relief`.

## HDR-Bildkette (`post3d.js`, Paket „Grafik HDR – Grundlage“)
Vorgabe für die Folgepakete **Bloom** (`bloom3d.js`), **Kantenglättung** (`aa3d.js`) und **Leuchtende Quellen** (`fx3d.js`, `lights3d.js`):
Schnittstellen und Reihenfolge so lassen; jedes Paket ändert nur seine Dateien und seinen Block in `BALANCE.post3d` (`bloom`, `aa`, `emit`).
- **Schalter** (`BALANCE.detail3d.levels`): `hdr`, `bloom`, `aa` (Niedrig alle aus, Mittel `hdr` und `aa`, Hoch alle); alle wirken nur mit `post`,
  `bloom` nur mit `hdr`. URL: `?hdr=0`, `?bloom=0`, `?aa=0` (wie `?post=0`) für Vergleichsfotos.
- **Zwischenbild** (`Post3D.begin(gl, hdr)`): bei Stufe `hdr` und Gerät mit WebGL2 + `EXT_color_buffer_float` (`floatTargetOk`) `HalfFloatType`,
  sonst 8 Bit wie früher. `renderer.hdr` (je Bild gesetzt) = Post an **und** Stufe `hdr` an **und** Fließkomma-Zwischenbild aktiv.
  Kein linearer Farbraum: Alle Shader rechnen weiter in sRGB-Werten, nur über 1 wird nicht mehr abgeschnitten.
- **Klemme** (`Post3D.clamp`, Vollbild-Viereck mit Blendgleichung MIN gegen Weiß): bei `renderer.hdr` einmal nach „Objekte“, am Anfang
  von `fx3dPass`. Gelände und Objekte sehen so aus wie im 8-Bit-Zwischenbild (Werte über 1 aus den Objekt-Shadern würden sonst von der
  Lichtstimmung nachts aufgehellt). Werte über 1 entstehen erst danach: leuchtende Effekte in `fxScene` (`fx3d.js`, Feuer, Blitz, Leuchtspur)
  und der additive Durchlauf „Lichter“ (`lights3d.js`). Die Lichtstimmung (Multiplikation, Schein, Vignette) wirkt auf sie wie bisher.
- **Leuchtende Quellen** (Paket „Grafik HDR – Leuchtende Quellen“): Helligkeit × `BALANCE.post3d.emit.{fire, flash, tracer, windows, lamps}`, nur bei
  `renderer.hdr` (sonst 1; `renderer3d.js` setzt je Bild `fx3d.hdr` und `lights3d.hdr`). Der Faktor multipliziert nur die Farbe, nie die Deckkraft.
  - `fx3d.js`: jedes Teilchen trägt `aEmit` = (Leuchtart `EMIT`, Gewicht 0 … 1); gesetzt mit `fx.glow(art, gewicht)`, `group()` löscht es. Der
    Fragment-Shader rechnet `c *= 1 + (Faktor − 1) · Gewicht` vor der vormultiplizierten Ausgabe; die drei Faktoren liegen in der Uniform `uEmit`.
    `fire`: Feuerball (Gewicht fällt mit der Abkühlung, ab der dunkelroten Stufe 0), heißer Kern, Flammenzungen (außen 0,6, innen 1), Glut und
    Schein des Feuers (0,5); `flash`: Blitz und Funken der Explosion, Mündungsfeuer, Blitz und Splitter beim Abfangen; `tracer`: Leuchtspur,
    Raketenflamme und -kopf, Glut der Granate, Täuschkörper. **Nie**: Rauch, Wolken, Staub, Erdklumpen, Brocken, Nebelwände, Dampf, Rauchspuren.
    Die Lichtstimmung multipliziert erst nach „Effekte“ das ganze Bild (Durchlauf „Wetter“); bei HDR teilt der Shader sie für Leuchtendes
    vorher heraus (`uMoodInv` = 255 / `MOODS[mood].mult`, gewichtet wie das Leuchten; `fx3dPass` setzt `fx.moodMult`): Lichtquellen behalten
    ihre Farbe, nachts wird Feuer nicht bläulich-weiß. Ohne HDR ist `uMoodInv` 1.
  - `lights3d.js`: `windows` (Fenster und Lampen der Gebäude im Durchlauf „Lichter“, `Lights3D.windowGlow`) und `lamps` (Leuchtköpfe der Laternen
    und Lichterketten). Die Lichtflecken am Boden (Schein, Mündungs- und Explosionslicht) sind Beleuchtung und bleiben bei 1. Die Kriegsnebel-Maske
    multipliziert danach: Unerkundetes leuchtet weiter nicht.
  - Die Tonkurve bewahrt den Farbton und drückt über `knee` auf 1: Der Faktor hebt vor allem dunklere Ränder und den Bloom-Eingang; Werte über etwa 1,3
    zeigen im Bild nur noch das Weißen. Abstimmung mit Bloom: `emit` und `bloom.k` gemeinsam einstellen (Abnahme: `bloom.k` 0,6, `emit` wie gebaut).
- **Bloom** (`bloom3d.js`): Hellanteil ab `threshold` mit weichem Knie, erste Verkleinerung mit Karis-Mittel, 13-Tap-Kette, 3×3-Zelt beim Vergrößern.
  **Kantenglättung** (`aa3d.js`): FXAA 3.11; `sub` 0,25 und höhere Schwellen (Abnahme) glätten Geometriekanten, ohne Texturen weichzuzeichnen.
- **Kosten** (Abnahme, Software-WebGL, nur Verhältnisse): ganze Kette ≈ 18 % der Bildzeit gegenüber `?hdr=0&aa=0`, davon Bloom ≈ 11 %, FXAA ≈ 9 %.
  Das Pixelbudget (`PIXEL_BUDGET_3D`, 1,6 MP) begrenzt die Kosten auf allen Geräten; „Mittel“ (Telefone) ohne Bloom.
- **Zusammensetzen** (`Post3D.end`, ein Shader): Kontaktschatten → Dunst und Höhennebel (eine Mischung) → `+ texture(tBloom) · uBloom` → Tonkurve (nur bei `renderer.hdr`;
  sonst abschneiden wie früher) → bestehende Farbabstimmung → Ausgabe. Bei Stufe `aa` oder `dof` in ein 8-Bit-Zwischenbild (`Post3D.ldr`),
  dann (nur `dof`) `Dof3D.draw` nach `Post3D.ldr2` (mit `aa`) bzw. auf die Leinwand, dann (nur `aa`) `Aa3D.draw` auf die Leinwand;
  sonst direkt auf die Leinwand. Reihenfolge der Schalter: Farbabstimmung → Tilt-Shift → Kantenglättung.
- **Tilt-Shift** (`dof3d.js`, Paket „Tilt-Shift“, Schalter `dof` nur auf Hoch, Pausenmenü „Tiefenschärfe“ → `Renderer3D.setDof`, `?dof=0`):
  `Dof3D.draw(gl, src, depth, w, h, view, cfg, dst)` setzt das Ziel selbst (Faltung in `rt`, halbe Auflösung `cfg.scale`, dann `dst`; null =
  Leinwand). `depth` = Tiefenbild der Umrisslinien wie bei Dunst und Kontaktschatten; `Post3D.end` ruft es nur mit Tiefenbild und
  `dofStrength(zoom) > 0,01`. Unschärfekreis `dofCoc(s)` aus dem Tiefenabstand `s` zur Bildmitte in Bildhöhen auf dem Boden
  (`dofDistance`: `Δz · tan(Neigung) / sichtbare Bildhöhe`, also 0 Mitte, ±0,5 Rand, unabhängig von Neigung, Zoom und Kameraart):
  bis `band` nichts, bis `band + reach` weich auf `radius`. Faltung: Spirale aus `taps` Proben (goldener Winkel, fest, flimmerfrei), danach
  nach Halbmesser zum scharfen Bild gemischt (ab `blend` ganz). Stärke nach Zoom: voll bis `zoomFar`, ab `zoomNear` nur `min`.
  Kosten: ein halber Durchlauf mit `taps` Texturzugriffen je Pixel plus ein Mischdurchlauf plus ein weiteres 8-Bit-Zwischenbild bei `aa`
  (Software-WebGL: etwa 4 bis 8 % der Bildzeit); `PIXEL_BUDGET_3D` begrenzt sie wie die übrige Kette.
- **Höhennebel** (`fog3dpost.js`, Paket „Bodennebel und Lichtschächte“, Schalter `fog` auf Mittel und Hoch, `?fog=0`, `BALANCE.post3d.fog`):
  Weltpunkt aus der Tiefe (`worldAt`: `uInvVP` = Weltmatrix · inverse Projektion der three-Kamera, NDC-Tiefe 2d − 1; Bildebene bei d = 0).
  Höhenprofil ρ(h) = k · (e^(−(h − base)/scale) − e^(−thick/scale)) bis top = base + thick, darüber 0; base = Wasserspiegel + `fog.base`
  (absolute Höhe: Täler und Seen neblig, Kuppen klar, auf allen Karten gleich). `fogDepth(h0, h1, len)` integriert es analytisch über den
  Strahl Bildebene → Punkt (Höhe linear im Weg, auf den Teil unter top gekürzt); JS-Spiegel `fogDepth` für Tests. Deckkraft
  aF = max · (1 − e^(−τ)), k, max, Farbe je Lichtstimmung. Mischung mit dem Dunst aH: Deckkraft 1 − (1 − aH)(1 − aF), Farbe nach Anteilen
  (ohne Nebel genau der alte Dunst). Tiefe 1 (`fogEnd`): tiefes Wasser steht nicht im Tiefenbild und darunter fehlt der Boden, darum
  endet der Strahl dort am Wasserspiegel (`RELIEF.water`); trifft er ihn nicht (Himmel), kein Nebel. Kosten: zwei Matrix-Produkte und einige exp je Pixel.
- **Lichtschächte** (`Shafts3D` in `fog3dpost.js`, Schalter `shafts` nur auf Hoch, `BALANCE.post3d.fog.shafts`): eigener Durchlauf vor dem
  Zusammensetzen in `scale`-Auflösung (8 Bit, Rot = Anteil im Licht), nur mit Nebel in dieser Lichtstimmung und `Sun3D.on` mit Schattenkarte.
  Je Pixel `steps` Proben auf dem Strahl im Teil unter der Decke (fester Versatz je Pixel, kein Flimmern), je Probe Vergleich gegen
  `light.shadow.map.depthTexture` über `light.shadow.matrix` (zwei Programme: PCFShadowMap = Vergleichstextur, `sampler2DShadow`;
  BasicShadowMap der Schattenstufe high mit PCSS = rohe Tiefe, `compareFunction` null, selbst verglichen)
  und `BALANCE.shadows3d.bias`; außerhalb der Karte im Licht; gemittelt nach Nebeldichte. `Post3D.end` liest das Ergebnis mit `shaftVis(z)`:
  vier nächste Texel bilinear, gewichtet mit e^(−|Δz|/`sigma`) gegen die Tiefe an deren Mitten (kantenbewahrend), und dunkelt die Nebelfarbe
  um `k` · (1 − Anteil im Licht) ab. Gelände wirft keinen Schatten in die Karte, also auch keine Schächte.
  Kosten (Software-WebGL, 1,0 MP, nur Verhältnisse): Durchlauf ≈ 1,5 % der Bildzeit, mit dem Hochskalieren zusammen ≈ 4 bis 5 %
  (weniger als Tilt-Shift); geschätzt unter 1 ms auf Desktop-Grafik, darum an auf Hoch (Messregel des Pakets: 2 ms).
- **Tonkurve** (`toneMap(rgb, cfg)` in JS, `toneMapGlsl(cfg)` erzeugt den GLSL-Text aus denselben Werten, `BALANCE.post3d.hdr`): auf den
  hellsten Kanal m; m ≤ `knee` unverändert, darüber f(m) = knee + s · (1 − e^(−(m − knee)/s)), s = 1 − knee (am knee stetig differenzierbar,
  monoton, Grenzwert 1); Kanäle × f(m)/m (Farbton bleibt), dann um `whiten` · t² Richtung Grau f(m) (t = 1 − e^(−(m − knee)/s); Feuerkern
  weißgelb). `knee` 0,95: Weiß (1,0) wird zu 0,98, weiße Dächer verlieren unter 1 Farbstufe.
- **`Bloom3D`** (`bloom3d.js`): `render(gl, srcTexture, w, h, cfg) → THREE.Texture | null`, `dispose()`. `srcTexture` = HDR-Zwischenbild
  (vor der Tonkurve, Werte über 1), `w`, `h` Gerätepixel, `cfg` = `BALANCE.post3d.bloom` (`k`, `threshold`, `radius`, `levels`, `scale`). Darf das
  Ziel wechseln. Gerufen nur bei Stufe `bloom` und `renderer.hdr`; null → `uBloom = 0`, sonst `uBloom = cfg.k`. Stummel: null.
- **`Aa3D`** (`aa3d.js`): `draw(gl, srcTexture, w, h, cfg)`, `dispose()`. Zeichnet `srcTexture` (fertiges 8-Bit-Bild, Farben 0 … 1) ins aktuelle
  Ziel (die Leinwand), `cfg` = `BALANCE.post3d.aa` (`edge`, `edgeMin`, `sub`). Stummel: Kopie 1 : 1 (bitgleich zu `?aa=0`).
- Tests: `test/hdr3d.test.js` (Tonkurve, Werte, Schalter, Ziele je Stufe in Node).

## Glanz (`shade3d.js`, Paket „Glanz – Grundlage“)
Vertrag für die Folgepakete **Fahrzeuge** (`units3d.js`, `wrecks3d.js`, `props3d.js`), **Gebäude** (`kit3d.js` und die Gebäudefamilien) und
**Nässe** (`weather3d.js`, `ways3d.js`). Sie ändern `shade3d.js` und `solids3d.js` nicht; in `BALANCE.gloss3d` nur Werte ihrer Klassen, neue
Klassen nur hinten anfügen (die Reihenfolge ist der Wert von `aGloss`).
- **Klassen** (`BALANCE.gloss3d.classes`, je `gloss` 0 … 1 Glätte, `metal` 0 … 1): `matte` (0, Körper ohne Angabe), `paint`, `metal`, `glass`,
  `sheet`, `brick`, `plaster`, `leaves`, `wet`. `GLOSS_CLASSES` (Namen in Reihenfolge), `glossIndex(name)` → Nummer (unbekannt: Fehler).
  `gloss` 0 heißt matt, auch bei `metal` 1: Alles Glänzende ist mit `gloss` gewichtet.
- **Eckattribut** `aGloss` (float, Klassennummer): `solidsToGeometry` schreibt es, wenn ein Körper `gloss: '<Klasse>'` trägt oder `opts.gloss`
  gesetzt ist (sonst fehlt es, Geometrie wie bisher); `modelTeamGeometry(key, S, pal, { teamGloss: { Rolle: Klasse } })` schreibt es immer
  (Körper-`gloss` vor Teamrolle, sonst 0). Eigene Geometrien (Baukasten, Boden) legen es selbst an oder nehmen eine Klasse als Uniform.
  Ein Shader, der `aGloss` liest, braucht das Attribut in jeder Geometrie (fehlende Attribute haben in WebGL keinen sicheren Wert).
- **Uniforms**: `{ ...eigene, ...GLOSS_UNIFORMS }` in das ShaderMaterial (geteilte Objekte; `setGlossFrame(mood, hdr, on)` setzt sie einmal je
  Bild vor „Objekte“ in `renderer3d.js`): `uGlossTab` (gloss, metal je Klasse; Detail ohne `gloss`: alle 0), `uSkyH`, `uSkyZ` (Himmel je
  Lichtstimmung, `sky`), `uSunSpec` (Sonnenfarbe × `sun.k`), `uGlossHdr` (`hdrMax` bei `renderer.hdr`, sonst 0).
- **Vertex-Shader**: `${GLOSS_VS_GLSL}` einbinden, `varying vec2 vGloss; … vGloss = glossOf(aGloss);` (oder eine feste Klasse über die Tabelle).
- **Fragment-Shader** (`${SHADE_GLSL}`, Achsen wie `vN`: Spielachsen, z oben; `eye = eyeDir()`, `L` = Sonne wie `uLight`, `gm = vGloss`):
  - `envColor(dir)`: Himmel in Richtung `dir`, Verlauf Horizont → Zenit, unter dem Horizont zum Boden (`ground` × Horizont) abgedunkelt; ohne Textur.
    Senkrechte Flächen spiegeln aus der Draufsicht vor allem den Boden; wer dort Himmel zeigen will (Fenster), ruft `envColor` mit `abs(dir.z)`.
  - `shadeSpec(c, n, L, eye, gm)`: Sonnenglanz (Blinn-Phong, Exponent `pMin` … `pMax` log. nach gloss, Normierung (p + 8)/(8π), Fresnel
    Schlick mit F0 = mix(`f0`, c, metal)) plus Spiegelung `envColor(reflect(−eye, n))` × Fresnel × `env`; alles × gloss. Abweichung vom Plan:
    `c` als erster Parameter (Metall färbt den Glanz).
  - `shadeKd(n, eye, gm)`: Anteil der eigenen Farbe (1 bei gloss 0; weniger um die gespiegelte Energie, Metall fast ohne eigene Farbe).
  - `shadeGloss(c, n, L, gm)` = `shade(c, n, L) · shadeKd` (Himmelslicht, Sonne, Kantenlicht wie bisher).
  - `glossOut(diffus, glanz)` → `gl_FragColor` **deckender** Materialien (`transparent: false`): `min(min(diffus, 1) + glanz, 1)`; bei HDR
    Alpha = 1 − Überschuss / `hdrMax` (Überschuss = was der Glanz über 1 hebt; helle matte Farben zählen nicht). Durchsichtige oder
    gemischte Materialien (Alpha < 1, Blending) nehmen `vec4(min(diffus + glanz, 1.0), a)`: Ihr Glanz bleibt bei 1.
  Beispiel (`units3d.js`): `gl_FragColor = glossOut(shadeGloss(col, n, uLight, vGloss) * ao, shadeSpec(col, n, uLight, eyeDir(), vGloss) * ao);`
- **HDR**: Die Klemme (`post3d.clamp`, nach „Objekte“) schneidet Farben bei 1 ab und lässt Alpha (≤ 1) stehen; danach addiert `glossLift`
  (Vollbild-Viereck, feste Mischung `OneMinusDstAlphaFactor`, `OneFactor`, Alpha wieder 1) `hdrMax · (1 − Alpha)` in der Sonnenfarbe der Stimmung.
  Was vor der Klemme im Zwischenbild Alpha < 1 schreibt, ohne Glanz zu sein, würde aufgehellt: Gemessen (Browser, Seed 7, Tag, Winter, Regen,
  Fluss, Nacht, je 5 Ausschnitte) schreiben Gelände, Wasser, Wege, Bodenmarken, Schatten, Gebäude und Wetter Alpha 1 (Blending hält 1). Neue Shader in „Objekte“ prüfen das.
- **Nacht**: `sky.night` fast schwarz, `sun.night` schwach; die Lichtstimmung multipliziert danach ohnehin. **Kosten**: kein Texturzugriff,
  matte Flächen springen in `shadeSpec` sofort zurück; ein Vollbild-Viereck je Bild bei HDR. Tests: `test/glanz3d.test.js` (JS-Spiegel
  `shadeSpecJs`, `shadeKdJs`, `glossOutJs` aus denselben Konstanten wie das GLSL).
- **Gebäude** (Paket „Glanz – Gebäude“, `kit3d.js`): `Kit3D` schreibt `aGloss` immer (Puffer `g`; wer Ecken an `vert()` vorbei kopiert,
  nimmt `g` mit, sonst wirft `geometry()`). Klasse je Fläche `kitGloss`: Option `gloss` geht vor, Bodenflächen, Glut und Teamfarbe matt,
  Fenster (Leuchtwert < 96, `winsAt`, `archWins`, `fanWin`) `glass`, sonst nach dem Foto (`MAT_GLOSS`: Blech `sheet`, Ziegel und Dachziegel
  `brick`, Putz und Beton `plaster`, Lack `paint`). Glasflächen ohne Fensterwert (Sheddach-Verglasung, Glasfassade, Oberlicht) tragen
  `gloss: 'glass'`. Shader: Sonnenglanz × Schlagschatten, Spiegelung bleibt; Glas spiegelt mit `abs(dir.z)` und verstärkt
  (`BALANCE.build3d.gloss.window`), beleuchtete Fenster nachts kaum (`litNight`); Verwitterung (`roof`, `wall`) und Schnee mindern gloss.
  Deckend `glossOut`, halb durchsichtig (Dach der Überdachung) bei 1 begrenzt. Tests: `test/glanzgebaeude3d.test.js`.

## Zerstörung (`damage3d.js`, Paket „Zerstörung – Grundlage“)
Schaden in Stufen ohne eigene Geometrie je Stufe; Vertrag für das Folgepaket **Trümmer und Brand**.
- **Stufen**: `damageStage(d)` (Schadensanteil 0 … 1 → 0 … 3 nach `BALANCE.ruin3d.stages`, Grenzen 0,25 / 0,5 / 0,75 gehören zur höheren
  Stufe), `hpDamage(hp, maxHp)`, `RUINED` = 4 (eingestürzt, zerstört; das Bild ist dann Schutt aus `rubble3d.js`). Quellen: Stadtzellen und
  Großbauten (`c.ents` hp/`def.hp`, Mitte des Großbaus), Häuser der Kartenstadt (`garrison.js` hp/maxHp, `ruined`), Militärgebäude (`b.hp`,
  nur fertige; Baustellen ohne Schaden).
- **Attribut** `aDmg` (float je Instanz, Stufe / 3): `Town3D` legt je Satz ein `InstancedBufferAttribute` an und hängt es über eine Hülle
  (`withDmg`: teilt Attribute und Index der Grundgeometrie, `userData.base`) an Mesh und Schattenwerfer; `dropDmg` gibt nur die Hülle frei.
  `add(b, h, dmg)` nimmt den Schadensanteil. Fehlt das Attribut (andere Shader des Baukastens), gilt `defaultAttributeValues.aDmg = 0`.
- **Shader** (`DMG_GLSL`, `DMG_TINT_GLSL`, eingebunden im Fragment-Hauptteil von `kit3d.js`, gilt für Stadt, Kartenstadt, Werke, Großbauten,
  Regierungsgebäude, Fliegerhorst und Militär): Rauschen in Objektkoordinaten (`vDmgO`, Saat aus der Instanzlage), Kanten auf ein
  Ziegelraster (`brick`). Stufe 1 Einschüsse in Gruppen (`shots`) und Rußfahnen nach oben (`soot`); Stufe 2 Löcher in Wänden (`wall`,
  `discard` ab `minH`) und Dach (`roof`), Rand verkohlt (`rim`); Stufe 3 mehr Löcher, großteils verkohlt. Schwellen aus der gemessenen
  Verteilung (`dmgThreshold`), damit die Werte Flächenanteile sind. Dachlöcher zeigen das dunkle Innere (`inside`), Wandlöcher sind offen:
  Rückseiten (`gl_FrontFacing`) und der **Innenboden** (`aInfo.z` = 5, von `Kit3D.box` in `floor` Höhe für Körper ab 6 hoch am Boden;
  `floor: false` schaltet ab) dunkel, Sonne fällt nur durch die Schattenkarte hinein. Fensterlicht nachts nach `lit` je Stufe.
- **Schattenkarte**: `customDepthMaterial` = `makeDamageDepthMaterial()` (MeshDepthMaterial mit `discard` über `dmgCut`, ein Programm),
  Löcher in Dach und Wand werfen Licht. `material.side` ist `DoubleSide` nur, wenn ein Satz eine Instanz ab Stufe 2 hat (Zähler `open`),
  sonst `FrontSide` wie vorher (Wechsel ohne neues Programm).
- **Draw-Calls**: unverändert (eine Geometrie je Variante, Stufe nur im Attribut; Militär: die dunklere Variante im Schlüssel entfällt).
  Statische Sätze werden nur bei Stufenwechsel neu gefüllt: `DamageWatch.stamp` geht in `_townStamp` ein, ein Treffer innerhalb der Stufe
  lädt nichts hoch.
- **Ereignisse** `renderer.damageEvents` (Array, je Bild neu, leer ohne Wechsel; `scanDamage(game, watch)` in `objects3d`, unabhängig von
  Sicht und Nebel, erster Blick auf ein Gebäude ohne Ereignis, neue Partie: `reset`):
  `{ kind: 'city' | 'house' | 'mil', id, x, y, w, h, from, to, ref }`: `id` fester Schlüssel je Gebäude, `x, y` Mitte, `w, h` Maß in Welt-px,
  `from`/`to` Stufe 0 … 3 oder `RUINED`, `ref` Stadt (`city`), Haus oder Gebäude. Militär: Verschwinden zählt als `to = RUINED`, Abriss
  (`demolished`) nicht. Wer Ereignisse zeigt, prüft Nebel und Ausschnitt selbst.
- Werte: `BALANCE.ruin3d` (nur Optik). Tests: `test/zerstoerung3d.test.js`; Fotos: `node tools/zerstoerungshots.mjs <ordner>` (`docs/testen.md`).
- **Trümmer und Brand** (Paket „Zerstörung – Trümmer und Brand“, `fx3d.js`, `lights3d.js`, `camera3d.js`, `BALANCE.fx3d.ruin`): baut unverändert
  auf `renderer.damageEvents` und `damageStage()` auf (reine Darstellung ohne `game.rng`, Zufall über `scarRng` aus Ort und Zeit, Obergrenzen
  `maxPerFrame`, `maxBursts`, `maxParticles`, `maxFires`). `ruinBurstsFromEvents` übernimmt Schadenszunahmen (`to > from`, im Nebel gefiltert);
  `ruinBurstParticles` / `ruinBursts3d` erzeugen beim Stufenwechsel Staubwolke aus Öffnungen und Trümmer im Bogen (Brocken, Ziegel, glitzerndes
  Glas, skaliert über `ruinScale` nach Gebäudegröße, `after = 0` auf Niedrig aus) und beim Einsturz (`to = RUINED`) zusätzlich eine große
  Staubwalze am Boden sowie kurzes Kamerawackeln (`collapseShakeEvents` über `shakeOffset`). Stufe-3-Gebäude (`stage3Buildings`: Stadtzellen,
  Häuser, Militär ohne Mauern/Tore) brennen mit Fensterflammen (`stage3Fire3d`, `EMIT.fire` für HDR über `BALANCE.post3d.emit.fire`), dichtem
  Rauch mit Feuerschein (`fireLitWeight`) und als Gefechtslicht-Quellen in `fireSources`. Tests: `test/zerstoerung-truemmer.test.js`.

## Licht und Schatten (`sun3d.js`)
- Licht der Objekte (`shade3d.js`, `SHADE_GLSL`): Himmelslicht nach Neigung der Fläche (oben hell, unten dunkel), Sonne mit warmem, Eigenschatten mit kühlem Ton, Kantenlicht quer zum Blick; gemeinsam für Einheiten, Wracks, Props, Natur, Baumrinde und Baukasten (Bodenflächen ausgenommen); Glanz: Abschnitt „Glanz“.
- Sonne = `lightVec` (wie Bodenlicht): feste Himmelsrichtung `LIGHT_AZ` (`render/ground.js`), dreht nicht mit der Kamera (Paket „Sonne fest“;
  bei Drehung 0 Licht von rechts oben im Bild). Gemalte Schatten der Stufe „Aus“ folgen ihr über `camera.sunShift` bzw. `sunSkew` (`mapprops.js`), in 3D mit der Höhe der Lichtstimmung (`BALANCE.lights3d.elev`). Farbe der Stimmung: `screen3d.drawMood` (pixelgleich zu `render/mood.js`).
- Lichter (`lights3d.js`, Durchlauf „Lichter“ nach „Wetter“): Gebäude (Ebene `GLOW`) noch einmal mit `setKitGlow` (nur leuchtende Fenster und Lampen, `discard` für alles andere, additiv) und Lichtflecken der Laternen/Häuser sowie Gefechtslicht-Quellen jenseits von N (Scheiben, Tiefentest gegen „Objekte“) rein additiv direkt in den WebGL-Bildpuffer; Kriegsnebel-Dämpfung (Nebeltextur `uFog`, Schalter `uFogOn`) erfolgt direkt in beiden Shadern.
- Gefechtslicht (Paket „Gefechtslicht“, `shade3d.js`, `lights3d.js`, `BALANCE.lights3d.flash`, Schalter `BALANCE.detail3d.levels.*.pointLights` je Stufe eine Zahl: Niedrig 0, Mittel 4, Hoch 8, höchstens `pointMax`): Die stärksten N (`pointLightMax` im Renderer) Quellen aus Mündungsfeuer, Explosionen (`flashSources`) und ruhig flackernden Bränden brennender Wracks, Häuser, Gebäude und Fahrzeuge (`fireSources`) wählt `selectCombatLights` (nach Stärke und Nähe zur Bildmitte) aus; `setPointLights` lädt sie einmal je Bild in die gemeinsame Uniform-Liste `POINT_LIGHT_UNIFORMS` (`uPtPos`, `uPtCol`, `uPtN`, mit Stimmungsausgleich gegen `MOODS` und `pointHdr` bei HDR). `shadePoints` in `SHADE_GLSL` wertet Abfall, Diffusanteil und Glanz (`specLobe`) in den Objekt- und Boden-Shadern aus (`units3d.js`, `wrecks3d.js`, `props3d.js`/`bridge3d.js`, `trees3d.js`, `nature3d.js`, `ground3d.js` nach `wetGround`, `ways3d.js`, `kit3d.js`); HDR-Überschuss geht über `glossOut` und `glossLift` (nachts in der warmen Gefechtslichtfarbe). Nur Quellen jenseits von N bleiben additive Bodenflecken; Stufe Niedrig hat `uPtN = 0` und bleibt unverändert. `kit3d.js` hat den Aufruf ebenfalls (Wände und Dächer, ohne beleuchtete Fenster). Kosten (Gesamtabnahme): Mikrotest je Licht ≈ 0,85× der übrigen Beleuchtung im schlimmsten Fall (ohne Sprung bei Lichtern außer Reichweite).
- Schattenfänger statt Boden-Shader (käme ein Bild zu spät): in „Objekte“ nach dem Bodenmarken-Quad Tiefe löschen, Render 1 mit Ebene
  `CATCH` (Karte aus Werfern auf `CAST`, Fänger = Bodennetz mit `ShadowMaterial`), Tiefe löschen, Render 2 Ebene 0.
- Weiche Schatten (Paket „Weiche Schatten“, `BALANCE.shadows3d.soft`): `sun3d.js` ersetzt `THREE.ShaderChunk.shadowmap_pars_fragment` einmal zentral vor dem ersten Kompilieren (Kennzeichen `SOFT_SHADOW_MARKER`), sodass Schattenfänger und Baukasten (`kit3d.js` unverändert) exakt dasselbe Verfahren nutzen. Feste Vogel-Poisson-Scheibe ohne Drehung je Bildpixel (kein Flimmern beim Verschieben oder Zoomen). In three r187 nutzt Stufe `mid` `PCFShadowMap` (`sampler2DShadow`, feste Poisson-Filterung) und Stufe `high` `BasicShadowMap` (rohe Tiefenkarte `sampler2D` für PCSS: Blockersuche, Halbschattenbreite aus Abstand Empfänger–Blocker und `sunSize`, dann Poisson-Filter).
- Karte: Bildecken × Geländehöhen im Lichtraum + `margin`, Größe auf `snap` gerundet, Mitte aufs Texel-Raster.
- Werfer: `castShadow`, `layers.enable(CAST)`. Empfangen: nur Baukasten (`lights: true`).
- Grobe Werfer (Paket „Schattenwerfer und Fernform 3D“): Bäume und Gebäudefamilien mit `lod` (`town`, `works`, `maptown`) werfen bei feiner
  Anzeige über ein eigenes `InstancedMesh` mit der groben Form nur auf `CAST`; `instanceMatrix` ist mit dem Anzeige-Mesh geteilt (ein Puffer,
  einmal hochgeladen, Static-Cache gilt für beide), das Anzeige-Mesh verlässt `CAST`. Bei grober Anzeige wirft das Anzeige-Mesh selbst.
  `Town3D.stats()` zählt `shadowCalls`, `shadowTris`, `casters`.
- Kleinkram je Stufe (`BALANCE.shadows3d.noCast`, auf Mittel: Bank, Ballen, Kiste, Farn): `Renderer3D.setShadows` → `setNoCast` in
  `Props3D` und `Nature3D` schaltet ganze Sätze von `CAST` ab (Anzeige und Draw-Calls im Bild unverändert, auch für später angelegte Sätze);
  `Renderer3D.noCast3d` lässt `isoShadows` für Bank, Ballen und Kiste dann den gemalten Fußschatten malen (Farn ohne).
- `shadowSide`: `DoubleSide`, wo dünne, offene Teile werfen (Büsche, Bäume, Props, Einheiten, Wracks); `BackSide` (nur lichtabgewandte
  Flächen) für die geschlossenen Körper von Felsen, Tieren (`solidMat`) und Brücken. Materialien teilen sich alle Modelle eines Moduls.
- Schatten-Signatur (`Sun3D.changed`): Stufe, Schattenkamera, Lichtrichtung und je sichtbarem Werfer Kennung, Ebenen, Geometrie, Material,
  Instanzzahl und `instanceMatrix.version`. `gl.shadowMap.needsUpdate` nur bei geänderter Signatur, neu gebauter statischer Schicht oder
  dynamischen Werfern im Bild (Einheiten, Wracks, Tiere, Kisten, wehende Fahnen, `Renderer3D.shadowRedraw`); sonst bleibt die Karte stehen.

## Achsen (`camera3d.js`)
- Kinder einer Wurzelgruppe (`groundRoot`, `objRoot`) liegen in Weltkoordinaten: x, y wie im Spiel, z = Höhe in Welt-px.
- Wurzelgruppe: three X = x, three Y = z · `HEIGHT_SCALE` (oben; `render/camera.js`, seit Paket „Echte Höhen“ 1, früher 1/cos 30°), three Z = y. Spiegelnd; three kehrt den Umlaufsinn
  selbst um. Flächen in Bild- oder Clip-Koordinaten (Billboards, Erdschnitt) brauchen `side: DoubleSide`.
- Kamera orthografisch, 30° nach unten, Blick entlang −`camera.depthDir()`, Drehung aus `ROT[cam.rot]`; Bildbreite = viewW / zoom.
- Perspektive (Paket „Perspektive“, `camera.fov` > 0, im Spiel `BALANCE.camera3d.fov`): `PerspectiveCamera` (`makePerspCamera`) im Abstand
  `camera.dist()` = viewH / (2 · zoom · tan(fov/2)) vor dem Kartenpunkt der Bildmitte; dort gilt der Zoom. `camera.project(x, y, h)` ist dieselbe
  Zentralprojektion, `screenToWorldAt(sx, sy, h)` der Sichtstrahl gegen die Ebene h, `projectUp` für Balken und Schilder, `groundMatrixAt` und
  `setIsoGround(…, ax, ay)` die örtliche Bodenebene an einem Punkt. Ohne Angabe (`new Camera()`, Editor, Tests) bleibt fov = 0 und alles bitgleich.
- Bodenmarken mit Perspektive: Boden, Markierungen, Schatten und Bodenteile der Effekte malen mit der parallelen Bodenmarken-Kamera
  (`Renderer3D.decalView`, `decalPass`) in eine Leinwand, die den ganzen sichtbaren Boden umfasst (höchstens `DECAL_AREA` Bildflächen);
  `screen3d.drawDecalsProjected` legt sie als projizierte Textur auf die Boden-Kacheln (Leinwandstelle affin aus x, y, Höhe). Die Maler
  bleiben unverändert; was im Bild aufrecht steht (Balken, Schilder), rechnet mit der perspektivischen Kamera.
  Ergebnis: `projectWorld(x, y, h)` = `camera.worldToScreen(x, y)` (Prüfung `tools/smoke-3d.mjs`, unter 1 px).
- Freie Kamera (nur `three`): Drehung `rot · 90° + turn` (`camera.axes()` statt `ROT[rot]`, `turn` in ±45°, `rot` = nächste Vierteldrehung für die
  Wahl gemalter Bilder), Neigung `tilt` 30° … 60° (`tiltNow`, Boden `squash` = sin, Höhen `heightK` = cos · `HEIGHT_SCALE`, `heightPx(h)`); Bild → Welt mit Gelände
  über den Sichtstrahl (`rayToGround`, vorderste Fläche). Bei turn 0 und 30° rechnet der Boden bitgleich wie vorher (Test `test/freecam.test.js`).
- Pixeldichte: `gl.setPixelRatio(dpr)`.


## Spuren

`Tracks3D` liest sichtbare Fahrzeugbewegungen und neue Einschläge aus dem Spiel. Die CPU liefert Vierecke in Weltkoordinaten.
Die GPU stempelt sie ohne Rücklesen per Max-Mischung in eine RGBA8-Textur (Spur, Brand, Asche, Frische). Bei 11.072 × 11.072
Weltpixeln sind das 1.846 × 1.846 Texel bzw. 13.630.864 Byte ohne Tiefenpuffer und Mipmaps. Alle acht Spielsekunden zieht ein
Durchlauf pro Kanal ganze 8-Bit-Stufen ab. Bodenfarbe mischt die Spuren vor der Nässe ein, die Straßenebene deckt die meisten Spuren ab.
Grasspitzen und Wurzeln bleiben auf verbrannten Flächen ausgeblendet. Die Textur entsteht beim ersten Stempel und beginnt nach Laden
eines Spielstands leer. „Niedrig“ gibt sie frei.
