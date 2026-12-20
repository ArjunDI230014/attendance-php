# Data storage

## Live files

The default installed data directory is `C:\laragon\apps\SummitNext-Attendance\storage` on Laragon or `C:\xampp\htdocs\attendance_php\storage` on XAMPP.

```text
storage/
  .htaccess                   # denies direct web access
  food/
    library.json              # workbook metadata and archive status
    selected-workbook.json    # remembered selection: {"id": "..."} or {"id": null}
    <32-character-id>.xlsx    # stored workbook
    library.lock              # transient file-operation lock
  marketplace/
    library.json
    selected-workbook.json
    <32-character-id>.xlsx
    library.lock
```

Each library entry records `id`, `name`, `size`, `uploadedAt`, `archivedAt` and worksheet names. The ID maps to the workbook filename in that same workspace. Food and Marketplace are resolved independently on every request.

Each workspace can keep one derived `parsed-workbook.json` cache in its private storage directory. The server checks the workbook contents and parser version before reusing it. The cache is rebuilt on demand, and permanent workbook deletion removes it.

An optional `shrinkage-report.json` can provide published daily totals. It identifies the selected attendance workbook by `workbookId`, gives the report `source` and exact `team` label, and lists `days` with ISO `date` and numeric `scheduled`, `planned`, `unplanned` and `other` counts. The dashboard uses it for work-opportunity shrinkage when the report covers the selected date range for that team across all statuses, leads and attendance categories. Staff attendance and exports use the attendance records.

The source folder `app/storage/` ships only its access rule. The installer excludes runtime files from source copying and preserves the installed libraries and selections.

Run `npm run package:laragon -- --food-report <path-to-food-shrinkage-report.json>` to include the published Food totals in a Laragon deployment ZIP. The builder reads the report's workbook from the same directory and fingerprints its parsed attendance worksheet. The deployed report works with a matching worksheet in the Food library, including when the upload received a different ID. A matching report from workspace storage takes precedence.

## Browser and session state

- The selected workbook is saved on disk per workspace and survives browser sessions and Apache restarts.
- The shrinkage target is stored in the current browser for each installation path, account and workspace.
- Theme preference is stored in the browser for the installation and applies across both workspaces.
- Sign-in, CSRF tokens and transient notices use PHP sessions. The server records failed sign-in attempts in `storage/sign-in-attempts.json`. Account roles, workspace assignments and password hashes live in `storage/accounts.json`. Include this file when moving an installation that has managed accounts.

## Data transfer

Stop Apache before taking a consistent manual storage copy. Transfer the complete workspace directory, including its workbook files, `library.json` and `selected-workbook.json`. Preserve the parent `storage/.htaccess` rule. The lock file can be recreated by the application.

Transfer the indexes and selections along with the workbooks.

## Historical files

`archive/previous-version/` contains original attendance snapshots and generated reports from earlier work. `backups/local/` may include stored workbooks from previous installations. Both remain local and are excluded from release packaging and default project searches.
