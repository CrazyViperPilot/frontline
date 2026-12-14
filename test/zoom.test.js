import test from 'node:test';
import assert from 'node:assert/strict';
import { Camera } from '../js/render/camera.js';
import { Minimap } from '../js/render/minimap.js';
import { BALANCE } from '../js/data/balance.js';
import { Game } from '../js/game/game.js';
import { Controller } from '../js/ui/controller.js';
import { Input } from '../js/ui/input.js';

function setup() {
  const camera = new Camera(BALANCE.map.width, BALANCE.map.height);
  const controller = new Controller(new Game({ seed: 3 }), 0, camera);
  const minimap = Object.assign(Object.create(Minimap.prototype), {
    camera, cssW: 900, cssH: 500, resize() {},
  });
  const canvas = { getBoundingClientRect: () => ({ left: 0, top: 0 }) };
  const hud = { root: { classList: { toggle() {} }, style: { setProperty() {} } }, insets: () => ({ top: 50, bottom: 80 }) };
  return Object.assign(Object.create(Input.prototype), {
    camera, controller, minimap, canvas, hud, app: {}, toggle: { setAttribute() {} }, touches: new Map(),
  });
}

test('Zoomgrenzen und zusätzliche Raste, M, Esc und Rückkehr zum Kartenpunkt', () => {
  const i = setup();
  const cam = i.camera;
  cam.zoomAt(99, 0, 0);
  assert.equal(cam.zoom, 3);
  cam.zoomAt(0.001, 0, 0);
  assert.equal(cam.zoom, 0.35);
  const e = { preventDefault() {}, deltaY: 100, clientX: 450, clientY: 300 };
  i.onWheel(e);
  assert.ok(i.minimap.strategic);
  i.onWheel({ ...e, deltaY: -100 });
  assert.equal(i.minimap.strategic, false);
  assert.ok(Math.abs(cam.x - cam.mapW / 2) < 1e-6);
  assert.ok(Math.abs(cam.y - cam.mapH / 2) < 1e-6);
  i.onKeyDown({ ...e, key: 'm' });
  assert.equal(i.minimap.strategic, true);
  i.onKeyDown({ ...e, key: 'Escape' });
  assert.equal(i.minimap.strategic, false);
});

test('Zwei Finger öffnen erst nach der Schwelle und schließen beim Spreizen', () => {
  const i = setup();
  i.camera.zoom = i.camera.zoomMin;
  i.touches.set(1, { x: 400, y: 300 });
  for (const x of [500, 498, 490]) {
    i.touches.set(2, { x, y: 300 });
    i.pinchStep();
    assert.ok(!i.minimap.strategic);
  }
  i.touches.set(2, { x: 470, y: 300 });
  i.pinchStep();
  assert.ok(i.minimap.strategic);
  i.touches.set(2, { x: 500, y: 300 });
  i.pinchStep();
  assert.ok(!i.minimap.strategic);
});

test('Lagekarte wählt den Verband, Rahmen ergänzt eigenes Bündel, Replay bleibt lesend', () => {
  const i = setup();
  const c = i.controller;
  const [a, b, d] = c.game.units.filter(u => u.team === 0);
  const foe = c.game.units.find(u => u.team !== 0);
  assert.ok(c.game.issue(0, { type: 'squadForm', slot: 1, ids: [a.id, b.id] }).ok);
  i.toggleMap();
  i.marks = [{ x: 200, y: 200, half: 28, slot: c.slots()[0], units: [a, b] },
    { x: 300, y: 300, half: 17, units: [d] }, { x: 320, y: 300, half: 17, units: [foe] }];
  const e = { target: i.canvas, clientX: 200, clientY: 200, button: 0, pointerType: 'touch' };
  i.onCanvasDown(e);
  i.onUp(e);
  assert.equal(c.currentSlot(), 1);
  i.down = { dragging: true, sx: 270, sy: 270 };
  i.onUp({ ...e, pointerType: 'mouse', shiftKey: true, clientX: 350, clientY: 350 });
  assert.deepEqual([...c.view.selection], [a.id, b.id, d.id]);
  c.watchOnly = true;
  c.game.issue = () => assert.fail('Befehl im Replay');
  c.rightClick(1000, 1000);
});

test('Nachzügler versetzt das Abzeichen nicht', () => {
  assert.deepEqual(setup().slotCenter([{ x: 10, y: 10 }, { x: 20, y: 10 }, { x: 4200, y: 10 }]), { x: 15, y: 10 });
});

test('Bündel trennen Teams, Sicht und Plätze, am Telefon erst ab drei', () => {
  const i = setup();
  const g = i.controller.game;
  const own = g.units.filter(u => u.team === 0).slice(0, 3);
  const foe = g.units.find(u => u.team === 1);
  g.units = [...own, foe];
  Object.assign(i.minimap, { team: 0, top: 5, view: () => [0, 0, 0, 0, 10, 10] });
  i.phone = { matches: true };
  assert.deepEqual(i.packs(new Set()).map(p => p.units.length), [3]);
  const skip = new Set([own[0].id]);
  assert.deepEqual(i.packs(skip).map(p => p.units), [[own[1]], [own[2]]]);
  i.minimap.revealAll = true;
  assert.deepEqual(i.packs(new Set()).map(p => p.units), [own, [foe]]);
});

test('Lagekarte leitet Shift-Wegpunkte und A-Klick über den Controller weiter', () => {
  const i = setup();
  const c = i.controller;
  const u = c.game.units.find(u => u.team === 0);
  c.view.selection.add(u.id);
  const commands = [];
  c.game.issue = (team, cmd) => { commands.push(cmd); return { ok: true }; };
  i.toggleMap();
  const e = { target: i.canvas, clientX: 450, clientY: 300, button: 2, shiftKey: true };
  i.onCanvasDown(e);
  i.onUp(e);
  assert.equal(commands[0].type, 'move');
  assert.equal(commands[0].queue, true);
  c.setMode('attackMove');
  e.button = 0;
  i.onCanvasDown(e);
  i.onUp(e);
  assert.equal(commands[1].type, 'attackMove');
  assert.deepEqual(commands[1].ids, [u.id]);
});

test('Lagekarte setzt WebGL aus und lässt den Kartenlauf aktiv', () => {
  const { minimap } = setup();
  let webgl = 0;
  let maps = 0;
  const renderer = { render() { webgl++; } };
  minimap.render = () => maps++;
  for (const strategic of [false, true, true, false]) {
    minimap.strategic = strategic;
    minimap.renderFrame(renderer, { moveMarker: {} });
  }
  assert.equal(webgl, 2);
  assert.equal(maps, 4);
});

test('Shift+M bleibt Debug vorbehalten, Lagekarte projiziert invertierbar nach Drehung', () => {
  const i = setup();
  let called = 0;
  i.app.debugMoney = () => called++;
  i.onKeyDown({ key: 'M', shiftKey: true });
  assert.equal(called, 1);
  assert.ok(!i.minimap.strategic);
  i.toggleMap();
  for (const angle of [0, 0.3, Math.PI / 2]) {
    i.camera.turnBy(angle);
    const p = i.minimap.project(1500, 9300);
    const w = i.world({ x: p.x, y: p.y + i.minimap.top });
    assert.ok(Math.hypot(w.x - 1500, w.y - 9300) < 1e-6);
  }
});
