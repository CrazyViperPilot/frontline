// Plätze der Verbandsleiste (Paket GRP, UX-Vertrag frontline6-ux.md §2–§5): Ein Platz (Ziffer 1–9, 0) hält eine Gruppe (nur Oberfläche,
// view.groups) oder einen Verband (Spielzustand game.squads, Änderungen über game.issue). Methoden des Controllers (Object.assign),
// kein DOM. Strg+Ziffer speichert, Ziffer wählt, Shift+Ziffer wählt dazu, Strg+Shift+Ziffer fügt die Auswahl dem Platz hinzu.
import { BALANCE } from '../../data/balance.js';
import { FORMATIONS, FORMATION_NAMES } from '../../game/formation.js';
import { squadAt } from '../../game/squads.js';

const GROUP_DOUBLE_MS = 500; // Gruppentaste zweimal = Kamera hin
/** Reihenfolge der Plätze in der Leiste: 1 bis 9, dann 0. */
export const SLOT_ORDER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];

export const squadMethods = {
  /** Verband des eigenen Teams auf Platz n oder null. */
  squadAt(n) {
    return squadAt(this.game, this.team, n);
  },

  /** Lebende Einheiten (auf der Karte) des Platzes n: Verband vor Gruppe. */
  slotUnits(n) {
    const sq = this.squadAt(n);
    const ids = sq ? sq.ids : this.view.groups[n] ?? [];
    const out = [];
    for (const id of ids) {
      const e = this.game.getEntity(id);
      if (e && e.team === this.team) out.push(e);
    }
    return out;
  },

  /** Belegte Plätze in Leistenfolge: { n, squad, units }. Leere Gruppen fallen weg, Verbände bleiben (auch leer). */
  slots() {
    const out = [];
    for (const n of SLOT_ORDER) {
      const squad = this.squadAt(n);
      if (!squad && !this.view.groups[n]) continue;
      const units = this.slotUnits(n);
      if (!squad && !units.length) {
        delete this.view.groups[n];
        continue;
      }
      out.push({ n, squad, units });
    }
    return out;
  },

  /** Platz, dessen lebende Einheiten genau der Auswahl entsprechen (für die Verbandskarte), oder null. */
  currentSlot() {
    const sel = this.view.selection;
    if (!sel.size) return null;
    for (const n of SLOT_ORDER) {
      const squad = this.squadAt(n);
      if (!squad && !this.view.groups[n]) continue;
      const units = this.slotUnits(n);
      if (units.length && units.length === sel.size && units.every((u) => sel.has(u.id))) return n;
    }
    return null;
  },

  /** Verband der aktuellen Auswahl (genau seine Mitglieder gewählt) oder null. */
  currentSquad() {
    const n = this.currentSlot();
    return n === null ? null : this.squadAt(n);
  },

  /** Formation für Marsch- und Angriffsbefehle: die des gewählten Verbands, sonst die der Steuerung (F). */
  moveFormation() {
    return this.currentSquad()?.formation ?? this.formation;
  },

  /** Nächste Formation (Locker → Linie → Keil → Kolonne); bei gewähltem Verband als Befehl an den Verband. */
  cycleFormation() {
    const sq = this.currentSquad();
    if (sq) {
      const next = FORMATIONS[(FORMATIONS.indexOf(sq.formation) + 1) % FORMATIONS.length];
      if (this.issue({ type: 'squadFormation', slot: sq.slot, formation: next }).ok) this.message(`${sq.name}: Formation ${FORMATION_NAMES[next]}`);
      return;
    }
    this.formation = FORMATIONS[(FORMATIONS.indexOf(this.formation) + 1) % FORMATIONS.length];
    this.message(`Formation: ${FORMATION_NAMES[this.formation]}`);
  },

  /** Strg+Ziffer: Auswahl als Gruppe speichern; auf einem Verbandsplatz ersetzt sie dessen Mitglieder (Soll bleibt). */
  assignGroup(n) {
    const all = this.selected().map((e) => e.id); // Gruppen dürfen auch Gebäude halten (wie bisher), Verbände nur Einheiten
    if (!all.length) {
      this.message(`Gruppe ${n}: nichts ausgewählt`);
      return;
    }
    const sq = this.squadAt(n);
    if (sq) {
      const ids = this.selectedUnits().map((e) => e.id);
      if (this.issue({ type: 'squadMembers', slot: n, op: 'set', ids }).ok) this.message(`${sq.name}: Mitglieder ersetzt`);
      return;
    }
    this.view.groups[n] = all;
    this.message(`Gruppe ${n} gespeichert`);
  },

  /** Strg+Shift+Ziffer bzw. Menü „Auswahl hinzufügen“: Auswahl dem Platz hinzufügen (leerer Platz: neue Gruppe). */
  addToSlot(n) {
    const all = this.selected().map((e) => e.id);
    if (!all.length) {
      this.message(`Gruppe ${n}: nichts ausgewählt`);
      return;
    }
    const sq = this.squadAt(n);
    if (sq) {
      const ids = this.selectedUnits().map((e) => e.id);
      if (this.issue({ type: 'squadMembers', slot: n, op: 'add', ids }).ok) this.message(`${sq.name}: Auswahl hinzugefügt`);
      return;
    }
    const old = (this.view.groups[n] ?? []).filter((id) => this.game.getEntity(id));
    this.view.groups[n] = [...old, ...all.filter((id) => !old.includes(id))];
    this.message(old.length ? `Gruppe ${n}: Auswahl hinzugefügt` : `Gruppe ${n} gespeichert`);
  },

  /** Ziffer bzw. Chip: Platz wählen (add: zur Auswahl hinzu). Liefert true, wenn derselbe Platz kurz nochmal gewählt wurde (Kamera hin). */
  selectGroup(n, add = false) {
    const now = performance.now();
    const dbl = !add && !!this.lastGroup && this.lastGroup.n === n && now - this.lastGroup.t < GROUP_DOUBLE_MS;
    this.lastGroup = { n, t: now };
    const sq = this.squadAt(n);
    const units = this.slotUnits(n);
    if (!units.length) {
      if (!sq) delete this.view.groups[n];
      this.message(sq ? `${sq.name}: keine Einheit auf der Karte` : `Gruppe ${n} ist leer`);
      return false;
    }
    const sel = this.view.selection;
    if (!add) sel.clear();
    for (const u of units) sel.add(u.id);
    return dbl;
  },

  /** Nächster freier Platz (weder Gruppe noch Verband) in Leistenfolge oder null. */
  freeSlot() {
    return SLOT_ORDER.find((n) => !this.squadAt(n) && !this.slotUnits(n).length) ?? null;
  },

  /** Plus-Chip (Touch, UX §3): Auswahl als Gruppe auf dem nächsten freien Platz. */
  plusGroup() {
    const n = this.freeSlot();
    if (n === null) {
      this.message('Alle Plätze belegt');
      return null;
    }
    this.assignGroup(n);
    return n;
  },

  /** Plus-Chip zeigen? Mindestens plusMin eigene Einheiten gewählt, ein Platz frei, Auswahl noch kein Platz. */
  canPlus() {
    return !this.watchOnly && this.selectedUnits().length >= BALANCE.squad.plusMin && this.freeSlot() !== null && this.currentSlot() === null; // schon ein Platz: kein Plus
  },

  /** Gruppe → Verband („Verband führen“): Sollstärke = Zusammensetzung jetzt. */
  formSquad(n) {
    const ids = this.slotUnits(n).map((u) => u.id);
    const r = this.issue({ type: 'squadForm', slot: n, ids });
    if (r.ok) {
      delete this.view.groups[n];
      this.message(`${r.squad.name} geführt`);
    }
    return r;
  },

  /** Verband → Gruppe („Gruppe statt Verband“): Mitglieder bleiben gewählt und als Gruppe gespeichert. */
  squadToGroup(n) {
    const ids = this.slotUnits(n).map((u) => u.id);
    if (!this.issue({ type: 'squadDisband', slot: n }).ok) return;
    if (ids.length) this.view.groups[n] = ids;
    this.message(`Gruppe ${n} statt Verband`);
  },

  /** Platz auflösen (Verband und Gruppe), ohne Rückfrage (UX §4). */
  disbandSlot(n) {
    const sq = this.squadAt(n);
    if (sq && !this.issue({ type: 'squadDisband', slot: n }).ok) return;
    delete this.view.groups[n];
    this.message(sq ? `${sq.name} aufgelöst` : `Gruppe ${n} aufgelöst`);
  },

  renameSquad(n, name) {
    const r = this.issue({ type: 'squadRename', slot: n, name });
    if (r.ok) this.message(`Verband ${n}: ${r.name}`);
  },

  /** „Soll = jetzt“: Sollstärke auf die Zusammensetzung jetzt. */
  squadTargetNow(n) {
    const sq = this.squadAt(n);
    if (sq && this.issue({ type: 'squadTarget', slot: n, now: true }).ok) this.message(`${sq.name}: Sollstärke = jetzt`);
  },

  /** „Zurückholen“: Mitglieder mit Einzelbefehl folgen wieder dem Verband. */
  recallSquad(n) {
    const sq = this.squadAt(n);
    if (sq && this.issue({ type: 'squadRecall', slot: n }).ok) this.message(`${sq.name}: zurückgeholt`);
  },
};
