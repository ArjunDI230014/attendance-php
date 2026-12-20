<?php
$loginText = static fn(string $text): string => htmlspecialchars($text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
$described = $notice === null ? '' : 'aria-describedby="login-error"';
// Decorative roster pattern: mostly present, with a few planned (p) and unplanned (u) days. It is not real data.
$roster = ['......p...', '..u.......', '.....pp...', '.......u..', '.p........', '....u.....', '........p.'];
?>
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Sign in · SummitNext Attendance</title>
    <link rel="stylesheet" href="assets/css/shared/styles.css">
    <link rel="stylesheet" href="assets/css/shared/pages.css">
    <?= themeAssets() ?>
    <link rel="stylesheet" href="assets/css/auth/login.css">
    <script type="module" src="assets/js/auth/login.mjs"></script>
</head>
<body class="login-page">
    <header class="login-brand">
        <a class="brand" href="login.php"><span class="brand-icon">s.</span><span>SummitNext<small>ATTENDANCE OPERATIONS</small></span></a>
        <div class="login-story">
            <p class="login-tagline">Every shift,<br>clearly accounted for.</p>
            <p class="login-summary">Attendance, leave and shrinkage for Marketplace and Food, in one place.</p>
            <div class="login-roster" aria-hidden="true">
                <?php foreach ($roster as $row => $days): foreach (str_split($days) as $column => $day): ?><i class="<?= ['.' => 'is-present', 'p' => 'is-planned', 'u' => 'is-unplanned'][$day] ?>" style="--step:<?= $row + $column ?>"></i><?php endforeach; endforeach ?>

            </div>
        </div>
        <p class="login-private">Private attendance information</p>
    </header>
    <main class="login-main">
        <div class="login-theme"><?= themeButton() ?></div>
        <section class="login-card" aria-labelledby="login-heading">
            <h1 id="login-heading">Sign in</h1>
            <p><?= $next === 'index.php' ? 'Use your SummitNext Attendance account.' : 'You’ll continue to the page you requested.' ?></p>
            <?php if ($notice !== null): ?>
            <div class="login-error" id="login-error" role="alert">
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="10" cy="10" r="7.5"/><path d="M10 6v4.5M10 13.6v.1"/></svg>
                <span><?= $loginText($notice) ?></span>
            </div>
            <?php endif ?>
            <?php if ($ready): ?>
            <form method="post" action="login.php" class="login-form" id="login-form">
                <input type="hidden" name="csrf" value="<?= $loginText($csrf) ?>">
                <input type="hidden" name="next" value="<?= $loginText($next) ?>">
                <div class="login-field">
                    <label for="username">Username</label>
                    <input id="username" name="username" value="<?= $loginText($username) ?>" <?= $username === '' ? 'autofocus' : '' ?> <?= $described ?> autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="255" required>
                </div>
                <div class="login-field">
                    <label for="password">Password</label>
                    <div class="password-control">
                        <input id="password" type="password" name="password" <?= $username === '' ? '' : 'autofocus' ?> <?= $described ?> autocomplete="current-password" required>
                        <button type="button" id="password-toggle" aria-controls="password" aria-label="Show password" hidden>Show</button>
                    </div>
                    <p class="login-caps" id="caps-lock" role="status"></p>
                </div>
                <button class="button primary" id="login-submit" type="submit">Sign in</button>
            </form>
            <p class="login-help">Forgot your password? Ask an attendance Admin to set a new one.</p>
            <?php endif ?>
        </section>
    </main>
</body>
</html>
