// 3D-Renderer (Plan „3D mit three.js“, Ansicht „3D“ bzw. ?three=1): Unterklasse von Renderer mit derselben Schnittstelle (render(view),
// resize, setMaxDpr, perf, mood, season, revealAll, cityUi, dpr, canvas). Er besitzt einen THREE.WebGLRenderer auf einer eigenen,
// nicht eingehängten Leinwand. In der Ansicht 3D (camera.iso && camera.three) laufen die Iso-Durchläufe wie bisher (ISO_PASSES),
// einzelne aber ersetzt (isoSwap, layers/passes.js): „Gelände“ malt three (ground3d.js), „Objekte“ ebenfalls (Billboards aus den
// gemalten Bildern, billboards.js, später 3D-Körper). Jedes three-Bild wird an seiner Stelle in die 2D-Leinwand kopiert (wie früher
// der WebGL-Boden aus ground.js), so bleiben Bodenmarken, Nebel, Wetter, Lichtstimmung und Balken in ihrer Reihenfolge unverändert.
// In 2D und Iso zeichnet er genau wie Renderer.
import * as THREE from '../vendor/three/three.module.min.js';
import { Renderer, PIXEL_BUDGET_3D } from '../render/renderer.js';
import { buildTerrain } from '../render/terrain.js';
import { seasonal } from '../render/season.js';
import { setBlitSink } from '../render/spritecache.js';
import { makeWorldRoot, makeIsoCamera, syncIsoCamera, projectWorld, clipDepth } from './camera3d.js';
import { Ground3D } from './ground3d.js';
import { Billboards } from './billboards.js';
import { Units3D } from './units3d.js';
import { Wrecks3D } from './wrecks3d.js';
import { Fog3D } from './fog3d.js';
import { Weather3D, weatherShares } from './weather3d.js';
import { setKitWet, setKitGlow } from './kit3d.js';
import { Lights3D, GLOW, glowOf, nightOf, elevOf, lightSources, flashSources, flashOf } from './lights3d.js';
import { drawMood } from '../render/mood.js';
import { Fx3D, effect3d, shell3d, smoke3d, steam3d, citySmoke3d } from './fx3d.js';
import { drawMine } from '../render/fx.js';
import { bridgeUnder } from '../game/river.js';
import { Sun3D, CATCH } from './sun3d.js';
import { Trees3D } from './trees3d.js';
import { Town3D } from './town3d.js';
import { quarterMask, INNER, _quarter } from '../render/govquarter.js';
import { isMilBuilding } from '../render/milbuild.js';
import { FORT_DIM, worksMask } from '../render/stronghold.js';
import { houseFlagPole } from './mil3d.js';
import { worksSteam } from '../render/works.js';
import { townLift } from '../render/townhouses.js';
import { Wires3D, hasMapTown3d } from './maptown3d.js';
import { mapPylons } from '../render/maptown.js';
import { Nature3D } from './nature3d.js';
import { Props3D } from './props3d.js';
import { Bridge3D } from './bridge3d.js';
import { Ways3D } from './ways3d.js';
import { RELIEF, reliefOf } from '../game/relief.js';
import { propSolids3d, propFlagColor } from '../render/mapprops.js';
import { carLook3d, benchLook3d, baleLook3d } from '../render/props.js';
import { bushLook3d, rockLook3d, animalLook3d } from '../render/nature.js';
import { BALANCE } from '../data/balance.js';
import { treeLook3d } from '../render/nature.js';
import { probePoints, buildTestCubes } from './testscene.js';

const BG = 0x0d110d; // Hintergrund wie der Iso-Boden außerhalb der Karte (layers/isoview.js BG_RGB)

export class Renderer3D extends Renderer {
  /**
   * gl: fertiger THREE.WebGLRenderer (make3D). opts.shadows: Schattenstufe ('off' | 'mid' | 'high', main.js aus prefs.js). opts.cubes: Prüfszene, nur Gelände und Würfel (Boden-, Schatten-, Objekt- und
   * Wetterdurchlauf fallen weg), dazu Kreuze an camera.worldToScreen.
   */
  constructor(canvas, game, camera, team, gl, opts = {}) {
    super(canvas, game, camera, team);
    if (opts.cubes) camera.three = camera.iso; // Prüfszene: gleich in 3D
    this.gl = gl;
    this.three = true; // main.js: dieser Renderer kann die Ansicht 3D
    this.cam3 = makeIsoCamera();
    // Boden: eigene Szene, eigenes Bild (deckend)
    this.groundScene = new THREE.Scene();
    this.groundRoot = makeWorldRoot(); // Kinder in Weltkoordinaten (x, y, Höhe), camera3d.js
    this.groundScene.add(this.groundRoot);
    this.ground3d = new Ground3D(gl);
    this.groundRoot.add(this.ground3d.group);
    this.ways3d = new Ways3D(gl, this.ground3d); // Straßen, Wege, Gleise, Felder, Pflaster als Kacheltexturen auf dem Höhennetz, Schienen als Körper (ways3d.js)
    this.groundRoot.add(this.ways3d.group);
    this.ways3dOn = true; // false: Straßen, Wege, Gleise, Felder und Pflaster wie in Iso gemalt (Prüfskript: Vergleich und Messung)
    this.ways3dShown = false; // isoGround, drawCityGround: gemalte Bodenschicht weglassen, wenn dieses Bild sie in 3D zeigt
    // Objekte: 3D-Körper unter objRoot, Billboards in Clip-Koordinaten; Bild durchsichtig
    this.objScene = new THREE.Scene();
    this.objRoot = makeWorldRoot();
    this.objScene.add(this.objRoot);
    // Sonne mit Schattenkarte und Schattenfänger auf dem Höhennetz des Bodens (sun3d.js); Stufe setzt main.js (setShadows)
    this.sun = new Sun3D(gl, this.objScene, this.objRoot, this.ground3d);
    this.shadow3d = false; // drawUnitIsoAt: gemalte Einheitenschatten weglassen (nur während „Objekte“ mit Schattenkarte)
    this.setShadows(opts.shadows ?? 'off');
    this.billboards = new Billboards(gl);
    this.objScene.add(this.billboards.mesh);
    this.units3d = new Units3D(); // Einheiten als InstancedMesh (units3d.js), gezeigt über unit3d aus drawUnitIsoAt
    this.objRoot.add(this.units3d.group);
    this.unit3d = null; // nur während des Durchlaufs „Objekte“ gesetzt
    this.wrecks3d = new Wrecks3D(); // Fahrzeugwracks als verkohlte Meshes (wrecks3d.js), gezeigt über wreck3d aus isoObjects
    this.objRoot.add(this.wrecks3d.group);
    this.wreck3d = null; // nur während des Durchlaufs „Objekte“ gesetzt
    this.wrecks3dOn = true; // false: Fahrzeugwracks wie in Iso als verkohltes Billboard (Prüfskript: Vergleich und Messung)
    this.trees3d = new Trees3D(); // Bäume als InstancedMesh je Form (trees3d.js), gezeigt über tree3d aus isoObjects
    this.objRoot.add(this.trees3d.group);
    this.tree3d = null; // nur während des Durchlaufs „Objekte“ gesetzt
    this.trees3dOn = true; // false: Bäume wie in Iso als gemalte Billboards (Prüfskript: Vergleich Iso/3D, Messung)
    this.treeShadow3d = false; // isoShadows: gemalte Baumschatten weglassen (3D-Bäume werfen sie selbst)
    this.towns3d = new Town3D(); // Stadthäuser 1 × 1 und Werke als InstancedMesh je Variante (town3d.js), gezeigt über house3d aus drawTownItemIso
    this.objRoot.add(this.towns3d.group);
    this.house3d = null; // nur während des Durchlaufs „Objekte“ gesetzt
    this.towns3dOn = true; // false: Stadthäuser wie in Iso als gemalte Billboards (Prüfskript: Messung vorher/nachher)
    this.works3dOn = true; // false: Werke und Kraftwerk gemalt
    this.big3dOn = true; // false: Großbauten (Kaserne, Fabrikhalle, Lagerhalle, Güterbahnhof, Universität), Regierungsgebäude und -viertel gemalt
    this.hall3d = null; // nur während des Durchlaufs „Objekte“ gesetzt (Regierungsgebäude, gov3d.js)
    this.quarter3d = null; // ebenso (Regierungsviertel)
    this.airbase3dOn = true; // false: Fliegerhorst (Stellplatz, Tower, Kerosintank, Munitionslager; airbase3d.js) gemalt
    this.mil3dOn = true; // false: Militärgebäude (FOB, Mauer, Tor, Mörser, Flugabwehr, Phalanx, Turm, Bohrer, Baustellen) gemalt
    this.mil3d = null; // nur während des Durchlaufs „Objekte“ gesetzt (mil3d.js)
    this.fort3d = null; // ebenso: Ausbauten besetzter Häuser (Sandsäcke, MG-Nest, Draht; stronghold.js), schaltet auch mil3dOn
    this.restbilder3dOn = true; // false: Ausstellungsstücke, Altbau-Hof, Fahne, Rotoren/Nachbrenner, Kühlturm-Dampf und Stadtrauch wie vorher gemalt
    this.flag3d = this.steam3d = this.citySmoke3d = null; // nur während des Durchlaufs „Objekte“ gesetzt
    this.fxExtra = []; // Dampf der Kühltürme und Rauch beschädigter Stadtgebäude für fx3dPass
    this.site3dOn = true; // false: Baustellen der Stadt (site3d.js, alle Größen und Bauabschnitte) gemalt
    this.ruin3dOn = true; // false: Schutt (zerstörte Stadtzellen, eingestürzte Häuser der Kartenstadt, Wracks zerstörter Militärgebäude; rubble3d.js) gemalt
    this.ruin3d = null; // nur während des Durchlaufs „Objekte“ gesetzt: Schutt der Kartenstadt und der Wracks (isoitems.js)
    this.maptown3dOn = true; // false: Kartenstadt (Häuser, Hallen, Fabriken, Mauern, Zug, Bahnhof, Turm, Mast) und Leitungen gemalt
    this.wires3d = new Wires3D(); // Hochspannungsleitung als Linien (maptown3d.js), statt des gemalten Durchlaufs „Leitungen“
    this.objRoot.add(this.wires3d.group);
    this.wires3dShown = false; // drawPowerWires: gemalte Leitungen weglassen, wenn dieses Bild sie in 3D zeigt
    this.nature3d = new Nature3D(); // Büsche, Felsen, Tiere als InstancedMesh je Form (nature3d.js), gezeigt über bush3d, rock3d, animal3d
    this.objRoot.add(this.nature3d.group);
    this.bush3d = this.rock3d = this.animal3d = null; // nur während des Durchlaufs „Objekte“ gesetzt
    this.nature3dOn = true; // false: Büsche, Felsen, Tiere wie in Iso gemalt (Prüfskript: Vergleich und Messung)
    this.natureShadow3d = false; // isoShadows: gemalte Schatten der Büsche und Felsen weglassen (3D wirft sie selbst)
    this.animalShadow2d = false; // isoShadows: Fußschatten der 3D-Tiere gemalt (ohne Schattenkarte)
    this.props3d = new Props3D(); // Props der Karte, Autos, Bänke, Ballen, Kisten als InstancedMesh je Form (props3d.js), gezeigt über prop3d, crate3d
    this.objRoot.add(this.props3d.group);
    this.prop3d = this.crate3d = null; // nur während des Durchlaufs „Objekte“ gesetzt
    this.props3dOn = true; // false: Props wie in Iso gemalt (Prüfskript: Vergleich und Messung)
    this.propShadow3d = false; // isoShadows: gemalte Schatten der Props weglassen (3D wirft sie selbst)
    this.crateShadow2d = false; // isoShadows: Fußschatten der 3D-Kisten gemalt (ohne Schattenkarte)
    this.bridges3d = new Bridge3D(); // Brücken und Furtstangen (bridge3d.js), gezeigt über bridge3d (Brücke) und ford3d (Furtstange)
    this.objRoot.add(this.bridges3d.group);
    this.bridge3d = this.ford3d = null; // nur während des Durchlaufs „Objekte“ gesetzt
    this.bridge3dOn = true; // false: Brücken und Furtstangen gemalt (Prüfskript: Vergleich und Messung)
    this.bridge3dGround = null; // isoGround: null = Brücken gemalt, 'foam' = nur Gischt am Fuß der Stützen (Mesh mit Schattenkarte), 'foam+shadow' = dazu gemalter Schatten
    // Nebel: eigene Szene über allem (ohne Tiefentest), gleiche Geometrie wie der Boden
    this.fogScene = new THREE.Scene();
    this.fogRoot = makeWorldRoot();
    this.fogScene.add(this.fogRoot);
    this.fog3d = new Fog3D(this.ground3d);
    this.fogRoot.add(this.fog3d.group);
    // Effekte: eigene Szene nach „Objekte“, Tiefentest gegen deren Tiefenpuffer (fx3d.js); false: aufrechte Effekte gemalt wie in Iso
    this.fxScene = new THREE.Scene();
    this.fxRoot = makeWorldRoot();
    this.fxScene.add(this.fxRoot);
    this.fx3d = new Fx3D();
    this.fxRoot.add(this.fx3d.mesh);
    this.fx3dOn = true;
    // Wetter: eigene Szene nach „Nebel“, Tiefentest gegen den Tiefenpuffer aus „Objekte“ (weather3d.js); false: Regen, Schnee, Nebel gemalt wie in Iso
    this.weatherScene = new THREE.Scene();
    this.weatherRoot = makeWorldRoot();
    this.weatherScene.add(this.weatherRoot);
    this.weather3d = new Weather3D(this.ground3d.uniforms.uNoise.value);
    this.weatherRoot.add(this.weather3d.group);
    this.weather3dOn = true;
    this.setDetail(opts.detail ?? 'high'); // Detail (3D), Stufe setzt main.js (Pausenmenü)
    // Lichter: eigene Szene nach „Wetter“, additiv über der Lichtstimmung (lights3d.js); false: Fenster nur unter der Stimmung wie bisher
    this.lightsScene = new THREE.Scene();
    this.lightsRoot = makeWorldRoot();
    this.lightsScene.add(this.lightsRoot);
    this.lights3d = new Lights3D(this.fog3d);
    this.sun.light.layers.enable(GLOW); // gleiche Lichter im Lichter-Durchlauf: Baukasten-Programm bleibt dasselbe
    this.lightsRoot.add(this.lights3d.group);
    this.lights3dOn = true;
    this.mood3dOn = true; // false: Sonnenhöhe und Nachtfenster wie ohne Stimmung (Prüfskript: Vergleich Iso/3D)
    this.wet = 0; // Nässe des Bodens und der Dächer dieses Bildes (0 … 1), aus dem Wetter
    this.scratch = null; // 2D-Leinwand für alles, was im Durchlauf „Objekte“ nicht über blit läuft (liegt über den Billboards)
    this.sctx = null;
    this.scratchDirty = false; // in diesem Bild wurde auf die Zwischenleinwand gemalt
    this.scratchPrev = false; // im vorigen Bild wurde auf die Zwischenleinwand gemalt (nur dann clearRect nötig)
    this.scratchX0 = this.scratchY0 = this.scratchX1 = this.scratchY1 = 0; // umschließendes Rechteck dieses Bildes (Gerätepixel)
    this.scratchPX0 = this.scratchPY0 = this.scratchPX1 = this.scratchPY1 = 0; // umschließendes Rechteck des vorigen Bildes
    this.scratchBox = null; // letztes kopiertes Rechteck { x, y, w, h, area } oder null (Prüfung/Messung)
    this.markScratch = null; // nur während objects3d gesetzt (Iso/2D: null)
    this.markScratchFull = null;
    this.onIsoItem = null; // nur während objects3d gesetzt: Fußpunkt (x, y, h) für faules clipDepth
    this._f = null; // Bildwerte für die vorab gebundenen 3D-Hooks in objects3d
    this._relief = null;
    this._season = 'summer';
    this._dpr = 1;
    this._cw = 0;
    this._ch = 0;
    this._curX = 0;
    this._curY = 0;
    this._curH = 0;
    this._curDepthValid = false;
    this._curDepthSet = false;
    // Einmal angelegte Hilfsfunktionen für objects3d (spart ~20 Closures je Bild)
    this._markScratch = (x0, y0, x1, y1) => {
      const dpr = this._dpr;
      const ax = Math.max(0, Math.floor(x0 * dpr) - 2);
      const ay = Math.max(0, Math.floor(y0 * dpr) - 2);
      const bx = Math.min(this._cw, Math.ceil(x1 * dpr) + 2);
      const by = Math.min(this._ch, Math.ceil(y1 * dpr) + 2);
      if (bx <= ax || by <= ay) return;
      if (!this.scratchDirty) {
        this.scratchDirty = true;
        this.scratchX0 = ax;
        this.scratchY0 = ay;
        this.scratchX1 = bx;
        this.scratchY1 = by;
      } else {
        if (ax < this.scratchX0) this.scratchX0 = ax;
        if (ay < this.scratchY0) this.scratchY0 = ay;
        if (bx > this.scratchX1) this.scratchX1 = bx;
        if (by > this.scratchY1) this.scratchY1 = by;
      }
    };
    this._markScratchFull = () => {
      this.scratchDirty = true;
      this.scratchX0 = 0;
      this.scratchY0 = 0;
      this.scratchX1 = this._cw;
      this.scratchY1 = this._ch;
    };
    this._onIsoItem = (o, h) => {
      this._curH = h;
      if (Number.isFinite(o.x) && Number.isFinite(o.y)) {
        this._curX = o.x;
        this._curY = o.y;
        this._curDepthValid = true;
        this._curDepthSet = false;
      }
    };
    this._blitSink = (c, img, x, y, w, h) => {
      if (!this._curDepthSet && this._curDepthValid) {
        this.billboards.item(clipDepth(this.objRoot, this.cam3, this._curX, this._curY, this._curH));
        this._curDepthSet = true;
      }
      if (this.billboards.take(c, img, x, y, w, h)) return true;
      this._markScratchFull();
      return false;
    };
    this._lowest = (x, y, r) => (this._relief ? Math.min(this._relief.displayAt(x - r, y - r), this._relief.displayAt(x + r, y - r), this._relief.displayAt(x - r, y + r), this._relief.displayAt(x + r, y + r)) : 0);
    this._bigLowest = (p) => this._lowest(p.x, p.y, p.size / 2);
    this._tree3d = (t) => this.trees3d.add(treeLook3d(t, this._season), t.x, t.y, this._curH);
    this._unit3d = (f, u, aim, lift) => this.units3d.show(u, this._curH, lift, aim, f.now, this.restbilder3dOn);
    this._wreck3d = (w, fade) => this.wrecks3d.show(w, this._curH, fade);
    this._house3d = (o) => {
      if (o.kind === 'bigpart') return (o.part?.t === 'ab' ? this.airbase3dOn : this.big3dOn) && this.towns3d.add(o, this._bigLowest);
      const on = o.kind === 'town' ? this.towns3dOn : o.kind === 'site' ? this.site3dOn : o.kind === 'cityruin' ? this.ruin3dOn : o.kind === 'uni' ? this.big3dOn : hasMapTown3d(o) ? this.maptown3dOn : this.works3dOn;
      return on && this.towns3d.add(o, this._curH);
    };
    this._ruin3d = (r, burnt, sink = 1) => this.towns3d.add({ kind: 'ruin3d', x: r.x, y: r.y, w: r.w, h: r.h, as: r.kind, hgt: r.hgt, burnt, sink: Math.max(0.05, sink) }, this._curH);
    this._hall3d = (b, color) => this.towns3d.add({ kind: 'cityhall', x: b.x, y: b.y, color }, this._curH);
    this._mil3d = (b, color) => isMilBuilding(b) && this.towns3d.add({ kind: 'mil', x: b.x, y: b.y, b, color }, this._curH);
    this._fort3d = (h) => {
      const mask = worksMask(h);
      return !mask || this.towns3d.add({ kind: 'fort', x: h.x, y: h.y, W: FORT_DIM.q8(h.pw), D: FORT_DIM.q8(h.ph), mask }, this._curH);
    };
    this._flag3d = (h, color, t) => {
      const p = houseFlagPole(h);
      return this.towns3d.add({ kind: 'flag', x: p.x, y: p.y, poleH: p.poleH, yaw: Math.sin(t * 2.6 + (h.id || 0) * 0.7) * 0.18, color }, this._curH);
    };
    this._steam3d = (o) => {
      const base = this._curH;
      for (const [u, v, h, s] of worksSteam(o.kind, o.level)) this.fxExtra.push({ kind: 'steam', x: o.x + u, y: o.y + v, h: base + h, s, seed: (o.x * 13 + o.y * 7 + u) | 0 });
      return true;
    };
    this._citySmoke3d = (o) => {
      const lift = o.kind === 'town' ? townLift(o.ck, o.level) - 6 : 46;
      this.fxExtra.push({ kind: 'citysmoke', x: o.x, y: o.y, h: this._curH + lift, damage: o.damage, seed: (o.x * 17 + o.y * 31) | 0 });
      return true;
    };
    this._quarter3d = (o) => {
      const b = o.b;
      if (this.towns3d.seen.has(b)) return true; // alle Gruppen der Hauptstadt als ein Mesh (Bitmaske der freien Gruppen)
      return this.towns3d.add({ kind: 'quarter', x: b.x, y: b.y, turn: _quarter.turnOf(b), mask: quarterMask(this.game.grid, b), color: this.game.teams[b.team].color, src: b }, () => this._lowest(b.x, b.y, INNER));
    };
    this._bush3d = (b) => this.nature3d.bush(bushLook3d(b, this._season), b.x, b.y, this._curH);
    this._rock3d = (o) => this.nature3d.rock(rockLook3d(o, this._season), o.x, o.y, this._curH);
    this._animal3d = (a, now) => this.nature3d.animal(animalLook3d(a, now), a, this._curH);
    this._prop3d = (t, o) => {
      const season = this._season;
      const h = this._curH;
      if (t === 16) {
        const m = propSolids3d(o, season);
        if (m.S) return this.props3d.add(m, o.x, o.y, h, o.flag ? propFlagColor(this._f.g, o) : null);
        t = m.t; // Prop mit vorhandenem Maler: Auto, Bank, Ballen, Busch, Fels
        o = m.o;
      }
      if (t === 6) return this.props3d.add(carLook3d(o, season), o.x, o.y, h, null, 'car');
      if (t === 7) return this.props3d.add(benchLook3d(o, season), o.x, o.y, h, null, 'bench');
      if (t === 14) return this.props3d.add(baleLook3d(o, season), o.x, o.y, h, null, 'bale');
      if (t === 13) return this.nature3dOn && this.nature3d.bush(bushLook3d(o, season), o.x, o.y, h);
      if (t === 2) return this.nature3dOn && this.nature3d.rock(rockLook3d(o, season), o.x, o.y, h);
      return false;
    };
    this._crate3d = (x, y, s, base) => this.props3d.crate(x, y, s, base, this._curH);
    this._bridge3d = (b) => this.bridges3d.bridge(b, this._season, this._relief);
    this._ford3d = (p) => this.bridges3d.ford(p, RELIEF.water);
    this.cubes = !!opts.cubes;
    this.probes = null; // Prüfpunkte der Würfel (testscene.js), beim ersten 3D-Bild
    const sw = [
      ['Gelände', (r, f) => r.terrain3d(f)],
      ['Objekte', (r, f) => r.objects3d(f)],
      ['Flieger', null], // Luftfahrzeuge zeichnet „Objekte“ mit (Tiefe statt „immer obenauf“)
      ['Effekte', (r, f) => r.fx3dPass(f)],
      ['Nebel', (r, f) => r.fog3dPass(f)],
      ['Wetter', (r, f) => r.weather3dPass(f)],
      ['Lichter', (r, f) => r.lights3dPass(f)],
    ];
    if (this.cubes) for (const n of ['Boden', 'Schatten', 'Objekte', 'Wetter', 'Lichter']) sw.push([n, null]);
    this.swaps = new Map(sw); // Iso-Durchlauf → Ersatz (null = auslassen)
    this.resize();
  }

  /** Schattenstufe 'off' | 'mid' | 'high' (BALANCE.shadows3d), sofort wirksam; Aus: gemalte Schatten wie in Iso. */
  setShadows(level) {
    this.sun.setLevel(level);
  }

  /** Aktuelle Schattenstufe. */
  get shadows() {
    return this.sun.level;
  }

  /** Detailstufe 'low' | 'mid' | 'high' (BALANCE.detail3d): grobe Bäume ab welchem Zoom, Anteil der Wetterteilchen und Rauchschwaden; sofort. */
  setDetail(level) {
    const L = BALANCE.detail3d.levels[level] ?? BALANCE.detail3d.levels.high;
    this.detail = L === BALANCE.detail3d.levels[level] ? level : 'high';
    this.trees3d.lodZoom = L.treeLod;
    this.towns3d.lodZoom = L.buildLod;
    this.weather3d.particles = L.particles;
    this.fx3d.smoke = L.smoke;
  }

  /**
   * Ansicht 3D: Pixeldichte so, dass das Bild höchstens PIXEL_BUDGET_3D Gerätepixel hat (mindestens 1×), in Schritten von 0,05.
   * 2D und Iso: keine weitere Grenze.
   */
  dprLimit(cssW, cssH) {
    if (!(this.camera.iso && this.camera.three)) return Infinity;
    const fit = Math.sqrt(PIXEL_BUDGET_3D / Math.max(1, cssW * cssH));
    return Math.max(1, Math.floor(fit * 20) / 20);
  }

  /** Wie Renderer.resize, dazu die three-Leinwand (gleiche CSS-Größe und Pixeldichte wie die 2D-Leinwand). */
  resize() {
    super.resize();
    if (!this.gl) return; // Aufruf aus dem Konstruktor von Renderer, bevor gl gesetzt ist
    this.gl.setPixelRatio(this.dpr);
    this.gl.setSize(this.cssW, this.cssH, false);
  }

  /**
   * Gelände der Karte: in der Ansicht 3D reicht das Relief ohne den klassischen WebGL-Boden (getGround legt sonst einen zweiten
   * WebGL-Kontext samt eigenem Bodennetz an, den 3D nicht nutzt). In 2D und Iso wie Renderer (Kontext entsteht dort erst beim Wechsel).
   */
  syncRelief() {
    if (this.camera.iso && this.camera.three) {
      this.camera.relief = reliefOf(this.game.map);
      return;
    }
    super.syncRelief();
  }

  /** Ein Bild: 2D und Iso wie Renderer; Ansicht 3D mit den Ersatz-Durchläufen (swaps). */
  render(view = null) {
    const on = this.camera.iso && this.camera.three;
    if (on !== this.budgetOn) {
      this.budgetOn = on; // Wechsel 2D/Iso ↔ 3D: Pixelbudget (dprLimit) neu anwenden
      this.resize();
    }
    this.isoSwap = on ? this.swaps : null;
    this.treeShadow3d = on && this.trees3dOn && this.sun.on && !this.cubes;
    this.natureShadow3d = on && this.nature3dOn && this.sun.on && !this.cubes;
    this.animalShadow2d = on && this.nature3dOn && !this.sun.on && !this.cubes;
    this.propShadow3d = on && this.props3dOn && this.sun.on && !this.cubes;
    this.crateShadow2d = on && this.props3dOn && !this.sun.on && !this.cubes;
    this.bridge3dGround = on && this.bridge3dOn && !this.cubes ? (this.sun.on ? 'foam' : 'foam+shadow') : null; // Brücken und Furtstangen: Mesh im Durchlauf „Objekte“ (nur mit Relief, isoGround und isoItems prüfen es)
    this.wet = on && this.weather3dOn && !this.cubes ? weatherShares(this.game.weather).wet : 0;
    setKitWet(this.wet);
    this.frame3d = false; // Kamera für dieses Bild noch nicht gesetzt
    this.wires3dShown = false;
    this.ways3dShown = false; // setzt terrain3d, wenn die Bodenschicht in diesem Bild aus three kommt
    super.render(view); // gleicht auch Relief und Größe ab
    if (on && this.cubes) this.markProbes();
  }

  /**
   * Lichtrichtung: in der Ansicht 3D mit der Sonnenhöhe der Lichtstimmung (BALANCE.lights3d.elev: morgens und abends flacher, längere
   * Schatten); sonst wie Renderer (relief.js). Gleiche Himmelsrichtung, also gleiche Seite hell wie gemalt.
   */
  lightVec() {
    const v = super.lightVec();
    const e = this.camera.three && this.camera.iso && this.mood3dOn && !this.cubes ? elevOf(this.mood) : null;
    if (e === null || Math.abs(e - v[2]) < 1e-9) return v;
    const k = Math.sqrt(1 - e * e) / Math.hypot(v[0], v[1]);
    return [v[0] * k, v[1] * k, e];
  }

  /** Nachtanteil der Fenster dieses Bildes (0 … 1, kit3d uNight) aus der Lichtstimmung. */
  get night3d() {
    if (!this.mood3dOn) return this.mood === 'night' ? 1 : 0;
    return nightOf(this.mood);
  }

  /** Altbau-Hof (render/maptown.js drawHouseYard): ohne gemalten Schlagschatten, wenn das Haus ein Mesh ist und seinen Schatten selbst wirft. */
  get houseYard3d() {
    return this.camera.iso && this.camera.three && this.maptown3dOn && !this.cubes;
  }

  /** three-Kamera einmal je Bild aus Camera setzen. */
  sync3d() {
    if (this.frame3d) return;
    syncIsoCamera(this.cam3, this.camera);
    this.groundRoot.updateMatrixWorld();
    this.objRoot.updateMatrixWorld();
    this.fogRoot.updateMatrixWorld();
    this.frame3d = true;
  }

  /** three-Bild an seine Stelle in die 2D-Leinwand kopieren (gleiche Größe in Gerätepixeln). */
  copy3d(ctx) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.gl.domElement, 0, 0);
  }

  /** Durchlauf „Gelände“: Höhennetz in three (ground3d.js); ohne Relief das flache Bodenbild wie bisher. */
  terrain3d(f) {
    const { relief } = f;
    if (!relief) return this.isoTerrain(f);
    this.sync3d();
    if (!this.terrainGL) this.terrainGL = seasonal(buildTerrain(f.g.map, 'gl'), this.season);
    this.ground3d.update(relief, this.terrainGL, this.lightVec(), f.now / 1000, this.season === 'winter' ? 1 : 0, this.cam3, this.mood, this.wet); // Wasser: Blick und Stimmung; Nässe bei Regen
    this.ways3dShown = this.ways3dOn && !this.cubes;
    this.ways3d.group.visible = this.ways3dShown;
    if (this.ways3dShown) this.ways3d.update(this, f); // Kacheln im Bild nachmalen (nur bei Änderung), Schienen
    if (this.cubes) this.syncCubes();
    this.gl.setClearColor(BG, 1);
    this.gl.render(this.groundScene, this.cam3);
    this.copy3d(f.ctx);
  }

  /**
   * Durchlauf „Objekte“: die Objekte nach Tiefe wie isoObjects, aber jedes gemalte Bild (blit) wird ein Billboard mit der Tiefe
   * seines Fußpunkts. Was nicht über blit läuft, landet in einer eigenen 2D-Leinwand und kommt danach obenauf.
   */
  objects3d(f) {
    this.sync3d();
    const ctx = f.ctx;
    const { width: cw, height: ch } = this.canvas;
    const sc = (this.scratch ??= document.createElement('canvas'));
    if (sc.width !== cw || sc.height !== ch) {
      sc.width = cw;
      sc.height = ch;
      this.scratchPrev = false; // Größenänderung leert die Leinwand bereits
    }
    const sctx = (this.sctx ??= sc.getContext('2d'));
    if (this.scratchPrev) {
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.clearRect(this.scratchPX0, this.scratchPY0, this.scratchPX1 - this.scratchPX0, this.scratchPY1 - this.scratchPY0);
    }
    this.scratchDirty = false;
    this._f = f;
    this._relief = f.relief;
    this._season = this.season;
    this._dpr = f.dpr;
    this._cw = cw;
    this._ch = ch;
    this._curDepthValid = false;
    this._curDepthSet = false;
    const bb = this.billboards;
    bb.begin(cw, ch);
    setBlitSink(this._blitSink);
    f.ctx = sctx;
    const cam = this.camera;
    const relief = f.relief;
    const light = this.lightVec();
    this.units3d.begin(light);
    this.wrecks3d.begin(light);
    const sun = this.sun.on && !this.cubes;
    this.shadow3d = sun;
    this.trees3d.begin(light, this.season, cam.zoom);
    const season = this.season;
    this.tree3d = this.trees3dOn ? this._tree3d : null;
    this.fxExtra.length = 0;
    this.unit3d = this._unit3d;
    this.wreck3d = this.wrecks3dOn ? this._wreck3d : null;
    // Stadthäuser: Sonne, Schnee, Nacht und Schattenstärke wie Boden und Schattenfänger; Höhe wie das Billboard (baseHeight)
    this.towns3d.begin({ light, snow: season === 'winter' ? 1 : 0, night: this.night3d, shade: BALANCE.shadows3d.opacity[this.mood ?? 'none'] ?? BALANCE.shadows3d.opacity.none }, cam.zoom);
    // Großbauten (bigbuild3d.js, gov3d.js): eine Anlage aus vielen Objekten der Tiefenliste steht einmal, auf der tiefsten Ecke ihres Quadrats
    this.house3d = this._house3d;
    // Schutt (rubble3d.js): eingestürzte Häuser der Kartenstadt und Wracks zerstörter Militärgebäude; sink 0 … 1 = Streckung der Höhe (Wrack sinkt am Ende ein)
    this.ruin3d = this.ruin3dOn ? this._ruin3d : null;
    this.hall3d = this.big3dOn ? this._hall3d : null;
    this.mil3d = this.mil3dOn ? this._mil3d : null;
    this.fort3d = this.mil3dOn ? this._fort3d : null;
    this.flag3d = this.mil3dOn && this.restbilder3dOn ? this._flag3d : null;
    this.steam3d = this.fx3dOn && this.restbilder3dOn && relief ? this._steam3d : null;
    this.citySmoke3d = this.fx3dOn && this.restbilder3dOn && relief ? this._citySmoke3d : null;
    this.quarter3d = this.big3dOn ? this._quarter3d : null;
    // Hochspannungsleitung (feste Karten): Linien von Mast zu Mast mit dem Gelände am Mast, gezeichnet mit den Objekten (Tiefentest)
    const net = this.maptown3dOn ? mapPylons(this.game.map) : null;
    this.wires3dShown = !!net?.size && !this.cubes;
    this.wires3d.mesh.visible = false;
    if (this.wires3dShown) this.wires3d.update(net, (x, y) => (relief ? relief.displayAt(x, y) : 0), (x, y) => f.inRect(x, y, 700));
    // Büsche, Felsen, Tiere (nature3d.js): Höhe wie das Billboard
    this.nature3d.begin(light, season);
    if (this.nature3dOn) {
      this.bush3d = this._bush3d;
      this.rock3d = this._rock3d;
      this.animal3d = this._animal3d;
    }
    // Props (props3d.js): Höhe wie das Billboard; Auto, Bank, Ballen, Kisten und Props der Karte; Busch und Fels der Karte über nature3d
    this.props3d.begin(light);
    if (this.props3dOn) {
      this.prop3d = this._prop3d;
      this.crate3d = this._crate3d;
    }
    // Brücken und Furtstangen (bridge3d.js): Brücke auf Fahrbahnhöhe über dem Wasser, Furtstange im Wasser
    this.bridges3d.begin(light);
    if (this.bridge3dGround && relief) {
      this.bridge3d = this._bridge3d;
      this.ford3d = this._ford3d;
    }
    this.onIsoItem = this._onIsoItem;
    this.markScratch = this._markScratch;
    this.markScratchFull = this._markScratchFull;
    try {
      this.isoObjects(f, f.items);
      // Luftfahrzeuge (sonst Durchlauf „Flieger“): Mesh mit eigener Tiefe, Schatten und Rotoren wie bisher
      for (const u of f.air ?? []) {
        this._onIsoItem(u, relief ? relief.displayAt(u.x, u.y) : 0);
        this.drawUnitIsoAt(f, u);
      }
    } finally {
      setBlitSink(null);
      this.onIsoItem = null;
      this.markScratch = null;
      this.markScratchFull = null;
      this._f = null;
      this._relief = null;
      this.unit3d = null;
      this.wreck3d = null;
      this.tree3d = null;
      this.house3d = this.hall3d = this.quarter3d = this.mil3d = this.fort3d = this.ruin3d = null;
      this.flag3d = this.steam3d = this.citySmoke3d = null;
      this.bush3d = this.rock3d = this.animal3d = null;
      this.prop3d = this.crate3d = null;
      this.bridge3d = this.ford3d = null;
      this.shadow3d = false;
      f.ctx = ctx;
    }
    this.units3d.end();
    this.wrecks3d.end();
    this.trees3d.end();
    this.towns3d.end();
    this.nature3d.end();
    this.props3d.end();
    this.bridges3d.end();
    bb.end();
    const gl = this.gl;
    gl.setClearColor(0x000000, 0);
    if (sun) {
      // 1. Schattenkarte und Schattenfänger (Ebene CATCH), 2. Tiefe löschen, 3. Objekte (Ebene 0) wie ohne Schatten
      this.sun.setMood(this.mood);
      this.sun.update(this.cam3, light, relief);
      gl.shadowMap.needsUpdate = true;
      this.cam3.layers.set(CATCH);
      gl.render(this.objScene, this.cam3);
      this.cam3.layers.set(0);
      gl.autoClear = false;
      gl.clearDepth();
      try {
        gl.render(this.objScene, this.cam3);
      } finally {
        gl.autoClear = true;
      }
    } else gl.render(this.objScene, this.cam3);
    this.copy3d(ctx);
    if (this.scratchDirty) {
      const sx = this.scratchX0;
      const sy = this.scratchY0;
      const sw = this.scratchX1 - sx;
      const sh = this.scratchY1 - sy;
      ctx.drawImage(sc, sx, sy, sw, sh, sx, sy, sw, sh);
      this.scratchPrev = true;
      this.scratchPX0 = sx;
      this.scratchPY0 = sy;
      this.scratchPX1 = this.scratchX1;
      this.scratchPY1 = this.scratchY1;
      this.scratchBox = { x: sx, y: sy, w: sw, h: sh, area: sw * sh };
    } else {
      this.scratchPrev = false;
      this.scratchBox = null;
    }
  }

  /** Durchlauf „Nebel“: Kriegsnebel auf dem Höhennetz in three (fog3d.js); ohne Relief wie bisher. */
  fog3dPass(f) {
    if (f.reveal) return;
    if (!f.relief) return this.isoFog(f);
    this.sync3d();
    this.fog3d.update(this.fogData(f.g.fog[f.team]), f.now / 1000);
    // nur Farbe löschen: die Tiefe aus „Objekte“ braucht das Wetter danach (Nebel selbst testet keine Tiefe)
    const gl = this.gl;
    gl.setClearColor(0x000000, 0);
    gl.autoClear = false;
    gl.clear(true, false, false);
    try {
      gl.render(this.fogScene, this.cam3);
    } finally {
      gl.autoClear = true;
    }
    this.copy3d(f.ctx);
  }

  /**
   * Durchlauf „Wetter“: Regen, Schnee und Nebelbänke als Teilchen in three (weather3d.js) mit Tiefentest gegen „Objekte“, dazu der
   * gemalte Schleier (eine Fläche) und die Lichtstimmung. Ohne Relief oder mit weather3dOn = false wie in Iso (drawSky).
   */
  weather3dPass(f) {
    if (!this.weather3dOn || !f.relief) return this.drawSky(f);
    const { ctx, dpr } = f;
    const cam = this.camera;
    const sh = this.weather3d.update(cam, f.relief, f.g.weather, f.now / 1000, dpr);
    if (sh.rain + sh.snow + sh.fog > 0.01) {
      this.sync3d();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const veil = (rgb, a) => {
        ctx.fillStyle = `rgba(${rgb},${Math.min(1, a).toFixed(3)})`;
        ctx.fillRect(0, 0, this.cssW, this.cssH);
      };
      if (sh.rain > 0.01) veil('22,32,48', 0.2 * sh.rain); // trübes Licht unter den Wolken
      if (sh.snow > 0.01) veil('218,227,238', 0.12 * sh.snow);
      if (sh.fog > 0.01) veil('198,206,208', 0.1 * sh.fog);
      this.weatherRoot.updateMatrixWorld();
      const gl = this.gl;
      gl.setClearColor(0x000000, 0);
      gl.autoClear = false;
      gl.clear(true, false, false); // Tiefe aus „Objekte“ bleibt: Gebäude, Einheiten und Bäume davor verdecken
      try {
        gl.render(this.weatherScene, this.cam3);
      } finally {
        gl.autoClear = true;
      }
      this.copy3d(ctx);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawMood(ctx, this.mood, this.cssW, this.cssH); // Lichtstimmung (mood.js), wie drawSky
  }

  /**
   * Durchlauf „Lichter“ (nach „Wetter“, also über der Lichtstimmung): leuchtende Fenster und Lampen der Gebäude (Ebene GLOW, Baukasten
   * mit setKitGlow, Tiefentest gegen „Objekte“), Lichtflecken der Laternen und Häuser, Maske aus dem Kriegsnebel; additiv („lighter“)
   * in die 2D-Leinwand. Fenster und Laternen nur bei Stimmungen mit glow (Abend, Nacht); Mündungsfeuer (flashSources) bei jeder
   * Stimmung, tags schwächer (BALANCE.lights3d.flash.mood). Nur mit Relief.
   */
  lights3dPass(f) {
    if (!this.lights3dOn || !f.relief) return;
    const k = glowOf(this.mood);
    const cam = this.camera;
    const c = cam.screenToWorldFlat(this.cssW / 2, this.cssH / 2); // Bildmitte (Lichtflecken nach Abstand gekürzt)
    // Mündungsfeuer: auch tags (schwächer), daher läuft der Durchlauf auch ohne glow, sobald geschossen wird
    const fk = flashOf(this.mood);
    const flashes = fk > 0 ? flashSources(f.g.effects, (x, y, t) => t === f.team || f.seen(x, y), c.x, c.y) : [];
    this.flashCount = flashes.length; // Prüfskript: Zahl der Mündungslichter im Bild
    if (!(k > 0) && !flashes.length) return;
    this.sync3d();
    const relief = f.relief;
    const has3d = (o) => (o.kind === 'town' ? this.towns3dOn : this.maptown3dOn && hasMapTown3d(o));
    const list = k > 0 ? lightSources(f.items, c.x, c.y, has3d) : [];
    for (const p of flashes) p.mul = fk;
    this.lights3d.update(flashes.concat(list), k, (x, y) => relief.displayAt(x, y), !f.reveal); // Mündungsfeuer zuerst (Platz im Puffer)
    this.lightsRoot.updateMatrixWorld();
    const gl = this.gl;
    gl.setClearColor(0x000000, 0);
    gl.autoClear = false;
    gl.clear(true, false, false); // Tiefe aus „Objekte“ bleibt
    try {
      if (k > 0) {
        setKitGlow(BALANCE.lights3d.windows * k, BALANCE.lights3d.windowColor);
        this.cam3.layers.set(GLOW);
        gl.render(this.objScene, this.cam3); // Schattenkarte nicht neu (autoUpdate aus)
        this.cam3.layers.set(0);
        setKitGlow(0);
      }
      gl.render(this.lightsScene, this.cam3);
    } finally {
      setKitGlow(0);
      this.cam3.layers.set(0);
      gl.autoClear = true;
    }
    const ctx = f.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    this.copy3d(ctx);
    ctx.restore();
  }

  /**
   * Durchlauf „Effekte“: Bodenteile gemalt (Zielringe, Feuerschein, Druckringe), dann Feuerbälle, Leuchtspuren, Granaten, Rauch und
   * Feuer als Teilchen in three (fx3d.js) über dem Bild, verdeckt von dem, was in „Objekte“ davor steht (Tiefenpuffer bleibt stehen);
   * danach Minen und Wegziel gemalt. Ohne Relief oder mit fx3dOn = false wie in Iso.
   */
  fx3dPass(f) {
    if (!this.fx3dOn || !f.relief) return this.isoEffects(f);
    this.sync3d();
    const g = this.game;
    const relief = f.relief;
    const ground = (x, y) => {
      const br = g.bridges?.length ? bridgeUnder(g, x, y) : null; // auf einer Brücke: ihre Fahrbahn (wie screenAt)
      return br ? br.deckH : relief.displayAt(x, y);
    };
    const { shells, ups } = this.isoFxGround(f);
    const smokes = this.isoSmokes(f);
    const fx = this.fx3d;
    this.fxRoot.updateMatrixWorld();
    fx.begin(this.cam3, this.fxRoot, this.camera.zoom, f.dpr, this.lightVec());
    for (const p of shells) shell3d(fx, p, ground);
    for (const e of ups) effect3d(fx, e, ground);
    const t = f.now / 1000;
    for (const q of smokes) smoke3d(fx, q, t, ground);
    for (const q of this.fxExtra) (q.kind === 'steam' ? steam3d : citySmoke3d)(fx, q, t);
    fx.end();
    const box = fx.rect(this.camera.viewW, this.camera.viewH, f.dpr);
    if (box) {
      // nur Farbe löschen: die Tiefe aus „Objekte“ verdeckt Effekte hinter Häusern, Einheiten und Bäumen
      const gl = this.gl;
      gl.setClearColor(0x000000, 0);
      gl.autoClear = false;
      gl.clear(true, false, false);
      try {
        gl.render(this.fxScene, this.cam3);
      } finally {
        gl.autoClear = true;
      }
      // nur das Rechteck der Teilchen kopieren (meist ein kleiner Teil des Bildes)
      f.ctx.setTransform(1, 0, 0, 1, 0, 0);
      f.ctx.drawImage(gl.domElement, box.x, box.y, box.w, box.h, box.x, box.y, box.w, box.h);
    }
    const { ctx, cam, dpr, z } = f;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const q of smokes) {
      if (!q.mine) continue;
      const p = cam.worldToScreen(q.x, q.y);
      drawMine(ctx, p.x, p.y - cam.heightPx(q.lift), z * 0.6);
    }
    this.isoMoveMark(f);
  }

  /** Würfel einmal bauen, sobald das Relief bekannt ist (syncRelief im ersten Bild). */
  syncCubes() {
    if (this.probes) return;
    const relief = this.camera.relief;
    this.probes = probePoints(this.game, this.team);
    this.groundRoot.add(buildTestCubes(this.probes, (x, y) => (relief ? relief.displayAt(x, y) : 0)));
  }

  /** Prüfszene: kleines Kreuz in der 2D-Leinwand an camera.worldToScreen jedes Würfelfußes (muss auf der Würfelmitte unten sitzen). */
  markProbes() {
    if (!this.probes) return;
    const { ctx, dpr, camera } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.strokeStyle = '#ff2050';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const p of this.probes) {
      const s = camera.worldToScreen(p.x, p.y);
      ctx.moveTo(s.x - 6, s.y);
      ctx.lineTo(s.x + 6, s.y);
      ctx.moveTo(s.x, s.y - 6);
      ctx.lineTo(s.x, s.y + 6);
    }
    ctx.stroke();
  }

  /** Partie beendet: WebGL-Kontext und Grafikspeicher freigeben. */
  dispose() {
    this.ground3d.dispose();
    this.fx3d.dispose();
    this.billboards.dispose();
    this.units3d.dispose();
    this.wrecks3d.dispose();
    this.trees3d.dispose();
    this.towns3d.dispose();
    this.nature3d.dispose();
    this.props3d.dispose();
    this.bridges3d.dispose();
    this.ways3d.dispose();
    this.fog3d.dispose();
    this.weather3d.dispose();
    this.lights3d.dispose();
    this.sun.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }

  /**
   * Prüfung (tools/smoke-3d.mjs): je Würfel Bildlage über three (Vector3.project) und über camera.worldToScreen, Abweichung d in px.
   * Setzt die three-Kamera aus dem aktuellen Stand von Camera.
   */
  probe() {
    if (!this.probes) return [];
    syncIsoCamera(this.cam3, this.camera);
    return this.probes.map((p) => {
      const a = projectWorld(this.groundRoot, this.cam3, this.camera, p.x, p.y, p.h);
      const b = this.camera.worldToScreen(p.x, p.y);
      return { name: p.name, x: p.x, y: p.y, h: p.h, three: a, cam: b, d: Math.hypot(a.x - b.x, a.y - b.y) };
    });
  }
}

/** 3D-Renderer bauen (eigene, nicht eingehängte Leinwand). Ohne WebGL (oder bei einem Fehler) null: main.js zeichnet dann klassisch. */
export function make3D(canvas, game, camera, team, opts = {}) {
  try {
    // ohne Kantenglättung: wie der alte WebGL-Boden; MSAA kostete im Software-WebGL das Doppelte, bei Pixeldichte 2 kaum sichtbar
    const gl = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    return new Renderer3D(canvas, game, camera, team, gl, opts);
  } catch (e) {
    console.warn('3D nicht verfügbar, zeichne klassisch:', e?.message ?? e);
    return null;
  }
}
