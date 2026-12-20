<?php
declare(strict_types=1);

function attendanceWorksheetHash(array $workbook): string
{
    return hash('sha256', json_encode(
        [$workbook['sheet'], $workbook['headers'], $workbook['rows']],
        JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE
    ));
}

function attendanceReadShrinkageReport(string $path): ?array
{
    $json = is_file($path) ? @file_get_contents($path, false, null, 0, 65536) : false;
    $report = is_string($json) ? json_decode($json, true) : null;
    return is_string($report['source'] ?? null) && is_string($report['team'] ?? null) && is_array($report['days'] ?? null)
        ? $report : null;
}

function attendanceShrinkageReport(string $workspace, string $workbookId, array $workbook): ?array
{
    $report = attendanceReadShrinkageReport(__DIR__ . '/../../storage/' . $workspace . '/shrinkage-report.json');
    if (($report['workbookId'] ?? null) !== $workbookId) {
        $report = attendanceReadShrinkageReport(__DIR__ . '/../reports/' . $workspace . '-shrinkage.json');
        if (!isset($report['worksheetSha256']) || $report['worksheetSha256'] !== attendanceWorksheetHash($workbook)) {
            return null;
        }
    }
    return array_intersect_key($report, array_flip(['source', 'team', 'days']));
}
