# Rezept: Neue Stadtzellenart

Teil der Rezepte für Erweiterungen (Einstieg: `CLAUDE.md` im Wurzelordner, Abschnitt „Wegweiser“).

Überblick über Register, Kette und Tests: `docs/rezepte/neue-ware.md`, Abschnitt „Überblick“.

1. `js/data/citykinds.js`: Eintrag in `CITY_KINDS` an der Stelle seiner Baumenü-Gruppe (`group`).
   Mit der **nächsten freien `id`** (höchste + 1; IDs stehen in Spielständen, nie umnummerieren).
   Dazu `name`, `short`, `icon`, `color`, `tip`, `cost`, `power`, `target`,
   optional `bm`, `size` (Großbau), `jobs` (Arbeitsplätze, Pendler), `works` (Werk), `supply` (liefert über die Straße), `flat`.
   Damit stehen Werkzeug, Preis, Größe, Strom, Name, Schild, Tipp, KI-Zielwert und alle Rollenlisten (Straßentransport, Infofeld,
   Warnschilder) fest.
   In `test/registry.test.js` die Art hinten an die feste `KINDS`-Liste hängen.
2. Aussehen, nur in 3D (nichts wird gemalt):
   - 1 × 1: Höhen je Stufe in `TOWN_TALL` (`js/render/cityspec.js`), Bau-Funktionen je Stufe in `BUILD` von `js/render3d/town3d.js`.
   - Werk 2 × 2: Höhen in `WORKS_TALL` (`cityspec.js`, die Art steht damit in `WORKS_KINDS`), Bau-Funktion in `BUILD` von
     `js/render3d/works3d.js`.
   - Prüfen: `node --test test/gebaeude-spec.test.js test/kit3d.test.js`, Fotos `node tools/smoke-3d.mjs --only baukasten`.
   - Großbau (`size` ≥ 2 außer Werk): Art in `BIG_KINDS` und Plan in `bodiesOf`/`groundOf` (`js/render/bigplan.js`) aus Teilen
     `box`, `cyl`, `flag`, `veh`, `unit` (Ausstellungsstück), `tree`; 3D baut sie in `js/render3d/bigbuild3d.js`. Eine neue Teilart nur
     dort (`isBig3dPart`, Bau-Funktion). Fliegerhorst: Teile in `airbaseBodies` (`bigplan.js`),
     Geometrie in `js/render3d/airbase3d.js`.
3. Logik in `js/game/city/`, wenn die Art mehr tut als Arbeitsplätze und Strom: z. B. `totals` in `state.js` (Wohnen, Strom, Forschung).
   Werk: Eintrag in `CITY.chain` (`js/data/city.js`: `need` je Rohware, `to` je Ware; im Register `works: true`)
   und `WORK_ORDER` in `economy.js` (leitet sich aus dem Register ab).
   Die Einfuhr eines neuen Werks läuft über `tr.imports` ohne weiteren Eintrag.
   Ausbildung `CITY.produces`, Pflege `CITY.care.by`; Infozeilen in `js/ui/hud/cityinfo.js` (`cityInfo`).
   KI optional (`CITY.ai.mix`, `aiNeed` in `js/ai/city/need.js`).
4. Test, PRD §15 und Eintrag in `docs/changes/` (Regel 7 der `CLAUDE.md`: PRD und Änderungseintrag pflegen).
   KI-Abdeckung: die KI nutzt es (`npm run metrics -- --update`) oder Eintrag mit Grund in `tools/ai-gaps.mjs` (`test/metrics.test.js`).
