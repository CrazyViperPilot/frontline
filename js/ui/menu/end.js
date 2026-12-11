// Endbildschirm (Sieg oder Niederlage mit Spielzeit, Punkten bzw. Tickets und Statistik je Team, „Replay speichern“) und Ende eines
// abgespielten Replays. Reines DOM. Exporte: showEnd, showReplayEnd.
import { BALANCE } from '../../data/balance.js';
import { esc, fmtTime, show, hideOverlay } from './common.js';

/**
 * Endbildschirm. info = { winner, team (eigenes Team), reason ('points' | 'eliminated' | 'tickets'),
 * stats: { time, points: [a, b], winPoints, teams? } }. `teams` (seit v5.65): je Team die Zähler aus game.js (newStats),
 * earned und used; fehlt es, bleiben nur Spielzeit und Siegpunkte. onReplay (optional): () → Promise<Text>, Knopf „Replay speichern“
 * (Paket „Replays“); der Bildschirm bleibt offen und zeigt den Text.
 */
export function showEnd(root, { winner, team, reason, stats }, onRestart, onMenu = null, onReplay = null) {
  const won = winner === team;
  const who = BALANCE.teamNames[winner];
  let why;
  if (reason === 'tickets') why = won ? 'Alle Gegner sind ausgeschieden.' : `Du bist ausgeschieden. ${who} liegt nach Tickets vorn.`;
  else if (reason === 'points') why = `${who} hat ${stats.winPoints} Siegpunkte erreicht.`;
  else if (won) why = 'Die Hauptstadt des Gegners ist zerstört.';
  else why = 'Deine Hauptstadt ist zerstört.';
  const rows = [
    ['Einheiten ausgebildet', 'trained'],
    ['Einheiten verloren', 'lost'],
    ['Abschüsse', 'kills'],
    ['Gebäude zerstört', 'buildingsKilled'],
    ['Gebäude verloren', 'buildingsLost'],
    ['Höchste Armeegröße', 'peakUnits'],
    ['Geld aus Prämien', 'earned'],
    ['Munition verbraucht', 'mun'],
    ['Treibstoff verbraucht', 'fuel'],
  ];
  const num = (v) => Math.round(v || 0).toLocaleString('de-DE');
  const val = (t, key) => (key === 'mun' || key === 'fuel' ? num(t.used?.[key]) : num(t[key]));
  const names = BALANCE.teamNames.slice(0, stats.points.length);
  const ptsLabel = stats.tickets ? 'Tickets' : 'Siegpunkte';
  const table = stats.teams
    ? `<table class="keys end-stats">
        <tr class="head"><th></th>${names.map((n, i) => `<td class="${i === team ? 'mine' : ''}">${esc(n)}${i === team ? ' (du)' : ''}</td>`).join('')}</tr>
        <tr><th>Spielzeit</th><td colspan="${names.length}" class="center">${fmtTime(stats.time)}</td></tr>
        <tr><th>${ptsLabel}</th>${names.map((n, i) => `<td class="${i === team ? 'mine' : ''}">${num(stats.points[i])}</td>`).join('')}</tr>
        ${rows
          .map(([label, key]) => `<tr><th>${label}</th>${stats.teams.map((t, i) => `<td class="${i === team ? 'mine' : ''}">${val(t, key)}</td>`).join('')}</tr>`)
          .join('')}
      </table>`
    : `<table class="keys">
        <tr><th>Spielzeit</th><td>${fmtTime(stats.time)}</td></tr>
        <tr><th>${ptsLabel}</th><td>${names.map((n, i) => `${n} ${stats.points[i]}`).join(' : ')}</td></tr>
      </table>`;
  show(
    root,
    'end',
    `<section class="menu end">
      <h2 class="end-title ${won ? 'win' : 'lose'}">${won ? 'Sieg' : 'Niederlage'}</h2>
      <p class="center">${esc(why)}</p>
      ${table}
      <div class="stack">
        <button type="button" class="primary" data-act="again">Nochmal</button>
        ${onMenu ? '<button type="button" data-act="menu">Hauptmenü</button>' : ''}
        ${onReplay ? '<button type="button" data-act="replay" title="Die Partie als Datei speichern und später ansehen (Startmenü „Replay ansehen …“)">Replay speichern</button>' : ''}
      </div>
      <p class="muted small center" data-replaystate></p>
    </section>`,
  );
  root.onclick = (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'replay') return void replayClick(root, b, onReplay);
    hideOverlay(root);
    if (b.dataset.act === 'again') onRestart();
    else if (b.dataset.act === 'menu') onMenu?.();
  };
}

/** „Replay speichern“: Knopf sperren, solange gepackt wird; das Ergebnis steht unter den Knöpfen. */
function replayClick(root, btn, onReplay) {
  const out = root.querySelector('[data-replaystate]');
  btn.disabled = true;
  if (out) out.textContent = 'Replay wird gepackt …';
  Promise.resolve(onReplay?.())
    .then((t) => {
      if (out) out.textContent = t ?? '';
    })
    .finally(() => {
      btn.disabled = false;
    });
}

/**
 * Ende eines abgespielten Replays (Paket „Replays“): Ergebnis (Sieger und Grund oder „Aufnahme endet“), Spielzeit, ein Hinweis bei
 * abweichender Prüfsumme (mismatch: Spielzeit, ab der es abweicht, oder null) und „Zurück zum Startmenü“.
 */
export function showReplayEnd(root, { winner, reason, time, mismatch = null }, onMenu) {
  const who = winner !== null && winner !== undefined ? BALANCE.teamNames[winner] : null;
  const why = { tickets: 'nach Tickets', points: 'nach Siegpunkten', eliminated: 'alle Gegner ausgeschieden' }[reason] ?? '';
  const result = who ? `${who} gewinnt${why ? ` (${why})` : ''}.` : 'Die Aufnahme endet hier; die Partie lief noch.';
  show(
    root,
    'end',
    `<section class="menu end small-menu">
      <h2 class="end-title">Replay zu Ende</h2>
      <p class="center">${esc(result)}</p>
      <table class="keys"><tr><th>Spielzeit</th><td>${fmtTime(time)}</td></tr></table>
      ${mismatch !== null ? `<p class="bad small center">Das Replay wich ab Spielzeit ${fmtTime(mismatch)} von der aufgenommenen Partie ab.</p>` : ''}
      <div class="stack"><button type="button" class="primary" data-act="menu">Zurück zum Startmenü</button></div>
    </section>`,
  );
  root.onclick = (e) => {
    if (!e.target.closest('[data-act="menu"]')) return;
    hideOverlay(root);
    onMenu();
  };
}
