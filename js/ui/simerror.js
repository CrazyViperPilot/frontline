// Fehlerdialog und Dateien für die Diagnose eines abgebrochenen Simulationsschritts.
import { GAME_VERSION } from '../version.js';
import { esc, hideOverlay, show } from './menu/common.js';

export function simErrorReport(game, err) {
  return {
    version: GAME_VERSION,
    seed: game.seed,
    steps: game.steps,
    time: game.time,
    message: String(err?.message ?? err).slice(0, 500),
    stack: String(err?.stack ?? '').slice(0, 2000),
  };
}

function download(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function showSimError(root, report, { state, load, restart, quit, resume }) {
  const text = [
    `Frontline ${report.version}`,
    `Seed ${report.seed} · Schritt ${report.steps} · Spielzeit ${report.time.toFixed(2).replace('.', ',')} s`,
    report.message,
    report.stack,
  ].filter(Boolean).join('\n');
  const name = `frontline-diagnose-${report.seed}-${report.steps}`;
  hideOverlay(root);
  show(root, 'simerror', `<section class="menu" role="dialog" aria-modal="true" aria-labelledby="simerror-title">
    <h2 id="simerror-title" tabindex="-1">Simulationsfehler – Partie angehalten</h2>
    <p>Der Spielzustand ist inkonsistent. Speichern, Replay-Export, Wertung und Statistik sind für diesen Lauf gesperrt.</p>
    <textarea readonly rows="7" style="box-sizing:border-box;width:100%" aria-label="Diagnosebericht">${esc(text)}</textarea>
    <div class="stack">
      <button type="button" data-error="copy">Diagnosebericht kopieren</button>
      <button type="button" data-error="report">Diagnosebericht herunterladen</button>
      <button type="button" data-error="state">Inkonsistenten Zustand als Diagnose exportieren</button>
      <button type="button" data-error="load">Letzten gültigen Stand laden</button>
      <button type="button" data-error="restart">Partie neu starten</button>
      <button type="button" data-error="quit">Zum Startmenü</button>
      ${resume ? '<button type="button" data-error="resume">Trotzdem weiter (Debug)</button>' : ''}
    </div>
    <p class="small center" role="status"></p>
  </section>`);
  root.querySelector('h2').focus();
  const status = root.querySelector('[role="status"]');
  const actions = {
    async copy() {
      try {
        await navigator.clipboard.writeText(text);
        return 'Diagnosebericht kopiert.';
      } catch {
        root.querySelector('textarea').select();
        return 'Der Bericht ist markiert und lässt sich manuell kopieren.';
      }
    },
    report: () => download(`${name}.txt`, text, 'text/plain;charset=utf-8'),
    state: () => download(`${name}.json`, JSON.stringify({ type: 'frontline-simerror', report, state: state() }), 'application/json'),
    load,
    restart,
    quit,
    resume,
  };
  root.onclick = async (e) => {
    const button = e.target.closest('button[data-error]');
    if (!button || button.disabled) return;
    const buttons = root.querySelectorAll('button[data-error]');
    for (const b of buttons) b.disabled = true;
    try {
      status.textContent = (await actions[button.dataset.error]()) ?? '';
    } catch (err) {
      status.textContent = `Aktion fehlgeschlagen: ${err?.message ?? err}`;
    } finally {
      for (const b of buttons) b.disabled = false;
    }
  };
}
