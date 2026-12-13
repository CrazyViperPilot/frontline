// Eingabe (docs/archiv/verlauf.md §5 ui/input.js): Maus und Tastatur → Controller und Kamera. Hält keinen Spielzustand.
// `app` (optional) liefert Aktionen aus main.js: overlayOpen, closeOverlay, togglePause, toggleHelp, changeSpeed, debugMoney.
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
    if (e.button === 1) {
      e.preventDefault();
      this.pan = { x: e.clientX, y: e.clientY, button: 1 };
      return;
    }
    const p = this.pos(e, this.canvas);
    const w = this.camera.screenToWorld(p.x, p.y);
    if (e.button === 2 && e.altKey) {
      // Alt + rechte Maustaste ziehen: Drehen und Neigen wie mit der mittleren Taste (kein Befehl beim Loslassen)
      this.pan = { x: e.clientX, y: e.clientY, button: 2 };
      return;
    }
    if (e.button === 2) {
      this.rdown = { x: e.clientX, y: e.clientY, wx: w.x, wy: w.y, shift: e.shiftKey, panning: false };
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
      if (r.panning) {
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
      const w = this.inCanvas ? this.camera.screenToWorld(p.x, p.y) : null;
      cityHover.hoverAt(w ? w.x : null, w ? w.y : null);
    }
    if (d && d.mode === 'city') {
      const w = this.camera.screenToWorld(p.x, p.y);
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
      else if (d.panning) {
        this.camera.pan(e.clientX - d.cx, e.clientY - d.cy, p.x, p.y); // mit Perspektive folgt der Boden unter dem Finger
        d.cx = e.clientX;
        d.cy = e.clientY;
      }
    }
    if (this.inCanvas || d) {
      const w = this.camera.screenToWorld(p.x, p.y);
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
      if (!r.panning) this.rightAt(r.wx, r.wy, e.shiftKey || r.shift); // kurzer Rechtsklick = Befehl (Shift: Wegpunkt anhängen)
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
      const w = this.camera.screenToWorld(p.x, p.y);
      this.app.cityBuild?.()?.end(w.x, w.y);
      return;
    }
    const d = this.down;
    this.down = null;
    const c = this.controller;
    c.setDragBox(null);
    if (d.panning) return; // Karte geschoben: kein Klick
    const p = this.pos(e, this.canvas);
    const w = this.camera.screenToWorld(p.x, p.y);
    if (c.view.mode === 'wall') {
      c.endWall(w.x, w.y, e.shiftKey);
      return;
    }
    if (d.dragging && (c.view.mode === 'normal' || c.view.mode === 'boxSelect')) {
      c.selectBox({ x1: d.sx, y1: d.sy, x2: p.x, y2: p.y }, e.shiftKey);
      if (c.view.mode === 'boxSelect') c.setMode('normal'); // ein Rahmen je Knopfdruck
      return;
    }
    if (e.target !== this.canvas && !d.dragging && e.pointerType !== 'touch') return; // Loslassen über dem HUD löst keinen Klick aus
    c.leftClickWorld(w.x, w.y, e.shiftKey, e.pointerType);
  }

  onWheel(e) {
    e.preventDefault();
    if (e.shiftKey) {
      // freie Kamera: Umschalt + Mausrad neigt (nach oben steiler); manche Browser melden Umschalt + Rad als deltaX
      this.camera.setTilt(this.camera.tilt - (e.deltaY || e.deltaX) * TILT_WHEEL);
      return;
    }
    const p = this.pos(e, this.canvas);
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
        app.debugMoney?.();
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
