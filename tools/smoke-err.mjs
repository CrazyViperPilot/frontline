// ERR im Browser prüfen: normaler Lauf mit eingespritztem Fehler, danach der öffentliche Debug-Link.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { openGame } from './smoke.mjs';

const errorOverlay = '#overlay[data-kind="simerror"]';
const saves = [];
let finishes = 0;
const normal = await openGame({
  start: false,
  width: 800,
  height: 600,
  query: 'simerror=1&detail=low&shadows=off&post=0&aa=0&fps=30&lowres=1',
  async beforeGoto(page) {
    await page.route(/\/\?debug=1&/, (route) => route.fulfill({
      status: 302,
      headers: { location: route.request().url().replace('debug=1', 'debug=0') },
    }));
    await page.route('**/sw.js', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
    await page.route('**/js/main.js', async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      await route.fulfill({ response, body: body + '\nwindow.errTest = { session: () => session, saveNow };\n' });
    });
    await page.route('**/api/*.php*', async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname;
      const body = req.postDataJSON();
      if (path.endsWith('/save.php')) {
        if (body?.action === 'save') saves.push(body);
        const id = url.searchParams.get('id');
        if (id) {
          const rec = saves.findLast((s) => s.meta.id === id);
          return route.fulfill(rec ? { json: rec } : { status: 404, json: {} });
        }
        if (req.method() === 'GET') return route.fulfill({ json: { saves: saves.map((s) => s.meta) } });
      }
      if (path.endsWith('/match.php') && body?.action === 'finish') finishes++;
      if (path.endsWith('/auth.php') && body?.action === 'me') {
        return route.fulfill({ json: { user: { email: 'err@example.test', wallet: 1000 } } });
      }
      if (path.endsWith('/match.php') && body?.action === 'tokens') {
        return route.fulfill({ json: { wallet: 1000, tokens: [{ token: 'err-pruefung', w0: 1000, iat: Math.floor(Date.now() / 1000) }] } });
      }
      await route.fulfill({ json: {} });
    });
  },
});
try {
  const { page, run } = normal;
  await page.waitForFunction(() => localStorage.getItem('frontline-match-vorrat')?.includes('err-pruefung'));
  page.setDefaultTimeout(90000);
  await page.locator('button[data-act="start"]').dispatchEvent('click');
  await page.waitForFunction(() => window.errTest?.session()?.game.steps >= 20);
  assert.equal(await run(() => window.errTest.session().match?.token), 'err-pruefung');
  assert.equal(await page.locator(errorOverlay).count(), 0, 'simerror allein löst im normalen Spiel nichts aus');
  console.log('ERR: normalen, gewerteten Lauf gestartet.');

  const saved = await run(async () => {
    const s = window.errTest.session();
    s.loop.stop();
    while (s.game.time < 21) {
      for (const ai of s.ai) ai.update(0.05);
      s.game.update(0.05);
    }
    return window.errTest.saveNow(s);
  });
  assert.match(saved, /Gespeichert/);
  assert.equal(saves.length, 1, 'gültiger Stand erreicht den simulierten Webspace');
  console.log('ERR: gültigen Stand auf Gerät und simuliertem Webspace gespeichert.');
  const before = await run(async (id) => {
    const { loadSave } = await import('/js/ui/saves.js');
    const rec = await loadSave(id);
    return { meta: rec.meta, bytes: [...rec.bytes] };
  }, saves[0].meta.id);

  await run(() => {
    const s = window.errTest.session();
    const update = s.game.update.bind(s.game);
    s.lastSave = -100000; // Autosave wäre beim nächsten Bild fällig.
    s.game.update = (dt) => {
      update(dt);
      s.game.winner = 0;
      window.errQueued = window.errTest.saveNow(s);
      throw new Error('ERR-Prüfung zwischen Änderung und Tick-Abschluss');
    };
    s.loop.start();
  });
  await page.locator(errorOverlay).waitFor();
  console.log('ERR: Fehler in normaler Partie ausgelöst.');
  assert.equal(await page.getByRole('button', { name: /Trotzdem weiter/ }).count(), 0);
  assert.equal(await page.getByRole('button', { name: /Replay speichern/ }).count(), 0);
  await run(() => {
    for (const key of ['Escape', 'p']) window.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
  });
  const after = await run(async (id) => {
    const s = window.errTest.session();
    s.loop.paused = false;
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;
    const queued = await window.errQueued;
    const manual = await window.errTest.saveNow(s);
    const { loadSave } = await import('/js/ui/saves.js');
    const rec = await loadSave(id);
    return { paused: s.loop.paused, queued, manual, save: { meta: rec.meta, bytes: [...rec.bytes] } };
  }, before.meta.id);
  assert.equal(after.paused, true);
  assert.match(after.queued, /Simulationsfehler/);
  assert.match(after.manual, /Simulationsfehler/);
  assert.deepEqual(after.save, before, 'IndexedDB-Stand bleibt bytegleich');
  assert.equal(saves.length, 1, 'kein weiterer Cloud-Save');
  assert.equal(finishes, 0, 'keine Match-Wertung oder Statistik');
  assert.equal(await run(() => localStorage.getItem('frontline-match-ausstehend')), null);

  console.log('ERR: gespeicherte Bytes, Cloud-Anfragen und Wertung unverändert.');
  await page.getByRole('button', { name: 'Letzten gültigen Stand laden' }).dispatchEvent('click');
  await page.waitForFunction(() => {
    const overlay = document.getElementById('overlay');
    return overlay.dataset.kind === 'pause' || overlay.querySelector('[role="status"]')?.textContent;
  });
  assert.equal(await page.locator('#overlay').getAttribute('data-kind'), 'pause', await page.locator('#overlay').innerText());
  assert.equal(await run(() => window.errTest.session().loop.inconsistent), false);
  assert.equal(await run(() => window.errTest.session().game.time), before.meta.gameTime);
  console.log('ERR: gültigen Stand im Pausenmenü wiederhergestellt.');
} finally {
  await normal.close();
}

const debug = await openGame({ start: false, width: 800, height: 600, query: 'simerror=1&detail=low&shadows=off&post=0&aa=0&fps=30&lowres=1' });
try {
  const { page, run } = debug;
  page.setDefaultTimeout(90000);
  await page.locator('button[data-act="start"]').dispatchEvent('click');
  await page.locator(errorOverlay).waitFor();
  const report = await page.getByRole('textbox', { name: 'Diagnosebericht' }).inputValue();
  assert.match(report, /Frontline v?\d+[.]\d+/);
  assert.match(report, /Seed 3 · Schritt 20/);
  assert.match(report, /Absichtlich ausgelöster Simulationsfehler/);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Zustand als Diagnose exportieren/ }).dispatchEvent('click');
  const file = await download;
  assert.match(file.suggestedFilename(), /^frontline-diagnose-.*\.json$/);
  const diagnosis = JSON.parse(await readFile(await file.path(), 'utf8'));
  assert.equal(diagnosis.type, 'frontline-simerror');
  assert.equal(diagnosis.report.steps, 20);
  assert.ok(diagnosis.state);

  const resume = page.getByRole('button', { name: /Trotzdem weiter/ });
  page.once('dialog', (dialog) => dialog.dismiss());
  await resume.dispatchEvent('click');
  assert.equal(await run(() => window.__frontline.session().loop.paused), true);
  page.once('dialog', (dialog) => dialog.accept());
  await resume.dispatchEvent('click');
  await page.waitForFunction(() => window.__frontline.session().game.steps > 20);
  assert.equal(await run(() => window.__frontline.session().loop.inconsistent), true);
  await run(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', cancelable: true })));
  await page.locator(errorOverlay).waitFor();
  await page.getByRole('button', { name: 'Partie neu starten' }).dispatchEvent('click');
  await page.waitForFunction(() => window.__frontline.session()?.loop.inconsistent === false);
} finally {
  await debug.close();
}
console.log('ERR: Speicher und Wertung gesperrt, Wiederherstellung und Debug-Dialog geprüft.');
