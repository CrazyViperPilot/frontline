// Renderer, gemeinsame Methoden für Iso und 3D (früher auch die 2D-Ansicht): Regierungsviertel-Boden, Sammelpunkte, Zielrichtung,
// sichtbare Effekte und Wärmesuchraketen, Himmel, Balken-Regel, Bildschirmnotizen. Methoden der Klasse Renderer (layers/core.js), eingehängt über Object.assign (topMethods).
import { isCapital, drawQuarterGround } from '../govquarter.js';
import { unitLift } from '../iso.js';
import { BALANCE } from '../../data/balance.js';
import { GUN_H } from '../fx.js';

// Turm und Waffe zeichnen (aimOf, nur Darstellung): Drehtempo in rad/s (Fahrzeuge, Infanterie) und Haltezeit nach Zielverlust in ms
const AIM_TURN = 4;
const AIM_TURN_INF = 10;
const AIM_HOLD = 1500;

export const topMethods = {
  /** Boden der Regierungsviertel um die Hauptstädte (govquarter.js), mit drei Ecken aufs Gelände gelegt. */
  drawQuarterGrounds(f) {
    const { ctx, g, cam, team, dpr, inRect, known } = f;
    for (const b of g.buildings) {
      if (!isCapital(b) || !inRect(b.x, b.y, 200) || (!g.alwaysVisible(team, b) && !known(b.x, b.y))) continue;
      drawQuarterGround(ctx, cam, b, g.teams[b.team].color, this.season, dpr);
    }
  },

  /** Sammelpunkte gewählter eigener Gebäude. */
  drawRallies(f) {
    for (const id of f.sel) {
      const b = f.g.getEntity(id);
      if (b && b.kind === 'building' && b.team === f.team) this.drawRally(f.ctx, b, f.z);
    }
  },

  /**
   * Gezeichnete Blickrichtung von Turm bzw. Waffe (Bogenmaß) oder null (= wie der Rumpf). Nur Darstellung, die Simulation zielt
   * sofort: Der Turm dreht mit begrenzter Geschwindigkeit zum Ziel (AIM_TURN rad/s, Infanterie AIM_TURN_INF), hält nach dem Verlust
   * des Ziels AIM_HOLD ms die letzte Richtung (ein kurzer Zielwechsel oder eine Lücke zwischen zwei Schüssen lässt das Rohr nicht
   * zurückspringen) und dreht danach weich zum Rumpf zurück. Vorher sprang das Rohr bei jedem Zielwechsel (Zucken).
   */
  aimOf(u) {
    if (!(u.def.range > 0)) return null;
    const t = u.targetId ? this.game.getEntity(u.targetId) : null;
    const want = t ? Math.atan2(t.y - u.y, t.x - u.x) : null;
    const now = performance.now();
    const hull = u.angle ?? 0;
    const map = (this.aimState ??= new WeakMap());
    let st = map.get(u);
    if (!st) {
      if (want === null) return null;
      st = { a: hull, t: now, hold: 0, last: want };
      map.set(u, st);
    }
    const dt = Math.min(0.1, Math.max(0, (now - st.t) / 1000));
    st.t = now;
    let goal;
    if (want !== null) {
      goal = want;
      st.last = want;
      st.hold = now + AIM_HOLD;
    } else if (now < st.hold) goal = st.last;
    else goal = hull;
    const turn = (u.def.armor === 'inf' ? AIM_TURN_INF : AIM_TURN) * dt;
    const diff = Math.atan2(Math.sin(goal - st.a), Math.cos(goal - st.a));
    st.a += Math.abs(diff) <= turn ? diff : Math.sign(diff) * turn;
    // zurück in Fahrtrichtung angekommen: wieder „wie der Rumpf“ (der Turm folgt dem Rumpf ohne Verzögerung)
    if (want === null && now >= st.hold && Math.abs(Math.atan2(Math.sin(hull - st.a), Math.cos(hull - st.a))) < 0.02) {
      map.delete(u);
      return null;
    }
    return st.a;
  },

  /** Effekte, die das eigene Team sieht (im Ausschnitt, eigene oder in Sicht). */
  *visibleEffects(f) {
    const { g, team, inRect, seen } = f;
    for (const e of g.effects) {
      if (!inRect(e.x, e.y, 120) && !inRect(e.x2 ?? e.x, e.y2 ?? e.y, 120)) continue;
      if (e.team !== -1 && e.team !== team && !seen(e.x, e.y) && !seen(e.x2 ?? e.x, e.y2 ?? e.y)) continue;
      yield e;
    }
  },

  /** Granaten, die das eigene Team sieht (Flug oder Ziel im Ausschnitt). */
  *visibleShells(f) {
    for (const p of f.g.projectiles) {
      if (!p.alive || !f.shown(p)) continue;
      if (!f.inRect(p.x, p.y, 80) && !f.inRect(p.tx, p.ty, 80)) continue;
      yield p;
    }
  },

  /** Wärmesuchraketen im Flug (game.missiles, heatseeker.js), die das eigene Team sieht. */
  *visibleMissiles(f) {
    const { g, team, inRect, seen } = f;
    for (const m of g.missiles ?? []) {
      if (!m.alive || !inRect(m.x, m.y, 120)) continue;
      if (m.team !== team && !seen(m.x, m.y)) continue;
      yield m;
    }
  },

  /**
   * Höhe einer Rakete über dem Boden, ago px hinter dem Kopf: vom Start (Flughöhe der Jets oder Abschusshöhe am Boden) zum Ziel hin
   * gemittelt nach geflogener Strecke.
   */
  missileLift(m, ago = 0) {
    const L0 = m.fromAir ? BALANCE.jets.lift : GUN_H;
    const t = m.decoy ? null : this.game.getEntity(m.targetId);
    const L1 = t?.alive ? unitLift(t) : m.fromAir ? L0 * 0.85 : BALANCE.jets.lift;
    const run = Math.max(0, m.run - ago);
    const rest = Math.hypot(m.tx - m.x, m.ty - m.y) + (m.run - run);
    const k = run + rest > 0 ? run / (run + rest) : 1;
    return L0 + (L1 - L0) * Math.sqrt(k); // vom Boden steil hinauf, dann flacher
  },

  /** Lebensbalken bei Auswahl, Hover oder Schaden. */
  barShown(f, e, lod = false) {
    return f.sel.has(e.id) || (!lod && f.hover === e) || e.hp < e.maxHp; // Detailstufe: ohne Hover, nur gewählt oder beschädigt
  },

  /** Bildschirmkoordinaten (Iso und 3D): Auswahlrahmen und Hinweistext zur Platzierung. */
  drawScreenNotes(f) {
    const { ctx, v } = f;
    if (v.dragBox) this.drawDragBox(ctx, v.dragBox);
    if (v.placement && !v.placement.ok && v.placement.reason && Number.isFinite(v.placement.x)) {
      this.drawNote(ctx, f.cam.worldToScreen(v.placement.x, v.placement.y), v.placement.reason);
    }
  },
};
