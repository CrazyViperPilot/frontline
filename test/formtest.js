// Form-Regeln (Paket „Aussagekräftige Tests“): Größe und Zeilenlänge der Doku, erzeugte Dateien (Symbol-Index, PRD-Tabellen),
// Verweise der Doku. Sie sagen nichts darüber, ob das Spiel läuft: Ihre Tests tragen „[Form]“ im Namen, laufen in npm test und
// npm run test:quick, in der CI aber nicht im Deploy-Tor (npm run test:tor), sondern im Workflow „KI-Partien“ (nur Hinweis).
// Statt `import test from 'node:test'` in einer Doku-Testdatei: `import test from './formtest.js'`.
import nodeTest from 'node:test';

/** Wie test aus node:test, mit „[Form]“ am Ende des Namens. */
export default function test(name, ...rest) {
  return nodeTest(`${name} [Form]`, ...rest);
}
