# Symbol-Index render-units

Erzeugt von `npm run index` (tools/index.mjs), nicht von Hand ändern. Ordner: `js/render/units/`. Pfade relativ zu `js/render/units/`.

## airparts.js (3.8 KB)
- hull
- ring
- slab
- inset
- remap

## armor.js (11 KB)
- tank
- ifv
- flak
- sam
- gepard

## camo.js (2.8 KB)
- CAMO – Farben je Umgebung: [Grund, Büschel hell, Büschel dunkel]
- setCamoWorld(game) – Welt des laufenden Bilds (Renderer, je Bild)
- camoOf(u) – Name der Tarnfarbe (Schlüssel von CAMO) für Einheit u an ihrem Ort

## emblem.js (3.9 KB)
- addEmblem(m, P) – Hängt ein Dachzeichen (Körper mit emblem = { x0, x1, y0, y1 }, Farbe mark) an d…

## f22.js (9.1 KB)
- F22_MISSILES
- f22

## heavy.js (8.5 KB)
- pzh
- mlrs
- recovery
- bridgelayer

## jets.js (9.2 KB)
- f16
- su27

## meshunit.js (3.0 KB)
- meshModel(data, k, cols) – Modell aus einem Datenmodul: k = Welt-Pixel je Modell-Einheit, cols = Farben je…
- tankMesh(P) – Kampfpanzer aus der Datei (heavytank: „Heavy Tank (extra low poly RTS)“, CC0)

## painter.js (7.6 KB)
- paintSolids
- boundsOf

## planes.js (9.5 KB)
- a10
- b2
- c130

## rotor.js (9.0 KB)
- littlebird
- drone
- fpv
- gunship
- transporter

## shapes.js (12 KB)
- SHOWROOM – Team-Kennung der Ausstellungsstücke
- K
- TAU
- TEAM_PAINT
- DISPLAY
- NEUTRAL
- WHEEL
- METAL
- GUN
- GLASS
- YELLOW
- SKIN
- OLIVE
- BOOT
- WHITE
- solid
- box
- prX
- prY
- prZ
- loft
- norm3
- cyl
- ball
- on
- fine
- tracks
- lowerHull
- wheel
- camo
- camoSides
- lights
- antenna

## soldier.js (13 KB)
- soldier

## u2.js (9.0 KB)
- oval
- arch
- U2_GLOW
- u2

## wheeled.js (12 KB)
- truck
- scout
- jammer
- fobTruck
- engineer
- excavator
