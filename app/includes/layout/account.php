<?php
declare(strict_types=1);

function attendanceAccountControls(bool $showAccounts = true): string
{
    $token = htmlspecialchars($_SESSION['attendance_csrf'], ENT_QUOTES, 'UTF-8');
    $accounts = $showAccounts && attendanceIsAdmin() ? '<a class="button secondary" href="accounts.php">Accounts</a>' : '';
    return $accounts . '<form method="post" action="logout.php"><input type="hidden" name="csrf" value="' . $token
        . '"><button class="button secondary" type="submit">Sign out</button></form>';
}
