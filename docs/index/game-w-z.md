# Symbol-Index game (Teil 5 von 5, weather.js bis zonegeo.js)

Erzeugt von `npm run index` (tools/index.mjs), nicht von Hand ändern. Ordner: `js/game/`. Pfade relativ zu `js/game/`.

## weather.js (Fortsetzung)
- setWeather(game, kind, season, christmas) – Test- und Debug-Hilfe: schaltet sofort auf dieses Wetter (ohne Übergang und Mel…

## workshop.js (4.1 KB)
- workshopUnit(u) – Fahrzeug, das in die Werkstatt darf: Boden, keine Infanterie
- isWorkshop(game, e) – Fertige Fabrikhalle der Stadt (Ziel-Entity, Stufe ≥ 1): hat eine Werkstatt
- cmdWorkshop(game, team, cmd) – { type: 'workshop', ids, buildingId }: eigene Bodenfahrzeuge fahren auf freie R…
- freeBays(game, e) – Anzahl freier Reparaturplätze der Werkstatt e (für die KI: nur hinschicken, wen…
- atWorkshop(game, e, u) – Steht u auf einem Reparaturplatz der Werkstatt e oder ist dorthin unterwegs?

## zone.js (3.3 KB)
- updateZone(game, dt) – Ein Schritt: Zählung der Einheiten in der Zone, Kontrolle, Zonengeld und Punkte

## zonegeo.js (1.2 KB)
- inZone(zone, x, y, pad) – Liegt (x, y) in der Zone? `pad` vergrößert (positiv) oder verkleinert (negativ)…
- zoneDist(zone, x, y) – „Abstand zur Zonenmitte“ in der Form der Zone: im Kreis der Abstand, im Quadrat…
- sideOf(zone, x, y) – Kartenseite eines Punkts um die Zonenmitte (Teilung entlang der Diagonalen): 0…
