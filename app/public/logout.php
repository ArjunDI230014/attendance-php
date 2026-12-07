<?php
declare(strict_types=1);

require_once __DIR__ . '/../includes/core/auth.php';

header('Cache-Control: no-store');
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    http_response_code(405);
    exit;
}

attendanceOpenSession();
if (isset($_SESSION['attendance_user'])) {
    $token = $_POST['csrf'] ?? null;
    if (!is_string($token) || !hash_equals($_SESSION['attendance_csrf'], $token)
        || ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site') {
        http_response_code(403);
        header('Content-Type: text/plain; charset=utf-8');
        echo 'Refresh the page before signing out.';
        exit;
    }
    $_SESSION = [];
    $cookie = session_get_cookie_params();
    unset($cookie['lifetime']);
    setcookie(session_name(), '', ['expires' => time() - 3600] + $cookie);
    session_destroy();
}
header('Location: login.php', true, 303);
