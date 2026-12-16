// Bootstrap (docs/archiv/verlauf.md §5 main.js): Startmenü, Spiel erzeugen, Schleife, URL-Parameter, Service Worker.
// URL: ?seed=N (feste Karte) · ?river=0|1 (Fluss) · ?speed=N (Startgeschwindigkeit) · ?debug=1 (Karte aufgedeckt, M = +1000, bis 10×) · ?perf=1 (Messanzeige, F3).
// Debug: ?mood=morning|day|evening|night (Lichtstimmung) · ?weather=summer|autumn|winter|christmas (Jahreszeit) · ?wx=clear|rain|fog|snow (Wetter sofort, ohne Wechsel).
import { BALANCE } from './data/balance.js';
import { Game } from './game/game.js';
import { loadMap } from './ui/mapstore.js';
import { AI } from './ai/ai.js';
import { createLoop } from './core/loop.js';
import { Sound } from './audio/sound.js';
import { Camera, TILT_MIN, TILT_MAX } from './render/camera.js';
import { MAX_DPR_SHARP, MAX_DPR_FAST } from './render/renderer.js';
import { Minimap } from './render/minimap.js';
import { Controller } from './ui/controller.js';
import { Input } from './ui/input.js';
import { Hud } from './ui/hud.js';
import { CityPanel, MarketPanel } from './ui/citypanel.js';
import { ResearchPanel } from './ui/researchpanel.js';
import { FlowPanel } from './ui/flowpanel.js';
import { showStartMenu, showPause, showHelp, showEnd, showReplayEnd, hideOverlay, readLowRes, readShadows, readDetail, readFrameCap, readDof, readShake } from './ui/menu.js';
import { pickMood, MOOD_SETTINGS } from './render/mood.js';
import { snapshotGame, restoreGame, SAVE_FORMAT } from './game/savegame.js';
import { pack, unpack } from './core/snapshot.js';
import * as saves from './ui/saves.js';
import { matchStart, matchResume, finishMatch, gameInfo } from './ui/match.js';
import { GAME_VERSION } from './version.js';
import { WEATHER_NAMES, WEATHER_SETTINGS } from './game/weather.js';
import { strikeJets } from './game/airstrike.js';
import { PerfMeter, PerfPanel, watchInput } from './ui/perfmeter.js';
import { hasWebGL2, showNoWebGL2 } from './ui/menu/nowebgl.js';
import { startReplay, canContinue, replayBody, replayError } from './game/replay.js';
import { createPlayback } from './game/replayplay.js';
import { replayFileName, describeReplay, offerReplay, pickReplayFile, readReplayFile } from './ui/replayfile.js';
import { ReplayBar } from './ui/replaybar.js';
import { fmtTime } from './ui/menu/common.js';
import { simErrorReport, showSimError } from './ui/simerror.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
let triggerSimError = DEBUG && params.get('simerror') === '1';
const REVEAL = DEBUG && params.get('fog') !== '1'; // Debug deckt die Karte auf; `fog=1` behält den Nebel (Sicht prüfen)
// Gewertete Partien (Match-Start, ui/match.js, MS1/MS2): nur mit einem Token des Kontos. Sie starten mit dessen Kasse (w0) und
// melden am Ende den Endstand. Das Token wird erst dann verbraucht. Der Stand merkt es lokal (meta.match): ein fortgesetzter
// Stand bleibt gewertet, solange das Token auf diesem Gerät noch im Vorrat ist. Alle anderen Partien (Gast, kein Vorrat,
// Fortsetzen ohne Token) laufen ungewertet mit dem Startbetrag. Mit ?debug=1 nie gewertet.
const UNRATED_NOTE = 'Diese Partie zählt nicht für die Kasse (ohne Konto oder ohne gewertetes Token).';
const URL_SEED = Number.parseInt(params.get('seed'), 10);
const URL_SPEED = Number.parseFloat(params.get('speed'));
// Belastungstest (?stress=1 bzw. ?stress=Minuten, 1 bis 30): statt des Startmenüs eine Eroberung mit 4 KIs (auch Blau), so viele
// Spielminuten vorgespult (Standard 10: etwa 120 Einheiten, 70 Gebäude), Karte aufgedeckt, nie gewertet, nie gespeichert.
// Seed fest 7 (oder ?seed=), damit jede Messung auf jedem Gerät dieselbe Lage zeigt. Zum Messen mit ?perf=1 bzw. F3.
const STRESS_ARG = Number.parseInt(params.get('stress'), 10);
const STRESS_MIN = !params.has('stress') ? 0 : STRESS_ARG > 1 ? Math.min(30, STRESS_ARG) : 10;
const SPEEDS = DEBUG ? [1, 2, 3, 5, 10] : [1, 2, 3];
const HUMAN = 0; // Blau
// Ansicht 3D mit three.js ist die einzige Darstellung (Paket „Alte Maler entfernen“): three.js lädt beim Start. Ohne WebGL2 oder
// wenn three.js nicht lädt, zeigt das Spiel statt des Menüs eine Meldung (ui/menu/nowebgl.js). &cubes=1 zeigt die Prüfwürfel (tools/smoke-3d.mjs).
let R3D = null; // Modul render3d/renderer3d.js
let noGL = hasWebGL2() ? '' : 'kein WebGL2-Kontext';
if (!noGL) R3D = await import('./render3d/renderer3d.js').catch((e) => ((noGL = `three.js nicht geladen (${e?.message ?? e})`), null));
/** Renderer der Partie (3D); null, wenn WebGL2 doch nicht angelegt werden kann. */
function makeRenderer(game, camera) {
  const fov = params.has('fov') ? Number(params.get('fov')) || 0 : BALANCE.camera3d.fov; // Perspektive (Grad); ?fov=0 parallel wie früher
  return R3D.make3D(canvas, game, camera, HUMAN, { cubes: params.get('cubes') === '1', post: params.get('post') !== '0', hdr: params.get('hdr') !== '0', bloom: params.get('bloom') !== '0', aa: params.get('aa') !== '0', dof: dofOn, shake: shakeOn, fog: params.get('fog') !== '0', shadows: shadowLevel, detail: detailLevel, fov });
}
const AI_TEAM = 1; // Rot

const canvas = document.getElementById('view');
const hudRoot = document.getElementById('hud');
const overlay = document.getElementById('overlay');

const sound = new Sound(); // Ton (PRD §14): ein Sound-Objekt für alle Partien, der AudioContext entsteht erst bei der ersten Geste
const levelCtl = { get: (kind) => sound.getLevel(kind), set: (kind, v) => sound.setLevel(kind, v) }; // Regler im Pausenmenü (seit v5.68)
// Android/Chrome: Ein Fingertipp gibt erst bei pointerup/touchend die Nutzergeste frei, pointerdown allein reicht nicht
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, () => sound.unlock(), { capture: true });
// F3: Messanzeige an/aus, im ganzen Fenster und jederzeit (auch im Start- und Pausenmenü); sonst öffnet der Browser seine Suche
window.addEventListener('keydown', (e) => {
  if (e.key !== 'F3' || e.repeat) return;
  e.preventDefault();
  app.togglePerf();
}, { capture: true });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) sound.ctx?.suspend?.().catch?.(() => {});
  else if (sound.on) sound.ctx?.resume?.().catch?.(() => {});
});
hudRoot.addEventListener('click', (e) => {
  if (e.target.closest('button')) sound.click();
});

let session = null; // laufendes Spiel: { game, ai, camera, renderer, minimap, controller, hud, input, loop, … }
// Nur mit ?debug=1: Zugriff für Browser-Prüfungen (tools/smoke.mjs, Playwright), z. B. window.__frontline.session().game (seit v5.81)
if (DEBUG) window.__frontline = { session: () => session };
let settings = { difficulty: 'normal', winPoints: BALANCE.winPoints, weather: 'random', mood: 'random', research: true, river: true };
// Bildauflösung „Leistung“ (Start- und Pausenmenü, ?lowres=1): nur Darstellung, gehört nicht zur Partie und nicht in den Spielstand
let lowRes = readLowRes();
const pixelCap = () => (lowRes ? MAX_DPR_FAST : MAX_DPR_SHARP);
/** Bildauflösung umschalten: wirkt sofort auf Renderer und Minimap der laufenden Partie (Pausenmenü). */
function setLowRes(on) {
  lowRes = on;
  if (!session) return;
  session.renderer.setMaxDpr(pixelCap());
  session.minimap.setMaxDpr(pixelCap());
}
// Schatten der Ansicht 3D (Pausenmenü „Schatten (3D)“, ?shadows=off|mid|high): nur Darstellung, wirkt sofort, gemerkt in prefs.js
let shadowLevel = readShadows();
// Detail der Ansicht 3D (Pausenmenü „Detail (3D)“, ?detail=low|mid|high): grobe Bäume, Wetterteilchen, Rauchschwaden; wirkt sofort
let detailLevel = readDetail();
// Bildrate (Pausenmenü „Bildrate“, ?fps=30|60|off): höchstens so viele Bilder je Sekunde, Standard 60; wirkt sofort
let frameCap = readFrameCap();
const maxFps = () => BALANCE.frameCap.levels[frameCap];
// Tiefenschärfe (Pausenmenü „Tiefenschärfe“, ?dof=0|1): Tilt-Shift an/aus, wirkt nur auf Detail Hoch; wirkt sofort
let dofOn = readDof();
// Bildschirmwackeln (Pausenmenü „Bildschirmwackeln“, ?shake=0|1): Kamerawackeln bei großen Einschlägen; wirkt sofort
let shakeOn = readShake();
/** Pausenmenü „Grafik“: Bildauflösung, Schatten- und Detailstufe, Tiefenschärfe, Bildschirmwackeln, Bildrate. */
const displayCtl = {
  get: () => lowRes,
  set: (on) => setLowRes(on),
  // Messanzeige (Bildrate, Bildzeiten) wie F3; perfOn wird erst weiter unten gesetzt, der Zugriff erfolgt aber erst im Menü
  perf: {
    get: () => perfOn,
    set: (on) => {
      if (on !== perfOn) app.togglePerf();
    },
  },
  shadows: {
    get: () => shadowLevel,
    set(level) {
      shadowLevel = level;
      session?.renderer.setShadows?.(level);
    },
  },
  detail: {
    get: () => detailLevel,
    set(level) {
      detailLevel = level;
      session?.renderer.setDetail?.(level);
    },
  },
  dof: {
    get: () => dofOn,
    set(on) {
      dofOn = on;
      session?.renderer.setDof?.(on);
    },
  },
  shake: {
    get: () => shakeOn,
    set(on) {
      shakeOn = on;
      session?.renderer.setShake?.(on);
    },
  },
  fps: {
    get: () => frameCap,
    set(level) {
      frameCap = level;
      if (session) session.loop.maxFps = maxFps();
    },
  },
};

function nearestSpeedIndex(v) {
  let best = 0;
  for (let i = 1; i < SPEEDS.length; i++) {
    if (Math.abs(SPEEDS[i] - v) < Math.abs(SPEEDS[best] - v)) best = i;
  }
  return best;
}

function resume() {
  if (session) session.loop.paused = false;
}

function clearCanvas() {
  const ctx = canvas.getContext('2d');
  ctx?.clearRect(0, 0, canvas.width, canvas.height);
}

function stopSession() {
  const s = session;
  if (!s) return;
  session = null;
  sound.detach();
  s.loop.stop();
  s.input.destroy();
  window.removeEventListener('resize', s.onResize);
  s.cityPanel?.destroy();
  s.market?.destroy();
  s.research?.destroy();
  s.flow?.destroy();
  s.replayBar?.destroy();
  hudRoot.classList.remove('watch');
  s.hud.destroy();
  s.renderer.dispose?.(); // 3D: three-Leinwand und WebGL freigeben
  clearCanvas();
}

/** Startmenü mit Spielständen und „Replay ansehen …“. */
function showMenu() {
  showStartMenu(overlay, startGame, { resume: resumeOffer, replay: openReplay });
}

function quitToMenu() {
  stopSession();
  showMenu();
}

// ---- Spielstand (Gerät + Webspace, ui/saves.js) ----------------------------------------------------------------

const AUTOSAVE_MS = 90000; // Takt der Autospeicherung (Echtzeit, nur bei laufendem Spiel)
const SAVE_BLOCKED = 'Simulationsfehler: Dieser Lauf wird nicht gespeichert.';
const MIN_SAVE_TIME = 20; // erst ab dieser Spielzeit (s) lohnt ein Stand

/**
 * Stand der laufenden Partie packen. Liefert null, wenn es nichts zu speichern gibt (Ende ohne `ended`, zu früh, Debug).
 * Der Endstand (ended = true) wird einmal nach dem Spielende geschrieben. Die erste Speicherung legt die Partie als Stand an
 * (id, Name „Partie TT.MM.JJJJ HH:MM“, createdAt); danach schreibt jede Speicherung in diesen Stand. copyName (seit SP3,
 * „Speichern unter …“): legt stattdessen einen neuen Stand mit neuer id und diesem Namen an, in den die Partie weiterschreibt.
 */
async function captureSave(s, ended = false, copyName = null) {
  const g = s.game;
  if (s.loop.inconsistent || DEBUG || (!ended && (s.ended || g.winner !== null || g.time < MIN_SAVE_TIME))) return null;
  const newSlot = copyName !== null || !s.saveId;
  const now = Date.now();
  const cam = s.camera;
  const body = {
    format: SAVE_FORMAT,
    settings: s.settings,
    view: { x: cam.x, y: cam.y, zoom: cam.zoom, rot: cam.rot, turn: cam.turn, tilt: cam.tilt, speed: s.loop.speed }, // turn, tilt: freie Kamera (Ansicht 3D)
    snap: snapshotGame(g, s.ai),
  };
  const meta = {
    id: newSlot ? saves.newSaveId() : s.saveId,
    name: copyName ?? (newSlot ? saves.defaultName(new Date(now)) : s.saveName),
    version: GAME_VERSION,
    format: SAVE_FORMAT,
    createdAt: newSlot ? now : s.createdAt,
    updatedAt: now,
    gameTime: g.time,
    points: g.teams.map((t) => g.mode.score(t)),
    tickets: !!g.conquest, // Eroberung: `points` sind Tickets je Team
    winPoints: g.winPoints,
    difficulty: s.settings.difficulty ?? 'normal',
    ended,
  };
  // Gewertete Partie: das Token merkt sich der Stand (lokal; zum Webspace geht es nicht, saves.js remoteMeta). Beendet: nicht mehr.
  if (s.match && !ended) meta.match = { token: s.match.token, w0: s.match.w0 };
  const bytes = await pack(body);
  meta.size = bytes.length;
  return { meta, bytes };
}

/**
 * Speichert die laufende Partie. Speicherungen laufen nacheinander (eine Warteschlange je Partie). Liefert einen Text für
 * die Anzeige (oder null, wenn nichts gespeichert wurde).
 */
function saveNow(s, ended = false, copyName = null) {
  if (s.loop.inconsistent) return Promise.resolve(SAVE_BLOCKED);
  if (s.stress) return Promise.resolve('Belastungstest: wird nicht gespeichert');
  if (s.playback) return Promise.resolve('Replay: wird nicht gespeichert');
  s.pendingSaves = (s.pendingSaves ?? 0) + 1;
  const job = (s.saveChain ?? Promise.resolve()).then(() => doSave(s, ended, copyName)).finally(() => {
    s.pendingSaves -= 1;
  });
  s.saveChain = job.catch(() => {});
  return job;
}

async function doSave(s, ended, copyName = null) {
  try {
    const rec = await captureSave(s, ended, copyName);
    if (s.loop.inconsistent) return SAVE_BLOCKED;
    if (!rec) return null;
    s.lastSave = performance.now();
    const where = await saves.storeSave(rec, () => !s.loop.inconsistent);
    if (!where) return SAVE_BLOCKED;
    if (s.saveId !== rec.meta.id) Object.assign(s, { saveId: rec.meta.id, saveName: rec.meta.name, createdAt: rec.meta.createdAt });
    const place = where === 'beide' ? 'Gerät und Webspace' : 'nur Gerät, Webspace nicht erreichbar';
    return copyName !== null ? `Kopie „${copyName}“ angelegt (${place})` : `Gespeichert (${place})`;
  } catch (err) {
    return `Speichern fehlgeschlagen: ${err.message ?? err}`;
  }
}

/** „Speichern unter …“ im Pausenmenü: neuer Stand mit diesem Namen, die Partie spielt darin weiter. Liefert einen Text. */
function saveCopy(s, name) {
  let clean;
  try {
    clean = saves.cleanName(name);
  } catch (err) {
    return Promise.reject(err);
  }
  if (session !== s || s.ended) return Promise.resolve('Keine laufende Partie');
  return saveNow(s, false, clean).then((t) => t ?? 'Noch zu kurz zum Speichern (ab 20 s Spielzeit)');
}

/** „Speichern unter …“ und der Name im Pausenmenü (für showPause): Name des Stands, Vorschlag, Kopie anlegen. */
function pauseSaveAs(s) {
  return {
    name: () => s.saveName ?? null,
    suggest: () => saves.copyName(s.saveName ?? saves.defaultName(new Date())),
    copy: (name) => saveCopy(s, name),
  };
}

/** Angebot im Startmenü: der neueste nicht beendete Stand (Gerät oder Webspace), dazu die Liste (ui/menu/start-saves.js). */
let offeredId = null;
const resumeOffer = {
  async find() {
    offeredId = null;
    if (DEBUG) return null;
    saves.syncUp().catch(() => {}); // nach Offline-Spielen neuere Stände nachschicken
    const best = (await saves.listSaves()).find((e) => !e.meta.ended && e.meta.format === SAVE_FORMAT);
    if (!best) return null;
    offeredId = best.meta.id;
    return { text: saves.describe(best.meta, best.source) };
  },
  onResume() {
    if (offeredId) loadStand(offeredId);
  },
  onDiscard() {
    if (offeredId) saves.deleteSave(offeredId).catch(() => {});
    offeredId = null;
  },
  /** Liste der Stände fürs Startmenü; loadable = Format passt (sonst nicht fortsetzbar). */
  async list() {
    if (DEBUG) return [];
    return (await saves.listSaves()).map((e) => ({ ...e, loadable: e.meta.format === SAVE_FORMAT }));
  },
  load: (id) => loadStand(id),
  /** Umbenennen (Name wird geprüft: 1 bis 60 Zeichen). Ist es die laufende Partie, zieht ihr Name nach. */
  async rename(id, name) {
    const clean = saves.cleanName(name);
    const where = await saves.renameSave(id, clean);
    if (session?.saveId === id) session.saveName = clean;
    return where;
  },
  remove: (id) => saves.deleteSave(id),
};

/** Einen Stand laden und fortsetzen; bei Fehler zurück ins Startmenü mit Meldung. */
function loadStand(id) {
  saves
    .loadSave(id)
    .then((rec) => {
      if (!rec) throw new Error('Stand nicht gefunden');
      return resumeGame(rec);
    })
    .catch((err) => {
      showMenu();
      alert(`Spielstand lässt sich nicht laden: ${err.message ?? err}`);
    });
}

async function resumeGame(rec) {
  const body = await unpack(rec.bytes);
  if (body.format !== SAVE_FORMAT) throw new Error('Stand stammt von einer anderen Version');
  const { game, ai: saved } = restoreGame(body.snap);
  const ai = Array.isArray(saved) ? saved : [saved]; // Stände vor der Eroberung: eine einzelne KI
  // Replay (PRD §16a): Aufzeichnung derselben Version läuft weiter; sonst (älterer Stand, andere Version) beginnt sie neu mit dem
  // geladenen Stand als Start
  if (!canContinue(game, GAME_VERSION)) {
    game.replay = null;
    startReplay(game, { version: GAME_VERSION, saveFormat: SAVE_FORMAT, ais: ai, human: [HUMAN], reveal: REVEAL, snap: JSON.stringify(snapshotGame(game, ai)), date: Date.now() });
  }
  stopSession();
  hideOverlay(overlay);
  settings = body.settings ?? settings;
  // Gewertet bleibt, wer das Token des Standes noch im Vorrat hat (MS2); sonst läuft die Partie ungewertet weiter
  const match = DEBUG ? null : matchResume(rec.meta.match);
  buildSession(game, ai, settings, body.view);
  if (!session) return; // ohne WebGL2 kein Spiel (Meldung steht)
  session.match = match;
  if (!DEBUG) session.hud.pushMessage(match ? 'Gewertete Partie: der Endstand zählt für die Kasse.' : 'Fortgesetzte Partien zählen nicht für die Kasse.');
  // Die Partie schreibt ab jetzt in diesen Stand
  Object.assign(session, { saveId: rec.meta.id, saveName: rec.meta.name, createdAt: rec.meta.createdAt });
  // Beim Fortsetzen erst pausiert: Zeit zum Umsehen
  session.loop.paused = true;
  showPause(overlay, resume, quitToMenu, () => {}, levelCtl, pauseSaveAs(session), { rated: !!session.match }, displayCtl, pauseExtra(session));
}

/** Fehlerzustand getrennt halten. Ein geladener gültiger Stand bekommt eine neue Sitzung. */
function openSimError(s) {
  showSimError(overlay, s.simError, {
    state: () => snapshotGame(s.game, s.ai),
    async load() {
      const own = s.saveId ? await saves.loadSave(s.saveId) : null;
      if (own && !own.meta.ended && own.meta.format === SAVE_FORMAT) return resumeGame(own);
      const best = (await saves.listSaves()).find((e) => !e.meta.ended && e.meta.format === SAVE_FORMAT);
      const rec = best ? await saves.loadSave(best.meta.id) : null;
      if (!rec || rec.meta.ended) return 'Kein fortsetzbarer Spielstand gefunden.';
      await resumeGame(rec);
    },
    restart: () => startGame({ ...s.settings, lowres: lowRes }, s.game.seed),
    quit: quitToMenu,
    resume: DEBUG && !s.playback ? () => {
      if (!confirm('Der Spielzustand ist inkonsistent. Speichern und Wertung bleiben gesperrt. Trotzdem weiter?')) return;
      hideOverlay(overlay);
      s.loop.resumeAfterSimError();
    } : null,
  });
}

// ---- Replays (PRD §16a): Datei speichern und ansehen ------------------------------------------------------------------

/** Aufzeichnung der Partie als Datei anbieten (Pausenmenü, Endbildschirm). Liefert einen Text für die Anzeige. */
async function saveReplay(s) {
  if (s.loop.inconsistent) return 'Simulationsfehler: Replay-Export gesperrt.';
  const g = s.game;
  if (!g.replay) return 'Diese Partie wird nicht aufgezeichnet';
  try {
    return await offerReplay(replayBody(g), replayFileName(g.replay.date || Date.now(), g.replay.version));
  } catch (err) {
    return `Replay speichern fehlgeschlagen: ${err.message ?? err}`;
  }
}

/** Zusätze des Pausenmenüs: „Replay speichern“. */
function pauseExtra(s) {
  return { replay: () => saveReplay(s) };
}

/** Startmenü „Replay ansehen …“: Datei wählen, prüfen (Version, Format, Inhalt), abspielen; Fehler als Meldung, kein Absturz. */
async function openReplay() {
  const file = await pickReplayFile();
  if (!file) return;
  let body;
  try {
    body = await readReplayFile(file);
    const err = replayError(body.head, GAME_VERSION);
    if (err) throw new Error(err);
    const pb = createPlayback(body);
    startReplaySession(pb, body);
  } catch (err) {
    const about = describeReplay(body?.head);
    alert(`Replay lässt sich nicht abspielen: ${err.message ?? err}${about ? `\n\n${about}` : ''}`);
    if (!session) showMenu();
  }
}

/** Sitzung im Modus „Replay“: keine Eingriffe, kein Speichern, keine Wertung; Leiste mit Pause, Tempo, Zeit und Blick. */
function startReplaySession(pb, body) {
  stopSession();
  hideOverlay(overlay);
  buildSession(pb.game, pb.ais, { mood: settings.mood ?? 'random' }, null, pb);
  if (!session) return; // ohne WebGL2 kein Spiel (Meldung steht)
  const s = session;
  hudRoot.classList.add('watch'); // Knöpfe für Befehle ausblenden (css/style.css)
  s.view = body.human[0] ?? HUMAN;
  const setView = (v) => {
    s.view = v;
    const all = v === 'all';
    s.renderer.revealAll = all;
    s.minimap.revealAll = all;
    if (!all) {
      s.renderer.team = v;
      s.minimap.team = v;
    }
  };
  setView(REVEAL ? 'all' : s.view);
  s.replayBar = new ReplayBar(hudRoot.parentElement ?? document.body, {
    teams: pb.game.teams.map((t) => t.id),
    status: () => ({ paused: s.loop.paused, speed: s.loop.speed, time: pb.game.time, total: pb.endTime, view: s.view }),
    togglePause: () => app.togglePause(),
    cycleSpeed: () => app.cycleSpeed(),
    setView,
    quit: quitToMenu,
  });
  s.hud.pushMessage(`Replay: ${describeReplay(body.head)}`);
}

/** Ein Bild im Replay: Abweichung einmal melden, am Ende „Replay zu Ende“. */
function replayFrame(s) {
  const pb = s.playback;
  s.replayBar?.update();
  if (pb.mismatch !== null && !s.mismatchShown) {
    s.mismatchShown = true;
    s.hud.pushMessage(`Replay weicht ab Spielzeit ${fmtTime(pb.mismatchFrom)} ab (Prüfsumme); es läuft weiter, zeigt aber nicht mehr genau die Partie.`);
  }
  if (pb.done && !s.ended) {
    s.ended = true;
    const g = s.game;
    showReplayEnd(overlay, { winner: g.winner, reason: g.winReason, time: g.time, mismatch: pb.mismatch === null ? null : pb.mismatchFrom }, quitToMenu);
  }
}


async function quitAndSave() {
  const s = session;
  if (s) await saveNow(s);
  if (session === s && !s?.loop.inconsistent) quitToMenu();
}

// ---- Messanzeige (F3 oder ?perf=1, ui/perfmeter.js; die Taste merkt sich der Browser) ----------------------------------

const PERF_KEY = 'frontline-perf';
const perf = new PerfMeter();
let perfOn = params.get('perf') === '1' || readPerfFlag();
let perfPanel = null;
let perfDetach = null;

function readPerfFlag() {
  try {
    return localStorage.getItem(PERF_KEY) === '1';
  } catch {
    return false;
  }
}

/** Angaben zur Partie für das Messfeld: Ansicht, lebende Einheiten und Gebäude, Pixeldichte, Canvas-Größe. */
function perfInfo() {
  const s = session;
  if (!s) return null;
  let units = 0;
  let buildings = 0;
  for (const u of s.game.units) if (u.alive) units++;
  for (const b of s.game.buildings) if (b.alive) buildings++;
  const c = s.renderer.canvas;
  return { view: '3D', units, buildings, dpr: s.renderer.dpr, canvas: `${c.width}×${c.height}` };
}

/** Messung in einer Partie anschalten oder abschalten: Renderer (Ebenen) und Schleife (Simulation, Bildzeit). */
function attachPerf(s) {
  s.renderer.perf = perfOn ? perf : null;
  s.loop.onFrame = perfOn
    ? (f) => {
        perf.endFrame(f);
        perfPanel?.update(f.now);
      }
    : null;
}

/** Messfeld und Eingabe-Messung ein- oder ausschalten (ohne den gemerkten Zustand zu ändern). */
function showPerf(on) {
  perfOn = on;
  if (on) {
    perf.reset();
    if (!perfDetach) perfDetach = watchInput(perf);
    if (!perfPanel) perfPanel = new PerfPanel(hudRoot.parentElement ?? document.body, perf, perfInfo);
  } else {
    perfDetach?.();
    perfDetach = null;
    perfPanel?.destroy();
    perfPanel = null;
  }
  if (session) attachPerf(session);
}

/** Aktionen für Hilfe, Tastatur und HUD. */
const app = {
  debug: DEBUG,
  status() {
    const s = session;
    return s ? { paused: s.loop.paused, speed: s.loop.speed, sound: sound.on } : { paused: false, speed: 1, sound: sound.on };
  },
  overlayOpen: () => !overlay.hidden,
  closeOverlay() {
    const kind = overlay.dataset.kind;
    if (kind === 'help') hideOverlay(overlay);
    else if (kind === 'pause') {
      hideOverlay(overlay);
      resume();
    }
  },
  togglePause() {
    const s = session;
    if (!s || s.ended) return;
    if (s.loop.inconsistent) {
      s.loop.paused = true;
      if (overlay.dataset.kind !== 'simerror') openSimError(s);
      return;
    }
    if (s.playback) {
      s.loop.paused = !s.loop.paused; // Replay: Pause ohne Menü (Leiste und Kopfleiste)
      return;
    }
    if (s.loop.paused) {
      hideOverlay(overlay);
      resume();
    } else {
      s.loop.paused = true;
      const s2 = s;
      showPause(overlay, resume, quitAndSave, (setText, setName) => {
        saveNow(s2).then((t) => {
          if (t) setText(t);
          setName();
        });
      }, levelCtl, pauseSaveAs(s2), { rated: !!s2.match }, displayCtl, pauseExtra(s2));
    }
  },
  rotateView(dir) {
    const s = session;
    if (!s) return;
    s.camera.rotate(dir);
    s.hud.pushMessage(`Ansicht gedreht (${Math.round((s.camera.yaw() * 180) / Math.PI) % 360}°)`);
  },
  toggleHelp() {
    if (overlay.dataset.kind === 'help') {
      hideOverlay(overlay);
      return;
    }
    if (!overlay.hidden || !session || session.ended) return;
    showHelp(overlay);
  },
  changeSpeed(dir) {
    const s = session;
    if (!s) return;
    const j = Math.min(SPEEDS.length - 1, Math.max(0, nearestSpeedIndex(s.loop.speed) + dir));
    s.loop.speed = SPEEDS[j];
    s.hud.pushMessage(`Tempo ${SPEEDS[j]}×`);
  },
  cycleSpeed() {
    const s = session;
    if (!s) return;
    s.loop.speed = SPEEDS[(nearestSpeedIndex(s.loop.speed) + 1) % SPEEDS.length];
    s.hud.pushMessage(`Tempo ${s.loop.speed}×`);
  },
  /** Luftschlag (F4, Knopf „Luftschlag“): Zielmodus; ohne startbereiten Jet mit Bodenwaffen nur eine Meldung (js/game/airstrike.js). */
  airstrike() {
    const s = session;
    if (!s || s.ended || !overlay.hidden) return;
    const n = strikeJets(s.game, s.controller.team).length;
    if (!n) s.hud.pushMessage('Luftschlag: kein startbereiter Jet mit Bodenwaffen am Fliegerhorst (F-16, Su-27, A-10)');
    else s.controller.setMode(s.controller.view.mode === 'airstrike' ? 'normal' : 'airstrike');
    s.hud.refresh?.(); // Hinweis des Zielmodus sofort zeigen
  },
  /** Nächstes Baufahrzeug wählen und anfahren (J, Knopf „Bauer“). */
  nextBuilder() {
    const s = session;
    if (!s || s.ended || !overlay.hidden) return;
    s.input.nextBuilder();
    s.hud.refresh?.();
  },
  /** Nächsten untätigen LKW wählen und anfahren (V, Knopf „LKW“). */
  nextIdleTruck() {
    const s = session;
    if (!s || s.ended || !overlay.hidden) return;
    s.input.nextIdleTruck();
    s.hud.refresh?.();
  },
  toggleCity() {
    const s = session;
    if (!s || s.ended || !s.cityPanel) return;
    if (!overlay.hidden) return;
    if (s.cityPanel.open && s.cityPanel.folded) s.cityPanel.fold(false); // eingeklappt: Stadt-Knopf klappt auf
    else s.cityPanel.toggle();
    if (s.cityPanel.open) s.controller.cancel();
    s.hud.refresh?.();
  },
  /** Marktmenü auf/zu (Geldanzeige, Aktion „Handel“ am Markt, Knopf „Handel“ im Baumodus); ohne fertigen Markt nur ein Hinweis. */
  toggleMarket() {
    const s = session;
    if (!s || s.ended || !s.market || !overlay.hidden) return;
    s.market.toggle();
  },
  /** Esc: offenes Marktmenü schließen; true, wenn es offen war. */
  closeMarket() {
    const m = session?.market;
    if (!m?.open) return false;
    m.toggle(false);
    return true;
  },
  /** Forschungsmenü auf/zu (Knopf „Forschung“ unter „Stadt“, Befehl „Forschung“ der Hauptstadt). */
  toggleResearch(key) {
    const s = session;
    if (!s || s.ended || !s.research || !overlay.hidden) return;
    if (!s.research.open) s.flow?.toggle(false); // ein Fenster zugleich
    if (key) s.research.show(key);
    else s.research.toggle();
  },
  /** Ressourcenanzeige auf/zu (Knopf „Ressourcen“ unter „Forschung“, nur mit Stadt). */
  toggleFlow() {
    const s = session;
    if (!s || s.ended || !s.flow || !overlay.hidden) return;
    if (!s.flow.open) s.research?.toggle(false);
    s.flow.toggle();
  },
  /** Esc: offene Ressourcenanzeige schließen; true, wenn sie offen war. */
  closeFlow() {
    const f = session?.flow;
    if (!f?.open) return false;
    f.toggle(false);
    return true;
  },
  /** Esc: offenes Forschungsmenü schließen; true, wenn es offen war. */
  closeResearch() {
    const r = session?.research;
    if (!r?.open) return false;
    r.toggle(false);
    return true;
  },
  /** Baumodus der Stadt offen? Dann die Stadtleiste (Input zieht damit Rechtecke auf der Karte). */
  cityBuild: () => (session?.cityPanel?.open && !session.ended ? session.cityPanel : null),
  toggleSound() {
    const on = sound.toggle();
    session?.hud.pushMessage(on ? 'Ton an (F2)' : 'Ton aus (F2)');
    session?.hud.refresh();
  },
  /** F3: Messanzeige an/aus; der Zustand bleibt im Browser gemerkt (Schlüssel frontline-perf). */
  togglePerf() {
    const on = !perfOn;
    showPerf(on);
    try {
      localStorage.setItem(PERF_KEY, on ? '1' : '0');
    } catch {
      /* ohne Speicher: gilt nur für diese Sitzung */
    }
    session?.hud.pushMessage(on ? 'Messanzeige an (F3)' : 'Messanzeige aus (F3)');
  },
  debugMoney() {
    const s = session;
    if (!DEBUG || !s) return;
    if (s.game.issue(HUMAN, { type: 'debug', money: 1000 }).ok) s.hud.pushMessage('Debug: +1000 Geld');
  },
};

function startSpeed() {
  return Number.isFinite(URL_SPEED) ? Math.min(10, Math.max(0.25, URL_SPEED)) : 1;
}

/** Ein Bild: Eingabe, Ereignisse, Zeichnen, HUD und Spielende. */
function frame(s) {
  if (s.loop.inconsistent && s.loop.paused) {
    if (s.simError && overlay.dataset.kind !== 'simerror') openSimError(s);
    return;
  }
  const now = performance.now();
  const dt = Math.min(0.1, (now - (s.last ?? now)) / 1000);
  s.last = now;
  s.input.update(dt);
  s.cityPanel?.update();
  s.market?.update();
  s.research?.update();
  s.flow?.update();
  if (!s.loop.inconsistent && !s.playback && !s.loop.paused && !s.ended && !s.pendingSaves && now - s.lastSave > AUTOSAVE_MS) saveNow(s);

  for (const ev of s.game.drainEvents()) {
    if (ev.type !== 'message' || (ev.team !== HUMAN && ev.team !== -1)) continue;
    s.controller.noteEvent(ev);
    s.hud.pushMessage(ev.text, Number.isFinite(ev.x) ? { x: ev.x, y: ev.y } : null);
    sound.message(ev);
  }
  sound.update(dt, s.loop.paused);

  s.minimap.renderFrame(s.renderer, s.controller.view);
  s.input.drawMarks();
  s.hud.update();

  if (s.loop.inconsistent) return; // Auch nach ausdrücklichem Weiterlaufen keine Wertung oder Endstatistik.
  const g = s.game;
  if (s.playback) return replayFrame(s);
  if (g.winner !== null && !s.ended) {
    s.ended = true;
    if (!DEBUG && s.match) finishMatch(s.match.token, g.teams[HUMAN].res.money, gameInfo(g, s.settings?.difficulty, HUMAN)); // gewertete Partie: Endstand und Partie-Infos (Statistik) an den Server
    if (!DEBUG) saveNow(s, true); // beendete Partie bleibt als Stand (ended, nicht fortsetzbar), wird nicht gelöscht
    sound.end(g.winner === HUMAN);
    showEnd(
      overlay,
      {
        winner: g.winner,
        team: HUMAN,
        reason: g.winReason,
        stats: {
          time: g.time,
          points: g.teams.map((t) => g.mode.score(t)),
          tickets: !!g.conquest,
          winPoints: g.winPoints,
          teams: g.teams.map((t) => ({ ...t.stats, earned: t.earned || 0, used: { ...t.used } })), // Statistik je Team (seit v5.65)
        },
      },
      () => startGame(settings),
      quitToMenu,
      () => saveReplay(s),
    );
  }
}

function startGame(start, restartSeed = URL_SEED) {
  const { lowres, stress: _stress, ...opts } = start; // Bildauflösung und Belastungstest nicht in die Partie (Spielstand) übernehmen
  lowRes = !!lowres;
  settings = opts;
  stopSession();
  hideOverlay(overlay);

  const seed = Number.isFinite(restartSeed) ? restartSeed : Math.floor(Math.random() * 1e9) + 1;
  const map = opts.mapId && opts.mapId !== 'random' ? loadMap(opts.mapId) : null; // gespeicherte Karte, sonst aus dem Seed
  const weather = DEBUG && WEATHER_SETTINGS.includes(params.get('weather')) ? params.get('weather') : opts.weather ?? 'off';
  const river = params.has('river') ? params.get('river') === '1' : opts.river !== false; // ?river=0|1 übersteuert das Startmenü
  const match = DEBUG ? null : matchStart(); // gewertet nur mit Token; sonst ungewertet
  // Eroberung: 1 bis 3 Computergegner (Team 1 bis 3), jeder mit eigener Schwierigkeit; gespeicherte Karten haben nur so viele
  // Startpunkte, wie der Editor gesetzt hat (heute 2): dann entsprechend weniger Gegner
  const conquest = opts.conquest !== false;
  const diffs = (opts.difficulties?.length ? opts.difficulties : [opts.difficulty ?? 'normal']).slice(0, conquest ? 3 : 1);
  if (map && map.spawns.length < diffs.length + 1) diffs.length = Math.max(1, map.spawns.length - 1);
  const mapJson = map ? JSON.stringify(map) : null; // Replay: Karte vor dem Spiel festhalten (das Spiel ändert Listen der Karte)
  const gameOpts = { conquest, tickets: opts.tickets ?? null, players: diffs.length + 1, seed, winPoints: opts.winPoints ?? BALANCE.winPoints, startMoney: match ? match.w0 : BALANCE.startRes.money, weather, research: opts.research !== false, river, buildRules: opts.buildRules !== false, debug: DEBUG };
  const game = new Game({ ...gameOpts, map });
  const ai = diffs.map((d, i) => new AI(game, AI_TEAM + i, d)); // eine KI je Computergegner
  // Replay (PRD §16a): Start und alle Befehle des Spielers aufzeichnen; die KIs rechnen beim Abspielen selbst
  startReplay(game, { version: GAME_VERSION, saveFormat: SAVE_FORMAT, opts: gameOpts, map: mapJson, ais: ai, human: [HUMAN], reveal: REVEAL, date: Date.now() });
  if (DEBUG && WEATHER_NAMES[params.get('wx')]) {
    const wx = params.get('wx');
    game.issue(HUMAN, { type: 'debug', weather: wx, season: wx === 'snow' ? 'winter' : game.weather.season, hold: true }); // Schnee nur im Winter; bleibt so (Grafik prüfen)
  }
  buildSession(game, ai, opts, null);
  if (!session) return; // ohne WebGL2 kein Spiel (Meldung steht)
  session.match = match;
  if (!DEBUG && !match) session.hud.pushMessage(UNRATED_NOTE);
}

/** Belastungstest (STRESS_MIN): Partie anlegen, in Häppchen vorspulen (Fortschritt im Overlay), dann wie eine Partie aufbauen. */
async function startStress() {
  stopSession();
  const seed = Number.isFinite(URL_SEED) ? URL_SEED : 7;
  const opts = { conquest: true, difficulties: ['normal', 'normal', 'normal'], research: true, river: true, weather: 'off', mood: 'off', stress: true };
  const game = new Game({ conquest: true, players: 4, seed, research: true, river: true, debug: DEBUG });
  const ai = [HUMAN, AI_TEAM, AI_TEAM + 1, AI_TEAM + 2].map((t) => new AI(game, t, 'normal'));
  const dt = 1 / BALANCE.tickRate;
  const end = STRESS_MIN * 60;
  const t0 = performance.now();
  overlay.hidden = false;
  overlay.dataset.kind = 'stress';
  while (game.time < end && game.winner === null) {
    const slice = performance.now() + 50; // Häppchen von 50 ms, dazwischen darf der Browser zeichnen
    while (game.time < end && game.winner === null && performance.now() < slice) {
      for (const a of ai) a.update(dt);
      game.update(dt);
    }
    overlay.innerHTML = `<section class="menu small-menu"><h2>Belastungstest</h2><p class="center">Spule vor: ${Math.floor(game.time / 60)} von ${STRESS_MIN} Spielminuten ` +
      `(${Math.round((performance.now() - t0) / 1000)} s)</p><p class="muted small center">4 KIs, Eroberung, Seed ${seed}; Karte aufgedeckt, ohne Speichern</p></section>`;
    await new Promise((r) => setTimeout(r, 0));
  }
  hideOverlay(overlay);
  buildSession(game, ai, opts, null);
  if (!session) return; // ohne WebGL2 kein Spiel (Meldung steht)
  session.stress = true;
  const secs = Math.round((performance.now() - t0) / 1000);
  session.hud.pushMessage(`Belastungstest: ${STRESS_MIN} Spielminuten in ${secs} s vorgespult, ${game.units.length} Einheiten, ${game.buildings.length} Gebäude; Messanzeige F3`);
}

/**
 * Oberfläche und Schleife um ein (neues oder geladenes) Spiel aufbauen. view = gespeicherte Kameraansicht oder null.
 * playback (Replay, game/replayplay.js): die Schleife spielt die Aufzeichnung ab; der Controller gibt keine Befehle, ohne Stadt-,
 * Markt-, Forschungs- und Ressourcenfenster.
 */
function buildSession(game, ai, opts, view, playback = null) {
  const seed = game.seed;
  const camera = new Camera(BALANCE.map.width, BALANCE.map.height);
  if (view) {
    camera.rot = view.rot ?? 0;
    if (Number.isFinite(view.turn) && Math.abs(view.turn) <= Math.PI / 4) camera.turn = view.turn; // freie Kamera (seit „Freie Kamera“)
    if (Number.isFinite(view.tilt)) camera.tilt = Math.min(TILT_MAX, Math.max(TILT_MIN, view.tilt));
    camera.zoom = view.zoom ?? 1;
  }
  const renderer = makeRenderer(game, camera);
  if (!renderer) return void showNoWebGL2(overlay, 'WebGL2-Zeichenfläche ließ sich nicht anlegen'); // Prüfung bestand, Anlegen scheiterte
  const moodSetting = DEBUG && MOOD_SETTINGS.includes(params.get('mood')) ? params.get('mood') : opts.mood ?? 'off';
  renderer.mood = pickMood(moodSetting, seed, game.weather.christmas ? 'christmas' : game.weather.season); // Bild und Ton, ?debug=1&mood=night
  const controller = new Controller(game, HUMAN, camera);
  controller.watchOnly = !!playback; // Replay: auswählen und ansehen, keine Befehle
  const hud = new Hud(hudRoot, game, HUMAN, controller, app);
  controller.onMessage = (text) => hud.pushMessage(text);
  controller.onOrder = () => sound.order();
  sound.attach(game, camera, HUMAN, renderer.mood);
  const minimap = new Minimap(hud.minimapCanvas, game, camera, HUMAN);
  if (lowRes) {
    renderer.setMaxDpr(pixelCap());
    minimap.setMaxDpr(pixelCap());
  }

  const applyInsets = () => {
    const ins = hud.insets();
    camera.insetTop = ins.top;
    camera.insetBottom = ins.bottom;
  };
  app.onLayout = applyInsets; // HUD klappt ein/aus
  applyInsets();
  const home = controller.homeBase();
  if (view) {
    camera.x = view.x;
    camera.y = view.y;
    camera.clamp();
  } else if (home) camera.centerOn(home.x, home.y);
  const reveal = !playback && (REVEAL || !!opts.stress); // Belastungstest: alles sichtbar, also alles zu zeichnen; Replay: Blick in der Leiste
  if (reveal) {
    renderer.revealAll = true;
    minimap.revealAll = true;
  }
  const input = new Input({ canvas, minimap, camera, controller, hud, app });
  const onResize = () => {
    renderer.resize();
    minimap.resize();
    applyInsets();
  };
  window.addEventListener('resize', onResize);

  const panels = game.city && !playback; // Replay: keine Fenster, die Befehle geben
  const cityPanel = panels ? new CityPanel(hudRoot.parentElement ?? document.body, game, HUMAN, (t) => hud.pushMessage(t), (x, y) => camera.centerOn(x, y), () => app.toggleMarket()) : null;
  renderer.cityUi = cityPanel; // Baumodus: Gebiet und gezogenes Rechteck zeichnen (nur lesen)
  const market = panels ? new MarketPanel(hudRoot.parentElement ?? document.body, game, HUMAN, (t) => hud.pushMessage(t)) : null;
  controller.onMarket = () => app.toggleMarket();
  controller.onCity = () => app.toggleCity();
  const research = game.research && !playback ? new ResearchPanel(hudRoot.parentElement ?? document.body, game, HUMAN, (t) => hud.pushMessage(t)) : null;
  const flow = panels ? new FlowPanel(hudRoot.parentElement ?? document.body, game, HUMAN) : null;
  controller.onResearch = (key) => app.toggleResearch(key); // key: an dieser Forschung öffnen (gesperrte Einheit)
  const s = { game, ai, camera, renderer, minimap, controller, hud, input, cityPanel, market, research, flow, onResize, loop: null, ended: false, last: null, settings: opts, pendingSaves: 0, saveChain: null, lastSave: performance.now(), playback };
  s.loop = createLoop({
    tickRate: BALANCE.tickRate,
    update(dt) {
      if (playback) return playback.step(); // Replay: Befehle zum Schritt, KIs, Spielschritt (game/replayplay.js)
      for (const a of ai) a.update(dt);
      game.update(dt);
      if (triggerSimError && game.steps >= 20) {
        triggerSimError = false;
        throw new Error('Absichtlich ausgelöster Simulationsfehler (Debug)');
      }
      if (reveal) game.fog[HUMAN].revealAll(); // Simulation setzt den Nebel alle 0,25 s neu
    },
    onSimError(err) {
      s.simError = simErrorReport(game, err);
      openSimError(s);
      sound.stopAmbience();
    },
    render: () => frame(s),
    maxFps: maxFps(),
  });
  s.loop.speed = view?.speed ?? startSpeed();
  session = s;
  attachPerf(s);
  if (DEBUG) window.frontlineSound = sound;
  if (DEBUG) window.frontline = s; // Konsole/Tests: Zugriff auf Spielzustand
  s.loop.start();
}

if (perfOn) showPerf(true); // ?perf=1 oder gemerkt: Messfeld gleich beim Start
if (noGL) showNoWebGL2(overlay, noGL); // ohne WebGL2 kein Spiel (ui/menu/nowebgl.js)
else if (STRESS_MIN) startStress();
else showMenu();

// Beim Verlassen/Wegwischen der App sichern (lokal sicher, Webspace, wenn die Zeit reicht)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && session && !session.loop.paused && !session.playback) saveNow(session);
});

// Offline (PWA): Dieses Modul wartet oben auf three.js (await import); bis hierher ist das load-Ereignis meist schon vorbei, dann
// sofort registrieren (sonst blieb der Service Worker aus und das Spiel startete offline nicht, Befund QA)
if ('serviceWorker' in navigator) {
  const registerSw = () => navigator.serviceWorker.register('./sw.js').catch(() => {});
  if (document.readyState === 'complete') registerSw();
  else window.addEventListener('load', registerSw);
}
