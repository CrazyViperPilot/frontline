# js/render/layers/ – Ebenen und Durchläufe des Renderers

`core.js` hängt die Ebenen per `Object.assign(Renderer.prototype, …)` an die Klasse `Renderer`; die Ebenen importieren `core.js` nie (kein Zyklus).

- `core.js` – Klasse `Renderer`: Konstruktor, `resize`, `render`, `frameOf` (Werte eines Bildes)
- `top.js` – Oberfläche: `drawQuarterGrounds`, `drawRallies`, `aimOf`, `barShown`, `drawScreenNotes`
- `isoview.js` – Bildablauf und Bodenschicht: `renderIso`, `isoGround`, `isoMarks`, `isoFxGround`, `isoBars`, `isoScreen`
- `passes.js` – Durchläufe als Liste `ISO_PASSES` ({ name wie in der Messanzeige, run, when? }); `runPasses` misst je Eintrag
- `isoitems.js` – Objekte nach Tiefe an die 3D-Hooks; Schatten bei „Schatten Aus“. `isoItems`, `isoShadows`, `isoObjects`, `drawUnitIsoAt`
- `relief.js` – Boden und Relief: `syncRelief`, `groundAt`, `groundLine`, `fogData`, `lightVec`, `buildDeco`
- `world.js` – gemeinsames Welt-Zeug: Kisten `crateMarks`, Trümmer `drawRubble`, `smokeSources`
- `zones.js` – Zonen und Eroberung. `drawZone`, `drawConquest`, `drawHot`
- `radii.js` – Radien gewählter Einheiten und Gebäude. `drawRadii`, `drawAirRadius`, `drawMortarRange`, `drawAirDefenseRange`
- `garrison.js` – Feuerbereich und Besatzungsschild der Häuser. `drawWindows`, `fortShown`
- `overlays.js` – Marker und Überlagerungen. `drawSelectRing`, `drawRoutes`, `drawPlacement`, `drawHp`, `drawDragBox`
- `fog.js`, `consts.js` – Nebel als Canvas-Ebene (`makeFogLayer`, `updateFogLayer`, `blur121`); gemeinsame Konstanten (`TILE`, `W`, `H`, `MAX_DPR_*`)

## Besonderheiten
- Jede Ebene ist ein Objekt mit Methoden (`topMethods`, `isoViewMethods`, …), das `core.js` einhängt; Methoden rufen sich über `this` auf.
- Ein Bild: `render` → `frameOf` (Kamera, `inRect`, Sichtregeln `seen`/`known`/`shown`) → `renderIso` → `runPasses` (`passes.js`).
- Neuer Durchlauf: Eintrag in `ISO_PASSES`, nie `pf.lap` von Hand.
- Nebel: `fogData` liefert dem 3D-Nebel (`render3d/fog3d.js`) weichgezeichnete Werte; die Minimap nutzt `updateFogLayer`.
- Neue Ebene: Methodenobjekt anlegen, in `core.js` einhängen, keine Importe von `core.js`.

Exporte dieses Ordners: `docs/index/render-layers.md` (erzeugt; nach Änderungen an Exporten `npm run index`).
