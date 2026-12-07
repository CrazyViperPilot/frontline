# Frontline · Bildvergleich

Links ist der Ausgangsstand `6a487b6` auf `visual/military-realism` zu sehen, rechts die überarbeitete Fassung. Alle sechs Aufnahmen stammen aus dem Spiel. Die Bilder lassen sich für Details in voller Auflösung öffnen.

| Ansicht | Vorher | Nachher |
| --- | --- | --- |
| Stadt · Zoom 1,55 | ![Stadt vor der Überarbeitung](stadt-vorher.webp) | ![Stadt mit Tagesreflexen in den Fenstern und Schatten am Sockel](stadt-nachher.webp) |
| Waldrand · Zoom 0,76 | ![Waldrand und Felder vor der Überarbeitung](landschaft-vorher.webp) | ![Gestaffelte Baumkronen, gedeckte Felder und Dunst in der Ferne](landschaft-nachher.webp) |
| Industrieviertel · Zoom 1,55 | ![Explosion und Baustaub vor der Überarbeitung](effekte-vorher.webp) | ![Feuerkern, aufsteigender Rauch und bodennaher Staub](effekte-nachher.webp) |

## Aufnahme wiederholen

Chromium und Playwright zeichnen Seed 3 mit Fluss bei klarem Sommerwetter. Beide Stände verwenden 1280 × 800 Pixel, Pixeldichte 1, 30° Kameraneigung, 20° Bildwinkel und dieselbe Drehung. Die Kamera blickt auf die Weltkoordinaten (5536, 5536), (6080, 2240) beziehungsweise (688, 10384).

Das Werkzeug hält die Simulation vor dem ersten Tick an, wartet auf die Materialfotos und zeichnet dieselbe Animationsphase. Für den Effektvergleich setzt es einmalig einen Explosionseffekt mit 29 % seiner Lebensdauer und eine Staubquelle. Die normale Bedienoberfläche ist für die Aufnahme ausgeblendet.

Aus dem zu fotografierenden Checkout den absoluten Pfad zum Werkzeug des neuen Stands aufrufen. Es speichert die Original-PNGs und die Kameradaten in `aufnahme.json`. Die WebP-Bilder oben sind verlustfreie Kopien.

```sh
node /pfad/zum/branch/tools/vergleich3d.mjs /tmp/frontline-vergleich
```
