# js/render3d/ – Darstellung mit three.js (einzige Darstellung, WebGL2)

Liest den Spielzustand, ändert ihn nie. Darf `js/render/` lesen (Kamera, Farben, Sprite-Cache), nie umgekehrt.
three nur aus `../vendor/three/three.module.min.js` (Regel 5).

- `renderer3d.js` – `Renderer3D` (Unterklasse von `Renderer`), `make3D` (null ohne WebGL2)
- `ground3d.js` – 3D-Boden: 512-px-Kacheln (`tileIndex`), Erdschnitt, Wasser. `Ground3D`
- `fog3d.js` – 3D-Nebel: Kriegsnebel (`FS_FOG`) auf den Boden-Kacheln. `Fog3D`
- `fx3d.js` – Effekte als Teilchen. `Fx3D`, `effect3d`, `smoke3d`, `aftermath3d`
- `units3d.js` – Einheiten als InstancedMesh (Teamfarbe je Instanz, Lackfoto). `Units3D`
- `wrecks3d.js` – Fahrzeugwracks (verkohlt, Turm verdreht, sinkend). `Wrecks3D`
- `trees3d.js` – Bäume als InstancedMesh je Form, grob fern. `Trees3D`, `treeGeometry`
- `nature3d.js` – Büsche, Felsen, Tiere (`bush3d`, `rock3d`, `animal3d`). `Nature3D`
- `grass3d.js` – Gras im Wind nahe der Kamera (Detail „Hoch“). `Grass3D`
- `props3d.js` – Props der Karte, Autos, Bänke, Ballen, Kisten (`prop3d`, `crate3d`). `Props3D`, `formsOf`
- `sun3d.js` – Sonne, Schattenkarte, gekachelter Schattenfänger, Stufen. `Sun3D`, `CATCH`, `CAST`
- `billboards.js` – gemalte Bilder (`blit`) als Vierecke aus einem Atlas. `Billboards`
- `camera3d.js` – three-Kamera aus `Camera`: `makeWorldRoot`, `makePerspCamera`, `syncIsoCamera`, `projectWorld`
- `testscene.js` – Würfel (`?cubes=1`)
- `solids3d.js` – Körperliste → Geometrie: `solidsToGeometry`, `teamSolidsToGeometry`, `modelGeometry`, `modelTeamGeometry`
- `index3d.js` – gleiche Ecken zusammenlegen. `indexGeometry`, `joinIndex`
- `kit3d.js` – Gebäude-Baukasten (Teile wie isokit.js). `Kit3D`, `makeKitMaterial`, `setKitFrame`, `setKitGlow`
- `town3d.js` – Gebäudefamilien (Stadthäuser, Werke, Großbauten, Militär), InstancedMesh je Variante. `townGeometry`, `FAMILIES`, `Town3D`
- `works3d.js` – Werke aus dem Baukasten, Teamfarbe je Instanz. `worksGeometry`, `worksKey`
- `bigbuild3d.js` – Kaserne, Fabrikhalle, Güterbahnhof, Lager, Universität aus dem Baukasten. `bigGeometry`, `uniGeometry`
- `gov3d.js` – Regierungsgebäude und Regierungsviertel (Teamdrehung, Gruppenmaske). `hallGeometry`, `quarterGeometry`
- `mil3d.js` – Militärgebäude (FOB, Mauer, Tor, Mörser, Flak, Turm, Bohrer …), Ausbauten. `milGeometry`, `fortGeometry`
- `airbase3d.js` – Fliegerhorst (Stellplatz, Shelter, Tower …), Dach/Röhre durchsichtig. `airbaseGeometry`, `airbaseGlass`
- `site3d.js` – Baustellen der Stadt (5 Abschnitte, Gerüst, Kran, Planen). `siteGeometry`, `siteKey`
- `rubble3d.js` – Schutt (Kartenstadt, Stadtzellen, Wracks), 16 Varianten. `rubbleGeometry`, `rubbleKey`
- `bridge3d.js` – Brücken (auch zerstört, im Bau) und Furtstangen. `Bridge3D`, `bridgeSolids`
- `ways3d.js` – Bodenschicht: Straßen, Wege, Gleise, Felder, Pflaster, Schienen. `Ways3D`, `railGeometry`
- `weather3d.js` – Wetter in 3D: Regen, Schnee, nasser Boden. `Weather3D`, `weatherShares`, `wetGround`
- `lights3d.js` – Durchlauf „Lichter“ (Fenster, Laternen, Schein). `Lights3D`, `lightSources`, `flashSources`, `GLOW`
- `shade3d.js` – Licht und Glanz der Objekte (GLSL). `SHADE_GLSL`, `setGlossFrame`
- `outline3d.js` – Tiefenbild, Umrisslinien. `Outline3D`
- `post3d.js` – Nachbearbeitung, HDR-Bildkette (Dunst, Tonkurve, Farben). `Post3D`, `toneMap`
- `bloom3d.js` – Bloom aus dem HDR-Zwischenbild (Vertrag: `docs/architektur/render3d.md`). `Bloom3D`
- `aa3d.js` – Kantenglättung des fertigen Bildes. `Aa3D`
- `dof3d.js` – Tilt-Shift: Unschärfe zu den Bildrändern. `Dof3D`, `dofCoc`
- `screen3d.js` – Bodenmarken, Wetterschleier, Lichtstimmung. `Screen3D`, `composeVeil`
- `maptown3d.js` – Kartenstadt (Instanzfarbe, LOD), Leitungen. `mapTownGeometry`, `mapTownColor`, `Wires3D`

- `tracks3d.js` – Spuren und Brand. `Tracks3D`

## Besonderheiten
- Aussehen nur hier (Regel 12). Hooks (`house3d`, `mil3d` …) im Durchlauf „Objekte“ (`layers/isoitems.js`).
- Schichtung, Hooks, Licht/Schatten, Achsen: `docs/architektur/render3d.md`.
