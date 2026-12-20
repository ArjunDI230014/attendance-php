<?php
const ACCOUNT_ROLE_NOTES = [
    'admin' => 'Manages accounts and every workbook in both workspaces.',
    'editor' => 'Uploads, selects, renames and archives workbooks.',
    'viewer' => 'Sees attendance and workbook lists. Cannot change anything.',
];

function accountText(string $text): string
{
    return htmlspecialchars($text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function accountAccessFields(array $values): void
{
    ?>
    <fieldset class="account-roles">
        <legend>Role</legend>
        <?php foreach (ATTENDANCE_ROLES as $key => $label): ?>
        <label class="account-choice"><input type="radio" name="role" value="<?= $key ?>" <?= $key === $values['role'] ? 'checked' : '' ?> required><span><strong><?= $label ?></strong><small><?= ACCOUNT_ROLE_NOTES[$key] ?></small></span></label>
        <?php endforeach ?>
        <p class="account-hint" data-own-account hidden>Ask another Admin to change your role or disable your account.</p>
    </fieldset>
    <fieldset class="account-workspaces">
        <legend>Workspace access</legend>
        <div>
            <?php foreach (ATTENDANCE_WORKSPACES as $key => $label): ?>
            <label class="account-choice"><input type="checkbox" name="workspaces[]" value="<?= $key ?>" <?= in_array($key, $values['workspaces'], true) ? 'checked' : '' ?>><span><strong><?= $label ?></strong></span></label>
            <?php endforeach ?>
        </div>
        <p class="account-hint">Choose at least one. Admins always have both.</p>
    </fieldset>
    <?php
}

function accountPasswordField(string $id, string $label, string $hint, bool $required): void
{
    ?>
    <div class="account-field">
        <label for="<?= $id ?>"><?= $label ?></label>
        <div class="password-control">
            <input id="<?= $id ?>" type="password" name="password" autocomplete="new-password" minlength="12" maxlength="72" aria-describedby="<?= $id ?>-note" <?= $required ? 'required' : '' ?>>
            <button type="button" data-password-toggle aria-controls="<?= $id ?>" aria-label="Show password" hidden>Show</button>
        </div>
        <div class="account-password-tools" hidden>
            <button type="button" class="text-button" data-password-generate>Generate password</button>
            <button type="button" class="text-button" data-password-copy hidden>Copy</button>
            <span role="status" data-password-status></span>
        </div>
        <p class="account-hint" id="<?= $id ?>-note"><?= $hint ?></p>
    </div>
    <?php
}

$blank = ['mode' => '', 'username' => '', 'role' => 'viewer', 'workspaces' => [], 'status' => 'active'];
$create = ($form['mode'] ?? '') === 'create' ? $form : $blank;
$edit = ($form['mode'] ?? '') === 'update' ? $form : $blank;
$creating = $create['mode'] !== '';
$editing = $edit['mode'] !== '';
$enabledCount = count(array_filter($accounts, static fn(array $account): bool => $account['enabled']));
$adminCount = count(array_filter($accounts, static fn(array $account): bool => $account['enabled'] && $account['role'] === 'admin'));
?>
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Accounts · SummitNext Attendance</title>
    <link rel="stylesheet" href="assets/css/shared/styles.css">
    <link rel="stylesheet" href="assets/css/shared/pages.css">
    <link rel="stylesheet" href="assets/css/files/file-library.css">
    <?= themeAssets() ?>
    <link rel="stylesheet" href="assets/css/auth/accounts.css">
    <script type="module" src="assets/js/auth/accounts.mjs"></script>
</head>
<body class="workspace-home">
    <a class="skip-link" href="#main-content">Skip to content</a>
    <header class="workspace-home-header">
        <a class="brand" href="index.php"><span class="brand-icon">s.</span><span>SummitNext<small>ATTENDANCE OPERATIONS</small></span></a>
        <div class="theme-header-actions"><?= themeButton() ?><?= attendanceAccountControls(false) ?></div>
    </header>
    <main class="account-main" id="main-content" tabindex="-1">
        <a class="account-back" href="index.php"><span aria-hidden="true">←</span> Back to dashboard</a>
        <div class="account-heading">
            <div><h1>Accounts</h1><p>Control who can sign in, what they can do and which workspaces they see.</p></div>
            <div class="account-heading-actions">
                <a class="button secondary" href="#account-guide" data-open-guide>Guide</a>
                <a class="button primary" href="accounts.php?create=1" data-account-create>+ Create account</a>
            </div>
        </div>
        <?php if ($error !== null && $form === null): ?><div class="library-notice is-error" role="alert"><?= accountText($error) ?></div><?php endif ?>
        <?php if ($notice !== null): ?><div class="library-notice account-saved" role="status"><?= accountText($notice) ?></div><?php endif ?>

        <section class="panel" aria-labelledby="manage-accounts">
            <div class="account-toolbar">
                <div><h2 id="manage-accounts">Users</h2><p id="account-count"><?= count($accounts) ?> <?= count($accounts) === 1 ? 'account' : 'accounts' ?> · <?= $enabledCount ?> active · <?= $adminCount ?> active <?= $adminCount === 1 ? 'Admin' : 'Admins' ?></p></div>
                <div class="account-filters" id="account-filters" hidden>
                    <label class="search"><svg class="search-icon" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="8.5" cy="8.5" r="5"/><path d="m12.2 12.2 4 4"/></svg><input id="account-search" type="search" placeholder="Search username" aria-label="Search accounts" aria-keyshortcuts="/"><kbd aria-hidden="true">/</kbd></label>
                    <select id="account-role-filter" aria-label="Filter by role"><option value="">All roles</option><?php foreach (ATTENDANCE_ROLES as $key => $label): ?><option value="<?= $key ?>"><?= $label ?></option><?php endforeach ?></select>
                    <select id="account-status-filter" aria-label="Filter by status"><option value="">All statuses</option><option value="active">Active</option><option value="disabled">Disabled</option></select>
                </div>
            </div>
            <table class="account-table">
                <thead><tr><th>User</th><th>Role</th><th>Workspaces</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead>
                <tbody>
                <?php foreach ($accounts as $name => $account):
                    $name = (string) $name;
                    $status = $account['enabled'] ? 'active' : 'disabled';
                    $access = $account['role'] === 'admin' ? array_keys(ATTENDANCE_WORKSPACES)
                        : array_intersect(array_keys(ATTENDANCE_WORKSPACES), $account['workspaces']);
                ?>
                    <tr data-account="<?= accountText($name) ?>" data-role="<?= $account['role'] ?>" data-status="<?= $status ?>" data-workspaces="<?= accountText(implode(' ', $account['workspaces'])) ?>"<?= $name === $admin['username'] ? ' data-own' : '' ?>>
                        <td><div class="account-user"><span class="account-avatar" aria-hidden="true"><?= accountText(mb_strtoupper(mb_substr($name, 0, 1))) ?></span><strong><?= accountText($name) ?></strong><?php if ($name === $admin['username']): ?><span class="pill neutral">You</span><?php endif ?></div></td>
                        <td data-label="Role"><span class="account-role is-<?= $account['role'] ?>"><?= ATTENDANCE_ROLES[$account['role']] ?></span></td>
                        <td data-label="Workspaces"><?= accountText(implode(', ', array_map(static fn(string $key): string => ATTENDANCE_WORKSPACES[$key], $access)) ?: 'None') ?></td>
                        <td data-label="Status"><span class="account-status is-<?= $status ?>"><?= ucfirst($status) ?></span></td>
                        <td class="account-action"><a class="button secondary" href="accounts.php?<?= accountText(http_build_query(['edit' => $name])) ?>" data-account-edit aria-label="Edit <?= accountText($name) ?>">Edit</a></td>
                    </tr>
                <?php endforeach ?>
                </tbody>
            </table>
            <div class="empty" id="account-empty" hidden><p>No accounts match your search.</p><button type="button" class="button secondary" id="account-filter-reset">Clear search and filters</button></div>
        </section>

        <details class="panel account-guide" id="account-guide">
            <summary><span><strong>Guide to accounts</strong><small>Roles, workspace access and common tasks</small></span></summary>
            <h3>What each role can do</h3>
            <div class="table-wrap">
                <table class="account-permissions">
                    <thead><tr><th scope="col">Action</th><th scope="col">Admin</th><th scope="col">Editor</th><th scope="col">Viewer</th></tr></thead>
                    <tbody>
                    <?php foreach ([
                        'View attendance, staff records and workbook lists' => [1, 1, 1],
                        'Export staff and leave CSV files' => [1, 1, 0],
                        'Upload, download, rename, archive and restore workbooks' => [1, 1, 0],
                        'Choose which workbook the dashboard shows' => [1, 1, 0],
                        'Permanently delete archived workbooks' => [1, 0, 0],
                        'Create and manage accounts' => [1, 0, 0],
                    ] as $task => $allowed): ?>
                        <tr><th scope="row"><?= $task ?></th><?php foreach ($allowed as $yes): ?><td class="<?= $yes ? 'is-yes' : 'is-no' ?>"><?= $yes ? 'Yes' : 'No' ?></td><?php endforeach ?></tr>
                    <?php endforeach ?>
                    </tbody>
                </table>
            </div>
            <div class="account-guide-grid">
                <section><h3>Workspace access</h3><p>Marketplace and Food keep separate workbooks and attendance. Editors and Viewers only see the workspaces you choose. Admins always see both.</p></section>
                <section><h3>Add someone</h3><ol><li>Select <b>Create account</b> and enter a username.</li><li>Choose a role and at least one workspace.</li><li>Generate a password, copy it and share it privately.</li></ol></section>
                <section><h3>Reset a forgotten password</h3><ol><li>Select <b>Edit</b> beside the user.</li><li>Enter or generate a new password.</li><li>Save, then share it privately. Their old password stops working and they are signed out.</li></ol></section>
                <section><h3>When someone leaves</h3><p>Edit the account and set it to <b>Disabled</b>. They are signed out and cannot sign in again. You can turn the account back on later. Accounts cannot be deleted.</p></section>
                <section><h3>Good habits</h3><ul><li>Give each person their own account.</li><li>Use Viewer unless they need to manage workbooks.</li><li>Keep two active Admins, so one can help if the other is locked out.</li></ul></section>
                <section><h3>Sign-in problems</h3><p>Usernames ignore capital letters, but passwords do not. After 10 failed attempts, sign-in pauses for up to 5 minutes for that network address.</p></section>
            </div>
        </details>
    </main>

    <dialog id="account-create" class="account-dialog" aria-labelledby="create-account" <?= $creating ? 'open' : '' ?>>
        <form class="account-form" method="post" action="accounts.php">
            <div class="dialog-head"><h2 id="create-account">Create account</h2><a class="icon-button" href="accounts.php" data-account-close aria-label="Close"></a></div>
            <?php if ($creating && $error !== null): ?><div class="library-notice is-error" role="alert"><?= accountText($error) ?></div><?php endif ?>
            <input type="hidden" name="csrf" value="<?= accountText($csrf) ?>">
            <input type="hidden" name="action" value="create">
            <div class="account-field">
                <label for="create-username">Username</label>
                <input id="create-username" name="username" value="<?= accountText($create['username']) ?>" autocomplete="off" autocapitalize="none" spellcheck="false" minlength="3" maxlength="64" <?= $usernameError === null ? 'aria-describedby="create-username-note"' : 'aria-invalid="true" aria-describedby="username-error" autofocus' ?> required>
                <?php if ($usernameError !== null): ?><span class="account-field-error" id="username-error" role="alert"><?= accountText($usernameError) ?></span><?php endif ?>
                <p class="account-hint" id="create-username-note">3–64 characters: letters, numbers, dots, underscores, @ or hyphens. It cannot be changed later.</p>
            </div>
            <?php accountAccessFields($create); ?>
            <?php accountPasswordField('create-password', 'Password', 'At least 12 characters. Copy it now, because it cannot be viewed after saving.', true); ?>
            <div class="library-dialog-actions"><a class="button secondary" href="accounts.php" data-account-close>Cancel</a><button class="button primary" type="submit">Create account</button></div>
        </form>
    </dialog>

    <dialog id="account-edit" class="account-dialog" aria-labelledby="edit-account" <?= $editing ? 'open' : '' ?><?= $editing && $edit['username'] === $admin['username'] ? ' data-own' : '' ?>>
        <form class="account-form" method="post" action="accounts.php">
            <div class="dialog-head"><div><h2 id="edit-account">Edit account</h2><p id="edit-username"><?= accountText($edit['username']) ?></p></div><a class="icon-button" href="accounts.php" data-account-close aria-label="Close"></a></div>
            <?php if ($editing && $error !== null): ?><div class="library-notice is-error" role="alert"><?= accountText($error) ?></div><?php endif ?>
            <input type="hidden" name="csrf" value="<?= accountText($csrf) ?>">
            <input type="hidden" name="action" value="update">
            <input type="hidden" name="username" value="<?= accountText($edit['username']) ?>">
            <?php accountAccessFields($edit); ?>
            <fieldset class="account-statuses">
                <legend>Status</legend>
                <div>
                    <?php foreach (['active' => ['Active', 'Can sign in.'], 'disabled' => ['Disabled', 'Signed out and blocked.']] as $key => [$label, $note]): ?>
                    <label class="account-choice"><input type="radio" name="status" value="<?= $key ?>" <?= $key === $edit['status'] ? 'checked' : '' ?> required><span><strong><?= $label ?></strong><small><?= $note ?></small></span></label>
                    <?php endforeach ?>
                </div>
            </fieldset>
            <?php accountPasswordField('edit-password', 'New password (optional)', 'Leave blank to keep the current password. A new password signs the user out on other devices.', false); ?>
            <div class="library-dialog-actions"><a class="button secondary" href="accounts.php" data-account-close>Cancel</a><button class="button primary" type="submit">Save changes</button></div>
        </form>
    </dialog>
</body>
</html>
