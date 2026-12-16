// HUD-Kopfleiste: gleiche Werte werden nicht erneut ins DOM geschrieben, geänderte Werte schon (Fake-Elemente, kein Browser).
import test from 'node:test';
import assert from 'node:assert/strict';
import { topMethods } from '../js/ui/hud/top.js';
import { mkGame } from './util.js';

function fakeEl(initial = '') {
  const state = { textContent: initial, innerHTML: '', title: '', classes: new Set(), writes: [] };
  const style = new Proxy(
    {},
    {
      set(target, prop, value) {
        state.writes.push(`style.${String(prop)}=${value}`);
        target[prop] = value;
        return true;
      },
    },
  );
  const el = {
    style,
    dataset: {},
    _state: state,
    get textContent() {
      return state.textContent;
    },
    set textContent(v) {
      state.writes.push(`text=${v}`);
      state.textContent = v;
    },
    get innerHTML() {
      return state.innerHTML;
    },
    set innerHTML(v) {
      state.writes.push(`html=${v}`);
      state.innerHTML = v;
    },
    get title() {
      return state.title;
    },
    set title(v) {
      state.writes.push(`title=${v}`);
      state.title = v;
    },
    classList: {
      toggle(name, on) {
        state.writes.push(`class.${name}=${!!on}`);
        if (on) state.classes.add(name);
        else state.classes.delete(name);
      },
    },
  };
  return el;
}

function fakeHud(g) {
  return Object.assign({
    game: g,
    team: 0,
    app: { status: () => ({ paused: false, speed: 1, sound: true }) },
    controller: { view: { mode: 'normal' } },
    res: { money: { box: fakeEl(), val: fakeEl('0'), rate: fakeEl('+0/s') } },
    researchBtn: fakeEl(),
    selectBtn: fakeEl(),
    pts: g.teams.map(() => ({ fill: fakeEl(), prog: fakeEl(), num: fakeEl() })),
    ticketRate: fakeEl(),
    flagButtons: [],
    zoneEl: fakeEl(),
    hotEl: fakeEl(),
    capFill: fakeEl(),
    timeEl: fakeEl('00:00'),
    speedBtn: fakeEl('1×'),
    pauseBtn: fakeEl('Pause'),
    soundBtn: fakeEl('🔊'),
    wxEl: null,
    wxKey: '',
  }, topMethods);
}

const writes = (hud) => [
  ...hud.res.money.box._state.writes,
  ...hud.res.money.val._state.writes,
  ...hud.res.money.rate._state.writes,
  ...hud.researchBtn._state.writes,
  ...hud.selectBtn._state.writes,
  ...hud.pts.flatMap((p) => [...p.fill._state.writes, ...p.num._state.writes]),
  ...hud.ticketRate._state.writes,
  ...hud.zoneEl._state.writes,
  ...hud.hotEl._state.writes,
  ...hud.capFill._state.writes,
  ...hud.timeEl._state.writes,
  ...hud.speedBtn._state.writes,
  ...hud.pauseBtn._state.writes,
  ...hud.soundBtn._state.writes,
];

test('HUD-Kopfleiste schreibt beim zweiten Aufruf mit unveränderten Werten nicht erneut', () => {
  const g = mkGame({ seed: 7, conquest: true, players: 2 });
  const hud = fakeHud(g);
  topMethods.updateTop.call(hud);
  const first = writes(hud);
  assert.ok(first.length > 0, 'erster Aufruf schreibt die Anzeige');
  const snapshot = first.length;

  topMethods.updateTop.call(hud);
  assert.equal(writes(hud).length, snapshot, 'zweiter Aufruf mit gleichen Werten schreibt nichts');
});

test('HUD-Kopfleiste schreibt geänderte Werte (Text, HTML, Stil, Klassen)', () => {
  const g = mkGame({ seed: 7, conquest: true, players: 2 });
  const hud = fakeHud(g);
  topMethods.updateTop.call(hud);
  const before = writes(hud).length;

  g.time += 5;
  g.teams[0].res.money += 10;
  g.teams[0].tickets = Math.max(0, g.teams[0].tickets - 1);
  g.zone.counts[0] += 1;
  g.hot.owner = 1;
  g.hot.counts[1] += 2;
  topMethods.updateTop.call(hud);

  assert.ok(writes(hud).length > before, 'geänderte Werte lösen Schreibvorgänge aus');
  assert.ok(hud.timeEl._state.writes.some((w) => w.includes('00:05')), 'Uhr wird geschrieben');
  assert.ok(hud.zoneEl._state.writes.some((w) => w.startsWith('html=')), 'Zone wird geschrieben');
  assert.ok(hud.hotEl._state.writes.some((w) => w.startsWith('html=')), 'Hot Zone wird geschrieben');
  assert.ok(hud.pts[0].fill._state.writes.some((w) => w.startsWith('style.width=')), 'Balkenbreite wird geschrieben');
  assert.ok(hud.zoneEl._state.innerHTML.includes('Einheiten in der Zone'));
  assert.equal(hud.hotEl._state.innerHTML.includes('HOT Rot'), true);
});
