// Proben für test/index3d.test.js (Paket „Ecken indizieren 3D“): je Geometrieart eine feste Geometrie und ihre Kennwerte.
// Als Skript (node test/index3dhelp.js) gibt es die Kennwerte als JSON aus; mit NO_INDEX3D=1 ohne Index (Stand vor dem Paket).
import { pathToFileURL } from 'node:url';
import { Game } from '../js/game/game.js';
import { generateMap } from '../js/game/map.js';
import { setMapTown } from '../js/render/maptown.js';
import { natureModels } from '../js/render/nature.js';
import { propSolids3d } from '../js/render/mapprops.js';
import { PROPS } from '../js/data/props.js';
import { WORKS_KINDS } from '../js/render/cityspec.js';
import { solidsToGeometry, modelGeometry, clearModelCache } from '../js/render3d/solids3d.js';
import { townGeometry } from '../js/render3d/town3d.js';
import { worksGeometry } from '../js/render3d/works3d.js';
import { mapTownGeometry } from '../js/render3d/maptown3d.js';
import { treeGeometry } from '../js/render3d/trees3d.js';
import { bushGeometry } from '../js/render3d/nature3d.js';
import { formsOf } from '../js/render3d/props3d.js';
import { milGeometry } from '../js/render3d/mil3d.js';
import { bridgeSolids, bridgeState } from '../js/render3d/bridge3d.js';
import { Units3D } from '../js/render3d/units3d.js';
import { Wrecks3D } from '../js/render3d/wrecks3d.js';

/** Liste [{ name, geo }] je Geometrieart; mit Einheit und Wrack auch die Hüllen (wrapGeo, wrapFadeGeo), mit Militär auch darkened. */
export function probes() {
  clearModelCache();
  const out = [];
  const add = (name, geo) => out.push({ name, geo });
  add('Haus', townGeometry('res', 2, 0));
  add('Werk', worksGeometry(WORKS_KINDS[0], 2));
  const map = generateMap(3);
  setMapTown(map);
  add('Kartenstadt', mapTownGeometry(map.town.buildings[0]));
  add('Kartenstadt grob', mapTownGeometry(map.town.buildings[0], true));
  add('Baum', treeGeometry('broad', 0, false, false));
  add('Busch', bushGeometry('shrub', 0, false));
  const rock = natureModels().find((e) => e.name.startsWith('rock') || e.name.startsWith('fels'));
  add('Fels', modelGeometry(`probe|${rock.name}`, rock.m.S));
  const flagKind = Object.entries(PROPS.kinds).find(([, K]) => K.flag && !K.line)[0];
  const o = { kind: flagKind, mask: 0, along: 'x', gate: 0, rubble: false, v: 0, d: 0, stack: 1, single: true, a: 0, flag: true };
  const m = propSolids3d(o, 'summer');
  add('Prop mit Fahnentuch', formsOf(m.key, m.S).find((f) => f.team).geo);
  add('Militär', milGeometry('aa', '', 0));
  add('Militär beschädigt', milGeometry('aa', '', 1));
  const game = new Game({ seed: 3, river: true });
  const b = game.bridges[0];
  add('Brücke', solidsToGeometry(bridgeSolids(b, 'summer', bridgeState(b, 'summer', game.relief).o)));
  const u3 = new Units3D();
  u3.begin([0.5, -0.5, 0.7]);
  u3.show({ id: 1, type: 'tank', team: 1, x: 40, y: 40, angle: 0.5 }, 10, 0, 1.8, 0);
  u3.end();
  const [, us] = [...u3.sets.entries()].find(([k]) => k.startsWith('h|tank|'));
  add('Einheit mit Team', us.baseGeo);
  add('Einheit wrapGeo', us.mesh.geometry);
  const wr = new Wrecks3D();
  wr.begin([0.5, -0.5, 0.7]);
  wr.show({ id: 2, type: 'tank', x: 40, y: 100, angle: 0.4 }, 12, 0.5);
  wr.end();
  const [, ws] = [...wr.sets.entries()][0];
  add('Wrack', ws.geo);
  add('Wrack wrapFadeGeo', ws.mesh.geometry);
  return out;
}

/** Kennwerte einer Geometrie: Dreiecke, Ecken, Umriss und Prüfsumme aller Attribute je Dreiecksecke in Zeichenreihenfolge. */
export function digest(geo) {
  const names = Object.keys(geo.attributes).filter((n) => !geo.getAttribute(n).isInstancedBufferAttribute).sort();
  const n = geo.index ? geo.index.count : geo.getAttribute('position').count;
  let h = 2166136261;
  for (let i = 0; i < n; i++) {
    const v = geo.index ? geo.index.getX(i) : i;
    for (const name of names) {
      const at = geo.getAttribute(name);
      const a = at.array;
      const u = new Uint32Array(a.buffer, a.byteOffset, a.length);
      for (let k = 0; k < at.itemSize; k++) h = Math.imul(h ^ u[v * at.itemSize + k], 16777619);
    }
  }
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  return { tris: n / 3, verts: geo.getAttribute('position').count, attrs: names.join(','), box: [...bb.min.toArray(), ...bb.max.toArray()], hash: (h >>> 0).toString(36) };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const res = {};
  for (const { name, geo } of probes()) res[name] = digest(geo);
  process.stdout.write(JSON.stringify(res));
}
