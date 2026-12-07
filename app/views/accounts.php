<?php
function accountText(string $text): string
{
    return htmlspecialchars($text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function accountAccessFields(string $role, array $workspaces): void
{
    ?>
    <label>Role
        <select name="role" required>
            <?php foreach (ATTENDANCE_ROLES as $key => $label): ?>
            <option value="<?= $key ?>" <?= $key === $role ? 'selected' : '' ?>><?= $label ?></option>
            <?php endforeach ?>
        </select>
    </label>
    <fieldset class="account-workspaces">
        <legend>Workspace access</legend>
        <?php foreach (ATTENDANCE_WORKSPACES as $key => $label): ?>
        <label><input type="checkbox" name="workspaces[]" value="<?= $key ?>" <?= in_array($key, $workspaces, true) ? 'checked' : '' ?>> <?= $label ?></label>
        <?php endforeach ?>
        <p>Admins have access to both workspaces.</p>
    </fieldset>
    <?php
}
?>
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Accounts · SummitNext Attendance</title>
    <link rel="stylesheet" href="assets/css/shared/styles.css">
    <link rel="stylesheet" href="assets/css/shared/pages.css">
    <link rel="stylesheet" href="assets/css/auth/accounts.css">
    <?= themeAssets() ?>
</head>
<body class="workspace-home">
    <header class="workspace-home-header">
        <a class="brand" href="index.php"><span class="brand-icon">s.</span><span>SummitNext<small>ATTENDANCE OPERATIONS</small></span></a>
        <div class="theme-header-actions"><?= themeButton() ?><?= attendanceAccountControls(false) ?></div>
    </header>
    <main class="account-main">
        <div class="account-heading">
            <div><h1>Accounts</h1><p>Create users and assign access to Food and Marketplace.</p></div>
            <a class="button secondary" href="workspaces.php">Back to workspaces</a>
        </div>
        <?php if ($error !== null): ?><div class="account-notice is-error" role="alert"><?= accountText($error) ?></div><?php endif ?>
        <?php if ($notice !== null): ?><div class="account-notice" role="status"><?= accountText($notice) ?></div><?php endif ?>
        <div class="account-grid">
            <section class="panel account-panel" aria-labelledby="create-account">
                <h2 id="create-account">Create account</h2>
                <p>Admins manage accounts, Editors manage workbooks, and Viewers have read-only access.</p>
                <form class="account-form" method="post" action="accounts.php">
                    <input type="hidden" name="csrf" value="<?= accountText($csrf) ?>">
                    <input type="hidden" name="action" value="create">
                    <label>Username
                        <input name="username" value="<?= accountText($createAccount['username']) ?>" autocomplete="off" autocapitalize="none" spellcheck="false" minlength="3" maxlength="64" <?= $usernameError === null ? '' : 'aria-invalid="true" aria-describedby="username-error" autofocus' ?> required>
                        <?php if ($usernameError !== null): ?><span class="account-field-error" id="username-error" role="alert"><?= accountText($usernameError) ?></span><?php endif ?>
                    </label>
                    <?php accountAccessFields($createAccount['role'], $createAccount['workspaces']); ?>
                    <label>Password
                        <input type="password" name="password" autocomplete="new-password" aria-describedby="account-password-note" minlength="12" required>
                    </label>
                    <p id="account-password-note">Use at least 12 characters. The user signs in with this password.</p>
                    <button class="button primary" type="submit">Create account</button>
                </form>
            </section>
            <section class="panel account-panel" aria-labelledby="manage-accounts">
                <h2 id="manage-accounts">Manage accounts</h2>
                <p>Select an account to change its role, workspaces, status or password.</p>
                <div class="account-list">
                <?php foreach ($accounts as $username => $account): ?>
                    <details class="account-record">
                        <summary>
                            <strong><?= accountText((string) $username) ?></strong>
                            <span><?= ATTENDANCE_ROLES[$account['role']] ?><?= $account['enabled'] ? '' : ' · Disabled' ?></span>
                        </summary>
                        <form class="account-form" method="post" action="accounts.php">
                            <input type="hidden" name="csrf" value="<?= accountText($csrf) ?>">
                            <input type="hidden" name="action" value="update">
                            <input type="hidden" name="username" value="<?= accountText((string) $username) ?>">
                            <?php accountAccessFields($account['role'], $account['workspaces']); ?>
                            <label>Status
                                <select name="status">
                                    <option value="active" <?= $account['enabled'] ? 'selected' : '' ?>>Active</option>
                                    <option value="disabled" <?= !$account['enabled'] ? 'selected' : '' ?>>Disabled</option>
                                </select>
                            </label>
                            <label>New password
                                <input type="password" name="password" autocomplete="new-password" minlength="12">
                            </label>
                            <p>Leave the password field blank to keep the current password.</p>
                            <button class="button primary" type="submit">Save changes</button>
                        </form>
                    </details>
                <?php endforeach ?>
                </div>
            </section>
        </div>
    </main>
</body>
</html>
