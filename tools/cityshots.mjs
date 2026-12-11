// Fotos der Karte „Office City“ (Standard) oder der 4 × 4-Megawerke (Variante „megawerk“):
//   node tools/cityshots.mjs [Ordner] [Abfrage]
//   node tools/cityshots.mjs megawerk [Ordner] [Abfrage]
//   z. B. node tools/cityshots.mjs megawerk .smoke/megawerk
//   SPOTS=nah-bm,vergleich-steel,nacht-fuel node tools/cityshots.mjs megawerk .smoke/megawerk
import { openGame } from './smoke.mjs';

const isMega = process.argv[2] === 'megawerk';
const only = process.env.SPOTS?.split(',');
const want = (name) => !only || only.includes(name);

if (!isMega) {
  const out = process.argv[2] ?? '.smoke/office-city';
  const extra = process.argv[3] ?? '';
  const query = ['wx=clear', /(^|&)mood=/.test(extra) ? '' : 'mood=day', extra].filter(Boolean).join('&');
  const g = await openGame({
    out,
    query,
    beforeGoto: (page) => page.addInitScript(() => localStorage.setItem('frontline-kartenwahl', 'fest:office-city')),
  });
  await g.page.mouse.move(640, 300);
  await g.run(() => { window.__frontline.session().loop.paused = true; });
  const spots = [
    ['zentrum-nah', 0.5, 0.5, 2.2],
    ['zentrum', 0.5, 0.5, 1.2],
    ['banken', 0.5, 0.33, 1.6],
    ['altstadt', 0.5, 0.67, 1.8],
    ['bahnhof', 0.67, 0.48, 1.6],
    ['stadtpark', 0.64, 0.37, 1.4],
    ['weit', 0.5, 0.5, 0.55],
  ];
  for (const [name, fx, fy, zoom] of spots.filter(([n]) => want(n))) {
    await g.run(([fx, fy, zoom]) => {
      const s = window.__frontline.session();
      s.renderer.camera.zoom = zoom;
      s.renderer.camera.centerOn(s.camera.mapW * fx, s.camera.mapH * fy);
    }, [fx, fy, zoom]);
    await g.page.waitForTimeout(1500);
    await g.shot(name);
  }
  const styles = ['wk_glas', 'wk_deco', 'wk_prisma', 'wk_nadel', 'bu_riegel', 'bu_kontor', 'bu_campus', 'bu_wuerfel', 'bu_parkhaus'];
  for (const st of styles.filter((st) => want(`typ-${st}`))) {
    const ok = await g.run(([st]) => {
      const s = window.__frontline.session();
      const b = s.game.map.town.buildings.find((o) => o.style === st && Math.abs(o.x - 5536) < 2600 && Math.abs(o.y - 5536) < 2600);
      if (!b) return false;
      s.renderer.camera.zoom = 2.6;
      s.renderer.camera.centerOn(b.x, b.y - 60);
      return true;
    }, [st]);
    if (!ok) continue;
    await g.page.waitForTimeout(1200);
    await g.shot(`typ-${st}`);
  }
  console.log('Karte:', await g.run(() => window.__frontline.session().game.map.name));
  if (g.errors.length) console.log(g.errors.join('\n'));
  await g.close();
} else {
  const out = process.argv[3] ?? '.smoke/megawerk';
  const extra = process.argv[4] ?? '';
  const KINDS = ['bm', 'steel', 'mun', 'fuel', 'kero'];

  /** Schauplatz mit allen 5 Megawerken + je 4 normalen Stufe-3-Werken daneben aufbauen (Team 0 Blau, plus 1 Team-1-Beispiel). */
  async function setupShowcase(g) {
    return g.run(async (kinds) => {
      const s = window.__frontline.session();
      s.loop.paused = true;
      s.loop.stop();
      const game = s.game;
      const c = game.city[0];
      const { KIND_ID } = await import('/js/data/citykinds.js');
      const { bigCells, bigCenter } = await import('/js/game/city/cells.js');
      const { rebuildList, syncEntity } = await import('/js/game/city/state.js');
      const { formMega } = await import('/js/game/city/mega.js');

      // Möglichst flache Fläche suchen (Höhenunterschied minimal, damit kein Hang in die 4 × 4-Modelle schneidet)
      const S = c.cell;
      const spanQ = kinds.length * 7 + 2;
      const spanR = 12;
      let qBase = 26;
      let rBase = 26;
      let bestVar = Infinity;
      const rel = game.relief;
      for (let r = 16; r < c.rows - spanR - 16; r += 4) {
        for (let q = 16; q < c.cols - spanQ - 16; q += 4) {
          let lo = Infinity;
          let hi = -Infinity;
          let water = false;
          for (let y = r; y <= r + spanR; y += 2) {
            for (let x = q; x <= q + spanQ; x += 2) {
              const h = rel ? rel.displayAt((x + 0.5) * S, (y + 0.5) * S) : 0;
              if (h < 1) { water = true; break; }
              if (h < lo) lo = h;
              if (h > hi) hi = h;
            }
            if (water) break;
          }
          if (!water && hi - lo < bestVar) {
            bestVar = hi - lo;
            qBase = q;
            rBase = r;
          }
        }
      }
      const x0 = (qBase - 4) * S;
      const y0 = (rBase - 4) * S;
      const x1 = (qBase + spanQ + 4) * S;
      const y1 = (rBase + spanR + 4) * S;
      if (game.map.town?.buildings) {
        game.map.town.buildings = game.map.town.buildings.filter((b) => b.x < x0 || b.x > x1 || b.y < y0 || b.y > y1);
      }
      if (game.map.trees) game.map.trees = game.map.trees.filter((t) => t.x < x0 || t.x > x1 || t.y < y0 || t.y > y1);
      if (game.map.obstacles) game.map.obstacles = game.map.obstacles.filter((o) => o.x < x0 || o.x > x1 || o.y < y0 || o.y > y1);
      for (const city of game.city) {
        for (let r = rBase - 3; r <= rBase + spanR + 3; r++) {
          for (let q = qBase - 3; q <= qBase + spanQ + 3; q++) {
            const i = r * city.cols + q;
            city.blocked[i] = 0;
            if (city.felled) city.felled[i] = 1;
            city.kind[i] = 0;
            city.level[i] = 0;
            city.part[i] = 0;
            if (city.mega) city.mega[i] = 0;
            if (city.plot) city.plot[i] = 0;
            city.ents.delete(i);
          }
        }
      }
      // Nebel komplett aufdecken für klare Fotos
      game.fog[0].visible.fill(1);
      game.fog[0].explored.fill(1);
      game.fog[0].version++;

      const putWork = (city, q, r, kind) => {
        const a = r * city.cols + q;
        for (const j of bigCells(city, a, 2)) {
          city.kind[j] = KIND_ID[kind];
          city.level[j] = 3;
          city.part[j] = a + 1;
        }
        syncEntity(game, city, a);
        return a;
      };
      const putRoad = (q, r) => {
        const i = r * c.cols + q;
        c.kind[i] = KIND_ID.road;
        c.level[i] = 0;
      };

      // Boulevard-Straße zwischen Megawerk-Reihe (oben) und 4er-Vergleichsreihe (unten)
      for (let q = qBase - 2; q <= qBase + kinds.length * 7; q++) {
        putRoad(q, rBase + 4);
        putRoad(q, rBase + 5);
      }
      const pts = {};
      kinds.forEach((k, idx) => {
        const q = qBase + idx * 7;
        // Oben: 4 Stufe-3-Werke -> verschmelzen zu 1 Megawerk (4 × 4)
        for (const [dq, dr] of [[0, 0], [2, 0], [0, 2], [2, 2]]) putWork(c, q + dq, rBase + dr, k);
        const a = formMega(game, c, q, rBase);
        const mc = bigCenter(c, a, 4);
        // Unten: 4 normale Stufe-3-Werke im Quadrat zum direkten Vergleich (nicht verschmolzen)
        const rCmp = rBase + 6;
        for (const [dq, dr] of [[0, 0], [2, 0], [0, 2], [2, 2]]) putWork(c, q + dq, rCmp + dr, k);
        const cmp = { x: (q + 2) * S, y: (rCmp + 2) * S };
        pts[k] = { mx: mc.x, my: mc.y, cx: cmp.x, cy: cmp.y };
        // Verbindungsstraße rechts neben jedem Paar
        for (let r = rBase - 1; r <= rBase + 10; r++) putRoad(q + 5, r);
      });
      rebuildList(c);
      c.ver++;
      s.renderer.invalidateStatic3d?.();
      const mid = pts.mun;
      return { pts, mid: { x: mid.mx, y: (mid.my + mid.cy) / 2 }, bestVar };
    }, KINDS);
  }

  async function shootPass(label, queryExtra, shotsFn) {
    const query = ['wx=clear', queryExtra, extra].filter(Boolean).join('&');
    const g = await openGame({ seed: 7, out, query, scale: 1, start: false });
    await g.page.click('button.primary', { timeout: 60000 });
    await g.page.waitForFunction(() => window.__frontline?.session()?.game, { timeout: 60000 });
    await g.page.mouse.move(640, 300);
    const info = await setupShowcase(g);
    await shotsFn(g, info);
    if (g.errors.length) console.log(`[${label}] Fehler:\n${g.errors.join('\n')}`);
    await g.close();
  }

  const moveCam = async (g, x, y, zoom, rot = 0, liftPx = 0) => {
    await g.run(([x, y, zoom, rot, liftPx]) => new Promise((resolve) => {
      const s = window.__frontline.session();
      const cam = s.renderer.camera;
      cam.rot = rot;
      cam.turn = 0;
      cam.zoom = zoom;
      cam.centerOn(x, y);
      if (liftPx) cam.pan(0, liftPx); // hohe Türme/Kamine in allen 4 Drehungen sauber ins Bild schieben
      s.loop.start();
      requestAnimationFrame(() => requestAnimationFrame(() => {
        s.loop.stop();
        resolve();
      }));
    }), [x, y, zoom, rot, liftPx]);
  };
  const snap = async (g, name) => {
    await g.shot(name);
    console.log('Foto:', name);
  };

  // 1. Tag (Übersicht weit, Vergleich 1:1, Nahaufnahmen alle 5, 4 Drehungen)
  const dayNeeded = ['uebersicht-weit', ...KINDS.flatMap((k) => [`vergleich-${k}`, `nah-${k}`, ...[0, 90, 180, 270].map((d) => `drehung-${k}-${d}`)])].some(want);
  if (dayNeeded) {
    await shootPass('tag', 'mood=day&weather=summer', async (g, { pts, mid }) => {
      if (want('uebersicht-weit')) {
        await moveCam(g, mid.x, mid.y, 0.52, 0, -25);
        await snap(g, 'uebersicht-weit');
      }
      for (const k of KINDS) {
        const p = pts[k];
        if (want(`vergleich-${k}`)) {
          await moveCam(g, p.mx, (p.my + p.cy) / 2, 1.05, 0, -25);
          await snap(g, `vergleich-${k}`);
        }
        if (want(`nah-${k}`)) {
          await moveCam(g, p.mx, p.my, 1.4, 0, -45);
          await snap(g, `nah-${k}`);
        }
        for (const [r, deg] of [[0, 0], [1, 90], [2, 180], [3, 270]]) {
          if (!want(`drehung-${k}-${deg}`)) continue;
          await moveCam(g, p.mx, p.my, 1.35, r, -45);
          await snap(g, `drehung-${k}-${deg}`);
        }
      }
    });
  }

  // 2. Nacht (alle 5 nah + Übersicht)
  const nightNeeded = ['nacht-uebersicht', ...KINDS.map((k) => `nacht-${k}`)].some(want);
  if (nightNeeded) {
    await shootPass('nacht', 'mood=night&weather=summer', async (g, { pts, mid }) => {
      if (want('nacht-uebersicht')) {
        await moveCam(g, mid.x, mid.y, 0.58, 0, -25);
        await snap(g, 'nacht-uebersicht');
      }
      for (const k of KINDS) {
        if (!want(`nacht-${k}`)) continue;
        await moveCam(g, pts[k].mx, pts[k].my, 1.4, 0, -45);
        await snap(g, `nacht-${k}`);
      }
    });
  }

  // 3. Winter (alle 5 nah + Übersicht)
  const winterNeeded = ['winter-uebersicht', ...KINDS.map((k) => `winter-${k}`)].some(want);
  if (winterNeeded) {
    await shootPass('winter', 'mood=day&weather=winter', async (g, { pts, mid }) => {
      if (want('winter-uebersicht')) {
        await moveCam(g, mid.x, mid.y, 0.58, 0, -25);
        await snap(g, 'winter-uebersicht');
      }
      for (const k of KINDS) {
        if (!want(`winter-${k}`)) continue;
        await moveCam(g, pts[k].mx, pts[k].my, 1.4, 0, -45);
        await snap(g, `winter-${k}`);
      }
    });
  }
  console.log('Megawerk-Fotos fertig:', out);
}
