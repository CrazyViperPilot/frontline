// Pausenmenü: Weiter, Speichern unter …, Replay speichern, Konto (kompakt), Grafik (Bildauflösung, Schatten und Detail der Ansicht 3D, Tiefenschärfe, Bildrate, Messanzeige), Lautstärke, Vollbild. pauseHtml baut den Dialog,
// makeCopyAct das „Speichern unter …“; showPause verdrahtet beides. Reines DOM, keine Spiellogik. Exporte: showPause, pauseHtml (Tests).
import { NAME_MAX, accountEmail } from '../saves.js';
import { matchSync } from '../match.js';
import { show, hideOverlay, markFullscreen, setFullscreen, volRow } from './common.js';
import { writeLowRes, writeShadows, writeDetail, writeFrameCap, writeDof, writeShake } from './prefs.js';
import { wireAccount } from './account.js';

/** Das HTML des Pausenmenüs; saveAs, account, display und audio wie bei showPause (leer = Abschnitt entfällt). */
export function pauseHtml(saveAs, account, display, audio, extra = null) {
  return `<section class="menu small-menu">
      <h2>Pause</h2>
      <div class="stack">
        <button type="button" class="primary" data-act="resume">Weiter (P)</button>
        ${saveAs ? '<button type="button" data-pact="copy">Speichern unter …</button>' : ''}
        <button type="button" data-act="quit">Speichern und zum Startmenü</button>
        ${extra?.replay ? '<button type="button" data-ract="replay" title="Die Partie bis jetzt als Datei speichern und später ansehen (Startmenü „Replay ansehen …“); die Aufzeichnung läuft weiter">Replay speichern</button>' : ''}
      </div>
      ${extra?.replay ? '<p class="muted small center" data-replaystate></p>' : ''}
      ${saveAs ? `<p class="small center">Stand: <b data-curname></b></p>
      <div class="copybox" data-copybox hidden>
        <span class="flabel">Name der Kopie</span>
        <input type="text" maxlength="${NAME_MAX}" data-copyname aria-label="Name der Kopie">
        <div class="row2"><button type="button" class="primary" data-pact="copygo">Speichern</button><button type="button" data-pact="copycancel">Abbrechen</button></div>
        <p class="bad small" data-copyerr></p>
      </div>` : ''}
      ${account ? '<section class="account" data-account aria-label="Konto"></section>' : ''}
      ${display ? `<div class="field"><span class="flabel" title="Scharf: volle Pixeldichte (höchstens 2×, in 3D höchstens 1,6 Mio. Pixel). Leistung: 1× Pixel, schont schwache Geräte; wirkt sofort">Bildauflösung</span>
        <div class="seg"><button type="button" data-lowres="0">Scharf</button><button type="button" data-lowres="1">Leistung</button></div>
      </div>` : ''}
      ${display?.shadows ? `<div class="field"><span class="flabel" title="Nur Ansicht 3D: Fahrzeuge und Bäume werfen echte Schatten aufs Gelände. Mittel schont Handys (Bänke, Ballen, Kisten nur gemalt, Farne ohne), Aus malt die Schatten wie in Iso; wirkt sofort">Schatten (3D)</span>
        <div class="seg"><button type="button" data-shadows="off">Aus</button><button type="button" data-shadows="mid">Mittel</button><button type="button" data-shadows="high">Hoch</button></div>
      </div>` : ''}
      ${display?.detail ? `<div class="field"><span class="flabel" title="Nur Ansicht 3D: Niedrig zeigt Bäume und Büsche immer in groben Formen und weniger Regen, Schnee und Rauch; schont schwache Geräte; wirkt sofort">Detail (3D)</span>
        <div class="seg"><button type="button" data-detail="low">Niedrig</button><button type="button" data-detail="mid">Mittel</button><button type="button" data-detail="high">Hoch</button></div>
      </div>` : ''}
      ${display?.dof ? `<div class="field"><span class="flabel" title="Nur Ansicht 3D, Detail Hoch: Unschärfe zum oberen und unteren Bildrand wie bei einem Miniaturmodell (Tilt-Shift); die Bildmitte bleibt scharf, nah herangezoomt kaum zu sehen; wirkt sofort">Tiefenschärfe</span>
        <div class="seg"><button type="button" data-dof="1">An</button><button type="button" data-dof="0">Aus</button></div>
      </div>` : ''}
      ${display?.shake ? `<div class="field"><span class="flabel" title="Nur Ansicht 3D: große Einschläge nahe der Bildmitte lassen das Bild kurz wackeln; Voreinstellung aus bei reduzierter Bewegung im System; wirkt sofort">Bildschirmwackeln</span>
        <div class="seg"><button type="button" data-shake="1">An</button><button type="button" data-shake="0">Aus</button></div>
      </div>` : ''}
      ${display?.fps ? `<div class="field"><span class="flabel" title="Höchstens so viele Bilder je Sekunde. 60 reichen für ein Strategiespiel und schonen Grafikkarte, Lüfter und Akku auf schnellen Bildschirmen (120 bis 144 Hz); Frei zeichnet so oft wie der Bildschirm; wirkt sofort">Bildrate</span>
        <div class="seg"><button type="button" data-fps="30">30</button><button type="button" data-fps="60">60</button><button type="button" data-fps="off">Frei</button></div>
      </div>` : ''}
      ${display?.perf ? `<div class="field"><span class="flabel" title="Messanzeige mit Bildrate (fps), Bildzeit und Eingabeverzögerung; dasselbe wie F3; wirkt sofort">Messanzeige</span>
        <div class="seg"><button type="button" data-perf="1">An</button><button type="button" data-perf="0">Aus</button></div>
      </div>` : ''}
      ${audio ? `<div class="field"><span class="flabel">Geräusche</span>${volRow('sfx', audio.get('sfx'))}</div>
      <div class="field"><span class="flabel">Musik</span>${volRow('music', audio.get('music'))}</div>` : ''}
      <div class="field" data-fsbox hidden>
        <span class="flabel">Vollbild</span>
        <div class="seg"><button type="button" data-fs="1">An</button><button type="button" data-fs="0">Aus</button></div>
      </div>
      <p class="muted small center" data-savestate></p>
    </section>`;
}

/** „Speichern unter …“: Eingabe zeigen, mit Vorschlag; „Speichern“ legt die Kopie an, das Pausenmenü bleibt offen. */
function makeCopyAct(root, saveAs, setName) {
  return (act) => {
    const box = root.querySelector('[data-copybox]');
    const input = root.querySelector('[data-copyname]');
    const err = root.querySelector('[data-copyerr]');
    const go = root.querySelector('[data-pact="copygo"]');
    if (!box || root.dataset.kind !== 'pause') return;
    if (act === 'copy') {
      box.hidden = false;
      err.textContent = '';
      input.value = saveAs.suggest();
      input.focus();
      input.select();
    } else if (act === 'copycancel') {
      box.hidden = true;
    } else if (act === 'copygo' && !go.disabled) {
      const name = input.value.trim();
      if (![...name].length || [...name].length > NAME_MAX) {
        err.textContent = `Name muss 1 bis ${NAME_MAX} Zeichen haben`;
        return;
      }
      err.textContent = '';
      go.disabled = true;
      saveAs
        .copy(name)
        .then((t) => {
          if (root.dataset.kind !== 'pause') return;
          box.hidden = true;
          root.querySelector('[data-savestate]').textContent = t;
          setName();
        })
        .catch((e) => {
          if (root.dataset.kind === 'pause') err.textContent = e.message ?? String(e);
        })
        .finally(() => {
          go.disabled = false;
        });
    }
  };
}

/**
 * Pausenmenü: onResume() bei „Weiter“, onQuit() bei „Zum Startmenü“. `audio` (seit v5.68, optional): { get(kind) → 0–1, set(kind, v) }
 * für die Regler Geräusche und Musik, die sofort wirken (kind 'sfx' | 'music'). `saveAs` (seit SP3, optional): { name() → Name
 * des laufenden Stands oder null, suggest() → Vorschlag für die Kopie, copy(name) → Promise<Text> } für „Speichern unter …“.
 * `account` (seit v5.157, optional): { rated } → Konto-Abschnitt (Anmelden, Registrieren, Abmelden). rated = die laufende Partie ist
 * gewertet: dann nur die Anzeige, An- und Abmelden erst nach dem Endstand (sonst fiele der Endstand weg). Ohne `account` kein Abschnitt.
 * Die laufende Partie bleibt, wie sie begonnen hat; das Konto gilt für künftige Partien.
 * `display` (optional): { get() → true bei Bildauflösung „Leistung“, set(on) } wirkt sofort auf das Bild. `display.shadows` (optional,
 * nur wenn die Ansicht 3D möglich ist): { get() → 'off' | 'mid' | 'high', set(level) } für „Schatten (3D)“, wirkt sofort; ebenso
 * `display.detail` ({ get() → 'low' | 'mid' | 'high', set(level) }, „Detail (3D)“) und `display.dof` ({ get() → bool, set(on) }, „Tiefenschärfe“) und `display.fps` ({ get() → '30' | '60' | 'off',
 * set(level) }, „Bildrate“); `display.perf` ({ get() → bool, set(on) }, „Messanzeige“ wie F3).
 * `extra.replay` (optional, Paket „Replays“): () → Promise<Text>, Knopf „Replay speichern“; der Text steht unter den Knöpfen.
 */
export function showPause(root, onResume, onQuit, onSave = null, audio = null, saveAs = null, account = null, display = null, extra = null) {
  show(root, 'pause', pauseHtml(saveAs, account, display, audio, extra));
  const setName = () => {
    const el = root.querySelector('[data-curname]');
    if (el && saveAs) el.textContent = saveAs.name() ?? 'noch kein Stand (ab 20 s Spielzeit)';
  };
  setName();
  onSave?.((t) => {
    const el = root.querySelector('[data-savestate]');
    if (el) el.textContent = t;
  }, setName);
  markFullscreen(root);
  const markLowRes = () => {
    root.querySelectorAll('[data-lowres]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.lowres === '1') === !!display?.get())));
  };
  markLowRes();
  const markShadows = () => {
    root.querySelectorAll('[data-shadows]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.shadows === display?.shadows?.get())));
  };
  markShadows();
  const markDetail = () => {
    root.querySelectorAll('[data-detail]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.detail === display?.detail?.get())));
  };
  markDetail();
  const markDof = () => {
    root.querySelectorAll('[data-dof]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.dof === '1') === !!display?.dof?.get())));
  };
  markDof();
  const markShake = () => {
    root.querySelectorAll('[data-shake]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.shake === '1') === !!display?.shake?.get())));
  };
  markShake();
  const markFps = () => {
    root.querySelectorAll('[data-fps]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.fps === display?.fps?.get())));
  };
  markFps();
  const markPerf = () => {
    root.querySelectorAll('[data-perf]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.perf === '1') === !!display?.perf?.get())));
  };
  markPerf();
  const accBox = root.querySelector('[data-account]');
  if (account && accBox) {
    // Kompakt, ohne Abfrage: der Anmeldestand kommt vom Startmenü (accountEmail); Netz braucht das Pausenmenü nicht
    const rated = !!account.rated;
    const email = accountEmail();
    wireAccount(accBox, {
      compact: true,
      load: false,
      init: { user: email === null ? null : { email } },
      hint: 'Diese Partie bleibt, wie sie begonnen hat. Das Konto gilt für künftige Partien.',
      locked: rated ? 'Gewertete Partie: An- und Abmelden erst nach dem Endstand.' : null,
      onSynced: () => {
        matchSync(); // Vorrat für gewertete Partien nach dem Anmelden holen (wirkt auf künftige Partien)
      },
    });
  }
  /** „Speichern unter …“: Eingabe zeigen, mit Vorschlag; „Speichern“ legt die Kopie an, das Pausenmenü bleibt offen. */
  const copyAct = makeCopyAct(root, saveAs, setName);
  if (audio) {
    root.oninput = (e) => {
      const r = e.target.closest?.('[data-vol]');
      if (!r) return;
      audio.set(r.dataset.vol, Number(r.value) / 100);
      root.querySelector(`[data-volout="${r.dataset.vol}"]`).textContent = `${r.value} %`;
    };
  }
  root.onkeydown = (e) => {
    if (e.key === 'Enter' && e.target.matches?.('[data-copyname]')) {
      e.preventDefault();
      copyAct('copygo');
    }
  };
  root.onclick = (e) => {
    const f = e.target.closest('[data-fs]');
    if (f) return setFullscreen(f.dataset.fs === '1');
    const lr = e.target.closest('[data-lowres]');
    if (lr && display) {
      display.set(lr.dataset.lowres === '1');
      writeLowRes(lr.dataset.lowres === '1');
      return markLowRes();
    }
    const sh = e.target.closest('[data-shadows]');
    if (sh && display?.shadows) {
      display.shadows.set(sh.dataset.shadows);
      writeShadows(sh.dataset.shadows);
      return markShadows();
    }
    const dt = e.target.closest('[data-detail]');
    if (dt && display?.detail) {
      display.detail.set(dt.dataset.detail);
      writeDetail(dt.dataset.detail);
      return markDetail();
    }
    const df = e.target.closest('[data-dof]');
    if (df && display?.dof) {
      display.dof.set(df.dataset.dof === '1');
      writeDof(df.dataset.dof === '1');
      return markDof();
    }
    const sk = e.target.closest('[data-shake]');
    if (sk && display?.shake) {
      display.shake.set(sk.dataset.shake === '1');
      writeShake(sk.dataset.shake === '1');
      return markShake();
    }
    const fp = e.target.closest('[data-fps]');
    if (fp && display?.fps) {
      display.fps.set(fp.dataset.fps);
      writeFrameCap(fp.dataset.fps);
      return markFps();
    }
    const pf = e.target.closest('[data-perf]');
    if (pf && display?.perf) {
      display.perf.set(pf.dataset.perf === '1');
      return markPerf();
    }
    const p = e.target.closest('[data-pact]');
    if (p) return copyAct(p.dataset.pact);
    const rp = e.target.closest('[data-ract]');
    if (rp && extra?.replay) {
      const out = root.querySelector('[data-replaystate]');
      rp.disabled = true;
      if (out) out.textContent = 'Replay wird gepackt …';
      extra.replay().then((t) => {
        if (out) out.textContent = t;
        rp.disabled = false;
      });
      return;
    }
    const b = e.target.closest('[data-act]');
    if (!b) return;
    hideOverlay(root);
    if (b.dataset.act === 'resume') onResume();
    else onQuit();
  };
}
