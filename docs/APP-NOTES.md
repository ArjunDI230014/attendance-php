# Application behavior

Choose Marketplace or Food on the main page. Each section has Overview, Staff attendance, Excel files and Archive. Excel files contains the upload controls and workbook list together.

Admins manage users and have access to both workspaces. Each Editor or Viewer has an assignment to Food, Marketplace, or both.

| Role | Access |
| --- | --- |
| Admin | Manage accounts and all workbooks, including permanent deletion |
| Editor | View attendance and download, upload, select, rename, archive or restore workbooks in assigned workspaces |
| Viewer | View attendance, workbook lists and the archive in assigned workspaces |

A selected workbook stays selected for its workspace until another workbook is chosen, the dashboard is cleared, or that workbook is archived or deleted. Uploads save to the library by default. Open in dashboard changes the selection.

Rename and Delete open dialogs over the list. Validation errors remain in the dialog, and successful changes refresh that same list. Workbooks must be archived before permanent deletion.

The moon/sun button switches themes with a circular reveal. The browser remembers the theme across pages and workspaces. Reduced-motion settings skip the animation.

In-app links, dashboard buttons, form actions and Back/Forward share one navigation controller. It prepares the next view before replacing the current content. Previous page listeners are released, stale responses are cancelled, and a slim progress bar appears only for slower loads. Downloads and in-page anchors retain browser behavior.

Attendance calculations use saved Excel values. Workbooks require Date, Name, Reporting Ref, Actual and the scheduled/actual count columns. Open and save a workbook in Excel if formula results have not been cached. Valid Excel files without attendance tables can be stored in the library and cannot be selected as attendance data.

Staff profiles show counted leave, source reasons, monthly breakdowns and excluded source records. Filters and CSV exports follow the selected scope. Attendance category matches workbook counts, including partial days. When a category is selected, the trend shows monthly totals in day equivalents or late logs. All on the chart restores the workbook date range and keeps the other filters, including attendance category. The shrinkage target stays in the current browser.

Filters, search and sorting carry between Overview and Staff attendance until the browser tab closes. They are stored separately for each account, workspace and workbook. Latest 7 days and Latest 30 days count back from the latest recorded date in the workbook. Selecting a month compares the rate cards with the previous recorded month; shrinkage comparisons are hidden when one month uses a published schedule and the other does not.

For setup, deployment and recovery, see [HANDOVER.md](HANDOVER.md). For exact code locations, see [FILE-MAP.md](FILE-MAP.md).
