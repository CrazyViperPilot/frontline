# js/audio/ – Ton und Musik

Browser-Audio mit WebAudio, liest nur. Das Spiel bleibt deterministisch.

- `sound.js` – Meldungen, Effekte, Funk und Umgebung, Position, Ton-Schalter und Regler. `Sound`
- `mix.js` – Pegel und gemeinsame Knotengrenze für Effekte, Motoren und Musik. `MIX`, `NodeBudget`
- `engines.js` – Motoren, Rotoren, Fahrwerk und Fassadenreflexionen, mit begrenzten Stimmen pro Bauart. `Engines`
- `engine-scene.js` – Liefert Untergrund, Dopplerfaktor und Bebauungsdichte aus Karte und Partie. `surfaceAt`, `jetAcoustics`, `cityPresence`
- `music.js` – Hintergrundmusik je Gefechtslage. `Music`
