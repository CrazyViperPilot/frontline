// Eingabe (docs/archiv/verlauf.md §5 ui/input.js): Maus und Tastatur → Controller und Kamera. Hält keinen Spielzustand.
// `app` (optional) liefert Aktionen aus main.js: overlayOpen, closeOverlay, togglePause, toggleHelp, changeSpeed, debugMoney.
import { BALANCE } from '../data/balance.js';

const DRAG_PX = 6; // ab dieser Strecke ist ein Druck ein Ziehen: Maus links = Rahmenauswahl, Maus rechts und Finger = Karte verschieben
const EDGE_PX = 10; // Randscrollen: Abstand zum Fensterrand
const SCROLL_PX = 900; // Kamerageschwindigkeit in Bildschirm-Pixeln je Sekunde
const TURN_SPEED = Math.PI / 2; // freie Kamera (Ansicht 3D): Drehen mit gehaltenem , oder . in Bogenmaß je Sekunde (90°/s)
const TILT_WHEEL = 0.0009; // freie Kamera: Neigung je Einheit deltaY von Umschalt + Mausrad (eine Raste ≈ 5°)
const ORBIT_TURN = 0.006; // mittlere Maustaste ziehen: Drehen in Bogenmaß je Pixel waagerecht (≈ 0,34°, 1000 px ≈ eine Umdrehung)
const ORBIT_TILT = 0.004; // mittlere Maustaste ziehen: Neigen in Bogenmaß je Pixel senkrecht (nach oben steiler, wie Umschalt + Rad)

export class Input {
  constructor({ canvas, minimap, camera, controller, hud = null, app = {} }) {
    this.canvas = canvas;
    this.minimap = minimap;
    this.camera = camera;
    this.controller = controller;
    this.hud = hud;
    this.app = app;
    this.down = null; // linker Druck auf dem Canvas {sx, sy, cx, cy, shift, dragging, mode}; dragging: Rahmen, panning: Karte schieben
    this.touches = new Map(); // aktive Finger (pointerId → Client-Position), zwei Finger = Zoomen und Verschieben
    this.pinch = null; // {dist, cx, cy} der letzten Zweifingergeste
    this.rdown = null; // rechte Maustaste gedrückt {x, y, wx, wy, panning}: kurz = Befehl, ziehen = Karte schieben
    this.pan = null; // mittlere oder Alt + rechte Maustaste: Drehen und Neigen {x, y, button} (Client-Koordinaten, letzte Position)
    this.mmDrag = null; // Druck auf der Minimap
    this.keys = new Set();
    this.mouse = null; // Mausposition im Canvas (CSS-Pixel), nur wenn darüber
    this.inCanvas = false;
    this.edgeMouse = null; // Mausposition im Fenster (auch über der Bedienleiste), nur fürs Randscrollen

    if (hud?.root) this.initMap(hud.root);
    this.h = {
      down: (e) => this.onCanvasDown(e),
      enter: () => {
        this.inCanvas = true;
      },
      leave: () => {
        this.inCanvas = false;
        this.mouse = null;
      },
      wheel: (e) => this.onWheel(e),
      noMenu: (e) => e.preventDefault(),
      mmDown: (e) => this.onMinimapDown(e),
      move: (e) => this.onMove(e),
      up: (e) => this.onUp(e),
      key: (e) => this.onKeyDown(e),
      keyUp: (e) => this.keys.delete(e.key),
      blur: () => this.reset(),
      out: (e) => {
        if (!e.relatedTarget) this.edgeMouse = null; // Maus hat das Fenster verlassen
      },
    };
    const h = this.h;
    canvas.addEventListener('pointerdown', h.down);
    canvas.addEventListener('mouseenter', h.enter);
    canvas.addEventListener('mouseleave', h.leave);
    canvas.addEventListener('wheel', h.wheel, { passive: false });
    canvas.addEventListener('contextmenu', h.noMenu);
    minimap.canvas.addEventListener('pointerdown', h.mmDown);
    minimap.canvas.addEventListener('contextmenu', h.noMenu);
    window.addEventListener('pointermove', h.move);
    window.addEventListener('pointerup', h.up);
    window.addEventListener('pointercancel', h.up);
    window.addEventListener('keydown', h.key);
    window.addEventListener('keyup', h.keyUp);
    window.addEventListener('blur', h.blur);
    window.addEventListener('mouseout', h.out);
  }

  destroy() {
    this.hud?.root?.classList.remove('strategic');
    const h = this.h;
    this.canvas.removeEventListener('pointerdown', h.down);
    this.canvas.removeEventListener('mouseenter', h.enter);
    this.canvas.removeEventListener('mouseleave', h.leave);
    this.canvas.removeEventListener('wheel', h.wheel);
    this.canvas.removeEventListener('contextmenu', h.noMenu);
    this.minimap.canvas.removeEventListener('pointerdown', h.mmDown);
    this.minimap.canvas.removeEventListener('contextmenu', h.noMenu);
    window.removeEventListener('pointermove', h.move);
    window.removeEventListener('pointerup', h.up);
    window.removeEventListener('pointercancel', h.up);
    window.removeEventListener('keydown', h.key);
    window.removeEventListener('keyup', h.keyUp);
    window.removeEventListener('blur', h.blur);
    window.removeEventListener('mouseout', h.out);
  }

  initMap(root) {
    this.markLayer = root.querySelector('.map-marks');
    this.phone = window.matchMedia('(max-height: 520px)');
    this.toggle = root.querySelector('.map-toggle');
    this.toggle.onclick = () => this.toggleMap();
    for (const button of root.querySelectorAll('[data-layer]')) {
      const key = button.dataset.layer;
      const store = 'frontline-map-' + key;
      try { this.minimap[key] = localStorage.getItem(store) === '1'; } catch { /* privates Fenster */ }
      button.setAttribute('aria-pressed', !!this.minimap[key]);
      button.onclick = () => {
        this.minimap.redrawAt = 0;
        const on = this.minimap[key] = !this.minimap[key];
        button.setAttribute('aria-pressed', on);
        try { localStorage.setItem(store, on ? '1' : '0'); } catch { /* nur Sitzung */ }
      };
    }
  }

  toggleMap(point) {
    const m = this.minimap;
    const target = m.strategic && point ? this.world(point) : null;
    m.strategic = !m.strategic;
    this.down = this.rdown = this.pan = this.mmDrag = null;
    this.controller.setDragBox(null);
    this.marks = [];
    this.edgeMouse = null;
    this.hud.root.classList.toggle('strategic', m.strategic);
    this.toggle.setAttribute('aria-pressed', m.strategic);
    if (!m.strategic) {
      this.app.onLayout?.();
      this.camera.zoom = this.camera.zoomMin;
      if (target) this.camera.centerOn(target.x, target.y);
    } else this.layoutMap();
    m.resize();
  }

  layoutMap() {
    const { top, bottom } = this.hud.insets();
    this.minimap.top = top;
    this.minimap.box = this.controller.view.dragBox;
    if (this.layoutTop === top && this.layoutBottom === bottom) return;
    this.minimap.redrawAt = 0;
    this.layoutTop = top;
    this.layoutBottom = bottom;
    const style = this.hud.root.style;
    style.setProperty('--map-top', top + 'px');
    style.setProperty('--map-bottom', bottom + 'px');
  }

  world(p) {
    const m = this.minimap;
    return m.strategic ? m.toWorld(p.x, p.y - m.top) : this.camera.screenToWorld(p.x, p.y);
  }

  /** Ein Ausreißer darf den Schwerpunkt der übrigen Mitglieder nicht zu sich ziehen. */
  slotCenter(units) {
    const mean = (list) => ({
      x: list.reduce((s, u) => s + u.x, 0) / list.length,
      y: list.reduce((s, u) => s + u.y, 0) / list.length,
    });
    const center = mean(units);
    const core = units.filter(u => Math.hypot(u.x - center.x, u.y - center.y) <= BALANCE.strategic.radius);
    if (core.length) return mean(core);
    const nearest = units.reduce((a, b) => Math.hypot(a.x - center.x, a.y - center.y) <= Math.hypot(b.x - center.x, b.y - center.y) ? a : b);
    return mean(units.filter(u => Math.hypot(u.x - nearest.x, u.y - nearest.y) <= BALANCE.strategic.radius));
  }

  /** Nur bekannte Einheiten nach Team und Kartenausschnitt bündeln. */
  packs(assigned) {
    const m = this.minimap;
    const g = this.controller.game;
    const cells = new Map();
    const [a, b, c, d, tx, ty] = m.view();
    for (const u of g.units) {
      if (!u.alive || assigned.has(u.id) || u.house) continue;
      if (u.team !== m.team && !m.revealAll && !(g.isVisible(m.team, u.x, u.y) && g.sees(m.team, u))) continue;
      const p = { x: a * u.x + c * u.y + tx, y: b * u.x + d * u.y + ty };
      const key = [u.team, Math.floor(p.x / 48), Math.floor(p.y / 48)].join('/');
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push({ u, x: p.x, y: p.y + m.top + 18 });
    }
    const result = [];
    for (const cell of cells.values()) {
      if (this.phone?.matches && cell.length < 3) {
        for (const { u, x, y } of cell) result.push({ x, y, units: [u], half: 17 });
      } else {
        const x = cell.reduce((s, p) => s + p.x, 0) / cell.length;
        const y = cell.reduce((s, p) => s + p.y, 0) / cell.length;
        result.push({ x, y, units: cell.map(p => p.u), half: 17 });
      }
    }
    return result;
  }

  drawMarks() {
    const m = this.minimap;
    const c = this.controller;
    const g = c.game;
    if (!m.strategic && this.camera.zoom >= BALANCE.strategic.badges && !this.markHtml) return;
    const marks = this.marks = [];
    if (m.strategic || this.camera.zoom < BALANCE.strategic.badges) {
      const assigned = new Set();
      const cur = c.currentSlot();
      for (const slot of c.slots()) {
        if (!slot.units.length) continue;
        for (const u of slot.units) assigned.add(u.id);
        const { x, y } = this.slotCenter(slot.units);
        const p = m.strategic ? m.project(x, y) : this.camera.worldToScreen(x, y);
        marks.push({ x: p.x, y: p.y - 32 + (m.strategic ? m.top : 0), slot, units: slot.units, half: 28 });
      }
      if (m.strategic) {
        marks.push(...this.packs(assigned));
      }
      const placed = [];
      if (m.strategic) {
        // Raum für die Beschriftung der eigenen Stützpunkte frei halten.
        for (const b of g.buildings) {
          if (!b.alive || b.type !== 'fob' || b.team !== m.team) continue;
          const p = m.project(b.x, b.y);
          placed.push({ x: p.x, y: p.y + m.top - 6, half: 14, gap: 27 });
        }
      }
      for (const mark of marks) {
        const { units, slot } = mark;
        // Versetzte Symbole bleiben auch am Rand einzeln erreichbar.
        const origin = mark.y;
        const x = mark.x;
        const minY = m.top + 19;
        const maxY = m.top + m.cssH - 19;
        const offsets = [0, -1, 1, -2, 2, -3, 3];
        search: for (const dx of offsets) for (const dy of offsets) {
          const px = x + dx * (2 * mark.half + 5);
          const py = origin + dy * 38;
          if (m.strategic && (py < minY || py > maxY || px < mark.half || px > m.cssW - mark.half)) continue;
          if (placed.some(p => Math.abs(p.x - px) < p.half + mark.half + 4 && Math.abs(p.y - py) < (p.gap ?? 38))) continue;
          mark.x = px;
          mark.y = py;
          break search;
        }
        placed.push(mark);
        const team = units[0].team;
        const selected = units.some(u => c.view.selection.has(u.id));
        mark.html = slot ? this.hud.chipHtml(slot, cur)
          : `<span class="map-pack${selected ? ' cur' : ''}" style="border-color:${g.teams[team].color}">${'▲◆■●'[team]} ${units.length}</span>`;
      }
    }
    const html = marks.map(p => p.html).join('');
    if (html !== this.markHtml) {
      this.markLayer.innerHTML = this.markHtml = html;
    }
    marks.forEach((p, i) => {
      const el = this.markLayer.children[i];
      // Ganze CSS-Pixel vermeiden Neuzeichnen bei kleinsten Positionsänderungen.
      const left = Math.round(p.x) + 'px';
      const top = Math.round(p.y) + 'px';
      if (el.style.left !== left) el.style.left = left;
      if (el.style.top !== top) el.style.top = top;
    });
  }

  markAt(p) {
    return this.marks?.find(b => Math.abs(p.x - b.x) <= b.half && Math.abs(p.y - b.y) <= 17);
  }

  selectMarks(marks, add) {
    const c = this.controller;
    if (!add) c.view.selection.clear();
    for (const mark of marks) {
      if (mark.slot) c.selectGroup(mark.slot.n, true);
      else for (const u of mark.units) if (u.team === c.team && u.alive) c.view.selection.add(u.id);
    }
  }

  reset() {
    this.keys.clear();
    this.edgeMouse = null;
    this.down = null;
    this.pan = null;
    this.rdown = null;
    this.mmDrag = null;
    this.touches.clear();
    this.pinch = null;
    this.controller.setDragBox(null);
  }

  /** Zeigerposition relativ zum Element (CSS-Pixel). */
  pos(e, el) {
    const r = el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  /** Kamera-Bewegung pro Frame: Pfeile und Randscrollen. */
  update(dt) {
    if (this.minimap.strategic) return this.layoutMap();
    this.canvas.style.cursor = this.controller.view.mode === 'normal' ? 'default' : 'crosshair';
    let dx = 0;
    let dy = 0;
    const k = this.keys;
    const turn = (k.has('.') ? 1 : 0) - (k.has(',') ? 1 : 0);
    if (turn) this.camera.turnBy(turn * TURN_SPEED * dt); // freie Kamera: stufenlos um die Bildmitte
    if (k.has('ArrowLeft')) dx -= 1;
    if (k.has('ArrowRight')) dx += 1;
    if (k.has('ArrowUp')) dy -= 1;
    if (k.has('ArrowDown')) dy += 1;
    // Randscrollen gilt am Fensterrand, auch wenn dort Statusleiste oder Bedienfelder über dem Spielfeld liegen
    if (!dx && !dy && this.edgeMouse && !this.down && !this.pan && this.mmDrag === null && !this.app.overlayOpen?.()) {
      const { x, y } = this.edgeMouse;
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (x < EDGE_PX) dx -= 1;
      else if (x > w - EDGE_PX) dx += 1;
      if (y < EDGE_PX) dy -= 1;
      else if (y > h - EDGE_PX) dy += 1;
    }
    if (!dx && !dy) return;
    const len = Math.hypot(dx, dy);
    const step = (SCROLL_PX * dt) / this.camera.zoom / len;
    this.camera.pan(-dx * step * this.camera.zoom, -dy * step * this.camera.zoom);
  }

  inside(x, y) {
    return !this.minimap.strategic || (x >= 0 && y >= 0 && x <= BALANCE.map.width && y <= BALANCE.map.height);
  }

  attackPack(enemy) {
    const c = this.controller;
    const ids = c.selectedUnits().map(u => u.id);
    if (!ids.length || !enemy.alive || !c.game.sees(c.team, enemy)) return;
    if (c.issue({ type: 'attack', ids, targetId: enemy.id }).ok) c.moveMarker(enemy.x, enemy.y);
  }

  rightAt(wx, wy, shift = false) {
    if (this.controller.view.mode !== 'normal') this.controller.cancel();
    else this.controller.rightClick(wx, wy, shift);
  }

  /** Zwei Finger: Zoomen (Abstand) und Verschieben (Mittelpunkt). */
  pinchStep() {
    const [a, b] = [...this.touches.values()];
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    const ang = Math.atan2(b.y - a.y, b.x - a.x); // Ansicht 3D: Drehen der Finger dreht die Karte mit
    const last = this.pinch;
    this.pinch = { dist, cx, cy, ang };
    if (!last) return;
    const r = this.canvas.getBoundingClientRect();
    if (this.minimap.strategic || this.camera.zoom === this.camera.zoomMin) {
      this.pinch.anchor = last.anchor ?? last.dist;
      const delta = dist - this.pinch.anchor;
      if ((this.minimap.strategic ? delta : -delta) >= BALANCE.strategic.pinch) {
        this.toggleMap({ x: cx - r.left, y: cy - r.top });
        this.pinch.anchor = dist;
        return;
      }
      if (this.minimap.strategic) return;
    }
    this.camera.pan(cx - last.cx, cy - last.cy, cx - r.left, cy - r.top); // mit Perspektive folgt der Boden unter den Fingern
    this.camera.zoomAt(dist / last.dist, cx - r.left, cy - r.top);
    let da = ang - last.ang; // zwei Finger drehen die Karte mit
    if (da > Math.PI) da -= 2 * Math.PI;
    else if (da < -Math.PI) da += 2 * Math.PI;
    this.camera.turnBy(da, cx - r.left, cy - r.top);
  }

  onCanvasDown(e) {
    if (e.pointerType === 'touch') {
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.touches.size >= 2) {
        // zweiter Finger: laufende Einzelgeste verwerfen
        this.down = null;
        this.controller.setDragBox(null);
        this.app.cityBuild?.()?.cancel();
        this.pinch = null;
        this.pinchStep();
        return;
      }
    }
    if (this.minimap.strategic && (e.button === 1 || e.altKey)) return;
    if (e.button === 1) {
      e.preventDefault();
      this.pan = { x: e.clientX, y: e.clientY, button: 1 };
      return;
    }
    const p = this.pos(e, this.canvas);
    const w = this.world(p);
    if (e.button === 2 && e.altKey) {
      // Alt + rechte Maustaste ziehen: Drehen und Neigen wie mit der mittleren Taste (kein Befehl beim Loslassen)
      this.pan = { x: e.clientX, y: e.clientY, button: 2 };
      return;
    }
    if (e.button === 2) {
      const enemy = this.minimap.strategic && this.markAt(p)?.units.find(u => u.team !== this.controller.team);
      this.rdown = { enemy, x: e.clientX, y: e.clientY, wx: w.x, wy: w.y, shift: e.shiftKey, panning: false };
      return;
    }
    if (e.button !== 0) return;
    const c = this.controller;
    const city = this.app.cityBuild?.();
    if (city) {
      // Baumodus der Stadt: ein Finger oder linke Maustaste zieht ein Rechteck auf der Karte
      this.down = { sx: p.x, sy: p.y, cx: e.clientX, cy: e.clientY, mode: 'city' };
      city.begin(w.x, w.y);
      return;
    }
    this.down = { sx: p.x, sy: p.y, cx: e.clientX, cy: e.clientY, shift: e.shiftKey, dragging: false, panning: false, mode: c.view.mode };
    if (c.view.mode === 'wall') c.beginWall(w.x, w.y);
  }

  onMove(e) {
    if (e.pointerType === 'touch') {
      if (!this.touches.has(e.pointerId)) return;
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.touches.size >= 2) {
        this.pinchStep();
        return;
      }
    } else {
      this.edgeMouse = { x: e.clientX, y: e.clientY };
    }
    const p = this.pos(e, this.canvas);
    // Ziel des Ereignisses entscheidet: liegt das HUD über dem Canvas, ist der Zeiger nicht „im Spielfeld“.
    this.inCanvas = e.target === this.canvas;
    this.mouse = this.inCanvas ? p : null;
    const r = this.rdown;
    if (r) {
      if (!r.panning && Math.hypot(e.clientX - r.x, e.clientY - r.y) >= DRAG_PX) r.panning = true;
      if (r.panning && !this.minimap.strategic) {
        this.camera.pan(e.clientX - r.x, e.clientY - r.y, p.x, p.y); // mit Perspektive folgt der Boden unter der Maus
        r.x = e.clientX;
        r.y = e.clientY;
      }
    }
    if (this.pan) {
      // mittlere Maustaste ziehen: waagerecht drehen (um die Bildmitte, wie zwei Finger), senkrecht neigen
      const cam = this.camera;
      cam.turnBy((e.clientX - this.pan.x) * ORBIT_TURN);
      cam.setTilt(cam.tilt - (e.clientY - this.pan.y) * ORBIT_TILT);
      this.pan = { x: e.clientX, y: e.clientY, button: this.pan.button };
    }
    if (this.mmDrag !== null) this.minimapGo(e);
    const d = this.down;
    const cityHover = !d && e.pointerType !== 'touch' ? this.app.cityBuild?.() : null;
    if (cityHover) {
      // Baumodus: Vorschau unter dem Mauszeiger, bevor man klickt (nicht bei Fingern: dort gibt es keinen Zeiger ohne Druck)
      const w = this.inCanvas ? this.world(p) : null;
      cityHover.hoverAt(w ? w.x : null, w ? w.y : null);
    }
    if (d && d.mode === 'city') {
      const w = this.world(p);
      this.app.cityBuild?.()?.move(w.x, w.y);
      return;
    }
    if (d) {
      if (!d.dragging && !d.panning && d.mode !== 'wall' && Math.hypot(p.x - d.sx, p.y - d.sy) >= DRAG_PX) {
        // Maus: Rahmenauswahl; Finger: Ziehen schiebt die Karte, außer im Modus Rahmenauswahl (Knopf „Auswahl“)
        if ((e.pointerType !== 'touch' && d.mode === 'normal') || d.mode === 'boxSelect') d.dragging = true;
        else if (e.pointerType === 'touch') d.panning = true;
      }
      if (d.dragging) this.controller.setDragBox({ x1: d.sx, y1: d.sy, x2: p.x, y2: p.y });
      else if (d.panning && !this.minimap.strategic) {
        this.camera.pan(e.clientX - d.cx, e.clientY - d.cy, p.x, p.y); // mit Perspektive folgt der Boden unter dem Finger
        d.cx = e.clientX;
        d.cy = e.clientY;
      }
    }
    if (this.inCanvas || d) {
      const w = this.world(p);
      this.controller.updatePointer(w.x, w.y);
    }
  }

  onUp(e) {
    if (e.pointerType === 'touch') {
      if (!this.touches.delete(e.pointerId)) return;
      if (e.type === 'pointercancel' || this.pinch) {
        // Ende einer Zweifingergeste: kein Tipp
        if (!this.touches.size) this.pinch = null;
        this.down = null;
        this.mmDrag = null;
        return;
      }
    }
    if (this.pan && e.button === this.pan.button) {
      this.pan = null;
      return;
    }
    if (e.button === 1) return;
    if (e.button === 2 && this.rdown) {
      const r = this.rdown;
      this.rdown = null;
      if (e.type === 'pointercancel') return;
      if (!r.panning && r.enemy && this.controller.view.mode === 'normal') return this.attackPack(r.enemy);
      if (!r.panning && this.inside(r.wx, r.wy)) this.rightAt(r.wx, r.wy, e.shiftKey || r.shift); // kurzer Rechtsklick = Befehl (Shift: Wegpunkt anhängen)
      return;
    }
    if (e.button === 0 && this.mmDrag !== null) {
      this.mmDrag = null;
      return;
    }
    if (e.type === 'pointercancel') {
      this.down = null;
      this.controller.setDragBox(null);
      this.app.cityBuild?.()?.cancel();
      return;
    }
    if (e.button !== 0 || !this.down) return;
    if (this.down.mode === 'city') {
      this.down = null;
      const p = this.pos(e, this.canvas);
      const w = this.world(p);
      this.app.cityBuild?.()?.end(w.x, w.y);
      return;
    }
    const d = this.down;
    this.down = null;
    const c = this.controller;
    c.setDragBox(null);
    if (d.panning) return; // Karte geschoben: kein Klick
    const p = this.pos(e, this.canvas);
    const w = this.world(p);
    if (c.view.mode === 'wall') {
      c.endWall(w.x, w.y, e.shiftKey);
      return;
    }
    if (d.dragging && (c.view.mode === 'normal' || c.view.mode === 'boxSelect')) {
      if (this.minimap.strategic) {
        const hits = this.marks.filter(b => (b.x - d.sx) * (b.x - p.x) <= 0 && (b.y - d.sy) * (b.y - p.y) <= 0);
        this.selectMarks(hits, e.shiftKey);
      } else c.selectBox({ x1: d.sx, y1: d.sy, x2: p.x, y2: p.y }, e.shiftKey);
      if (c.view.mode === 'boxSelect') c.setMode('normal'); // ein Rahmen je Knopfdruck
      return;
    }
    if (e.target !== this.canvas && !d.dragging && e.pointerType !== 'touch') return; // Loslassen über dem HUD löst keinen Klick aus
    const mark = this.markAt(p);
    if (mark && (c.view.mode === 'normal' || c.view.mode === 'boxSelect')) {
      if (c.view.mode === 'boxSelect') c.setMode('normal');
      if (mark.units[0].team === c.team) return this.selectMarks([mark], e.shiftKey);
      if (e.pointerType === 'touch') return this.attackPack(mark.units[0]);
      return;
    }
    if (!this.inside(w.x, w.y)) return;
    if (this.minimap.strategic && c.view.mode === 'normal') {
      if (e.pointerType === 'touch') c.rightClick(w.x, w.y, e.shiftKey);
      else if (!e.shiftKey) c.view.selection.clear();
      return;
    }
    c.leftClickWorld(w.x, w.y, e.shiftKey, e.pointerType);
  }

  onWheel(e) {
    e.preventDefault();
    if (this.minimap.strategic) {
      if (e.deltaY < 0) this.toggleMap(this.pos(e, this.canvas));
      return;
    }
    if (e.shiftKey) {
      // freie Kamera: Umschalt + Mausrad neigt (nach oben steiler); manche Browser melden Umschalt + Rad als deltaX
      this.camera.setTilt(this.camera.tilt - (e.deltaY || e.deltaX) * TILT_WHEEL);
      return;
    }
    const p = this.pos(e, this.canvas);
    if (e.deltaY > 0 && this.camera.zoom === this.camera.zoomMin) return this.toggleMap();
    const f = Math.min(1.25, Math.max(0.8, Math.exp(-e.deltaY * 0.0015)));
    this.camera.zoomAt(f, p.x, p.y);
  }

  minimapWorld(e) {
    const r = this.minimap.canvas.getBoundingClientRect();
    return this.minimap.toWorld(e.clientX - r.left, e.clientY - r.top);
  }

  minimapGo(e) {
    const w = this.minimapWorld(e);
    this.camera.centerOn(w.x, w.y);
  }

  onMinimapDown(e) {
    e.preventDefault();
    if (e.button === 0) {
      this.mmDrag = 0;
      this.minimapGo(e);
    } else if (e.button === 2) {
      const w = this.minimapWorld(e);
      this.rightAt(w.x, w.y, e.shiftKey);
    }
  }

  /** Leertaste: Auswahl, sonst letzte Meldung, sonst Hauptstadt. */
  jump() {
    const c = this.controller;
    const center = c.selectionCenter() || c.lastEvent;
    if (center) this.camera.centerOn(center.x, center.y);
    else this.goHome();
  }

  /** J / Knopf „Bauer“: nächstes Baufahrzeug wählen und Kamera darauf. */
  nextBuilder() {
    const u = this.controller.selectNextBuilder();
    if (u) this.camera.centerOn(u.x, u.y);
  }

  /** V / Knopf „LKW“: nächsten untätigen LKW wählen und Kamera darauf. */
  nextIdleTruck() {
    const u = this.controller.selectNextIdleTruck();
    if (u) this.camera.centerOn(u.x, u.y);
  }

  goHome() {
    const h = this.controller.homeBase();
    if (h) this.camera.centerOn(h.x, h.y);
  }

  /** Gruppentaste: zweimal kurz hintereinander = Kamera auf die Gruppe; add (Shift): Platz zur Auswahl hinzu. */
  selectGroupKey(n, add = false) {
    if (this.controller.selectGroup(n, add)) {
      const c = this.controller.selectionCenter();
      if (c) this.camera.centerOn(c.x, c.y);
    }
  }

  onKeyDown(e) {
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    const app = this.app;
    const k = e.key;
    if (k === ' ' && t?.closest?.('[data-act=flag]')) return; // Leertaste aktiviert den fokussierten Flaggenknopf

    if (k === 'F3') return; // Messanzeige: fängt main.js für das ganze Fenster ab (auch im Startmenü)

    if (app.overlayOpen && app.overlayOpen()) {
      if (k === 'Escape') {
        e.preventDefault();
        app.closeOverlay?.();
      } else if (k === 'p' || k === 'P') {
        e.preventDefault();
        app.togglePause?.();
      }
      return;
    }

    // Plätze der Verbandsleiste (Paket GRP, UX §5) über e.code (Digit1): Shift+Ziffer liefert je nach Tastatur „!“, „"“ …
    const digit = /^Digit[0-9]$/.test(e.code ?? '') ? Number(e.code.slice(5)) : /^[0-9]$/.test(k) ? Number(k) : null;
    if (e.ctrlKey || e.metaKey) {
      if (e.ctrlKey && digit !== null) {
        e.preventDefault();
        if (e.shiftKey) this.controller.addToSlot(digit); // Strg+Shift+Ziffer: Auswahl dem Platz hinzufügen
        else this.controller.assignGroup(digit);
      }
      return;
    }
    if (e.shiftKey && digit !== null && !e.altKey) {
      e.preventDefault();
      this.selectGroupKey(digit, true); // Shift+Ziffer: Platz zur Auswahl hinzufügen
      return;
    }
    if (k.startsWith('Arrow')) {
      e.preventDefault();
      this.keys.add(k);
      return;
    }
    if (/^[0-9]$/.test(k)) {
      e.preventDefault();
      this.selectGroupKey(Number(k));
      return;
    }
    switch (k) {
      case ' ':
        e.preventDefault();
        this.jump();
        return;
      case 'Escape':
        e.preventDefault();
        if (app.closeMarket?.()) return; // Marktmenü zuerst schließen
        if (app.closeResearch?.()) return; // dann das Forschungsmenü
        if (app.closeFlow?.()) return; // oder die Ressourcenanzeige
        if (this.minimap.strategic) return this.toggleMap();
        if (app.cityBuild?.()) app.toggleCity?.();
        else this.controller.cancel();
        return;
      case 'j':
      case 'J':
        this.nextBuilder();
        return;
      case 'v':
      case 'V':
        this.nextIdleTruck();
        return;
      case 'h':
      case 'H':
        this.goHome();
        return;
      case ',':
      case '.':
        this.keys.add(k); // gedrückt halten dreht stufenlos (update, Paket „Freie Kamera“)
        return;
      case 'y':
      case 'Y':
        app.toggleCity?.();
        return;
      case 'p':
      case 'P':
        app.togglePause?.();
        return;
      case 'F2':
        e.preventDefault();
        app.toggleSound?.();
        return;
      case 'F4':
        e.preventDefault();
        app.airstrike?.();
        return;
      case 'F1':
      case '?':
        e.preventDefault();
        app.toggleHelp?.();
        return;
      case '+':
      case '=':
        app.changeSpeed?.(1);
        return;
      case '-':
      case '_':
        app.changeSpeed?.(-1);
        return;
      case 'm':
      case 'M':
        if (e.shiftKey) app.debugMoney?.();
        else if (!e.repeat) this.toggleMap();
        return;
      case 'Delete':
        e.preventDefault();
        this.controller.handleHotkey('Entf');
        return;
      default:
        break;
    }
    if (k.length === 1 && /[a-zA-Z]/.test(k)) {
      if (this.controller.handleHotkey(k.toUpperCase())) e.preventDefault();
    }
  }
}
