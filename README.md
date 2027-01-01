# ADNEX Invoice

Original, offline-first GST invoice generator by **ADNEX** for small businesses, agencies, freelancers, and consultants in India who send branded A4 invoices and collect payments via bank transfer or UPI.

> Status: **Complete (Milestones 1–6)** — QA & Demo Ready. Fictional demo data only; no real client data or go-live without following [GO-LIVE.md](./GO-LIVE.md).

## Features

- **Dashboard:** Reconciled live metrics (`Total Invoiced (Sent+) − Credit Notes Issued − Amount Received = Amount Due`), overdue count/amount, recent invoices, and quick actions.
- **GST Invoices & A4 Print/PDF:** Create/edit invoices with line items, line discounts, automatic intra-state (`CGST + SGST`) vs inter-state (`IGST`) split, `No GST` and `Reverse Charge` modes, round-off to nearest rupee, Indian amount in words, print-ready A4 layout, and locally generated UPI QR (for the current balance due).
- **Quotes, Credit Notes & Recurring:** Create quotes and convert `Sent`/`Accepted` quotes to `Draft` invoices (preventing double conversion); issue credit notes capped at original invoice line quantities/rates; generate invoices from `Active` recurring templates and advance next dates.
- **Payments, Dues & Share:** Record partial/full payments (`Cash`/`UPI`/`Bank Transfer`/`Cheque`), block overpayments, view Dues & Overdue sorted by due date with days overdue, and share reminders via WhatsApp (`wa.me`), clipboard copy, or `mailto:`.
- **SQLite Persistence & Reports:** Local `node:sqlite` database at `data/adnex-invoice.db`, unique document numbering, search & date-range filters, Reports (Sales, Tax by GST Slab, Receivables Ageing, Payments by Mode, Top Customers/Items), local CSV & Excel (`.xlsx`) exports, and GSTR-1 / GSTR-3B helper summaries.
- **Roles, Settings, Backup & Malayalam UI:** Owner/Admin/Cashier logins (`scrypt` hashed passwords + `httpOnly` DB sessions), numbering & invoice defaults in Settings, English / Malayalam (`മലയാളം`) UI toggle per user (A4 print remains English), timestamped `.db` backup download, validated restore with automatic safety backup, activity log, and Owner-only Demo Reset.

## Windows Prerequisites

- **Windows 10 / 11**
- **Node.js 22.13+ (or 24+ / 26+)** with built-in `node:sqlite` support (no native C++ compiler needed). Verify with:
  ```powershell
  node -v
  node -e "import('node:sqlite').then(() => console.log('node:sqlite OK'))"
  ```

## Install & Run (Windows, Port 3200)

### Development Preview
```powershell
cd C:\Projects\adnex-invoice
npm.cmd install
npm.cmd run dev
```
Open **http://localhost:3200** in your browser.

### Production Mode (Recommended for Client Demo / Local Use)
```powershell
cd C:\Projects\adnex-invoice
npm.cmd install
npm.cmd run build
npm.cmd run start
```
Open **http://localhost:3200** in your browser.

### Windows Desktop App (Electron — Phase 7A)
```powershell
cd C:\Projects\adnex-invoice
npm.cmd install
npm.cmd run desktop
```
This builds the Next.js app if needed, starts the local server bound to `127.0.0.1` (preferring port `3200`, or another free local port if `3200` is busy), and opens the **ADNEX Invoice** desktop window. External links (WhatsApp share, `mailto:`) open in your system browser/mail app, and A4 **Print / Save as PDF** works natively.

### Windows Installer (NSIS — Phase 7B)
- **Build the installer:**
  ```powershell
  cd C:\Projects\adnex-invoice
  npm.cmd install
  npm.cmd run dist
  ```
  Outputs `dist\ADNEX-Invoice-Setup-1.0.0.exe` (git-ignored).
- **Install:** Run `ADNEX-Invoice-Setup-1.0.0.exe`. Because the installer is unsigned, Windows SmartScreen may show *"Windows protected your PC"* — click **More info → Run anyway**. Installs per-user (no administrator rights required), lets you choose the install directory, and creates Desktop & Start Menu shortcuts.
- **Launch:** Double-click the **ADNEX Invoice** Desktop shortcut or open it from the Start Menu (no terminal or separate Node.js install required).
- **Uninstall:** Use **Apps & features** (or `Uninstall ADNEX Invoice.exe`). Uninstalling removes the app binaries only and **preserves** your AppData database and Documents backups.

- **Desktop Database:** `%APPDATA%\ADNEX Invoice\adnex-invoice.db` (separate from `data/adnex-invoice.db` used in web/dev mode)
- **Desktop Backups:** `Documents\ADNEX Invoice Backups`

### Developer Checks
- `npm.cmd run typecheck` — TypeScript check
- `npm.cmd run lint` — ESLint check
- `npm.cmd run build` — Production build

## First-Login Demo Credentials

**WARNING: These demo logins and passwords are for local preview only and MUST be changed before any real use.**

| Role | Email | Password | Permissions |
| --- | --- | --- | --- |
| **Owner** | `owner@adnex-demo.local` | `OwnerDemo#2027` | Everything: business operations, reports/exports, settings, user management, activity log, backup download, database restore, demo reset |
| **Admin** | `admin@adnex-demo.local` | `AdminDemo#2027` | Business operations, reports/exports, settings, and backup download (no user management, no activity log, no restore, no demo reset) |
| **Cashier** | `cashier@adnex-demo.local` | `CashierDemo#2027` | View dashboard/customers/items, create/edit invoices & quotes, record payments, print/share (no credit-note issuing, no payment deletion, no reports/exports, no settings, no users, no backup) |

### Changing Demo Passwords & Adding Staff
1. Sign in as **Owner** (`owner@adnex-demo.local`).
2. Open **Users & Activity** (`/users`) from the sidebar.
3. Click **Reset Password** next to each demo account (`Owner`, `Admin`, `Cashier`) and set a strong password.
4. Use **Add User** to create named staff accounts, or **Deactivate** accounts when staff leave.

## Where Data Lives, Backups & Demo Reset

- **Database:** `C:\Projects\adnex-invoice\data\adnex-invoice.db` (auto-created and seeded with fictional demo data on first run; git-ignored).
- **Backup (Owner/Admin):** Open **Backup & Restore** (`/backup`) and click **Download Backup (.db)** to save a timestamped snapshot in `backups/` (git-ignored) and download it.
- **Restore (Owner only):** Open **Backup & Restore** (`/backup`), upload a `.db` backup file, type `RESTORE`, and submit. The app validates the SQLite schema, saves a `safety-before-restore-*.db` backup of the current database, restores, and requires re-login.
- **Demo Reset (Owner only):** Open **Settings** (`/settings`), scroll to **Reset Demo Data**, type `RESET`, and submit. A `safety-before-reset-*.db` backup is saved automatically before restoring the clean seeded demo data and demo users.

## 5-Minute Client Demo Script

1. **Login as Owner:** Open `http://localhost:3200`, sign in as `owner@adnex-demo.local`.
2. **Dashboard:** Show the reconciled cards (`Total Invoiced − Credits − Received = Amount Due`) and status mix (`Sent`, `Partially Paid`, `Overdue`, `Paid`, `Draft`).
3. **Create GST Invoice:** Click **New Invoice**, pick a Kerala customer (CGST + SGST) or Karnataka customer (IGST), add a line item with a discount, and click **Save & Mark Sent**.
4. **A4 Preview & UPI QR:** Show the print-ready A4 layout, amount in words, and local demo UPI QR; click **Print / Save as PDF** to preview print output.
5. **Record Payment & WhatsApp Share:** Record a partial UPI payment right on the invoice page, show **Balance Due** and **UPI QR** updating automatically, then show **WhatsApp Share** / **Copy email text** using the updated balance due.
6. **Reports & GSTR Helpers:** Open **Reports** (`/reports`), switch to **All Time**, show **Sales Summary** matching Dashboard, download an Excel (`.xlsx`) export, and show **GSTR-1 / GSTR-3B Helpers**.
7. **Malayalam UI & Backup:** Toggle **EN → മലയാളം** in the header (showing Malayalam navigation/dashboard while A4 stays English), then open **Backup & Restore** (`/backup`) and download a `.db` backup.

## Known Limitations

- Single-machine local deployment (`localhost:3200`); no multi-user cloud sync.
- GSTR-1 and GSTR-3B views are **helper summaries only** — always verify figures with a qualified accountant before filing.
- WhatsApp and email share open prefilled `wa.me` / `mailto:` links or copy text to clipboard; no automatic background messaging.
- No password-reset email flow or two-factor authentication (Owner resets passwords in `/users`).

## Later Phases (Not Built — Require Separate Approval)

- Code signing for the Windows installer & auto-update
- Thermal counter receipt printing
- Customer self-service portal
- Official WhatsApp Business API / automated email sending
- E-invoice IRN / e-way bill portal integration
- Multi-firm / hosted cloud deployment

## Build Rules

- This is an **original ADNEX implementation**. `BILL-it-UP/billitup` (MIT) is a feature reference only; no code, copy, or design assets were copied.
- Fictional demo data only in the repository. See [BLUEPRINT.md](./BLUEPRINT.md) and [GO-LIVE.md](./GO-LIVE.md).
