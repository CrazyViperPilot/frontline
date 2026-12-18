# js/render/ – Darstellung (liest den Spielzustand, ändert ihn nie)

Bild in 3D: `../render3d/`. Hier: Kamera, Daten der Modelle, Bodenschicht, Oberfläche. Ebenen des Renderers: `layers/`.

- `renderer.js` – Einstieg, nur Re-Export aus `layers/`. `Renderer`, `makeFogLayer`, `updateFogLayer`
- `camera.js` – Ausschnitt, Zoom, Drehung, Neigung, Perspektive, Welt ↔ Bildschirm (`project`, `screenToWorldAt`). `Camera`, `ROT`, `ISO_K`
- `color.js` – Farb- und Rechenhilfen aller Malmodule. `rgbOf`, `mix`, `clamp`, `hashXY`
- `spritecache.js` – malt jede Bildvariante je Maßstab einmal, danach nur `drawImage`. `sprite`, `peek`, `blit`
- `materials.js` – Materialfotos (Ziegel, Putz, Dach …) über Flächen. `texWall`, `wallMat`, `roofMat`
- `isokit.js` – gemeinsame Bauteile gemalter Gebäude (Wände, Dächer, Zylinder, Bäume, Fahrzeuge), Iso `G`
- `sprites.js` – einfache Formen von oben für Einheiten, Tiere (Karteneditor: Kisten); Farbhilfen `shade`, `tint`, `hexA`
- `iso.js`, `isobuild.js` – Bodenebene und Höhen (`buildingHeight`, `unitLift`); Plan des Schutts (`rubblePlan`)
- `unitpaint.js` – Einheiten als Körperlisten (Familien in `units/`), Lackierung, Schatten für „Schatten Aus“. `unitModel`, `PAINT`
- `fx.js` – Maße und Farben der Effekte für `render3d/fx3d.js`; Bodenteile (Feuerschein, Krater, Minen). `partsOf`, `drawEffect`, `drawCrater`
- `marks.js` – Auswahlring, Balken, Stern, Befehlsmarken, Sammelpunkt-Fahne. `drawSelectMark`, `drawGauge`, `drawMoveRing`
- `milspec.js`, `cityspec.js` – Typen, Höhen, Farben, Varianten der Militär- bzw. Stadtgebäude für 3D. `MIL_SPEC`, `WORKS_KINDS`
- `bigplan.js` – Plan der Großbauten und des Fliegerhorsts (Boden, Körper, Maße) für 3D. `bigPlan`, `AB_DIM`, `partFoot`
- `townhouses.js`, `works.js`, `university.js`, `cityhall.js` – Farben und Maße der Stadthäuser, Werke, Universität, Regierungsgebäude für 3D
- `bigbuild.js`, `citysite.js` – Boden der Großbauten (`drawBigGround`); Maße und Stufen der Baustellen der Stadt
- `govquarter.js` – Regierungsviertel um die Hauptstadt als Bodenbild und Iso-Gruppen. `quarterRect`, `quarterItems`
- `citylayer.js` – Stadt auf der Karte: Straßen, Zonen, Gebäudeliste, Schilder. `cityBuildings`, `drawCityGround`, `roadPaths` (Straßenpfade je Kachel)
- `landmarks.js`, `mappreview.js` – Fabrikhalle, Strommasten fester Karten; Kartenvorschau. `pylonNet`, `drawMapPreview`
- `paving.js` – Pflaster der Karte: graue Plätze und Bürgersteige (nur Boden). `drawPaving`, `drawPlaza`, `drawWalk`
- `maptown.js`, `props.js`, `stronghold.js` – Kartenstadt, Kleinkram (Autos, Bänke, Kisten, Ballen), Besatzungsfahnen, Ausbauten
- `mapprops.js`, `fences.js`, `milprops.js`, `indprops.js`, `refprops.js`, `civprops.js` – Props: Aussehen, Zäune, Militär, Industrie, Zivil. `propLooks`
- `nature.js` – Bäume, Büsche, Felsen, Tiere. `treeLook3d`, `rockLook3d`, `forestKind`
- `ground.js`, `groundtex.js`, `reliefimg.js`, `terrain.js` – WebGL-Boden, Nebel, Gras, Geländebild, Kartenbild. `LIGHT_AZ`, `buildTerrain`
- `ways.js`, `fields.js` – Feldwege, Gleise, Straßenmuster (Fotos `textures/`); Äcker, Weiden. `drawWays`, `buildFields`, `fieldBales`
- `bridge.js`, `season.js`, `christmas.js` – Brücken, Furtstangen; Jahreszeitenfarben; Weihnachtsdeko (`christmasDeco`)
- `mood.js` – Tageslicht. `drawMood`; `weatherfx.js` – Wind der Schneeflocken in 3D. `windDrift`
- `minimap.js` – Minimap. `Minimap`

## Besonderheiten
- Kein Iso-Maler mehr (Paket „Alte Maler entfernen“): hier nur Daten, Bodenschicht, Schatten „Aus“ und Oberfläche (Regel 12, `test/nur3d.test.js`).
- Ersatzformen, Sprite-Cache, Kartenbild, Gebäudehöhen und Kürzel: `docs/architektur/render.md`.

Exporte dieses Ordners: `docs/index/render-*.md`, nach Anfangsbuchstaben geteilt, Unterordner `render-layers.md` (erzeugt; nach Änderungen an Exporten `npm run index`).
