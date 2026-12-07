<?php
declare(strict_types=1);

// The local PHP preview can fall back to index.php for unknown paths.
if (!empty($_SERVER['PATH_INFO'])) {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../includes/core/workspace.php';
require_once __DIR__ . '/../includes/core/auth.php';
attendanceRequireLogin();
header('Cache-Control: no-store');

if (isset($_GET['workspace']) || isset($_POST['workspace'])) {
    workspaceRequire();
    header('Location: ' . workspaceUrl('overview.php'), true, 303);
    exit;
}

$available = attendanceWorkspaces();
$remembered = $_SESSION['attendance_workspace'] ?? null;
$workspace = is_string($remembered) && isset($available[$remembered]) ? $remembered : array_key_first($available);
if ($workspace === null) {
    attendanceDeny('Your account does not have access to any workspaces.');
}
header('Location: overview.php?' . http_build_query(['workspace' => $workspace]), true, 303);
