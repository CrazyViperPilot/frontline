# js/render3d/ – Darstellung mit three.js (einzige Darstellung, WebGL2)

Liest den Spielzustand, ändert ihn nie. Darf `js/render/` lesen (Kamera, Farben, Sprite-Cache), nie umgekehrt.
three nur aus `../vendor/three/three.module.min.js` (Regel 5).

- `renderer3d.js` – `Renderer3D` (Unterklasse von `Renderer`), `make3D` (null ohne WebGL2)
- `ground3d.js` – 3D-Boden: 512-px-Kacheln (`tileIndex`), Erdschnitt, Wasser. `Ground3D`
- `fog3d.js` – 3D-Nebel: Kriegsnebel (`FS_FOG`) auf den Boden-Kacheln. `Fog3D`
- `fx3d.js` – Effekte als Teilchen (Rauchsäulen, Flammen, Rußkragen, Staubfahnen). `Fx3D`, `effect3d`, `smoke3d`, `aftermath3d`, `vehicleDust3d`
- `units3d.js` – Einheiten als InstancedMesh (Teamfarbe je Instanz, Lackfoto). `Units3D`
- `wrecks3d.js` – Fahrzeugwracks (verkohlt, Turm verdreht, sinkend). `Wrecks3D`
- `trees3d.js` – Bäume als InstancedMesh je Form, grob fern. `Trees3D`, `treeGeometry`
- `nature3d.js` – Büsche, Felsen, Tiere. `Nature3D`
- `grass3d.js` – Gras im Wind nahe der Kamera (Detail „Hoch“). `Grass3D`
- `props3d.js` – Props der Karte, Autos, Bänke, Ballen, Kisten (`prop3d`, `crate3d`). `Props3D`, `formsOf`
- `sun3d.js` – Sonne, Schattenkarte, gekachelter Schattenfänger, Stufen. `Sun3D`, `CATCH`, `CAST`
- `billboards.js` – gemalte Bilder (`blit`) als Vierecke aus einem Atlas. `Billboards`
- `camera3d.js` – three-Kamera aus `Camera`. `makeWorldRoot`, `syncIsoCamera`, `projectWorld`
- `testscene.js` – Würfel (`?cubes=1`)
- `solids3d.js` – Körperliste → Geometrie: `solidsToGeometry`, `modelGeometry`, `modelTeamGeometry`
- `index3d.js` – gleiche Ecken zusammenlegen. `indexGeometry`, `joinIndex`
- `kit3d.js` – Gebäude-Baukasten (Patina, Winterlaub). `Kit3D`, `makeKitMaterial`, `setKitFrame`, `setKitGlow`
- `damage3d.js` – Schadensstufen (`aDmg`, Löcher, Ruß). `damageStage`, `scanDamage`
- `town3d.js` – Gebäudefamilien als InstancedMesh. `townGeometry`, `FAMILIES`, `Town3D`
- `townstyles3d.js` – 1×1-Stile (Wohnen/Gewerbe). `townStyleBuilder`
- `townplots3d.js` – Mehrzell-Gebäude. `townPlotGeometry`, `townPlotKey`, `glassBox`
- `skyline3d.js` – Wolkenkratzer, Büros (Office City). `skylineGeometry`
- `works3d.js` – 2×2-Werke, Teamfarbe je Instanz. `worksGeometry`, `worksKey`
- `megaworks3d.js` – 4×4-Megawerke, Teamfarbe, FX. `megaWorksGeometry`, `megaWorksKey`, `megaWorksFx`
- `bigbuild3d.js` – Kaserne, Fabrikhalle, Bahnhof, Lager, Uni. `bigGeometry`, `uniGeometry`
- `gov3d.js` – Regierungsgebäude und -viertel. `hallGeometry`, `quarterGeometry`
- `mil3d.js` – Militärgebäude (FOB, Mauer, Flak …). `milGeometry`, `fortGeometry`
- `airbase3d.js` – Fliegerhorst, Dach/Röhre durchsichtig. `airbaseGeometry`, `airbaseGlass`
- `site3d.js` – Baustellen der Stadt (Gerüst, Kran). `siteGeometry`, `siteKey`
- `rubble3d.js` – Schutt (Kartenstadt, Stadt, Wracks). `rubbleGeometry`, `rubbleKey`
- `bridge3d.js` – Brücken (auch zerstört, im Bau), Furtstangen. `Bridge3D`, `bridgeSolids`
- `ways3d.js` – Bodenschicht: Straßen, Wege, Gleise, Felder, Pflaster. `Ways3D`, `railGeometry`
- `weather3d.js` – Wetter in 3D: Regen, Schnee, Nässe. `Weather3D`, `weatherShares`, `wetGround`
- `lights3d.js` – Lichter (Fenster, Laternen, Schein). `Lights3D`, `lightSources`, `flashSources`, `GLOW`
- `shade3d.js` – Licht und Glanz (GLSL). `SHADE_GLSL`, `setGlossFrame`
- `outline3d.js` – Tiefenbild, Umrisslinien. `Outline3D`
- `post3d.js` – Nachbearbeitung, HDR-Kette. `Post3D`, `toneMap`
- `fog3dpost.js` – Höhennebel, Lichtschächte. `fogDepth`, `Shafts3D`
- `bloom3d.js` – Bloom aus HDR. `Bloom3D`
- `aa3d.js` – Kantenglättung. `Aa3D`
- `dof3d.js` – Tilt-Shift (Unschärfe). `Dof3D`, `dofCoc`
- `screen3d.js` – Bodenmarken, Schleier, Stimmung. `Screen3D`, `composeVeil`
- `maptown3d.js` – Kartenstadt (Instanzfarbe, LOD), Leitungen. `mapTownGeometry`, `Wires3D`
- `tracks3d.js` – Spuren und Brand. `Tracks3D`

## Besonderheiten
- Aussehen nur hier (Regel 12); Hooks in `layers/isoitems.js`; Details: `docs/architektur/render3d.md`.
