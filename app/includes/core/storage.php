<?php
declare(strict_types=1);

/** The caller holds the lock for this file's store. */
function attendanceSaveJson(string $path, array $value): void
{
    attendanceSaveFile($path, json_encode($value, JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE));
}

/** The caller holds the lock for this file's store. */
function attendanceSaveFile(string $path, string $bytes): void
{
    $temporary = $path . '.tmp';
    try {
        if (@file_put_contents($temporary, $bytes) !== strlen($bytes) || !@rename($temporary, $path)) {
            throw new RuntimeException('Could not save ' . basename($path) . '.');
        }
    } finally {
        if (is_file($temporary)) {
            @unlink($temporary);
        }
    }
}
