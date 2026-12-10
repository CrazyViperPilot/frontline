# Symbol-Index render3d (Teil 5 von 5, wrecks3d.js)

Erzeugt von `npm run index` (tools/index.mjs), nicht von Hand ändern. Ordner: `js/render3d/`. Pfade relativ zu `js/render3d/`.

## wrecks3d.js (Fortsetzung)
- wreckModelTypes() – Alle Einheitentypen mit Fahrzeugwrack-Modell (alle nicht-Infanterie-Modelle aus…
- wreckPose(w, hasTurret) – Deterministische Lage des Wrack-Turms aus w.id (kein Zufall je Bild, nie Math.r…
- class Wrecks3D
  - constructor()
  - begin(light) – Bildanfang: Sonne (Welt, z oben)
  - setOf(key, geo, fading) – InstancedMesh für Wanne oder Turm einer Fahrzeugart (undurchsichtig oder verbla…
  - grow(s) – Kapazität verdoppeln, wenn mehr Wracks einer Art als cap im Bild liegen
  - push(s, x, y, z, rx, ry, rz, sx, sy, sz, fade) – Eine Instanzmatrix (und ggf. Deckkraft) in den Satz schreiben
  - show(w, h, fade) – Fahrzeugwrack w in die Szene: Bodenhöhe h (Welt-px), fade 0 … 1 (Verblassen / E…
  - end() – Bildende: Instanzzahlen setzen, leere Sätze verstecken
  - stats() – Kennzahlen dieses Bildes: gezeigte Wracks, aktive Sätze (= Draw-Calls ohne Scha…
  - dispose()
