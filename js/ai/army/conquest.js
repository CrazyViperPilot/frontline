// Armee-KI im Modus Eroberung (PRD §7 „Eroberung“, Paket „KI-Eroberung bündeln“): Flaggen einnehmen und halten, jeder gegen jeden. Mixin für AI (ai.js). Kein DOM.
import { UNITS } from '../../data/units.js';
import {
  WAVE_MIN, WAVE_PATIENCE, RESERVE, RESERVE_FROM, THREAT_PER_UNIT,
  CQ_HOLD, CQ_EVERY, CQ_LEADER, CQ_NEUTRAL, CQ_GUARD, CQ_SPAWN_EVERY, CQ_TAKEN_MALUS, CQ_CONTACT, CQ_MAST_SHARE,
  CQ_DEFEND, CQ_DEFEND_LOSS, CQ_DEFEND_R, CQ_DEFEND_MIN, CQ_DEFEND_URGENT,
  CQ_STAGE_R, CQ_RALLY_EVERY, CQ_GROUP_MIN, CQ_TIMEOUT_MIN, CQ_WAVE_SHARE, CQ_ODDS, CQ_PATIENCE, CQ_PATIENCE_MIN,
  CQ_SNATCH_MIN, CQ_SNATCH_MAX,
} from '../../data/ai.js';
import { flagAt, inSquare, spawnFlags } from '../../game/conquest.js';
import { dist } from './util.js';
import { enemiesOf } from '../../game/teams.js';

export const conquestMethods = {
  /** Führender Gegner: das andere, nicht ausgeschiedene Team mit den meisten Flaggen (bei Gleichstand den meisten Tickets). */
  leaderFoe() {
    const g = this.game;
    const held = g.conquest.held;
    return enemiesOf(g, this.team).sort((a, b) => held[b.id] - held[a.id] || b.tickets - a.tickets || a.id - b.id)[0]?.id ?? -1;
  },

  /**
   * Nächstes Flaggenziel von (x, y) aus: bedrohte eigene Flaggen (umkämpft oder Balken < 1) haben höchste Dringlichkeit,
   * danach fremde oder neutrale Flaggen nach Entfernung; Flaggen des Führenden und neutrale wirken näher, stark besetzte ferner
   * (Besatzung je Gebiet ist öffentlich wie die Zonenwertung). `skip`: schon vergebene Ziele.
   */
  flagTarget(x, y, skip = null) {
    const g = this.game;
    const t = this.team;
    const lead = this.leaderFoe();
    let best = null;
    let bestScore = Infinity;
    for (const f of g.conquest.flags) {
      if (f.owner === t && !f.contested && f.p >= 1) continue;
      const foes = f.counts.reduce((n, c, i) => (i === t ? n : n + c), 0);
      let score = dist(x, y, f.x, f.y) + foes * CQ_GUARD;
      if (f.owner === t) score -= CQ_DEFEND + (1 - f.p) * CQ_DEFEND_LOSS;
      else if (f.owner === lead) score -= CQ_LEADER;
      else if (f.owner < 0) score -= CQ_NEUTRAL;
      if (skip?.has(f.id)) score += CQ_TAKEN_MALUS * g.conquest.size; // andere Gruppe ist schon unterwegs: lieber verteilen
      if (score < bestScore) {
        bestScore = score;
        best = f;
      }
    }
    return best;
  },

  /** Erscheinungsort neuer Einheiten: die eigene, unbestrittene Flagge, die dem nächsten Ziel am nächsten liegt (sonst am Gebäude). */
  flagSpawn(s) {
    const g = this.game;
    if (!this.cfg.scout || !this.once('cq-spawn', CQ_SPAWN_EVERY)) return; // nicht auf Leicht
    const own = spawnFlags(g, this.team);
    const goal = this.flagTarget(s.ax, s.ay);
    const pick = own.length && goal ? own.slice().sort((a, b) => dist(a.x, a.y, goal.x, goal.y) - dist(b.x, b.y, goal.x, goal.y) || a.id - b.id)[0] : null;
    for (const b of s.producers) {
      if (!b.produces?.some((u) => !UNITS[u].air)) continue;
      const want = pick ? pick.id : null;
      if ((b.spawnFlag ?? null) !== want) g.issue(this.team, { type: 'spawnAt', buildingId: b.id, flag: want });
    }
  },

  /**
   * Armee in der Eroberung (Paket „KI-Eroberung bündeln“):
   * - Außerhalb der Zone: sammelt sich zur Welle (Stärke wie klassisch, mit Geduld) und zieht im Keil zur besten Flagge.
   * - In der Zone: auf umkämpften/fremden Flaggen wird weitergekämpft bzw. eingenommen; auf gesicherten eigenen Flaggen
   *   bleiben die CQ_HOLD günstigsten Einheiten als Wache, alle übrigen bilden einen gemeinsamen Reservepool.
   * - Bedrohte eigene Flaggen (contested oder p < 1) ziehen nahe Reserven sofort zum Entsatz heran.
   * - Übrige Reserven sammeln sich an der vordersten sicheren Flagge (wie flagSpawn) zu einer verbundenen Einsatzgruppe
   *   und greifen besetzte/feindliche Flaggen erst ab Mindeststärke/Größe (oder Geduld) gemeinsam im Keil an; unverteidigte
   *   neutrale Flaggen dürfen kleine schnelle Abteilungen (CQ_SNATCH_MIN..CQ_SNATCH_MAX) vorab einnehmen.
   */
  conquestArmy(s) {
    const g = this.game;
    const t = this.team;
    this.flagSpawn(s);
    this.rememberFobs();
    this.updateRaid(s);
    if (g.time < this.fallbackUntil) return;
    const raiding = this.raid ? this.raid.ids : null;
    const crew = this.crewHold(s); // Schützen für leere Türme bleiben zurück (Paket „Turmbesatzung“)
    const sap = this.sapperHold(s); // Pioniere im Minen-/Räumdienst bleiben aus Frontalwellen heraus
    const idle = s.combat.filter((u) => u.order.type === 'idle' && !this.dryKind(u) && !u.house && !u.def.prone && (s.alarm || !this.hpRetreat.has(u.id)) && !this.inTransport(u) && !(raiding && raiding.has(u.id)) && !crew.has(u.id) && !sap.has(u.id));
    if (!idle.length) return;
    const taken = new Set();
    const unitVal = (u) => UNITS[u.type].cost.money || 0;
    const foeCount = (f) => f.counts.reduce((n, c, i) => (i === t ? n : n + c), 0);

    // Welle von außerhalb
    const outside = idle.filter((u) => !inSquare(g, u.x, u.y));
    if (outside.length) {
      const strength = outside.reduce((sum, u) => sum + unitVal(u), 0);
      const need = (this.cfg.attackStrength * Math.max(WAVE_MIN, 1 - (g.time - this.lastWave) / WAVE_PATIENCE)) / this.prio('attack'); // Strategie (AISTR)
      const goal = this.flagTarget(s.ax, s.ay);
      if (goal && strength >= need) {
        let go = outside;
        if (s.home && go.length >= RESERVE_FROM) {
          go = go.slice().sort((a, b) => dist(a.x, a.y, s.ax, s.ay) - dist(b.x, b.y, s.ax, s.ay));
          go = go.slice(Math.ceil(go.length * RESERVE));
        }
        const foesAtGoal = s.enemies.filter((e) => flagAt(g, e.x, e.y) === goal);
        this.launchWave(s, go, goal.x, goal.y, { defended: goal.owner >= 0 || foeCount(goal) > 0, enemies: foesAtGoal });
        this.lastWave = g.time;
        taken.add(goal.id);
      }
    }

    // In der Zone: je Gebiet eine Gruppe (kämpfen / einnehmen / Überschuss in den Reservepool)
    const groups = new Map();
    for (const u of idle) {
      const f = flagAt(g, u.x, u.y);
      if (!f) continue;
      if (!groups.has(f.id)) groups.set(f.id, []);
      groups.get(f.id).push(u);
    }
    const reserves = [];
    for (const [id, list] of [...groups].sort((a, b) => a[0] - b[0])) {
      const f = g.conquest.flags[id];
      const foes = s.enemies.filter((e) => flagAt(g, e.x, e.y) === f);
      if (foes.length) {
        // sichtbare Gegner im Gebiet: wer keinen Kontakt hat, rückt auf sie zu
        const lone = list.filter((u) => !foes.some((e) => dist(e.x, e.y, u.x, u.y) < CQ_CONTACT)).map((u) => u.id);
        if (lone.length && this.once(`cq-f${id}`, CQ_EVERY)) {
          const x = foes.reduce((a, e) => a + e.x, 0) / foes.length;
          const y = foes.reduce((a, e) => a + e.y, 0) / foes.length;
          g.issue(t, { type: 'attackMove', ids: lone, x, y, ...(lone.length >= 2 ? { formation: 'line' } : {}) });
        }
        continue;
      }
      if (f.owner !== t || f.p < 1) {
        // einnehmen: wer weit vom Mast steht, rückt heran (sonst reicht die Anwesenheit im Gebiet)
        const far = list.filter((u) => dist(u.x, u.y, f.x, f.y) > g.conquest.size * CQ_MAST_SHARE).map((u) => u.id);
        if (far.length && this.once(`cq-c${id}`, CQ_EVERY)) g.issue(t, { type: 'attackMove', ids: far, x: f.x, y: f.y });
        continue;
      }
      // gesichert eingenommen: die CQ_HOLD günstigsten Einheiten halten die Flagge, schwere/übrige gehen in den Reservepool
      const rest = list.slice().sort((a, b) => unitVal(a) - unitVal(b) || a.id - b.id).slice(CQ_HOLD);
      for (const u of rest) reserves.push({ u, f });
    }
    if (!reserves.length) return;

    // 1. Dringender Entsatz für umkämpfte oder verlierende eigene Flaggen
    const threatened = g.conquest.flags
      .filter((f) => f.owner === t && (f.contested || f.p < 1))
      .sort((a, b) => a.p - b.p || a.id - b.id);
    const used = new Set();
    for (const tf of threatened) {
      const near = reserves
        .filter((r) => !used.has(r.u.id) && dist(r.u.x, r.u.y, tf.x, tf.y) <= g.conquest.size * CQ_DEFEND_R)
        .sort((a, b) => dist(a.u.x, a.u.y, tf.x, tf.y) - dist(b.u.x, b.u.y, tf.x, tf.y) || a.u.id - b.u.id);
      if (near.length < CQ_DEFEND_MIN && !(near.length > 0 && tf.p < CQ_DEFEND_URGENT)) continue;
      if (!this.once(`cq-def${tf.id}`, CQ_EVERY)) continue;
      const go = near.map((r) => r.u);
      for (const u of go) used.add(u.id);
      taken.add(tf.id);
      const ids = go.map((u) => u.id);
      g.issue(t, { type: 'attackMove', ids, x: tf.x, y: tf.y, ...(ids.length >= 2 ? { formation: 'wedge' } : {}) });
    }

    let avail = reserves.filter((r) => !used.has(r.u.id));
    if (!avail.length) return;

    // 1b. Opportunistischer Flanken-Überfall gegen ungedeckte gegnerische FOBs oder offene Stadtränder
    const leftAfterRaid = this.startRaid(s, avail.map((r) => r.u));
    if (leftAfterRaid.length < avail.length) {
      const keep = new Set(leftAfterRaid.map((u) => u.id));
      avail = avail.filter((r) => keep.has(r.u.id));
      if (!avail.length) return;
    }

    // 2. Sammelpunkt (vorderste eigene unbestrittene Flagge Richtung Ziel, wie flagSpawn)
    const own = spawnFlags(g, t);
    const mainGoal = this.flagTarget(s.ax, s.ay, taken);
    const stage = own.length && mainGoal
      ? own.slice().sort((a, b) => dist(a.x, a.y, mainGoal.x, mainGoal.y) - dist(b.x, b.y, mainGoal.x, mainGoal.y) || a.id - b.id)[0]
      : avail[0].f;

    const stageR = g.conquest.size * CQ_STAGE_R;
    const staged = [];
    const far = [];
    for (const r of avail) {
      if (dist(r.u.x, r.u.y, stage.x, stage.y) <= stageR) staged.push(r.u);
      else far.push(r.u);
    }

    // Hilfsfunktion: prüft, ob eine Gruppe bereit für einen Vorstoß auf `goal` ist, und schickt sie los
    const launch = (units, key) => {
      if (!units.length) return false;
      const cx = units.reduce((a, u) => a + u.x, 0) / units.length;
      const cy = units.reduce((a, u) => a + u.y, 0) / units.length;
      const goal = this.flagTarget(cx, cy, taken);
      if (!goal) return false;
      const foes = foeCount(goal);
      // Unverteidigte neutrale Flagge: schnelle Abteilung darf vorstoßen (Kolonne für schnellen Transit)
      if (goal.owner < 0 && foes === 0) {
        if (units.length < CQ_SNATCH_MIN || !this.once(`cq-snatch${goal.id}`, CQ_EVERY)) return false;
        const go = units.length >= CQ_SNATCH_MIN + CQ_SNATCH_MAX
          ? units.slice().sort((a, b) => dist(a.x, a.y, goal.x, goal.y) - dist(b.x, b.y, goal.x, goal.y) || a.id - b.id).slice(0, CQ_SNATCH_MAX)
          : units;
        taken.add(goal.id);
        const ids = go.map((u) => u.id);
        g.issue(t, { type: 'attackMove', ids, x: goal.x, y: goal.y, ...(ids.length >= 2 ? { formation: 'column' } : {}) });
        return true;
      }
      // Besetzte oder feindliche Flagge: gebündelte verbundene Einsatzgruppe (Mindeststärke & Gruppengröße, mit Geduld)
      const strength = units.reduce((sum, u) => sum + unitVal(u), 0);
      const wait = g.time - (this.lastCqWave ?? 0);
      const pat = Math.max(CQ_PATIENCE_MIN, 1 - wait / CQ_PATIENCE);
      const need = Math.max(this.cfg.attackStrength * CQ_WAVE_SHARE, foes * THREAT_PER_UNIT * CQ_ODDS) * pat;
      const ready = (units.length >= CQ_GROUP_MIN && strength >= need) || (wait >= CQ_PATIENCE && units.length >= CQ_TIMEOUT_MIN);
      if (!ready || !this.once(key, CQ_EVERY)) return false;
      taken.add(goal.id);
      this.lastCqWave = g.time;
      const foesAtGoal = s.enemies.filter((e) => flagAt(g, e.x, e.y) === goal);
      this.launchWave(s, units, goal.x, goal.y, { defended: true, enemies: foesAtGoal });
      return true;
    };

    // 3. Gesammelte Einsatzgruppe am Sammelpunkt losschicken (falls stark genug)
    launch(staged, 'cq-push');

    // 4. Ferne Reserven: wenn sie selbst schon eine volle Einsatzgruppe bilden, direkt angreifen; sonst in Kolonne zum Sammelpunkt
    if (far.length && !launch(far, 'cq-far') && this.once('cq-rally', CQ_RALLY_EVERY)) {
      const ids = far.map((u) => u.id);
      g.issue(t, { type: 'attackMove', ids, x: stage.x, y: stage.y, ...(ids.length >= 2 ? { formation: 'column' } : {}) });
    }
  },
};

