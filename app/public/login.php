<?php
declare(strict_types=1);

require_once __DIR__ . '/../includes/core/auth.php';
require_once __DIR__ . '/../includes/layout/theme.php';

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

$method = $_SERVER['REQUEST_METHOD'];
if (!in_array($method, ['GET', 'HEAD', 'POST'], true)) {
    header('Allow: GET, HEAD, POST');
    http_response_code(405);
    exit;
}

attendanceOpenSession();
$next = attendanceReturnPage($_POST['next'] ?? $_GET['next'] ?? null);
if (attendancePrincipal() !== null) {
    session_write_close();
    header('Location: ' . $next, true, 303);
    exit;
}

$csrf = $_SESSION['attendance_csrf'] ??= bin2hex(random_bytes(32));
$username = '';
$notice = null;
try {
    $accounts = attendanceAccounts();
    $ready = true;
} catch (Throwable $error) {
    $ready = false;
    if ($method === 'POST') error_log('Attendance sign-in: ' . $error->getMessage());
}
if (!$ready) {
    http_response_code(503);
    $notice = 'Sign-in is unavailable. Contact your attendance administrator.';
} elseif ($method === 'POST') {
    $username = is_string($_POST['username'] ?? null) ? trim($_POST['username']) : '';
    $password = is_string($_POST['password'] ?? null) ? $_POST['password'] : '';
    $submittedToken = $_POST['csrf'] ?? null;
    if (!is_string($submittedToken) || !hash_equals($csrf, $submittedToken)
        || ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site') {
        http_response_code(403);
        $notice = 'Your sign-in form expired. Please try again.';
    } elseif ($username === '' || strlen($username) > 255 || $password === '' || strlen($password) > 1024) {
        http_response_code(400);
        $notice = 'Enter your username and password.';
    } else {
        try {
            $loginName = attendanceLoginName($accounts, $username);
            $hash = $loginName === null ? null : $accounts[$loginName]['hash'];
            $status = attendanceSignInAttempt($hash, $password);
            if ($status === 200) {
                $fingerprint = hash('sha256', $hash);
                attendanceImportAccounts($loginName, $fingerprint);
                if (!session_regenerate_id()) {
                    throw new RuntimeException('Unable to create an authenticated session.');
                }
                $_SESSION = [
                    'attendance_user' => $loginName,
                    'attendance_account' => $fingerprint,
                    'attendance_csrf' => bin2hex(random_bytes(32)),
                ];
                session_write_close();
                header('Location: ' . $next, true, 303);
                exit;
            }
            http_response_code($status);
            $notice = $status === 429
                ? 'Too many sign-in attempts. Wait a few minutes and try again.'
                : 'The username or password is incorrect.';
        } catch (Throwable $error) {
            error_log('Attendance sign-in: ' . $error->getMessage());
            http_response_code(503);
            $notice = 'Sign-in is unavailable. Contact your attendance administrator.';
        }
    }
}
session_write_close();
require __DIR__ . '/../views/login.php';
