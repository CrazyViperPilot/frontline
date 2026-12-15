// Replay abspielen (Paket „Replays“, PRD §16a): baut die Partie aus dem Start einer Replay-Datei neu auf (new Game mit denselben
// Optionen und KIs bzw. restoreGame aus dem Spielstand-Start) und speist die aufgenommenen Befehle zu ihrem Schritt ein, vor den KIs
// und game.update (wie im Spiel: Eingaben kommen zwischen zwei Schritten). Die Oberfläche kann nicht eingreifen: game.issue der
// Partie lehnt Befehle für die Spieler-Teams ab, nur das Abspielen ruft für sie den echten Befehl. Prüfsummen werden verglichen; die erste Abweichung merkt
// sich `mismatch`. Kein DOM. Export: createPlayback.
import { Game } from './game.js';
import { AI } from '../ai/ai.js';
import { restoreGame } from './savegame.js';
import { stateSum, checkBody } from './replay.js';

const BLOCKED = Object.freeze({ ok: false, reason: 'Replay: keine Befehle' });

/**
 * Abspielen vorbereiten. body: Inhalt der Datei (replayBody, vorher replayError prüfen). Liefert { game, ais, dt, step(), done,
 * mismatch (Spielzeit in s der ersten abweichenden Prüfsumme oder null), mismatchFrom (Spielzeit der letzten gleichen Prüfsumme davor:
 * ab dort weicht die Partie ab), endTime, endSum (true/false/null: Prüfsumme am Ende gleich?) }.
 */
export function createPlayback(body) {
  checkBody(body);
  const st = body.start;
  let game;
  let ais;
  if (st.snap) {
    const r = restoreGame(JSON.parse(st.snap));
    game = r.game;
    ais = [r.ai].flat().filter(Boolean);
  } else {
    game = new Game({ ...st.opts, map: st.map ? JSON.parse(st.map) : null });
    ais = st.ais.map((a) => new AI(game, a.team, a.difficulty, a.profile ?? null)); // Persönlichkeit wie bei der Aufnahme (STYLE)
  }
  if (game.steps !== st.step) throw new Error('Die Replay-Datei ist beschädigt (Startschritt passt nicht).');
  game.replay = null; // beim Abspielen nichts aufnehmen
  const issue = Game.prototype.issue;
  const human = new Set(body.human);
  // Oberfläche (Controller, HUD, Fenster) gibt keine Befehle für die Spieler-Teams; die KIs geben ihre weiter selbst
  game.issue = (team, cmd) => (human.has(team) ? BLOCKED : issue.call(game, team, cmd));

  const { cmds, sums, end, dt } = body;
  let k = 0;
  let j = 0;
  let good = game.time; // Spielzeit der letzten gleichen Prüfsumme
  const differ = () => {
    if (pb.mismatch !== null) return;
    pb.mismatch = game.time;
    pb.mismatchFrom = good;
  };
  const pb = {
    game,
    ais,
    dt,
    done: false,
    mismatch: null,
    mismatchFrom: null,
    endSum: null,
    endTime: end.time,
    /** Ein Spielschritt; nach dem Endschritt nichts mehr. */
    step() {
      if (pb.done) return;
      while (k < cmds.length && cmds[k][0] <= game.steps) {
        const [at, team, cmd] = cmds[k++];
        if (at === game.steps) issue.call(game, team, cmd === null ? null : JSON.parse(JSON.stringify(cmd)));
      }
      for (const a of ais) a.update(dt);
      game.update(dt);
      if (st.reveal) for (const t of body.human) game.fog[t]?.revealAll(); // Debug-Sicht wie bei der Aufnahme (main.js)
      while (j < sums.length && sums[j][0] <= game.steps) {
        const [at, sum] = sums[j++];
        if (at !== game.steps || pb.mismatch !== null) continue;
        if (sum === stateSum(game)) good = game.time;
        else differ();
      }
      if (game.steps >= end.step || game.winner !== null) {
        pb.done = true;
        pb.endSum = game.steps === end.step ? stateSum(game) === end.sum : false;
        if (!pb.endSum) differ();
      }
    },
  };
  if (game.steps >= end.step) pb.done = true; // leeres Replay (sofort gespeichert)
  return pb;
}
