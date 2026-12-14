// Gemeinsame Beschriftung und Bedienung der Automatikschalter in HUD, Stadt und Forschung.
import { ARMY_AUTO, armyAutoBlock, armyAutoOn } from '../game/automation.js';
import { esc } from './hud/common.js';

const labelOf = (key) => ARMY_AUTO[key] ?? 'Alle Automatiken anhalten';

export function autoButton(label, on, attrs, reason = '', readOnly = false) {
  const title = reason || label;
  return `<button type="button" class="btn-sm auto-toggle${reason ? ' off' : ''}" aria-pressed="${on}"${reason || readOnly ? ' aria-disabled="true"' : ''} title="${esc(title)}" ${attrs}>${esc(label)} <span aria-hidden="true">${on ? '●' : '○'}</span></button>`;
}

export function armyAutoButton(game, team, key, readOnly = false) {
  const on = armyAutoOn(game, team, key);
  return autoButton(labelOf(key), on, `data-act="army-auto" data-key="${key}"`, on ? '' : armyAutoBlock(game, team, key), readOnly);
}

export function toggleArmyAuto(game, team, key, notify, issue = (cmd) => game.issue(team, cmd)) {
  const on = !armyAutoOn(game, team, key);
  const reason = on ? armyAutoBlock(game, team, key) : '';
  if (reason) return notify(reason);
  const result = issue({ type: 'armyAuto', key, on });
  notify(result.ok ? `${labelOf(key)} ${on ? 'an' : 'aus'}` : result.reason);
}

export function renderArmyAuto(host, game, team, key) {
  const html = armyAutoButton(game, team, key);
  if (host.autoHtml === html) return;
  host.autoHtml = html;
  host.innerHTML = html;
}
