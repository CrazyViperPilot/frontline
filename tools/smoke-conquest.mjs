// Browser-Prüfung „Eroberungs-HUD“, auf Basis von tools/smoke.mjs.
// Aufruf: node tools/smoke-conquest.mjs [.smoke/eroberungs-hud]
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { openGame } from './smoke.mjs';

const out = process.argv[2] ?? '.smoke/eroberungs-hud';

async function check(device, query, fn) {
  const g = await openGame({ device, query: `lowres=1&detail=low&shadows=off&${query}`, seed: 7, out: join(out, device), start: false });
  try {
    await g.press('.start-details:has([data-cq]) > summary');
    await fn(g);
    assert.deepEqual(g.errors, []);
  } finally {
    await g.close();
  }
}

async function start(g) {
  const button = g.page.locator('button.primary');
  if (g.touch) await button.tap({ timeout: 45000 });
  else await button.click({ noWaitAfter: true, timeout: 45000 });
  await g.page.waitForFunction(() => window.__frontline?.session()?.hud);
  return g.run(() => {
    const { game, camera, controller, hud, loop } = window.__frontline.session();
    loop.stop();
    // HUD weiter im Takt aktualisieren, Software-WebGL nur für die Fotos zeichnen.
    hud.refresh();
    setInterval(() => hud.update(), 100);
    camera.zoom = 0.8;
    camera.rot = 2;
    camera.turn = 0.1;
    controller.view.selection.add(game.units.find((u) => u.team === 0).id);
    return { zoom: camera.zoom, rot: camera.rot, turn: camera.turn, selection: [...controller.view.selection] };
  });
}

async function shot(g, name) {
  await g.run(() => {
    const { controller, renderer } = window.__frontline.session();
    renderer.render(controller.view);
    renderer.gl.getContext().finish();
  });
  await g.shot(name);
}

async function jump(g, index, state, activate) {
  // Erwartete Lage mit der normalen Kamera-Zentrierung berechnen, dann die Kamera absichtlich woanders platzieren.
  const expected = await g.run((i) => {
    const { game, camera } = window.__frontline.session();
    const f = game.conquest.flags[i];
    camera.centerOn(f.x, f.y);
    const pos = { x: camera.x, y: camera.y };
    const home = game.map.spawns[0];
    camera.centerOn(home.x, home.y);
    return pos;
  }, index);
  await activate();
  const actual = await g.run(() => {
    const { camera, controller } = window.__frontline.session();
    const { x, y, zoom, rot, turn } = camera;
    return { x, y, zoom, rot, turn, selection: [...controller.view.selection] };
  });
  assert.deepEqual(actual, { ...expected, ...state });
}

await check('desktop', 'mood=night', async (g) => {
  await g.press('[data-opp="3"]');
  const state = await start(g);
  const a = g.page.getByRole('button', { name: 'Flagge A', exact: true });
  const b = g.page.getByRole('button', { name: 'Flagge B', exact: true });
  assert.equal(await g.page.locator('.flag-buttons button').count(), 16);
  await jump(g, 0, state, () => a.click({ noWaitAfter: true }));
  await a.focus();
  await g.page.keyboard.press('Tab');
  assert.ok(await b.evaluate((el) => el === document.activeElement));
  await jump(g, 1, state, () => g.page.keyboard.press('Enter'));

  const oldButton = await b.elementHandle();
  await g.run(() => {
    const { game } = window.__frontline.session();
    Object.assign(game.conquest.flags[1], { owner: 1, capTeam: 1, p: 1 });
    game.update(0.05);
  });
  await g.page.waitForFunction(() => document.querySelector('[data-flag="1"]').dataset.owner === '1');
  assert.ok(await oldButton.evaluate((el) => el === document.activeElement));
  assert.match(await g.page.locator('[data-ticket-rate]').textContent(), /−2 Tickets je 10 s · keine Flagge/);
  await jump(g, 1, state, () => g.page.keyboard.press('Space'));

  await g.run(() => {
    const { game, camera } = window.__frontline.session();
    Object.assign(game.conquest.flags[5], { owner: 0, capTeam: 0, p: 1 });
    const contested = game.conquest.flags[6];
    Object.assign(contested, { owner: 1, capTeam: 1, p: 0.45 });
    game.update(0.05);
    contested.contested = true;
    const flag = game.conquest.flags[5];
    camera.zoom = camera.zoomMin;
    camera.centerOn(flag.x, flag.y);
  });
  await shot(g, 'zufall-nacht-ferne');
});

await check('phone', '', async (g) => {
  await g.press('[data-opp="3"]');
  const state = await start(g);
  assert.equal(await g.page.locator('.flag-buttons button').count(), 16);
  assert.ok(await g.run(() => {
    const strip = document.querySelector('.flag-strip').getBoundingClientRect();
    return [...document.querySelectorAll('.top .pt, .top .clock')].every((el) => el.getBoundingClientRect().bottom <= strip.top);
  }), 'Flaggenleiste verdeckt die Tickets und Steuerknöpfe nicht');
  for (const index of [0, 15]) {
    const button = `[data-flag="${index}"]`;
    assert.ok(await g.reachable(button), `Flaggenknopf ${index + 1} antippbar`);
    const box = await g.page.locator(button).boundingBox();
    assert.ok(box.width >= 44 && box.height >= 44);
    await jump(g, index, state, () => g.press(button));
  }
  await shot(g, 'zufall-telefon-quer');
  assert.ok(await g.reachable('.strike-fab'), 'seitliche Befehle bleiben erreichbar');
});

await check('desktop', '', async (g) => {
  await g.press('[data-mapmode="fixed"]');
  await g.page.locator('[data-mapsel]').selectOption('fest:east-europe-railway');
  const state = await start(g);
  assert.equal(await g.page.locator('.flag-buttons button').count(), 7);
  const factory = g.page.getByRole('button', { name: 'Flagge F (Fabrik)', exact: true });
  await jump(g, 5, state, () => factory.click({ noWaitAfter: true }));
  await g.run(() => {
    const { game, camera } = window.__frontline.session();
    const flag = game.conquest.flags[5];
    Object.assign(flag, { owner: 1, capTeam: 1, p: 0.65 });
    game.update(0.05);
    flag.contested = true;
    camera.rot = 1;
    camera.zoom = 1.2;
    camera.centerOn(flag.x, flag.y);
  });
  await shot(g, 'east-europe-railway-fabrik');
});

await check('desktop', '', async (g) => {
  await g.press('[data-cq="0"]');
  await start(g);
  assert.equal(await g.page.locator('.flag-strip, [data-ticket-rate]').count(), 0);
  const winPoints = await g.run(() => window.__frontline.session().game.winPoints);
  assert.equal(await g.page.locator('[data-pn="0"]').textContent(), `0 / ${winPoints}`);
});

console.log(`Eroberungs-HUD: Ticketanzeige, Flaggenknöpfe und klassische Punkte geprüft. Fotos in ${out}/`);
