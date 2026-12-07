<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Sign in · SummitNext Attendance</title>
    <link rel="stylesheet" href="assets/css/shared/styles.css">
    <link rel="stylesheet" href="assets/css/shared/pages.css">
    <link rel="stylesheet" href="assets/css/auth/login.css">
    <?= themeAssets() ?>
</head>
<body class="workspace-home login-page">
    <header class="workspace-home-header">
        <a class="brand" href="login.php"><span class="brand-icon">s.</span><span>SummitNext<small>ATTENDANCE OPERATIONS</small></span></a>
        <div class="theme-header-actions"><?= themeButton() ?></div>
    </header>
    <main class="login-main">
        <section class="login-card" aria-labelledby="login-heading">
            <h1 id="login-heading">Sign in</h1>
            <p>Use your SummitNext Attendance account.</p>
            <?php if ($notice !== null): ?>
            <div class="login-error" role="alert"><?= htmlspecialchars($notice, ENT_QUOTES, 'UTF-8') ?></div>
            <?php endif ?>
            <?php if ($ready): ?>
            <form method="post" action="login.php" class="login-form">
                <input type="hidden" name="csrf" value="<?= htmlspecialchars($csrf, ENT_QUOTES, 'UTF-8') ?>">
                <input type="hidden" name="next" value="<?= htmlspecialchars($next, ENT_QUOTES, 'UTF-8') ?>">
                <label for="username">Username
                    <input id="username" name="username" value="<?= htmlspecialchars($username, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') ?>" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="255" required>
                </label>
                <label for="password">Password
                    <input id="password" type="password" name="password" autocomplete="current-password" required>
                </label>
                <button class="button primary" type="submit">Sign in</button>
            </form>
            <?php endif ?>
        </section>
    </main>
</body>
</html>
