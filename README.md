# SummitNext Attendance

PHP attendance application with independent **Marketplace** and **Food** workspaces. Apache serves the site from `app/public/` with `index.php` as its entry point.

[Deploy to snt-attendance.duckdns.org with Laragon](docs/DEPLOYMENT.md). For a local XAMPP install, open [the local dashboard](http://localhost/attendance_php/) or double-click **Open Dashboard.url** after starting Apache.

**Browse [the directory guide](docs/DIRECTORY.md).** Start with [the handover guide](docs/HANDOVER.md), or use [the file map](docs/FILE-MAP.md) to find the code for a feature.

## Project layout

| Folder | Contents |
| --- | --- |
| `app/public/` | PHP pages and APIs, browser assets and public Apache/PHP settings |
| `app/includes/` | Shared PHP logic, storage and page controllers |
| `app/views/` | HTML/PHP templates |
| `app/storage/` | Private runtime storage for workbook files, indexes and selections |
| `deploy/apache/` | Laragon HTTPS and win-acme virtual host configuration |
| `scripts/` | Checks, installation, packaging and demo preview |
| `tests/` | Unit and PHP integration tests |
| `docs/` | Handover, feature behavior, file map and storage reference |
| `releases/` | Generated handover ZIP and checksum |
| `backups/local/` | Preserved installation and source backups |
| `archive/previous-version/` | Older dashboards, reports, snapshots and tools |

## Check or update the local application

Run these commands from the project folder.

```powershell
node scripts/check.mjs --all
& '.\scripts\Install Attendance PHP.ps1'
```

The installer copies `app/` to `C:\xampp\htdocs\attendance_php`, verifies the files, and preserves stored workbooks and selections. Make future code changes in `app/` and run the installer to apply them.

## Prepare a handover

```powershell
node scripts/build-release.mjs
```

The ZIP in `releases/` contains the application, Laragon config, installer, documentation, tests and a file manifest. Transfer existing workbooks and selections separately using the [data storage guide](docs/DATA-STORAGE.md).

No dependency installation is required. PHP runs the app; Node.js is used for development checks, preview and packaging. Requirements and recovery instructions are in the handover guide.

## Original project files

This is the original **attendance php** Git working folder. Its former loose files are preserved in `archive/previous-version/original-flat-layout-20261122-135236`, with an `ORIGINAL-FILES.json` checksum manifest. Git history remains in the root `.git` folder.
