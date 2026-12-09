// Renderer, Isometrische Ansicht, Ebenen: Bild, Boden, Markierungen, Effekte, Nebel, Lebensbalken, Bildschirmanzeigen.
// Die Objekte (Sortierung, Schatten, Einzelzeichnung) stehen in layers/isoitems.js.
// Methoden der Klasse Renderer (layers/core.js), eingehängt über Object.assign (isoViewMethods).
import { railList } from '../terrain.js';
import { drawStar } from '../sprites.js';
import { setIsoGround, setUprightAt, unitLift, buildingHeight } from '../iso.js';
import { scarAlpha } from '../../game/scars.js';
import { drawBridgeIso, drawBridgeBar, bridgeBar } from '../bridge.js';
import { drawPark, drawHouseYard } from '../maptown.js';
import { drawPaving } from '../paving.js';
import { drawShellTarget, drawEffect, drawCrater } from '../fx.js';
import { drawCityGround } from '../citylayer.js';
import { drawWays } from '../ways.js';
import { TILE, SMALL_FX, HP_OFFSET, STAR_UP, STAR_R, ISO_PAD, SC } from './consts.js';
import { ISO_PASSES, runPasses } from './passes.js';
import { houseTall } from '../maptown.js';

const ISO_STAR_UP = 0; // Iso: zusätzlich angehoben (Welt-px), über dem Kopf der Figur

export const isoViewMethods = {
  /**
   * Isometrische Ansicht: Boden schräg (mit Gelände als WebGL-Netz, sonst flaches Bild), Gebäude/Bäume/Einheiten mit Höhe,
   * nach Tiefe sortiert und auf ihrer Geländehöhe; der Nebel liegt zuletzt über allem (mit Gelände ebenfalls aus WebGL).
   * Durchläufe (seit v5.64, Review-Paket P11): Boden, Bodenmarken, Objekte nach Tiefe, Flieger, Effekte, Nebel und Wetter, Balken,
   * Bildschirmanzeigen.
   */
  renderIso(f) {
    f.relief = f.cam.relief; // gesetzt nur mit WebGL-Boden
    runPasses(this, ISO_PASSES, f, this.isoSwap); // Durchläufe und Messung: layers/passes.js; isoSwap: von three übernommen
  },

  /** Iso, Boden auf dem Gelände: Parks, Wege, Krater, Brücken, Stadtstraßen, Zone und Hot Zone. */
  isoGround(f) {
    const { ctx, g, cam, dpr, z, now, relief, inRect } = f;
    // Parks der Kartenstadt als Bodenbild (seit v5.23, maptown.js), vor Kratern und Stadtstraßen
    const parks = g.map.town?.parks ?? [];
    if (parks.length) {
      const rails = railList(g.map.town);
      for (const p of parks) {
        if (!inRect(p.x, p.y, p.r)) continue;
        if (relief) this.groundAt(ctx, p.x, p.y);
        else setIsoGround(ctx, cam, dpr);
        drawPark(ctx, p, z, this.season, rails);
      }
    }
    // Plätze und Bürgersteige der Karte scharf auf dem Boden (paving.js); Ansicht 3D: Bodenschicht im Gelände (render3d/ways3d.js)
    setIsoGround(ctx, cam, dpr);
    if (!this.ways3dShown) drawPaving(ctx, g.map.town, 1, inRect, relief ? (x, y) => this.groundAt(ctx, x, y) : null);
    // Höfe der Altbauten (Paket „Wohnhaus“, maptown.js): Hof, Weg und Schatten unter den Einheiten
    for (const b of g.map.town?.buildings ?? []) {
      if (b.kind !== 'house' || !inRect(b.x, b.y, ISO_PAD)) continue;
      if (relief) this.groundAt(ctx, b.x, b.y);
      else setIsoGround(ctx, cam, dpr);
      drawHouseYard(ctx, b, z, this.season, cam.rot | 0, !!this.houseYard3d); // Ansicht 3D: Schatten wirft das Haus-Mesh
    }
    setIsoGround(ctx, cam, dpr);
    if (!this.ways3dShown) drawWays(this, ctx, this.season); // Feldwege, Gleise und Felder scharf auf dem Boden (seit v5.31, ways.js); Ansicht 3D: Bodenschicht
    this.drawQuarterGrounds(f); // Regierungsviertel: Rasen, Wege, Platz (govquarter.js), unter Kratern und Einheiten
    setIsoGround(ctx, cam, dpr);
    for (const c of g.craters ?? []) {
      if (!this.scarShown(c) || !inRect(c.x, c.y, c.r + 10)) continue;
      if (relief) this.groundAt(ctx, c.x, c.y);
      else setIsoGround(ctx, cam, dpr);
      drawCrater(ctx, c, scarAlpha(c, g.time, SC.craterLife, SC.craterFade));
    }
    this.drawRubble(ctx, inRect, relief ? (x, y) => this.groundAt(ctx, x, y) : () => setIsoGround(ctx, cam, dpr)); // Schutt zerstörter Straßen (Paket „Straßen“)
    // Einheiten fahren darüber; Ansicht 3D: Brücke ist ein Mesh im Durchlauf „Objekte“ (render3d/bridge3d.js), hier nur Gischt (und ohne Schattenkarte der Schatten)
    for (const b of g.bridges ?? []) if (inRect(b.x, b.y, b.len / 2 + ISO_PAD)) drawBridgeIso(ctx, cam, dpr, b, this.season, relief && this.bridge3dGround ? this.bridge3dGround : 'all');
    setIsoGround(ctx, cam, dpr);
    drawCityGround(this, ctx, f.team, f.known, inRect); // Stadt: Straßen und Grundstücke
    setIsoGround(ctx, cam, dpr);
    if (this.game.conquest) this.drawConquest(ctx, z);
    else this.drawZone(ctx, z);
    this.drawHot(ctx, z, now);
  },

  /** Iso, Bodenmarken: Reichweiten, Routen, Auswahl- und Hover-Ringe, Sammelpunkte. */
  isoMarks(f) {
    const { ctx, cam, dpr, z, v, sel, hover, relief, shown } = f;
    setIsoGround(ctx, cam, dpr);
    if (v.placement) this.drawRadii(ctx, z);
    this.drawSelectedRadii(ctx, z, v);
    this.drawAirPlanning(ctx, z);
    this.drawRoutes(ctx, sel, z);
    this.drawWaypoints(ctx, sel, z);
    setIsoGround(ctx, cam, dpr);
    for (const e of this.ringed(sel)) {
      if (!shown(e)) continue;
      if (relief) this.groundAt(ctx, e.x, e.y);
      this.drawSelectRing(ctx, e, z, false);
    }
    if (hover && !sel.has(hover.id) && shown(hover)) {
      if (relief) this.groundAt(ctx, hover.x, hover.y);
      this.drawSelectRing(ctx, hover, z, true);
    }
    this.drawRallies(f);
  },

  /** Effekte in der Bodenebene (Zielringe der Granaten, Feuerschein, Druckring); liefert die sichtbaren Granaten und Effekte. */
  isoFxGround(f) {
    const { ctx, cam, dpr, z, relief } = f;
    const shells = [];
    setIsoGround(ctx, cam, dpr);
    for (const p of this.visibleShells(f)) {
      if (relief) this.groundAt(ctx, p.tx, p.ty);
      drawShellTarget(ctx, p, z);
      shells.push(p);
    }
    const ups = [];
    for (const e of this.visibleEffects(f)) {
      if (f.lodFx && SMALL_FX.has(e.type)) continue; // Detailstufe: Leuchtspur und Mündungsfeuer weg
      if (e.type === 'explosion' || e.type === 'muzzle') {
        if (relief) this.groundAt(ctx, e.x, e.y);
        else setIsoGround(ctx, cam, dpr);
        drawEffect(ctx, e, z, true);
      }
      ups.push(e);
    }
    return { shells, ups };
  },

  /** Rauchquellen des Bildes (Detailstufe: ohne Rauch und Staub von Fahrzeugen und Baggern). */
  isoSmokes(f) {
    const list = this.smokeSources(f.seen, f.shown, f.inRect, ISO_PAD);
    return f.lodFx ? list.filter((q) => !(q.unit || q.dust)) : list;
  },

  /** Wegziel des letzten Befehls am Boden. */
  isoMoveMark(f) {
    const { ctx, cam, dpr, now, z, v, relief } = f;
    if (relief && v.moveMarker) this.groundAt(ctx, v.moveMarker.x, v.moveMarker.y);
    else setIsoGround(ctx, cam, dpr); // ohne Gelände: flache Bodenebene
    this.drawMoveMarker(ctx, v.moveMarker, now, z, relief ? (x, y) => this.groundAt(ctx, x, y) : null);
  },

  /** Iso, Balken und Warnzeichen aufrecht über den Objekten. */
  isoBars(f) {
    const { ctx, g, cam, team, dpr, z, sel, hover, relief, inRect, shown } = f;
    const PAD = ISO_PAD;
    const upright = (wx, wy, lift) => {
      const p = cam.projectUp(wx, wy, lift); // mit Perspektive die echte Lage des Punkts lift über dem Boden
      setUprightAt(ctx, cam, dpr, p.x, p.y, wx, wy);
    };
    for (const u of g.units) {
      if (!u.alive || u.house || !shown(u) || !inRect(u.x, u.y, PAD)) continue;
      if (!this.barShown(f, u, f.lodUnit(u))) continue;
      upright(u.x, u.y, unitLift(u));
      this.drawHp(ctx, u.x - 12, u.y - u.def.radius - HP_OFFSET / z, 24, u.hp / u.maxHp, z);
      if (g.time - (u.caredAt ?? -9) < 0.5) this.drawCare(ctx, u.x - 12, u.y - u.def.radius - HP_OFFSET / z, z);
    }
    for (const u of g.units) {
      if (!u.alive || !u.def.hero || u.house || !shown(u) || !inRect(u.x, u.y, PAD)) continue;
      upright(u.x, u.y, unitLift(u) + ISO_STAR_UP);
      drawStar(ctx, u.x, u.y - u.def.radius - (HP_OFFSET + STAR_UP) / z, STAR_R / z, z);
    }
    for (const b of g.buildings) {
      if (!b.alive || b.team !== team || !inRect(b.x, b.y, PAD)) continue;
      if (!this.barShown(f, b)) continue;
      const bw = b.w * TILE * 0.8;
      if (relief) cam.pin(this.baseHeight({ t: 4, o: b }));
      upright(b.x, b.cy * TILE, buildingHeight(b) + 8);
      cam.unpin();
      this.drawHp(ctx, b.x - bw / 2, b.cy * TILE - 8 / z, bw, b.hp / b.maxHp, z);
    }
    for (const u of g.units) {
      if (!u.alive || u.house || u.team !== team || !inRect(u.x, u.y, PAD)) continue;
      upright(u.x, u.y, unitLift(u));
      this.drawSupply(ctx, u, sel.has(u.id) || hover === u, z);
    }
  },

  /** Iso, Bildschirmkoordinaten: Brückenbalken, Besatzung der Häuser, Platzierung (in der Bodenebene), Rahmen und Hinweis. */
  isoScreen(f) {
    const { ctx, g, cam, team, dpr, z, v, relief, inRect } = f;
    const PAD = ISO_PAD;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawConquestMarkers(f);
    for (const b of g.bridges ?? []) {
      if (!bridgeBar(b) || !inRect(b.x, b.y, PAD)) continue;
      cam.pin(b.deckH);
      const p = cam.projectUp(b.x, b.y, (34 * Math.max(0.6, z)) / z);
      cam.unpin();
      drawBridgeBar(ctx, p.x, p.y, b);
    }
    for (const h of g.garrisoned ?? []) {
      if (!inRect(h.x, h.y, PAD) || !(h.team === team || f.reveal || g.sees(team, h))) continue;
      if (relief) cam.pin(this.baseHeight({ t: 0, o: h.src }));
      const p = cam.projectUp(h.x, h.y, houseTall(h) + 20); // Plattenbau höher (maptown.js)
      if (h.team === team) this.drawWindows(ctx, h, cam); // Feuerbereich (seit v5.67), mit derselben Höhe wie das Haus
      cam.unpin();
      this.drawGarrison(ctx, p.x, p.y, h);
    }

    if (v.placement) {
      if (relief && Number.isFinite(v.placement.x)) this.groundAt(ctx, v.placement.x, v.placement.y);
      else setIsoGround(ctx, cam, dpr);
      this.drawPlacement(ctx, v.placement, z);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawScreenNotes(f);
  },
};
