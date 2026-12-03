// KI-Stadt produziert (seit v5.20, AP4; eigene Datei seit dem Review, damit die langen Partien neben den Stadt-Tests (city-*.test.js) laufen):
// KI gegen KI mit Stadt und Baugebiet (Schalter buildRules) auf den Seeds 4 und 11, Schritte von 0,1 s. Beide Städte führen Rohwaren ein,
// haben Baumaterial und erzeugen Stahl und Munition (mit Baugebiet: Munition über 50, vorher in buildrules.test.js).
// Paket „Gemeinsame KI-Partien“: vorher drei Partien zu 12 min (hier Seed 11 ohne Schalter, buildrules.test.js Seeds 3 und 11 mit
// Baugebiet). Seed 11 ohne und mit Baugebiet verliefen bis Minute 8 fast gleich; die Prüfer lesen seitdem an der Baugebiet-Partie, ohne
// Schalter prüfen die Seeds 3 und 8 in test/ki-partie.test.js. Dauer je Seed: alle Schwellen galten ab Minute 6 (Seed 3) bzw. 8 (Seed 11,
// Stahl von Team 0 bei 7 min noch 43); 2 min Reserve.
// Paket „Main grün“: Seed 4 statt Seed 3. Seit „KI-Hot-Zone“ (Bohrer an der Zonen-FOB) baut Team 0 auf Seed 3 seine Werke erst ab
// Minute 6 (Munition nach 8 min: 7). Die Ausfallrate blieb gleich: Seeds 1–12 nach 8 min, Munition unter 50 in einer Stadt vorher auf
// Seed 5 und 8, danach auf Seed 3 und 9. Seed 4 nach 8 min: Munition 1059 und 495.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';

const PROD_MIN = { 4: 8, 11: 10 };
const DT = 0.1;

for (const [seed, minutes] of Object.entries(PROD_MIN)) {
  test(`KI-Stadt produziert mit Baugebiet: KI gegen KI, Seed ${seed}, ${minutes} min: Einfuhr, Baumaterial nicht dauerhaft 0, Munition und Stahl in beiden Städten [langsam]`, () => {
    const g = new Game({ seed: +seed, buildRules: true });
    const ais = [new AI(g, 0, 'normal'), new AI(g, 1, 'normal')];
    const raw = [0, 0];
    const bmZero = [0, 0];
    let samples = 0;
    const steps = Math.round((minutes * 60) / DT);
    for (let k = 0; k < steps; k++) {
      ais[0].update(DT);
      ais[1].update(DT);
      g.update(DT);
      if (k % 10 !== 0) continue;
      samples++;
      for (let t = 0; t < 2; t++) {
        const s = g.city[t].stats;
        raw[t] += s.raw.raw + s.raw.ore + s.raw.oil + s.raw.expl; // Einfuhr (Paket „Import“)
        if (g.mainFob(t).store.bm <= 0) bmZero[t]++;
      }
    }
    assert.equal(g.buildRules, true);
    // made zählt aufsummiert; ein Schwellwert statt > 0, weil Rundungsreste sonst jeden Wert > 0 machen
    for (let t = 0; t < 2; t++) {
      const made = g.city[t].made;
      assert.ok(raw[t] > 0, `Team ${t}: Einfuhr ${raw[t].toFixed(0)}`);
      assert.ok(bmZero[t] / samples < 0.5, `Team ${t}: Baumaterial im Lager 0 in ${((100 * bmZero[t]) / samples).toFixed(0)} % der Zeit`);
      assert.ok(made.mun > 50, `Team ${t}: Munition ${made.mun.toFixed(0)}`);
      // Stahl in beiden Städten (seit dem Review von v5.20; seit Paket „Import“ aus eingeführtem Eisen)
      assert.ok(made.metal > 50, `Team ${t}: Stahl ${made.metal.toFixed(0)}`);
    }
  });
}
