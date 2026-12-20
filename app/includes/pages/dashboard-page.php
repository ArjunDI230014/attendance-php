<?php
declare(strict_types=1);
require_once __DIR__ . '/../layout/page-shell.php';
require_once __DIR__ . '/../core/shrinkage-report.php';
if (extension_loaded('zlib') && ini_get('output_handler') === '' && (int) ini_get('zlib.output_compression') === 0) {
    ini_set('zlib.output_compression', '1');
}
$dashboardPage = $dashboardPage ?? 'overview';
$workspace = workspaceRequire();
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET' && ($_SESSION['attendance_workspace'] ?? null) !== $workspace) {
    attendanceOpenSession();
    $_SESSION['attendance_workspace'] = $workspace;
    session_write_close();
}
$canEdit = attendanceCanEditWorkbooks();
$principal = attendancePrincipal();
$accountScope = $principal['legacyBrowser'] ? '' : hash('sha256', $principal['username']);
$raw = null;
$shrinkageReport = null;
$loadError = null;
$selected = libraryActive();
if ($selected !== null) {
    $result = libraryRequest('GET', 'workbook', ['id' => $selected]);
    if ($result['status'] === 200) {
        $raw = $result['body']['workbook'];
        if ($dashboardPage === 'overview') {
            $shrinkageReport = attendanceShrinkageReport($workspace, $selected, $raw);
        }
    } else {
        if ($canEdit && in_array($result['status'], [404, 409], true)) librarySelect(null);
        $loadError = $result['body']['error'];
    }
}
$token = libraryToken();
$flash = libraryFlash();
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
$html = file_get_contents(__DIR__ . '/../../views/dashboard.html');
if (!$canEdit) $html = str_replace('<body>', '<body data-read-only>', $html);
$html = str_replace('</head>', themeAssets() . '</head>', $html);
$html = str_replace('<div class="top-right"><span class="local-tag">● Browser workspace</span><span class="avatar">OM</span></div>',
    '<div class="top-right">' . themeButton() . attendanceAccountControls() . '</div>', $html);
$html = preg_replace('/<nav aria-label="Main navigation">.*?<\/nav>/s', pageNavigation($dashboardPage), $html, 1);
$html = str_replace('href="#overview"', 'href="index.php"', $html);
$html = str_replace('<link rel="stylesheet" href="assets/css/files/file-library.css">', '<link rel="stylesheet" href="assets/css/files/file-library.css"><link rel="stylesheet" href="assets/css/shared/pages.css">', $html);
$html = preg_replace('/<label class="button primary" for="upload".*?<input id="upload"[^>]*>/s', '<a class="button primary" href="upload-workbook.php">↥ Upload workbook</a>', $html, 1);
if ($flash) {
    $notice = '<div class="library-notice' . ($flash['error'] ? ' is-error' : '') . '" role="status">' . pageEscape($flash['message']) . '</div>';
    $html = str_replace('<div id="message"', $notice . '<div id="message"', $html);
}
if ($raw !== null) {
    $controls = '<div class="selected-workbook-actions"><span>Selected workbook: <strong>' . pageEscape($raw['source']) . '</strong></span>';
    if ($canEdit) $controls .= pageAction('unload', '', 'Clear dashboard', $token) . '<a class="text-button" href="files.php">Change workbook</a>';
    $controls .= '</div>';
    $html = str_replace('<span id="coverage"></span>', '<span id="coverage"></span>' . $controls, $html);
}
$html = str_replace('href="upload-workbook.php"', 'href="' . pageEscape(workspaceUrl('files.php')) . '#upload-workbook"', $html);
$html = str_replace('href="files.php"', 'href="' . pageEscape(workspaceUrl('files.php')) . '"', $html);
$html = str_replace('<b>Attendance</b>', '<b>' . workspaceLabel() . ' attendance</b>', $html);
$html = str_replace('WORKFORCE PERFORMANCE', workspaceLabel() . ' / WORKFORCE PERFORMANCE', $html);
$html = str_replace('<title>SummitNext · Attendance Operations</title>', '<title>' . workspaceLabel() . ' · Attendance Operations</title>', $html);
$jsonFlags = JSON_THROW_ON_ERROR | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_INVALID_UTF8_SUBSTITUTE;
$dashboardState = [
    'SFSN_PAGE' => $dashboardPage, 'SFSN_WORKSPACE' => $workspace, 'SFSN_WORKBOOK' => $raw,
    'SFSN_SHRINKAGE_REPORT' => $shrinkageReport,
    'SFSN_LOAD_ERROR' => $loadError, 'SFSN_CAN_EDIT' => $canEdit, 'SFSN_ACCOUNT_SCOPE' => $accountScope,
];
$bootstrap = '<script type="application/json" id="dashboard-state">' . json_encode($dashboardState, $jsonFlags) . '</script>';
$html = str_replace('<script type="module" src="assets/js/dashboard/app.mjs"></script>', $bootstrap, $html);
// Capture the incoming dashboard only after filters, tables and charts are initialized.
$html = str_replace('</head>', '<script type="module" blocking="render" src="assets/js/dashboard/dashboard-entry.mjs"></script></head>', $html);
echo $html;
