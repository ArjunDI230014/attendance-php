import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {projectRoot} from '../tests/helpers/paths.mjs';

const JSZip = createRequire(import.meta.url)('../app/public/assets/vendor/jszip.min.js');
const {version} = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'));
const laragon = process.argv.includes('--laragon');
const foodReportOption = process.argv.indexOf('--food-report');
const prefix = 'SummitNext-Attendance/';
const storageRule = 'app/storage/.htaccess';
const appDirectories = ['app/public', 'app/includes', 'app/views'];
const directories = laragon ? appDirectories : [...appDirectories, 'docs', 'scripts', 'tests'];
const rootFiles = laragon ? [storageRule] : [
    'README.md', 'package.json', '.gitignore', '.ignore', 'Open Dashboard.url',
    'app/.htaccess', storageRule, 'deploy/apache/snt-attendance.conf',
];

function walk(directory) {
    return fs.readdirSync(directory, {withFileTypes: true})
        .sort((left, right) => left.name.localeCompare(right.name))
        .flatMap(entry => {
            const location = path.join(directory, entry.name);
            return entry.isDirectory() ? walk(location) : [location];
        });
}

const files = [
    ...rootFiles.map(name => path.join(projectRoot, name)),
    ...directories.flatMap(name => walk(path.join(projectRoot, name))),
];
const zip = new JSZip();
const manifest = [];
for (const file of files) {
    const relative = path.relative(projectRoot, file).split(path.sep).join('/');
    if (relative.startsWith('scripts/maintenance/')) continue;
    const name = laragon ? relative.slice('app/'.length) : relative;
    const bytes = fs.readFileSync(file);
    zip.file(prefix + name, bytes);
    if (!laragon) {
        manifest.push({path: name, bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex')});
    }
}
if (laragon) {
    zip.file(prefix + '.htaccess', 'Require all denied\n');
} else {
    zip.file(prefix + 'HANDOVER-MANIFEST.json', JSON.stringify({
        version,
        createdAt: new Date().toISOString(),
        excluded: ['staff workbooks and runtime indexes', 'backups', 'archived versions', 'previous releases'],
        files: manifest,
    }, null, 2));
}
if (foodReportOption !== -1) {
    const inputPath = process.argv[foodReportOption + 1];
    if (!laragon || !inputPath || inputPath.startsWith('--')) {
        throw new Error('Use --laragon --food-report <path to Food shrinkage-report.json>.');
    }
    const {workbookId, source, team, days} = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
    if (typeof workbookId !== 'string' || !/^[a-f0-9]{32}$/.test(workbookId)
        || typeof source !== 'string' || typeof team !== 'string' || !Array.isArray(days) || !days.length) {
        throw new Error('Invalid Food shrinkage report.');
    }
    const totals = days.map(({date, scheduled, planned, unplanned, other}) => {
        if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)
            || ![scheduled, planned, unplanned, other].every(value => Number.isFinite(value) && value >= 0)) {
            throw new Error('Invalid Food shrinkage report day.');
        }
        return {date, scheduled, planned, unplanned, other};
    });
    const worksheetSha256 = execFileSync(process.env.PHP_BINARY || 'php', ['-r',
        'require $argv[1]; require $argv[2]; echo attendanceWorksheetHash(readAttendanceWorkbook($argv[3], ""));',
        path.join(projectRoot, 'app/includes/core/workbook-reader.php'),
        path.join(projectRoot, 'app/includes/core/shrinkage-report.php'),
        path.resolve(path.dirname(inputPath), workbookId + '.xlsx'),
    ], {encoding: 'utf8', windowsHide: true}).trim();
    if (!/^[a-f0-9]{64}$/.test(worksheetSha256)) throw new Error('Could not fingerprint the Food attendance worksheet.');
    const report = JSON.stringify({worksheetSha256, source, team, days: totals});
    if (Buffer.byteLength(report) > 65536) throw new Error('The Food shrinkage report is too large.');
    zip.file(prefix + 'includes/reports/food-shrinkage.json', report);
}

const bytes = await zip.generateAsync({type: 'nodebuffer', compression: 'DEFLATE'});
const verified = await JSZip.loadAsync(bytes);
const appPrefix = prefix + (laragon ? '' : 'app/');
const storagePrefix = appPrefix + 'storage/';
const forbidden = Object.values(verified.files).filter(entry =>
    /\.(xlsx|xls|csv|pem|key|htpasswd)$/i.test(entry.name) ||
    /\/(archive|backups|releases)\//.test(entry.name) ||
    (!entry.dir && entry.name.startsWith(storagePrefix) && entry.name !== storagePrefix + '.htaccess')
);
if (forbidden.length) {
    throw new Error('The package contains private or runtime files: ' + forbidden.map(entry => entry.name).join(', '));
}
for (const required of ['public/index.php', 'public/login.php', 'public/workspaces.php', 'public/accounts.php', 'public/.htaccess', 'includes/core/accounts.php',
    'includes/core/workspace.php', 'views/home.php', 'storage/.htaccess']) {
    if (!verified.file(appPrefix + required)) throw new Error('Missing application file: ' + required);
}

const directory = path.join(projectRoot, 'releases');
fs.mkdirSync(directory, {recursive: true});
const suffix = foodReportOption !== -1 ? 'Laragon-Food-Report-' : laragon ? 'Laragon-' : '';
const name = `SummitNext-Attendance-${suffix}${version}.zip`;
const target = path.join(directory, name);
fs.writeFileSync(target, bytes);
const hash = crypto.createHash('sha256').update(bytes).digest('hex');
fs.writeFileSync(target + '.sha256', `${hash}  ${name}\n`);
console.log(`Created releases/${name} for ${laragon ? 'direct extraction into the Laragon apps directory' : 'source handover'}.`);
