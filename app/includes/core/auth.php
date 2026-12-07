<?php
declare(strict_types=1);

require_once __DIR__ . '/accounts.php';

const ATTENDANCE_DUMMY_HASH = '$2y$05$kBMVL8bCwFMPUn8cmq1/BOo0Xpq7Novy2SZaLPAlOx2M3hmhPugW.';
const ATTENDANCE_SESSION_COOKIE = 'sfsn_library';

function attendanceOpenSession(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) return;
    session_name(ATTENDANCE_SESSION_COOKIE);
    $path = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME']));
    if (isset($_SERVER['REDIRECT_ATTENDANCE_LOCAL_REWRITE']) && str_ends_with($path, '/public')) {
        $path = substr($path, 0, -strlen('/public'));
    }
    session_set_cookie_params([
        'httponly' => true,
        'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'samesite' => 'Lax',
        'path' => rtrim($path, '/') . '/',
    ]);
    session_start(['use_strict_mode' => 1, 'use_only_cookies' => 1]);
}

function attendanceReturnPage(mixed $value): string
{
    // Only known, relative page URLs can be used after login.
    if (is_string($value) && strlen($value) <= 2048 && preg_match(
        '/\A(?:index|workspaces|overview|people|files|archive|upload-workbook|edit-workbook|accounts)\.php(?:\?[^\x00-\x20\x7f#]*)?\z/',
        $value
    )) {
        return $value;
    }
    return 'index.php';
}

function attendanceRequireLogin(bool $json = false): void
{
    if (isset($_COOKIE[ATTENDANCE_SESSION_COOKIE])) {
        attendanceOpenSession();
        $signedIn = attendancePrincipal() !== null;
        session_write_close();
        if ($signedIn) return;
    }

    header('Cache-Control: no-store');
    if ($json) {
        http_response_code(401);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['error' => 'Sign in to continue.', 'login' => 'login.php']);
        exit;
    }

    $next = 'index.php';
    if (in_array($_SERVER['REQUEST_METHOD'] ?? 'GET', ['GET', 'HEAD'], true)) {
        $query = $_SERVER['QUERY_STRING'] ?? '';
        $next = attendanceReturnPage(basename($_SERVER['SCRIPT_NAME']) . ($query === '' ? '' : '?' . $query));
    }
    $location = $next === 'index.php' ? 'login.php' : 'login.php?' . http_build_query(['next' => $next]);
    header('Location: ' . $location, true, 303);
    exit;
}

function attendancePrincipal(): ?array
{
    static $principal = null;
    if ($principal !== null) return $principal;
    if (!isset($_SESSION['attendance_user'], $_SESSION['attendance_account'])) return null;
    try {
        $principal = attendanceVerifyAccount(attendanceAccounts(), $_SESSION['attendance_user'], $_SESSION['attendance_account']);
        if ($principal !== null) return $principal;
    } catch (Throwable $error) {
        error_log('Attendance sign-in: ' . $error->getMessage());
    }
    unset($_SESSION['attendance_user'], $_SESSION['attendance_account']);
    return null;
}

function attendanceIsAdmin(): bool
{
    return (attendancePrincipal()['role'] ?? null) === 'admin';
}

function attendanceCanEditWorkbooks(): bool
{
    return in_array(attendancePrincipal()['role'] ?? null, ['admin', 'editor'], true);
}

function attendanceWorkspaces(): array
{
    $principal = attendancePrincipal();
    return attendanceIsAdmin()
        ? ATTENDANCE_WORKSPACES
        : array_intersect_key(ATTENDANCE_WORKSPACES, array_fill_keys($principal['workspaces'] ?? [], true));
}

function attendanceDeny(string $message, bool $json = false): never
{
    http_response_code(403);
    header('Cache-Control: no-store');
    header('Content-Type: ' . ($json ? 'application/json' : 'text/html') . '; charset=utf-8');
    echo $json ? json_encode(['error' => $message])
        : '<!doctype html><html lang="en"><meta charset="utf-8"><title>Access denied</title><main><h1>Access denied</h1><p>'
            . htmlspecialchars($message, ENT_QUOTES, 'UTF-8') . '</p><a href="workspaces.php">Choose a workspace</a></main></html>';
    exit;
}

function attendanceSignInAttempt(?string $hash, string $password): int
{
    $file = @fopen(dirname(__DIR__, 2) . '/storage/sign-in-attempts.json', 'c+');
    if ($file === false) {
        throw new RuntimeException('Unable to open the attendance sign-in attempt log.');
    }
    try {
        if (!flock($file, LOCK_EX)) {
            throw new RuntimeException('Unable to lock the attendance sign-in attempt log.');
        }
        $now = time();
        $key = hash('sha256', $_SERVER['REMOTE_ADDR'] ?? '');
        $stored = stream_get_contents($file);
        if ($stored === false) {
            throw new RuntimeException('Unable to read the attendance sign-in attempt log.');
        }
        $entries = $stored === '' ? [] : json_decode($stored, true, 512, JSON_THROW_ON_ERROR);
        $entries = array_filter($entries, static fn(array $entry): bool => $entry['expires'] > $now);
        $attempt = $entries[$key] ?? ['failures' => 0, 'expires' => $now + 300];
        if ($attempt['failures'] >= 10) {
            header('Retry-After: ' . ($attempt['expires'] - $now));
            return 429;
        }
        $valid = password_verify($password, $hash ?? ATTENDANCE_DUMMY_HASH) && $hash !== null;
        if ($valid) {
            unset($entries[$key]);
        } else {
            $attempt['failures']++;
            $entries[$key] = $attempt;
        }
        $encoded = json_encode($entries, JSON_THROW_ON_ERROR);
        if (!rewind($file) || fwrite($file, $encoded) !== strlen($encoded)
            || !ftruncate($file, strlen($encoded)) || !fflush($file)) {
            throw new RuntimeException('Unable to save the attendance sign-in attempt log.');
        }
        return $valid ? 200 : 401;
    } finally {
        fclose($file);
    }
}
