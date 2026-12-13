# Rezept: Aussehen einer neuen Einheit (3D-Modell in `js/render/units/`, Einstieg `js/render/unitpaint.js`)

Eine Einheit ist **eine Körperliste**. Die Ansicht 3D (three.js) baut daraus ihre Geometrie (`js/render3d/solids3d.js`,
`units3d.js`); aus derselben Liste entsteht nur noch der gemalte Schatten für „Schatten Aus“. Es gibt nichts Zusätzliches zu tun
und nichts wird gemalt.

Für Menschen und Modelle (auch Sonnet oder Haiku). Ziel: Einheiten im Stil der vorhandenen (F-16, F-22, U-2, Kampfpanzer,
Panzerhaubitze) mit wenig Aufwand bauen. Der wichtigste Teil ist die **Vorschau-Schleife** (Schritt 4): Modell bauen, Bild ansehen,
verbessern. Wie aus den Körpern Geometrie wird, steht am Kopf von `js/render3d/solids3d.js`; der Kopf von `unitpaint.js` erklärt
Körper, Familien und die Lackierung.
Die Modelle liegen nach Familien in `js/render/units/` (Verzeichnis in `js/render/units/CLAUDE.md` und im Kopf von `unitpaint.js`):
zum Zeichnen reichen `units/shapes.js` (Bausteine) und die Datei einer ähnlichen Einheit.

## Kurzauftrag (zum Kopieren)

> Baue das Modell für die Einheit `<typ>` nach `frontline/docs/rezept-einheiten.md`. Vorbild: `<f16 | f22 | u2 | tank | pzh | truck | …>`.
> Maße: Länge `<m>`, Breite/Spannweite `<m>`, Höhe `<m>`. Besonderheiten: `<…>`. [Bild/Dreiseitenansicht angehängt]
> Prüfe das Ergebnis mit `node tools/unitpreview.mjs <typ>` und verbessere, bis es neben dem Vorbild stimmig aussieht (höchstens 4 Runden).

Ein Bild hilft sehr: am besten eine **Dreiseitenansicht** (Seite, oben, vorn, z. B. Strichzeichnung), sonst ein Foto. Dazu die echte Länge.

## 1. Koordinaten und Größe

- Einheit: Welt-Pixel. **x nach vorn** (Nase, Rohr), **y nach rechts**, **z nach oben**; Ursprung = Mitte der Einheit auf dem Boden.
  Links/rechts spiegeln mit `for (const side of [-1, 1])` und `side * y`.
- Es gibt **keinen einheitlichen Maßstab**: Bodentruppen sind zur Lesbarkeit größer gezeichnet als Flugzeuge. Größe am ähnlichen
  vorhandenen Modell ausrichten (Grundfläche `foot: [x0, x1, y0, y1]` am Ende jedes Modells):

| Art | Vorbild | Länge im Modell | ≈ Pixel je Meter |
|---|---|---|---|
| Soldat | `soldier` | 14 hoch | 7–8 |
| Leichtes Fahrzeug, LKW | `truck`, `ifv`, `flak` | 25–32 | 4–5 |
| Kampfpanzer, Haubitze | `tank`, `pzh` (×1,12 / ×1,08 über `SIZE`) | 36–40 mit Rohr | 4–5 |
| Hubschrauber | `littlebird`, `gunship`, `transporter` | 26–39 | 2,5–3 |
| Kampfflugzeug, Aufklärer | `f16`, `f22`, `u2` | 35–42 | 2,1–2,4 |

- Kleinste sinnvolle Teile: etwa 0,3 px dick (dünner verschwindet). Details unter ~1 px mit `fine(…)` markieren (fallen beim
  Herauszoomen weg).

## 2. Bausteine (in `js/render/units/shapes.js`, Flugzeugrumpf in `units/airparts.js`; die meisten auch als `PAINT` exportiert)

| Baustein | Form | Typisch für |
|---|---|---|
| `cyl(p0, p1, r0, r1, n, col)` | Zylinder/Kegel von p0 nach p1 (n Kanten; 4 = Vierkant) | Rumpf, Rohr, Rakete, Rad, Antenne |
| `ball(c, rx, ry, rz, col, { half })` | Ellipsoid, `half` = obere Hälfte | Kanzel, Kuppel, Helm, Kopf |
| `box(x0, x1, y0, y1, z0, z1, col)` | Quader | Wanne, Kasten, Luke, Markierung |
| `prZ(grundriss, z0, z1, col)` | Grundriss hochgezogen (dünne Platte) | Flügel, Leitwerk, Kettenschürze |
| `prX(seitenprofil, y0, y1, col)` | Seitenprofil quer gezogen | Wanne mit Schrägen, Seitenleitwerk, Kabine |
| `prY(querschnitt, x0, x1, col)` | Querschnitt längs gezogen | Plane, Dach |
| `loft(unten, oben, z0, z1, col)` | Körper mit schrägen Seiten | Turm, Aufbau |
| `hull(ringe, col)` + `ring(…)` | Rumpf aus Querschnitt-Ringen | facettierter Jet-Rumpf (F-22, U-2) |
| `on(träger, teil)` | Teil wird direkt nach dem Träger gemalt | Luke, Teamstreifen, Tarnfleck auf einer Fläche |
| `fine(teil)` | Detail, beim Herauszoomen weg | Lampen, kleine Kanten, Raketenflossen |

Optionen `{ noLine: true }` und `{ only: 'top' }` stammen aus der gemalten Zeit und wirken in 3D nicht (`only: 'top'` blendet
den Körper aus); nicht mehr verwenden. Kanten, Licht und Verdeckung macht in 3D der Tiefenpuffer.

## 3. Stil-Regeln (damit es zu den anderen passt)

- **Farben:** Funktion `(P, o)`; `P` ist die Teampalette (`P.body`, `P.dark`, `P.light`, `P.camo`, `P.mark` = Teamfarbe, `P.air` für
  Luftfahrzeuge). Grundfarbe aus der Palette gemischt (`mix(P.air, '#9aa3a8', 0.5)`), dunkle Töne mit `mix(farbe, '#000000', 0.25)`.
  **Teamfarbe nur auf kleinen Markierungen** (Flügelspitze, Streifen, Wimpel), nie großflächig. Feste Farben: `METAL`, `GUN`,
  `GLASS`, `WHEEL`, `TRACK`, `WHITE` (oben in der Datei).
  **Form-Code und Rand (Paket MAT):** Jede `P.mark`-Fläche bekommt automatisch eine dunkle Randplatte; Bodenfahrzeuge und Hubschrauber bekommen ein
  Dachzeichen (▲ ◆ ■ ●, `units/emblem.js`) auf dem höchsten ebenen Dach. Jets und Kleinstdrohnen mit eigener Flügelmarkierung in `BALANCE.teamMark.emblemSkip` eintragen.
- **Form vor Detail:** zuerst die Silhouette aus 3–6 großen Körpern (bei 30 px im Spiel zählt nur sie), dann wenige Details.
  Zum Vergleich: LKW rund 20 Körper, F-16 30, F-22 40, Panzerhaubitze 60, Kampfpanzer 75.
- **Licht** und Schatten macht die Ansicht 3D (Sonne, Schattenkarte); nichts selbst schattieren, keine dunklen Flächen als Schatten.
- **Zustände** über `o` (Schlüssel in `modelOf`): `o.missiles` (Bewaffnung sichtbar), `o.gear` (am Boden, Fahrwerk), `o.frame`
  (Gehbewegung). Neue Zustände: in `lookOf` berechnen und in den Schlüssel von `modelOf` aufnehmen; wenige Varianten halten (jede wird
  eine eigene Geometrie im Grafikspeicher).
- **Rückgabe:** `{ S, foot }`; dazu je nach Art `turret: { x, S }` (Turm dreht zum Ziel, Drehpunkt x), `rotors: [{ x, z, r, n }]`,
  `tail` (Heckrotor), `nozzle: { x, z }` (Nachbrenner), `inf: true` (Soldat, 8 Richtungen).
- **Kein Spielzustand im Modell** (keine Zeit, kein Zufall): Bewegtes (Rotoren, Flamme) setzt der Renderer live dazu (`units3d.js`).

## 4. Vorschau-Schleife (das Wichtigste)

```sh
cd frontline
node tools/unitpreview.mjs <typ>                  # → .preview/units.png: <typ> in 3D neben f16 und tank
node tools/unitpreview.mjs <typ> --ref f22,u2     # andere Vorbilder (--ref none: keine)
node tools/unitpreview.mjs <typ> --scale 6        # größer (Standard 4 Bildpunkte je Welt-Pixel)
node tools/unitpreview.mjs --list                 # alle Modelle
```

Die Vorschau rendert mit three.js dieselbe Geometrie wie das Spiel (`tools/preview3d.js`), ohne Rotoren, Flamme, Lackfotos und Schatten.
Je Einheit eine Zeile: 8 Richtungen bei 30° Neigung, steil 60° (die freie Kamera neigt bis dahin), Rot, Grün, Gelb, Ausstellungsstück,
„am Boden“ (Luftfahrzeuge) und **Spielgröße** (so klein wie im Spiel).
Das Bild ansehen (ein Modell öffnet es mit seinem Lese-Werkzeug) und prüfen:

1. **Silhouette:** In „Spielgröße“ als diese Einheit erkennbar? Unterscheidet sie sich vom Vorbild?
2. **Proportionen** gegen das Bild/die Maße: Länge zu Breite, Lage von Flügel/Turm/Kabine, Höhe.
3. **Größe** gegen die Vorbilder in derselben Vorschau (Tabelle in Abschnitt 1).
4. **Löcher oder Flimmern:** fehlende Flächen (Körper nicht geschlossen) oder zwei Flächen genau übereinander (Abhilfe: aufgesetzte
   Teile 0,1 px anheben, Flecken mit `on` knapp über die Fläche).
5. **Farben:** Blau und Rot gut zu unterscheiden, Teamfarbe nur klein.

Dann verbessern und erneut ansehen; meist reichen 2–3 Runden.

## 5. Einbauen und prüfen

1. Funktion in der passenden Familie unter `js/render/units/` bei ähnlichen Modellen einfügen, mit deutschem Kommentar darüber
   (was es darstellt, welche Zustände), und am Dateiende exportieren. Neue Art: eigene Datei (höchstens 20 KB), in `sw.js` unter
   `ASSETS` und in `js/render/units/CLAUDE.md` eintragen.
2. In `unitpaint.js` importieren und in `MODELS` eintragen (Infanterie: `INFANTRY` und `soldier` in `units/soldier.js`); ggf. Größe in `SIZE`.
3. `node --test test/unitpaint.test.js` (jede Einheit hat ein Modell, Bilder entstehen), dann im Spiel ansehen:
   `npm run smoke` oder `?debug=1` und die Einheit ausbilden (Ansicht 3D; `,` `.` gedrückt halten dreht, Umschalt + Mausrad neigt).
4. Die übrigen Schritte einer neuen Einheit (Werte, Ausbildung, KI, Doku) stehen in `docs/rezepte/neue-einheit.md`.

## 6. Fertige Modelle (GLB) statt Bausteinen

Statt aus Bausteinen kann ein Modell aus einer fremden `.glb`-Datei kommen (Paket „Modelle aus Dateien“). Nur freie Lizenzen (CC0),
Quelle und Urheber stehen im Kopf des Datenmoduls. Gut geeignet: Low-Poly mit Palettentextur (je Fläche eine Farbe), unter ~2000 Dreiecke.

1. `node tools/glb2mesh.mjs <datei.glb> --name <name> --title … --author … --url … --license CC0` → `js/render/units/mesh/<name>.js`.
   Teile unter einem Knoten „turret“ werden der Turm (Drehpunkt „TurretPivot“), vorn ist die Richtung zum Knoten „Muzzle“.
2. In `units/meshunit.js` eine Modellfunktion: Maßstab k (Welt-Pixel je Einheit, Größe wie das gebaute Modell, Tabelle oben) und je
   Palettenfarbe eine Farbe aus `P` (Lack, Metall; Teamfarbe nur kleine Flächen, große gedämpft mit `mix`).
3. In `unitpaint.js` unter `VARIANTS` als `typ@glb` eintragen, neue Dateien in `sw.js`. Vorschau `node tools/unitpreview.mjs typ@glb`,
   im Spiel `?modelle=glb`.

## Welches Modell (KI) für welche Aufgabe

| Aufgabe | Empfehlung |
|---|---|
| Neue Silhouette (neue Art Fahrzeug oder Flugzeug) | Sonnet, mittlere bis hohe Denkstufe, mit Bild und Vorschau-Schleife |
| Abwandlung eines vorhandenen Modells (anderer Jet, anderer Panzer, Bewaffnung, Anbauteil) | Haiku, niedrige Denkstufe, „kopiere `<vorbild>` und ändere …“ |
| Aushängeschild, bei dem jedes Detail zählen soll | Opus, hohe Denkstufe |

Die Vorschau-Schleife bringt mehr als eine höhere Denkstufe: ein Modell, das sein Ergebnis sieht, korrigiert Proportionen selbst.
