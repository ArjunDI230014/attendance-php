<?php
declare(strict_types=1);

require_once __DIR__ . '/../includes/core/auth.php';
require_once __DIR__ . '/../includes/layout/account.php';
require_once __DIR__ . '/../includes/layout/theme.php';

attendanceRequireLogin();
$admin = attendancePrincipal();
if (!attendanceIsAdmin()) attendanceDeny('Only an Admin can manage accounts.');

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
$csrf = $_SESSION['attendance_csrf'];
$fingerprint = $_SESSION['attendance_account'];
$notice = $_SESSION['attendance_accounts_notice'] ?? null;
unset($_SESSION['attendance_accounts_notice']);
session_write_close();
$error = null;
$usernameError = null;
$createAccount = ['username' => '', 'role' => 'viewer', 'workspaces' => []];

if ($method === 'POST') {
    $submittedToken = $_POST['csrf'] ?? null;
    if (!is_string($submittedToken) || !hash_equals($csrf, $submittedToken)
        || ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site') {
        attendanceDeny('Refresh the accounts page before saving changes.');
    }
    try {
        $saved = attendanceSaveAccount($admin['username'], $fingerprint, $_POST);
        attendanceOpenSession();
        if ($saved['username'] === $admin['username']) {
            $_SESSION['attendance_account'] = hash('sha256', $saved['hash']);
        }
        $_SESSION['attendance_accounts_notice'] = 'Saved account for ' . $saved['username'] . '.';
        session_write_close();
        header('Location: accounts.php', true, 303);
        exit;
    } catch (AttendanceAccountAccessDenied $exception) {
        attendanceDeny($exception->getMessage());
    } catch (AttendanceUsernameTaken $exception) {
        http_response_code(422);
        $usernameError = $exception->getMessage();
        $createAccount = [
            'username' => trim($_POST['username']),
            'role' => $_POST['role'],
            'workspaces' => $_POST['workspaces'] ?? [],
        ];
    } catch (InvalidArgumentException $exception) {
        http_response_code(422);
        $error = $exception->getMessage();
    } catch (Throwable $exception) {
        http_response_code(503);
        error_log('Attendance accounts: ' . $exception->getMessage());
        $error = 'Account changes could not be saved. Please try again.';
    }
}

try {
    $accounts = attendanceAccounts();
    uksort($accounts, 'strnatcasecmp');
} catch (Throwable $exception) {
    http_response_code(503);
    error_log('Attendance accounts: ' . $exception->getMessage());
    $error = 'The account list is unavailable. Please try again.';
    $accounts = [];
}
require __DIR__ . '/../views/accounts.php';
