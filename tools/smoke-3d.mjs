// Prüfskript Ansicht 3D (Playwright, Chromium mit Software-WebGL): seit Paket „Alte Maler entfernen“ nur noch Prüfungen der Ansicht 3D
// (der Vergleich gemalt gegen 3D der Umbaupakete entfällt mit den Malern; Geschichte in docs/archiv/plan-3d.md).
//   kamera     Prüfwürfel (?cubes=1): three-Bild genau bei camera.worldToScreen (unter 1 px, 4 Drehungen, 3 Zoomstufen)
//   speicher   Billboards und Speicher bleiben beim Zoomen und Laufen der Partie begrenzt (--minutes N)
//   balken     Lebensbalken, Sterne und Schilder über Einheiten und Gebäuden bei jeder Neigung
//   befehl     Auswahl per Klick und Marschbefehl in 3D (Gerät desktop)
//   rundgang   je Gerät (--devices desktop,tablet,phone): Seed 7 Sommer und Winter, 4 Drehungen, Neigung 60°, Zoom 0,5 und 1,6,
//              Nacht; Fotos <out>/rundgang/, Bildrate (measureFps), Browserfehler
// Aufruf: node tools/smoke-3d.mjs [--only kamera|speicher|balken|befehl|rundgang] [--out .smoke/3d] [--scale 2] [--minutes 1]
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { openGame, measureFps } from './smoke.mjs';

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const out = arg('out', '.smoke/3d');
const scale = Number(arg('scale', 2));
const minutes = Number(arg('minutes', 1));
const only = arg('only', null);
const ZOOMS = [0.35, 1, 1.6];
const LIMIT = 1; // px
let fail = 0;
const errors = [];

/** Ansicht setzen: Drehung, Zoom, Mitte auf der eigenen Hauptstadt (sonst Kartenmitte) mit Versatz. */
const view = (g, rot, zoom, dx = 0, dy = 0) =>
  g.run(
    ({ rot, zoom, dx, dy }) => {
      const s = window.__frontline.session();
      const cam = s.camera;
      cam.rot = rot;
      cam.zoom = zoom;
      const hq = s.game.buildings.find((b) => b.main && b.team === 0);
      cam.centerOn((hq?.x ?? cam.mapW / 2) + dx, (hq?.y ?? cam.mapH / 2) + dy);
    },
    { rot, zoom, dx, dy },
  );

const freeView = (g, yaw, tilt, zoom = 1) =>
  g.run(
    ({ yaw, tilt, zoom }) => {
      const s = window.__frontline.session();
      const cam = s.camera;
      cam.rot = 0;
      cam.turn = 0;
      cam.turnBy((yaw * Math.PI) / 180);
      cam.setTilt((tilt * Math.PI) / 180);
      cam.zoom = zoom;
      const hq = s.game.buildings.find((b) => b.main && b.team === 0);
      cam.centerOn(hq?.x ?? cam.mapW / 2, hq?.y ?? cam.mapH / 2);
      for (let i = 0; i < 3; i++) s.renderer.render(s.controller.view);
    },
    { yaw, tilt, zoom },
  );

async function camera() {
  const g = await openGame({ seed: 3, query: 'cubes=1', scale, out });
  try {
    const has3D = await g.run(() => typeof window.__frontline.session().renderer.probe === 'function');
    if (!has3D) throw new Error('kein Renderer3D (WebGL fehlt oder three.js nicht geladen)');
    console.log('Kamera: Drehung  Zoom   größte Abweichung (px)  Würfel');
    for (let rot = 0; rot < 4; rot++) {
      for (const zoom of ZOOMS) {
        await view(g, rot, zoom);
        await g.page.waitForTimeout(400);
        const res = (await g.run(() => window.__frontline.session().renderer.probe())).filter((p) => p.vis !== false); // nur Würfel im Bild
        if (!res.length) throw new Error('keine Prüfwürfel');
        const worst = res.reduce((a, b) => (b.d > a.d ? b : a));
        if (worst.d >= LIMIT || !Number.isFinite(worst.d)) fail++;
        console.log(`        ${rot}        ${zoom.toFixed(2).padEnd(5)}  ${worst.d.toFixed(4).padEnd(22)}  ${res.length} (größte: ${worst.name})`);
        await g.shot(`kamera-rot${rot}-zoom${zoom}`);
      }
    }
    await g.run(() => {
      const s = window.__frontline.session();
      s.camera.rot = 0;
      s.camera.zoom = 1.6;
      s.camera.centerOn(s.camera.mapW - 80, s.camera.mapH - 80);
    });
    await g.page.waitForTimeout(400);
    await g.shot('kamera-ecke'); // Würfel am Hang, Kreuz = camera.worldToScreen am Fuß
  } finally {
    errors.push(...g.errors);
    await g.close();
  }
}

/** Teil „speicher“: Ansichten wechseln (--minutes), Atlasseiten der Billboards und JS-Speicher bleiben begrenzt. */
async function memory() {
  const g = await openGame({ seed: 3, query: '', scale: 1, out });
  try {
    const stat = () =>
      g.run(() => {
        const s = window.__frontline.session();
        return { ...s.renderer.billboards.stats(), heap: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6) };
      });
    const a = await stat();
    const t0 = Date.now();
    let k = 0;
    while (Date.now() - t0 < minutes * 60000) {
      const zoom = 0.35 + ((Math.sin(k * 0.7) + 1) / 2) * 1.25;
      await view(g, k % 4, zoom, Math.sin(k * 0.3) * 1500, Math.cos(k * 0.2) * 1500);
      await g.page.waitForTimeout(300);
      k++;
    }
    const b = await stat();
    console.log(`Speicher (${minutes} min, ${k} Ansichten): Atlasseiten ${a.pages} → ${b.pages}, Leerungen ${b.resets}, JS ${a.heap} → ${b.heap} MB`);
    if (b.pages > 4) fail++;
    await g.shot('speicher-ende');
  } finally {
    errors.push(...g.errors);
    await g.close();
  }
}

// Balken und Schilder (Paket „Balken und Schilder“, --only balken): Lebensbalken, Stern, Versorgung, Stadtschilder und Besatzungsschild
// bei Neigung 30°/45°/60° in zwei Drehungen; Fotos <out>/balken/neigung<30|45|60>-dreh<000|045>.png zum Ansehen (Balken sitzen über den Körpern).
async function barsPart() {
  const dir = 'balken';
  await mkdir(join(out, dir), { recursive: true });
  const g = await openGame({ seed: 3, query: '', scale, out });
  try {
    const ok = await g.run(() => {
      const s = window.__frontline.session();
      s.loop.paused = true;
      const hq = s.game.buildings.find((b) => b.main && b.team === 0);
      const list = [
        s.game.spawnUnit('tank', 0, hq.x + 260, hq.y + 200),
        s.game.spawnUnit('truck', 0, hq.x + 330, hq.y + 150),
        s.game.spawnUnit('rifleman', 0, hq.x + 200, hq.y + 260),
      ].filter(Boolean);
      for (const u of list) {
        u.hp = u.maxHp * 0.5;
        s.controller.view.selection.add(u.id);
      }
      const hero = s.game.units.find((u) => u.team === 0 && u.def.hero);
      if (hero) {
        hero.x = hq.x + 300;
        hero.y = hq.y + 260;
      }
      window.__barsAt = { x: hq.x + 270, y: hq.y + 210 };
      return list.length;
    });
    if (!ok) throw new Error('Einheiten für die Balken nicht gesetzt');
    console.log('Balken und Schilder: Fotos je Neigung und Drehung');
    for (const tilt of [30, 45, 60]) {
      for (const yaw of [0, 45]) {
        await freeView(g, yaw, tilt, 1.4);
        await g.run(() => {
          const s = window.__frontline.session();
          s.camera.centerOn(window.__barsAt.x, window.__barsAt.y);
          for (let i = 0; i < 3; i++) s.renderer.render(s.controller.view);
        });
        await g.shot(`${dir}/neigung${tilt}-dreh${String(yaw).padStart(3, '0')}`);
      }
    }
  } finally {
    errors.push(...g.errors);
    await g.close();
  }
}

/** Auswahl per Klick/Tippen auf das Bild einer Einheit in 3D und Befehl per Rechtsklick/Tippen auf den Boden. */
async function mvpOrder(g, dir, dev) {
  const { page } = g;
  const u = await g.run(() => {
    const s = window.__frontline.session();
    s.loop.paused = true;
    s.camera.rot = 0;
    s.camera.zoom = 1.2;
    s.controller.view.selection.clear();
    const hq = s.game.buildings.find((b) => b.main && b.team === 0);
    // freier Platz neben der Hauptstadt (Ausweichen übernimmt spawnUnit)
    const t = s.game.spawnUnit('tank', 0, hq.x + 320, hq.y + 320);
    if (!t) return null;
    s.camera.centerOn(t.x, t.y);
    for (let i = 0; i < 3; i++) s.renderer.render(s.controller.view);
    return { id: t.id, x: t.x, y: t.y };
  });
  if (!u) throw new Error('Panzer für die Auswahl nicht gesetzt');
  const at = (wx, wy) =>
    g.run(({ wx, wy }) => {
      const s = window.__frontline.session();
      const p = s.camera.worldToScreen(wx, wy);
      const r = s.renderer.canvas.getBoundingClientRect();
      return { x: r.left + p.x, y: r.top + p.y };
    }, { wx, wy });
  const p = await at(u.x, u.y);
  if (g.touch) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(300);
  const selected = await g.run((id) => window.__frontline.session().controller.view.selection.has(id), u.id);
  await g.shot(`mvp/${dev}-auswahl-3d`);
  if (!selected) return { selected, moved: 0 };
  // Ziel: 260 Welt-px weiter (Bild nach rechts unten), auf dem Boden
  const q = await at(u.x + 260, u.y + 60);
  if (g.touch) await page.touchscreen.tap(q.x, q.y);
  else await page.mouse.click(q.x, q.y, { button: 'right' });
  await g.run(() => (window.__frontline.session().loop.paused = false));
  await page.waitForTimeout(3000);
  const moved = await g.run(({ id, x, y }) => {
    const t = window.__frontline.session().game.units.find((v) => v.id === id);
    return t ? Math.hypot(t.x - x, t.y - y) : 0;
  }, u);
  await g.run(() => (window.__frontline.session().loop.paused = true));
  await g.shot(`mvp/${dev}-befehl-3d`);
  return { selected, moved };
}

/** Teil „befehl“: Auswahl und Marschbefehl in 3D (mvpOrder). */
async function order() {
  const dir = join(out, 'befehl');
  await mkdir(dir, { recursive: true });
  const g = await openGame({ seed: 7, query: 'shadows=mid', scale: 1, out });
  try {
    await mvpOrder(g, dir, 'desktop');
    errors.push(...g.errors);
  } finally {
    await g.close();
  }
}

/** Teil „rundgang“: Fotos und Bildrate je Gerät in 3D. */
async function tour() {
  const dir = join(out, 'rundgang');
  await mkdir(dir, { recursive: true });
  for (const dev of arg('devices', 'desktop,tablet,phone').split(',')) {
    for (const season of ['summer', 'winter']) {
      const g = await openGame({ seed: 7, query: `shadows=mid&weather=${season}&wx=${season === 'winter' ? 'snow' : 'clear'}`, device: dev, out: dir });
      try {
        const ok = await g.run(() => !!window.__frontline.session()?.renderer.three);
        if (!ok) throw new Error(`${dev}: keine Ansicht 3D`);
        await g.run(() => (window.__frontline.session().loop.paused = true));
        for (const [name, yaw, tilt, zoom] of [['drehung0', 0, 30, 1], ['drehung1', 90, 30, 1], ['drehung2', 180, 30, 1], ['drehung3', 270, 30, 1], ['steil', 45, 60, 1], ['fern', 0, 30, 0.5], ['nah', 0, 30, 1.6]]) {
          await g.run(({ yaw, tilt, zoom }) => {
            const s = window.__frontline.session();
            const cam = s.camera;
            const hq = s.game.buildings.find((b) => b.main && b.team === 0);
            cam.rot = Math.round(yaw / 90) % 4;
            cam.turn = 0;
            cam.tilt = (tilt * Math.PI) / 180;
            cam.zoom = zoom;
            cam.centerOn(hq.x + 120, hq.y + 80);
          }, { yaw, tilt, zoom });
          await g.page.waitForTimeout(400);
          await g.shot(`${dev}-${season}-${name}`);
        }
        if (season === 'summer') {
          await g.run(() => (window.__frontline.session().renderer.mood = 'night'));
          await g.page.waitForTimeout(400);
          await g.shot(`${dev}-nacht`);
          await g.run(() => {
            const s = window.__frontline.session();
            s.renderer.mood = 'off';
            s.loop.paused = false;
          });
          console.log(`rundgang ${dev}: ${JSON.stringify(await measureFps(g, 3000))}`);
        }
        errors.push(...g.errors.map((e) => `${dev} ${season}: ${e}`));
      } finally {
        await g.close();
      }
    }
  }
}

try {
  if (!only || only === 'kamera') await camera();
  if (!only || only === 'speicher') await memory();
  if (!only || only === 'balken') await barsPart();
  if (!only || only === 'befehl') await order();
  if (!only || only === 'rundgang') await tour();
} catch (e) {
  console.error(`Abbruch: ${e.message}`);
  fail++;
}
if (errors.length) console.error(`Browserfehler:\n${errors.join('\n')}`);
if (fail || errors.length) {
  console.error(`smoke-3d: ${fail} Prüfungen fehlgeschlagen, ${errors.length} Browserfehler`);
  process.exit(1);
}
console.log(`smoke-3d: alles in Ordnung, keine Browserfehler; Fotos in ${out}/`);
