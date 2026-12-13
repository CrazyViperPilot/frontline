// Renderer, Objekte: Liste der Zeichenobjekte nach Tiefe, Schatten ohne Schattenkarte, Übergabe an die 3D-Hooks (render3d/renderer3d.js).
// Methoden der Klasse Renderer (layers/core.js), eingehängt über Object.assign (isoItemMethods).
import { treeGone } from '../../game/city/clearing.js';
import { drawUnitSymbol } from '../sprites.js';
import { setIsoAt, setUprightAt, unitLift, flying } from '../iso.js';
import { isCapital, quarterItems } from '../govquarter.js';
import { parkDeco } from '../terrain.js';
import { houseYardTrees } from '../maptown.js';
import { drawMapCarShadowIso, drawBenchShadowIso, drawCrateGlow, drawBaleShadowIso } from '../props.js';
import { fieldBales } from '../fields.js';
import { propLooks, drawPropShadowIso } from '../mapprops.js';
import { natureShadowIso } from '../nature.js';
import { scarAlpha } from '../../game/scars.js';
import { fordPosts } from '../bridge.js';
import { drawUnitShadowIso, ISO_SCALE } from '../unitpaint.js';
import { cityBuildings } from '../citylayer.js';
import { WORKS_KINDS } from '../cityspec.js';
import { showUnit } from '../bigplan.js';
import { ISO_PAD, SC } from './consts.js';

export const isoItemMethods = {
  /**
   * Iso: Objekte mit Höhe, nach Tiefe (x + y) sortiert → { items: [{ k, t, o }], air: fliegende Einheiten (zuletzt) }.
   * t: 0 Stadtgebäude, 1 Baum, 2 Fels, 4 Militärgebäude, 5 Einheit, 6 Auto, 7 Bank, 8 Kiste, 9/10 Wrack (Fahrzeug/Gebäude),
   * 11 Tier, 12 Furtstange, 13 Busch, 14 Ballen, 15 Gruppe des Regierungsviertels, 16 Prop der Karte (Zaun, Mauer …; mapprops.js).
   */
  isoItems(f) {
    const { g, cam, team, z, relief, inRect, seen, known, shown } = f;
    const PAD = ISO_PAD;
    const items = [];
    const town = g.map.town;
    for (const b of town?.buildings ?? []) {
      if (!inRect(b.x, b.y, PAD)) continue;
      const k = cam.depth(b.x, b.y);
      items.push({ k, t: 0, o: b });
      // Hofbäume der Altbauten (maptown.js): vor den Wänden, also nach dem Haus malen
      for (const t of houseYardTrees(b, cam.rot | 0)) items.push({ k: Math.max(cam.depth(t.x, t.y), k + 0.5), t: 1, o: t });
    }
    for (const b of cityBuildings(g, team, known, (x, y) => inRect(x, y, PAD))) {
      // Dach über einem abgestellten Flugzeug (Stellplatz, seit v5.39): hinter allem darunter, nach der vordersten Ecke einsortiert
      const p = b.part;
      const k = p?.over ? Math.max(cam.depth(p.x0, p.y0), cam.depth(p.x1, p.y0), cam.depth(p.x1, p.y1), cam.depth(p.x0, p.y1)) : cam.depth(b.x, b.y);
      items.push({ k, t: 0, o: b }); // Stadt
    }
    // Bäume und Büsche: nicht auf gefällten (Räumen) oder ausgewiesenen Stadtzellen (seit v5.13)
    const gone = (x, y) => treeGone(g, x, y);
    for (const t of town?.trees ?? []) if (inRect(t.x, t.y, PAD) && !gone(t.x, t.y)) items.push({ k: cam.depth(t.x, t.y), t: 1, o: t });
    for (const t of g.map.trees ?? []) if (inRect(t.x, t.y, PAD) && !gone(t.x, t.y)) items.push({ k: cam.depth(t.x, t.y), t: 1, o: t });
    for (const t of this.deco.trees) if (inRect(t.x, t.y, PAD) && !gone(t.x, t.y)) items.push({ k: cam.depth(t.x, t.y), t: 1, o: t });
    for (const c of town?.cars ?? []) if (inRect(c.x, c.y, 60)) items.push({ k: cam.depth(c.x, c.y), t: 6, o: c });
    for (const p of town?.parks ?? []) {
      if (!inRect(p.x, p.y, p.r + PAD)) continue;
      const d = parkDeco(p);
      for (const t of d.trees) items.push({ k: cam.depth(t.x, t.y), t: 1, o: t });
      for (const b of d.benches) items.push({ k: cam.depth(b.x, b.y), t: 7, o: b });
    }
    // Heu- und Strohballen auf Weiden und Stoppelfeldern (seit v5.44, fields.js / props.js)
    for (const fl of town?.fields ?? []) {
      if (!inRect(fl.x, fl.y, Math.max(fl.w, fl.h) / 2 + 20)) continue;
      for (const b of fieldBales(fl)) {
        if ((!b.only || b.only === this.season) && inRect(b.x, b.y, 30) && !gone(b.x, b.y)) items.push({ k: cam.depth(b.x, b.y), t: 14, o: b });
      }
    }
    for (const o of this.deco.rocks) if (inRect(o.x, o.y, PAD)) items.push({ k: cam.depth(o.x, o.y), t: 2, o });
    for (const o of propLooks(g, team, this.revealAll)) if (inRect(o.x, o.y, o.single ? 80 : 40)) items.push({ k: cam.depth(o.x, o.y), t: 16, o }); // Zäune, Mauern … (mapprops.js)
    const small = z < 0.6; // weit herausgezoomt: Unterholz im Wald weglassen (winzig, unter den Kronen)
    for (const b of this.deco.bushes) if (inRect(b.x, b.y, 40) && !(small && b.under) && !gone(b.x, b.y)) items.push({ k: cam.depth(b.x, b.y), t: 13, o: b });
    for (const b of g.buildings) {
      if (!b.alive || (!g.alwaysVisible(team, b) && !known(b.x, b.y)) || !inRect(b.x, b.y, PAD)) continue;
      items.push({ k: cam.depth(b.x, b.y), t: 4, o: b });
      // Regierungsviertel: acht Gruppen um die Hauptstadt, je mit eigener Tiefe (govquarter.js)
      if (isCapital(b)) for (const o of quarterItems(g.grid, b)) items.push({ k: cam.depth(o.x, o.y), t: 15, o });
    }
    for (const m of this.crateMarks(seen, known)) if (inRect(m.x, m.y, 40)) items.push({ k: cam.depth(m.x, m.y), t: 8, o: m });
    for (const w of g.wrecks ?? []) {
      if (this.scarShown(w) && inRect(w.x, w.y, PAD)) items.push({ k: cam.depth(w.x, w.y), t: w.kind === 'building' ? 10 : 9, o: w });
    }
    for (const a of g.animals ?? []) if (inRect(a.x, a.y, 40) && seen(a.x, a.y)) items.push({ k: cam.depth(a.x, a.y), t: 11, o: a });
    for (const p of fordPosts(g.map, relief)) if (inRect(p.x, p.y, 30)) items.push({ k: cam.depth(p.x, p.y), t: 12, o: p });
    // Ansicht 3D: Brücken sind Meshes im Durchlauf „Objekte“ (render3d/bridge3d.js), nicht mehr im Durchlauf „Boden“ gemalt (isoview.js)
    if (this.bridge3dGround && relief) for (const b of g.bridges ?? []) if (inRect(b.x, b.y, b.len / 2 + ISO_PAD)) items.push({ k: cam.depth(b.x, b.y), t: 17, o: b });
    const air = [];
    for (const u of g.units) {
      if (!u.alive || u.house || !shown(u) || !inRect(u.x, u.y, PAD)) continue;
      if (flying(u)) air.push(u); // Jets am Boden (abgestellt, rollend) stehen bei den Bodeneinheiten
      else items.push({ k: cam.depth(u.x, u.y), t: 5, o: u });
    }
    items.sort((a, b) => a.k - b.k);
    return { items, air };
  },

  /** Iso, Schatten am Boden vor allen Objekten: Bäume, Büsche und Felsen in einem Zug, dann Autos, Bänke, Ballen und Props der Karte. */
  isoShadows(f, items) {
    const { ctx, cam, dpr, relief } = f;
    // Schatten der Bäume, Büsche und Felsen in einem Zug auf den Boden (seit v5.28): fallen nie über andere Dinge
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.beginPath();
    for (const it of items) {
      if ((it.t !== 1 && it.t !== 2 && it.t !== 13) || it.o.inner || it.o.under) continue;
      if (it.t === 1 && this.treeShadow3d) continue; // Ansicht 3D mit Schattenkarte: der 3D-Baum wirft ihn selbst
      if (it.t !== 1 && this.natureShadow3d) continue; // ebenso Busch und Fels (render3d/nature3d.js)
      if (relief) cam.pin(this.baseHeight(it));
      natureShadowIso(ctx, cam, it.o, it.t);
      cam.unpin();
    }
    // Ansicht 3D ohne Schattenkarte: Fußschatten der 3D-Tiere wie drawAnimalIso
    if (this.animalShadow2d) for (const it of items) if (it.t === 11) {
      if (relief) cam.pin(this.baseHeight(it));
      const p = cam.worldToScreen(it.o.x, it.o.y);
      const z = cam.zoom;
      ctx.moveTo(p.x + 7.5 * z, p.y + 0.5 * z);
      ctx.ellipse(p.x, p.y + 0.5 * z, 7.5 * z, 3 * z, 0, 0, Math.PI * 2);
      cam.unpin();
    }
    // Ansicht 3D ohne Schattenkarte: die 3D-Kiste hat keinen gemalten Schatten im Bild mehr; ebenso mit Schattenkarte, wenn Kisten auf
    // dieser Stufe nicht werfen (noCast3d, BALANCE.shadows3d.noCast: sonst schwebt die Kiste)
    const noCast = this.propShadow3d ? this.noCast3d : null;
    if (this.crateShadow2d || noCast?.has('crate')) for (const it of items) if (it.t === 8) {
      if (relief) cam.pin(this.baseHeight(it));
      const p = cam.worldToScreen(it.o.x, it.o.y);
      const z = cam.zoom;
      const s = it.o.ground ? 16 : 13;
      ctx.moveTo(p.x + 9 * z * s / 16, p.y + 0.5 * z);
      ctx.ellipse(p.x, p.y + 0.5 * z, 9 * z * s / 16, 4.5 * z * s / 16, 0, 0, Math.PI * 2);
      cam.unpin();
    }
    ctx.fillStyle = 'rgba(10,18,8,0.24)';
    ctx.fill();
    // Schatten der geparkten Autos, Bänke (seit v5.43) und Ballen (seit v5.44): Umriss von oben am Boden (props.js)
    for (const it of items) {
      if (it.t !== 6 && it.t !== 7 && it.t !== 14 && it.t !== 16) continue;
      // Ansicht 3D mit Schattenkarte: das Mesh wirft ihn selbst (render3d/props3d.js; Busch und Fels der Karte: nature3d.js), außer
      // Bank und Ballen auf einer Stufe, auf der sie nicht werfen (noCast3d): dann gemalt wie ohne Schattenkarte
      const nat = it.t === 16 && (it.o.kind === 'bush' || it.o.kind === 'rock');
      if (nat ? this.natureShadow3d : this.propShadow3d && !(noCast && noCast.has(it.t === 7 ? 'bench' : it.t === 14 ? 'bale' : ''))) continue;
      if (relief) cam.pin(this.baseHeight(it));
      if (it.t === 6) drawMapCarShadowIso(ctx, cam, it.o, dpr);
      else if (it.t === 7) drawBenchShadowIso(ctx, cam, it.o, dpr);
      else if (it.t === 16) drawPropShadowIso(ctx, cam, it.o, this.season, dpr); // scharf in Richtung der festen Sonne (mapprops.js)
      else drawBaleShadowIso(ctx, cam, it.o, dpr);
      cam.unpin();
    }
  },

  /**
   * Objekte nach Tiefe in die 3D-Szene (Durchlauf „Objekte“ von render3d/renderer3d.js): jeder Eintrag über seinen 3D-Hook (tree3d,
   * prop3d, mil3d …), Höhe aus der Geländehöhe (Gebäude auf der tiefsten Ecke). Gemalt werden hier nur noch Bodenmarken der
   * Oberfläche: Schimmer der Kisten und Baustellen-Marken des eigenen Teams.
   */
  isoObjects(f, items) {
    const { ctx, g, cam, team, dpr, z, now, relief } = f;
    const glow = 0.6 + 0.4 * Math.sin(now / 350);
    const onItem = this.onIsoItem; // merkt Fußpunkt (x, y, h) für faules clipDepth; pin/unpin nur für Gemaltes
    const skip = this.staticCacheMask || 0; // Bitmaske gecachter 3D-Schichten (1 Bäume, 2 Natur, 4 Gebäude, 8 Props)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const it of items) {
      const t = it.t;
      if (skip) {
        if (t === 1 && (skip & 1)) continue;
        if ((t === 2 || t === 13) && (skip & 2)) continue;
        if ((t === 0 || t === 15) && (skip & 4)) continue;
        if (t === 4 && (skip & 4) && (it.o.built || it.o.team !== team)) continue;
        if ((t === 6 || t === 7 || t === 14 || t === 16) && (skip & 8)) continue;
      }
      const h = relief ? this.baseHeight(it) : 0;
      onItem?.(it.o, h);
      const o = it.o;
      if (t === 0) this.drawTownItemIso(f, o, h);
      else if (t === 1) this.tree3d?.(o); // render3d/trees3d.js
      else if (t === 2) this.rock3d?.(o); // render3d/nature3d.js
      else if (t === 13) this.bush3d?.(o);
      else if (t === 11) this.animal3d?.(o, now);
      else if (t === 6 || t === 7 || t === 14 || t === 16) this.prop3d?.(t, o); // Auto, Bank, Ballen, Prop der Karte (render3d/props3d.js)
      else if (t === 8) {
        const s = o.ground ? 16 : 13;
        this.crate3d?.(o.x, o.y, s, 0);
        if (o.ground && glow > 0) {
          if (relief) cam.pin(h);
          drawCrateGlow(ctx, cam, o.x, o.y, s, glow); // Schimmer am Boden bleibt gemalt (Oberfläche)
          if (this.markScratch) {
            const p = cam.worldToScreen(o.x, o.y);
            this.markScratch(p.x - s * 1.4 * z, p.y - s * 0.7 * z, p.x + s * 1.4 * z, p.y + s * 0.7 * z);
          }
        }
      } else if (t === 12) this.ford3d?.(o); // Furtstange (render3d/bridge3d.js)
      else if (t === 17) this.bridge3d?.(o); // Brücke
      else if (t === 15) this.quarter3d?.(o); // Regierungsviertel (render3d/gov3d.js)
      else if (t === 9) this.wreck3d?.(o, scarAlpha(o, g.time, SC.wreckLife, SC.wreckFade));
      else if (t === 10) {
        const fade = scarAlpha(o, g.time, SC.wreckLife, SC.wreckFade);
        this.ruin3d?.({ x: o.x, y: o.y, w: o.w, h: o.h, kind: o.small ? 'wall' : 'wreck', hgt: o.small ? 18 : 36 }, !o.small, fade, true); // sinkt ein (rubble3d.js, dynamisch)
      } else if (t === 4) {
        const fc = g.teams[o.team].color;
        if (!(isCapital(o) && this.hall3d?.(o, fc))) this.mil3d?.(o, fc); // Regierungsgebäude gov3d.js, sonst Militärgebäude mil3d.js
        if (!o.built && o.team === team) {
          if (relief) cam.pin(h);
          const p = cam.worldToScreen(o.x, o.y);
          setUprightAt(ctx, cam, dpr, p.x, p.y, o.x, o.y);
          this.drawSiteMarks(ctx, o, z);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          if (this.markScratch) {
            const rad = Math.max(o.w, o.h) * 40 * z + 24;
            this.markScratch(p.x - rad, p.y - rad, p.x + rad, p.y + rad);
          }
        }
      } else {
        this.drawUnitIsoAt(f, o, h);
        if (o.crate) this.crate3d?.(o.x, o.y, 10, unitLift(o) + 14); // Kiste auf dem Rücken
      }
      if (cam.pinned !== null) cam.unpin();
    }
  },

  /** Gebäude der Stadt bzw. Kartenstadt in 3D (Ruine als Schutt, ausgebautes Haus mit Sandsäcken und Fahne, Rauch bei Schaden). */
  drawTownItemIso(f, o) {
    const { g, known } = f;
    const hs = g.houseBySrc?.get(o);
    if (hs && hs.ruined && known(hs.x, hs.y)) {
      this.ruin3d?.(o, false); // render3d/rubble3d.js
      return;
    }
    const fort = hs && this.fortShown(hs, known) ? hs : null; // besetztes oder ausgebautes Haus (seit v5.48)
    if (fort) this.fort3d?.(fort); // Ausbauten als Mesh (render3d/mil3d.js, inkl. Altbau-Hof)
    // Stadthaus 1 × 1, Werk, Großbau (bigpart, uni), Baustelle oder Haus der Kartenstadt als Mesh (render3d/town3d.js)
    const mesh = this.house3d?.(o) ?? false;
    if (mesh && WORKS_KINDS.includes(o.kind)) this.steam3d?.(o); // Dampf der Kühltürme als Teilchen (fx3d.js)
    if (!mesh && o.part?.t === 'unit') this.unit3d?.(f, showUnit(o.part), null, 0); // Ausstellungsstück als 3D-Einheit
    else if (!mesh && o.part?.t === 'tree') this.tree3d?.(o.part); // Bäume der Großbauten
    if (fort && fort.occupants.length && fort.team >= 0) this.flag3d?.(fort, g.teams[fort.team]?.color ?? '#888', f.now / 1000);
    if (o.damage > 0.25) this.citySmoke3d?.(o); // beschädigtes Stadtgebäude: Rauch über dem Dach (fx3d.js)
  },

  /** Eine Einheit in 3D (render3d/units3d.js); weit herausgezoomt ein Symbol in Teamfarbe, ohne Schattenkarte ein gemalter Schatten. */
  drawUnitIsoAt(f, u, h = null) {
    const { ctx, g, cam, dpr, z, now, relief } = f;
    const lift = unitLift(u);
    const sc = ISO_SCALE;
    if (f.lodUnit(u)) {
      // Detailstufe: Symbol in Teamfarbe. Bodeneinheiten liegen auf dem Boden, Luftfahrzeuge schweben (Richtung auf dem Bild)
      if (relief && h !== null && cam.pinned === null) cam.pin(h);
      const p = cam.worldToScreen(u.x, u.y);
      const color = g.teams[u.team].color;
      const a = u.angle || 0;
      const pu = cam.projectUp(u.x, u.y, lift); // mit Perspektive die echte Lage über dem Boden
      const px = pu.x;
      const py = pu.y;
      if (flying(u)) {
        const q = cam.worldToScreen(u.x + Math.cos(a) * 20, u.y + Math.sin(a) * 20);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawUnitSymbol(ctx, px, py, Math.atan2(q.y - p.y, q.x - p.x), color, 1, true, u.team);
      } else {
        setIsoAt(ctx, cam, dpr, px, py, u.x, u.y, sc);
        drawUnitSymbol(ctx, u.x, u.y, a, color, z * sc, false, u.team);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      this.markScratch?.(px - 14, py - 14, px + 14, py + 14);
      return;
    }
    // Körper, Rotoren und Nachbrenner als Mesh in der Szene (render3d/renderer3d.js unit3d)
    const shown = this.unit3d?.(f, u, this.aimOf(u), lift) ?? false;
    if (!shown || this.shadow3d) return; // mit Schattenkarte wirft das Mesh seinen Schatten selbst
    // Schatten „Aus“: Umriss des Modells am Boden (unitpaint.js), sonst Ellipse
    if (relief && h !== null && cam.pinned === null) cam.pin(h);
    const p = cam.worldToScreen(u.x, u.y);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!drawUnitShadowIso(ctx, cam, u, p, dpr, now)) {
      const rx = u.def.radius * z * (u.def.air ? 1.5 : 1.2);
      const ry = u.def.radius * z * (u.def.air ? 0.7 : 0.5);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 1, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      this.markScratch?.(p.x - rx, p.y + 1 - ry, p.x + rx, p.y + 1 + ry);
    }
  },
};
