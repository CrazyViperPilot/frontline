// Kamera: Weltausschnitt, Zoom und Umrechnung Welt <-> Bildschirm für die Ansicht 3D (schräg von oben, drehbar, neigbar). Kein DOM.
// Seit Paket „Kamera nur 3D“ ohne die Schalter iso und three: es gibt keine Draufsicht und keine gemalte Iso-Ansicht mehr.
import { clamp } from './color.js';

const ZOOM_MIN = 0.35;
const ZOOM_MAX = 3; // nah heran (Daniels Wunsch, vorher 1,6)
// Freie Kamera (Paket „Freie Kamera“): Neigung des Blicks unter die Waagrechte; 30° ist die Grundneigung (früher die der gemalten Bilder).
export const TILT0 = Math.PI / 6;
export const TILT_MIN = Math.PI / 6;
export const TILT_MAX = Math.PI / 3;
// Höhenfaktor der Ansicht 3D (Paket „Echte Höhen“): 1 = Höhen in echten Maßen, Körper werden nicht gestreckt. Früher 1/cos 30° (≈ 1,155),
// damit eine Höhe h bei 30° genau h Pixel hob wie in den gemalten Bildern; das machte Kuppeln, Räder und Kronen oval und Dächer steiler.
// Eine Höhe h hebt im Bild h · zoom · cos(Neigung) · HEIGHT_SCALE Pixel (heightK); render3d/camera3d.js nutzt denselben Wert.
export const HEIGHT_SCALE = 1;
const QUARTER = Math.PI / 2;

// Isometrische Ansicht: Bodenebene um 45° gedreht und in der Höhe halbiert (Weltachse x → rechts unten, y → links unten).
// Bildschirm = Mitte + zoom · ISO · (Welt − Kamera) mit ISO = [[K, −K], [K/2, K/2]].
export const ISO_K = Math.SQRT1_2;
// Drehung der isometrischen Ansicht in 90°-Schritten: Matrix [ra, rb, rc, rd] auf den Abstand zur Kamera (rx = ra·dx + rb·dy, ry = rc·dx + rd·dy).
export const ROT = [
  [1, 0, 0, 1],
  [0, -1, 1, 0],
  [-1, 0, 0, -1],
  [0, 1, -1, 0],
];


export class Camera {
  constructor(mapW, mapH) {
    this.mapW = mapW;
    this.mapH = mapH;
    this.x = mapW / 2; // Weltmitte im Bild
    this.y = mapH / 2;
    this.zoom = 1;
    this.zoomMin = ZOOM_MIN; // Karteneditor setzt weitere Grenzen
    this.zoomMax = ZOOM_MAX;
    this.rot = 0; // Drehung 0–3 (je 90°), mit turn die nächste Vierteldrehung
    // Freie Kamera: Drehung = rot · 90° + turn (turn in −45° … 45°), Neigung tilt (30° … 60°).
    this.turn = 0;
    this.tilt = TILT0;
    this.viewW = 800;
    this.viewH = 600;
    this.insetTop = 0; // vom HUD verdeckte Höhe oben/unten (CSS-Pixel); centerOn legt Ziele in die freie Mitte dazwischen
    this.insetBottom = 0;
    // Höhengelände (game/relief.js): Punkte am Boden erscheinen um ihre Geländehöhe angehoben. Der Renderer setzt es je Bild
    // (Karten ohne Gelände: flaches Relief); ohne Relief (Tests) liegt der Boden auf Höhe 0.
    this.relief = null;
    this.pinned = null; // feste Geländehöhe für das gerade gezeichnete Objekt (pin/unpin), sonst null
    // Perspektive (Paket „Perspektive“): senkrechter Bildwinkel im Bogenmaß; 0 = parallel (orthografisch, rechnet wie früher).
    // Der Renderer der Ansicht 3D setzt ihn im Spiel (BALANCE.camera3d.fov); Tests und Editor bleiben ohne Angabe parallel.
    // Maßstab: auf Höhe der Bildmitte (Kartenpunkt cam.x, cam.y, Höhe 0) gilt weiter zoom Pixel je Welt-px, davor größer, dahinter kleiner.
    this.fov = 0;
  }

  /** Perspektive an (fov > 0)? */
  persp() {
    return this.fov > 0;
  }

  /** Abstand der Kamera vom Kartenpunkt der Bildmitte (Welt-px, Perspektive): halbe Bildhöhe = Abstand · tan(fov/2) · zoom. */
  dist() {
    return this.viewH / (2 * this.zoom * Math.tan(this.fov / 2));
  }

  /**
   * Blickrahmen der Perspektive in Welt-px (Höhen mit HEIGHT_SCALE): R rechts im Bild (Boden), T zum Betrachter (Boden), Neigung c = cos,
   * s = sin. Bildraum eines Abstands d = (dx, dy, h'): x = d·R, y (nach unten) = s·(d·T) − c·h', z (zum Betrachter) = c·(d·T) + s·h'.
   */
  frame() {
    const [ra, rb, rc, rd] = this.axes();
    const c = Math.cos(this.tilt);
    const s = Math.sin(this.tilt);
    return { Rx: (ra - rc) * ISO_K, Ry: (rb - rd) * ISO_K, Tx: (ra + rc) * ISO_K, Ty: (rb + rd) * ISO_K, c, s };
  }

  /**
   * Bildpunkt (CSS-Pixel) des Weltpunkts (x, y) auf der Höhe h (Welt-px über null, wie relief.displayAt). Parallel genau wie
   * worldToScreenFlat und dann um heightPx(h) angehoben; mit Perspektive die echte Zentralprojektion (w: Abstand längs des Blicks).
   */
  project(x, y, h = 0) {
    if (!this.fov) {
      const p = this.worldToScreenFlat(x, y);
      if (h) p.y -= this.heightPx(h);
      return p;
    }
    const F = this.frame();
    const dx = x - this.x;
    const dy = y - this.y;
    const hh = h * HEIGHT_SCALE;
    const t = dx * F.Tx + dy * F.Ty;
    const D = this.dist();
    const w = D - (F.c * t + F.s * hh); // Abstand vor der Kamera längs des Blicks
    const k = (this.zoom * D) / Math.max(w, D * 1e-3);
    return { x: this.viewW / 2 + (dx * F.Rx + dy * F.Ry) * k, y: this.viewH / 2 + (F.s * t - F.c * hh) * k };
  }

  /** Höhe des Bodens am Weltpunkt für worldToScreen: Gelände (oder die feste Höhe von pin), ohne Gelände 0. */
  groundH(x, y) {
    if (!this.relief) return 0;
    return this.pinned ?? this.relief.displayAt(x, y);
  }

  /** Bildpunkt eines Punkts up Welt-px über dem Boden am Weltpunkt (Balken, Schilder, Dächer): parallel worldToScreen − heightPx(up). */
  projectUp(x, y, up) {
    if (!this.fov) {
      const p = this.worldToScreen(x, y);
      if (up) p.y -= this.heightPx(up);
      return p;
    }
    return this.project(x, y, this.groundH(x, y) + up);
  }

  /**
   * Weltpunkt (x, y) auf der Höhe h, der im Bildpunkt (sx, sy) erscheint (Sichtstrahl gegen die waagrechte Ebene h). Parallel wie
   * screenToWorldFlat(sx, sy + heightPx(h)).
   */
  screenToWorldAt(sx, sy, h = 0) {
    if (!this.fov) return this.screenToWorldFlat(sx, h ? sy + this.heightPx(h) : sy);
    const F = this.frame();
    const D = this.dist();
    const px = (sx - this.viewW / 2) / this.zoom;
    const py = (sy - this.viewH / 2) / this.zoom;
    // Strahl P(λ) = Kamera + λ · v, Kamera = D · (c·T, s), v = px·R + py·(s·T, −c) − D·(c·T, s); λ = 1 auf der Ebene durch die Bildmitte
    const vh = -py * F.c - D * F.s;
    const lam = (h * HEIGHT_SCALE - D * F.s) / (Math.abs(vh) < 1e-9 ? -1e-9 : vh);
    const gt = D * F.c + lam * (py * F.s - D * F.c); // Anteil längs T
    const gr = lam * px; // Anteil längs R
    return { x: this.x + gr * F.Rx + gt * F.Tx, y: this.y + gr * F.Ry + gt * F.Ty };
  }

  /**
   * Bodenebene am Weltpunkt (x, y) auf der Höhe h als Matrix [a, b, c, d] für ctx.setTransform (Maßstab z statt zoom): parallel
   * isoMatrix, mit Perspektive die örtliche Näherung (Ableitung der Projektion; für Marken bis etwa 100 Welt-px genau genug).
   */
  groundMatrixAt(x, y, h = 0, z = this.zoom) {
    if (!this.fov) return this.isoMatrix(z);
    const e = 1;
    const ax = this.project(x - e, y, h);
    const bx = this.project(x + e, y, h);
    const ay = this.project(x, y - e, h);
    const by = this.project(x, y + e, h);
    const k = z / this.zoom / (2 * e);
    return [(bx.x - ax.x) * k, (bx.y - ax.y) * k, (by.x - ay.x) * k, (by.y - ay.y) * k];
  }

  /** Maßstab (Bildschirm-px je Welt-px) am Weltpunkt auf der Höhe h: parallel zoom, mit Perspektive davor größer, dahinter kleiner. */
  scaleAt(x, y, h = 0) {
    if (!this.fov) return this.zoom;
    const F = this.frame();
    const t = (x - this.x) * F.Tx + (y - this.y) * F.Ty;
    const D = this.dist();
    return (this.zoom * D) / Math.max(D - (F.c * t + F.s * h * HEIGHT_SCALE), D * 1e-3);
  }

  /** Freie Kamera wirksam (Zusatzdrehung oder andere Neigung als 30°)? */
  free() {
    return this.turn !== 0 || this.tilt !== TILT0;
  }

  /** Drehmatrix [ra, rb, rc, rd] auf den Abstand zur Kamera (wie ROT[rot]; mit freier Kamera stufenlos um rot · 90° + turn). */
  axes() {
    if (!this.turn) return ROT[this.rot];
    const a = this.rot * QUARTER + this.turn;
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [c, -s, s, c];
  }

  /** Drehung der Ansicht im Bogenmaß (rot · 90° + turn), 0 … 2π. */
  yaw() {
    const a = this.rot * QUARTER + this.turn;
    return a < 0 ? a + 2 * Math.PI : a;
  }

  /** Neigung, mit der gerechnet wird. */
  tiltNow() {
    return this.tilt;
  }

  /** Stauchung des Bodens in der Tiefe: sin(Neigung), bei 30° genau 0,5. */
  squash() {
    return this.tilt === TILT0 ? 0.5 : Math.sin(this.tilt);
  }

  /** Faktor für Höhen im Bild: cos(Neigung) · HEIGHT_SCALE, bei 30° ≈ 0,866 (eine Höhe h hebt h · zoom · heightK Pixel). */
  heightK() {
    return Math.cos(this.tilt) * HEIGHT_SCALE;
  }

  /**
   * Gemalter Bodenschatten mit fester Sonne (Paket „Sonne fest“): Bildversatz (sx, sy) in Pixeln, wie er bei Drehung 0 und Neigung 30°
   * aussieht, für die jetzige Kamera. Der Versatz liegt fest auf dem Boden und dreht und staucht mit ihm; bei Drehung 0 und 30° unverändert.
   */
  sunShift(sx, sy) {
    if (this.rot === 0 && !this.free()) return { x: sx, y: sy };
    const a = sx / ISO_K;
    const b = (2 * sy) / ISO_K;
    const wx = (a + b) / 2; // Bodenversatz in Weltachsen (bei Drehung 0 = Kamerarahmen)
    const wy = (b - a) / 2;
    const [ra, rb, rc, rd] = this.axes();
    const cx = ra * wx + rb * wy;
    const cy = rc * wx + rd * wy;
    return { x: (cx - cy) * ISO_K, y: (cx + cy) * ISO_K * this.squash() };
  }

  /** Bildschirmpixel, um die eine Höhe h (Welt-px) einen Punkt anhebt (h · zoom · heightK). */
  heightPx(h) {
    return h * this.zoom * this.heightK();
  }

  /** Bildschirm-Anhebung (Pixel) des Geländes am Weltpunkt; während pin() die feste Höhe. */
  lift(x, y) {
    if (!this.relief) return 0;
    return this.heightPx(this.pinned ?? this.relief.displayAt(x, y));
  }

  /** Alle folgenden worldToScreen-Aufrufe nutzen die Geländehöhe h (ein Gebäude steht eben, auch am Hang). */
  pin(h) {
    this.pinned = this.relief ? h : null;
  }

  /** pin() mit der Geländehöhe am Weltpunkt. */
  pinAt(x, y) {
    this.pinned = this.relief ? this.relief.displayAt(x, y) : null;
  }

  unpin() {
    this.pinned = null;
  }

  /** Bildschirmgröße in CSS-Pixeln (Canvas-Größe ohne DPR). */
  resize(w, h) {
    this.viewW = w;
    this.viewH = h;
    this.clamp();
  }

  worldToScreen(x, y) {
    if (this.fov) return this.project(x, y, this.groundH(x, y));
    const p = this.worldToScreenFlat(x, y);
    if (this.relief) p.y -= this.lift(x, y);
    return p;
  }

  /** Wie worldToScreen, aber ohne Gelände (Boden auf Höhe 0). */
  worldToScreenFlat(x, y) {
    if (this.fov) return this.project(x, y, 0);
    const dx = x - this.x;
    const dy = y - this.y;
    const [ra, rb, rc, rd] = this.axes();
    const rx = ra * dx + rb * dy;
    const ry = rc * dx + rd * dy;
    return {
      x: (rx - ry) * ISO_K * this.zoom + this.viewW / 2,
      y: (rx + ry) * ISO_K * this.squash() * this.zoom + this.viewH / 2,
    };
  }

  /** Weltpunkt unter dem Bildschirmpunkt; mit Gelände der Punkt, an dem der Sichtstrahl den Boden trifft (Näherung). */
  screenToWorld(sx, sy) {
    if (!this.relief) return this.screenToWorldFlat(sx, sy);
    return this.rayToGround(sx, sy) ?? this.screenToWorldFlat(sx, sy);
  }

  /**
   * Sichtstrahl (Paket „Freie Kamera“) durch den Bildpunkt gegen das Gelände. Der Strahl ist eine Gerade p(h) = p0 + h · v
   * über dem Boden (Punkt der Höhe h, der an derselben Bildstelle erscheint); vom höchsten Gelände abwärts gilt der erste Schnitt
   * (vorderste Fläche), danach Halbierung. null, wenn der Strahl das Gelände nicht trifft.
   */
  rayToGround(sx, sy) {
    const r = this.relief;
    const p0 = this.screenToWorldAt(sx, sy, 0);
    const p1 = this.screenToWorldAt(sx, sy, 1); // Punkt der Höhe 1 auf demselben Sichtstrahl (auch mit Perspektive eine Gerade)
    const vx = p1.x - p0.x;
    const vy = p1.y - p0.y;
    const f = (h) => r.displayAt(p0.x + h * vx, p0.y + h * vy) - h; // > 0: Strahl unter dem Gelände
    const hi = Math.max(0, r.hi ?? 0) + 1;
    const lo = Math.min(0, r.lo ?? 0) - 1;
    const dh = Math.max(0.25, 4 / (Math.hypot(vx, vy) || 1)); // etwa alle 4 Welt-px eine Probe
    let a = hi;
    if (f(a) > 0) return { x: p0.x + a * vx, y: p0.y + a * vy };
    for (let h = hi - dh; ; h -= dh) {
      const b = Math.max(lo, h);
      if (f(b) >= 0) {
        let x0 = b;
        let x1 = a;
        for (let k = 0; k < 12; k++) {
          const m = (x0 + x1) / 2;
          if (f(m) >= 0) x0 = m;
          else x1 = m;
        }
        const m = (x0 + x1) / 2;
        return { x: p0.x + m * vx, y: p0.y + m * vy };
      }
      if (b === lo) return null;
      a = b;
    }
  }

  /** Umkehrung von worldToScreenFlat (Boden auf Höhe 0). */
  screenToWorldFlat(sx, sy) {
    if (this.fov) return this.screenToWorldAt(sx, sy, 0);
    const px = (sx - this.viewW / 2) / this.zoom;
    const py = (sy - this.viewH / 2) / this.zoom;
    // Umkehrung von ISO: rx = px/(2K) + py/K, ry = −px/(2K) + py/K, dann zurückdrehen (transponierte Drehmatrix)
    const S2 = 2 * this.squash(); // bei 30° genau 1
    const rx = px / (2 * ISO_K) + py / (ISO_K * S2);
    const ry = -px / (2 * ISO_K) + py / (ISO_K * S2);
    const [ra, rb, rc, rd] = this.axes();
    return { x: this.x + ra * rx + rc * ry, y: this.y + rb * rx + rd * ry };
  }

  /** Matrix [a, b, c, d] (ohne Verschiebung) für ctx.setTransform: Bodenebene Welt → Bildschirm, mit Zoom `z`, Drehung und Neigung. */
  isoMatrix(z = this.zoom) {
    const [ra, rb, rc, rd] = this.axes();
    const k = z * ISO_K;
    const S = this.squash();
    return [k * (ra - rc), k * S * (ra + rc), k * (rb - rd), k * S * (rb + rd)];
  }

  /** Richtung, in der der Tiefenwert wächst (Weltachsen): depth(x, y) = dir · (x − Kamera). */
  depthDir() {
    const [ra, rb, rc, rd] = this.axes();
    return [ra + rc, rb + rd];
  }

  /** Tiefenwert eines Weltpunkts: größer = näher am Betrachter (Sortierung der Objekte). */
  depth(x, y) {
    const [ra, rb, rc, rd] = this.axes();
    const dx = x - this.x;
    const dy = y - this.y;
    return (ra + rc) * dx + (rb + rd) * dy;
  }

  /** Dreht die Ansicht um 90° (dir = ±1); die Kartenmitte im Bild bleibt. */
  rotate(dir) {
    this.rot = (this.rot + (dir < 0 ? 3 : 1)) % 4;
  }

  /**
   * Freie Kamera: stufenlos um da (Bogenmaß, + = wie rotate(1)) drehen; der Weltpunkt unter (sx, sy) bleibt stehen (Standard: Bildmitte).
   * rot folgt der nächsten Vierteldrehung, turn bleibt in −45° … 45°.
   */
  turnBy(da, sx = this.viewW / 2, sy = this.viewH / 2) {
    const before = this.screenToWorldFlat(sx, sy);
    let t = this.turn + da;
    let r = this.rot;
    while (t > QUARTER / 2) {
      t -= QUARTER;
      r = (r + 1) % 4;
    }
    while (t < -QUARTER / 2) {
      t += QUARTER;
      r = (r + 3) % 4;
    }
    this.turn = Math.abs(t) < 1e-9 ? 0 : t;
    this.rot = r;
    this.keepAt(before, sx, sy);
  }

  /** Freie Kamera: Neigung auf t (Bogenmaß, 30° … 60°) setzen; der Weltpunkt unter der Bildmitte bleibt stehen. */
  setTilt(t) {
    const before = this.screenToWorldFlat(this.viewW / 2, this.viewH / 2);
    const v = clamp(t, TILT_MIN, TILT_MAX);
    this.tilt = Math.abs(v - TILT0) < 1e-9 ? TILT0 : v;
    this.keepAt(before, this.viewW / 2, this.viewH / 2);
  }

  /** Kamera so verschieben, dass der Bodenpunkt p (Höhe 0) wieder unter (sx, sy) liegt. */
  keepAt(p, sx, sy) {
    const now = this.screenToWorldFlat(sx, sy);
    this.x += p.x - now.x;
    this.y += p.y - now.y;
    this.clamp();
  }

  /**
   * Verschiebt um Bildschirm-Pixel (Inhalt folgt der Maus). Mit Perspektive folgt der Boden unter dem Bildpunkt (sx, sy) (Maus, Finger)
   * genau; parallel ist das überall gleich (Bildmitte).
   */
  pan(dxScreen, dyScreen, sx = this.viewW / 2, sy = this.viewH / 2) {
    if (!this.fov) {
      sx = this.viewW / 2;
      sy = this.viewH / 2;
    }
    const a = this.screenToWorldFlat(sx, sy);
    const b = this.screenToWorldFlat(sx - dxScreen, sy - dyScreen);
    this.x += b.x - a.x;
    this.y += b.y - a.y;
    this.clamp();
  }

  /** Zoomt um `factor`; der Weltpunkt unter (sx, sy) bleibt an derselben Stelle. */
  zoomAt(factor, sx, sy) {
    const before = this.screenToWorld(sx, sy);
    const h = this.relief ? this.relief.displayAt(before.x, before.y) : 0;
    this.zoom = clamp(this.zoom * factor, this.zoomMin, this.zoomMax);
    // Kamera so setzen, dass der Weltpunkt (mit seiner Geländehöhe) wieder unter (sx, sy) liegt
    this.x = this.y = 0;
    const now = this.screenToWorldAt(sx, sy, h);
    this.x = before.x - now.x;
    this.y = before.y - now.y;
    this.clamp();
  }

  centerOn(x, y) {
    this.x = x;
    this.y = y;
    this.clamp();
    const dy = (this.insetTop - this.insetBottom) / 2;
    if (dy) this.pan(0, dy); // Ziel in die Mitte des unverdeckten Bereichs (pan: Inhalt folgt dem Versatz)
  }

  /** Mitte in der Karte halten (schräg von oben reicht das, damit jeder Rand erreichbar bleibt). */
  clamp() {
    this.x = clamp(this.x, 0, this.mapW);
    this.y = clamp(this.y, 0, this.mapH);
  }

  /** Bildschirmecken (Welt, Boden auf Höhe 0) im Uhrzeigersinn: oben links, oben rechts, unten rechts, unten links. */
  visibleQuad() {
    const w = this.viewW;
    const h = this.viewH;
    return [this.screenToWorldFlat(0, 0), this.screenToWorldFlat(w, 0), this.screenToWorldFlat(w, h), this.screenToWorldFlat(0, h)];
  }

  /**
   * Umschließendes Weltrechteck des sichtbaren Ausschnitts {x0, y0, x1, y1} (kann über die Karte hinausragen).
   * Mit Gelände zählt auch, was hinter dem unteren Rand liegt und hoch genug ins Bild ragt (und tiefer Liegendes oben).
   */
  visibleRect() {
    const q = this.visibleQuad();
    if (this.relief && this.fov) {
      // Perspektive: jede Bildecke sieht Gelände zwischen der höchsten und der tiefsten Höhe (Sichtstrahl gegen beide Ebenen)
      const w = this.viewW;
      const h = this.viewH;
      const hi = Math.max(0, this.relief.hi);
      const lo = Math.min(0, Math.max(this.relief.lo, -20));
      for (const [sx, sy] of [[0, 0], [w, 0], [w, h], [0, h]]) q.push(this.screenToWorldAt(sx, sy, hi), this.screenToWorldAt(sx, sy, lo));
    } else if (this.relief) {
      const w = this.viewW;
      const h = this.viewH;
      const up = this.heightPx(Math.max(0, this.relief.hi));
      const down = this.heightPx(Math.min(0, Math.max(this.relief.lo, -20)));
      q.push(this.screenToWorldFlat(0, h + up), this.screenToWorldFlat(w, h + up), this.screenToWorldFlat(0, down), this.screenToWorldFlat(w, down));
    }
    return {
      x0: Math.min(...q.map((p) => p.x)),
      y0: Math.min(...q.map((p) => p.y)),
      x1: Math.max(...q.map((p) => p.x)),
      y1: Math.max(...q.map((p) => p.y)),
    };
  }
}
