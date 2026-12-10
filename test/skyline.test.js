// Wolkenkratzer und Bürogebäude der Kartenstadt (Paket „Office City“, js/render3d/skyline3d.js): jeder Haustyp der Gruppen „Wolkenkratzer“
// und „Bürogebäude“ wird gültige Geometrie im Grundriss des Hauses mit leuchtenden Fenstern, steht im Editor zur Wahl, bleibt beim
// Normalisieren erhalten und kommt auf Zufallskarten nicht vor; die feste Karte Office City nutzt sie. Läuft in Node ohne DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CITY_HOUSE_STYLES, HOUSE_STYLES, HOUSE_STYLE_GROUPS, normalizeMap } from '../js/game/mapdata.js';
import { generateMap } from '../js/game/map.js';
import { FIXED_MAPS } from '../js/data/maps/index.js';
import { houseTall } from '../js/render/maptown.js';
import { mapTownGeometry, mapTownScale } from '../js/render3d/maptown3d.js';
import { SKYLINE_KINDS } from '../js/render3d/skyline3d.js';
import { flat } from './geohelp.js';

const SKY = CITY_HOUSE_STYLES.filter((s) => s.sky);

test('Wolkenkratzer und Bürogebäude: Gruppen im Editor, Bauplan vorhanden, Stil bleibt beim Normalisieren', () => {
  const groups = HOUSE_STYLE_GROUPS.map(([g]) => g);
  assert.ok(groups.includes('sky') && groups.includes('office'));
  assert.ok(SKY.filter((s) => s.group === 'sky').length >= 4, 'mindestens vier Wolkenkratzer');
  assert.ok(SKY.filter((s) => s.group === 'office').length >= 4, 'mindestens vier Bürogebäude');
  for (const s of SKY) {
    assert.ok(SKYLINE_KINDS.includes(s.sky), `${s.id}: Bauplan ${s.sky}`);
    assert.ok(HOUSE_STYLES.includes(s.id), `${s.id} wählbar`);
  }
  const m = normalizeMap({ ...FIXED_MAPS[0].map, town: { ...FIXED_MAPS[0].map.town, buildings: [{ x: 5536, y: 5536, w: 128, h: 128, kind: 'house', style: 'wk_glas' }] } });
  assert.equal(m.town.buildings[0].style, 'wk_glas');
});

test('jedes Großstadt-Gebäude: gültige Geometrie im Grundriss, Höhe wie houseTall, nachts leuchtende Fenster', () => {
  for (const s of SKY) {
    for (const [w, h] of [[s.w, s.h], [s.h, s.w]]) {
      const b = { kind: 'house', x: 5000, y: 5000, w, h, style: s.id };
      for (const coarse of [false, true]) {
        const g = flat(mapTownGeometry(b, coarse));
        const pos = g.getAttribute('position');
        const info = g.getAttribute('aInfo');
        assert.ok(pos.count > 0 && pos.count % 3 === 0, `${s.id}: Dreiecke`);
        for (const a of ['position', 'normal', 'color', 'aUv', 'aInfo']) for (const v of g.getAttribute(a).array) assert.ok(Number.isFinite(v), `${s.id}: ${a} NaN`);
        g.computeBoundingBox();
        const bb = g.boundingBox;
        // Nennmaß (bw × bh) mal Streckung der Instanz = Grundriss des Hauses (Rand 1 px)
        const [sx, sy] = mapTownScale(b);
        assert.ok((bb.max.x - bb.min.x) * sx <= Math.max(w, h) + 1, `${s.id}: zu lang`);
        assert.ok((bb.max.y - bb.min.y) * sy <= Math.min(w, h) + 1, `${s.id}: zu breit`);
        assert.ok(bb.max.z >= houseTall(b) - 1, `${s.id}: niedriger als houseTall (${bb.max.z} < ${houseTall(b)})`);
        let lit = 0;
        for (let i = 0; i < info.count; i++) if (info.getY(i) < 3) lit++;
        assert.ok(lit > 0, `${s.id}: keine Fenster mit Leuchtwert`);
      }
    }
  }
});

test('Zufallskarten ohne Wolkenkratzer und Bürogebäude, Office City mit allen', () => {
  const ids = new Set(SKY.map((s) => s.id));
  for (const seed of [3, 7]) assert.ok(!generateMap(seed).town.buildings.some((b) => ids.has(b.style)), `Seed ${seed}`);
  const oc = FIXED_MAPS.find((m) => m.id === 'fest:office-city');
  assert.ok(oc, 'Office City im Register');
  const used = new Set(oc.map.town.buildings.map((b) => b.style));
  for (const id of ids) assert.ok(used.has(id), `Office City nutzt ${id}`);
});
