<?php
declare(strict_types=1);

require_once __DIR__ . '/storage.php';
require_once __DIR__ . '/workspace.php';

const ATTENDANCE_ROLES = ['admin' => 'Admin', 'editor' => 'Editor', 'viewer' => 'Viewer'];

final class AttendanceAccountAccessDenied extends RuntimeException
{
}

final class AttendanceUsernameTaken extends InvalidArgumentException
{
}

function attendanceAccountStore(): string
{
    return dirname(__DIR__, 2) . '/storage/accounts.json';
}

function attendanceMatchingUsernames(array $accounts, string $username): array
{
    $folded = mb_convert_case($username, MB_CASE_FOLD, 'UTF-8');
    return array_filter($accounts, static fn($name): bool =>
        mb_convert_case((string) $name, MB_CASE_FOLD, 'UTF-8') === $folded,
        ARRAY_FILTER_USE_KEY
    );
}

function attendanceLoginName(array $accounts, string $username): ?string
{
    if ($accounts[$username]['enabled'] ?? false) return $username;

    $matches = array_filter(attendanceMatchingUsernames($accounts, $username),
        static fn(array $account): bool => $account['enabled']);

    // Legacy accounts that differ only by case retain their exact sign-ins.
    return count($matches) === 1 ? (string) array_key_first($matches) : null;
}

function attendanceLegacyAccounts(): array
{
    $path = getenv('ATTENDANCE_AUTH_FILE');
    if (!is_string($path) || $path === '') {
        $local = dirname(__DIR__, 2) . '/storage/accounts.htpasswd';
        $path = is_file($local) ? $local : 'C:/laragon/etc/snt-attendance.htpasswd';
    }
    $records = @file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($records === false) {
        throw new RuntimeException('Unable to read the attendance account file.');
    }
    $accounts = [];
    foreach ($records as $record) {
        [$name, $hash] = array_pad(explode(':', $record, 2), 2, '');
        if ($name === '' || str_starts_with($name, '#') || password_get_info($hash)['algoName'] !== 'bcrypt') {
            continue;
        }
        $accounts[$name] ??= [
            'hash' => $hash,
            'role' => 'editor',
            'workspaces' => array_keys(ATTENDANCE_WORKSPACES),
            'enabled' => true,
            'legacyBrowser' => false,
        ];
    }
    $admin = getenv('ATTENDANCE_BOOTSTRAP_ADMIN');
    if ($admin === false || $admin === '') {
        $admin = count($accounts) === 1 ? (string) array_key_first($accounts) : attendanceLoginName($accounts, 'operator');
    } else {
        $admin = attendanceLoginName($accounts, $admin);
    }
    if ($admin === null || !isset($accounts[$admin])) {
        throw new RuntimeException('Set ATTENDANCE_BOOTSTRAP_ADMIN to an existing bcrypt account.');
    }
    $accounts[$admin]['role'] = 'admin';
    $accounts[$admin]['legacyBrowser'] = true;
    return $accounts;
}

function attendanceAccounts(): array
{
    $path = attendanceAccountStore();
    if (!is_file($path)) return attendanceLegacyAccounts();

    $encoded = @file_get_contents($path);
    if ($encoded === false) throw new RuntimeException('Unable to read the attendance account store.');
    $accounts = json_decode($encoded, true, 512, JSON_THROW_ON_ERROR);
    if (!is_array($accounts) || $accounts === []) throw new RuntimeException('Invalid attendance account store.');
    foreach ($accounts as $account) {
        if (!is_array($account) || !is_string($account['hash'] ?? null)
            || password_get_info($account['hash'])['algoName'] !== 'bcrypt'
            || !is_string($account['role'] ?? null) || !isset(ATTENDANCE_ROLES[$account['role']])
            || !is_array($account['workspaces'] ?? null) || !is_bool($account['enabled'] ?? null)
            || !is_bool($account['legacyBrowser'] ?? null)) {
            throw new RuntimeException('Invalid attendance account record.');
        }
        foreach ($account['workspaces'] as $workspace) {
            if (!is_string($workspace) || !isset(ATTENDANCE_WORKSPACES[$workspace])) {
                throw new RuntimeException('Invalid attendance account workspace.');
            }
        }
    }
    return $accounts;
}

function attendanceUpdateAccounts(callable $update): array
{
    $path = attendanceAccountStore();
    $lock = @fopen(dirname($path) . '/accounts.lock', 'c');
    if ($lock === false) throw new RuntimeException('Unable to open the attendance account store lock.');
    try {
        if (!flock($lock, LOCK_EX)) throw new RuntimeException('Unable to lock the attendance account store.');
        clearstatcache(true, $path);
        $accounts = $update(attendanceAccounts());
        attendanceSaveJson($path, $accounts);
        return $accounts;
    } finally {
        fclose($lock);
    }
}

function attendanceVerifyAccount(array $accounts, string $username, string $fingerprint): ?array
{
    $account = $accounts[$username] ?? null;
    if ($account === null || !$account['enabled'] || !hash_equals($fingerprint, hash('sha256', $account['hash']))) {
        return null;
    }
    return ['username' => $username] + $account;
}

function attendanceImportAccounts(string $username, string $fingerprint): void
{
    if (is_file(attendanceAccountStore())) return;
    attendanceUpdateAccounts(static function (array $accounts) use ($username, $fingerprint): array {
        if (attendanceVerifyAccount($accounts, $username, $fingerprint) === null) {
            throw new AttendanceAccountAccessDenied('The account changed during sign-in.');
        }
        return $accounts;
    });
}

function attendanceSaveAccount(string $actor, string $fingerprint, array $values): array
{
    $editing = ($values['action'] ?? null) === 'update';
    if (!$editing && ($values['action'] ?? null) !== 'create') {
        throw new InvalidArgumentException('Choose an account action.');
    }

    $username = is_string($values['username'] ?? null) ? trim($values['username']) : '';
    if (!$editing && !preg_match('/\A[a-zA-Z0-9][a-zA-Z0-9._@-]{2,63}\z/', $username)) {
        throw new InvalidArgumentException('Use a username of 3–64 characters with letters, numbers, dots, underscores, @ or hyphens.');
    }
    $role = $values['role'] ?? null;
    if (!is_string($role) || !isset(ATTENDANCE_ROLES[$role])) {
        throw new InvalidArgumentException('Choose a valid role.');
    }
    $workspaces = $values['workspaces'] ?? [];
    if (!is_array($workspaces)) {
        throw new InvalidArgumentException('Choose valid workspaces.');
    }
    foreach ($workspaces as $workspace) {
        if (!is_string($workspace) || !isset(ATTENDANCE_WORKSPACES[$workspace])) {
            throw new InvalidArgumentException('Choose valid workspaces.');
        }
    }
    $workspaces = $role === 'admin' ? array_keys(ATTENDANCE_WORKSPACES) : array_values(array_unique($workspaces));
    if ($workspaces === []) throw new InvalidArgumentException('Choose at least one workspace.');

    $status = $editing ? ($values['status'] ?? null) : 'active';
    if (!in_array($status, ['active', 'disabled'], true)) {
        throw new InvalidArgumentException('Choose a valid account status.');
    }
    $enabled = $status === 'active';
    $password = $values['password'] ?? '';
    if (!is_string($password) || ((!$editing || $password !== '')
        && (mb_strlen($password, 'UTF-8') < 12 || strlen($password) > 72 || str_contains($password, "\0")))) {
        throw new InvalidArgumentException('Use a password of at least 12 characters and at most 72 bytes.');
    }

    $accounts = attendanceUpdateAccounts(function (array $accounts) use ($actor, $fingerprint, $username, $role, $workspaces, $enabled, $password, $editing): array {
        $admin = attendanceVerifyAccount($accounts, $actor, $fingerprint);
        if ($admin === null || $admin['role'] !== 'admin') {
            throw new AttendanceAccountAccessDenied('Only an active Admin can manage accounts.');
        }
        $existing = $accounts[$username] ?? null;
        if ($editing && $existing === null) throw new InvalidArgumentException('That account no longer exists.');
        if (!$editing && attendanceMatchingUsernames($accounts, $username) !== []) {
            throw new AttendanceUsernameTaken('This username has been taken.');
        }
        if ($username === $actor && (!$enabled || $role !== 'admin')) {
            throw new InvalidArgumentException('Ask another Admin to change your role or disable your account.');
        }
        $accounts[$username] = [
            'hash' => $password === '' ? $existing['hash'] : password_hash($password, PASSWORD_BCRYPT),
            'role' => $role,
            'workspaces' => $workspaces,
            'enabled' => $enabled,
            'legacyBrowser' => $existing['legacyBrowser'] ?? false,
        ];
        return $accounts;
    });
    return ['username' => $username] + $accounts[$username];
}
