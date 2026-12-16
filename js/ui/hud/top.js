// HUD, Kopfleiste: Ressourcen, Punkte oder Tickets, Konfliktzone, Hot Zone, Wetter, Uhr und Knopfbeschriftungen.
// Methoden der Klasse Hud (core.js), eingehängt über Object.assign (topMethods). updateTop ruft die Teile in fester Reihenfolge auf.
import { BALANCE } from '../../data/balance.js';
import { storedCrates } from '../../game/crates.js';
import { ticketDrain } from '../../game/conquest.js';
import { seasonLabel, WEATHER_NAMES, weatherEffect } from '../../game/weather.js';
import { hasMarket } from '../../game/city/query.js';
import { RES_KEYS, NEG_COLOR, WX_ICON, WX_COLOR, pct, fmtDe, fmtRate, fmtTime } from './common.js';

// Zahlen je Team in der Teamfarbe, getrennt durch „:“
const perTeam = (arr) => arr.map((v, i) => `<b style="color:${BALANCE.teamColors[i]}">${v}</b>`).join('<i>:</i>');
const TICKET_REASON = { neutral: 'Karte neutral', leading: 'an der Spitze', noFlag: 'keine Flagge', behind: 'weniger Flaggen' };

// Letzte geschriebene Werte je Element (WeakMap): gleiche Strings/Werte werden nicht erneut ins DOM geschrieben.
const lastWritten = new WeakMap();
const slot = (el) => {
  let s = lastWritten.get(el);
  if (!s) lastWritten.set(el, (s = {}));
  return s;
};
const setText = (el, text) => {
  const s = slot(el);
  if (s.text === text) return;
  s.text = text;
  el.textContent = text;
};
const setHtml = (el, html) => {
  const s = slot(el);
  if (s.html === html) return;
  s.html = html;
  el.innerHTML = html;
};
const setStyle = (el, prop, value) => {
  const s = slot(el);
  const k = `style.${prop}`;
  if (s[k] === value) return;
  s[k] = value;
  el.style[prop] = value;
};
const setTitle = (el, title) => {
  const s = slot(el);
  if (s.title === title) return;
  s.title = title;
  el.title = title;
};
const setClass = (el, name, on) => {
  const s = slot(el);
  const k = `class.${name}`;
  const v = !!on;
  if (s[k] === v) return;
  s[k] = v;
  el.classList.toggle(name, v);
};

export const topMethods = {
  updateTop() {
    const g = this.game;
    const t = g.teams[this.team];
    this.updateResources(g, t);
    const cq = g.conquest;
    this.updatePoints(g, cq);
    this.updateZone(g, t, cq);
    if (cq) this.updateFlags(cq);
    this.updateHot(g);
    this.updateWeather();
    this.updateClock(g);
  },

  /** Ressourcenfelder (Wert, Rate, Tooltip), Markt- und Forschungsknopf. */
  updateResources(g, t) {
    for (const k of RES_KEYS) {
      const el = this.res[k];
      const v = t.income[k];
      const neg = v <= -0.05; // Netto-Verbrauch (Munition/Treibstoff)
      setText(el.val, String(Math.floor(t.res[k])));
      setText(el.rate, `${neg ? '−' : '+'}${fmtRate(Math.abs(v))}/s`);
      setStyle(el.rate, 'color', neg ? NEG_COLOR : '');
      // Lagersorten: Summe aller fertigen FOB-Lager; Geld ist global
      const lines = [`Geld (global): je Einheit in der Konfliktzone ${fmtDe(BALANCE.zone.unitIncome)}/s, in der Hot Zone ${fmtDe(BALANCE.hot.unitIncome)}/s, je eingelagerte Versorgungskiste ${fmtDe(BALANCE.crates.income)}/s; bleibt von Runde zu Runde`];
      if (t.used[k] !== undefined) lines.push(`verbraucht: ${Math.floor(t.used[k])}`);
      if (k === 'money') {
        // Einfuhr der Rohwaren (Paket „Import“): Geld je s für die Werke, siehe Wirtschaftsanzeige
        const ic = g.city[this.team]?.stats?.importCost ?? 0;
        if (ic > 0.005) lines.push(`Einfuhr der Rohwaren: −${fmtDe(fmtRate(ic))} Geld/s (Werke, siehe Wirtschaft)`);
        lines.push('Antippen: Marktmenü (mit fertigem Markt)');
      }
      const tip = lines.join('\n');
      setTitle(el.box, tip);
    }
    // Geldanzeige als Knopf zum Marktmenü hervorheben, sobald ein Markt steht
    setClass(this.res.money.box, 'mk-on', hasMarket(g, this.team));
    // Forschungsknopf leuchtet, solange eine Forschung läuft
    if (this.researchBtn) setClass(this.researchBtn, 'on', !!t.tech?.cur);
    // Rahmenauswahl (Touch) ist an: Knopf leuchtet
    if (this.selectBtn) setClass(this.selectBtn, 'on', this.controller.view.mode === 'boxSelect');
  },

  /** Punktebalken je Team; Eroberung: verbliebene Tickets und gehaltene Flaggen. */
  updatePoints(g, cq) {
    const tickets0 = cq ? (cq.startTickets ?? Math.round(g.winPoints * BALANCE.conquest.ticketMul)) : 0;
    for (let i = 0; i < g.teams.length; i++) {
      const tm = g.teams[i];
      const p = this.pts[i];
      if (cq) {
        // Eroberung: Balken = verbliebene Tickets, dahinter die Zahl der gehaltenen Flaggen
        setStyle(p.fill, 'width', pct(Math.max(0, tm.tickets) / tickets0));
        setText(p.num, tm.out ? 'raus' : `${Math.max(0, tm.tickets)} · ${cq.held[i]}⚑`);
      } else {
        setStyle(p.fill, 'width', pct(tm.points / g.winPoints));
        setText(p.num, `${tm.points} / ${g.winPoints}`);
      }
    }
    if (!cq) return;
    const own = g.teams[this.team];
    const { loss, reason } = ticketDrain(cq.held[this.team], Math.max(...cq.held), own.tickets);
    const time = fmtDe(BALANCE.conquest.tickEvery);
    const rate = own.out ? '' : `${loss > 0 ? '−' : ''}${fmtDe(loss)} ${loss === 1 ? 'Ticket' : 'Tickets'} je ${time} s · ${TICKET_REASON[reason]}`;
    setText(this.ticketRate, rate);
    setClass(this.ticketRate, 'losing', loss > 0 && !own.out);
  },

  /** Die Flaggenknöpfe bleiben bei Besitzwechseln im DOM und behalten ihren Fokus. */
  updateFlags(cq) {
    for (const [i, button] of this.flagButtons.entries()) {
      const owner = cq.flags[i].owner;
      const key = String(owner);
      if (button.dataset.owner === key) continue;
      button.dataset.owner = key;
      button.style.setProperty('--flag-color', BALANCE.teamColors[owner] ?? '#b8beb6');
    }
  },

  /** Konfliktzone: Besitzer, Zahlen je Team, Zonengeld und der Füllbalken. */
  updateZone(g, t, cq) {
    const z = g.zone;
    let label;
    let col;
    if (z.contested) {
      label = 'umkämpft';
      col = '#e8ece4';
    } else if (z.owner >= 0) {
      label = `Zone: ${BALANCE.teamNames[z.owner]}`;
      col = BALANCE.teamColors[z.owner];
    } else {
      label = 'neutral';
      col = '#9aa596';
    }
    if (cq) {
      label = `Flaggen ${cq.held[this.team]}/${cq.flags.length}`;
      col = BALANCE.teamColors[this.team];
    }
    // Geld des eigenen Teams aus der Zone: je Einheit in der Zone, in der Hot Zone das Doppelte
    const me = this.team;
    const hzCount = g.hot ? g.hot.counts[me] : 0;
    const nCrates = storedCrates(g, me);
    const crateTxt = nCrates ? `, ${nCrates} Kiste${nCrates > 1 ? 'n' : ''}` : '';
    const inc =
      `<span class="zone-inc" title="Geld aus der Konfliktzone (je Einheit ${fmtDe(BALANCE.zone.unitIncome)}/s, in der Hot Zone ${fmtDe(BALANCE.hot.unitIncome)}/s${cq ? `, je Flagge ${fmtDe(BALANCE.conquest.flagIncome)}/s` : ''}) und aus Versorgungskisten (je ${fmtDe(BALANCE.crates.income)}/s)">` +
      `+${fmtRate(t.rate.money)} Geld/s (${z.counts[me]} Einheiten in der Zone, ${hzCount} in der Hot Zone${crateTxt})</span>`;
    setHtml(
      this.zoneEl,
      `<span class="zone-state" style="color:${col}">${label}</span>` +
        `<span class="zone-cnt">${perTeam(z.counts)}</span>` +
        (cq ? '' : `<span class="zone-cnt" title="Wertung (Hot Zone doppelt)"><small>Wertung</small> ${perTeam(z.weight)}</span>`) +
        inc,
    );
    const bar = z.bar;
    setStyle(this.capFill, 'width', pct(bar.p));
    setStyle(this.capFill, 'background', bar.team >= 0 ? BALANCE.teamColors[bar.team] : 'transparent');
  },

  /** Hot Zone: Besitzer und Zahlen je Team. */
  updateHot(g) {
    const hz = g.hot;
    const hc = hz.contested ? '#e8ece4' : hz.owner >= 0 ? BALANCE.teamColors[hz.owner] : '#9aa596';
    const hl = hz.contested ? 'HOT umkämpft' : hz.owner >= 0 ? `HOT ${BALANCE.teamNames[hz.owner]}` : 'HOT neutral';
    setHtml(
      this.hotEl,
      `<span class="zone-state" style="color:${hc}">${hl}</span>` + `<span class="zone-cnt">${perTeam(hz.counts)}</span>`,
    );
  },

  /** Uhr und Beschriftung der Knöpfe (Tempo, Pause, Ton). */
  updateClock(g) {
    setText(this.timeEl, fmtTime(g.time));
    const st = this.app.status ? this.app.status() : { paused: false, speed: 1 };
    setText(this.speedBtn, `${st.speed}×`);
    setText(this.pauseBtn, st.paused ? 'Weiter' : 'Pause');
    setText(this.soundBtn, st.sound === false ? '🔇' : '🔊');
  },


  /** Wetter in Worten: „Winter, Schnee: Sicht −20 %, Fahrzeuge −20 %“. */
  weatherText() {
    const w = this.game.weather;
    const eff = weatherEffect(w.kind, w.season);
    return `${seasonLabel(w)}, ${WEATHER_NAMES[w.kind]}${eff ? `: ${eff}` : ': keine Einschränkung'}`;
  },


  /** Wetteranzeige oben (Symbol und Name; nur neu, wenn sich etwas ändert). */
  updateWeather() {
    const w = this.game.weather;
    if (!this.wxEl || !w?.on) return;
    const key = `${w.season}/${w.christmas ? 1 : 0}/${w.kind}`;
    if (key === this.wxKey) return;
    this.wxKey = key;
    this.wxEl.style.color = WX_COLOR[w.kind];
    this.wxEl.title = `${this.weatherText()} (antippen für Details)`;
    this.wxEl.innerHTML =
      `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">${WX_ICON[w.kind]}</svg>` +
      `<span class="wx-name"><small>${seasonLabel(w)}</small> ${WEATHER_NAMES[w.kind]}</span>`;
  },
};
