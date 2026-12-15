// Match-Start mit der PHP-Kommandozeile: Partie-Infos und Ablehnungen in match_finish_action mit einer PDO-Attrappe.
// Fehlt php, werden die PHP-Tests übersprungen. MariaDB-Abläufe stehen in docs/prd/konto.md unter „Tests“.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const LIB = join(ROOT, 'api/lib/match.php');
const phpVersion = spawnSync('php', ['-v'], { encoding: 'utf8' });
const phpOnly = { skip: phpVersion.error?.code === 'ENOENT' ? 'php nicht installiert' : false };

function runPhp(code, input) {
  const result = spawnSync('php', ['-r', code], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, FL_BODY: JSON.stringify(input) },
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

/** Partie-Infos durch match_game_info schicken; liefert das Ergebnis als Objekt. */
function gameInfo(body) {
  const code = `require ${JSON.stringify(LIB)}; echo json_encode(match_game_info(json_decode(getenv('FL_BODY'), true)));`;
  return runPhp(code, body);
}

const NONE = { result: null, duration: null, difficulty: null, seed: null, points_own: null, points_enemy: null, kills: null };

test('match_game_info: gültige Werte bleiben, Dezimalzahlen werden gerundet', phpOnly, () => {
  assert.deepEqual(gameInfo({ game: { result: 'win', duration: 912.4, difficulty: 'hard', seed: 4711, points: [100, 40], kills: 1.5 } }), {
    result: 'win', duration: 912, difficulty: 'hard', seed: 4711, points_own: 100, points_enemy: 40, kills: 2,
  });
  assert.equal(gameInfo({ game: { result: 'loss' } }).result, 'loss');
});

test('match_game_info: ungültige, fehlende und unbekannte Felder werden null; unbekannte Schlüssel fallen weg', phpOnly, () => {
  assert.deepEqual(gameInfo({}), NONE, 'ohne game');
  assert.deepEqual(gameInfo({ game: 'x' }), NONE, 'game ist kein Objekt');
  assert.deepEqual(gameInfo({ game: { result: 'draw', difficulty: 'insane', duration: -5, seed: '12', points: [1], kills: 'viele', evil: 'x' } }), NONE);
  assert.deepEqual(gameInfo({ game: { duration: 86401, points: [100001, -1], kills: -1 } }), NONE, 'Bereichsgrenzen');
  assert.deepEqual(gameInfo({ game: { duration: 86400, points: [0, 100000], kills: 0, seed: 0 } }), { ...NONE, duration: 86400, seed: 0, points_own: 0, points_enemy: 100000, kills: 0 });
});

// Lädt die produktiven Handler ab match_user; der HTTP-Einstieg davor liest php://input und öffnet MariaDB.
// Die Attrappe liefert nur Leseergebnisse. Jeder unerwartete SQL-Befehl, insbesondere ein Schreibzugriff, lässt den Test scheitern.
const FINISH = `
require 'api/lib/konto.php';
require 'api/lib/match.php';
$source = file_get_contents('api/match.php');
$offset = strpos($source, 'function match_user(');
if ($offset === false) throw new LogicException('Match-Handler fehlt');
eval(substr($source, $offset));

class RejectedMatch extends RuntimeException {}
function fail($status, $message) { throw new RejectedMatch($message, $status); }

class MatchRead extends PDOStatement {
    public function __construct(private mixed $value) {}
    public function execute(?array $params = null): bool { return true; }
    public function fetch(int $mode = PDO::FETCH_DEFAULT, int $cursorOrientation = PDO::FETCH_ORI_NEXT, int $cursorOffset = 0): mixed {
        return $this->value;
    }
    public function fetchColumn(int $column = 0): mixed { return $this->value; }
}

class MatchReadDb extends PDO {
    private bool $transaction = false;
    public bool $rolledBack = false;

    public function __construct(private string $secret, private array|false $row) {}
    public function prepare(string $query, array $options = []): PDOStatement|false {
        return new MatchRead(match (true) {
            str_starts_with($query, 'SELECT COUNT(*) FROM information_schema.COLUMNS') => 1,
            str_starts_with($query, 'SELECT COLUMN_TYPE FROM information_schema.COLUMNS') => '',
            str_starts_with($query, 'SELECT u.* FROM sessions') => ['id' => 1],
            str_starts_with($query, 'SELECT v FROM meta') => $this->secret,
            str_starts_with($query, 'SELECT wallet FROM users') => FL_WALLET_START,
            str_starts_with($query, 'SELECT w0, used_at, issued_at FROM match_tokens') => $this->row,
            default => throw new LogicException('Unerwartetes SQL: ' . $query),
        });
    }
    public function beginTransaction(): bool { return $this->transaction = true; }
    public function inTransaction(): bool { return $this->transaction; }
    public function rollBack(): bool {
        $this->rolledBack = true;
        $this->transaction = false;
        return true;
    }
}

$fixture = json_decode(getenv('FL_BODY'), true, flags: JSON_THROW_ON_ERROR);
$_COOKIE['fl_session'] = str_repeat('a', 64);
$now = time();
$issued = $now - ($fixture['ageDays'] ?? 0) * 86400;
$secret = str_repeat('t', 64);
$payload = ['uid' => $fixture['uid'] ?? 1, 'jti' => str_repeat('1', 32), 'iat' => $issued, 'w0' => FL_WALLET_START];
$token = fl_sign($payload, $secret);
if ($fixture['invalidSignature'] ?? false) $token .= '0';
$row = [
    'w0' => FL_WALLET_START + ($fixture['oldWallet'] ?? 0),
    'used_at' => ($fixture['used'] ?? false) ? $now : null,
    'issued_at' => $issued,
];
$pdo = new MatchReadDb($secret, ($fixture['missing'] ?? false) ? false : $row);
try {
    match_finish_action($pdo, ['token' => $token, 'wallet' => $fixture['wallet'] ?? FL_WALLET_START]);
    throw new LogicException('Wertung unerwartet angenommen');
} catch (RejectedMatch $error) {
    echo json_encode([$error->getCode(), $error->getMessage(), $pdo->rolledBack, $pdo->inTransaction()]);
}
`;

const rejected = [
  ['abgelaufener eigener Token', { ageDays: 8 }, 400, 'Der Token ist abgelaufen.', true],
  ['unbekannter Token', { missing: true }, 400, 'Token unbekannt oder abgelaufen.', true],
  ['bereits verbrauchter Token', { used: true }, 409, 'Diese Partie ist schon gewertet.', true],
  ['fremder Token', { uid: 2 }, 403, 'Der Token gehört zu einem anderen Konto.', false],
  ['ungültige Signatur', { invalidSignature: true }, 400, 'Token ungültig', false],
  ['nicht numerischer Endstand', { wallet: 'ungültig' }, 400, 'Kasse ungültig', false],
  ['veraltete Start-Kasse', { oldWallet: 1 }, 409, 'Die Kasse hat sich geändert: Diese Partie zählt nicht (veraltetes Gerät).', true],
];

for (const [name, fixture, status, message, rolledBack] of rejected) {
  test(`match_finish_action lehnt ab: ${name}`, phpOnly, () => {
    assert.deepEqual(runPhp(FINISH, fixture), [status, message, rolledBack, false]);
  });
}

test('Schema: Tabelle matches mit eindeutiger jti (eine Partie zählt nur einmal)', () => {
  const src = readFileSync(LIB, 'utf8');
  assert.match(src, /CREATE TABLE IF NOT EXISTS matches/);
  assert.match(src, /UNIQUE KEY uq_matches_jti \(jti\)/);
});
