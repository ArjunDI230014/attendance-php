# Change log

## 1.5.0 — 20 December 2026

- Rebuilt Accounts as a searchable user list with role and status filters, and moved creating and editing into dialogs.
- Kept the form open with its values when an account change is rejected, and explained why Admins cannot change their own role or status.
- Added password generation and copying, role descriptions, and checks for a missing workspace before saving.
- Added a guide to roles, workspace access, password resets and disabled accounts.

## 1.4.1 — 20 December 2026

- Redesigned the sign-in page with a brand panel, larger fields and a phone layout.
- Added a Show button inside the password field, a Caps Lock notice, sign-in progress, and guidance for forgotten passwords.

## 1.4.0 — 20 December 2026

- Kept filters, search and sorting when moving between Overview and Staff attendance in the same browser tab. They stay separate for each account, workspace and workbook.
- Added removable filter labels, Latest 7 days and Latest 30 days buttons, and a collapsible filter panel on phones.
- Linked each metric card to a matching staff ranking, and added a comparison with the previous recorded month when a month is selected.
- Kept the other teams visible in Team comparison after selecting a team.
- Added a Shrinkage column, rate bars, and fixed headings and names to the staff register.
- Added drag-and-drop upload, automatic sorting in Excel files, and an Open dashboard button for the selected workbook.
- Added Show password on sign-in, a / shortcut for search, a skip link, and confirmation messages after exports and target changes.
- Improved small-text size and contrast, chart axis values, and card and button styling in both themes.

## 1.3.10 — 15 December 2026

- Added a Laragon deployment option that includes the published Food shrinkage totals and recognizes matching attendance worksheets across installations.

## 1.3.9 — 15 December 2026

- Updated work-opportunity shrinkage to average daily rates, account for pending scheduled shifts and include recorded Others counts in the rate base.
- Added support for published daily schedule totals when a report matches the selected workbook, team and date range.

## 1.3.8 — 7 December 2026

- Matched dropdowns and date fields to the light and dark themes and aligned search, navigation, theme and dialog icons.

## 1.3.7 — 7 December 2026

- Added attendance category filters for leave, work, days off and late arrivals in Overview and Staff attendance.

## 1.3.6 — 7 December 2026

- Added an All button to the leave and absence trend to restore the full workbook date range while keeping team, lead and staff status filters.
- Removed staff review prompts, thresholds and follow-up actions from the dashboard, staff profiles and exports.

## 1.3.5 — 7 December 2026

- Highlighted the selected month in the leave and absence trend and kept the other months available for direct selection.

## 1.3.4 — 7 December 2026

- Reduced workspace and dashboard switching time by reusing parsed workbooks, sending a single compressed dashboard payload when supported, and rendering the active view once.

## 1.3.3 — 7 December 2026

- Routed the homepage to sign-in or the active session’s last workspace dashboard. The workspace switcher has its own page.

## 1.3.2 — 7 December 2026

- Showed “This username has been taken” beside the username field when an account already exists.

## 1.3.1 — 7 December 2026

- Made sign-in usernames case-insensitive and blocked new accounts with the same username in a different case.

## 1.3.0 — 7 December 2026

- Added an Accounts page for Admins to create users, assign roles and workspaces, reset passwords, and disable accounts.
- Enforced Admin, Editor and Viewer permissions in PHP and applied workspace restrictions to pages, uploads and downloads.
- Imported existing bcrypt accounts into private application storage on the first successful sign-in.

## 1.2.0 — 7 December 2026

- Added an application sign-in page and Sign out controls.
- Required a signed-in session for attendance pages, file operations and workbook downloads.
- Reused the existing Laragon bcrypt account file.

## 1.1.0 — 7 December 2026

- Moved the PHP entry points and browser assets into a dedicated `app/public/` document root.
- Added a Laragon HTTPS virtual host with operator sign-in and the existing win-acme HTTP challenge path.
- Updated the installer and release package for Laragon deployment and local XAMPP upgrades.

## 1.0.2 — 22 November 2026

- Applied the organized source layout to the original attendance php Git working folder.
- Preserved and hash-verified the former flat application and tests in the local archive.
- Kept existing Git history and aligned the source with the working SummitNext application.

## 1.0.1 — 22 November 2026

- Grouped JavaScript and CSS into feature folders and PHP helpers into core, layout and page folders.
- Added a visual directory guide and grouped historical backups by purpose.
- Preserved old asset URLs with redirects and updated recursive deployment to retire the superseded layout.

## 1.0.0 — 22 November 2026

- Established `app/` as the current source, with separate assets, PHP includes and templates.
- Kept public page URLs and separate Food/Marketplace storage unchanged.
- Grouped tests and development scripts and added a single check command.
- Updated the installer for recursive deployment, verified backups and retirement of obsolete flat files.
- Preserved previous versions, reports and source snapshots under `archive/` and `backups/`.
- Added handover, file-map and data-storage documentation and a source-only release ZIP with checksums.

The application includes persistent workbook selection, combined Excel upload/library pages, Rename/Delete popups, saved light/dark themes with circular reveal, and shared in-app navigation.
