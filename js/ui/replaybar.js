// Leiste beim Ansehen eines Replays (Paket „Replays“, PRD §16a): Pause/Weiter, Tempo, Spielzeit/Gesamtdauer, Blick (Nebel eines
// Teams der Partie oder „alles sichtbar“) und Beenden. Nur Oberfläche: liest den Zustand über `ctl`, ändert das Spiel nie. DOM.
// Export: ReplayBar.
import { BALANCE } from '../data/balance.js';
import { esc, fmtTime } from './menu/common.js';

export class ReplayBar {
  /**
   * parent: Elternelement; ctl: { status() → { paused, speed, time, total, view }, teams: [Teamnummern], togglePause(), cycleSpeed(),
   * setView('all' | Team), quit() }.
   */
  constructor(parent, ctl) {
    this.ctl = ctl;
    const el = document.createElement('div');
    el.className = 'replay-bar';
    el.setAttribute('role', 'toolbar');
    el.setAttribute('aria-label', 'Replay');
    const opts = ctl.teams.map((t) => `<option value="${t}">Blick ${esc(BALANCE.teamNames[t])}</option>`).join('');
    el.innerHTML = `<b class="rp-tag">Replay</b>
      <button type="button" class="btn-sm" data-rp="pause" title="Pause (P)">Pause</button>
      <button type="button" class="btn-sm" data-rp="speed" title="Tempo (+ / -)">1×</button>
      <span class="rp-time" data-rp-time>00:00 / 00:00</span>
      <select class="rp-view" data-rp-view aria-label="Blick: Nebel eines Teams oder alles sichtbar">${opts}<option value="all">Alles sichtbar</option></select>
      <button type="button" class="btn-sm" data-rp="quit" title="Replay beenden, zurück zum Startmenü">Beenden</button>`;
    parent.append(el);
    this.el = el;
    this.pauseBtn = el.querySelector('[data-rp=pause]');
    this.speedBtn = el.querySelector('[data-rp=speed]');
    this.timeEl = el.querySelector('[data-rp-time]');
    this.viewSel = el.querySelector('[data-rp-view]');
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-rp]');
      if (!b) return;
      if (b.dataset.rp === 'pause') ctl.togglePause();
      else if (b.dataset.rp === 'speed') ctl.cycleSpeed();
      else if (b.dataset.rp === 'quit') ctl.quit();
      this.update();
    });
    this.viewSel.addEventListener('change', () => {
      const v = this.viewSel.value;
      ctl.setView(v === 'all' ? 'all' : Number(v));
      this.viewSel.blur(); // Tasten (Leertaste, Pfeile) wieder an die Karte
    });
    this.key = '';
    this.update();
  }

  /** Anzeige nachziehen (jedes Bild; schreibt das DOM nur bei Änderung). */
  update() {
    const st = this.ctl.status();
    const key = `${st.paused}|${st.speed}|${Math.floor(st.time)}|${st.view}`;
    if (key === this.key) return;
    this.key = key;
    this.pauseBtn.textContent = st.paused ? 'Weiter' : 'Pause';
    this.speedBtn.textContent = `${st.speed}×`;
    this.timeEl.textContent = `${fmtTime(st.time)} / ${fmtTime(st.total)}`;
    this.viewSel.value = String(st.view);
  }

  destroy() {
    this.el.remove();
  }
}
