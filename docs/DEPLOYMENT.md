# Deploy SummitNext Attendance on Laragon

The [Apache configuration](../deploy/apache/snt-attendance.conf) serves `snt-attendance.duckdns.org` over HTTPS. It preserves the attached configuration's win-acme challenge directory and PEM file paths. Apache exposes `C:\laragon\apps\SummitNext-Attendance\public` and starts at `index.php`. The parent installation directory is outside Laragon's shared `www` tree.

## Prerequisites

- Apache 2.4 with a working Laragon PHP handler, port 80 and 443 listeners, and the `alias`, `authz_core`, `dir`, `headers`, `mime`, `rewrite` and `ssl` modules enabled.
- PHP 8.1 or newer with `zip`, `dom`, `xmlreader` and `mbstring` enabled in the PHP configuration Apache uses. Give the Apache/PHP service identity read access to the app and write access to `storage` and the configured PHP session and upload temp directories.
- DuckDNS pointing to the host, with the host reachable on ports 80 and 443. The supplied vhost uses the existing win-acme PEM files in `C:\laragon\etc\ssl\snt-attendance`. If win-acme supplies a full chain in the certificate file instead, use that file for `SSLCertificateFile` and remove `SSLCertificateChainFile`. [Apache mod_ssl reference](https://httpd.apache.org/docs/2.4/mod/mod_ssl.html)

## Extract the Laragon deployment ZIP

Extract the versioned `SummitNext-Attendance-Laragon` ZIP into `C:\laragon\apps`. The archive contains the `SummitNext-Attendance` folder. After extraction, the home page file should be at `C:\laragon\apps\SummitNext-Attendance\public\index.php`.

For a server already running the supplied virtual host, open the HTTPS site after extraction and sign in with your existing operator account. Open **Accounts** on the workspace selection page to add users. Use the storage migration below if your existing libraries are in the previous installation.

## Set up an account for a fresh server

From Laragon's Apache `bin` folder, run the following when creating the account file. Enter the password at the interactive prompt. For an existing file, omit `-c` to add a user or change their password. [Apache htpasswd reference](https://httpd.apache.org/docs/2.4/programs/htpasswd.html)

```powershell
.\htpasswd.exe -c -B 'C:\laragon\etc\snt-attendance.htpasswd' operator
```

On the first successful sign-in, the application imports existing bcrypt accounts into `storage/accounts.json`. The `operator` account becomes an Admin, or the sole existing account becomes an Admin if it uses another name. For multiple accounts without `operator`, set `ATTENDANCE_BOOTSTRAP_ADMIN` to the existing username that should administer the app. Other imported users become Editors with both workspaces.

Set `ATTENDANCE_AUTH_FILE` in the PHP process environment if the server uses a different private account path. A standalone or XAMPP installation can put a bcrypt account file at `storage/accounts.htpasswd` within the application. After the import, manage passwords and access from the app’s **Accounts** page.

## Install from source

1. Extract the release into a project folder outside Laragon's `www`. From that folder, install the app.

   ```powershell
   & '.\scripts\Install Attendance PHP.ps1' -Laragon
   ```

2. For a migration from `C:\laragon\www\SummitNext-Attendance`, stop Apache and back up that installation. Copy the complete `storage` directory into the new installation as described in [Data storage](DATA-STORAGE.md). Run the installer again if the old library is stored directly under `storage`. With Apache stopped, move the previous app folder outside `www` so an automatic Laragon vhost cannot continue serving it. Preserve any downloads or backups needed for rollback in that private copy.

3. Replace the existing `snt-attendance.conf` in the active Apache vhost include directory with the [release configuration](../deploy/apache/snt-attendance.conf). Load one vhost configuration for this hostname. Check the loaded configuration from the active Laragon Apache `bin` folder, then restart Apache in Laragon.

   ```powershell
   .\httpd.exe -t
   .\httpd.exe -S
   ```

4. From another machine, open the HTTPS URL and verify the certificate and application sign-in page. Sign in, open both workspaces and test a synthetic workbook upload and download. The file API returns `401` without a signed-in session. A direct request to `/storage/food/library.json` should return `404`. [SummitNext Attendance](https://snt-attendance.duckdns.org/)

5. Confirm that the HTTP home URL redirects to HTTPS and that win-acme can still serve an HTTP-01 challenge from `C:\laragon\www\.well-known\acme-challenge` over plain HTTP.

## Update and recover

Run the same installer command for updates. Its verified backup is written to `backups/local/` inside the extracted project folder. Existing workbooks, indexes and workbook selections stay in the installation's `storage`. Browser preferences are scoped to the browser and site address.

If a deployment fails, use the backup location reported by the installer and the [handover recovery procedure](HANDOVER.md#backup-and-recovery).
