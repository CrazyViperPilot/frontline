// Stadt auf der Karte (PRD §15): Straßen, ausgewiesene Zonen, Gebäude, Gebietsgrenzen und im Baumodus das gezogene Rechteck.
// Liest nur game.city (und ren.cityUi, die Stadtleiste). 2D: flach von oben; isometrisch: Boden hier, Gebäude als Stadthäuser
// über drawTownBuilding (render/layers/isoitems.js).
import { cellRect, buildAllowed, growLinked, sizeOf, bigSizeAt, isMega, fitBig, bigCenter, bigSpan, cellsOf, plotCenter } from '../game/city/cells.js';
import { drawBigGround } from './bigbuild.js';
import { BIG_KINDS, bigPlan, partFoot, bigTop, stationBit } from './bigplan.js';
import { worksLift, WORKS_GROUND, WORKS_KINDS } from './works.js';
import { MEGA_TALL } from './cityspec.js';
import { CITY } from '../data/city.js';
import { BALANCE } from '../data/balance.js';
import { KIND_COLOR as CITY_COLORS, KIND_ICON as CITY_ICON, FLAT_KINDS as FLAT_LIST, SUPPLIER_KINDS as SUPPLIERS, KINDS, KIND_ID } from '../data/citykinds.js'; // Register (seit v5.59), nicht mehr aus der UI
import { UNI_LAWNS } from './university.js';
import { townLift } from './townhouses.js';
import { transportOf } from '../game/transport.js';
import { runwaysOf } from '../game/aircraft.js';
import { laneGrid } from '../game/roads.js';
import { groundPattern, patternMatrix, drawCityRails } from './ways.js';
import { railList } from './terrain.js';
import { siteStep, siteTall, siteWall } from './citysite.js';
import { mix, hashXY } from './color.js';

// Grundstücke in der Farbe der Zellenart (wie die Werkzeugleiste): Wohnen grün, Gewerbe blau, Werke erdig, Markt gold, Militär oliv
const LOT = CITY_COLORS;
const LOT_BUILT = Object.fromEntries(Object.entries(LOT).map(([k, c]) => [k, mix(c, '#8b8d84', 0.5)])); // Pflaster unter Gebäuden, getönt
const LOT_BUILT_WINTER = Object.fromEntries(Object.entries(LOT_BUILT).map(([k, c]) => [k, mix(c, '#d8e0e6', 0.72)])); // Winter: schneebedecktes Pflaster ohne grüne Inseln (ART §3)
const LOT_SITE = Object.fromEntries(Object.entries(LOT).map(([k, c]) => [k, mix(c, '#8f7a5c', 0.84)])); // Baustelle: Erde, leicht getönt (seit v5.45)
const LOT_SITE_WINTER = Object.fromEntries(Object.entries(LOT_SITE).map(([k, c]) => [k, mix(c, '#c4ccd4', 0.75)])); // Winter-Baustelle: verschneite Erde
const LOT_WINTER = Object.fromEntries(Object.entries(LOT).map(([k, c]) => [k, mix(c, '#c6d0d9', 0.68)])); // Winter-Rahmen gebauter Grundstücke (außerhalb Baumodus gedämpft)
const FLAT_KINDS = new Set(FLAT_LIST); // sofort fertig, nie Baustelle
// Schilder über den Gebäuden (seit v4.96): Funktionsgebäude groß mit Symbol, Wohnen und Gewerbe klein (privat ⌂ grün, kommerziell ▣ blau)
const SMALL = { res: 1, com: 1 };
// Höhe des Schilds über dem Boden je Gebäudeform (Weltpixel, isometrisch)
const BIG_LIFT = [0, 76, 98, 106]; // Universität je Stufe: über der Kuppel

/** Sichtbare Stadtzellen beider Teams: eigene immer, fremde nur, wo das Gelände erkundet ist. */
function* cells(game, team, known) {
  for (const c of game.city) {
    for (const i of c.list) {
      const k = KINDS[c.kind[i] - 1];
      if (!k) continue;
      const col = i % c.cols;
      const r = cellRect(c, col, (i - col) / c.cols);
      if (c.team !== team && !known(r.x, r.y)) continue;
      // Großbau (seit v5.00): big = 'anchor' für die Mitte, 'part' für die übrigen Zellen; Ruine nach dem Zeitgeber der Mitte
      const p = c.part?.[i];
      const pl = !p && c.plot?.[i];
      const a = p ? p - 1 : pl ? pl - 1 : i;
      const big = p ? (a === i ? 'anchor' : 'part') : pl && a !== i ? 'part' : null;
      const mega = big === 'anchor' && isMega(c, i);
      const size = big === 'anchor' ? bigSizeAt(c, i) : 1;
      const plot = pl && a === i ? { w: c.plotW?.[i] || 1, h: c.plotH?.[i] || 1, style: c.plotStyle?.[i] || 0 } : null;
      // ctr: Mitte des ganzen Gebäudes (Großbau / Megawerk mit gerader Kantenlänge oder zusammengelegtes Rechteck)
      const ctr = big === 'anchor' ? bigCenter(c, i, size) : plot ? plotCenter(c, i) : r;
      yield { c, k, lv: c.level[i], r, i, big, mega, size, plot, ctr, ruin: !c.level[i] && c.timer[a] < 0 };
    }
  }
}

/** Farbvariante (0..2) eines 1 × 1-Gebäudes, fest je Zelle (townhouses.js). */
const variantOf = (i) => ((Math.imul(i ^ 0x5bd1, 2654435761) >>> 16) % 3);

/** Bauart-Stil (0..3) für 1 × 1 Wohnen und Gewerbe, deterministisch gemischt je Zelle (unabhängig von der Farbvariante). */
const styleOf = (c, k, i) => (k === 'res' || k === 'com' ? ((Math.imul((i ^ (c.team * 16777619)) + 0x2c1b3c6d, 2246822519) >>> 20) & 3) : 0);

/** Angaben für town3d.js: Zellenart, Stufe, Teamfarbe, Variante, Stil und ggf. zusammengelegte Größe pw × ph. */
const townObj = (c, k, lv, ctr, i, color, damage, plot) => ({
  x: ctr.x,
  y: ctr.y,
  w: plot ? plot.w * c.cell - 8 : 56,
  h: plot ? plot.h * c.cell - 8 : 56,
  kind: 'town',
  ck: k,
  level: lv,
  pw: plot?.w ?? 1,
  ph: plot?.h ?? 1,
  style: plot ? plot.style : styleOf(c, k, i),
  color,
  variant: variantOf(i),
  damage,
});

/** Fortschritt 0 … 1 einer wachsenden Zelle (Zeitgeber der Zelle bzw. der Mitte eines Großbaus). */
const growOf = (c, i) => Math.max(0, Math.min(1, c.timer[i] / CITY.growTime));

/** Baustelle (Stufe 0, wächst noch; seit v5.45 gemalt in citysite.js): Lage, Größe, Bauabschnitt, Farben. */
const siteObj = (c, k, i, ctr, n) => ({
  x: ctr.x,
  y: ctr.y,
  w: n * c.cell - 8,
  h: n * c.cell - 8,
  kind: 'site',
  ck: k,
  n,
  step: siteStep(growOf(c, i)),
  variant: variantOf(i),
  zone: LOT[k] ?? '#8a8f86',
  wall: siteWall(k, variantOf(i)),
});

/**
 * Ruine (zerstört, wächst nach CITY.ruinTime neu; seit v5.45 als Schutt wie eingestürzte Häuser der Karte): Iso drawRubble mit den
 * Wandfarben eines Wohnhauses, einer Halle oder Fabrik (as), 2D drawWreckRubble staubig mit Mauerecke (wall).
 */
const RUIN_AS = { res: ['house', '#d8cfbd'], com: ['hall', '#b9bec2'] };
const ruinObj = (c, k, i, ctr, n) => {
  const [as, wall] = RUIN_AS[k] ?? ['factory', '#b3aea4'];
  return { x: ctr.x, y: ctr.y, w: n * c.cell - 8, h: n * c.cell - 8, kind: 'cityruin', as, wall, ruin: true, small: false, n, hgt: n > 1 ? 44 : 34, id: (c.team + 1) * 1e6 + i };
};

/** Gebäude als Stadthaus-Objekte { x, y, w, h, kind, … } für die Iso-Ansicht (1 × 1 und zusammengelegte Wohn-/Gewerbegrundstücke: kind 'town'). */
export function cityBuildings(game, team, known, inRect) {
  const out = [];
  for (const { c, k, lv, r, i, big, mega, size, plot, ctr, ruin } of cells(game, team, known)) {
    const pad = big ? (size * c.cell) / 2 : plot ? (Math.max(plot.w, plot.h) * c.cell) / 2 : 0;
    if (FLAT_KINDS.has(k) || big === 'part' || !inRect(ctr.x, ctr.y, pad)) continue;
    if (!lv) {
      // noch nicht fertig: Ruine (Schutt) oder Baustelle (seit v5.45)
      const n = big ? size : 1;
      out.push(ruin ? ruinObj(c, k, i, ctr, n) : siteObj(c, k, i, ctr, n));
      continue;
    }
    const e = c.ents.get(i);
    const color = game.teams[c.team]?.color ?? '#888';
    const damage = e ? 1 - e.hp / e.def.hp : 0;
    if (big && BIG_KINDS.has(k)) {
      // Großbau (seit v5.03): jeder Körper ein eigenes Objekt, damit die Tiefenordnung auch große Anlagen richtig zeigt (bigbuild.js)
      const plan = { k, lv, x: ctr.x, y: ctr.y, size: size * c.cell, color, damage }; // ganze Anlage: die Ansicht 3D zeigt sie einmal (render3d/bigbuild3d.js, Schaden als Stufe)
      bigPlan(k, lv, ctr.x, ctr.y, plan.size, openOf(c, k, i)).bodies.forEach((p, n) => out.push({ ...partFoot(p), kind: 'bigpart', part: p, color, damage: n ? 0 : damage, plan }));
      continue;
    }
    if (big) {
      // Großbau oder Megawerk (4 × 4): ein Objekt über das ganze Quadrat (eigenes 3D-Modell in works3d.js / megaworks3d.js)
      const w = size * c.cell;
      out.push(mega ? { x: ctr.x, y: ctr.y, w, h: w, kind: k, level: lv, mega: true, color, damage } : { x: ctr.x, y: ctr.y, w, h: w, kind: k, level: lv, color, damage });
      continue;
    }
    out.push(townObj(c, k, lv, plot ? ctr : r, i, color, damage, plot));
  }
  return out;
}

/** Viereck auf dem Boden als Pfad (mit Gelände in Bildschirmkoordinaten, sonst in Weltkoordinaten). */
function groundRect(ren, ctx, x0, y0, x1, y1) {
  ctx.beginPath();
  groundPoly(ren, ctx, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
}

/** Vieleck auf dem Boden an den laufenden Pfad anhängen (ohne beginPath). */
function groundPoly(ren, ctx, pts) {
  if (!ren.draping()) {
    pts.forEach(([x, y], n) => (n ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    return;
  }
  const cam = ren.camera;
  pts.forEach(([x, y], n) => {
    const p = cam.worldToScreen(x, y);
    if (n) ctx.lineTo(p.x, p.y);
    else ctx.moveTo(p.x, p.y);
  });
  ctx.closePath();
}

/** Boden der Stadt: Straßen, Grundstücke (blass = nur ausgewiesen) und Pflaster unter Gebäuden. */
export function drawCityGround(ren, ctx, team, known, inRect) {
  const g = ren.game;
  ctx.save();
  if (ren.draping()) ctx.setTransform(ren.dpr, 0, 0, ren.dpr, 0, 0);
  drawClearings(ren, ctx, known);
  for (const { c, k, lv, r, i, ruin, big, size, plot, ctr } of cells(g, team, known)) {
    const pad = big ? (size * c.cell) / 2 + 32 : plot ? (Math.max(plot.w, plot.h) * c.cell) / 2 + 32 : 64;
    if (!inRect(ctr.x, ctr.y, pad)) continue;
    if (ruin) continue; // Ruine: Schutt mit eigenem Boden (seit v5.45: Iso drawRubble, 2D drawWreckRubble), bis die Zelle neu wächst
    if (k === 'runway' || k === 'taxi') continue; // Bahn und Rollfeld danach in einem Zug (drawAirfield, seit v5.37)
    if (k === 'road' || k === 'rail' || big === 'part') continue; // Straßen und Gleise danach in einem Zug (drawRoads, drawCityRailTracks); Großbau/Grundstück zeichnet sein Anker
    if (big) {
      drawBigLot(ren, ctx, c, k, lv, r, ctr, i, size);
      continue;
    }
    const winter = ren.season === 'winter';
    const lotStroke = winter && lv && !ren.cityUi?.open ? LOT_WINTER[k] : LOT[k];
    const x0 = plot ? ctr.x - ctr.w / 2 + 3 : r.x0 + 3;
    const y0 = plot ? ctr.y - ctr.h / 2 + 3 : r.y0 + 3;
    const x1 = plot ? ctr.x + ctr.w / 2 - 3 : r.x1 - 3;
    const y1 = plot ? ctr.y + ctr.h / 2 - 3 : r.y1 - 3;
    if (lv) {
      // weicher Bankett-Saum außen am bebauten Grundstück (ART GEO 3: keine messerscharfe Rechteckkante)
      groundRect(ren, ctx, x0 - 3, y0 - 3, x1 + 3, y1 + 3);
      ctx.fillStyle = winter ? 'rgba(184,192,200,0.34)' : 'rgba(99,86,67,0.32)';
      ctx.fill();
    }
    groundRect(ren, ctx, x0, y0, x1, y1);
    ctx.fillStyle = lv ? (winter ? LOT_BUILT_WINTER[k] : LOT_BUILT[k]) : (winter ? LOT_SITE_WINTER[k] : LOT_SITE[k]); // noch nicht gebaut: Baustelle auf Erde (Bild citysite.js, Balken drawCityBadges)
    ctx.fill();
    ctx.strokeStyle = lotStroke;
    ctx.lineWidth = ren.draping() ? Math.max(2, 4 * ren.camera.zoom) : 5;
    ctx.stroke();
  }
  drawAirfield(ren, ctx, team, known, inRect);
  if (!ren.ways3dShown) drawCityStreets(ren, ctx, team, known); // Ansicht 3D: Straßen und Gleise stehen als Bodenschicht im 3D-Gelände (render3d/ways3d.js)
  if (ren.cityUi?.open) drawLoads(ren, ctx, team, known, inRect); // Baumodus: Auslastung der Straßen
  drawTerritory(ren, ctx, team);
  ctx.restore();
}

// ---- Fliegerhorst am Boden (seit v5.37, Farben und Markierungen wie beim alten Flughafen bis v5.55) ----
const AF = {
  asph: '#3d3f3c', // Bahn
  conc: '#a9a89f', // Rollfeld (Beton)
  rubber2: 'rgba(22,22,22,0.1)',
  rubber: 'rgba(22,22,22,0.22)',
  joint: 'rgba(60,58,50,0.2)',
  white: '#ecebe4',
  yel: '#e3c63a',
  blue: '#4f86ff',
  light: '#fff3c4',
  green: '#57e37f',
  red: '#e0553a',
};
// Ziffern als Striche (x 0…1, y 0…2, y nach unten), wie beim alten Flughafen
const SEG = { a: [0, 0, 1, 0], b: [1, 0, 1, 1], c: [1, 1, 1, 2], d: [0, 2, 1, 2], e: [0, 1, 0, 2], f: [0, 0, 0, 1], g: [0, 1, 1, 1] };
const DIGIT = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };

/**
 * Start-/Landebahnen und Rollfeld (seit v5.37; vorher nur Asphalt mit wenigen Strichen): Bahn in dunklem Asphalt mit Schwellen,
 * Kennziffern (09/27 waagrecht, 18/36 senkrecht), Zielpunkt- und Aufsetzzonenmarken, Gummiabrieb, Rand- und Mittellinie,
 * Randfeuern und grünen Schwellenfeuern; Rollfeld (Werkzeug „Rollfeld“ und Bahnzellen neben dem Bahnstreifen) in Beton mit Fugen,
 * gelber Mittellinie zu den Nachbarfeldern, Haltelinie vor der Bahn, gelbem Rand und blauen Randfeuern. Eine Bahngruppe ohne gültigen
 * Streifen ist rot umrandet. Gleiche Farben in einem Pfad; feine Teile erst ab Zoom 0,55.
 */
function drawAirfield(ren, ctx, team, known, inRect) {
  const g = ren.game;
  const fine = ren.camera.zoom >= 0.55;
  const buckets = new Map(Object.values(AF).map((c) => [c, []]));
  const R = (x0, y0, x1, y1, col) => buckets.get(col).push(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1));
  const RW = KIND_ID.runway;
  const TX = KIND_ID.taxi;
  for (const c of g.city) {
    const S = c.cell;
    const rws = runwaysOf(g, c.team);
    const strip = new Set();
    for (const rw of rws) if (rw.valid) for (const i of rw.cells) strip.add(i);
    const pave = (j) => c.kind[j] === RW || c.kind[j] === TX;
    const ST = KIND_ID.stand;
    // Rollfeld-Nachbarn je Zelle: Mittellinien nur in Rollwegen (höchstens 2 Nachbarn), nicht kreuz und quer über breite Vorfelder
    const nb = (q, r) => {
      let n = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = q + dx;
        const y = r + dy;
        if (x >= 0 && y >= 0 && x < c.cols && y < c.rows && pave(y * c.cols + x)) n++;
      }
      return n;
    };
    for (const i of c.list) {
      if (!pave(i)) continue;
      const q = i % c.cols;
      const r = (i - q) / c.cols;
      const x0 = c.x0 + q * S;
      const y0 = c.y0 + r * S;
      const x = x0 + S / 2;
      const y = y0 + S / 2;
      if (!inRect(x, y, S) || (c.team !== team && !known(x, y))) continue; // eigene Stadt immer, fremde nur erkundet
      if (strip.has(i)) {
        R(x0, y0, x0 + S, y0 + S, AF.asph);
        continue;
      }
      R(x0, y0, x0 + S, y0 + S, AF.conc);
      if (fine) {
        R(x - 0.5, y0, x + 0.5, y0 + S, AF.joint);
        R(x0, y - 0.5, x0 + S, y + 0.5, AF.joint);
      }
      // Nachbarn: Mittellinie hin (vor der Bahn mit Haltelinie), sonst gelber Rand mit blauen Feuern
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nq = q + dx;
        const nr = r + dy;
        const inside = nq >= 0 && nr >= 0 && nq < c.cols && nr < c.rows;
        const j = nr * c.cols + nq;
        const ex = x + (dx * S) / 2; // Mitte der Kante
        const ey = y + (dy * S) / 2;
        if (inside && pave(j)) {
          const lane = nb(q, r) <= 2 || (!strip.has(j) && nb(nq, nr) <= 2);
          if (lane) {
            if (dx) R(x, y - 1.2, ex, y + 1.2, AF.yel);
            else R(x - 1.2, y, x + 1.2, ey, AF.yel);
          }
          if (strip.has(j) && fine) {
            // Haltelinie: zwei durchgezogene und zwei gestrichelte Linien quer zur Rollrichtung
            for (const [o, dash] of [[6, false], [9, false], [14, true], [17, true]]) {
              for (let t = -S / 2 + 4; t < S / 2 - 4; t += dash ? 9 : S) {
                const t1 = dash ? t + 5 : S / 2 - 4;
                if (dx) R(ex - dx * o - 0.8, y + t, ex - dx * o + 0.8, y + t1, AF.yel);
                else R(x + t, ey - dy * o - 0.8, x + t1, ey - dy * o + 0.8, AF.yel);
              }
            }
          }
        } else if (inside && c.kind[j] === ST) {
          // Zufahrt zum Stellplatz: Mittellinie bis zur Kante
          if (dx) R(x, y - 1.2, ex, y + 1.2, AF.yel);
          else R(x - 1.2, y, x + 1.2, ey, AF.yel);
        } else {
          if (dx) R(ex - dx * 4 - 0.8, y0, ex - dx * 4 + 0.8, y0 + S, AF.yel);
          else R(x0, ey - dy * 4 - 0.8, x0 + S, ey - dy * 4 + 0.8, AF.yel);
          if (fine) for (const t of [-S / 4, S / 4]) {
            if (dx) R(ex - dx * 2 - 1.2, y + t - 1.2, ex - dx * 2 + 1.2, y + t + 1.2, AF.blue);
            else R(x + t - 1.2, ey - dy * 2 - 1.2, x + t + 1.2, ey - dy * 2 + 1.2, AF.blue);
          }
        }
      }
    }
    for (const rw of rws) {
      if (c.team !== team && !known(rw.cx, rw.cy)) continue;
      if (!inRect(rw.cx, rw.cy, (rw.len * S) / 2 + S)) continue;
      if (!rw.valid) {
        // ungültig: Umriss der Gruppe rot
        const x0 = c.x0 + rw.gq0 * S + 3;
        const y0 = c.y0 + rw.gr0 * S + 3;
        const x1 = c.x0 + (rw.gq1 + 1) * S - 3;
        const y1 = c.y0 + (rw.gr1 + 1) * S - 3;
        R(x0, y0, x1, y0 + 4, AF.red);
        R(x0, y1 - 4, x1, y1, AF.red);
        R(x0, y0, x0 + 4, y1, AF.red);
        R(x1 - 4, y0, x1, y1, AF.red);
        continue;
      }
      runwayMarks(rw, c, R, fine);
    }
  }
  for (const [col, rs] of buckets) {
    if (!rs.length) continue;
    ctx.beginPath();
    for (let k = 0; k < rs.length; k += 4) groundPoly(ren, ctx, [[rs[k], rs[k + 1]], [rs[k + 2], rs[k + 1]], [rs[k + 2], rs[k + 3]], [rs[k], rs[k + 3]]]);
    ctx.fillStyle = col;
    ctx.fill();
  }
}

/** Markierungen einer gültigen Bahn (örtlich: a längs ab dem Ende, b quer; Maße wie beim alten Flughafen, längs × 2, quer × 3,4). */
function runwayMarks(rw, c, R, fine) {
  const S = c.cell;
  const X = rw.axis === 'x';
  const L = rw.len * S;
  const x0 = c.x0 + rw.q0 * S;
  const y0 = c.y0 + rw.r0 * S;
  const A = 2;
  const B = 3.4;
  // örtliches Rechteck (a0…a1 längs vom Ende d, b0…b1 quer, Seite × d) in Welt
  const put = (d, a0, a1, b0, b1, col) => {
    const p0 = d > 0 ? a0 : L - a0;
    const p1 = d > 0 ? a1 : L - a1;
    const q0 = b0 * d;
    const q1 = b1 * d;
    if (X) R(x0 + p0, rw.cy + q0, x0 + p1, rw.cy + q1, col);
    else R(rw.cx - q0, y0 + p0, rw.cx - q1, y0 + p1, col);
  };
  for (const d of [1, -1]) {
    put(d, 36 * A, 230 * A, -10 * B, 10 * B, AF.rubber2); // Gummiabrieb
    put(d, 46 * A, 170 * A, -6 * B, 6 * B, AF.rubber);
  }
  for (const s of [-1, 1]) put(1, 4, L - 4, s * 15.5 * B - 1.9, s * 15.5 * B + 1.9, AF.white); // Randlinien
  for (let a = 116; a < L - 116 - 30; a += 56) put(1, a, a + 30, -2.6, 2.6, AF.white); // Mittellinie
  for (const d of [1, -1]) {
    for (const k of [-12.5, -9.5, -6.5, -3.5, 3.5, 6.5, 9.5, 12.5]) put(d, 8, 40, k * B - 3.4, k * B + 3.4, AF.white); // Schwelle
    if (L >= 2 * 160 + 40) for (const k of [-7, 7]) put(d, 116, 160, k * B - 5, k * B + 5, AF.white); // Zielpunkt
    if (fine && L >= 2 * 292) {
      [[184, [4.5, 7.5, 10.5]], [228, [4.5, 7.5]], [272, [4.5]]].forEach(([a, ks]) => {
        for (const k of ks) for (const s of [-1, 1]) put(d, a, a + 20, s * k * B - 3, s * k * B + 3, AF.white); // Aufsetzzone
      });
    }
    // Kennziffern (Landerichtung), Fuß zur Schwelle
    const num = X ? (d > 0 ? '09' : '27') : d > 0 ? '18' : '36';
    const SZ = 6 * A;
    const W = 7 * B;
    [...num].forEach((ch, n) => {
      const off = (n ? 5.5 : -5.5) * B;
      for (const sk of DIGIT[ch]) {
        const [gx0, gy0, gx1, gy1] = SEG[sk];
        const a0 = 48 + (2 - gy0) * SZ;
        const a1 = 48 + (2 - gy1) * SZ;
        const b0 = off + (gx0 - 0.5) * W;
        const b1 = off + (gx1 - 0.5) * W;
        const h = 2.2;
        put(d, Math.min(a0, a1) - h, Math.max(a0, a1) + h, Math.min(b0, b1) - h, Math.max(b0, b1) + h, AF.white);
      }
    });
    if (fine) for (let k = -16; k <= 16; k += 4) put(d, 1, 4, k * B - 1.6, k * B + 1.6, AF.green); // Schwellenfeuer
  }
  if (fine) for (let a = 12; a <= L - 12; a += 48) for (const s of [-1, 1]) put(1, a - 1.6, a + 1.6, s * 17.4 * B - 1.6, s * 17.4 * B + 1.6, AF.light); // Randfeuer
}

// Auslastung der Straßen im Baumodus (seit v5.20, AP5): Last / Kapazität je Straßenzelle, grün unter 60 %, gelb unter 100 %, rot ab 100 %.
const LOAD_TINT = ['rgba(70,180,90,0.42)', 'rgba(235,195,40,0.5)', 'rgba(225,60,40,0.58)'];
/**
 * Straßen der eigenen Stadt (Eigenstraßen und Stadtstraßen der Karte) nach Auslastung tönen; nur Zellen mit Last. Die Last kommt aus
 * transportOf (Stand des letzten Schritts). Stadtstraßen der Karte nur, wo erkundet.
 */
function drawLoads(ren, ctx, team, known, inRect) {
  const c = ren.game.city?.[team];
  if (!c) return;
  const tr = transportOf(ren.game, c);
  const S = c.cell;
  for (let m = 0; m < tr.list.length; m++) {
    const i = tr.list[m];
    const L = tr.load[i];
    if (!(L > 0)) continue;
    const col = i % c.cols;
    const r = cellRect(c, col, (i - col) / c.cols);
    if (!inRect(r.x, r.y, S)) continue;
    if (c.kind[i] !== KIND_ID.road && !known(r.x, r.y)) continue;
    const q = L / tr.cap[i];
    groundRect(ren, ctx, r.x0 + 2, r.y0 + 2, r.x1 - 2, r.y1 - 2);
    ctx.fillStyle = LOAD_TINT[q < 0.6 ? 0 : q < 1 ? 1 : 2];
    ctx.fill();
  }
}

/**
 * Grundstück eines Großbaus: ausgewiesen blass mit Fortschritt; gebaut die Universität als Pflaster mit vier Rasenflächen, die
 * anderen (Kraftwerk, Kaserne, Fabrikhalle, Fliegerhorst) mit ihrem Boden aus bigbuild.js (Bahnen, Höfe, Plätze). r: Ankerzelle, m: Mitte.
 */
function drawBigLot(ren, ctx, c, k, lv, r, m, i, size = sizeOf(k)) {
  const h = (size * c.cell) / 2;
  const x0 = m.x - h;
  const y0 = m.y - h;
  const winter = ren.season === 'winter';
  const autumn = ren.season === 'autumn';
  const lotStroke = winter && lv && !ren.cityUi?.open ? LOT_WINTER[k] : LOT[k];
  if (lv) {
    // weicher Erd-/Schneesaum außen am Großbau-Grundstück (ART GEO 3)
    groundRect(ren, ctx, x0, y0, m.x + h, m.y + h);
    ctx.fillStyle = winter ? 'rgba(184,192,200,0.34)' : 'rgba(99,86,67,0.32)';
    ctx.fill();
  }
  if (lv && BIG_KINDS.has(k)) {
    const zl = ren.draping() ? ren.camera.zoom : 1;
    drawBigGround(
      {
        begin: () => ctx.beginPath(),
        rect: (a, b, c2, d) => groundPoly(ren, ctx, [[a, b], [c2, b], [c2, d], [a, d]]),
        poly: (pts) => groundPoly(ren, ctx, pts),
        line: (a, b, c2, d) => groundLine(ren, ctx, a, b, c2, d),
        fill: (color) => {
          ctx.fillStyle = color;
          ctx.fill();
        },
        stroke: (color, w) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = Math.max(0.8, w * zl);
          ctx.stroke();
        },
      },
      bigPlan(k, lv, m.x, m.y, 2 * h, openOf(c, k, i)),
      ren.camera.zoom >= 0.55, // feine Markierungen und Lichter erst ab mittlerem Zoom
      winter,
    );
    groundRect(ren, ctx, x0 + 3, y0 + 3, m.x + h - 3, m.y + h - 3);
    ctx.strokeStyle = lotStroke;
    ctx.lineWidth = ren.draping() ? Math.max(2, 4 * ren.camera.zoom) : 5;
    ctx.stroke();
    return;
  }
  groundRect(ren, ctx, x0 + 3, y0 + 3, m.x + h - 3, m.y + h - 3);
  ctx.fillStyle = lv ? (winter && k === 'uni' ? '#cfd4d9' : WORKS_GROUND[k] ?? '#d3cbb6') : (winter ? LOT_SITE_WINTER[k] : LOT_SITE[k]); // Werke (seit v5.08): Pflaster, Schotter oder Erde je Werk; Baustelle: Erde
  ctx.fill();
  ctx.strokeStyle = lotStroke;
  ctx.lineWidth = ren.draping() ? Math.max(2, 4 * ren.camera.zoom) : 5;
  ctx.stroke();
  if (lv && k !== 'uni') return;
  if (lv) {
    for (const [u0, v0, u1, v1] of UNI_LAWNS) {
      groundRect(ren, ctx, r.x + u0, r.y + v0, r.x + u1, r.y + v1);
      ctx.fillStyle = winter ? '#d8e0e6' : autumn ? '#7d7a4a' : '#6e874e';
      ctx.fill();
      ctx.strokeStyle = winter ? '#c3cdd6' : autumn ? '#8e8956' : '#7b9459';
      ctx.lineWidth = ren.draping() ? Math.max(1, 2 * ren.camera.zoom) : 2;
      ctx.stroke();
    }
    return;
  }
}

// ---------- Gleise und Güterbahnhof (Paket „Import“) ----------

// Richtungen N, E, S, W; Bit je Richtung 1, 2, 4, 8 (wie die Straßennachbarn oben)
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** Anschlüsse eines Gleisfelds (Bits N, E, S, W): Nachbar ist Gleis oder Güterbahnhof; am Kartenrand führt das Gleis hinaus. */
function railArms(c, i) {
  const RL = KIND_ID.rail;
  const ST = KIND_ID.station;
  const col = i % c.cols;
  const row = (i - col) / c.cols;
  let m = 0;
  DIRS.forEach(([dx, dy], k) => {
    const q = col + dx;
    const r = row + dy;
    if (q < 0 || r < 0 || q >= c.cols || r >= c.rows) m |= 1 << k;
    else if (c.kind[r * c.cols + q] === RL || c.kind[r * c.cols + q] === ST) m |= 1 << k;
  });
  return m;
}

/**
 * Gleisanschlüsse des Güterbahnhofs mit Anker a als Bits (bigbuild.js stationBit: Seite und Zelle entlang der Seite). Ein Gleis an der
 * Westseite, untere Zelle, ergibt stationBit(3, 1); so zeichnet das Bild das Gleis an der richtigen Höhe.
 */
export function stationLinks(c, a) {
  const RL = KIND_ID.rail;
  const cells = cellsOf(c, a);
  const inside = new Set(cells);
  const ac = a % c.cols;
  const ar = (a - ac) / c.cols;
  let m = 0;
  for (const j of cells) {
    const col = j % c.cols;
    const row = (j - col) / c.cols;
    DIRS.forEach(([dx, dy], k) => {
      const q = col + dx;
      const r = row + dy;
      if (q < 0 || r < 0 || q >= c.cols || r >= c.rows) return;
      const n = r * c.cols + q;
      if (inside.has(n) || c.kind[n] !== RL) return;
      m |= stationBit(k, k % 2 === 0 ? col - ac : row - ar); // Nord/Süd: Spalte entlang der Seite, Ost/West: Zeile
    });
  }
  return m;
}

/** Bits der Gleisanschlüsse für bigPlan: nur der Güterbahnhof hat welche (0 sonst). */
function openOf(c, k, i) {
  return k === 'station' ? stationLinks(c, i) : 0;
}

/**
 * Stücke eines Gleisfelds (Mitte cx, cy, Zellgröße S): gerade Strecke von der Mitte zu jeder Kante mit Anschluss; Kurve (zwei
 * Seiten im rechten Winkel) als Viertelkreis um die Ecke, aus acht Sehnen; Kreuzung oder Weiche (drei und mehr Seiten) mit
 * Scheibe in der Mitte; Gleisende (eine Seite) mit Prellbock; allein eine Scheibe.
 */
function railCell(out, S, cx, cy, m) {
  const h = S / 2;
  const arms = [0, 1, 2, 3].filter((k) => m & (1 << k));
  if (!arms.length) {
    out.discs.push({ x: cx, y: cy });
    return;
  }
  if (arms.length === 2 && (arms[1] - arms[0]) % 2 === 1) {
    // Kurve: Ecke zwischen den beiden Seiten; Kanten d1, d2 liegen h von der Mitte, die Ecke h von der Mitte in beide
    const d1 = DIRS[arms[0]];
    const d2 = DIRS[arms[1]];
    const ox = cx + (d1[0] + d2[0]) * h;
    const oy = cy + (d1[1] + d2[1]) * h;
    const u1 = [-d2[0], -d2[1]];
    const u2 = [-d1[0], -d1[1]];
    const at = (t) => [ox + h * (u1[0] * Math.cos(t) + u2[0] * Math.sin(t)), oy + h * (u1[1] * Math.cos(t) + u2[1] * Math.sin(t))];
    const N = 8;
    for (let j = 0; j < N; j++) {
      const [x1, y1] = at((j / N) * Math.PI * 0.5);
      const [x2, y2] = at(((j + 1) / N) * Math.PI * 0.5);
      out.rails.push({ x1, y1, x2, y2, pad: 1.5 });
    }
    return;
  }
  for (const k of arms) out.rails.push({ x1: cx, y1: cy, x2: cx + DIRS[k][0] * h, y2: cy + DIRS[k][1] * h });
  if (arms.length >= 3) out.discs.push({ x: cx, y: cy });
  if (arms.length === 1) out.bars.push({ x: cx, y: cy, ux: DIRS[arms[0]][0], uy: DIRS[arms[0]][1] });
}

/** Gleise der sichtbaren Städte (eigene immer, fremde nur, wo erkundet): { rails, discs, bars } in Weltkoordinaten. */
export function cityRailPieces(g, team, known) {
  const out = { rails: [], discs: [], bars: [] };
  const RL = KIND_ID.rail;
  for (const c of g.city ?? []) {
    for (const i of c.list) {
      if (c.kind[i] !== RL) continue;
      const col = i % c.cols;
      const r = cellRect(c, col, (i - col) / c.cols);
      if (c.team !== team && !known(r.x, r.y)) continue;
      railCell(out, c.cell, r.x, r.y, railArms(c, i));
    }
  }
  return out;
}

/** Kennzahl der Gleisstücke (ändert sich, wenn Gleise hinzukommen, fallen oder anders anschließen). */
function railKey(list) {
  let h = list.rails.length * 7 + list.discs.length * 13 + list.bars.length * 17;
  for (const r of list.rails) h = (Math.imul(h, 31) + Math.round(r.x1 * 4) * 3 + Math.round(r.y1 * 4) * 5 + Math.round(r.x2 * 4) * 7 + Math.round(r.y2 * 4) * 11) | 0;
  for (const d of list.discs) h = (Math.imul(h, 37) + Math.round(d.x * 4) + Math.round(d.y * 4) * 3) | 0;
  return String(h);
}

/** Gleise zeichnen (ways.js: wie die Gleise der Karte, dieselben Farben und Maße), nach den Straßen. */
function drawCityRailTracks(ren, ctx, team, known, skip = null) {
  const list = cityRailPieces(ren.game, team, known);
  drawCityRails(ren, ctx, list, railKey(list), ren.season ?? 'summer', skip);
}

/**
 * Straßen und Gleise der Stadt in einem Zug (Reihenfolge wie in drawCityGround). skip (wahlfrei): Ebenen, die nicht gemalt werden
 * (Ansicht 3D baut die Schienen als Körper, render3d/ways3d.js).
 */
export function drawCityStreets(ren, ctx, team, known, skip = null) {
  drawRoads(ren, ctx, team, known, skip);
  drawCityRailTracks(ren, ctx, team, known, skip);
}

/**
 * Stand der Straßen und Gleise der Städte für die Bodenkacheln der Ansicht 3D (render3d/ways3d.js): ruft add(x, y, wert) für jede
 * sichtbare Straßen- und Gleiszelle (eigene immer, fremde nur erkundet) mit dem Mittelpunkt und einer Kennzahl, die sich mit Team, Art
 * und Lage ändert. Liefert die Zahl der Zellen.
 */
export function cityStreetStamp(g, team, known, add) {
  let cells = 0;
  for (const c of g.city ?? []) {
    for (const i of c.list) {
      const k = c.kind[i];
      if (k !== KIND_ID.road && k !== KIND_ID.rail) continue;
      const col = i % c.cols;
      const row = (i - col) / c.cols;
      const x = c.x0 + (col + 0.5) * c.cell;
      const y = c.y0 + (row + 0.5) * c.cell;
      if (c.team !== team && !known(x, y)) continue; // unerkundet: nicht im Bild
      cells++;
      add(x, y, (Math.imul(i + 1, 2654435761) ^ (c.team * 40503 + k * 977)) | 0);
    }
  }
  return cells;
}

/** Straßenzellen der Karte (g.roads: 1 Zone, 3 Stadtstraße; 2 Brücke zeichnet bridge.js): ruft add(x, y) je Zelle. Ändert sich mit g.roads.ver. */
export function mapStreetCells(g, add) {
  const R = g.roads;
  if (!R) return;
  const S = R.cell ?? CITY.cell;
  for (let i = 0; i < R.kind.length; i++) {
    if (!R.kind[i] || R.kind[i] === 2) continue;
    const col = i % R.cols;
    add((col + 0.5) * S, ((i - col) / R.cols + 0.5) * S);
  }
}

// Straßen (v4.97): je Zelle nach den Straßennachbarn Gerade, Kurve, Sackgasse, T-Stück oder Kreuzung. Gehweg an Seiten ohne
// Anschluss, an Kurven als Bogen; weiße Mittellinie (gestrichelt, in Kurven gebogen); Kreuzungen und T-Stücke frei, davor
// Zebrastreifen. Alles als Flächen in Zellkoordinaten; die Pfade für alle Straßen werden nur neu gebaut, wenn sich Straßen,
// Sicht, Drehung, Gelände oder Jahreszeit ändern, sonst je Bild nur die Füllungen der sichtbaren Kacheln (16 × 16 Zellen).
// Seit v5.31 schöner: Asphalt und Gehwegplatten als Muster (ways.js, ab Zoom 0,5), heller Bordstein mit Rinne (Herbst Laub,
// Winter Schneewall), Bordsteinecken und Bögen, Kanaldeckel und Gullys, Bahnübergänge mit Betonplatten über den Schienen.
export const ROAD = { asphalt: '#4e514b', walk: '#9b9a90', mark: 'rgba(240,238,226,0.88)', kerb: 7, line: 2.6 }; // auch die Brücken (bridge.js)
const RN = 1, RE = 2, RS = 4, RW = 8; // Straßennachbarn
const DNE = 16, DSE = 32, DSW = 64, DNW = 128; // Straße auch diagonal (dann keine Gehwegecke)
const ZN = 256, ZE = 512, ZS = 1024, ZW = 2048; // Zebrastreifen an dieser Seite (Nachbar ist Kreuzung oder T-Stück)

// Straßenbild v: { cols, rows, kind } mit kind[i] ≠ 0 für jede sichtbare Straße (eigene, erkundete fremde, Stadtstraßen der Karte)
function isRoad(v, col, row) {
  return col >= 0 && row >= 0 && col < v.cols && row < v.rows && v.kind[row * v.cols + col] !== 0;
}

/** Zahl der Straßennachbarn (4er-Nachbarschaft). */
function degree(v, col, row) {
  return +isRoad(v, col, row - 1) + +isRoad(v, col + 1, row) + +isRoad(v, col, row + 1) + +isRoad(v, col - 1, row);
}

/** Bitmaske einer Straßenzelle im Straßenbild v: Nachbarn (RN, RE, RS, RW), Diagonalen (DNE …) und Zebrastreifen (ZN …). */
function roadMask(v, col, row) {
  let m = 0;
  if (isRoad(v, col, row - 1)) m |= RN;
  if (isRoad(v, col + 1, row)) m |= RE;
  if (isRoad(v, col, row + 1)) m |= RS;
  if (isRoad(v, col - 1, row)) m |= RW;
  if (isRoad(v, col + 1, row - 1)) m |= DNE;
  if (isRoad(v, col + 1, row + 1)) m |= DSE;
  if (isRoad(v, col - 1, row + 1)) m |= DSW;
  if (isRoad(v, col - 1, row - 1)) m |= DNW;
  const n = m & 15;
  if (n === (RN | RS)) {
    if (degree(v, col, row - 1) >= 3) m |= ZN;
    if (degree(v, col, row + 1) >= 3) m |= ZS;
  } else if (n === (RE | RW)) {
    if (degree(v, col + 1, row) >= 3) m |= ZE;
    if (degree(v, col - 1, row) >= 3) m |= ZW;
  }
  return m;
}

// Aktuelle Zelle beim Bauen der Pfade: Ursprung und Kante in Weltkoordinaten; mit Gelände (Q gesetzt) die vier Ecken
// in Pfadkoordinaten (Punkte dazwischen bilinear).
const Q = new Float64Array(8);
let qx = 0;
let qy = 0;
let qS = 64;
let qDrape = false;

/** Punkt (u, v) der aktuellen Zelle (0 … S) an den Pfad anhängen. */
function vtx(ctx, u, v, first) {
  let x = qx + u;
  let y = qy + v;
  if (qDrape) {
    const s = u / qS;
    const t = v / qS;
    const a = (1 - s) * (1 - t);
    const b = s * (1 - t);
    const d = s * t;
    const e = (1 - s) * t;
    x = Q[0] * a + Q[2] * b + Q[4] * d + Q[6] * e;
    y = Q[1] * a + Q[3] * b + Q[5] * d + Q[7] * e;
  }
  if (first) ctx.moveTo(x, y);
  else ctx.lineTo(x, y);
}

// Die Teilpfade der Straßen bleiben offen: fill() schließt sie selbst (Ergebnis gleich), und closePath kostet in einem Pfad mit vielen
// Teilpfaden je Aufruf mehr, je mehr Teilpfade er schon hat (Chromium: 1024 Rechtecke 50 ms mit, 1,4 ms ohne; Paket Wege).
function rectUV(ctx, u0, v0, u1, v1) {
  vtx(ctx, u0, v0, true);
  vtx(ctx, u1, v0);
  vtx(ctx, u1, v1);
  vtx(ctx, u0, v1);
}

/** Kurve nur, wenn die Diagonale zwischen den beiden Anschlüssen keine Straße ist (sonst Ecke eines breiten Bandes, seit v5.38). */
function curveOf(m, S) {
  const n = m & 15;
  const diag = n === (RN | RE) ? DNE : n === (RE | RS) ? DSE : n === (RS | RW) ? DSW : n === (RW | RN) ? DNW : 0;
  return diag && m & diag ? null : curveCorner(n, S);
}

/** Innere Ecke einer Kurve (wo beide Anschlüsse zusammenstoßen) als [u, v, Richtung u, Richtung v], sonst null. */
function curveCorner(n, S) {
  if (n === (RN | RE)) return [S, 0, -1, 1];
  if (n === (RE | RS)) return [S, S, -1, -1];
  if (n === (RS | RW)) return [0, S, 1, -1];
  if (n === (RW | RN)) return [0, 0, 1, 1];
  return null;
}

/** Gehweg: Streifen an Seiten ohne Anschluss, Ecken zwischen zwei Anschlüssen; in Kurven die Außenseite als Bogen. E: Überstand. */
function roadWalk(ctx, m, S, E = 0) {
  const k = ROAD.kerb;
  const n = m & 15;
  const cc = curveOf(m, S);
  if (cc) {
    const [cu, cv, su, sv] = cc;
    const R = S - k;
    const steps = 8;
    for (let j = 0; j <= steps; j++) {
      const a = (j / steps) * Math.PI * 0.5;
      vtx(ctx, cu + su * R * Math.cos(a), cv + sv * R * Math.sin(a), !j);
    }
    vtx(ctx, cu, cv + sv * S);
    vtx(ctx, cu + su * S, cv + sv * S);
    vtx(ctx, cu + su * S, cv);
    const diag = n === (RN | RE) ? DNE : n === (RE | RS) ? DSE : n === (RS | RW) ? DSW : DNW;
    if (!(m & diag)) rectUV(ctx, Math.min(cu, cu + su * k), Math.min(cv, cv + sv * k), Math.max(cu, cu + su * k), Math.max(cv, cv + sv * k));
    return;
  }
  if (!(n & RN)) rectUV(ctx, -E, 0, S + E, k);
  if (!(n & RE)) rectUV(ctx, S - k, -E, S, S + E);
  if (!(n & RS)) rectUV(ctx, -E, S - k, S + E, S);
  if (!(n & RW)) rectUV(ctx, 0, -E, k, S + E);
  if ((n & (RN | RE)) === (RN | RE) && !(m & DNE)) rectUV(ctx, S - k, 0, S, k);
  if ((n & (RE | RS)) === (RE | RS) && !(m & DSE)) rectUV(ctx, S - k, S - k, S, S);
  if ((n & (RS | RW)) === (RS | RW) && !(m & DSW)) rectUV(ctx, 0, S - k, k, S);
  if ((n & (RW | RN)) === (RW | RN) && !(m & DNW)) rectUV(ctx, 0, 0, k, k);
}

/** Zebrastreifen quer über die Fahrbahn an einer Seite (vertical: Straße läuft Nord-Süd). */
function zebra(ctx, S, vertical, near) {
  const k = ROAD.kerb + 2;
  const bars = 6;
  const bw = 4;
  const gap = (S - 2 * k - bars * bw) / (bars - 1);
  const a = near ? 2 : S - 14;
  for (let j = 0; j < bars; j++) {
    const p = k + j * (bw + gap);
    if (vertical) rectUV(ctx, p, a, p + bw, a + 12);
    else rectUV(ctx, a, p, a + 12, p + bw);
  }
}

/** Weiße Markierung: Mittellinie (gerade, Kurve, Sackgasse) und Zebrastreifen vor Kreuzungen. */
function roadMarks(ctx, m, S) {
  const n = m & 15;
  const w = ROAD.line / 2;
  const h = S / 2;
  const cc = curveOf(m, S);
  if (cc) {
    const [cu, cv, su, sv] = cc;
    const L = Math.PI * 0.5 * h;
    for (const [s0, s1] of [[8, 18], [L - 18, L - 8]]) {
      const a0 = s0 / h;
      const a1 = s1 / h;
      for (let j = 0; j <= 3; j++) {
        const a = a0 + ((a1 - a0) * j) / 3;
        vtx(ctx, cu + su * (h + w) * Math.cos(a), cv + sv * (h + w) * Math.sin(a), !j);
      }
      for (let j = 3; j >= 0; j--) {
        const a = a0 + ((a1 - a0) * j) / 3;
        vtx(ctx, cu + su * (h - w) * Math.cos(a), cv + sv * (h - w) * Math.sin(a));
      }
    }
    return;
  }
  // Striche bei 10–22 und 42–54 (Takt 32): über Zellgrenzen gleichmäßig
  const dashV = (v0) => rectUV(ctx, h - w, v0, h + w, v0 + 12);
  const dashU = (u0) => rectUV(ctx, u0, h - w, u0 + 12, h + w);
  if (n === (RN | RS)) {
    if (m & ZN) zebra(ctx, S, true, true);
    else dashV(10);
    if (m & ZS) zebra(ctx, S, true, false);
    else dashV(S - 22);
  } else if (n === (RE | RW)) {
    if (m & ZW) zebra(ctx, S, false, true);
    else dashU(10);
    if (m & ZE) zebra(ctx, S, false, false);
    else dashU(S - 22);
  } else if (n === RN) dashV(10);
  else if (n === RS) dashV(S - 22);
  else if (n === RW) dashU(10);
  else if (n === RE) dashU(S - 22);
}

/**
 * Markierung eines mehrspurigen Bandes (seit v5.38): width Zellen nebeneinander = width Spuren je Richtung. Doppelte durchgezogene
 * Mittellinie in der Mitte des Bandes, gestrichelte Spurlinien dazwischen; vor einer Kreuzung (Nachbar in Fahrtrichtung gehört nicht
 * zum selben Band) Zebrastreifen über den Teil der Fahrbahn in dieser Zelle. Zellkoordinaten u (x), v (y).
 */
function laneMarks(ctx, lg, view, col, row, S) {
  const i = row * view.cols + col;
  const H = lg.dir[i] === 1; // läuft waagrecht
  const w = lg.width[i];
  const k = lg.idx[i];
  const kb = ROAD.kerb;
  const span = w * S - 2 * kb; // Fahrbahn quer
  const nL = 2 * w;
  const lw = span / nL;
  const lh = ROAD.line / 2;
  // quer a (im Band), längs b0…b1 → Rechteck in der Zelle
  const rect = (a0, a1, b0, b1) => {
    const c0 = a0 - k * S;
    const c1 = a1 - k * S;
    if (c1 <= 0 || c0 >= S) return;
    const p0 = Math.max(0, c0);
    const p1 = Math.min(S, c1);
    if (H) rectUV(ctx, b0, p0, b1, p1);
    else rectUV(ctx, p0, b0, p1, b1);
  };
  // Nachbarn längs: gehören sie zum selben Band? sonst (Straße) Kreuzung: Zebrastreifen statt Linien am Rand
  const same = (q, r) => {
    if (q < 0 || r < 0 || q >= view.cols || r >= view.rows) return null;
    const j = r * view.cols + q;
    if (!view.kind[j]) return null;
    return lg.dir[j] === lg.dir[i] && lg.width[j] === w;
  };
  const before = H ? same(col - 1, row) : same(col, row - 1);
  const after = H ? same(col + 1, row) : same(col, row + 1);
  const b0 = before === false ? 16 : 0;
  const b1 = after === false ? S - 16 : S;
  for (let j = 1; j < nL; j++) {
    const a = kb + j * lw;
    if (j === w) {
      rect(a - 3.2 - lh, a - 3.2 + lh, b0, b1); // doppelte Mittellinie
      rect(a + 3.2 - lh, a + 3.2 + lh, b0, b1);
    } else {
      for (const [d0, d1] of [[10, 22], [42, 54]]) if (d0 >= b0 && d1 <= b1) rect(a - lh, a + lh, d0, d1);
    }
  }
  // Zebrastreifen vor der Kreuzung: Balken quer über die Fahrbahn dieser Zelle
  for (const [near, flag] of [[true, before], [false, after]]) {
    if (flag !== false) continue;
    const z0 = near ? 2 : S - 14;
    for (let a = kb + 2; a + 4 <= kb + span - 2; a += 9) rect(a, a + 4, z0, z0 + 12);
  }
}

// ---------- Bordstein, Rinne, Kanaldeckel, Gullys, Bahnübergänge (seit v5.31) ----------

const KW = 1.7; // Bordstein (im Gehweg)
const RAIL_GAUGE = 11.2; // halbe Spurweite, wie ways.js

/** Bordstein und Rinne entlang einer achsparallelen Gehwegkante (u0, v0) – (u1, v1); (nu, nv) zeigt zur Fahrbahn. */
function kerbEdge(kerb, gutter, gw, u0, v0, u1, v1, nu, nv) {
  if (v0 === v1) {
    const a = Math.min(u0, u1);
    const b = Math.max(u0, u1);
    rectUV(kerb, a, Math.min(v0, v0 - nv * KW), b, Math.max(v0, v0 - nv * KW));
    rectUV(gutter, a, Math.min(v0, v0 + nv * gw), b, Math.max(v0, v0 + nv * gw));
  } else {
    const a = Math.min(v0, v1);
    const b = Math.max(v0, v1);
    rectUV(kerb, Math.min(u0, u0 - nu * KW), a, Math.max(u0, u0 - nu * KW), b);
    rectUV(gutter, Math.min(u0, u0 + nu * gw), a, Math.max(u0, u0 + nu * gw), b);
  }
}

/** Viertelring um die Kurvenecke (cu, cv) zwischen den Radien r0 und r1. */
function arcBand(ctx, cu, cv, su, sv, r0, r1) {
  const steps = 8;
  for (let j = 0; j <= steps; j++) {
    const a = (j / steps) * Math.PI * 0.5;
    vtx(ctx, cu + su * r1 * Math.cos(a), cv + sv * r1 * Math.sin(a), !j);
  }
  for (let j = steps; j >= 0; j--) {
    const a = (j / steps) * Math.PI * 0.5;
    vtx(ctx, cu + su * r0 * Math.cos(a), cv + sv * r0 * Math.sin(a));
  }
}

/** Bordstein (heller Streifen an der Gehwegkante) und Rinne (dunkel, im Winter Schneewall) einer Straßenzelle. */
function roadKerb(kerb, gutter, m, S, gw) {
  const k = ROAD.kerb;
  const n = m & 15;
  const cc = curveOf(m, S);
  if (cc) {
    const [cu, cv, su, sv] = cc;
    const R = S - k;
    arcBand(kerb, cu, cv, su, sv, R, R + KW);
    arcBand(gutter, cu, cv, su, sv, R - gw, R);
    const diag = n === (RN | RE) ? DNE : n === (RE | RS) ? DSE : n === (RS | RW) ? DSW : DNW;
    if (!(m & diag)) {
      const eu = cu + su * k;
      const ev = cv + sv * k;
      kerbEdge(kerb, gutter, gw, eu, cv, eu, ev, su, 0);
      kerbEdge(kerb, gutter, gw, cu, ev, eu, ev, 0, sv);
    }
    return;
  }
  const uA = n & RW ? 0 : k;
  const uB = n & RE ? S : S - k;
  const vA = n & RN ? 0 : k;
  const vB = n & RS ? S : S - k;
  if (!(n & RN)) kerbEdge(kerb, gutter, gw, uA, k, uB, k, 0, 1);
  if (!(n & RS)) kerbEdge(kerb, gutter, gw, uA, S - k, uB, S - k, 0, -1);
  if (!(n & RW)) kerbEdge(kerb, gutter, gw, k, vA, k, vB, 1, 0);
  if (!(n & RE)) kerbEdge(kerb, gutter, gw, S - k, vA, S - k, vB, -1, 0);
  // Ecken der Nachbarblöcke, wenn zwei Seiten anschließen und die Diagonale keine Straße ist
  if ((n & (RN | RE)) === (RN | RE) && !(m & DNE)) {
    kerbEdge(kerb, gutter, gw, S - k, 0, S - k, k, -1, 0);
    kerbEdge(kerb, gutter, gw, S - k, k, S, k, 0, 1);
  }
  if ((n & (RE | RS)) === (RE | RS) && !(m & DSE)) {
    kerbEdge(kerb, gutter, gw, S - k, S - k, S - k, S, -1, 0);
    kerbEdge(kerb, gutter, gw, S - k, S - k, S, S - k, 0, -1);
  }
  if ((n & (RS | RW)) === (RS | RW) && !(m & DSW)) {
    kerbEdge(kerb, gutter, gw, k, S - k, k, S, 1, 0);
    kerbEdge(kerb, gutter, gw, 0, S - k, k, S - k, 0, -1);
  }
  if ((n & (RW | RN)) === (RW | RN) && !(m & DNW)) {
    kerbEdge(kerb, gutter, gw, k, 0, k, k, 1, 0);
    kerbEdge(kerb, gutter, gw, 0, k, k, k, 0, 1);
  }
}

/** Kreis (Vieleck) um (u, v) in der aktuellen Zelle. */
function circleUV(ctx, u, v, r) {
  for (let j = 0; j < 10; j++) {
    const a = -(j / 10) * Math.PI * 2;
    vtx(ctx, u + Math.cos(a) * r, v + Math.sin(a) * r, !j);
  }
}

/** Kanaldeckel in der Fahrspur und Gullys an der Rinne, fest je Zelle (nur auf geraden Stücken ohne Zebrastreifen). */
function roadDetail(rim, lid, drain, m, S, col, row) {
  const n = m & 15;
  const vert = n === (RN | RS);
  const hori = n === (RE | RW);
  if (!vert && !hori) return;
  const h = hashXY(col, row);
  if (h % 5 === 0 && !(m & (ZN | ZS | ZE | ZW))) {
    const a = S * (0.3 + ((h >>> 5) % 5) * 0.1);
    const b = S / 2 + ((h >>> 3) % 2 ? 13 : -13);
    const [u, v] = vert ? [b, a] : [a, b];
    circleUV(rim, u, v, 2.6);
    circleUV(lid, u, v, 2.0);
  }
  if (h % 3 === 1) {
    const k = ROAD.kerb;
    const a = S * (0.4 + ((h >>> 7) % 3) * 0.1);
    const near = (h >>> 9) % 2 === 0;
    const q0 = near ? k + 0.3 : S - k - 2.6;
    if (vert) rectUV(drain, q0, a - 1.7, q0 + 2.3, a + 1.7);
    else rectUV(drain, a - 1.7, q0, a + 1.7, q0 + 2.3);
  }
}

/** Bahnübergang: wo ein Gleis die Zelle kreuzt, Betonplatten zwischen den Schienen und die Schienen selbst über der Fahrbahn. */
function railCross(panel, rail, railTop, rails, x0, y0, S) {
  for (const r of rails) {
    const dx = r.x2 - r.x1;
    const dy = r.y2 - r.y1;
    const L = Math.hypot(dx, dy);
    if (L < 1) continue;
    // Strecke des Gleises in der Zelle (Liang-Barsky)
    let t0 = 0;
    let t1 = 1;
    const clip = (p, q) => {
      if (Math.abs(p) < 1e-9) return q >= 0;
      const t = q / p;
      if (p < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
      return true;
    };
    if (!(clip(-dx, r.x1 - x0) && clip(dx, x0 + S - r.x1) && clip(-dy, r.y1 - y0) && clip(dy, y0 + S - r.y1)) || t1 - t0 < 1e-6) continue;
    const ux = dx / L;
    const uy = dy / L;
    const nx = -uy;
    const ny = ux;
    const strip = (ctx, s0, s1, lo, hi) => {
      const pts = [[s0, hi], [s1, hi], [s1, lo], [s0, lo]];
      pts.forEach(([s, o], j) => vtx(ctx, r.x1 + ux * s + nx * o - x0, r.y1 + uy * s + ny * o - y0, !j));
    };
    const s0 = t0 * L;
    const s1 = t1 * L;
    strip(panel, s0, s1, -RAIL_GAUGE - 3.5, RAIL_GAUGE + 3.5);
    for (const side of [-1, 1]) {
      strip(rail, s0, s1, side * RAIL_GAUGE - 1.15, side * RAIL_GAUGE + 1.15);
      strip(railTop, s0, s1, side * RAIL_GAUGE - 0.75, side * RAIL_GAUGE - 0.05);
    }
  }
}

/** Bankett (Erd-/Schneesaum) außen an Gehwegseiten ohne Straßenanschluss (ART GEO 3: weicher Übergang zur Wiese). */
function roadVerge(verge, m, S, E) {
  const vw = 3.5;
  const n = m & 15;
  if (!(n & RN)) rectUV(verge, -E, -vw, S + E, 0.5);
  if (!(n & RS)) rectUV(verge, -E, S - 0.5, S + E, S + vw);
  if (!(n & RW)) rectUV(verge, -vw, -E, 0.5, S + E);
  if (!(n & RE)) rectUV(verge, S - 0.5, -E, S + vw, S + E);
}

/** Abgefahrene Fahrspuren auf geraden Fahrbahnen (ART §3: Asphalt #4e5252 / Fahrspur #434646). */
function roadTracks(tracks, lg, m, S, i) {
  const n = m & 15;
  if (lg.dir[i] && lg.width[i] >= 2 && lg.width[i] <= 6) {
    const H = lg.dir[i] === 1;
    const w = lg.width[i];
    const k = lg.idx[i];
    const kb = ROAD.kerb;
    const span = w * S - 2 * kb;
    const lw = span / (2 * w);
    const rw = 2.6;
    for (let j = 0; j < 2 * w; j++) {
      const mid = kb + (j + 0.5) * lw;
      for (const off of [-lw * 0.22, lw * 0.22]) {
        const c0 = mid + off - rw - k * S;
        const c1 = mid + off + rw - k * S;
        if (c1 <= 0 || c0 >= S) continue;
        const p0 = Math.max(0, c0);
        const p1 = Math.min(S, c1);
        if (H) rectUV(tracks, 0, p0, S, p1);
        else rectUV(tracks, p0, 0, p1, S);
      }
    }
    return;
  }
  const h = S / 2;
  const tw = 2.6;
  const lanes = [-13.5, -6.5, 6.5, 13.5]; // zwei Radspuren je Fahrtrichtung
  if (n === (RN | RS)) {
    for (const o of lanes) rectUV(tracks, h + o - tw, 0, h + o + tw, S);
  } else if (n === (RE | RW)) {
    for (const o of lanes) rectUV(tracks, 0, h + o - tw, S, h + o + tw);
  }
}

// Zwischenspeicher der Straßenpfade (eine Partie, eine Ansicht), in Kacheln zu 16 × 16 Zellen. Ändern sich Straßen oder Sicht, werden nur die
// Kacheln neu gebaut, deren Eingaben sich geändert haben (Paket Wege: ein voller Neuaufbau aller Kartenstraßen kostete 20–30 ms).
const RCHUNK = 16;

/** Leerer Zwischenspeicher der Straßenpfade (drawRoads hat einen; test/wege-gleich.test.js baut eigene). */
export function makeRoadCache() {
  return { key: '', fp: '', game: null, relief: null, chunks: new Map(), win: new Map(), rebuilt: 0, job: null };
}
const cache = makeRoadCache();

const STREET_COL = {
  summer: { verge: 'rgba(99,86,67,0.48)', tracks: 'rgba(34,37,37,0.18)', kerb: '#cbc8be', gutter: 'rgba(24,24,20,0.36)', rim: '#2c2e2b', lid: '#595b56', drain: '#1f211e', panel: '#878883', rail: '#3e4043', railTop: '#d6d9db', mark: ROAD.mark, gw: 1.8 },
  autumn: { verge: 'rgba(91,78,60,0.50)', tracks: 'rgba(34,36,36,0.18)', kerb: '#c3c0b6', gutter: 'rgba(92,52,20,0.46)', rim: '#2c2e2b', lid: '#555752', drain: '#1f211e', panel: '#82837e', rail: '#433f3c', railTop: '#c9c8c4', mark: ROAD.mark, gw: 2.1 },
  winter: { verge: 'rgba(184,190,196,0.52)', tracks: 'rgba(72,78,84,0.20)', kerb: '#edf0f2', gutter: 'rgba(238,242,245,0.95)', rim: '#3a3c3a', lid: '#6c6f6c', drain: '#2b2d2b', panel: '#8f918d', rail: '#3f4144', railTop: '#eef0f2', mark: 'rgba(240,238,226,0.66)', gw: 3.2 },
};
const STREET_ORDER = ['verge', 'asphalt', 'tracks', 'panel', 'gutter', 'walk', 'kerb', 'mark', 'rim', 'lid', 'drain', 'rail', 'railTop'];

/**
 * Alle sichtbaren Straßen (eigene immer, fremde wo erkundet): Asphalt, Gehweg mit Bordstein, Markierung, Kanaldeckel, Gullys und
 * Bahnübergänge, je Ebene ein Pfad je Kachel; gefüllt werden nur die Kacheln im Bild. Flach (2D und Iso ohne Gelände) in
 * Weltkoordinaten unter der Welt-Transformation. Mit Gelände in Koordinaten „Weltpunkt durch die Iso-Drehung bei Zoom 1, minus
 * Geländehöhe“: Bildschirm = Ursprung + Zoom · Punkt, also nur eine Transformation je Bild, solange die Drehung gleich bleibt.
 * Asphalt und Gehwegplatten als Muster (ways.js), ganz weit weg einfarbig.
 */
function drawRoads(ren, ctx, team, known, skip = null) {
  const g = ren.game;
  const cam = ren.camera;
  const drape = ren.draping();
  const z = cam.zoom;
  let ax = 0;
  let ay = 0;
  let u1x = 1;
  let u1y = 0;
  let u2x = 0;
  let u2y = 1;
  if (drape) {
    const o = cam.worldToScreenFlat(0, 0);
    const e1 = cam.worldToScreenFlat(1000, 0);
    const e2 = cam.worldToScreenFlat(0, 1000);
    ax = o.x;
    ay = o.y;
    u1x = (e1.x - o.x) / (1000 * z);
    u1y = (e1.y - o.y) / (1000 * z);
    u2x = (e2.x - o.x) / (1000 * z);
    u2y = (e2.y - o.y) / (1000 * z);
  }
  const season = ren.season ?? 'summer';
  const chunks = roadPaths(cache, g, team, known, drape ? cam.relief : null, u1x, u1y, u2x, u2y, season, BALANCE.roadBuild.budgetMs);
  if (!chunks) return;
  const S = g.roads?.cell ?? CITY.cell;
  const span = RCHUNK * S;
  const R = cam.visibleRect();
  const shown = [];
  for (const c of chunks.values()) {
    const x0 = c.cx * span;
    const y0 = c.cy * span;
    if (x0 > R.x1 + 64 || y0 > R.y1 + 64 || x0 + span < R.x0 - 64 || y0 + span < R.y0 - 64) continue;
    shown.push(c);
  }
  if (!shown.length) return;
  ctx.save();
  if (drape) ctx.setTransform(ren.dpr * z, 0, 0, ren.dpr * z, ren.dpr * ax, ren.dpr * ay);
  const C = STREET_COL[season] ?? STREET_COL.summer;
  const mat = z >= 0.5 ? patternMatrix(drape ? [u1x, u1y, u2x, u2y] : null) : null;
  const fill = (layer) => {
    if (layer === 'asphalt' || layer === 'walk') {
      const pat = mat ? groundPattern(ctx, layer === 'walk' ? 'pavers' : 'asphalt', season) : null;
      if (pat) {
        if (pat.setTransform) pat.setTransform(mat);
        return pat;
      }
      return layer === 'walk' ? (season === 'winter' ? '#c7cbcc' : ROAD.walk) : ROAD.asphalt;
    }
    return C[layer];
  };
  const fine = z >= 0.45; // Kleinteile nur nah genug
  for (const layer of STREET_ORDER) {
    if (skip?.has(layer)) continue;
    if (!fine && (layer === 'tracks' || layer === 'rim' || layer === 'lid' || layer === 'drain' || layer === 'kerb' || layer === 'railTop')) continue;
    ctx.fillStyle = fill(layer);
    for (const c of shown) {
      const p = c.p[layer];
      if (p) ctx.fill(p);
    }
  }
  ctx.restore();
}

/**
 * Straßenbild für den Betrachter `team`: Stadtstraßen der Karte (1 Zone, 2 Brücke), eigene Straßen und fremde, wo erkundet (3).
 * Eine Zelle, die mehrere Arten trägt, zählt einmal.
 */
function roadView(g, team, known) {
  const R = g.roads;
  const S = R?.cell ?? CITY.cell;
  const c0 = g.city?.[0];
  const cols = R?.cols ?? c0.cols;
  const rows = R?.rows ?? c0.rows;
  const kind = R ? R.kind.slice() : new Uint8Array(cols * rows);
  for (const c of g.city ?? []) {
    for (const i of c.list) {
      if (c.kind[i] !== KIND_ID.road || kind[i]) continue;
      const col = i % c.cols;
      if (c.team !== team && !known((col + 0.5) * S, ((i - col) / c.cols + 0.5) * S)) continue;
      kind[i] = 3;
    }
  }
  return { cols, rows, cell: S, kind };
}

/**
 * Pfade der Straßen je Kachel (Map "cx,cy" → { cx, cy, p: { Ebene: Path2D } }) im Zwischenspeicher cache; null ohne sichtbare Straße.
 * Ändert sich nur der Fingerabdruck (Straßenzellen der Städte mit Sichtbarkeit), werden nur Kacheln mit geänderten Eingaben neu gebaut
 * (roadWindow); ändern sich Partie, Gelände, Ansicht, Jahreszeit oder roads.ver (Bagger, Beschuss), werden alle gebaut.
 * relief gesetzt: Pfadkoordinaten mit Gelände, siehe drawRoads. Brücken zeichnet bridge.js.
 * budgetMs (Paket „Rest-Spitzen“): nach einer reinen Änderung der Straßenzellen höchstens so lange je Aufruf bauen (Vorbereitung und jede Kachel
 * sind unteilbar); bis der Rest folgt, bleiben die alten Pfade stehen. Ändern sich Ansicht, Jahreszeit oder Gelände, wird ohne Grenze gebaut
 * (sonst fehlten die Straßen für einige Bilder). Standard: keine Grenze (wie vorher).
 */
export function roadPaths(cache, g, team, known, relief, u1x, u1y, u2x, u2y, season, budgetMs = Infinity) {
  // Fingerabdruck: alle Straßenzellen der Städte mit Sichtbarkeit
  let h = 0;
  let n = g.roads ? 1 : 0;
  for (const c of g.city ?? []) {
    for (const i of c.list) {
      if (c.kind[i] !== KIND_ID.road) continue;
      const col = i % c.cols;
      const vis = c.team === team || known(c.x0 + (col + 0.5) * c.cell, c.y0 + ((i - col) / c.cols + 0.5) * c.cell);
      h = (Math.imul(h, 31) + i * 4 + c.team * 2 + (vis ? 1 : 0)) | 0;
      if (vis) n++;
    }
  }
  if (!n || typeof Path2D === 'undefined') return null;
  // Ansicht, Version der Kartenstraßen (roads.ver, zählt der Bagger hoch) und Jahreszeit
  const view = relief ? `${u1x.toFixed(5)},${u1y.toFixed(5)},${u2x.toFixed(5)},${u2y.toFixed(5)}` : 'flat';
  const key = `${g.roads?.ver ?? 0}|${view}|${season}`;
  let budget = budgetMs;
  if (key !== cache.key || cache.game !== g || cache.relief !== relief) {
    budget = Infinity;
    cache.job = null;
    cache.key = key;
    cache.game = g;
    cache.relief = relief;
    cache.fp = '';
    cache.chunks = new Map();
    cache.win = new Map();
  }
  const fp = `${h}|${n}`;
  if (fp !== cache.fp) {
    cache.fp = fp;
    cache.job = null; // neue Änderung: angefangene Arbeit verwerfen, von vorn mit dem neuen Stand
    cache.job = startRoadJob(g, roadView(g, team, known));
  }
  if (cache.job) stepRoadJob(cache, relief, u1x, u1y, u2x, u2y, season, budget);
  return cache.chunks;
}

/**
 * Eingaben der Kachel (cx, cy) als Bytefolge: Straßenart der Zellen im Umkreis 2 (roadMask liest Nachbarn und deren Nachbarn, degree) und
 * Band-Werte (dir, width, idx) im Umkreis 1 (roadTracks, laneMarks lesen die Zelle und ihre vier Nachbarn). Gleiche Bytes, gleiche Pfade
 * (Gleise, Zellgröße, Jahreszeit, Ansicht gelten für den ganzen Zwischenspeicher).
 */
function roadWindow(v, lg, cx, cy) {
  const c0 = cx * RCHUNK;
  const r0 = cy * RCHUNK;
  const A = RCHUNK + 4; // Umkreis 2
  const B = RCHUNK + 2; // Umkreis 1
  const out = new Uint8Array(A * A + 3 * B * B);
  let o = 0;
  for (let r = r0 - 2; r < r0 + RCHUNK + 2; r++) {
    for (let q = c0 - 2; q < c0 + RCHUNK + 2; q++) out[o++] = q >= 0 && r >= 0 && q < v.cols && r < v.rows ? v.kind[r * v.cols + q] : 0;
  }
  for (const arr of [lg.dir, lg.width, lg.idx]) {
    for (let r = r0 - 1; r < r0 + RCHUNK + 1; r++) {
      for (let q = c0 - 1; q < c0 + RCHUNK + 1; q++) out[o++] = q >= 0 && r >= 0 && q < v.cols && r < v.rows ? arr[r * v.cols + q] : 0;
    }
  }
  return out;
}

function sameBytes(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Arbeit „Kacheln neu bauen“ anlegen: Bänder und Gleise einmal für die ganze Karte (v = roadView), dann Kachel für Kachel (stepRoadJob). */
function startRoadJob(g, v) {
  return { v, lg: null, rails: null, g, nx: Math.ceil(v.cols / RCHUNK), ny: Math.ceil(v.rows / RCHUNK), next: 0 };
}

/**
 * Kacheln des Zwischenspeichers neu bauen, deren Eingaben (roadWindow) sich seit dem letzten Bau geändert haben; weiter, wo die Arbeit
 * stehen blieb. Nach budgetMs (performance.now) aufhören (die Vorbereitung und jede Kachel gehören immer dazu), job bleibt dann gesetzt.
 */
function stepRoadJob(cache, relief, u1x, u1y, u2x, u2y, season, budgetMs) {
  const job = cache.job;
  const t0 = budgetMs === Infinity ? 0 : performance.now();
  const { v } = job;
  if (!job.lg) {
    job.lg = laneGrid(v.cols, v.rows, (i) => v.kind[i] !== 0, 255); // Bänder aus parallelen Straßen (seit v5.38)
    job.rails = railList(job.g.map.town);
    if (budgetMs !== Infinity && performance.now() - t0 >= budgetMs) return;
  }
  const total = job.nx * job.ny;
  while (job.next < total) {
    const cx = job.next % job.nx;
    const cy = Math.floor(job.next / job.nx);
    job.next++;
    const ck = `${cx},${cy}`;
    const win = roadWindow(v, job.lg, cx, cy);
    const old = cache.win.get(ck);
    if (!(old && sameBytes(old, win))) {
      cache.win.set(ck, win);
      const ch = buildChunk(v, job.lg, job.rails, cx, cy, relief, u1x, u1y, u2x, u2y, season);
      if (ch) cache.chunks.set(ck, ch);
      else cache.chunks.delete(ck);
      cache.rebuilt++;
      if (budgetMs !== Infinity && performance.now() - t0 >= budgetMs) break;
    }
  }
  if (job.next >= total) cache.job = null;
}

/** Pfade der Straßen einer Kachel (16 × 16 Zellen) bauen; null ohne Straße. Brücken (kind 2) zeichnet bridge.js. */
function buildChunk(v, lg, rails, cx, cy, relief, u1x, u1y, u2x, u2y, season) {
  qDrape = !!relief;
  const S = v.cell;
  const E = 0.6; // Flächen ragen etwas über die Zelle (keine Nähte zwischen den Kacheln)
  const gw = (STREET_COL[season] ?? STREET_COL.summer).gw;
  let ch = null;
  for (let row = cy * RCHUNK; row < Math.min(v.rows, (cy + 1) * RCHUNK); row++) {
    for (let col = cx * RCHUNK; col < Math.min(v.cols, (cx + 1) * RCHUNK); col++) {
      const i = row * v.cols + col;
      if (!v.kind[i] || v.kind[i] === 2) continue;
      const x0 = col * S;
      const y0 = row * S;
      qx = x0;
      qy = y0;
      qS = S;
      if (relief) {
        const pts = [x0, y0, x0 + S, y0, x0 + S, y0 + S, x0, y0 + S];
        for (let k = 0; k < 8; k += 2) {
          const x = pts[k];
          const y = pts[k + 1];
          Q[k] = x * u1x + y * u2x;
          Q[k + 1] = x * u1y + y * u2y - relief.displayAt(x, y);
        }
      }
      ch ??= { cx, cy, p: {} };
      const P = (name) => (ch.p[name] ??= new Path2D());
      const m = roadMask(v, col, row);
      roadVerge(P('verge'), m, S, E);
      rectUV(P('asphalt'), -E, -E, S + E, S + E);
      roadTracks(P('tracks'), lg, m, S, i);
      roadWalk(P('walk'), m, S, E);
      roadKerb(P('kerb'), P('gutter'), m, S, gw);
      if (lg.dir[i] && lg.width[i] >= 2 && lg.width[i] <= 6) laneMarks(P('mark'), lg, v, col, row, S);
      else roadMarks(P('mark'), m, S);
      roadDetail(P('rim'), P('lid'), P('drain'), m, S, col, row);
      if (rails.length) railCross(P('panel'), P('rail'), P('railTop'), rails, x0, y0, S);
    }
  }
  return ch;
}

/** Kreis auf dem Boden (mit Gelände in Bildschirmkoordinaten). */
function groundDot(ren, ctx, x, y, rad, color) {
  ctx.beginPath();
  if (ren.draping()) {
    const p = ren.camera.worldToScreen(x, y);
    ctx.ellipse(p.x, p.y, rad * ren.camera.zoom, rad * ren.camera.zoom * 0.55, 0, 0, Math.PI * 2);
  } else ctx.arc(x, y, rad, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

/** Baumstümpfe einer Lichtung (Lage in der Zelle 0..1, Radius in Zellen). */
const STUMPS = [[0.28, 0.32, 0.07], [0.7, 0.4, 0.06], [0.42, 0.74, 0.08]];

/** Gefällte Zellen (Räumen, seit v5.13; wo erkundet): Lichtung mit Baumstümpfen über dem Waldboden der Karte. */
function drawClearings(ren, ctx, known) {
  const g = ren.game;
  const c = g.city[0];
  if (!c.felled) return;
  const winter = ren.season === 'winter';
  const autumn = ren.season === 'autumn';
  const clearingCol = winter ? '#d4dce3' : autumn ? '#746c44' : '#586942';
  const cutCol = winter ? '#dde3e9' : '#b08a58';
  const V = ren.camera.visibleRect();
  const S = c.cell;
  for (let r = Math.max(0, Math.floor(V.y0 / S) - 1); r <= Math.min(c.rows - 1, Math.ceil(V.y1 / S) + 1); r++) {
    for (let q = Math.max(0, Math.floor(V.x0 / S) - 1); q <= Math.min(c.cols - 1, Math.ceil(V.x1 / S) + 1); q++) {
      const i = r * c.cols + q;
      if (!c.felled[i] || c.blocked[i] || !known((q + 0.5) * S, (r + 0.5) * S)) continue;
      groundRect(ren, ctx, q * S, r * S, (q + 1) * S, (r + 1) * S);
      ctx.fillStyle = clearingCol;
      ctx.fill();
      if (g.city.some((o) => o.kind[i])) continue; // Grundstück darüber: keine Stümpfe
      for (const [fx, fy, fr] of STUMPS) {
        groundDot(ren, ctx, (q + fx) * S, (r + fy) * S, fr * S, '#5a3d22');
        groundDot(ren, ctx, (q + fx) * S, (r + fy) * S, fr * S * 0.6, cutCol);
      }
    }
  }
}

/** Linie von (x0, y0) nach (x1, y1) auf dem Boden. */
function groundLine(ren, ctx, x0, y0, x1, y1) {
  if (!ren.draping()) {
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    return;
  }
  const a = ren.camera.worldToScreen(x0, y0);
  const b = ren.camera.worldToScreen(x1, y1);
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
}

/**
 * Gebietsgrenzen (eigene immer, fremde wo erkundet) als Linie in Teamfarbe; im Baumodus dazu bebaubare Zellen hell,
 * gesperrte dunkel und das gezogene Rechteck in der Farbe des Werkzeugs.
 */
function drawTerritory(ren, ctx, team) {
  const g = ren.game;
  const ui = ren.cityUi?.open ? ren.cityUi : null;
  const V = ren.camera.visibleRect();
  const z = ren.draping() ? 1 : 1 / ren.camera.zoom;
  for (const c of g.city) {
    const own = c.team === team;
    const S = c.cell;
    const q0 = Math.max(0, Math.floor(V.x0 / S) - 1);
    const q1 = Math.min(c.cols - 1, Math.ceil(V.x1 / S) + 1);
    const r0 = Math.max(0, Math.floor(V.y0 / S) - 1);
    const r1 = Math.min(c.rows - 1, Math.ceil(V.y1 / S) + 1);
    if (ui && own) {
      // Baumodus: gesperrte Zellen dunkel. Ohne Baugebiet (Standard der Tests) nur die Zellen, die canZone sperrt; mit Baugebiet (seit
      // v5.78) auch Zellen außerhalb des Gebiets, unerkundete, Konfliktzone und Nähe zum Feind (buildAllowed, nur lesen)
      for (let r = r0; r <= r1; r++) {
        for (let q = q0; q <= q1; q++) {
          const i = r * c.cols + q;
          if (c.kind[i] || c.mapRoads?.[i] || buildAllowed(g, c, i, ui.tool === 'road' ? 'road' : undefined)) continue; // Stadtstraßen der Karte bleiben hell; mit Werkzeug Straße gilt die Straßenregel (außerhalb des Gebiets erlaubt)
          groundRect(ren, ctx, q * S + 1, r * S + 1, (q + 1) * S - 1, (r + 1) * S - 1);
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.fill();
        }
      }
      if (g.buildRules) {
        // Gebietsgrenze des Baugebiets (seit v5.78): dünne Linie in Teamfarbe am Rand der eigenen Zellen, die Gebäude tragen dürfen
        ctx.beginPath();
        for (let r = r0; r <= r1; r++) {
          for (let q = q0; q <= q1; q++) {
            const i = r * c.cols + q;
            if (!c.claim[i]) continue;
            const x0 = q * S;
            const y0 = r * S;
            const x1 = x0 + S;
            const y1 = y0 + S;
            if (r === 0 || !c.claim[i - c.cols]) groundLine(ren, ctx, x0, y0, x1, y0);
            if (r === c.rows - 1 || !c.claim[i + c.cols]) groundLine(ren, ctx, x0, y1, x1, y1);
            if (q === 0 || !c.claim[i - 1]) groundLine(ren, ctx, x0, y0, x0, y1);
            if (q === c.cols - 1 || !c.claim[i + 1]) groundLine(ren, ctx, x1, y0, x1, y1);
          }
        }
        ctx.strokeStyle = g.teams[c.team].color;
        ctx.lineWidth = 2 * z;
        ctx.stroke();
      }
    }
  }
  const d = ui?.drag ?? ui?.hover; // ohne Ziehen: Vorschau unter dem Mauszeiger (Paket „Pflaster“), dort landet der Bau beim Klick
  if (d && !ui.drag && sizeOf(ui.tool) <= 1) {
    // 1 × 1 unter dem Zeiger: Farbe des Werkzeugs, rot wenn die Zelle belegt oder gesperrt ist (Abriss: nur belegte Zellen)
    const c = g.city[team];
    const S = c.cell;
    const i = d.r1 * c.cols + d.c1;
    const ok = ui.tool === 'erase' ? !!c.kind[i] : !c.kind[i] && !c.mapRoads?.[i] && buildAllowed(g, c, i, ui.tool === 'road' ? 'road' : ui.tool);
    const col = ok ? CITY_COLORS[ui.tool] ?? '#ffffff' : '#e0553a';
    groundRect(ren, ctx, d.c1 * S, d.r1 * S, (d.c1 + 1) * S, (d.r1 + 1) * S);
    ctx.fillStyle = col + '66';
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 2 * z;
    ctx.stroke();
  } else if (d && sizeOf(ui.tool) > 1) {
    // Großbau: Quadrat dort, wo der Befehl es hinsetzen würde (rot, wenn nichts passt)
    const c = g.city[team];
    const S = c.cell;
    const n = sizeOf(ui.tool);
    const a = fitBig(g, c, d.c1, d.r1, ui.tool, undefined, (j) => buildAllowed(g, c, j, ui.tool));
    const q = a >= 0 ? a % c.cols : d.c1;
    const r = a >= 0 ? Math.floor(a / c.cols) : d.r1;
    const [lo, hi] = bigSpan(n);
    const col = a >= 0 ? CITY_COLORS[ui.tool] : '#e0553a';
    groundRect(ren, ctx, (q - lo) * S, (r - lo) * S, (q + hi + 1) * S, (r + hi + 1) * S);
    ctx.fillStyle = col + '88';
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 3 * z;
    ctx.stroke();
  } else if (d) {
    const c = g.city[team];
    const S = c.cell;
    const qa = Math.min(d.c0, d.c1);
    const ra = Math.min(d.r0, d.r1);
    const qb = Math.max(d.c0, d.c1) + 1;
    const rb = Math.max(d.r0, d.r1) + 1;
    groundRect(ren, ctx, qa * S, ra * S, qb * S, rb * S);
    ctx.fillStyle = CITY_COLORS[ui.tool] + '88';
    ctx.fill();
    ctx.strokeStyle = CITY_COLORS[ui.tool];
    ctx.lineWidth = 3 * z;
    ctx.stroke();
  }
}

/** Schild (Kreis oder kleines Quadrat mit Symbol) als Bild, je Symbol und Farbe einmal gezeichnet. */
const badgeCache = new Map();
/** Warnzeichen „kein Weg“ (seit v5.20): großes, fettes rotes X mit weißem Rand, gezeichnet (kein Schriftzeichen, sieht überall gleich aus). */
let warnCache = null;
function warnImage() {
  if (warnCache) return warnCache;
  const S = 64;
  const img = document.createElement('canvas');
  img.width = S;
  img.height = S;
  const g = img.getContext('2d');
  g.lineCap = 'round';
  const cross = () => {
    g.beginPath();
    g.moveTo(12, 12);
    g.lineTo(S - 12, S - 12);
    g.moveTo(S - 12, 12);
    g.lineTo(12, S - 12);
    g.stroke();
  };
  g.strokeStyle = '#ffffff'; // weißer Rand
  g.lineWidth = 20;
  cross();
  g.strokeStyle = '#e01b1b'; // rotes X
  g.lineWidth = 12;
  cross();
  warnCache = img;
  return img;
}

/** Große Schilder mit gezeichnetem Zeichen statt Schriftzeichen (für Stahl und Munition gibt es kein passendes Zeichen). */
const SHAPED_BADGE = new Set(['steel', 'mun']);

/** I-Profil eines Stahlträgers: helle Tiefe nach hinten oben, weiße Stirnfläche (Leinwand 64 × 64). */
function steelBeamIcon(g, color) {
  // Profil 22 breit, 24 hoch, Gurte und Steg 5 dick; Stirnfläche unten links, der Träger läuft nach rechts oben ins Bild
  const face = (ox, oy) => {
    const x0 = 11 + ox;
    const y0 = 25 + oy;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x0 + 22, y0);
    g.lineTo(x0 + 22, y0 + 5);
    g.lineTo(x0 + 13.5, y0 + 5);
    g.lineTo(x0 + 13.5, y0 + 19);
    g.lineTo(x0 + 22, y0 + 19);
    g.lineTo(x0 + 22, y0 + 24);
    g.lineTo(x0, y0 + 24);
    g.lineTo(x0, y0 + 19);
    g.lineTo(x0 + 8.5, y0 + 19);
    g.lineTo(x0 + 8.5, y0 + 5);
    g.lineTo(x0, y0 + 5);
    g.closePath();
  };
  g.fillStyle = '#c3ccd5'; // Tiefe: dasselbe Profil schrittweise nach hinten oben versetzt
  for (let t = 18; t >= 1; t--) {
    face(t, -t * 0.75);
    g.fill();
  }
  face(0, 0);
  g.fillStyle = '#ffffff';
  g.fill();
  g.lineWidth = 1.5;
  g.strokeStyle = color;
  g.stroke();
}

/** Drei Granaten bzw. Patronen nebeneinander: Messinghülse mit Boden, helle Spitze, Führungsring (Leinwand 64 × 64). */
function ammoIcon(g) {
  const round = (cx, base, w, h) => {
    const hw = w / 2;
    const neck = base - h * 0.55; // Übergang Hülse → Geschoss
    g.fillStyle = '#e9b949'; // Hülse
    g.fillRect(cx - hw, neck, w, base - neck);
    g.fillStyle = '#c99a2e'; // Bodenrand
    g.fillRect(cx - hw - 1, base - 3, w + 2, 3);
    g.beginPath(); // Geschoss mit Spitzbogen
    g.moveTo(cx - hw, neck);
    g.lineTo(cx - hw, neck - h * 0.12);
    g.quadraticCurveTo(cx - hw, base - h, cx, base - h);
    g.quadraticCurveTo(cx + hw, base - h, cx + hw, neck - h * 0.12);
    g.lineTo(cx + hw, neck);
    g.closePath();
    g.fillStyle = '#f2f2ee';
    g.fill();
    g.fillStyle = '#b5703a'; // Führungsring
    g.fillRect(cx - hw, neck - 2, w, 2);
    g.lineWidth = 1.2;
    g.strokeStyle = 'rgba(0,0,0,0.45)';
    g.strokeRect(cx - hw, neck, w, base - neck);
  };
  round(20, 50, 9, 28);
  round(44, 50, 9, 28);
  round(32, 53, 11, 38);
}

function badgeImage(icon, color, small) {
  const key = `${icon}|${color}|${small ? 1 : 0}`;
  let img = badgeCache.get(key);
  if (img) return img;
  const S = 64;
  img = document.createElement('canvas');
  img.width = S;
  img.height = S;
  const g = img.getContext('2d');
  g.beginPath();
  if (small) g.roundRect(6, 6, S - 12, S - 12, 12);
  else g.arc(S / 2, S / 2, S / 2 - 4, 0, Math.PI * 2);
  g.fillStyle = color;
  g.fill();
  g.lineWidth = small ? 5 : 6;
  g.strokeStyle = small ? 'rgba(255,255,255,0.85)' : '#ffffff';
  g.stroke();
  g.fillStyle = '#ffffff';
  if (icon === 'res' || icon === 'com') {
    // kleine Zeichen als Formen (Schriftzeichen wären zu dünn): Wohnhaus mit Giebel bzw. Bürohaus mit Fensterreihen
    g.beginPath();
    if (icon === 'res') {
      g.moveTo(32, 13);
      g.lineTo(51, 30);
      g.lineTo(46, 30);
      g.lineTo(46, 50);
      g.lineTo(18, 50);
      g.lineTo(18, 30);
      g.lineTo(13, 30);
      g.closePath();
      g.fill();
      g.fillStyle = color;
      g.fillRect(28, 37, 8, 13); // Tür
    } else {
      g.fillRect(17, 14, 30, 36);
      g.fillStyle = color;
      for (let y = 19; y < 44; y += 9) for (const x of [21, 30, 39]) g.fillRect(x, y, 5, 5); // Fenster
    }
  } else if (icon === 'steel') {
    steelBeamIcon(g, color);
  } else if (icon === 'mun') {
    ammoIcon(g);
  } else {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 34px system-ui, "Segoe UI Symbol", "Noto Color Emoji", "Segoe UI Emoji", sans-serif';
    g.shadowColor = 'rgba(0,0,0,0.45)';
    g.shadowBlur = 3;
    g.fillText(icon, S / 2, S / 2 + 2);
  }
  badgeCache.set(key, img);
  return img;
}

/**
 * Schilder über den Stadtgebäuden (seit v4.96, nach Daniels Wunsch): Funktionsgebäude (Markt, Förderung, Werke, Strom, Uni,
 * Rechenzentrum, Kaserne, Fabrikhalle, Heliport) mit großem Symbol in ihrer Farbe, Wohnen und Gewerbe mit kleinem Zeichen
 * (⌂ grün = privat, ▣ blau = kommerziell). Größe auf dem Bildschirm fast fest, damit man sie auch weit herausgezoomt findet.
 * 2D: Weltkoordinaten (Kontext skaliert); isometrisch: Bildschirmkoordinaten über dem Dach.
 */
export function drawCityBadges(ren, ctx, team, known, inRect, iso) {
  const g = ren.game;
  const cam = ren.camera;
  const z = cam.zoom;
  const big = Math.max(18, Math.min(34, 30 * z));
  const small = Math.max(12, Math.min(22, 19 * z));
  // Baumodus: Warnzeichen (rotes X) an Gebäuden ohne Lieferweg oder Pendlerweg der eigenen Stadt
  const tr = ren.cityUi?.open && g.city[team] ? transportOf(g, g.city[team]) : null;
  const warnImg = tr ? warnImage() : null;
  for (const { c, k, lv, r: cell, i, big: whole, mega, size, plot, ctr, ruin } of cells(g, team, known)) {
    const r = whole || plot ? ctr : cell; // Großbau, Megawerk oder zusammengelegtes Grundstück: Schild über der Mitte
    const pad = whole ? size * c.cell * 0.5 + 64 : plot ? Math.max(plot.w, plot.h) * c.cell * 0.5 + 64 : 64;
    if (!lv && !ruin && c.team === team && !FLAT_KINDS.has(k) && whole !== 'part' && inRect(r.x, r.y, pad)) siteBar(ren, ctx, c, i, r, whole ? size : 1, iso);
    if (k === 'road' || !lv || whole === 'part' || !inRect(r.x, r.y, pad)) continue;
    const sm = !!SMALL[k];
    const img = badgeImage(sm || SHAPED_BADGE.has(k) ? k : CITY_ICON[k], CITY_COLORS[k], sm);
    const px = sm ? small : big;
    let bx;
    let by;
    let bw;
    if (iso) {
      const lift = mega ? (MEGA_TALL[k] ?? 120) + 10 : whole ? (BIG_KINDS.has(k) ? Math.min(150, bigTop(k, lv) * 0.7) + 14 : WORKS_KINDS.includes(k) ? worksLift(k, lv) : BIG_LIFT[lv] ?? 110) : townLift(k, lv, plot?.w ?? 1, plot?.h ?? 1);
      const p = cam.projectUp(r.x, r.y, lift); // mit Perspektive die echte Lage über dem Dach
      bx = p.x - px / 2;
      by = p.y - px;
      bw = px;
    } else {
      bw = px / z;
      bx = r.x - bw / 2;
      by = r.y - bw / 2;
    }
    ctx.drawImage(img, bx, by, bw, bw);
    // Baumodus (seit v5.20, AP5): rotes Warnzeichen oben rechts, wenn ein Lieferweg oder Pendlerweg fehlt
    if (tr && c.team === team && transportWarn(tr, k, i)) {
      const ws = bw * 0.9; // groß: fast so groß wie das Schild
      ctx.drawImage(warnImg, bx + bw - ws * 0.55, by - ws * 0.45, ws, ws);
    }
  }
}

/**
 * Fortschrittsbalken einer eigenen Baustelle (seit v5.45 über dem Bild statt am Boden, wo die Baustelle ihn verdecken würde): dunkle
 * Spur, hell gefüllt nach Fortschritt; ohne Straße daneben ganz rot (wächst nicht).
 */
function siteBar(ren, ctx, c, i, r, n, iso) {
  const at = c.part?.[i] ? c.part[i] - 1 : i; // Großbau: Zeitgeber und Anschluss der Mitte
  const linked = growLinked(c, at);
  const grow = growOf(c, at);
  const f = linked ? grow : 1;
  let x;
  let y;
  let w;
  let h;
  let pad;
  if (iso) {
    const cam = ren.camera;
    const z = cam.zoom;
    w = Math.max(22, Math.min(46, 34 * z)) * (n > 1 ? 1.5 : 1);
    h = Math.max(3, Math.min(6, 4.2 * z));
    const p = cam.projectUp(r.x, r.y, siteTall(n, siteStep(grow)) + 5);
    x = p.x - w / 2;
    y = p.y - h;
    pad = 1;
  } else {
    const z = ren.camera.zoom;
    w = n * c.cell - 30;
    h = Math.max(2.6, 3.2 / z);
    x = r.x - w / 2;
    y = r.y + (n * c.cell) / 2 - 11 - h;
    pad = 0.9 / z;
  }
  ctx.fillStyle = 'rgba(20,20,18,0.72)';
  ctx.fillRect(x - pad, y - pad, w + 2 * pad, h + 2 * pad);
  ctx.fillStyle = linked ? '#e8e2a0' : '#e0553a';
  ctx.fillRect(x, y, w * f, h);
}

/** Arten, die etwas an ein Ziel liefern (Förderung, Werke, Munitionswerk). */
const SUPPLIER_KINDS = new Set(SUPPLIERS);
/** Warnung am Schild: Werk ohne Einfuhrpunkt, Lieferant ohne Lieferweg, Arbeitsstätte ohne erreichbare Wohnung (Pendlerweg fehlt) oder Ausbildungsgebäude ohne Weg zum Lager. */
function transportWarn(tr, k, i) {
  const r = tr.routes.get(i);
  const noRoute = SUPPLIER_KINDS.has(k) && (!r || r.to === null);
  const noHome = tr.commute.has(i) && tr.commute.get(i) === null;
  const noSupply = tr.supply?.has(i) && tr.supply.get(i) === null; // Ausbildung ohne Straßenweg zum Lager (Paket „Straßen“)
  const noImport = tr.imports?.has(i) && tr.imports.get(i) === null; // Werk ohne Einfuhrpunkt (Paket „Import“): es steht still
  return noRoute || noHome || noSupply || noImport;
}
