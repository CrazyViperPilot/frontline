# js/render3d/ – Darstellung mit three.js (Plan `docs/plan-3d.md`, Test: Ansicht „3D“, `?three=1`)

Liest den Spielzustand, ändert ihn nie. Darf `js/render/` lesen (Kamera, Farben, Sprite-Cache), nie umgekehrt.
three nur aus `../vendor/three/three.module.min.js` (Regel 5).

- `renderer3d.js` – `Renderer3D` (Unterklasse von `Renderer`, gleiche Schnittstelle), `make3D` (WebGL, Rückfall null)
- `ground3d.js` – 3D-Boden: 512-px-Kacheln (`tileIndex`, Trocken-Liste ohne `discard`), Erdschnitt, Wasser. `Ground3D`
- `fog3d.js` – 3D-Nebel: Kriegsnebel (`FS_FOG`) auf den Boden-Kacheln, Textur aus `fogData`. `Fog3D`
- `fx3d.js` – Effekte als Teilchen (Feuerball, Leuchtspur, Granate, Rauch, Feuer), ein Draw-Call, Durchlauf „Effekte“. `Fx3D`, `effect3d`, `smoke3d`
- `units3d.js` – Einheiten als InstancedMesh (Wanne, Turm, Teamfarbe je Instanz, Lackfoto). `Units3D`
- `wrecks3d.js` – Fahrzeugwracks (verkohlt, Turm verdreht/abgesprengt, sinkend, Instancing). `Wrecks3D`
- `trees3d.js` – Bäume als InstancedMesh je Form, grob fern. `Trees3D`, `treeGeometry`
- `nature3d.js` – Büsche, Felsen, Tiere je Form instanziert (`bush3d` …, `nature3dOn`). `Nature3D`
- `props3d.js` – Props der Karte, Autos, Bänke, Ballen, Kisten je Form instanziert (`prop3d`, `props3dOn`). `Props3D`, `formsOf`
- `sun3d.js` – Sonne, Schattenkarte über dem Ausschnitt, gekachelter Schattenfänger, Stufen. `Sun3D`, `CATCH`, `CAST`
- `billboards.js` – gemalte Bilder (`blit`) als Vierecke aus einem Atlas (≤ 4 Seiten). `Billboards`
- `camera3d.js` – three-Kamera aus `Camera`: `makeWorldRoot`, `syncIsoCamera`, `projectWorld`, `clipDepth`
- `testscene.js` – Prüfwürfel (`?cubes=1`). `probePoints`, `buildTestCubes`
- `solids3d.js` – Körperliste → Geometrie: `solidsToGeometry`, `teamSolidsToGeometry`, `modelGeometry`, `modelTeamGeometry`
- `kit3d.js` – Gebäude-Baukasten (Teile wie isokit.js). `Kit3D`, `makeKitMaterial`, `setKitFrame`, `kitMesh`
- `town3d.js` – Gebäudefamilien (Stadthäuser 1 × 1, Werke, Großbauten, Militär), InstancedMesh je Variante. `townGeometry`, `FAMILIES`, `Town3D`
- `works3d.js` – Werke aus dem Baukasten, Teamfarbe je Instanz. `worksGeometry`, `worksKey`
- `bigbuild3d.js` – Kaserne, Fabrikhalle, Lagerhalle, Güterbahnhof, Universität aus dem Baukasten. `bigGeometry`, `uniGeometry`
- `gov3d.js` – Regierungsgebäude und Regierungsviertel (Teamdrehung, Gruppenmaske). `hallGeometry`, `quarterGeometry`
- `mil3d.js` – Militärgebäude (FOB, Mauer, Tor, Mörser, Flak, Phalanx, Turm, Bohrer, Baustellen), Ausbauten. `milGeometry`, `fortGeometry`
- `airbase3d.js` – Fliegerhorst (Stellplatz, Shelter, Tower, Tank, Depot), Dach/Röhre durchsichtig. `airbaseGeometry`, `airbaseGlass`
- `site3d.js` – Baustellen der Stadt (5 Abschnitte, n = 1 bis 3, Gerüst, Kran, Planen). `siteGeometry`, `siteKey`
- `rubble3d.js` – Schutt (Kartenstadt, Stadtzellen, Gebäude-Wracks) aus `rubblePlan`, 16 Varianten. `rubbleGeometry`, `rubbleKey`
- `bridge3d.js` – Brücken (Pfeiler, Fahrbahn, Geländer, zerstört, Wiederaufbau) und Furtstangen (`bridge3dOn`). `Bridge3D`, `bridgeSolids`
- `ways3d.js` – Bodenschicht: Straßen, Wege, Gleise, Felder, Pflaster auf Boden-Kacheln, Schienen als Körper (`ways3dOn`). `Ways3D`, `railGeometry`
- `weather3d.js` – Wetter in 3D: Regen mit Ringen, Schnee, Nebelbänke (Teilchen, Tiefentest), nasser Boden (`weather3dOn`). `Weather3D`, `weatherShares`, `wetGround`
- `lights3d.js` – Tag und Nacht: Durchlauf „Lichter“ (Fenster, Laternen, Lichtflecken additiv, Mündungsfeuer und Explosionen als Licht, gekachelte Nebelmaske). `Lights3D`, `lightSources`, `flashSources`, `GLOW`
- `maptown3d.js` – Kartenstadt (Häuser, Hallen, Fabriken, Mauern, Zug, Turm, Mast), Leitung als Linien. `mapTownGeometry`, `Wires3D`

## Besonderheiten
- 3D-Gegenstück eines Iso-Malers: Hook im Maler (`house3d`, `tree3d`, `bush3d` …, nur im Durchlauf „Objekte“), Schalter `…3dOn` im Renderer.
- Schichtung, Hooks, Licht und Schatten, Achsen: `docs/architektur/render3d.md`.
