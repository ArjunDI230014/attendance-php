# File map

## Public pages and endpoints

Apache serves these PHP files from `app/public/` at their original URLs.

| File | Purpose |
| --- | --- |
| `app/public/index.php` | Routes to sign-in or the current session’s dashboard |
| `app/public/workspaces.php` | Marketplace/Food workspace switcher |
| `app/public/login.php`, `app/public/logout.php` | Sign-in page and sign-out action |
| `app/public/accounts.php` | Account creation and role management for Admins |
| `app/public/overview.php` | Attendance overview |
| `app/public/people.php` | Staff attendance |
| `app/public/files.php` | Combined Excel library and upload page |
| `app/public/archive.php` | Archived workbooks |
| `app/public/file-library.php` | JSON file API and downloads |
| `app/public/file-action.php` | Form actions such as selecting, renaming and archiving |
| `app/public/edit-workbook.php` | Rename/delete fallback for browsers without dialogs |
| `app/public/upload-workbook.php` | Compatibility route to the combined Excel page |
| `app/public/upload.php` | Compatibility response for the retired upload endpoint |

## Find a change

| Change | Start here |
| --- | --- |
| Brand name, navigation, shared header/footer | `app/includes/layout/page-shell.php` |
| Marketplace/Food selection cards | `app/views/home.php` |
| Account verification, sessions and sign-in limits | `app/includes/core/auth.php` |
| Account migration, roles and private account storage | `app/includes/core/accounts.php` |
| Sign-in markup and styles | `app/views/login.php`, `app/public/assets/css/auth/login.css` |
| Accounts page, guide and dialogs | `app/views/accounts.php`, `app/public/assets/css/auth/accounts.css`, `app/public/assets/js/auth/accounts.mjs` |
| Show/Hide password button | `app/public/assets/js/auth/password-toggle.mjs` |
| Show password, Caps Lock notice and sign-in progress | `app/public/assets/js/auth/login.mjs` |
| Overview and staff HTML | `app/views/dashboard.html` |
| Dashboard page state and workbook bootstrap | `app/includes/pages/dashboard-page.php` |
| File list, archive list and popup markup | `app/includes/pages/file-page.php` |
| Upload form markup | `app/views/upload-panel.php` |
| Upload handling and selection after upload | `app/includes/pages/upload-handler.php` |
| File storage, active workbook and file operations | `app/includes/core/library-store.php` |
| Workspace validation and scoped links | `app/includes/core/workspace.php` |
| Excel parsing | `app/includes/core/workbook-reader.php` |
| Attendance formulas and normalization | `app/public/assets/js/dashboard/model.mjs` |
| Dashboard charts, filters, tables and actions | `app/public/assets/js/dashboard/app.mjs` |
| Individual staff profiles | `app/public/assets/js/dashboard/agent-details.mjs` |
| Page changes, history, stale-request cancellation | `app/public/assets/js/navigation/navigation.mjs` |
| Delayed progress indicator | `app/public/assets/js/navigation/page-loading.mjs` and `app/public/assets/css/navigation/page-loading.css` |
| Rename/Delete popup behavior | `app/public/assets/js/files/file-dialogs.mjs` |
| Automatic upload and progress/error messages | `app/public/assets/js/files/upload-form.mjs` |
| Theme button and shared theme assets | `app/includes/layout/theme.php` |
| Saved theme before first paint | `app/public/assets/js/theme/theme-init.js` |
| Circular light/dark reveal | `app/public/assets/js/theme/theme.mjs` |
| Dark palette | `app/public/assets/css/theme/theme.css` |
| Base layout and dashboard styles | `app/public/assets/css/shared/styles.css` |
| Page layout, upload panel and workspace cards | `app/public/assets/css/shared/pages.css` |
| File tables and popup styles | `app/public/assets/css/files/file-library.css` |
| Shared cards, filter labels, messages and readability styles | `app/public/assets/css/shared/components.css` |
| Search shortcut, backdrop close and automatic sorting | `app/public/assets/js/shared/page-tools.mjs` |
| Staff profile styles | `app/public/assets/css/dashboard/agent-details.css` |
| Initial page mounting | `app/public/assets/js/dashboard/dashboard-entry.mjs`, `app/public/assets/js/files/file-page-entry.mjs` |
| Deployment and old-file retirement | `scripts/Install Attendance PHP.ps1` |
| HTTPS, win-acme and document root | `deploy/apache/snt-attendance.conf` |
| Source-only handover ZIP | `scripts/build-release.mjs` |

`app/public/assets/vendor/` contains bundled JSZip and its license. The package builder and synthetic-workbook tests use it.

## Search

From the project root:

```powershell
rg -n 'initializeDashboard' app tests
rg -n 'librarySelect|selected-workbook' app/includes tests
rg -n 'workspace' app/includes app/public/assets/js
```

The root `.ignore` keeps archives, backups, generated releases and the minified vendor bundle out of default text searches. Open those folders directly when researching historical work.
