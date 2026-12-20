<?php
declare(strict_types=1);
require_once __DIR__ . '/../core/library-store.php';
require_once __DIR__ . '/theme.php';
require_once __DIR__ . '/account.php';
$json = str_contains($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json');
attendanceRequireLogin($json);
workspaceRequire($json);

function pageEscape(mixed $text): string
{
    return htmlspecialchars((string) $text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function pageNavigation(string $active): string
{
    $links = [
        'overview' => ['overview.php', 'M3 17h14M6 14v-3m4 3V7m4 7V4', 'Overview'],
        'people' => ['people.php', 'M3 16v-1a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v1M13 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z', 'Staff attendance'],
        'files' => ['files.php', 'M12 2H5v16h10V5l-3-3Zm0 0v4h3M7.5 9h5m-5 3h5m-5 3h5', 'Excel files'],
        'archive' => ['archive.php', 'M3 3h14v4H3zM4 7v10h12V7m-8 4h4', 'Archive'],
    ];
    $html = '<div class="workspace-current">' . workspaceLabel() . '<a href="workspaces.php">Switch workspace ↗</a></div><nav aria-label="Main navigation">';
    foreach ($links as $key => [$url, $icon, $label]) {
        $html .= '<a href="' . pageEscape(workspaceUrl($url)) . '"' . ($key === $active ? ' class="active" aria-current="page"' : '')
            . '><svg class="nav-icon" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="' . $icon . '"/></svg>' . $label . '</a>';
    }
    return $html . '</nav>';
}

function pageStart(string $active, string $title, string $subtitle): void
{
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    $flash = libraryFlash();
    echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        . '<title>' . pageEscape($title) . ' · ' . workspaceLabel() . ' · SummitNext Attendance</title><link rel="stylesheet" href="assets/css/shared/styles.css"><link rel="stylesheet" href="assets/css/files/file-library.css"><link rel="stylesheet" href="assets/css/shared/pages.css">' . themeAssets() . '</head><body><a class="skip-link" href="#main-content">Skip to content</a>'
        . '<aside class="sidebar"><a class="brand" href="index.php"><span class="brand-icon">s.</span><span>SummitNext<small>OPERATIONS INTELLIGENCE</small></span></a><div class="nav-label">WORKSPACE</div>'
        . pageNavigation($active) . '<div class="side-bottom"><div class="live-dot"></div> Workbook library<p>Analyse attendance.<br>Plan your next move.</p><small>Private attendance information</small></div></aside>'
        . '<div class="shell"><header class="topbar"><div>Operations <span>/</span> <b>' . workspaceLabel() . ' attendance</b></div><div class="top-right">' . themeButton() . attendanceAccountControls() . '</div></header><main id="main-content" tabindex="-1">'
        . '<div class="heading"><div><div class="eyebrow">' . workspaceLabel() . ' / WORKFORCE PERFORMANCE</div><h1>' . pageEscape($title) . '</h1><p>' . pageEscape($subtitle) . '</p></div></div>';
    if ($flash) pageNotice($flash['message'], $flash['error']);
}

function pageNotice(string $message, bool $error = false): void
{
    echo '<div class="library-notice' . ($error ? ' is-error' : '') . '" role="' . ($error ? 'alert' : 'status') . '">' . pageEscape($message) . '</div>';
}

function pageEnd(): void
{
    echo '<footer><span>SummitNext / Attendance Operations</span><span>Excel files are stored on the server.</span></footer></main></div></body></html>';
}

function pageCsrf(string $token): string
{
    return workspaceField() . '<input type="hidden" name="csrf" value="' . pageEscape($token) . '">';
}

function pageAction(string $action, string $id, string $label, string $token, string $return = 'files', string $class = 'text-button'): string
{
    return '<form method="post" action="' . pageEscape(workspaceUrl('file-action.php')) . '" class="inline-form">' . pageCsrf($token)
        . '<input type="hidden" name="action" value="' . pageEscape($action) . '"><input type="hidden" name="id" value="' . pageEscape($id)
        . '"><input type="hidden" name="return" value="' . pageEscape($return) . '"><button type="submit" class="' . pageEscape($class) . '">' . pageEscape($label) . '</button></form>';
}

function pageDate(string $date): string
{
    return (new DateTimeImmutable($date))->setTimezone(new DateTimeZone('Asia/Kuala_Lumpur'))->format('d M Y, g:i a');
}

function pageBytes(int $bytes): string
{
    return $bytes < 1048576 ? number_format($bytes / 1024, 1) . ' KB' : number_format($bytes / 1048576, 1) . ' MB';
}
