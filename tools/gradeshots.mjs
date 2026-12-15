// Fotos „Grafik-Feinabstimmung“ (Paket GRADE): Referenzszene aus docs/prd/art-direction.md §1 in allen Stimmungen und Detailstufen.
// Seed 7, `shake=0`, Kartenmitte (5536, 5536) bei Zoom 1: je Team Blau und Rot 3 `tank`, 1 `ifv`, 6 `rifleman`, 2 `at`, Befehl `attackMove`
// auf die Mitte; zwei nahe Häuser auf 15 % (Brand) und 45 % HP (Einschläge); genau 120 Schritte à 0,05 s. Dazu die Teamreihe: je ein Panzer
// und ein Schütze in den vier Teamfarben nebeneinander (Eroberung mit drei Computergegnern).
//
//   node tools/gradeshots.mjs <Ordner> [Abfrage]       z. B. node tools/gradeshots.mjs .smoke/grade/vorher "detail=high"
//   LOOKS=nacht,abend   nur diese Lagen (tag, morgen, abend, nacht, regen, schnee)
//   DEVICE=phone        anderes Gerät (desktop, tablet, phone); SCENES=gefecht,teams  nur diese Szenen; ZOOM=1 (Standard)
//   TWEAK='{"post3d":{"mood":{"night":{"sat":1}}},"MOODS":{"night":{"vig":0.1}}}'
//                       Werte aus BALANCE (und MOODS aus render/mood.js) für diesen Lauf überschreiben, tief gemischt: Probe vor der Änderung
//   AIMY=0.62           Bildhöhe (Anteil), auf der das Ziel liegt (Standard 0,45; Telefon: tiefer, sonst deckt die Leiste die Einheiten)
//   DEFAULT_DETAIL=1    Detailstufe des Geräts statt `detail=high` (Telefon: Standardwerte der Geräteklasse)
// Läuft auch in alten Ständen (Vergleich in einem git worktree, Skript dorthin kopieren).
import { openGame } from './smoke.mjs';

const out = process.argv[2] ?? '.smoke/grade';
const extra = process.argv[3] ? '&' + process.argv[3] : '';
const device = process.env.DEVICE ?? 'desktop';
const zoom = Number(process.env.ZOOM ?? 1);
const looks = [
  ['tag', 'weather=summer&wx=clear&mood=day'],
  ['morgen', 'weather=summer&wx=clear&mood=morning'],
  ['abend', 'weather=autumn&wx=clear&mood=evening'],
  ['nacht', 'weather=summer&wx=clear&mood=night'],
  ['regen', 'weather=autumn&wx=rain&mood=day'],
  ['schnee', 'weather=winter&wx=snow&mood=day'],
];
const only = process.env.LOOKS?.split(',');
const scenes = process.env.SCENES?.split(',') ?? ['gefecht', 'teams']; // dazu: boom (Einschläge und Mündungsfeuer, Prüfung gegen grelle Scheiben)
const CX = 5536;
const CY = 5536;

/** Kamera auf (x, y) mit Zoom; Ziel auf 45 % der Bildhöhe (unten liegen Minimap und Auswahl). */
const aim = (g, x, y, z) =>
  g.run(([x, y, z, fy]) => {
    const cam = window.__frontline.session().renderer.camera;
    cam.zoom = z;
    cam.centerOn(x, y);
    for (let k = 0; k < 3; k++) {
      const p = cam.worldToScreen(x, y);
      cam.pan(cam.viewW / 2 - p.x, cam.viewH * fy - p.y);
    }
  }, [x, y, z, Number(process.env.AIMY ?? 0.45)]);

for (const [look, q] of looks.filter(([l]) => !only || only.includes(l))) {
  for (const scene of scenes) {
    const g = await openGame({
      seed: 7, out, query: `${/(^|&)detail=/.test(extra) || process.env.DEFAULT_DETAIL ? '' : 'detail=high&'}shake=0&${q}${extra}`, device,
      // Teamreihe: Eroberung mit 3 Computergegnern (Startmenü merkt die Zahl in localStorage)
      beforeGoto: scene === 'teams' ? (page) => page.addInitScript(() => localStorage.setItem('frontline-gegner', '3')) : null,
    });
    await g.page.mouse.move(640, 300); // nicht am Rand: sonst schiebt der Rand die Kamera
    if (scene === 'gefecht') {
      await g.run(([x, y]) => {
        const s = window.__frontline.session();
        const gm = s.game;
        s.loop.paused = true;
        const ids = [[], []];
        const add = (type, team, dx, dy) => {
          const u = gm.spawnUnit(type, team, x + (team ? 1 : -1) * dx, y + dy);
          if (u) ids[team].push(u.id);
        };
        for (let team = 0; team < 2; team++) {
          for (let i = 0; i < 3; i++) add('tank', team, 160 + i * 17, (i - 1) * 46);
          add('ifv', team, 195, 90);
          for (let i = 0; i < 6; i++) add('rifleman', team, 120 + (i % 3) * 14, -96 + i * 30);
          for (let i = 0; i < 2; i++) add('at', team, 115 + i * 20, 130 - i * 260);
        }
        for (let team = 0; team < 2; team++) gm.issue(team, { type: 'attackMove', ids: ids[team], x, y });
        const near = gm.houses.filter((h) => h.alive).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
        near.slice(0, 2).forEach((h, i) => (h.hp = h.maxHp * (i === 0 ? 0.15 : 0.45)));
        for (let i = 0; i < 120; i++) gm.update(0.05);
      }, [CX, CY]);
    } else if (scene === 'boom') {
      // Einschläge: Granaten, Gebäudetreffer und Mündungsfeuer um einen Panzer, ein Haus brennt; kurz vor dem Foto 0,1 s weiterrechnen
      await g.run(([x, y]) => {
        const s = window.__frontline.session();
        const gm = s.game;
        s.loop.paused = true;
        const t = gm.spawnUnit('tank', 0, x - 90, y + 40);
        gm.spawnUnit('tank', 1, x + 110, y + 20);
        const near = gm.houses.filter((h) => h.alive).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
        near[0].hp = near[0].maxHp * 0.15;
        for (let i = 0; i < 20; i++) gm.update(0.05);
        const k = [[-20, 10, 'artillery'], [60, 60, 'cannon'], [150, 10, 'cannon'], [20, -50, 'artillery']];
        for (const [dx, dy, snd] of k) gm.addEffect('explosion', x + dx, y + dy, 1, t.x, t.y, snd);
        gm.addEffect('muzzle', x - 60, y + 30, 0, x + 110, y + 20, 'cannon');
        gm.addEffect('shell', x - 70, y + 36, 0, x + 110, y + 20, 'cannon');
        gm.update(0.05);
        gm.update(0.05);
      }, [CX, CY]);
    } else {
      // Teamreihe: je Team ein Panzer und ein Schütze nebeneinander (Eroberung mit drei Computergegnern, echte Teams 0 bis 3)
      await g.run(([x, y]) => {
        const s = window.__frontline.session();
        const gm = s.game;
        s.loop.paused = true;
        for (let team = 0; team < 4; team++) {
          gm.spawnUnit('tank', team, x - 150 + team * 100, y - 20);
          gm.spawnUnit('rifleman', team, x - 150 + team * 100, y + 40);
        }
        for (let i = 0; i < 20; i++) gm.update(0.05); // Einheiten einsetzen lassen (Sicht, Anzeige)
      }, [CX, CY + 270]);
    }
    if (process.env.TWEAK) {
      await g.run(async (t) => {
        const { BALANCE } = await import('/js/data/balance.js');
        const { MOODS } = await import('/js/render/mood.js');
        const merge = (a, b) => { for (const k of Object.keys(b)) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) merge(a[k], b[k]); else a[k] = b[k]; } };
        const { MOODS: m, ...rest } = JSON.parse(t); // Schlüssel „MOODS“ = js/render/mood.js, alles andere = BALANCE
        merge(BALANCE, rest);
        if (m) merge(MOODS, m);
      }, process.env.TWEAK);
    }
    await aim(g, CX, scene === 'teams' ? CY + 270 : CY, zoom);
    await g.run(() => (window.__frontline.session().loop.paused = true));
    await g.page.waitForTimeout(1200);
    if (process.env.DBG) console.log(look, scene, JSON.stringify(await g.run(() => { const s = window.__frontline.session(); const c = s.renderer.camera; return { cam: [c.x, c.y, c.zoom], teams: s.game.teams.length, units: s.game.units.length }; })));
    await g.shot(`${look}-${scene}`);
    if (g.errors.length) console.log(look, scene, g.errors.join('\n'));
    await g.close();
  }
}
