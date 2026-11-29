# Architektur der Darstellung (`js/render/`)

Ausgelagert aus `js/render/CLAUDE.md` (dort nur die Dateiliste). Ansicht 3D: `docs/architektur/render3d.md`.

## Besonderheiten
- Die Klasse `Renderer` liegt in `layers/core.js`; das Verzeichnis Thema → Datei steht im Kopfkommentar von `renderer.js`.
- Fehlt ein gemaltes Bild, zeichnen die einfachen Ersatzformen: Einheiten und Tiere `sprites.js`, Iso `isobuild.js` (Gebäude, Kisten, Autos) und `iso.js`.
- Gebäude, Einheiten, Natur und Props zeichnet nur noch `js/render3d/` (Paket „Alte Maler entfernen“); `spritecache.js` bleibt für gemalte Schatten („Schatten Aus“) und Kleinbilder der Oberfläche, `isokit.js` liefert Farben und Hilfen.
- Das Kartenbild (Boden mit Wegen und Gleisen) dient Minimap und Editor; im Spiel malt die Stadt der Karte eigene Bilder.
- Gebäudehöhen über `buildingHeight` (`iso.js`, Militärgebäude aus `MIL_SPEC` in `milspec.js`).
