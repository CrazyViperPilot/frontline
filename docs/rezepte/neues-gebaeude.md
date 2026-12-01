# Rezept: Neues Gebäude

Teil der Rezepte für Erweiterungen (Einstieg: `CLAUDE.md` im Wurzelordner, Abschnitt „Wegweiser“).

1. `js/data/buildings.js`: Eintrag mit `name`, `short` (Kurzname in der Befehlskarte), `w`, `h` (Zellen), `hp`, `sight`, `cost`, `buildTime`,
   `hotkey`; optional `weapon`, `aa`, `produces` (ausbildbare Einheiten, fehlt = keine).
   Mit `hotkey` erscheint es automatisch im Baumenü des Baufahrzeugs.
   Die Taste darf keine feste Taste sein (J, H, Y, P, M; `test/config.test.js` prüft das).
2. Sonderregeln beim Setzen in `js/game/cmd/build.js` (`canPlace`).
   Wirkung im passenden Modul oder in einem neuen Modul (Rezept `docs/rezepte/neues-spielsystem.md`).
3. Aussehen, nur in 3D (nichts wird gemalt):
   - `js/render/milspec.js`: Zeile in `MIL_SPEC` mit `height` (Hauptkörper: Lebensbalken, Rauch, Antippen), `tall` (höchster Punkt)
     und `site` (Rohbau auf der Baustelle). Farben und Varianten (Nachbarn, Dachaufbau) stehen auch dort.
   - `js/render3d/mil3d.js`: Bau-Funktion `(k, v)` aus dem Baukasten (`Kit3D` in `kit3d.js`: Kasten, Wand, Dach, Zylinder …, Teile in
     Teamfarbe über `team(k, …)`) und Eintrag in `BUILD3D`. Die Baustelle in Stufen und die beschädigte Variante kommen von selbst.
   - Prüfen: `node --test test/mil3d.test.js test/gebaeude-spec.test.js` (gültige, sparsame Geometrie, Umriss in den Maßen von
     `MIL_SPEC`), im Spiel mit `?debug=1` ansehen.
4. KI optional in `js/ai/army/build.js` (`buildDefense`, `findSite`).
   Test, Baumenü-Zeile der Hilfe (`js/ui/helptext.js`, Taste B), PRD §5 und Eintrag in `docs/changes/`
   KI-Abdeckung: die KI nutzt es (`npm run metrics -- --update`) oder Eintrag mit Grund in `tools/ai-gaps.mjs` (`test/metrics.test.js`).
   (Regel 7 der `CLAUDE.md`: PRD und Änderungseintrag pflegen).
   Eroberung: Das Auswahlfeld „Neue Einheiten erscheinen“ erscheint von selbst bei Gebäuden, die Bodeneinheiten ausbilden (`produces`),
   nicht bei Flugzeugen (`js/ui/hud/info.js`, `updateSpawnPick`).
