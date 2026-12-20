// 3D-Renderer (Plan „3D mit three.js“, Zwei-Leinwände-Komposition), die einzige Darstellung des Spiels und des Editors: Unterklasse
// von Renderer mit derselben Schnittstelle (render(view), resize, setMaxDpr, perf, mood, season, revealAll, cityUi, dpr, canvas).
// Die WebGL-Leinwand (gl.domElement) liegt direkt im DOM hinter der durchsichtigen 2D-Oberflächenleinwand: Gelände, Bodenmarken-Quad,
// Schattenfänger, Objekte, Effekte, Nebel, Wetter, Lichtstimmung und Lichter laufen rein auf der GPU ohne WebGL → Canvas2D-Kopien;
// auf der 2D-Leinwand darüber bleiben nur Schilder, Balken, Minen, Wegziel, Ziehrahmen und Anzeigen. Karten ohne Höhengelände bekommen
// ein flaches (Relief ohne Höhen).
import * as THREE from '../vendor/three/three.module.min.js';
import { Renderer, PIXEL_BUDGET_3D } from '../render/renderer.js';
import { buildTerrain, parkDeco } from '../render/terrain.js';
import { seasonal } from '../render/season.js';
import { MOODS } from '../render/mood.js';
import { setBlitSink } from '../render/spritecache.js';
import { makeWorldRoot, makeIsoCamera, makePerspCamera, syncIsoCamera, shakeOffset, projectWorld, clipDepth } from './camera3d.js';
import { Ground3D } from './ground3d.js';
import { Tracks3D } from './tracks3d.js';
import { Billboards } from './billboards.js';
import { Units3D } from './units3d.js';
import { setGlossFrame, setPointLights, glossLift, glossLiftParts } from './shade3d.js';
import { Wrecks3D } from './wrecks3d.js';
import { Fog3D } from './fog3d.js';
import { Weather3D, weatherShares } from './weather3d.js';
import { setKitWet, setKitGlow, setKitWear } from './kit3d.js';
import { Lights3D, GLOW, glowOf, nightOf, elevOf, lightSources, flashSources, fireSources, selectCombatLights, flashOf } from './lights3d.js';
import { Screen3D } from './screen3d.js';
import { Post3D } from './post3d.js';
import { Fx3D, aftermath3d, effect3d, shell3d, missile3d, MISSILE_TRAIL, smoke3d, steam3d, megaSmoke3d, megaSpark3d, citySmoke3d, isWaterImpact, fordVehicles, fordWake3d, ruinBurstsFromEvents, pruneRuinBursts, ruinBursts3d, collapseShakeEvents, stage3Buildings, stage3Fire3d, trailVehicles, vehicleDust3d } from './fx3d.js';
import { megaWorksFx } from './megaworks3d.js';
import { drawMine } from '../render/fx.js';
import { bridgeUnder } from '../game/river.js';
import { Sun3D, CATCH } from './sun3d.js';
import { Trees3D } from './trees3d.js';
import { Town3D } from './town3d.js';
import { isCapital, quarterMask, INNER, _quarter } from '../render/govquarter.js';
import { isMilBuilding, milVariant } from '../render/milspec.js';
import { DamageWatch, scanDamage, hpDamage, damageStage } from './damage3d.js';
import { FORT_DIM, worksMask } from '../render/stronghold.js';
import { houseFlagPole } from './mil3d.js';
import { worksSteam } from '../render/works.js';
import { townLift } from '../render/townhouses.js';
import { Wires3D, hasMapTown3d } from './maptown3d.js';
import { mapPylons, houseYardTrees } from '../render/maptown.js';
import { Nature3D } from './nature3d.js';
import { Grass3D } from './grass3d.js';
import { Props3D } from './props3d.js';
import { Bridge3D } from './bridge3d.js';
import { Ways3D } from './ways3d.js';
import { Outline3D } from './outline3d.js';
import { RELIEF, Relief, reliefOf } from '../game/relief.js';
import { Camera, HEIGHT_SCALE } from '../render/camera.js';
import { treeGone } from '../game/city/clearing.js';
import { propLooks, propSolids3d, propFlagColor } from '../render/mapprops.js';
import { carLook3d, benchLook3d, baleLook3d } from '../render/props.js';
import { christmasDeco, snowmanLook3d, giftLook3d, xmasTreeLook3d } from '../render/christmas.js';
import { fieldBales } from '../render/fields.js';
import { cityBuildings } from '../render/citylayer.js';
import { WORKS_KINDS } from '../render/cityspec.js';
import { showUnit } from '../render/bigplan.js';
import { siteStep } from '../render/citysite.js';
import { ISO_PAD, TILE } from '../render/layers/consts.js';
import { CITY } from '../data/city.js';
import { bushLook3d, rockLook3d, animalLook3d, treeLook3d } from '../render/nature.js';
import { BALANCE } from '../data/balance.js';
import { probePoints, buildTestCubes } from './testscene.js';

const FLAT = new WeakMap(); // Karte ohne Höhengelände → flaches Relief (einmal je Karte)

const BG = 0x0d110d; // Hintergrund wie der Iso-Boden außerhalb der Karte (layers/isoview.js BG_RGB)
// Perspektive: Bodenmarken-Leinwand höchstens so viele Bildflächen groß (sonst gröber gemalt) und Rand in CSS-Pixeln
const DECAL_AREA = 2.6;
const DECAL_PAD = 4;
export const STATIC_CACHE_MARGIN = 384; // Puffer-Rand um den sichtbaren Ausschnitt (Welt-px) für statische Instanzen

const mixH = (h, v) => (Math.imul(h ^ (v | 0), 16777619) >>> 0);

/** Prüfwert für geräumte Bäume/Stadtzellen und Baumlisten im Puffer-Ausschnitt (erkennt Fällen, Ausweisen, Editor). */
function clearStamp(g, rect) {
  let h = 2166136261 >>> 0;
  h = mixH(h, g.map.trees?.length ?? 0);
  h = mixH(h, g.map.town?.trees?.length ?? 0);
  h = mixH(h, g.map.town?.parks?.length ?? 0);
  const c0 = g.city?.[0];
  if (c0) {
    const felled = c0.felled;
    if (felled) {
      const cell = c0.cell;
      const q0 = Math.max(0, Math.floor((rect.x0 - ISO_PAD) / cell));
      const q1 = Math.min(c0.cols - 1, Math.floor((rect.x1 + ISO_PAD) / cell));
      const r0 = Math.max(0, Math.floor((rect.y0 - ISO_PAD) / cell));
      const r1 = Math.min(c0.rows - 1, Math.floor((rect.y1 + ISO_PAD) / cell));
      for (let r = r0; r <= r1; r++) {
        const row = r * c0.cols;
        for (let q = q0; q <= q1; q++) if (felled[row + q]) h = mixH(h, row + q + 1);
      }
    }
    for (let ci = 0; ci < g.city.length; ci++) {
      const o = g.city[ci];
      const list = o.list;
      h = mixH(h, list.length);
      for (let k = 0; k < list.length; k++) {
        const i = list[k];
        h = mixH(h, (i << 5) | (o.kind[i] & 31));
      }
    }
  }
  return h;
}

/** Prüfwert der erkundeten Nebelzellen im Puffer-Ausschnitt (bleibt gleich, wenn Einheiten im Erkundeten fahren). */
function fogExploredStamp(g, team, reveal, rect) {
  if (reveal) return 1;
  const fog = g.fog?.[team];
  if (!fog?.explored) return 0;
  const exp = fog.explored;
  const cell = fog.cell;
  const q0 = Math.max(0, Math.floor((rect.x0 - ISO_PAD) / cell));
  const q1 = Math.min(fog.cols - 1, Math.floor((rect.x1 + ISO_PAD) / cell));
  const r0 = Math.max(0, Math.floor((rect.y0 - ISO_PAD) / cell));
  const r1 = Math.min(fog.rows - 1, Math.floor((rect.y1 + ISO_PAD) / cell));
  let h = 2166136261 >>> 0;
  for (let r = r0; r <= r1; r++) {
    const row = r * fog.cols;
    for (let q = q0; q <= q1; q++) if (exp[row + q]) h = mixH(h, row + q + 1);
  }
  return h;
}

/** Prüfwert der Props (propVersion, gesehener Stand im Nebel, Fahnenbesitzer der Eroberung, Autos/Felder). */
function propStamp(g, team, reveal) {
  let h = 2166136261 >>> 0;
  h = mixH(h, g.propVersion ?? 0);
  h = mixH(h, !reveal && team >= 0 ? (g.propSeenV?.[team] ?? -1) : -2);
  h = mixH(h, g.map.props?.length ?? 0);
  h = mixH(h, g.map.town?.cars?.length ?? 0);
  h = mixH(h, g.map.town?.fields?.length ?? 0);
  const flags = g.conquest?.flags;
  if (flags) for (let i = 0; i < flags.length; i++) h = mixH(h, flags[i].owner + 2);
  return h;
}

/** Prüfwert der Stadtstufen für Hofbäume der Großbauten (bigpart-Bäume). */
function cityTreesStamp(g, fogStamp) {
  let h = mixH(2166136261 >>> 0, fogStamp);
  const cities = g.city;
  if (!cities) return h;
  for (let ci = 0; ci < cities.length; ci++) {
    const c = cities[ci];
    const list = c.list;
    for (let k = 0; k < list.length; k++) {
      const i = list[k];
      const lv = c.level[i];
      if (lv) h = mixH(h, (i << 8) | ((c.kind[i] & 31) << 3) | (lv & 7));
    }
  }
  return h;
}

export class Renderer3D extends Renderer {
  /**
   * gl: fertiger THREE.WebGLRenderer (make3D). opts.shadows: Schattenstufe ('off' | 'mid' | 'high', main.js aus prefs.js). opts.cubes: Prüfszene, nur Gelände und Würfel (Boden-, Schatten-, Objekt- und
   * Wetterdurchlauf fallen weg), dazu Kreuze an camera.worldToScreen.
   */
  constructor(canvas, game, camera, team, gl, opts = {}) {
    super(canvas, game, camera, team);
    this.gl = gl;
    this.three = true; // main.js: dieser Renderer kann die Ansicht 3D
    // Perspektive (Paket „Perspektive“): opts.fov in Grad (main.js aus BALANCE.camera3d.fov); ohne Angabe parallel (Editor)
    camera.fov = opts.fov > 0 ? (opts.fov * Math.PI) / 180 : 0;
    this.cam3o = makeIsoCamera();
    this.cam3p = makePerspCamera();
    this.cam3 = camera.fov > 0 ? this.cam3p : this.cam3o;
    // Boden: eigene Szene, eigenes Bild (deckend)
    this.groundScene = new THREE.Scene();
    this.groundRoot = makeWorldRoot(); // Kinder in Weltkoordinaten (x, y, Höhe), camera3d.js
    this.groundScene.add(this.groundRoot);
    this.tracks3d = new Tracks3D();
    this.ground3d = new Ground3D(gl, this.tracks3d.uniforms);
    this.groundRoot.add(this.ground3d.group);
    this.ways3d = new Ways3D(gl, this.ground3d); // Straßen, Wege, Gleise, Felder, Pflaster als Kacheltexturen auf dem Höhennetz, Schienen als Körper (ways3d.js)
    this.groundRoot.add(this.ways3d.group);
    this.ways3dShown = false; // isoGround, drawCityGround: gemalte Bodenschicht weglassen, wenn dieses Bild sie in 3D zeigt
    // Objekte: 3D-Körper unter objRoot, Billboards in Clip-Koordinaten; Bild durchsichtig
    this.objScene = new THREE.Scene();
    this.objRoot = makeWorldRoot();
    this.objScene.add(this.objRoot);
    // Sonne mit Schattenkarte und Schattenfänger auf dem Höhennetz des Bodens (sun3d.js); Stufe setzt main.js (setShadows)
    this.sun = new Sun3D(gl, this.objScene, this.objRoot, this.ground3d);
    this.shadow3d = false; // drawUnitIsoAt: gemalte Einheitenschatten weglassen (nur während „Objekte“ mit Schattenkarte)
    this.billboards = new Billboards(gl);
    this.objScene.add(this.billboards.mesh);
    this.outline3d = new Outline3D(); // Umrisslinien an Tiefensprüngen nach dem Durchlauf „Objekte“ (outline3d.js), je Detailstufe
    this.units3d = new Units3D(); // Einheiten als InstancedMesh (units3d.js), gezeigt über unit3d aus drawUnitIsoAt
    this.objRoot.add(this.units3d.group);
    this.unit3d = null; // nur während des Durchlaufs „Objekte“ gesetzt
    this.wrecks3d = new Wrecks3D(); // Fahrzeugwracks als verkohlte Meshes (wrecks3d.js), gezeigt über wreck3d aus isoObjects
    this.objRoot.add(this.wrecks3d.group);
    this.wreck3d = null; // nur während des Durchlaufs „Objekte“ gesetzt
    this.trees3d = new Trees3D(); // Bäume als InstancedMesh je Form (trees3d.js), gezeigt über tree3d aus isoObjects
    this.objRoot.add(this.trees3d.group);
    this.tree3d = null; // nur während des Durchlaufs „Objekte“ gesetzt
    this.treeShadow3d = false; // isoShadows: gemalte Baumschatten weglassen (3D-Bäume werfen sie selbst)
    this.towns3d = new Town3D(); // Stadthäuser 1 × 1 und Werke als InstancedMesh je Variante (town3d.js), gezeigt über house3d aus drawTownItemIso
    this.objRoot.add(this.towns3d.group);
    this.house3d = null; // nur während des Durchlaufs „Objekte“ gesetzt
    this.hall3d = null; // nur während des Durchlaufs „Objekte“ gesetzt (Regierungsgebäude, gov3d.js)
    this.quarter3d = null; // ebenso (Regierungsviertel)
    this.mil3d = null; // nur während des Durchlaufs „Objekte“ gesetzt (mil3d.js)
    this.fort3d = null; // ebenso: Ausbauten besetzter Häuser (Sandsäcke, MG-Nest, Draht; stronghold.js), schaltet auch mil3dOn
    this.flag3d = this.steam3d = this.citySmoke3d = null; // nur während des Durchlaufs „Objekte“ gesetzt
    this.fxExtra = []; // Dampf der Kühltürme und Rauch beschädigter Stadtgebäude für fx3dPass
    this.ruin3d = null; // nur während des Durchlaufs „Objekte“ gesetzt: Schutt der Kartenstadt und der Wracks (isoitems.js)
    // Zerstörung (damage3d.js): Stufen aller Gebäude je Bild; damageEvents = Stufenwechsel dieses Bilds für Folgepakete (Trümmer, Brand)
    this.dmgWatch = new DamageWatch();
    this.damageEvents = this.dmgWatch.events;
    this._dmgGame = null;
    this._dmgFxGen = 0;
    this.wires3d = new Wires3D(); // Hochspannungsleitung als Linien (maptown3d.js), statt des gemalten Durchlaufs „Leitungen“
    this.objRoot.add(this.wires3d.group);
    this.wires3dShown = false; // drawPowerWires: gemalte Leitungen weglassen, wenn dieses Bild sie in 3D zeigt
    this.nature3d = new Nature3D(); // Büsche, Felsen, Tiere als InstancedMesh je Form (nature3d.js), gezeigt über bush3d, rock3d, animal3d
    this.objRoot.add(this.nature3d.group);
    this.grass3d = new Grass3D(this.tracks3d.uniforms); // Grasbüschel im Wind auf Wiesen nahe der Kamera (grass3d.js, Detail „Hoch“)
    this.objRoot.add(this.grass3d.group);
    this.bush3d = this.rock3d = this.animal3d = null; // nur während des Durchlaufs „Objekte“ gesetzt
    this.natureShadow3d = false; // isoShadows: gemalte Schatten der Büsche und Felsen weglassen (3D wirft sie selbst)
    this.animalShadow2d = false; // isoShadows: Fußschatten der 3D-Tiere gemalt (ohne Schattenkarte)
    this.props3d = new Props3D(); // Props der Karte, Autos, Bänke, Ballen, Kisten als InstancedMesh je Form (props3d.js), gezeigt über prop3d, crate3d
    this.objRoot.add(this.props3d.group);
    this.prop3d = this.crate3d = null; // nur während des Durchlaufs „Objekte“ gesetzt
    this.propShadow3d = false; // isoShadows: gemalte Schatten der Props weglassen (3D wirft sie selbst)
    this.crateShadow2d = false; // isoShadows: Fußschatten der 3D-Kisten gemalt (ohne Schattenkarte)
    this.bridges3d = new Bridge3D(); // Brücken und Furtstangen (bridge3d.js), gezeigt über bridge3d (Brücke) und ford3d (Furtstange)
    this.objRoot.add(this.bridges3d.group);
    this.bridge3d = this.ford3d = null; // nur während des Durchlaufs „Objekte“ gesetzt
    this.bridge3dGround = null; // isoGround: null = Brücken gemalt, 'foam' = nur Gischt am Fuß der Stützen (Mesh mit Schattenkarte), 'foam+shadow' = dazu gemalter Schatten
    this.setShadows(opts.shadows ?? 'off'); // nach Natur und Props: die Stufe schaltet deren Kleinkram aus der Schattenkarte (noCast)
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
    // Wetter: eigene Szene nach „Nebel“, Tiefentest gegen den Tiefenpuffer aus „Objekte“ (weather3d.js); false: Regen und Schnee gemalt wie in Iso
    this.weatherScene = new THREE.Scene();
    this.weatherRoot = makeWorldRoot();
    this.weatherScene.add(this.weatherRoot);
    this.weather3d = new Weather3D();
    this.weatherRoot.add(this.weather3d.group);
    this.post3d = new Post3D(); // Nachbearbeitung: Dunst, Kontaktschatten, Farbabstimmung
    this.noPost = opts.post === false; // ?post=0 (Vergleichsfotos)
    this.noHdr = opts.hdr === false; // ?hdr=0, ?bloom=0, ?aa=0: Stufen der HDR-Bildkette abschalten (Vergleichsfotos)
    this.noBloom = opts.bloom === false;
    this.noAa = opts.aa === false;
    this.noDof = opts.dof === false; // ?dof=0 bzw. Pausenmenü „Tiefenschärfe“ aus (setDof): kein Tilt-Shift
    this.noFog = opts.fog === false; // ?fog=0: kein Höhennebel (Vergleichsfotos)
    this.shakeOn = opts.shake !== false; // ?shake=0 bzw. Pausenmenü „Bildschirmwackeln“ aus (setShake): kein Kamerawackeln
    this.hdr = false; // je Bild: Post an, Stufe hdr an und Fließkomma-Zwischenbild aktiv (Tonkurve; leuchtende Quellen über 1, BALANCE.post3d.emit)
    this.setDetail(opts.detail ?? 'high'); // Detail (3D), Stufe setzt main.js (Pausenmenü)
    // Lichter: eigene Szene nach „Wetter“, additiv über der Lichtstimmung (lights3d.js); false: Fenster nur unter der Stimmung wie bisher
    this.lightsScene = new THREE.Scene();
    this.lightsRoot = makeWorldRoot();
    this.lightsScene.add(this.lightsRoot);
    this.lights3d = new Lights3D(this.fog3d);
    this.sun.light.layers.enable(GLOW); // gleiche Lichter im Lichter-Durchlauf: Baukasten-Programm bleibt dasselbe
    this.lightsRoot.add(this.lights3d.group);
    // Zwei Leinwände: WebGL-Leinwand direkt hinter der durchsichtigen 2D-Oberflächenleinwand ins DOM einhängen
    const dom = gl.domElement;
    if (dom && canvas?.parentNode) {
      dom.className = 'gl3d';
      canvas.parentNode.insertBefore(dom, canvas);
      canvas.style.background = 'transparent';
    }
    this.screen3d = new Screen3D(); // Bodenmarken-Quad, Wetterschleier und Lichtstimmung direkt in WebGL
    this.screen3d.initProjected(this.ground3d, makeWorldRoot()); // Perspektive: Bodenmarken als projizierte Textur auf dem Gelände
    this.decalCam = null; // Perspektive: parallele Bodenmarken-Kamera (decalView), malt die Bodenmarken-Leinwand
    this.decalUV = null; // Perspektive: Leinwandstelle [U, V] der Weltpunkte (x, y, Höhe), siehe screen3d.drawDecalsProjected
    this.decalCanvas = null; // 2D-Zwischenleinwand für isoGround, isoMarks, isoShadows und isoFxGround (als Quad in WebGL)
    this.dctx = null;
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
    this._treeL = {}; // wiederverwendete Aussehen-Objekte (spart Allokationen beim Neuaufbau)
    this._bushL = {};
    this._rockL = {};
    this._propL = {};
    this._tree3d = (t) => this.trees3d.add(treeLook3d(t, this._season, this._treeL), t.x, t.y, this._curH);
    this._unit3d = (f, u, aim, lift) => this.units3d.show(u, this._curH, lift, aim, f.now);
    this._wreck3d = (w, fade) => this.wrecks3d.show(w, this._curH, fade);
    this._house3d = (o) => {
      if (o.kind === 'bigpart') return this.towns3d.add(o, this._bigLowest, o.plan.damage ?? 0);
      return this.towns3d.add(o, this._curH, this._houseDmg(o));
    };
    this._ruin3d = (r, burnt, sink = 1, dyn = false) => this.towns3d.add({ kind: dyn ? 'wreckruin' : 'ruin3d', x: r.x, y: r.y, w: r.w, h: r.h, as: r.kind, hgt: r.hgt, burnt, sink: Math.max(0.05, sink) }, this._curH);
    this._hall3d = (b, color) => this.towns3d.add({ kind: 'cityhall', x: b.x, y: b.y, color }, this._curH, b.built ? hpDamage(b.hp, b.maxHp) : 0);
    this._mil3d = (b, color) => isMilBuilding(b) && this.towns3d.add({ kind: 'mil', x: b.x, y: b.y, b, color }, this._curH, b.built ? hpDamage(b.hp, b.maxHp) : 0);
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
      if (o.mega) {
        for (const p of megaWorksFx(o.kind)) this.fxExtra.push({ kind: p.kind === 'smoke' ? 'megasmoke' : p.kind === 'spark' ? 'megaspark' : 'steam', x: o.x + p.u, y: o.y + p.v, h: base + p.h, s: p.s, seed: (o.x * 13 + o.y * 7 + p.u) | 0 });
      } else {
        for (const [u, v, h, s] of worksSteam(o.kind, o.level)) this.fxExtra.push({ kind: 'steam', x: o.x + u, y: o.y + v, h: base + h, s, seed: (o.x * 13 + o.y * 7 + u) | 0 });
      }
      return true;
    };
    this._citySmoke3d = (o) => {
      const lift = o.kind === 'town' ? townLift(o.ck, o.level, o.pw, o.ph) - 6 : 46;
      this.fxExtra.push({ kind: 'citysmoke', x: o.x, y: o.y, h: this._curH + lift, damage: o.damage, seed: (o.x * 17 + o.y * 31) | 0 });
      return true;
    };
    this._quarter3d = (o) => {
      const b = o.b;
      if (this.towns3d.seen.has(b)) return true; // alle Gruppen der Hauptstadt als ein Mesh (Bitmaske der freien Gruppen)
      return this.towns3d.add({ kind: 'quarter', x: b.x, y: b.y, turn: _quarter.turnOf(b), mask: quarterMask(this.game.grid, b), color: this.game.teams[b.team].color, src: b }, () => this._lowest(b.x, b.y, INNER));
    };
    this._bush3d = (b) => this.nature3d.bush(bushLook3d(b, this._season, this._bushL), b.x, b.y, this._curH);
    this._rock3d = (o) => this.nature3d.rock(rockLook3d(o, this._season, this._rockL), o.x, o.y, this._curH);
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
      if (t === 6) return this.props3d.add(carLook3d(o, season, this._propL), o.x, o.y, h, null, 'car');
      if (t === 7) return this.props3d.add(benchLook3d(o, season, this._propL), o.x, o.y, h, null, 'bench');
      if (t === 14) return this.props3d.add(baleLook3d(o, season, this._propL), o.x, o.y, h, null, 'bale');
      if (t === 13) return this.nature3d.bush(bushLook3d(o, season, this._bushL), o.x, o.y, h);
      if (t === 2) return this.nature3d.rock(rockLook3d(o, season, this._rockL), o.x, o.y, h);
      return false;
    };
    this._crate3d = (x, y, s, base) => this.props3d.crate(x, y, s, base, this._curH);
    this._bridge3d = (b) => this.bridges3d.bridge(b, this._season, this._relief);
    this._ford3d = (p) => this.bridges3d.ford(p, RELIEF.water);
    // Statische Instanzen-Cache (Gepufferter Ausschnitt: Bäume, Büsche/Felsen, Gebäude, Props nicht je Bild neu bauen/hochladen)
    this.staticCacheMask = 0; // Bitmaske für isoObjects (1 Bäume, 2 Natur, 4 Gebäude, 8 Props)
    this.shadowRedraw = false; // Schattenkarte in diesem Bild neu gezeichnet (Signatur geändert, Sun3D.changed)
    this._sc = {
      rect: null,
      map: null,
      deco: null,
      relief: null,
      reliefVer: -1,
      season: null,
      christmas: false,
      team: -1,
      reveal: false,
      treeLod: null,
      rot4: -1,
      treeStamp: NaN,
      bushSmall: null,
      bushLod: null,
      natureStamp: NaN,
      townCoarse: null,
      townStamp: NaN,
      propStamp: NaN,
      fxExtra: [],
      showUnits: [],
      flags: [],
      rebuilds: { trees: 0, nature: 0, town: 0, props: 0 },
    };
    this.cubes = !!opts.cubes;
    this.probes = null; // Prüfpunkte der Würfel (testscene.js), beim ersten 3D-Bild
    // Prüfszene (?cubes=1): nur Gelände, Würfel und Nebel (Durchläufe auslassen, layers/passes.js runPasses)
    // Perspektive: Boden, Markierungen und Schatten malen mit der parallelen Bodenmarken-Kamera (decalPass)
    this.swaps = this.cubes
      ? new Map(['Boden', 'Schatten', 'Objekte', 'Wetter', 'Lichter'].map((n) => [n, null]))
      : new Map([
          ['Boden', (r, f) => r.decalPass(f, () => r.isoGround(f))],
          ['Markierungen', (r, f) => r.decalPass(f, () => r.isoMarks(f))],
          ['Schatten', (r, f) => r.decalPass(f, () => r.isoShadows(f, f.items))],
        ]);
    this.resize();
    this._prewarm3d();
  }

  /**
   * Vorwärmen (Paket „Vorwärmen“): legt alle Material-/Programmvarianten der 3D-Ansicht einmalig als Stellvertreter in unsichtbaren
   * Szenen an und lässt three.js sie über `renderer.compileAsync` (KHR_parallel_shader_compile) bzw. `renderer.compile` übersetzen.
   * Die Programmvariante hängt u. a. vom Ziel-Farbraum ab (Post-Zwischenbild = linear, Leinwand = sRGB), von Instancing/instanceColor,
   * Schattenzustand der Kit-Materialien und den Tiefenmaterialien; deshalb werden die Stellvertreter in der passenden Umgebung
   * (Licht, Schatten, Ziel) angelegt. Danach werden die Stellvertreter-Geometrien freigegeben; die echten Materialien (und ggf.
   * Muster) bleiben erhalten, damit die Programme im Cache bleiben. Kein Zeichnen, keine Änderung des Aussehens.
   */
  _prewarm3d() {
    const gl = this.gl;
    const info = gl?.info;
    const t0 = performance.now();
    if (!gl || !info || (typeof gl.compile !== 'function' && typeof gl.compileAsync !== 'function')) {
      this.prewarm = { done: true, mode: 'ohne', ms: 0, programsBefore: 0, programsAfter: 0, programsNew: 0, parallel: false };
      return;
    }
    const before = new Set(info.programs ?? []);
    const geos = [];
    const keep = [];
    const materials = new Set();
    const use = (m) => { if (m) materials.add(m); return m; };
    const geo = ({ normal = false, color = false, uv = false } = {}) => {
      const g = new THREE.BufferGeometry();
      const n = 3;
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      if (normal) g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      if (color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      if (uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      geos.push(g);
      return g;
    };
    const gPos = geo();
    const gPosN = geo({ normal: true });
    const gPosC = geo({ color: true });
    const gPosNC = geo({ normal: true, color: true });
    const gPosUv = geo({ uv: true });
    const plane = new THREE.PlaneGeometry(2, 2);
    geos.push(plane);
    const add = (scene, material, geometry, { instanced = false, color = false, line = false } = {}) => {
      use(material);
      let o;
      if (line) o = new THREE.LineSegments(geometry, material);
      else if (instanced) {
        o = new THREE.InstancedMesh(geometry, material, 1);
        if (color) o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3);
        o.count = 0;
      } else o = new THREE.Mesh(geometry, material);
      o.frustumCulled = false;
      scene.add(o);
      return o;
    };
    const litScene = (castShadow) => {
      const sc = new THREE.Scene();
      const light = new THREE.DirectionalLight(0xffffff, 1);
      light.castShadow = castShadow;
      sc.add(light, light.target);
      sc.updateMatrixWorld(true);
      return sc;
    };
    const envShadow = litScene(true);
    const envNoShadow = litScene(false);
    const envNone = new THREE.Scene();
    const shadowOn = !!this.sun.on;
    const postOn = !!this.postOn;
    const aaOn = !!this.aaOn;
    const dofOn = !!this.dofOn;
    const mainEnv = shadowOn ? envShadow : envNoShadow;
    const otherEnv = shadowOn ? envNoShadow : envShadow;
    const cam = this.cam3;
    const calls = [];
    const prewarmRT = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, stencilBuffer: false });

    const mkScene = () => { const s = new THREE.Scene(); s.visible = false; return s; };
    const pwObj = mkScene();
    const pwNoLin = mkScene(); // Ziel mit Farbraum des Post-Zwischenbilds (linear)
    const pwNoSrgb = mkScene(); // Ziel Leinwand (sRGB)
    const pwOther = mkScene();
    const pwTownDepth = mkScene();
    const pwStdDepth = mkScene();

    // ---- Objekte (objScene, mit Sonne/Schatten) ----
    add(pwObj, this.billboards.material, gPos);
    add(pwObj, this.sun.catcherMat, gPos);
    add(pwObj, this.units3d.material, gPosNC, { instanced: true });
    add(pwObj, this.units3d.fxMaterial, gPosC, { instanced: true });
    add(pwObj, this.wrecks3d.material, gPosNC, { instanced: true });
    add(pwObj, this.wrecks3d.fadeMaterial, gPosNC, { instanced: true });
    add(pwObj, this.trees3d.material, gPosNC, { instanced: true });
    add(pwObj, this.nature3d.bushMat, gPosNC, { instanced: true });
    add(pwObj, this.nature3d.solidMat, gPosNC, { instanced: true });
    add(pwObj, this.grass3d.mat, gPos, { instanced: true });
    add(pwObj, this.grass3d.baseMat, gPos, { instanced: true });
    for (const [k, m] of this.props3d.mats) {
      const colored = k === 't' || k === 'i' || k === 'ti';
      add(pwObj, m, gPosNC, { instanced: true, color: colored });
    }
    add(pwObj, this.bridges3d.mat, gPosNC, { instanced: true });
    add(pwObj, this.wires3d.mat, gPos, { line: true });
    // Town3D: Hauptmaterial mit und ohne instanceColor (Baustellen/Schutt/Forts ohne Teamfarbe)
    add(pwObj, this.towns3d.material, gPosNC, { instanced: true });
    add(pwObj, this.towns3d.material, gPosNC, { instanced: true, color: true });
    for (const m of this.towns3d.glassMats.values()) add(pwObj, m, gPosNC, { instanced: true, color: true });
    // Umrisslinien: overrideMaterial depthMat auf Objekten (Instanzen mit/ohne instanceColor, mit/ohne Normalen, nicht instanziert)
    const od = this.outline3d.depthMat;
    add(pwObj, od, gPos);
    add(pwObj, od, gPosN);
    add(pwObj, od, gPos, { instanced: true });
    add(pwObj, od, gPosN, { instanced: true });
    add(pwObj, od, gPosN, { instanced: true, color: true });

    // ---- Szenen ohne Lichter: Ziel hängt davon ab, ob in das Post-Zwischenbild (linear) oder auf die Leinwand (sRGB) gezeichnet wird ----
    const no = postOn ? pwNoLin : pwNoSrgb;
    const g3 = this.ground3d;
    add(no, g3.groundMat, gPos);
    add(no, g3.skirt.material, gPos);
    add(no, g3.water.material, gPos);
    add(no, g3.waterGlint.material, gPos);
    add(no, this.ways3d.railMat, gPosN);
    add(no, this.ways3d.prewarmTileMat, gPos);
    add(no, this.fog3d.material, gPos);
    for (const pass of [this.screen3d.decal, this.screen3d.veil, this.screen3d.mult, this.screen3d.glow, this.screen3d.vig]) add(no, pass.mat, gPosUv);
    if (this.screen3d.projMat) add(no, this.screen3d.projMat, gPos);
    add(no, this.outline3d.mat, plane);
    add(no, this.fx3d.material, gPos);
    add(no, this.weather3d.rain.material, gPos);
    add(no, this.weather3d.snow.material, gPos);
    add(no, this.weather3d.splash.material, gPos);
    add(no, this.lights3d.material, gPos);
    add(no, this.lights3d.maskMaterial, gPos);
    add(no, liftOrGloss().material, plane);
    // Tracks und Umrisstiefe zeichnen immer in Render-Ziele (linear)
    add(pwNoLin, this.tracks3d.stampMat, plane);
    add(pwNoLin, this.tracks3d.fadeMat, plane);
    add(pwNoLin, od, gPos);
    add(pwNoLin, od, gPosN);
    // Post-Kette: eigene Ziele (linear), nur die Kantenglättung zeichnet auf die Leinwand (sRGB)
    const postScene = postOn && (aaOn || dofOn) ? pwNoLin : pwNoSrgb;
    add(postScene, this.post3d.mat, plane);
    add(postOn ? pwNoLin : pwNoSrgb, this.post3d.clampMat, plane);
    add(pwNoLin, this.post3d.bloom.matPre, plane);
    add(pwNoLin, this.post3d.bloom.matDown, plane);
    add(pwNoLin, this.post3d.bloom.matUp, plane);
    add(pwNoSrgb, this.post3d.aa.mat, plane);
    add(pwNoLin, this.post3d.dof.blurMat, plane);
    add(aaOn ? pwNoLin : pwNoSrgb, this.post3d.dof.mixMat, plane);
    for (const m of this.post3d.shafts.mats) add(pwNoLin, m, plane);

    // ---- Kit-Materialien mit dem jeweils anderen Schattenzustand (Pausenmenü Schatten an/aus) ----
    add(pwOther, this.towns3d.material, gPosNC, { instanced: true });
    add(pwOther, this.towns3d.material, gPosNC, { instanced: true, color: true });
    for (const m of this.towns3d.glassMats.values()) add(pwOther, m, gPosNC, { instanced: true, color: true });

    // ---- Tiefenmaterialien: eigener Schadenstiefenshader (Town3D) und Standard-Schattentiefe (three-intern), immer in Render-Ziele ----
    add(pwTownDepth, this.towns3d.depthMat, gPosNC, { instanced: true });
    add(pwTownDepth, this.towns3d.depthMat, gPosNC, { instanced: true, color: true });
    const stdDepth = new THREE.MeshDepthMaterial();
    keep.push(stdDepth);
    add(pwStdDepth, stdDepth, gPosNC, { instanced: true });
    add(pwStdDepth, stdDepth, gPosNC, { instanced: true, color: true });

    function liftOrGloss() {
      return glossLiftParts();
    }

    const compileScene = (scene, lightScene, toRT, forceShadow = null) => {
      const prevTarget = gl.getRenderTarget?.();
      const prevShadow = gl.shadowMap?.enabled;
      if (toRT) gl.setRenderTarget?.(prewarmRT);
      else gl.setRenderTarget?.(null);
      if (forceShadow !== null && gl.shadowMap) gl.shadowMap.enabled = forceShadow;
      try {
        if (typeof gl.compileAsync === 'function') calls.push(gl.compileAsync(scene, cam, lightScene));
        else gl.compile(scene, cam, lightScene);
      } finally {
        gl.setRenderTarget?.(prevTarget ?? null);
        if (forceShadow !== null && gl.shadowMap) gl.shadowMap.enabled = prevShadow;
      }
    };
    compileScene(pwObj, mainEnv, postOn);
    compileScene(pwNoLin, envNone, true);
    compileScene(pwNoSrgb, envNone, false);
    compileScene(pwOther, otherEnv, postOn, otherEnv === envShadow ? true : null);
    for (const [dm, scene] of [[this.towns3d.depthMat, pwTownDepth], [stdDepth, pwStdDepth]]) {
      const prevSide = dm.side;
      for (const side of [THREE.BackSide, THREE.DoubleSide]) {
        dm.side = side;
        compileScene(scene, envShadow, true, true);
      }
      dm.side = prevSide;
    }

    const newPrograms = (info.programs ?? []).filter((p) => !before.has(p));
    const raw = gl.getContext?.();
    const parallel = !!raw?.getExtension?.('KHR_parallel_shader_compile');
    const finish = () => {
      if (this._disposed) return;
      for (const g of geos) g.dispose();
      prewarmRT.dispose();
      this._prewarmKeep = keep;
      // Texturen der vorbereiteten Materialien einmal hochladen (Ground-Rausch-/Detailtextur, Paletten, Wetter-Höhenkarte …)
      const seen = new Set();
      for (const m of materials) {
        const u = m.uniforms;
        if (u) {
          for (const k in u) {
            const v = u[k]?.value;
            if (v?.isTexture && !v.isRenderTargetTexture && !seen.has(v)) {
              seen.add(v);
              try { gl.initTexture(v); } catch { /* ohne Bild/Quelle überspringen */ }
            }
          }
        }
        for (const f of ['map', 'alphaMap', 'emissiveMap']) {
          const v = m[f];
          if (v?.isTexture && !v.isRenderTargetTexture && !seen.has(v)) {
            seen.add(v);
            try { gl.initTexture(v); } catch { /* überspringen */ }
          }
        }
      }
      const ext = typeof gl.compileAsync === 'function';
      this.prewarm = {
        done: true,
        mode: ext ? 'compileAsync' : 'compile',
        ms: +(performance.now() - t0).toFixed(1),
        programsBefore: before.size,
        programsAfter: info.programs?.length ?? 0,
        programsNew: newPrograms.length,
        parallel,
      };
    };
    const waitReady = () => new Promise((resolve) => {
      const check = () => {
        if (this._disposed) return resolve();
        let pending = false;
        for (const p of newPrograms) {
          try { if (typeof p.isReady === 'function' && !p.isReady()) { pending = true; break; } } catch { /* als fertig werten */ }
        }
        if (!pending) resolve();
        else setTimeout(check, 10);
      };
      check();
    });
    try {
      if (typeof gl.compileAsync === 'function') {
        Promise.allSettled(calls).then(() => waitReady()).then(finish).catch(() => finish());
      } else {
        // Kein compileAsync: synchron auf Link-Ergebnis warten, damit beim ersten Zeichnen nichts mehr übersetzt wird.
        for (const p of newPrograms) {
          try { if (raw && p.program !== undefined) raw.getProgramParameter(p.program, raw.LINK_STATUS); } catch { /* überspringen */ }
        }
        finish();
      }
    } catch {
      finish();
    }
  }

  /**
   * Schattenstufe 'off' | 'mid' | 'high' (BALANCE.shadows3d), sofort wirksam; Aus: gemalte Schatten wie in Iso. Kleinkram ohne Schatten
   * auf der Stufe (BALANCE.shadows3d.noCast: Bank, Ballen, Kiste, Farn) verlässt mit ganzen Sätzen die Ebene CAST, die Anzeige bleibt.
   */
  setShadows(level) {
    this.sun.setLevel(level);
    const off = BALANCE.shadows3d.noCast?.[this.sun.level] ?? [];
    this.nature3d.setNoCast(off);
    this.props3d.setNoCast(off);
    this.noCast3d = new Set(off); // isoShadows: gemalter Fußschatten für Bank, Ballen, Kiste, die auf dieser Stufe nicht werfen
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
    this.nature3d.lodZoom = L.bushLod;
    this.towns3d.lodZoom = L.buildLod;
    this.weather3d.particles = L.particles;
    this.fx3d.smoke = L.smoke;
    this.fx3d.soft = !!L.softFx;
    this.fx3d.after = L.after ?? 0;
    this.outlineOn = L.outline;
    this.postOn = !!L.post && !this.noPost;
    this.aoOn = !!L.ao;
    this.hdrOn = !!L.hdr && !this.noHdr; // HDR-Bildkette (post3d.js), nur mit post
    this.bloomOn = !!L.bloom && !this.noBloom; // nur mit hdr
    this.aaOn = !!L.aa && !this.noAa; // nur mit post
    this.glossOn = !!L.gloss; // Glanz der Objekte (shade3d.js, BALANCE.gloss3d)
    this.dofLevel = !!L.dof; // Tilt-Shift der Stufe (dofOn dazu: Schalter des Spielers)
    this.fogOn = !!L.fog && !this.noFog; // Höhennebel (fog3dpost.js), nur mit post und Tiefenbild
    this.shaftsOn = !!L.shafts && this.fogOn; // Lichtschächte im Höhennebel (Shafts3D), nur mit Sonnenschatten
    this.pointLightsOn = L.pointLights > 0; // Gefechtslicht (shade3d.js, lights3d.js): echte 3D-Punktlichter nur auf mid/high
    this.pointLightMax = Math.min(BALANCE.lights3d.flash.pointMax, L.pointLights | 0); // je Stufe (Mittel 4, Hoch 8)
    // Landschaft (Paket „Grafik: Landschaft“): Rauschflecken im Boden, erdiger Saum an Wegen, Gras
    const land = BALANCE.land3d;
    this.ground3d.uniforms.uSpots.value = L.land ? land.spots : 0;
    this.ways3d.fringe.value = L.land ? land.fringe : 0;
    this.grass3d.share = L.grass ?? 0;
    this.tracksOn = L.tracks;
    if (!this.tracksOn) this.tracks3d.reset();
    setKitWear(L.wear ?? 0); // Verwitterung der Gebäude (Paket „Grafik: Gebäude“)
  }

  /** Tilt-Shift („Tiefenschärfe“ im Pausenmenü) an/aus; wirkt nur auf Stufen mit dof (BALANCE.detail3d) und mit Nachbearbeitung; sofort. */
  setDof(on) {
    this.noDof = !on;
  }

  /** Tilt-Shift in diesem Bild: Stufe dof, Schalter des Spielers (?dof=0) und Nachbearbeitung. */
  get dofOn() {
    return this.dofLevel && !this.noDof;
  }

  /** Bildschirmwackeln („Bildschirmwackeln“ im Pausenmenü) an/aus; wirkt sofort. */
  setShake(on) {
    this.shakeOn = !!on;
  }

  /** Pixeldichte so, dass das Bild höchstens PIXEL_BUDGET_3D Gerätepixel hat (mindestens 1×), in Schritten von 0,05. */
  dprLimit(cssW, cssH) {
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

  /** Gelände der Karte (ohne Höhengelände ein flaches, je Karte einmal angelegt). */
  syncRelief() {
    const map = this.game.map;
    let r = reliefOf(map);
    if (!r) {
      r = FLAT.get(map) ?? new Relief();
      FLAT.set(map, r);
    }
    this.camera.relief = r;
  }

  /** Ein Bild mit den Ersatz-Durchläufen (swaps). */
  render(view = null) {
    if (this.prewarm && !this.prewarm.done) {
      // Vorwärmen läuft noch (compileAsync): leere Leinwand in Hintergrundfarbe zeigen, kein halbfertiges Bild
      const gl = this.gl;
      if (gl) {
        gl.setRenderTarget?.(null);
        gl.setClearColor?.(BG, 1);
        gl.autoClear = true;
        gl.clear?.(true, true, true);
      }
      return;
    }
    this._frameT0 = performance.now(); // Bildanfang (Vorbau der Stadt-Geometrien: nur in Bildern, die bis dahin billig waren)
    if (!this.budgetOn) {
      this.budgetOn = true; // erstes Bild: Pixelbudget (dprLimit) anwenden
      this.resize();
    }
    this.isoSwap = this.swaps;
    const sun = this.sun.on && !this.cubes;
    this.treeShadow3d = sun;
    this.natureShadow3d = sun;
    this.animalShadow2d = !this.sun.on && !this.cubes;
    this.propShadow3d = sun;
    this.crateShadow2d = !this.sun.on && !this.cubes;
    this.bridge3dGround = !this.cubes ? (this.sun.on ? 'foam' : 'foam+shadow') : null; // Brücken und Furtstangen: Mesh im Durchlauf „Objekte“
    this.wet = !this.cubes ? weatherShares(this.game.weather).wet : 0;
    setKitWet(this.wet);
    this.outlineDrawn = false; // Tiefenbild der Umrisslinien in diesem Bild (Dunst, Kontaktschatten in post3d.js)
    this.frame3d = false; // Kamera für dieses Bild noch nicht gesetzt
    this.wires3dShown = false;
    this.ways3dShown = false; // setzt terrain3d, wenn die Bodenschicht in diesem Bild aus three kommt
    this._combatSpots = null; // Bodenflecken jenseits von N (setzt terrain3d für lights3dPass)
    const post = this.postOn && !this.cubes;
    // alle Durchläufe ins Zwischenbild (HalfFloat bei hdr, wenn das Gerät es kann), dann bearbeitet auf die Leinwand (post3d.js)
    this.hdr = post ? this.post3d.begin(this.gl, this.hdrOn) : false;
    try {
      super.render(view); // gleicht auch Relief und Größe ab
    } finally {
      if (post) {
        const depth = this.outlineDrawn ? this.outline3d.rt.depthTexture : null;
        const fx = { hdr: this.hdr, bloom: this.bloomOn, aa: this.aaOn, dof: this.dofOn, fog: this.fogOn, shafts: this.shaftsOn, sun: this.sun };
        if (this.frame3d) this.post3d.end(this.gl, this.cam3, this.camera, this.mood, this.aoOn, depth, fx);
        else this.gl.setRenderTarget(null);
      }
    }
    if (this.cubes) this.markProbes();
  }

  /**
   * Lichtrichtung mit der Sonnenhöhe der Lichtstimmung (BALANCE.lights3d.elev: morgens und abends flacher, längere Schatten);
   * Himmelsrichtung wie relief.js lightVec.
   */
  lightVec() {
    const v = super.lightVec();
    const e = !this.cubes ? elevOf(this.mood) : null;
    if (e === null || Math.abs(e - v[2]) < 1e-9) return v;
    const k = Math.sqrt(1 - e * e) / Math.hypot(v[0], v[1]);
    return [v[0] * k, v[1] * k, e];
  }

  /** Nachtanteil der Fenster dieses Bildes (0 … 1, kit3d uNight) aus der Lichtstimmung. */
  get night3d() {
        return nightOf(this.mood);
  }

  /** Altbau-Hof (render/maptown.js drawHouseYard): ohne gemalten Schlagschatten, wenn das Haus ein Mesh ist und seinen Schatten selbst wirft. */
  get houseYard3d() {
    return !this.cubes;
  }

  /** three-Kamera einmal je Bild aus Camera setzen (optional mit Kamerawackeln bei großen Einschlägen, camera3d.js shakeOffset). */
  sync3d(f = null) {
    if (this.frame3d) return;
    this.cam3 = this.camera.fov > 0 ? this.cam3p : this.cam3o; // Perspektive oder parallel (camera.fov)
    const seen = f?.seen ?? ((x, y) => !this.game.fog || this.game.fog.visible(this.team, x, y));
    const ruinShakes = this.fx3d.ruinBursts.length ? collapseShakeEvents(this.fx3d.ruinBursts, this.game.time) : null;
    const shake = this.shakeOn && !this.cubes
      ? shakeOffset(this.game.effects, this.camera, true, BALANCE.fx3d.shake, (x, y, t) => t === -1 || t === this.team || seen(x, y), ruinShakes)
      : null;
    syncIsoCamera(this.cam3, this.camera, shake);
    this.groundRoot.updateMatrixWorld();
    this.objRoot.updateMatrixWorld();
    this.fogRoot.updateMatrixWorld();
    this.frame3d = true;
  }

  /** Durchlauf „Gelände“: 2D-Oberfläche und Bodenmarken-Leinwand leeren, Höhennetz in three (ground3d.js); danach malen Boden/Markierungen/Schatten in decalCanvas. */
  terrain3d(f) {
    const { relief } = f;
    this.sync3d(f);
    const { width: cw, height: ch } = this.canvas;
    // Durchsichtige 2D-Oberflächenleinwand für dieses Bild leeren
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, cw, ch);
    if (!this.cubes) {
      const dc = (this.decalCanvas ??= document.createElement('canvas'));
      // Perspektive: Leinwand so groß wie der Ausschnitt der parallelen Bodenmarken-Kamera (decalView), sonst wie das Bild
      const v = this.camera.fov > 0 ? this.decalView(f.dpr) : null;
      const dw = v ? v.w : cw;
      const dh = v ? v.h : ch;
      const resized = dc.width !== dw || dc.height !== dh;
      if (resized) {
        dc.width = dw;
        dc.height = dh;
      }
      const dctx = (this.dctx ??= dc.getContext('2d'));
      if (!resized) {
        dctx.setTransform(1, 0, 0, 1, 0, 0);
        dctx.clearRect(0, 0, dw, dh);
      }
    }
    if (!this.terrainGL) this.terrainGL = seasonal(buildTerrain(f.g.map, 'gl'), this.season);
    if (this.tracksOn && !this.cubes) this.tracks3d.update(this.gl, f.g, f.shown, f.seen);
    setGlossFrame(this.mood, this.hdr, this.glossOn !== false); // Himmel (envColor), Sonne und HDR auch fürs Wasser (FS_WATER)
    this._updateCombatLights(f); // Gefechtslicht: stärkste N Punktlichtquellen für Boden und Objekte setzen
    this.ground3d.update(relief, this.terrainGL, this.lightVec(), f.now / 1000, this.season === 'winter' ? 1 : 0, this.cam3, this.mood, this.wet, f.g.map?.flow ?? null); // Wasser: Blick, Stimmung, Flussrichtung; Nässe bei Regen
    this.ways3dShown = !this.cubes;
    this.ways3d.group.visible = this.ways3dShown;
    if (this.ways3dShown) this.ways3d.update(this, f); // Kacheln im Bild nachmalen (nur bei Änderung), Schienen
    if (this.cubes) this.syncCubes();
    this.gl.setClearColor(BG, 1);
    this.gl.autoClear = true;
    this.gl.render(this.groundScene, this.cam3);
    if (!this.cubes) f.ctx = this.dctx; // Boden, Markierungen und Schatten malen in decalCanvas statt auf die 2D-Oberfläche
  }

  /**
   * Perspektive (Paket „Perspektive“): parallele Bodenmarken-Kamera decalCam so setzen, dass ihr Ausschnitt alles Gelände zeigt, das die
   * perspektivische Kamera sieht (Bildecken auf der tiefsten und höchsten Geländehöhe). Auf Höhe der Bildmitte gleicher Maßstab; ist die
   * Leinwand größer als DECAL_AREA Bildflächen, malt sie gröber. Setzt decalUV (Leinwandstelle der Weltpunkte) und liefert die
   * Leinwandgröße in Gerätepixeln { w, h }.
   */
  decalView(dpr) {
    const cam = this.camera;
    const d = (this.decalCam ??= new Camera(cam.mapW, cam.mapH));
    d.mapW = cam.mapW;
    d.mapH = cam.mapH;
    d.rot = cam.rot;
    d.turn = cam.turn;
    d.tilt = cam.tilt;
    d.zoom = cam.zoom;
    d.relief = cam.relief;
    d.pinned = null;
    d.fov = 0;
    d.x = cam.x;
    d.y = cam.y;
    d.viewW = cam.viewW;
    d.viewH = cam.viewH;
    const r = cam.relief;
    const hs = r ? [Math.min(0, Math.max(r.lo, RELIEF.water)), Math.max(0, r.hi)] : [0];
    let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
    for (const [sx, sy] of [[0, 0], [cam.viewW, 0], [cam.viewW, cam.viewH], [0, cam.viewH]]) {
      for (const h of hs) {
        const w = cam.screenToWorldAt(sx, sy, h);
        const q = d.project(w.x, w.y, h);
        u0 = Math.min(u0, q.x);
        u1 = Math.max(u1, q.x);
        v0 = Math.min(v0, q.y);
        v1 = Math.max(v1, q.y);
      }
    }
    const W = cam.viewW;
    const H = cam.viewH;
    // Größe begrenzen: um die Bildmitte verkleinern (paralleler Maßstab wirkt linear um die Mitte)
    const area = (u1 - u0) * (v1 - v0);
    const k = area > DECAL_AREA * W * H ? Math.sqrt((DECAL_AREA * W * H) / area) : 1;
    if (k < 1) {
      d.zoom *= k;
      u0 = W / 2 + (u0 - W / 2) * k;
      u1 = W / 2 + (u1 - W / 2) * k;
      v0 = H / 2 + (v0 - H / 2) * k;
      v1 = H / 2 + (v1 - H / 2) * k;
    }
    u0 = Math.floor(u0 - DECAL_PAD);
    v0 = Math.floor(v0 - DECAL_PAD);
    u1 = Math.ceil(u1 + DECAL_PAD);
    v1 = Math.ceil(v1 + DECAL_PAD);
    const c = d.screenToWorldFlat((u0 + u1) / 2, (v0 + v1) / 2);
    d.x = c.x; // ohne clamp: die Mitte darf außerhalb der Karte liegen
    d.y = c.y;
    d.viewW = u1 - u0;
    d.viewH = v1 - v0;
    // Leinwandstelle: Bildpunkt der parallelen Kamera / Größe (v von unten, Leinwandtextur mit flipY)
    const F = d.frame();
    const z = d.zoom;
    const cx = (F.Rx * d.x + F.Ry * d.y) * z;
    const ct = (F.Tx * d.x + F.Ty * d.y) * z * F.s;
    const U = [(z * F.Rx) / d.viewW, (z * F.Ry) / d.viewW, 0, (d.viewW / 2 - cx) / d.viewW];
    const V = [(-z * F.s * F.Tx) / d.viewH, (-z * F.s * F.Ty) / d.viewH, (z * F.c * HEIGHT_SCALE) / d.viewH, 1 - (d.viewH / 2 - ct) / d.viewH];
    this.decalUV = [U, V];
    return { w: Math.max(1, Math.round(d.viewW * dpr)), h: Math.max(1, Math.round(d.viewH * dpr)) };
  }

  /** Perspektive: fn mit der parallelen Bodenmarken-Kamera ausführen (camera und f.cam getauscht), sonst unverändert. */
  decalPass(f, fn) {
    const main = this.camera;
    if (!(main.fov > 0) || !this.decalCam || f.ctx !== this.dctx) return fn();
    this.camera = this.decalCam;
    f.cam = this.decalCam;
    try {
      return fn();
    } finally {
      this.camera = main;
      f.cam = main;
    }
  }

  /** Statischen Instanzen-Cache für alle vier statischen Schichten sofort verwerfen (z. B. nach direkter Kartenänderung). */
  invalidateStatic3d() {
    this._sc.rect = null;
  }

  /** Geländehöhe eines Stadt-/Kartenstadt-Gebäudes (wie layers/world.js baseHeight für t = 0). */
  _townBaseH(o, relief) {
    if (!relief) return 0;
    const r = Math.max(o.w, o.h) / 2;
    const hw = o.angle ? r : o.w / 2;
    const hh = o.angle ? r : o.h / 2;
    return Math.min(relief.displayAt(o.x - hw, o.y - hh), relief.displayAt(o.x + hw, o.y - hh), relief.displayAt(o.x - hw, o.y + hh), relief.displayAt(o.x + hw, o.y + hh));
  }

  /** Schadensanteil 0 … 1 eines Gebäudes der Stadt (o.damage) oder der Kartenstadt (Haus aus garrison.js, hp/maxHp); Baustellen 0. */
  _houseDmg(o) {
    if (o.damage !== undefined) return o.damage;
    const hs = this.game?.houseBySrc?.get(o);
    return hs && !hs.ruined ? hpDamage(hs.hp, hs.maxHp) : 0;
  }

  /** Geländehöhe eines Militärgebäudes (wie layers/world.js baseHeight für t = 4). */
  _milBaseH(o, relief) {
    if (!relief) return 0;
    const x0 = o.cx * TILE;
    const y0 = o.cy * TILE;
    const x1 = x0 + o.w * TILE;
    const y1 = y0 + o.h * TILE;
    return Math.min(relief.displayAt(x0, y0), relief.displayAt(x1, y0), relief.displayAt(x0, y1), relief.displayAt(x1, y1));
  }

  /** Prüfwert für statische Gebäude (Kartenstadt, Ruinen/Ausbauten, Stadtzellen, Militärgebäude, Regierungsviertel, Nebel). */
  _townStamp(f, fogStamp) {
    const { g, team, known } = f;
    let h = mixH(2166136261 >>> 0, fogStamp);
    h = mixH(h, this.dmgWatch.stamp); // Schadensstufen aller Gebäude (damage3d.js): neu nur beim Stufenwechsel, nicht bei jedem Treffer
    h = mixH(h, g.map.town?.buildings?.length ?? 0);
    const houses = g.houses;
    if (houses) {
      for (let i = 0; i < houses.length; i++) {
        const hs = houses[i];
        if (!hs.ruined && !hs.occupants.length && !hs.works) continue;
        h = mixH(h, hs.id);
        h = mixH(h, (hs.ruined ? 1 : 0) | ((hs.occupants.length ? 1 : 0) << 1) | ((known(hs.x, hs.y) ? 1 : 0) << 2) | ((this.fortShown(hs, known) ? 1 : 0) << 3) | (worksMask(hs) << 4) | ((hs.team + 2) << 8));
      }
    }
    const cities = g.city;
    if (cities) {
      for (let ci = 0; ci < cities.length; ci++) {
        const c = cities[ci];
        const list = c.list;
        h = mixH(h, (c.team << 16) ^ list.length);
        for (let k = 0; k < list.length; k++) {
          const i = list[k];
          const lv = c.level[i];
          let extra = 0;
          if (!lv) {
            const p = c.part?.[i];
            const a = p ? p - 1 : i;
            extra = c.timer[a] < 0 ? 7 : siteStep(Math.max(0, Math.min(1, c.timer[i] / CITY.growTime)));
          }
          h = mixH(h, (i << 11) | ((c.kind[i] & 31) << 6) | ((lv & 7) << 3) | (extra & 7));
          if (c.mega?.[i]) h = mixH(h, (i << 4) | 9);
          if (c.plot?.[i]) h = mixH(h, (c.plot[i] << 10) | ((c.plotW?.[i] ?? 0) << 6) | ((c.plotH?.[i] ?? 0) << 2) | (c.plotStyle?.[i] ?? 0));
        }
      }
    }
    const blds = g.buildings;
    if (blds) {
      h = mixH(h, blds.length);
      for (let i = 0; i < blds.length; i++) {
        const b = blds[i];
        if (!b.alive) continue;
        const vis = g.alwaysVisible(team, b) || known(b.x, b.y) ? 1 : 0;
        h = mixH(h, b.id);
        h = mixH(h, (b.team & 7) | ((b.built ? 1 : 0) << 3) | (vis << 5) | ((milVariant(b) & 63) << 6));
        if (isCapital(b)) h = mixH(h, quarterMask(g.grid, b));
      }
    }
    return h;
  }

  /** Statische Bäume (Trees3D) für den gepufferten Ausschnitt rect neu aufbauen. */
  _rebuildStaticTrees(f, rect, cityList) {
    const { g, cam, relief } = f;
    const season = this._season;
    const L = this._treeL;
    const trees = this.trees3d;
    const x0 = rect.x0;
    const y0 = rect.y0;
    const x1 = rect.x1;
    const y1 = rect.y1;
    const inR = (x, y, pad) => x >= x0 - pad && x <= x1 + pad && y >= y0 - pad && y <= y1 + pad;
    const town = g.map.town;
    const rot = cam.rot | 0;
    const addT = (t, festive = false) => trees.add(treeLook3d(t, season, L), t.x, t.y, relief ? relief.displayAt(t.x, t.y) : 0, festive);
    if (town?.buildings) {
      for (const b of town.buildings) {
        if (!inR(b.x, b.y, ISO_PAD)) continue;
        for (const t of houseYardTrees(b, rot)) addT(t, true);
      }
    }
    if (town?.trees) {
      for (const t of town.trees) if (inR(t.x, t.y, ISO_PAD) && !treeGone(g, t.x, t.y)) addT(t, true);
    }
    if (g.map.trees) {
      for (const t of g.map.trees) if (inR(t.x, t.y, ISO_PAD) && !treeGone(g, t.x, t.y)) addT(t, false);
    }
    if (this.deco?.trees) {
      for (const t of this.deco.trees) if (inR(t.x, t.y, ISO_PAD) && !treeGone(g, t.x, t.y)) addT(t, false);
    }
    if (town?.parks) {
      for (const p of town.parks) {
        if (!inR(p.x, p.y, p.r + ISO_PAD)) continue;
        for (const t of parkDeco(p).trees) addT(t, true);
      }
    }
    if (cityList) {
      for (const o of cityList) {
        if (o.kind === 'bigpart' && o.part?.t === 'tree') {
          trees.add(treeLook3d(o.part, season, L), o.part.x, o.part.y, this._townBaseH(o, relief), true);
        }
      }
    }
    this._sc.rebuilds.trees++;
  }

  /** Statische Büsche und Felsen (Nature3D) für den gepufferten Ausschnitt rect neu aufbauen (Tiere laufen je Bild). */
  _rebuildStaticNature(f, rect) {
    const { g, team, z, relief } = f;
    const season = this._season;
    const nat = this.nature3d;
    const bL = this._bushL;
    const rL = this._rockL;
    const x0 = rect.x0;
    const y0 = rect.y0;
    const x1 = rect.x1;
    const y1 = rect.y1;
    const inR = (x, y, pad) => x >= x0 - pad && x <= x1 + pad && y >= y0 - pad && y <= y1 + pad;
    if (this.deco?.rocks) {
      for (const o of this.deco.rocks) {
        if (inR(o.x, o.y, ISO_PAD)) nat.rock(rockLook3d(o, season, rL), o.x, o.y, relief ? relief.displayAt(o.x, o.y) : 0);
      }
    }
    const small = z < 0.6;
    if (this.deco?.bushes) {
      for (const b of this.deco.bushes) {
        if (inR(b.x, b.y, 40) && !(small && b.under) && !treeGone(g, b.x, b.y)) {
          nat.bush(bushLook3d(b, season, bL), b.x, b.y, relief ? relief.displayAt(b.x, b.y) : 0);
        }
      }
    }
    // Karten-Props mit Delegation auf Busch/Fels (mapprops.js DELEGATE_AS)
    for (const o of propLooks(g, team, this.revealAll)) {
      if (o.kind !== 'bush' && o.kind !== 'rock') continue;
      if (!inR(o.x, o.y, o.single ? 80 : 40)) continue;
      const m = propSolids3d(o, season);
      const h = relief ? relief.displayAt(o.x, o.y) : 0;
      if (m.t === 13) nat.bush(bushLook3d(m.o, season, bL), m.o.x, m.o.y, h);
      else if (m.t === 2) nat.rock(rockLook3d(m.o, season, rL), m.o.x, m.o.y, h);
    }
    this._sc.rebuilds.nature++;
  }

  /** Statische Props, Autos, Bänke und Ballen (Props3D) für den gepufferten Ausschnitt rect neu aufbauen (Kisten laufen je Bild). */
  _rebuildStaticProps(f, rect) {
    const { g, team, relief } = f;
    const season = this._season;
    const pr = this.props3d;
    const pL = this._propL;
    const x0 = rect.x0;
    const y0 = rect.y0;
    const x1 = rect.x1;
    const y1 = rect.y1;
    const inR = (x, y, pad) => x >= x0 - pad && x <= x1 + pad && y >= y0 - pad && y <= y1 + pad;
    const town = g.map.town;
    if (town?.cars) {
      for (const c of town.cars) {
        if (inR(c.x, c.y, 60)) pr.add(carLook3d(c, season, pL), c.x, c.y, relief ? relief.displayAt(c.x, c.y) : 0, null, 'car');
      }
    }
    if (town?.parks) {
      for (const p of town.parks) {
        if (!inR(p.x, p.y, p.r + ISO_PAD)) continue;
        for (const b of parkDeco(p).benches) pr.add(benchLook3d(b, season, pL), b.x, b.y, relief ? relief.displayAt(b.x, b.y) : 0, null, 'bench');
      }
    }
    if (town?.fields) {
      for (const fl of town.fields) {
        if (!inR(fl.x, fl.y, Math.max(fl.w, fl.h) / 2 + 20)) continue;
        for (const b of fieldBales(fl)) {
          if ((!b.only || b.only === season) && inR(b.x, b.y, 30) && !treeGone(g, b.x, b.y)) {
            pr.add(baleLook3d(b, season, pL), b.x, b.y, relief ? relief.displayAt(b.x, b.y) : 0, null, 'bale');
          }
        }
      }
    }
    for (const o of propLooks(g, team, this.revealAll)) {
      if (o.kind === 'bush' || o.kind === 'rock') continue; // laufen über Nature3D
      if (!inR(o.x, o.y, o.single ? 80 : 40)) continue;
      const m = propSolids3d(o, season);
      const h = relief ? relief.displayAt(o.x, o.y) : 0;
      if (m.S) pr.add(m, o.x, o.y, h, o.flag ? propFlagColor(g, o) : null);
      else if (m.t === 6) pr.add(carLook3d(m.o, season, pL), m.o.x, m.o.y, h, null, 'car');
      else if (m.t === 7) pr.add(benchLook3d(m.o, season, pL), m.o.x, m.o.y, h, null, 'bench');
      else if (m.t === 14) pr.add(baleLook3d(m.o, season, pL), m.o.x, m.o.y, h, null, 'bale');
    }
    if (this._christmas) {
      const xd = christmasDeco(g.map);
      for (const t of xd.trees) {
        if (inR(t.x, t.y, 90)) pr.add(xmasTreeLook3d(t, pL), t.x, t.y, relief ? relief.displayAt(t.x, t.y) : 0, null, 'xmas');
      }
      for (const s of xd.snowmen) {
        if (inR(s.x, s.y, 40) && !treeGone(g, s.x, s.y)) pr.add(snowmanLook3d(s, pL), s.x, s.y, relief ? relief.displayAt(s.x, s.y) : 0, null, 'xmas');
      }
      for (const gf of xd.gifts) {
        if (inR(gf.x, gf.y, 30) && !treeGone(g, gf.x, gf.y)) pr.add(giftLook3d(gf, pL), gf.x, gf.y, relief ? relief.displayAt(gf.x, gf.y) : 0, null, 'xmas');
      }
    }
    this._sc.rebuilds.props++;
  }

  /** Statische Gebäude (Town3D: Kartenstadt, Stadt, Werke, Großbauten, Militär, Ausbauten, Ruinen) für rect neu aufbauen. */
  _rebuildStaticTown(f, rect, cityList) {
    const { g, team, known, relief } = f;
    const sc = this._sc;
    sc.fxExtra.length = 0;
    sc.showUnits.length = 0;
    sc.flags.length = 0;
    const x0 = rect.x0;
    const y0 = rect.y0;
    const x1 = rect.x1;
    const y1 = rect.y1;
    const inR = (x, y, pad) => x >= x0 - pad && x <= x1 + pad && y >= y0 - pad && y <= y1 + pad;
    const town = g.map.town;
    const addTownObj = (o) => {
      const h = this._townBaseH(o, relief);
      this._curH = h;
      const hs = g.houseBySrc?.get(o);
      if (hs && hs.ruined && known(hs.x, hs.y)) {
        this._ruin3d(o, false, 1, false);
        return;
      }
      const fort = hs && this.fortShown(hs, known) ? hs : null;
      if (fort) this._fort3d(fort);
      const mesh = this._house3d(o);
      if (mesh && relief && WORKS_KINDS.includes(o.kind)) {
        if (o.mega) {
          for (const p of megaWorksFx(o.kind)) sc.fxExtra.push({ kind: p.kind === 'smoke' ? 'megasmoke' : p.kind === 'spark' ? 'megaspark' : 'steam', x: o.x + p.u, y: o.y + p.v, h: h + p.h, s: p.s, seed: (o.x * 13 + o.y * 7 + p.u) | 0 });
        } else {
          for (const [u, v, uh, s] of worksSteam(o.kind, o.level)) sc.fxExtra.push({ kind: 'steam', x: o.x + u, y: o.y + v, h: h + uh, s, seed: (o.x * 13 + o.y * 7 + u) | 0 });
        }
      }
      if (!mesh && o.part?.t === 'unit') sc.showUnits.push({ u: showUnit(o.part), h });
      if (fort && fort.occupants.length && fort.team >= 0) sc.flags.push({ fort, color: g.teams[fort.team]?.color ?? '#888', h });
      if (relief && o.damage > 0.25) {
        const lift = o.kind === 'town' ? townLift(o.ck, o.level, o.pw, o.ph) - 6 : 46;
        sc.fxExtra.push({ kind: 'citysmoke', x: o.x, y: o.y, h: h + lift, damage: o.damage, seed: (o.x * 17 + o.y * 31) | 0 });
      }
    };
    if (town?.buildings) {
      for (const b of town.buildings) if (inR(b.x, b.y, ISO_PAD)) addTownObj(b);
    }
    if (cityList) {
      for (const b of cityList) addTownObj(b);
    }
    if (g.buildings) {
      for (const b of g.buildings) {
        if (!b.alive || (!g.alwaysVisible(team, b) && !known(b.x, b.y)) || !inR(b.x, b.y, ISO_PAD)) continue;
        this._curH = this._milBaseH(b, relief);
        const fc = g.teams[b.team].color;
        if (!(isCapital(b) && this._hall3d(b, fc))) this._mil3d(b, fc);
        if (isCapital(b) && !this.towns3d.seen.has(b)) {
          this.towns3d.add({ kind: 'quarter', x: b.x, y: b.y, turn: _quarter.turnOf(b), mask: quarterMask(g.grid, b), color: fc, src: b }, () => this._lowest(b.x, b.y, INNER));
        }
      }
    }
    sc.rebuilds.town++;
  }

  /**
   * Durchlauf „Objekte“: Bodenmarken-Leinwand (samt isoFxGround) als Quad über das Gelände blenden, optional Schattenfänger (Tiefe
   * löschen), dann Objekte nach Tiefe (3D-Körper und Billboards) direkt in denselben WebGL-Bildpuffer. Was nicht über blit läuft,
   * landet in der 2D-Zwischenleinwand scratch und kommt oben auf die durchsichtige 2D-Oberfläche.
   * Statische Schichten (Bäume, Büsche/Felsen, Gebäude, Props) nutzen einen gepufferten Ausschnitt-Cache und laden ihre Matrizen
   * nur bei Ausschnittswechsel, Jahreszeit, LOD, Relief-, Räum-, Gebäude-, Prop- oder Nebel-Änderung neu hoch.
   */
  objects3d(f) {
    this.sync3d();
    // Bodenteile der Effekte (Zielringe, Feuerschein, Druckring) noch in die Bodenmarken-Leinwand unter die Objekte
    if (this.dctx) {
      f.ctx = this.dctx;
      f._fxGround = this.decalPass(f, () => this.isoFxGround(f));
    }
    const ctx = (f.ctx = this.ctx);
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
    const christmas = !!f.g.weather?.christmas;
    this._christmas = christmas;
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
    const season = this.season;
    const sun = this.sun.on && !this.cubes;
    this.shadow3d = sun;
    setGlossFrame(this.mood, this.hdr, this.glossOn !== false); // Glanz: Himmel, Sonne, Klassen, HDR (shade3d.js)
    this.units3d.begin(light);
    this.wrecks3d.begin(light);
    this.fxExtra.length = 0;

    // Statische Instanzen-Cache: gepuffertes Rechteck und Prüfwerte je Schicht
    const cache = this._sc;
    const R = f.R;
    const reliefVer = relief?.version ?? 0;
    const rectMiss = !cache.rect || R.x0 < cache.rect.x0 || R.y0 < cache.rect.y0 || R.x1 > cache.rect.x1 || R.y1 > cache.rect.y1;
    const baseDirty = rectMiss || cache.map !== f.g.map || cache.deco !== this.deco || cache.relief !== relief || cache.reliefVer !== reliefVer || cache.team !== f.team || cache.reveal !== f.reveal;
    if (rectMiss) {
      cache.rect = { x0: R.x0 - STATIC_CACHE_MARGIN, y0: R.y0 - STATIC_CACHE_MARGIN, x1: R.x1 + STATIC_CACHE_MARGIN, y1: R.y1 + STATIC_CACHE_MARGIN };
    }
    const rect = cache.rect;
    const seasonDirty = cache.season !== season || cache.christmas !== christmas;
    const clrSt = clearStamp(f.g, rect);
    const fogSt = fogExploredStamp(f.g, f.team, f.reveal, rect);
    const prpSt = propStamp(f.g, f.team, f.reveal);
    const treeLod = cam.zoom < this.trees3d.lodZoom;
    const rot4 = f.g.map.town?.buildings?.length ? (cam.rot | 0) & 3 : 0;
    const treeSt = mixH(clrSt, cityTreesStamp(f.g, fogSt));
    const treesDirty = baseDirty || seasonDirty || cache.treeLod !== treeLod || cache.rot4 !== rot4 || cache.treeStamp !== treeSt;
    const bushSmall = cam.zoom < 0.6;
    const natSt = mixH(clrSt, prpSt);
    const bushLod = cam.zoom < this.nature3d.lodZoom;
    const natureDirty = baseDirty || seasonDirty || cache.bushSmall !== bushSmall || cache.bushLod !== bushLod || cache.natureStamp !== natSt;
    const townCoarse = cam.zoom < this.towns3d.lodZoom;
    if (this._dmgGame !== f.g) {
      this.dmgWatch.reset();
      this.fx3d.ruinBursts.length = 0;
      this._dmgFxGen = 0;
      this._dmgGame = f.g;
    }
    this.damageEvents = scanDamage(f.g, this.dmgWatch);
    const twnSt = this._townStamp(f, fogSt);
    const townDirty = baseDirty || cache.townCoarse !== townCoarse || cache.townStamp !== twnSt;
    const propSt = mixH(clrSt, prpSt);
    const propsDirty = baseDirty || seasonDirty || cache.propStamp !== propSt;

    this.trees3d.begin(light, season, cam.zoom, !treesDirty, christmas);
    // Stadthäuser: Sonne, Schnee, Nacht und Schattenstärke wie Boden und Schattenfänger; Höhe wie das Billboard (baseHeight)
    this.towns3d.begin({ light, snow: season === 'winter' ? 1 : 0, night: this.night3d, shade: BALANCE.shadows3d.opacity[this.mood ?? 'none'] ?? BALANCE.shadows3d.opacity.none }, cam.zoom, !townDirty);
    this.nature3d.begin(light, season, !natureDirty, cam.zoom);
    if (!this.cubes) this.grass3d.update(this, relief, f.now / 1000, light, season);
    else this.grass3d.group.visible = false;
    this.props3d.begin(light, !propsDirty);
    // Brücken und Furtstangen (bridge3d.js): Brücke auf Fahrbahnhöhe über dem Wasser, Furtstange im Wasser
    this.bridges3d.begin(light);

    // Hochspannungsleitung (feste Karten): Linien von Mast zu Mast mit dem Gelände am Mast, gezeichnet mit den Objekten (Tiefentest)
    const net = mapPylons(this.game.map);
    this.wires3dShown = !!net?.size && !this.cubes;
    this.wires3d.mesh.visible = false;
    if (this.wires3dShown) this.wires3d.update(net, (x, y) => (relief ? relief.displayAt(x, y) : 0), (x, y) => f.inRect(x, y, 700));

    // Nur geänderte statische Schichten für den gepufferten Ausschnitt neu aufbauen
    if (treesDirty || natureDirty || townDirty || propsDirty) {
      const cityList = treesDirty || townDirty ? cityBuildings(f.g, f.team, f.known, (x, y, pad = 0) => x >= rect.x0 - ISO_PAD - pad && x <= rect.x1 + ISO_PAD + pad && y >= rect.y0 - ISO_PAD - pad && y <= rect.y1 + ISO_PAD + pad) : null;
      if (treesDirty) this._rebuildStaticTrees(f, rect, cityList);
      if (natureDirty) this._rebuildStaticNature(f, rect);
      if (townDirty) this._rebuildStaticTown(f, rect, cityList);
      if (propsDirty) this._rebuildStaticProps(f, rect);
      cache.map = f.g.map;
      cache.deco = this.deco;
      cache.relief = relief;
      cache.reliefVer = reliefVer;
      cache.season = season;
      cache.christmas = christmas;
      cache.team = f.team;
      cache.reveal = f.reveal;
      cache.treeLod = treeLod;
      cache.rot4 = rot4;
      cache.treeStamp = treeSt;
      cache.bushSmall = bushSmall;
      cache.bushLod = bushLod;
      cache.natureStamp = natSt;
      cache.townCoarse = townCoarse;
      cache.townStamp = twnSt;
      cache.propStamp = propSt;
    }

    // Dynamische Anteile statischer Gebäude je Bild einspielen (Dampf/Schadensrauch, Großbau-Ausstellungsstücke, wehende Fahnen)
    for (let i = 0; i < cache.fxExtra.length; i++) {
      const q = cache.fxExtra[i];
      if (f.inRect(q.x, q.y, ISO_PAD)) this.fxExtra.push(q);
    }
    for (let i = 0; i < cache.showUnits.length; i++) {
      const q = cache.showUnits[i];
      if (f.inRect(q.u.x, q.u.y, ISO_PAD)) this.units3d.show(q.u, q.h, 0, null, f.now);
    }
    if (cache.flags.length) {
      const tSec = f.now / 1000;
      for (let i = 0; i < cache.flags.length; i++) {
        const q = cache.flags[i];
        if (f.inRect(q.fort.x, q.fort.y, ISO_PAD)) {
          this._curH = q.h;
          this._flag3d(q.fort, q.color, tSec);
        }
      }
    }

    // Dynamische Hooks für isoObjects setzen; statische Schichten sind bereits aus dem Cache gefüllt (staticCacheMask = 15)
    this.staticCacheMask = 15;
    this.unit3d = this._unit3d;
    this.wreck3d = this._wreck3d;
    this.ruin3d = this._ruin3d;
    this.animal3d = this._animal3d;
    this.crate3d = this._crate3d;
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
      this.staticCacheMask = 0;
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
    if (!townDirty) {
      // Vorbau (Pakete „Static“, „Rest-Spitzen“): Stadt-Geometrien und Einheiten-Geometrien abwechselnd zuerst, jeweils nur solange das Bild billig ist
      const w = BALANCE.townWarm3d;
      this._warmFlip = !this._warmFlip;
      for (const sys of this._warmFlip ? [this.towns3d, this.units3d] : [this.units3d, this.towns3d]) {
        if (performance.now() - this._frameT0 >= w.startBelowMs) break;
        sys.warmStep(w.budgetMs);
      }
    }
    this.nature3d.end();
    this.props3d.end();
    this.bridges3d.end();
    bb.end();
    const gl = this.gl;
    gl.autoClear = false;
    try {
      // 1. Bodenmarken (isoGround, isoMarks, isoShadows, isoFxGround) als Quad über das Gelände blenden
      if (this.decalCanvas && this.camera.fov > 0 && this.decalUV) {
        this.screen3d.drawDecalsProjected(gl, this.decalCanvas, this.cam3, this.decalUV[0], this.decalUV[1]); // Perspektive
      } else if (this.decalCanvas) this.screen3d.drawDecals(gl, this.decalCanvas);
      if (sun) {
        // 2. Schattenkarte und Schattenfänger (Ebene CATCH, Tiefe vorher leeren gegen Z-Kampf mit dem Gelände)
        this.sun.setMood(this.mood);
        this.sun.update(this.cam3, light, relief);
        // Schattenkarte nur neu, wenn sich etwas ändert (Signatur: Kamera, Licht, Stufe, Werfer), eine statische Schicht neu gebaut ist
        // oder dynamische Werfer im Bild stehen; trifft praktisch nur bei Pause oder ruhigem Bild ohne Einheiten
        const moved = this.sun.changed(this.objScene, light);
        const rebuilt = treesDirty || natureDirty || townDirty || propsDirty;
        const dyn = this.units3d.count > 0 || this.wrecks3d.count > 0 || this.towns3d.dynCount > 0 || this.nature3d.counts.animal > 0 || (this.props3d.counts.crate ?? 0) > 0;
        this.shadowRedraw = moved || rebuilt || dyn;
        if (this.shadowRedraw) gl.shadowMap.needsUpdate = true;
        gl.clearDepth();
        this.cam3.layers.set(CATCH);
        gl.render(this.objScene, this.cam3);
        this.cam3.layers.set(0);
      }
      // 3. Tiefe leeren und Objekte (Ebene 0) direkt in denselben WebGL-Bildpuffer zeichnen; Tiefe bleibt für Effekte/Wetter/Lichter
      gl.clearDepth();
      gl.render(this.objScene, this.cam3);
      // 4. Umrisslinien über die Objekte (vor Nebel und Wetter, die sie mit abdecken)
      if (this.outlineOn && !this.cubes) {
        this.outline3d.draw(gl, this.groundScene, this.objScene, this.cam3, this.billboards.mesh, BALANCE.post3d.lines || !this.postOn);
        this.outlineDrawn = true;
      }
    } finally {
      this.cam3.layers.set(0);
      gl.autoClear = true;
    }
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

  /** Durchlauf „Nebel“: Kriegsnebel auf dem Höhennetz direkt in den WebGL-Bildpuffer (fog3d.js; Tiefe aus „Objekte“ bleibt). */
  fog3dPass(f) {
    if (f.reveal) return;
    this.sync3d();
    this.fog3d.update(this.fogData(f.g.fog[f.team]), f.now / 1000);
    const gl = this.gl;
    gl.autoClear = false;
    try {
      gl.render(this.fogScene, this.cam3);
    } finally {
      gl.autoClear = true;
    }
  }

  /**
   * Durchlauf „Wetter“: Wetterschleier, Regen/Schnee/Nebelbänke (weather3d.js, Tiefentest gegen „Objekte“) und Lichtstimmung
   * (screen3d.js, pixelgleich zu mood.js) direkt im WebGL-Bildpuffer.
   */
  weather3dPass(f) {
    const cam = this.camera;
    const gl = this.gl;
    const sh = this.weather3d.update(cam, f.relief, f.g.weather, f.now / 1000, f.dpr);
    if (sh.rain + sh.snow > 0.01) {
      this.sync3d();
      this.screen3d.drawVeil(gl, sh);
      this.weatherRoot.updateMatrixWorld();
      gl.autoClear = false;
      try {
        gl.render(this.weatherScene, this.cam3);
      } finally {
        gl.autoClear = true;
      }
    }
    this.screen3d.drawMood(gl, this.mood, this.cssW, this.cssH);
  }

  /**
   * Gefechtslichter dieses Bildes (Explosionen, Mündungsfeuer; auf mid/high auch Brände von Wracks und Häusern):
   * Die stärksten N Quellen (selectCombatLights) landen in POINT_LIGHT_UNIFORMS (setPointLights) für Boden und Objekte;
   * nur Quellen jenseits von N bleiben als additive Bodenflecken (_combatSpots). Stufe low: uPtN = 0, alle Mündungslichter als Flecken.
   */
  _updateCombatLights(f) {
    const cam = this.camera;
    const c = cam.screenToWorldFlat(this.cssW / 2, this.cssH / 2);
    const fk = flashOf(this.mood);
    const shown = (x, y, t) => t === f.team || f.seen(x, y);
    const flashes = fk > 0 ? flashSources(f.g.effects, shown, c.x, c.y) : [];
    const on = !!this.pointLightsOn && !this.cubes;
    if (on && fk > 0) {
      const fires = fireSources(f.g, f.team, f.seen, f.now / 1000, f.inRect);
      const { points, spots } = selectCombatLights(flashes.concat(fires), c.x, c.y, this.pointLightMax);
      const relief = f.relief;
      this.pointLightCount = setPointLights(points, (x, y) => (relief ? relief.displayAt(x, y) : 0), this.mood, this.hdr, true);
      this._combatSpots = spots;
      this.flashCount = spots.length;
    } else {
      this.pointLightCount = setPointLights(null, null, this.mood, this.hdr, false);
      this._combatSpots = flashes;
      this.flashCount = flashes.length;
    }
    return this._combatSpots;
  }

  /**
   * Durchlauf „Lichter“ (nach „Wetter“, also über der Lichtstimmung): leuchtende Fenster und Lampen der Gebäude (Ebene GLOW, Baukasten
   * mit setKitGlow, Tiefentest gegen „Objekte“) und Lichtflecken der Laternen/Häuser sowie Gefechtslicht-Quellen jenseits von N
   * (auf Detailstufe low: alle Mündungsfeuer/Explosionen) rein additiv direkt in den WebGL-Bildpuffer (Nebeldämpfung im Shader).
   */
  lights3dPass(f) {
    const k = glowOf(this.mood);
    this.lights3d.hdr = this.hdr; // leuchtende Fenster und Lampen über 1 (BALANCE.post3d.emit)
    const cam = this.camera;
    const c = cam.screenToWorldFlat(this.cssW / 2, this.cssH / 2); // Bildmitte (Lichtflecken nach Abstand gekürzt)
    const fk = flashOf(this.mood);
    const flashes = this._combatSpots ?? this._updateCombatLights(f);
    const xmasLights = [];
    if (f.g.weather?.christmas) {
      const xk = k > 0 ? Math.max(0.7, k) : 0.35;
      for (const p of christmasDeco(f.g.map).lights) {
        if (f.inRect(p.x, p.y, 120)) xmasLights.push({ ...p, mul: xk });
      }
    }
    if (!(k > 0) && !flashes.length && !xmasLights.length) {
      this.lights3d.count = 0;
      return;
    }
    this.sync3d();
    const relief = f.relief;
    const has3d = (o) => o.kind === 'town' || hasMapTown3d(o);
    const list = k > 0 ? lightSources(f.items, c.x, c.y, has3d) : [];
    for (const p of flashes) p.mul = fk;
    this.lights3d.update(flashes.concat(xmasLights, list), k, (x, y) => relief.displayAt(x, y), !f.reveal); // Mündungsfeuer zuerst (Platz im Puffer)
    this.lightsRoot.updateMatrixWorld();
    const gl = this.gl;
    gl.autoClear = false;
    try {
      if (k > 0) {
        setKitGlow(this.lights3d.windowGlow(k), BALANCE.lights3d.windowColor, this.fog3d.uniforms.uFog.value, !f.reveal);
        this.cam3.layers.set(GLOW);
        gl.render(this.objScene, this.cam3); // Schattenkarte nicht neu (autoUpdate aus), additiv + Tiefentest gegen „Objekte“
        this.cam3.layers.set(0);
        setKitGlow(0);
      }
      gl.render(this.lightsScene, this.cam3);
    } finally {
      setKitGlow(0);
      this.cam3.layers.set(0);
      gl.autoClear = true;
    }
  }

  /**
   * Durchlauf „Effekte“: Bodenteile (isoFxGround) wurden bereits vor „Objekte“ in decalCanvas gemalt; hier laufen Feuerbälle,
   * Leuchtspuren, Granaten, Rauch und Feuer als Teilchen in three (fx3d.js) direkt im WebGL-Bildpuffer mit Tiefentest gegen „Objekte“,
   * danach Minen und Wegziel auf der 2D-Oberfläche.
   */
  fx3dPass(f) {
    // HDR-Zwischenbild: Gelände und Objekte bei 1 abschneiden (wie im 8-Bit-Bild, Nacht und Winter unverändert); Werte über 1 erst
    // ab hier, von leuchtenden Effekten und Lichtern (post3d.js clamp, BALANCE.post3d.emit)
    if (this.hdr) {
      this.post3d.clamp(this.gl);
      glossLift(this.gl); // Glanz über Weiß (Alpha aus glossOut) nach der Klemme zurück (shade3d.js)
    }
    this.sync3d();
    const g = this.game;
    const relief = f.relief;
    const onBridge = g.bridges?.length ? (x, y) => !!bridgeUnder(g, x, y) : null;
    const ground = (x, y) => {
      const br = g.bridges?.length ? bridgeUnder(g, x, y) : null; // auf einer Brücke: ihre Fahrbahn (wie screenAt)
      return br ? br.deckH : relief.displayAt(x, y);
    };
    const waterAt = (x, y) => isWaterImpact(relief, x, y, onBridge ? onBridge(x, y) : false);
    const { shells, ups } = f._fxGround ?? this.isoFxGround(f);
    f._fxGround = null;
    const smokes = this.isoSmokes(f);
    const fx = this.fx3d;
    fx.hdr = this.hdr; // leuchtende Effekte über 1 (BALANCE.post3d.emit)
    fx.night = this.night3d; // Stärke des Feuerscheins im Rauch (BALANCE.fx3d.fireLit)
    fx.moodMult = MOODS[this.mood]?.mult ?? null; // Leuchtendes behält bei HDR seine Farbe unter der Lichtstimmung
    this.fxRoot.updateMatrixWorld();
    fx.begin(this.cam3, this.fxRoot, this.camera.zoom, f.dpr, this.lightVec(), g.time);
    aftermath3d(fx);
    if (this.damageEvents.length && this._dmgFxGen !== this.dmgWatch.gen) {
      this._dmgFxGen = this.dmgWatch.gen;
      const evShown = (ev) => ev.ref?.team === f.team || f.seen(ev.x, ev.y);
      const added = ruinBurstsFromEvents(this.damageEvents, g.time, evShown, ground);
      if (added.length) fx.ruinBursts.push(...added);
    }
    if (fx.ruinBursts.length) fx.ruinBursts = pruneRuinBursts(fx.ruinBursts, g.time);
    const ruinBudget = { left: BALANCE.fx3d.ruin.maxParticles };
    if (fx.ruinBursts.length) ruinBursts3d(fx, fx.ruinBursts, f.inRect, ruinBudget);
    for (const p of shells) shell3d(fx, p, ground);
    for (const m of this.visibleMissiles(f)) missile3d(fx, m, ground, this.missileLift(m), this.missileLift(m, MISSILE_TRAIL));
    for (const e of ups) effect3d(fx, e, ground, waterAt);
    if (g.grid?.ford) {
      for (const u of fordVehicles(g.units, g.grid, relief, onBridge, f.shown)) {
        if (f.inRect(u.x, u.y, 60)) fordWake3d(fx, u, RELIEF.water, g.time);
      }
    }
    const t = f.now / 1000;
    for (const q of smokes) smoke3d(fx, q, t, ground);
    for (const q of this.fxExtra) {
      if (q.kind === 'steam') steam3d(fx, q, t);
      else if (q.kind === 'megasmoke') megaSmoke3d(fx, q, t);
      else if (q.kind === 'megaspark') megaSpark3d(fx, q, t);
      else if (damageStage(q.damage) < 3) citySmoke3d(fx, q, t);
    }
    if (ruinBudget.left > 0) {
      const cc = this.camera.screenToWorldFlat(this.cssW / 2, this.cssH / 2);
      for (const b of stage3Buildings(g, f.team, f.seen, f.inRect, cc.x, cc.y)) {
        if (ruinBudget.left <= 0) break;
        stage3Fire3d(fx, b, t, ground, ruinBudget);
      }
    }
    if (fx.soft && fx.after > 0) {
      // Staubfahnen hinter fahrenden Fahrzeugen (Paket FX; Detailstufe Mittel/Hoch)
      const dc = this.camera.screenToWorldFlat(this.cssW / 2, this.cssH / 2);
      for (const u of trailVehicles(g.units, f.shown, f.inRect, dc.x, dc.y)) vehicleDust3d(fx, u, ground);
    }
    fx.end();
    if (fx.n > 0) {
      // Farbe und Tiefe aus „Objekte“ bleiben stehen: 3D-Körper davor verdecken Effekte
      const gl = this.gl;
      gl.autoClear = false;
      try {
        gl.render(this.fxScene, this.cam3);
      } finally {
        gl.autoClear = true;
      }
    }
    const { ctx, cam, dpr, z } = f;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const q of smokes) {
      if (!q.mine) continue;
      const p = cam.projectUp(q.x, q.y, q.lift);
      drawMine(ctx, p.x, p.y, z * 0.6);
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

  /** Partie beendet: WebGL-Leinwand aus dem DOM nehmen, Kontext und Grafikspeicher freigeben. */
  dispose() {
    this._disposed = true;
    for (const m of this._prewarmKeep ?? []) m.dispose();
    this._prewarmKeep = null;
    this.ground3d.dispose();
    this.tracks3d.dispose();
    this.fx3d.dispose();
    this.billboards.dispose();
    this.units3d.dispose();
    this.wrecks3d.dispose();
    this.trees3d.dispose();
    this.towns3d.dispose();
    this.nature3d.dispose();
    this.grass3d.dispose();
    this.props3d.dispose();
    this.bridges3d.dispose();
    this.ways3d.dispose();
    this.outline3d.dispose();
    this.fog3d.dispose();
    this.weather3d.dispose();
    this.lights3d.dispose();
    this.screen3d.dispose();
    this.post3d.dispose();
    this.sun.dispose();
    this.gl.domElement?.remove?.();
    if (this.canvas?.style) this.canvas.style.background = '';
    this.gl.dispose();
    this.gl.forceContextLoss();
  }

  /**
   * Prüfung (tools/smoke-3d.mjs): je Würfel Bildlage über three (Vector3.project) und über camera.worldToScreen, Abweichung d in px.
   * Setzt die three-Kamera aus dem aktuellen Stand von Camera.
   */
  probe() {
    if (!this.probes) return [];
    this.cam3 = this.camera.fov > 0 ? this.cam3p : this.cam3o;
    syncIsoCamera(this.cam3, this.camera);
    return this.probes.map((p) => {
      const a = projectWorld(this.groundRoot, this.cam3, this.camera, p.x, p.y, p.h);
      const b = this.camera.worldToScreen(p.x, p.y);
      // im Bild (± 100 px): nur dort zählt die Abweichung (mit Perspektive liegen ferne Kartenecken hinter oder neben der Kamera)
      const c = this.camera;
      const vis = b.x > -100 && b.x < c.viewW + 100 && b.y > -100 && b.y < c.viewH + 100 && c.scaleAt(p.x, p.y, p.h) > 0 && c.scaleAt(p.x, p.y, p.h) < c.zoom * 20;
      return { name: p.name, x: p.x, y: p.y, h: p.h, three: a, cam: b, d: Math.hypot(a.x - b.x, a.y - b.y), vis };
    });
  }
}

/** 3D-Renderer bauen (deckende WebGL-Leinwand direkt hinter der 2D-Oberflächenleinwand). Ohne WebGL (oder bei einem Fehler) null. */
export function make3D(canvas, game, camera, team, opts = {}) {
  try {
    // ohne Kantenglättung: wie der alte WebGL-Boden; MSAA kostete im Software-WebGL das Doppelte, bei Pixeldichte 2 kaum sichtbar
    const gl = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: false, alpha: false, powerPreference: 'high-performance' });
    return new Renderer3D(canvas, game, camera, team, gl, opts);
  } catch (e) {
    console.warn('3D nicht verfügbar, zeichne klassisch:', e?.message ?? e);
    return null;
  }
}
