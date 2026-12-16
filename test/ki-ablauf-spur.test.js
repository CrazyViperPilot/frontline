// Referenz-Spuren der KI (Paket „Schutz“): je Fall eine Partie KI gegen KI auf exakte Werte; Befehle, Denkschritte (Zufall je Phase,
// Gedächtnis, Stadt-Takt, Strategie) und stateSum je Minute. Aufbau und Abgrenzung: test/ki-ablauf.test.js und
// docs/superpowers/plans/ki-perf/Schutz.md. Eigene Datei, damit node --test sie neben den übrigen Tests rechnet.
//
// Referenzwerte neu setzen (nur bei einer gewollten Verhaltensänderung, im Commit begründen):
//   KIABLAUF=print node --test test/ki-ablauf-spur.test.js
// und die ausgegebenen Zeilen in REF unten ersetzen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stateSum } from '../js/game/replay.js';
import {
  install, rec, newLog, run, roundtrip, roundtripJson, summary, digest, stateDigest, memoryOf, start, oldSave, STEPS,
} from './kiablaufhelp.js';

install();
const PRINT = process.env.KIABLAUF === 'print';

// ---- Referenz-Spuren: exakte Werte, eine Partie KI gegen KI je Fall ------------------------------------------------------------

/**
 * Je Fall und Minute: „stateDigest befehle denkschritte“ (Digest über Befehle bzw. Denkschritte dieser Minute) und am Ende eine
 * lesbare Zählung. Bricht eine Minute, ist dort die erste Abweichung.
 */
// Längen nach Abdeckung gewählt: Klassisch bis 8–10 min, damit auch Artillerie, Minen, Späher, Festung und Turmbesatzung Befehle
// geben (Bericht Schutz.md, Abschnitt Lücken); Eroberung mit 4 KIs 2 min.
const CASES = {
  'kl3': { seed: 3, diffs: ['normal', 'normal'], secs: 600 },
  'kl7': { seed: 7, diffs: ['hard', 'easy'], secs: 480 },
  'kl11': { seed: 11, diffs: ['normal', 'hard'], secs: 480 },
  'cq3': { seed: 3, cq: true, diffs: ['normal', 'hard', 'easy', 'normal'], secs: 120 },
  'cq7': { seed: 7, cq: true, diffs: ['normal', 'normal', 'normal', 'normal'], secs: 120 },
  'cq11': { seed: 11, cq: true, diffs: ['hard', 'normal', 'normal', 'easy'], secs: 120 },
  'alt3': { old: true, seed: 3, diffs: ['normal', 'hard'], secs: 60 },
};

const REF = {
  kl3: [
    'fdb61bd2dcd7 10279e4489fc 8b39b924a650',
    'cff877ca81d9 62e6850332dd a9dcc600c127',
    'e953b01bd47c 1d9cd8cd9e67 9572e77ab5a0',
    '1c62afd00597 258bafcd22cc e2911815aef2',
    '7dfafe0dcbf0 dbbcd4df2fed c1bd1b02d6fe',
    '8b431f5df324 0432d93a1259 9687f942c258',
    '2c026e246f7f 61bbcd4cc161 486192725e27',
    '44329be8872b bcd3ba51f2ac 358bf9667687',
    'c32dca5d930e 9fd06d7a3967 b0dd7d0a161a',
    'cce50b696c39 a3716c6bb35c 8e24a28c386e',
    '994 Befehle, 957 angenommen, 602 Denkschritte, 150 Stadt-KI, 358 KI-Zufallszüge',
  ],
  kl7: [
    'd8162ab7c182 cf175f91e68f 5906ab3e511b',
    '4c5da85a5de9 903ac9f7c68c c9a1db6cfe4c',
    '1741bf01ed2b aa20cfed1a00 31973ea8d56d',
    '38276b12e4a8 a07a08269cee b5db5ec279d6',
    'd299548288d1 6d93a2c9b376 73fea6ea17e2',
    'bc58213a1f8b 05f754174c39 c2711aa38781',
    '4f2aab95a1d5 9b5e6bb8b434 06655d5c30f9',
    '6b8f12bc011a d0331cae29e6 68f663149c7e',
    '835 Befehle, 806 angenommen, 642 Denkschritte, 136 Stadt-KI, 15 KI-Zufallszüge',
  ],
  kl11: [
    '36268272509e 4e32f258f530 297f3dbd8e83',
    '8a30dccbc404 8134d9b21f98 5267e1e6ca62',
    '1ea1350c7f01 287359553928 a0879dde512f',
    'fe08b70c2889 e04f6b872b38 b1531f35ede8',
    '466544bf9ea3 c7f9cc0dbf97 b80274e402a4',
    '5449c4ebc6fc 09d62e1c8120 14f464f34e29',
    'ae340a4628c5 e9811a391b70 d2dd368438a2',
    '49231822ef01 d16e5b17ffe7 de7841ec3596',
    '932 Befehle, 898 angenommen, 722 Denkschritte, 156 Stadt-KI, 147 KI-Zufallszüge',
  ],
  cq3: [
    'baa51780d5be 5d681899ccb8 442793c94128',
    '71af2a2bf6d6 e6f98e29117a 6336370fa0a7',
    '459 Befehle, 438 angenommen, 284 Denkschritte, 65 Stadt-KI, 69 KI-Zufallszüge',
  ],
  cq7: [
    '92a7f7c1628b 00caf00b3b00 51dc4a7bb80b',
    '9a485622e922 1f744d380687 9b6868da55d6',
    '493 Befehle, 470 angenommen, 244 Denkschritte, 61 Stadt-KI, 142 KI-Zufallszüge',
  ],
  cq11: [
    '3a1a43aa2709 53197c28c399 e14080738ae3',
    '176646536aec 245000aeadb2 c262a10cf234',
    '421 Befehle, 402 angenommen, 284 Denkschritte, 65 Stadt-KI, 75 KI-Zufallszüge',
  ],
  alt3: [
    '2846667b1abb 0cae30bbaf9f 013f33099636',
    '120 Befehle, 120 angenommen, 90 Denkschritte, 20 Stadt-KI, 19 KI-Zufallszüge',
  ],
};

function trace(name) {
  const sc = CASES[name];
  let game;
  let ais;
  let log;
  if (sc.old) {
    const { json } = oldSave(sc, 60);
    ({ game, ais } = roundtripJson(json));
    log = rec.log = newLog(STEPS(60));
  } else ({ game, ais, log } = start(sc));
  const out = [];
  let c0 = 0;
  let t0 = 0;
  for (let m = 1; m <= sc.secs / 60; m++) {
    run(game, ais, STEPS(60));
    out.push(`${stateDigest(game, ais)} ${digest(log.cmds.slice(c0))} ${digest(log.thinks.slice(t0))}`);
    // Jede Minute: Speichern und Laden (JSON) lässt Gedächtnis und Prüfsumme unverändert; gespielt wird mit dem Original weiter.
    // Später im Spiel sind mehr Felder belegt (Pendlerrouten, Transporte …) als an den Ladestellen in ki-ablauf.test.js.
    const back = roundtrip(game, ais);
    assert.deepEqual(back.ais.map(memoryOf), ais.map(memoryOf), `${name}: Gedächtnis nach Speichern und Laden, Minute ${m}`);
    assert.equal(stateSum(back.game), stateSum(game), `${name}: stateSum nach Speichern und Laden, Minute ${m}`);
    c0 = log.cmds.length;
    t0 = log.thinks.length;
  }
  rec.log = null;
  const s = summary(log);
  out.push(`${s.cmds} Befehle, ${s.ok} angenommen, ${s.thinks} Denkschritte, ${s.city} Stadt-KI, ${s.rng} KI-Zufallszüge`);
  return out;
}

for (const [name, sc] of Object.entries(CASES)) {
  const what = sc.old ? `älterer Stand Seed ${sc.seed}` : `${sc.cq ? `Eroberung ${sc.diffs.length} KIs` : 'Klassisch'} Seed ${sc.seed} (${sc.diffs.join(', ')})`;
  test(`Referenz-Spur ${name}: ${what}, ${sc.secs / 60} min, Befehle, Denkschritte und Prüfsumme je Minute unverändert, Laden je Minute verlustfrei [KI-Partie] [langsam]`, () => {
    const out = trace(name);
    if (PRINT) {
      console.log(`  ${name}: ${JSON.stringify(out)},`);
      return;
    }
    assert.ok(REF[name], `keine Referenz für ${name}: KIABLAUF=print`);
    for (let i = 0; i < out.length; i++) assert.equal(out[i], REF[name][i], `${name}: ${i < out.length - 1 ? `Minute ${i + 1}` : 'Zählung'} weicht ab`);
  });
}
