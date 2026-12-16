// Stadt-Takt der KI (Paket „Schnitt“): Sperren/Timer, Stadtwehr (Überfall/Abwehr) und Stadt-KI in heutiger Reihenfolge.
// Keine Verhaltensänderung: cityTimer wird bei erreichtem Takt weiter auf 0 gesetzt (Rest verfällt), prio vor strategize gelesen.
import { CITY } from '../../data/city.js';
import { prune } from '../cooldown.js';
import { aiCity, aiRaid, aiDefend } from '../cityai.js';

export function clockTick(ai) {
  prune(ai.memo, ai.game.time);
  ai.cityTimer = (ai.cityTimer ?? 0) + ai.cfg.think;
}

export function cityWehr(ai) {
  aiRaid(ai.game, ai.team, ai.difficulty, ai.cfg.think, ai.cityMem); // Angriffe auf die gegnerische Stadt (Werke zuerst)
  aiDefend(ai.game, ai.team, ai.cityMem); // eigene Stadt verteidigen
}

export function cityPhase(ai) {
  if (ai.cityTimer >= CITY.ai.interval[ai.difficulty] / ai.prio('city')) {
    ai.cityTimer = 0;
    if (ai.usesStrategy()) ai.cityMem.fleet = ai.prio('fleet'); // Stellplätze für die Jets der Persönlichkeit (STYLE)
    aiCity(ai.game, ai.team, ai.difficulty, ai.cityMem); // Stadt ausbauen: Ringe, Viertel, Einfuhr, Markt (cityai.js)
  }
}
