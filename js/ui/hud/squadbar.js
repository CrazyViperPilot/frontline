// HUD, Verbandsleiste und Verbandskarte (Paket GRP, UX-Vertrag frontline6-ux.md §3–§5): je belegtem Platz ein Chip links am Rand
// (Ziffer, Typzeichen, Stärkebalken, bei Verbänden Status mit Farbe und Zeichen, Hinweispunkt), Plus-Chip auf Touch, Menü per Rechtsklick
// oder Halten (BALANCE.squad.holdMs), Verbandskarte statt Infofeld. Methoden der Klasse Hud (core.js) über Object.assign (squadMethods).
// Das Zahnrad öffnet die armeeweite Routineautomatik. Beim Ansehen eines Replays nur lesend (watchOnly).
import { BALANCE } from '../../data/balance.js';
import { lacksAmmo } from '../../game/entities.js';
import { ARMY_AUTO, SQUAD_AUTO, squadAutoBlock } from '../../game/automation.js';
import { armyAutoButton, autoButton, toggleArmyAuto } from '../autocontrol.js';
import { SQUAD_STATUS, squadMembers } from '../../game/squads.js';
import { FORMATION_NAMES } from '../../game/formation.js';
import { esc, bar, pct, COLOR } from './common.js';

/** Zeichen je Status (immer mit Farbe zusammen, Rot-Grün-Schwäche; Farben in css/style.css .st-…). */
const STATUS_GLYPH = { ready: '✓', combat: '⚔', weak: '▼', refill: '↻' };
/** Typzeichen der Mehrheit (das endgültige Zeichen legt ART fest). */
const TYPE_GLYPH = { armor: '◆', inf: '●', air: '✈', mixed: '◈' };
const MAJORITY = 0.6; // Anteil, ab dem eine Art das Typzeichen bestimmt (sonst gemischt); reine Anzeige

const kindOf = (def) => (def.armor === 'air' ? 'air' : def.armor === 'inf' ? 'inf' : 'armor');

/** Typzeichen aus Einheitendefinitionen (bzw. Sollstärke eines leeren Verbands). */
function typeGlyph(defs) {
  if (!defs.length) return TYPE_GLYPH.mixed;
  const n = {};
  for (const d of defs) n[kindOf(d)] = (n[kindOf(d)] || 0) + 1;
  const [best, cnt] = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  return cnt / defs.length >= MAJORITY ? TYPE_GLYPH[best] : TYPE_GLYPH.mixed;
}

const sumTarget = (sq) => Object.values(sq.target).reduce((a, n) => a + n, 0);

export const squadBarMethods = {
  initSquadBar() {
    const bar = this.root.querySelector('[data-squadbar]');
    this.sqBar = bar;
    this.sqBarHtml = '';
    this.sqHold = null; // laufendes Halten { n, timer, x, y }
    this.sqHeld = false; // Halten hat das Menü geöffnet: folgenden Klick schlucken
    this.sqMenu = document.createElement('div');
    this.sqMenu.className = 'sq-menu';
    this.sqMenu.hidden = true;
    this.root.appendChild(this.sqMenu);
    this.autoPanel = document.createElement('div');
    this.autoPanel.className = 'sq-menu auto-panel';
    this.autoPanel.hidden = true;
    this.autoPanel.setAttribute('role', 'dialog');
    this.autoPanel.setAttribute('aria-label', 'Automatik');
    this.root.appendChild(this.autoPanel);
    this.root.addEventListener('contextmenu', this.autoTip = (e) => {
      const button = e.target.closest('.auto-toggle.off');
      if (!button) return;
      e.preventDefault();
      this.controller.message(button.title);
    });
    this.sqWin = null; // Telefon: ganze Verbandskarte als Fenster (Platz) oder null
    const clearHold = () => {
      if (this.sqHold) clearTimeout(this.sqHold.timer);
      this.sqHold = null;
    };
    this.sqH = {
      down: (e) => {
        const chip = e.target.closest('[data-slot]');
        clearHold();
        this.sqHeld = false;
        if (!chip || e.pointerType === 'mouse') return;
        const n = Number(chip.dataset.slot);
        this.sqHold = {
          n, x: e.clientX, y: e.clientY,
          timer: setTimeout(() => {
            this.sqHold = null;
            this.sqHeld = true;
            this.openSquadMenu(n, chip);
          }, BALANCE.squad.holdMs),
        };
      },
      move: (e) => {
        if (this.sqHold && Math.hypot(e.clientX - this.sqHold.x, e.clientY - this.sqHold.y) > 10) clearHold(); // Wischen der Leiste
      },
      up: clearHold,
      menu: (e) => {
        e.preventDefault();
        e.stopPropagation(); // kein Bewegungsbefehl, kein Browsermenü
        const chip = e.target.closest('[data-slot]');
        if (chip && !this.sqHeld) this.openSquadMenu(Number(chip.dataset.slot), chip);
      },
      outside: (e) => {
        if (!this.sqMenu.hidden && !this.sqMenu.contains(e.target) && !e.target.closest?.('[data-slot]')) this.closeSquadMenu();
        if (!this.autoPanel.hidden && !this.autoPanel.contains(e.target) && !e.target.closest?.('[data-act=auto-panel]')) this.autoPanel.hidden = true;
      },
      key: (e) => {
        if (e.target?.matches?.('[data-sqname]') && e.key === 'Enter') {
          e.preventDefault();
          this.commitRename(e.target);
        } else if (e.key === 'Escape' && !this.sqMenu.hidden) this.closeSquadMenu();
        else if (e.key === 'Escape' && !this.autoPanel.hidden) {
          e.preventDefault();
          e.stopPropagation();
          this.autoPanel.hidden = true;
          this.updateSquadBar();
          this.sqBar.querySelector('[data-act=auto-panel]')?.focus();
        }
      },
    };
    bar.addEventListener('pointerdown', this.sqH.down);
    bar.addEventListener('pointermove', this.sqH.move);
    bar.addEventListener('pointerup', this.sqH.up);
    bar.addEventListener('pointercancel', this.sqH.up);
    bar.addEventListener('contextmenu', this.sqH.menu);
    document.addEventListener('pointerdown', this.sqH.outside, true);
    document.addEventListener('keydown', this.sqH.key);
  },

  destroySquadBar() {
    clearTimeout(this.sqHold?.timer);
    document.removeEventListener('pointerdown', this.sqH.outside, true);
    document.removeEventListener('keydown', this.sqH.key);
    this.root.removeEventListener('contextmenu', this.autoTip);
  },

  /** Hinweispunkt (UX §3): geschwächt ohne Auffüllen, ein Mitglied ohne Munition oder Mitglieder mit Einzelbefehl. */
  squadNeedsCare(sq, units) {
    const paused = this.game.teams[sq.team]?.auto?.paused;
    return (sq.status === 'weak' && (!sq.auto?.refill || paused)) || sq.manual.length > 0 || units.some((u) => u.weapons.length && lacksAmmo(u));
  },

  /** Ein Chip der Leiste. */
  chipHtml(slot, cur) {
    const { n, squad: sq, units } = slot;
    const own = units.filter((e) => e.kind === 'unit');
    let cls = 'chip';
    let strength;
    let tip;
    let st = '';
    if (sq) {
      const full = sumTarget(sq);
      strength = full ? sq.ids.length / full : 1;
      cls += ` sq st-${sq.status}`;
      st = `<span class="st" aria-hidden="true">${STATUS_GLYPH[sq.status]}</span>`;
      tip = `${n} · ${sq.name}: ${sq.ids.length}/${full} · ${SQUAD_STATUS[sq.status]}`;
      if (this.squadNeedsCare(sq, own)) cls += ' care';
    } else {
      const saved = this.controller.view.groups[n]?.length || units.length;
      strength = units.length / saved;
      tip = `Gruppe ${n}: ${units.length} ${units.length === 1 ? 'Einheit' : 'Einheiten'}`;
    }
    if (n === cur) cls += ' cur';
    const defs = own.length ? own.map((u) => u.def) : [];
    const glyph = sq && !own.length ? TYPE_GLYPH.mixed : typeGlyph(defs);
    tip += this.controller.watchOnly ? '' : ' – Klick wählt, Doppelklick zeigt, Rechtsklick bzw. Halten: Menü';
    return (
      `<button type="button" class="${cls}" data-act="slot" data-slot="${n}" title="${esc(tip)}" aria-label="${esc(tip)}">` +
      `<b class="d">${n}</b><i class="ty" aria-hidden="true">${glyph}</i>${st}<i class="sb"><i style="width:${pct(strength)}"></i></i><i class="att" aria-hidden="true"></i></button>`
    );
  },

  updateSquadBar() {
    const c = this.controller;
    const slots = c.slots();
    const cur = c.currentSlot();
    let html = slots.map((s) => this.chipHtml(s, cur)).join('');
    if (c.canPlus() && window.matchMedia?.('(any-pointer: coarse)').matches) {
      html += '<button type="button" class="chip plus" data-act="slotplus" title="Auswahl als Gruppe speichern (wie Strg+Ziffer)" aria-label="Auswahl als Gruppe speichern">＋</button>';
    }
    const led = slots.filter((s) => s.squad);
    const attention = led.filter((s) => this.squadNeedsCare(s.squad, squadMembers(this.game, s.squad)));
    if (led.length && !c.watchOnly) {
      html += `<button type="button" class="chip auto-chip" data-act="auto-panel" aria-expanded="${!this.autoPanel.hidden}" title="Automatik" aria-label="Automatik${attention.length ? `, ${attention.length} Verbände brauchen Aufmerksamkeit` : ''}">⚙${attention.length ? ` <small>${attention.length}</small>` : ''}</button>`;
    } else this.autoPanel.hidden = true;
    if (html !== this.sqBarHtml) {
      this.sqBarHtml = html;
      this.sqBar.innerHTML = html;
      this.root.classList.toggle('has-slots', !!html);
    }
    if (!this.autoPanel.hidden) this.updateAutoPanel(attention);
    if (this.sqWin !== null && !c.squadAt(this.sqWin)) this.closeSquadWindow();
  },

  updateAutoPanel(attention) {
    const { team } = this.controller;
    const items = Object.entries(SQUAD_AUTO).map(([key, label]) =>
      `<div class="auto-mass"><span>${label}</span><button type="button" class="btn-sm" data-act="squad-auto" data-key="${key}" data-on="true" aria-label="${label}: alle an">alle an</button><button type="button" class="btn-sm" data-act="squad-auto" data-key="${key}" data-on="false" aria-label="${label}: alle aus">alle aus</button></div>`).join('');
    const hints = attention.map(({ n, squad }) =>
      `<button type="button" class="btn-sm" data-act="auto-attention" data-slot="${n}" title="${esc(squad.name)}">${n}</button>`).join('');
    const html = `<div class="auto-head"><b>Automatik</b><button type="button" class="btn-sm" data-act="auto-panel" aria-label="Schließen">✕</button></div>
      ${armyAutoButton(this.game, team, 'paused')}
      <div class="small muted">Für alle geführten Verbände</div>${items}
      <div class="small muted">Für die ganze Armee</div>${Object.keys(ARMY_AUTO).map((key) => armyAutoButton(this.game, team, key)).join('')}
      ${hints ? `<div class="auto-hints"><span>Braucht Aufmerksamkeit</span>${hints}</div>` : ''}`;
    if (this.autoPanel.autoHtml !== html) {
      this.autoPanel.autoHtml = html;
      this.autoPanel.innerHTML = html;
    }
  },

  autoAction(button) {
    const c = this.controller;
    if (c.watchOnly) return;
    const { act, key, slot, on } = button.dataset;
    if (act === 'auto-panel') this.autoPanel.hidden = !this.autoPanel.hidden;
    else if (act === 'auto-attention') {
      this.autoPanel.hidden = true;
      return this.slotClick(Number(slot), false);
    } else if (act === 'army-auto') {
      toggleArmyAuto(this.game, c.team, key, (text) => c.message(text));
    } else {
      const sq = slot === undefined ? null : c.squadAt(Number(slot));
      const next = sq ? !sq.auto?.[key] : on === 'true';
      if (sq && next && button.getAttribute('aria-disabled') === 'true') return c.message(button.title);
      const cmd = { type: 'squadAuto', key, on: next };
      if (sq) cmd.slot = sq.slot;
      if (c.issue(cmd).ok) c.message(`Automatik ${SQUAD_AUTO[key]}: ${sq?.name ?? 'alle Verbände'} ${next ? 'an' : 'aus'}`);
    }
    this.refresh();
  },

  /** Klick auf einen Chip: wählen (Shift: dazu), zweimal = Kamera hin. */
  slotClick(n, shift) {
    if (this.sqHeld) {
      this.sqHeld = false;
      return;
    }
    const c = this.controller;
    if (c.selectGroup(n, shift)) {
      const p = c.selectionCenter();
      if (p) c.camera.centerOn(p.x, p.y);
    }
    this.refresh();
  },

  /** Menü eines Platzes (Rechtsklick bzw. Halten); beim Ansehen eines Replays keines. */
  openSquadMenu(n, chip) {
    const c = this.controller;
    if (c.watchOnly) return;
    const sq = c.squadAt(n);
    const sel = c.selectedUnits().length > 0;
    const item = (act, label, on = true) => `<button type="button" class="btn-sm" data-act="sq" data-sq="${act}" data-slot="${n}"${on ? '' : ' disabled'}>${label}</button>`;
    let h = `<div class="sq-mh">${sq ? `${n} · ${esc(sq.name)}` : `Gruppe ${n}`}</div>`;
    if (sq) {
      h += item('rename', 'Umbenennen…') + item('add', 'Auswahl hinzufügen', sel) + item('set', 'Mit Auswahl ersetzen', sel) + item('now', 'Soll = jetzt');
      if (sq.manual.length) h += item('recall', `Zurückholen (${sq.manual.length})`);
      h += item('group', 'Gruppe statt Verband') + item('disband', 'Auflösen');
    } else {
      h += item('form', 'Verband führen', c.slotUnits(n).some((e) => e.kind === 'unit')) + item('add', 'Auswahl hinzufügen', sel) + item('set', 'Mit Auswahl ersetzen', sel) + item('disband', 'Auflösen');
    }
    this.sqMenu.innerHTML = h;
    this.sqMenu.hidden = false;
    const r = chip.getBoundingClientRect();
    this.sqMenu.style.left = `${Math.round(r.right + 6)}px`;
    this.sqMenu.style.top = `${Math.round(Math.max(8, Math.min(r.top, window.innerHeight - this.sqMenu.offsetHeight - 8)))}px`;
  },

  closeSquadMenu() {
    this.sqMenu.hidden = true;
    this.sqMenu.innerHTML = '';
  },

  /** Feld zum Umbenennen im Menü. */
  showRename(n) {
    const sq = this.controller.squadAt(n);
    if (!sq) return;
    this.sqMenu.innerHTML =
      `<div class="sq-mh">Verband ${n} umbenennen</div><input type="text" maxlength="${BALANCE.squad.nameMax}" value="${esc(sq.name)}" data-sqname="${n}" aria-label="Name des Verbands">` +
      `<button type="button" class="btn-sm" data-act="sq" data-sq="renameok" data-slot="${n}">OK</button>`;
    this.sqMenu.hidden = false;
    const inp = this.sqMenu.querySelector('input');
    inp.focus();
    inp.select();
  },

  commitRename(inp) {
    this.controller.renameSquad(Number(inp.dataset.sqname), inp.value);
    this.closeSquadMenu();
    this.refresh();
  },

  /** Knöpfe aus Menü und Verbandskarte (data-act="sq", data-sq, data-slot). */
  squadAction(act, n) {
    const c = this.controller;
    if (c.watchOnly) return;
    if (act === 'rename') return this.showRename(n);
    if (act === 'renameok') return this.commitRename(this.sqMenu.querySelector('[data-sqname]'));
    if (act === 'open') return this.sqWin === n ? this.closeSquadWindow() : this.openSquadWindow(n);
    if (act === 'close') return this.closeSquadWindow();
    if (act === 'form') c.formSquad(n);
    else if (act === 'add') c.addToSlot(n);
    else if (act === 'set') c.assignGroup(n);
    else if (act === 'now') c.squadTargetNow(n);
    else if (act === 'recall') c.recallSquad(n);
    else if (act === 'group') c.squadToGroup(n);
    else if (act === 'disband') c.disbandSlot(n);
    this.closeSquadMenu();
    this.refresh();
  },

  /** Telefon: ganze Verbandskarte als Fenster (UX §4). */
  openSquadWindow(n) {
    this.sqWin = n;
    this.root.classList.add('sq-win');
    this.refresh();
  },

  closeSquadWindow() {
    this.sqWin = null;
    this.root.classList.remove('sq-win');
  },

  /** Verbandskarte (Verband) bzw. Gruppenkarte für Platz n; ersetzt das Infofeld, solange genau dieser Platz gewählt ist. */
  squadCard(n) {
    const c = this.controller;
    const sq = c.squadAt(n);
    const ro = c.watchOnly;
    const btn = (act, label, tip = '') => (ro ? '' : `<button type="button" class="btn-sm" data-act="sq" data-sq="${act}" data-slot="${n}"${tip ? ` title="${esc(tip)}"` : ''}>${label}</button>`);
    const units = c.slotUnits(n).filter((e) => e.kind === 'unit');
    const counts = {};
    for (const u of units) counts[u.type] = (counts[u.type] || 0) + 1;
    if (!sq) {
      const comp = Object.entries(counts).map(([t, k]) => `${esc(units.find((u) => u.type === t).def.name)} ${k}`).join(' · ');
      return (
        // Knopf in der Kopfzeile: auf dem Telefon zeigt das Infofeld nur sie
        `<div class="sqcard"><div class="sq-head"><b>Gruppe ${n} · ${units.length} ${units.length === 1 ? 'Einheit' : 'Einheiten'}</b>` +
        `${units.length ? btn('form', 'Verband führen', 'Gruppe dauerhaft führen: Name, Sollstärke, Formation und Status, gilt auch für Spielstand und Replay') : ''}</div>` +
        `<div class="sq-body small">${comp || 'keine Einheiten (nur Gebäude)'}</div></div>`
      );
    }
    const all = squadMembers(this.game, sq);
    const types = [...new Set([...Object.keys(sq.target), ...Object.keys(counts)])];
    const name = (t) => esc(units.find((u) => u.type === t)?.def.name ?? t);
    const comp = types
      .map((t) => {
        const have = counts[t] || 0;
        const want = sq.target[t] || 0;
        return `<span class="${have ? '' : 'off'}">${name(t)} ${have}/${want}</span>`;
      })
      .join(' ');
    const supply = (label, vals, color) => {
      if (!vals.length) return '';
      const avg = vals.reduce((a, v) => a + v, 0) / vals.length;
      const min = Math.min(...vals);
      return `<div class="sq-sup"><span>${label}</span>${bar(avg, '', color)}<small>niedrigste ${Math.round(min * 100)} %</small></div>`;
    };
    const ammo = all.filter((u) => u.def.ammoMax > 0).map((u) => Math.max(0, Math.min(1, u.ammo / u.def.ammoMax)));
    const fuel = all.filter((u) => u.def.fuelMax > 0).map((u) => Math.max(0, Math.min(1, u.fuel / u.def.fuelMax)));
    const aboard = sq.ids.length - all.length;
    const marks = Object.entries(SQUAD_AUTO).map(([key, label]) => `${label}: ${sq.auto?.[key] ? 'an' : 'aus'}`).join(', ');
    const compactAuto = `<span class="sq-auto-compact" aria-label="${marks}">${Object.keys(SQUAD_AUTO).map((key) => sq.auto?.[key] ? '●' : '○').join(' ')}</span>`;
    const autoRow = Object.entries(SQUAD_AUTO).map(([key, label]) => {
      const on = !!sq.auto?.[key];
      return autoButton(label, on, `data-act="squad-auto" data-key="${key}" data-slot="${n}"`, on ? '' : squadAutoBlock(this.game, sq, key), ro);
    }).join('');
    const head =
      `<div class="sq-head"><b>${n} · ${esc(sq.name)}</b>${btn('rename', '✎', 'Umbenennen')}` +
      `<span class="sq-st st-${sq.status}">${STATUS_GLYPH[sq.status]} ${SQUAD_STATUS[sq.status]}</span>` +
      `<span class="sq-n">${sq.ids.length}/${sumTarget(sq)}</span>${compactAuto}${ro ? '' : `<button type="button" class="btn-sm sq-more" data-act="sq" data-sq="open" data-slot="${n}" aria-label="Ganze Verbandskarte">⋯</button>`}</div>`;
    return (
      `<div class="sqcard">${head}<div class="sq-body">` +
      `<div class="sq-comp small">${comp || 'keine Sollstärke'}</div>` +
      `<div class="small muted">Formation: ${FORMATION_NAMES[sq.formation]} (F)${aboard > 0 ? ` · ${aboard} an Bord` : ''}</div>` +
      supply('Munition', ammo, COLOR.ammo) +
      supply('Treibstoff', fuel, COLOR.fuel) +
      (sq.manual.length ? `<div class="small warn">${sq.manual.length} ${sq.manual.length === 1 ? 'Einheit' : 'Einheiten'} manuell ${btn('recall', 'Zurückholen')}</div>` : '') +
      `<div class="sq-auto-line"><span>Automatik</span>${autoRow}</div>` +
      `<div class="sq-btns">${btn('now', 'Soll = jetzt', 'Sollstärke auf die Zusammensetzung jetzt setzen')}${btn('group', 'Gruppe statt Verband')}${btn('disband', 'Auflösen')}</div>` +
      `</div></div>`
    );
  },
};
