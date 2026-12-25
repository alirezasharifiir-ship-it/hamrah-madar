<?php
/* Hamrah Madar account API. The server never sees the password, the recovery code or readable health data:
   the app derives a login key from the password and sends the backup already encrypted (AES-256-GCM).
   Every call is POST index.php?a=<action> with a JSON body and the X-App header. Errors: {"e":"code"}. */
declare(strict_types=1);
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Strict-Transport-Security: max-age=15552000');

const MAX_BLOB = 7000000;       // characters of base64url
const KEEP_DAYS = 5;            // number of daily versions kept
const SESSION_DAYS = 180;
const ACCOUNT_BYTES = 15000000; // all daily versions of one account together; the newest is always kept
const VERSION = '3.1';          // shown by installed APKs as "a newer version exists"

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
    $p->exec("CREATE TABLE IF NOT EXISTS codes(ph VARCHAR(20) PRIMARY KEY, h CHAR(64) NOT NULL, t INTEGER NOT NULL, n INTEGER NOT NULL)$end");
    $p->exec("CREATE TABLE IF NOT EXISTS wants(ph VARCHAR(20) PRIMARY KEY, p CHAR(1) NOT NULL, t INTEGER NOT NULL)$end");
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

/* Fixed cost, so an unknown phone (DUMMY) always takes as long as a known one whatever the PHP version. */
function pwHash(string $k): string { return password_hash($k, PASSWORD_BCRYPT, ['cost' => 10]); }

/* Optional proof that the phone number belongs to the person signing up: config 'sms' => function (string $phone, string $code): bool */
function smsOn(): bool { global $cfg; return isset($cfg['sms']) && is_callable($cfg['sms']); }
function useCode(string $ph): void {
    $c = str('code', 6, 6);
    if (q('UPDATE codes SET n=n+1 WHERE ph=? AND n<5 AND t>?', [$ph, time() - 600])->rowCount() !== 1) fail('code', 403);
    if (!hash_equals((string)q('SELECT h FROM codes WHERE ph=?', [$ph])->fetchColumn(), hash('sha256', "$ph|$c"))) fail('code', 403);
    q('DELETE FROM codes WHERE ph=?', [$ph]);
}

/* Refuses new data before the database can fill the host's disk. Limit: config 'max_mb', 2000 by default. */
function room(): void {
    global $cfg; $my = strpos($cfg['dsn'], 'mysql:') === 0;
    $b = $my ? (float)q('SELECT SUM(data_length+index_length) FROM information_schema.tables WHERE table_schema=DATABASE()')->fetchColumn()
             : (float)q('PRAGMA page_size')->fetchColumn() * ((float)q('PRAGMA page_count')->fetchColumn() - (float)q('PRAGMA freelist_count')->fetchColumn());
    if ($b > ($cfg['max_mb'] ?? 2000) * 1e6) { error_log('hamrah api: storage limit reached (max_mb)'); fail('full', 507); }
}
/* Accounts nobody has used for 'idle_days' (two years by default; 0 keeps them for ever) are removed with their backups. */
function purge(): void {
    global $cfg; $d = (int)($cfg['idle_days'] ?? 730); if ($d < 1) return; $t = time() - max($d, SESSION_DAYS) * 86400;
    foreach (q('SELECT id FROM users u WHERE created<? AND NOT EXISTS(SELECT 1 FROM sessions s WHERE s.uid=u.id AND s.seen>=?) AND NOT EXISTS(SELECT 1 FROM backups b WHERE b.uid=u.id AND b.t>=?) LIMIT 50', [$t, $t, $t])->fetchAll(PDO::FETCH_COLUMN) as $id)
        foreach (['DELETE FROM backups WHERE uid=?', 'DELETE FROM sessions WHERE uid=?', 'DELETE FROM users WHERE id=?'] as $s) q($s, [$id]);
    q('DELETE FROM codes WHERE t<?', [time() - 86400]);
}
function oldWants(): void { q('DELETE FROM wants WHERE t<?', [time() - 365 * 86400]); }
/* The number typed on the plans page, or the account's own number. */
function wantPhone(): string { global $in; limit('w|' . ($_SERVER['REMOTE_ADDR'] ?? ''), 20, 3600); limit('wall', 3000, 86000); return isset($in['ph']) ? phone() : me()['ph']; }

function session(int $uid): string {
    $t = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
    q('DELETE FROM sessions WHERE seen<?', [time() - SESSION_DAYS * 86400]);
    q('INSERT INTO sessions(tok,uid,seen) VALUES(?,?,?)', [hash('sha256', $t), $uid, time()]);
    if (random_int(1, 20) === 1) { purge(); oldWants(); }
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
'ping' => function () { db(); out(['ok' => 1, 'v' => VERSION, 'sms' => smsOn() ? 1 : 0]); },
/* The answer is the same whether or not the number already has an account. */
'code' => function () {
    global $cfg; $ph = phone(); if (!smsOn()) fail('action', 404);
    limit('si|' . ($_SERVER['REMOTE_ADDR'] ?? ''), 20, 3600); limit("s|$ph", 3, 900); limit("sd|$ph", 8, 86000); limit('sall', 500, 86000);
    $c = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    q('DELETE FROM codes WHERE ph=?', [$ph]); q('INSERT INTO codes(ph,h,t,n) VALUES(?,?,?,0)', [$ph, hash('sha256', "$ph|$c"), time()]);
    if (($cfg['sms'])($ph, $c) !== true) { error_log('hamrah api: sms was not sent'); fail('sms', 502); }
    out(['ok' => 1]);
},
'register' => function () {
    $ph = phone(); $a = authKey('auth'); $r = authKey('rauth'); $wk = wrapped('wk'); $wr = wrapped('wr');
    limit('r|' . ($_SERVER['REMOTE_ADDR'] ?? ''), 20, 3600); limit('rall', 1000, 86000); room();
    if (smsOn()) useCode($ph);
    try { q('INSERT INTO users(ph,auth,rauth,wk,wr,rev,created) VALUES(?,?,?,?,?,0,?)', [$ph, pwHash($a), pwHash($r), $wk, $wr, time()]); }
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
    q('UPDATE users SET auth=?, wk=? WHERE id=?', [pwHash($a), $wk, $u['id']]);
    q('DELETE FROM sessions WHERE uid=?', [$u['id']]);
    out(['tok' => session((int)$u['id']), 'rev' => (int)$u['rev']]);
},
/* New password and new recovery code; signs out every other phone. */
'change' => function () {
    $u = me(); $o = authKey('auth'); $a = authKey('nauth'); $r = authKey('rauth'); $wk = wrapped('wk'); $wr = wrapped('wr'); check($u, $o);
    q('UPDATE users SET auth=?, wk=?, rauth=?, wr=? WHERE id=?', [pwHash($a), $wk, pwHash($r), $wr, $u['id']]);
    q('DELETE FROM sessions WHERE uid=?', [$u['id']]);
    out(['tok' => session((int)$u['id'])]);
},
/* Saves only on top of the version this phone last saw, so two phones cannot silently overwrite each other. */
'put' => function () {
    global $in; $u = me(); $body = str('body', 40, MAX_BLOB); $pid = str('pid', 16, 16); $rev = $in['rev'] ?? null; if (!is_int($rev)) fail('input'); room();
    $p = db(); $p->beginTransaction();
    if (q('UPDATE users SET rev=rev+1, pid=? WHERE id=? AND rev=?', [$pid, $u['id'], $rev])->rowCount() !== 1) { $p->rollBack(); $n = q('SELECT rev,pid FROM users WHERE id=?', [$u['id']])->fetch(); fail('conflict', 409, ['rev' => (int)$n['rev'], 'pid' => $n['pid']]); }
    $d = gmdate('Y-m-d');
    q('DELETE FROM backups WHERE uid=? AND d=?', [$u['id'], $d]);
    q('INSERT INTO backups(uid,d,rev,t,body) VALUES(?,?,?,?,?)', [$u['id'], $d, $rev + 1, time(), $body]);
    foreach (array_slice(q('SELECT d FROM backups WHERE uid=? ORDER BY d DESC', [$u['id']])->fetchAll(PDO::FETCH_COLUMN), KEEP_DAYS) as $old) q('DELETE FROM backups WHERE uid=? AND d=?', [$u['id'], $old]);
    $sum = 0; foreach (q('SELECT d, LENGTH(body) n FROM backups WHERE uid=? ORDER BY d DESC', [$u['id']])->fetchAll() as $b) { $sum += (int)$b['n']; if ($sum > ACCOUNT_BYTES && $b['d'] !== $d) q('DELETE FROM backups WHERE uid=? AND d=?', [$u['id'], $b['d']]); }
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
/* Signs out every phone except this one. */
'others' => function () { $u = me(); out(['n' => q('DELETE FROM sessions WHERE uid=? AND tok<>?', [$u['id'], hash('sha256', $_SERVER['HTTP_X_TOKEN'])])->rowCount()]); },
'delete' => function () { $u = me(); check($u, authKey('auth')); foreach (['backups', 'sessions'] as $t) q("DELETE FROM $t WHERE uid=?", [$u['id']]); q('DELETE FROM users WHERE id=?', [$u['id']]); q('DELETE FROM wants WHERE ph=?', [$u['ph']]); out(['ok' => 1]); },
/* "Tell me when plans are on sale": one row per number, kept for a year at most. The answer never says whether the number was known. */
'want' => function () {
    global $in; $p = $in['p'] ?? ''; if (!is_string($p) || !in_array($p, ['m', 'q', 'y', 'b'], true)) fail('input');
    $ph = wantPhone(); room(); oldWants();
    $d = db(); $d->beginTransaction(); q('DELETE FROM wants WHERE ph=?', [$ph]); q('INSERT INTO wants(ph,p,t) VALUES(?,?,?)', [$ph, $p, time()]); $d->commit();
    out(['ok' => 1]);
},
'unwant' => function () { q('DELETE FROM wants WHERE ph=?', [wantPhone()]); out(['ok' => 1]); },
/* Totals only, never the numbers, and only for the account named in config 'owner'. */
'wants' => function () {
    global $cfg; $u = me(); $o = preg_replace('/^0/', '98', preg_replace('/\D/', '', (string)($cfg['owner'] ?? '')));
    if ($o === '' || !hash_equals($o, $u['ph'])) out(['own' => 0]);
    oldWants(); $l = q('SELECT p, COUNT(*) n FROM wants GROUP BY p')->fetchAll(PDO::FETCH_KEY_PAIR); $l = array_map('intval', $l);
    out(['own' => 1, 'n' => array_sum($l), 'l' => (object)$l]);
},
];
$a = $_GET['a'] ?? '';
if (!is_string($a) || !isset($do[$a])) fail('action', 404);
$do[$a]();
