<?php
/* Hamrah Madar account API. The server never sees the password, the recovery code or readable health data:
   the app derives a login key from the password and sends the backup already encrypted (AES-256-GCM).
   Every call is POST index.php?a=<action> with a JSON body and the X-App header. Errors: {"e":"code"}. */
declare(strict_types=1);
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

const MAX_BLOB = 7000000;       // characters of base64url
const KEEP_DAYS = 5;            // number of daily versions kept
const SESSION_DAYS = 180;

function out(array $d, int $code = 200): void { http_response_code($code); echo json_encode($d); exit; }
function fail(string $e, int $code = 400, array $more = []): void { out(['e' => $e] + $more, $code); }
set_exception_handler(function (Throwable $x) { error_log('hamrah api: ' . $x->getMessage()); fail('server', 500); });

if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !isset($_SERVER['HTTP_X_APP'])) fail('method', 405);
$cfgFile = __DIR__ . '/config.php';
if (!is_file($cfgFile)) fail('setup', 503);
$cfg = require $cfgFile;

function db(): PDO {
    static $p = null; global $cfg;
    if ($p) return $p;
    $my = strpos($cfg['dsn'], 'mysql:') === 0;
    if (!$my) {
        $dir = realpath(dirname(substr($cfg['dsn'], 7))); $root = realpath($_SERVER['DOCUMENT_ROOT'] ?? '');
        if (!$dir) throw new RuntimeException('database folder does not exist');
        if ($root && strpos($dir . '/', rtrim($root, '/') . '/') === 0) throw new RuntimeException('database must be outside the public folder');
    }
    $p = new PDO($cfg['dsn'], $cfg['user'] ?? null, $cfg['pass'] ?? null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false]);
    if (!$my) { $p->exec('PRAGMA busy_timeout=5000'); $p->exec('PRAGMA journal_mode=WAL'); $p->exec('PRAGMA foreign_keys=ON'); }
    $id = $my ? 'INTEGER PRIMARY KEY AUTO_INCREMENT' : 'INTEGER PRIMARY KEY AUTOINCREMENT'; $blob = $my ? 'MEDIUMTEXT' : 'TEXT'; $end = $my ? ' ENGINE=InnoDB DEFAULT CHARSET=ascii' : '';
    $p->exec("CREATE TABLE IF NOT EXISTS users(id $id, ph VARCHAR(20) NOT NULL UNIQUE, auth VARCHAR(255) NOT NULL, rauth VARCHAR(255) NOT NULL, wk VARCHAR(200) NOT NULL, wr VARCHAR(200) NOT NULL, rev INTEGER NOT NULL DEFAULT 0, pid VARCHAR(32) NOT NULL DEFAULT '', created INTEGER NOT NULL)$end");
    $p->exec("CREATE TABLE IF NOT EXISTS sessions(tok CHAR(64) PRIMARY KEY, uid INTEGER NOT NULL, seen INTEGER NOT NULL, FOREIGN KEY(uid) REFERENCES users(id) ON DELETE CASCADE)$end");
    $p->exec("CREATE TABLE IF NOT EXISTS backups(uid INTEGER NOT NULL, d CHAR(10) NOT NULL, rev INTEGER NOT NULL, t INTEGER NOT NULL, body $blob NOT NULL, PRIMARY KEY(uid, d), FOREIGN KEY(uid) REFERENCES users(id) ON DELETE CASCADE)$end");
    $p->exec("CREATE TABLE IF NOT EXISTS tries(id $id, k CHAR(64) NOT NULL, t INTEGER NOT NULL)$end");
    return $p;
}
function q(string $sql, array $a = []): PDOStatement { $s = db()->prepare($sql); $s->execute($a); return $s; }

$raw = file_get_contents('php://input', false, null, 0, MAX_BLOB + 20000);
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > MAX_BLOB + 10000) fail('big', 413);
$in = json_decode($raw === '' || $raw === false ? '{}' : $raw, true);
if (!is_array($in)) fail('input');

function str(string $k, int $min, int $max): string {
    global $in; $v = $in[$k] ?? null;
    if (!is_string($v) || strlen($v) < $min || strlen($v) > $max || strspn($v, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_') !== strlen($v)) fail('input');
    return $v;
}
function phone(): string { $v = str('ph', 10, 15); if (!ctype_digit($v)) fail('input'); return $v; }
function authKey(string $k): string { return str($k, 43, 43); }      // 32 bytes
function wrapped(string $k): string { return str($k, 80, 80); }       // iv 12 + key 32 + tag 16

/* Each attempt is written before it is checked, so parallel guesses count too. */
function limit(string $name, int $max, int $secs): string {
    $k = hash('sha256', $name); $now = time();
    if (random_int(1, 50) === 1) q('DELETE FROM tries WHERE t<?', [$now - 86400]);
    q('INSERT INTO tries(k,t) VALUES(?,?)', [$k, $now]);
    if ((int)q('SELECT COUNT(*) FROM tries WHERE k=? AND t>?', [$k, $now - $secs])->fetchColumn() > $max) fail('wait', 429);
    return $k;
}
function guard(string $ph): array { $ip = $_SERVER['REMOTE_ADDR'] ?? ''; limit("ip|$ip", 100, 900); return [limit("p|$ph|$ip", 8, 900), limit("p|$ph", 40, 3600)]; }
function cleared(array $ks): void { foreach ($ks as $k) q('DELETE FROM tries WHERE k=?', [$k]); }

function session(int $uid): string {
    $t = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
    q('DELETE FROM sessions WHERE seen<?', [time() - SESSION_DAYS * 86400]);
    q('INSERT INTO sessions(tok,uid,seen) VALUES(?,?,?)', [hash('sha256', $t), $uid, time()]);
    return $t;
}
function me(): array {
    $h = hash('sha256', (string)($_SERVER['HTTP_X_TOKEN'] ?? ''));
    $u = q('SELECT u.*, s.seen FROM sessions s JOIN users u ON u.id=s.uid WHERE s.tok=? AND s.seen>?', [$h, time() - SESSION_DAYS * 86400])->fetch();
    if (!$u) fail('session', 401);
    if ($u['seen'] < time() - 86400) q('UPDATE sessions SET seen=? WHERE tok=?', [time(), $h]);
    return $u;
}
function check(array $u, string $key): void { $ks = guard($u['ph']); if (!password_verify($key, $u['auth'])) fail('auth', 403); cleared($ks); }
const DUMMY = '$2y$10$abcdefghijklmnopqrstuuDCq7DfcEVJm3P3qBf1nKYyOd6G0Yb9K';

$do = [
'ping' => function () { db(); out(['ok' => 1]); },
'register' => function () {
    $ph = phone(); $a = authKey('auth'); $r = authKey('rauth'); $wk = wrapped('wk'); $wr = wrapped('wr');
    limit('r|' . ($_SERVER['REMOTE_ADDR'] ?? ''), 20, 3600);
    try { q('INSERT INTO users(ph,auth,rauth,wk,wr,rev,created) VALUES(?,?,?,?,?,0,?)', [$ph, password_hash($a, PASSWORD_DEFAULT), password_hash($r, PASSWORD_DEFAULT), $wk, $wr, time()]); }
    catch (PDOException $x) { if (substr((string)$x->getCode(), 0, 2) === '23') fail('exists', 409); throw $x; }
    out(['tok' => session((int)db()->lastInsertId()), 'rev' => 0]);
},
'login' => function () {
    $ph = phone(); $a = authKey('auth'); $ks = guard($ph);
    $u = q('SELECT * FROM users WHERE ph=?', [$ph])->fetch();
    if (!password_verify($a, $u ? $u['auth'] : DUMMY) || !$u) fail('auth', 403);
    cleared($ks);
    out(['tok' => session((int)$u['id']), 'wk' => $u['wk'], 'rev' => (int)$u['rev']]);
},
/* Forgotten password: the recovery key returns the data key wrapped by the recovery code; "reset" then stores the new password. */
'recover' => function () {
    $ph = phone(); $r = authKey('rauth'); $ks = guard($ph);
    $u = q('SELECT * FROM users WHERE ph=?', [$ph])->fetch();
    if (!password_verify($r, $u ? $u['rauth'] : DUMMY) || !$u) fail('auth', 403);
    if (!isset($GLOBALS['in']['auth'])) { cleared($ks); out(['wr' => $u['wr']]); }
    $a = authKey('auth'); $wk = wrapped('wk'); cleared($ks);
    q('UPDATE users SET auth=?, wk=? WHERE id=?', [password_hash($a, PASSWORD_DEFAULT), $wk, $u['id']]);
    q('DELETE FROM sessions WHERE uid=?', [$u['id']]);
    out(['tok' => session((int)$u['id']), 'rev' => (int)$u['rev']]);
},
/* New password and new recovery code; signs out every other phone. */
'change' => function () {
    $u = me(); $o = authKey('auth'); $a = authKey('nauth'); $r = authKey('rauth'); $wk = wrapped('wk'); $wr = wrapped('wr'); check($u, $o);
    q('UPDATE users SET auth=?, wk=?, rauth=?, wr=? WHERE id=?', [password_hash($a, PASSWORD_DEFAULT), $wk, password_hash($r, PASSWORD_DEFAULT), $wr, $u['id']]);
    q('DELETE FROM sessions WHERE uid=?', [$u['id']]);
    out(['tok' => session((int)$u['id'])]);
},
/* Saves only on top of the version this phone last saw, so two phones cannot silently overwrite each other. */
'put' => function () {
    global $in; $u = me(); $body = str('body', 40, MAX_BLOB); $pid = str('pid', 16, 16); $rev = $in['rev'] ?? null; if (!is_int($rev)) fail('input');
    $p = db(); $p->beginTransaction();
    if (q('UPDATE users SET rev=rev+1, pid=? WHERE id=? AND rev=?', [$pid, $u['id'], $rev])->rowCount() !== 1) { $p->rollBack(); $n = q('SELECT rev,pid FROM users WHERE id=?', [$u['id']])->fetch(); fail('conflict', 409, ['rev' => (int)$n['rev'], 'pid' => $n['pid']]); }
    $d = gmdate('Y-m-d');
    q('DELETE FROM backups WHERE uid=? AND d=?', [$u['id'], $d]);
    q('INSERT INTO backups(uid,d,rev,t,body) VALUES(?,?,?,?,?)', [$u['id'], $d, $rev + 1, time(), $body]);
    foreach (array_slice(q('SELECT d FROM backups WHERE uid=? ORDER BY d DESC', [$u['id']])->fetchAll(PDO::FETCH_COLUMN), KEEP_DAYS) as $old) q('DELETE FROM backups WHERE uid=? AND d=?', [$u['id'], $old]);
    $p->commit(); out(['rev' => $rev + 1]);
},
'list' => function () { $u = me(); out(['rev' => (int)$u['rev'], 'pid' => $u['pid'], 'l' => array_map(function ($b) { return ['d' => $b['d'], 't' => (int)$b['t']]; }, q('SELECT d,t FROM backups WHERE uid=? ORDER BY d DESC', [$u['id']])->fetchAll())]); },
'get' => function () {
    global $in; $u = me(); $d = $in['d'] ?? '';
    $b = is_string($d) && $d !== '' ? q('SELECT * FROM backups WHERE uid=? AND d=?', [$u['id'], $d])->fetch() : q('SELECT * FROM backups WHERE uid=? ORDER BY d DESC LIMIT 1', [$u['id']])->fetch();
    if (!$b) fail('none', 404);
    out(['rev' => (int)$u['rev'], 't' => (int)$b['t'], 'body' => $b['body']]);
},
'logout' => function () { me(); q('DELETE FROM sessions WHERE tok=?', [hash('sha256', $_SERVER['HTTP_X_TOKEN'])]); out(['ok' => 1]); },
'delete' => function () { $u = me(); check($u, authKey('auth')); foreach (['backups', 'sessions'] as $t) q("DELETE FROM $t WHERE uid=?", [$u['id']]); q('DELETE FROM users WHERE id=?', [$u['id']]); out(['ok' => 1]); },
];
$a = $_GET['a'] ?? '';
if (!is_string($a) || !isset($do[$a])) fail('action', 404);
$do[$a]();
