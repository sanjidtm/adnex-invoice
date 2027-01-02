# ADNEX SOLVIX Invoice

Original, offline-first GST invoice generator for **ADNEX SOLVIX** (Malappuram, Kerala) to create branded A4 invoices, quotes, credit notes, and recurring bills, track payments/dues, and prepare GST/GSTR helper summaries.

> Status: **Real Production Version (v1.2.0)** — First-run Owner setup, ADNEX SOLVIX branding, full Income & Expense + Accounts + P&L suite, local SQLite persistence, and Windows NSIS installer.

## Features

- **Dashboard:** Reconciled live metrics (`Total Invoiced (Sent+) − Credit Notes Issued − Amount Received = Amount Due`), overdue count/amount, recent invoices, and quick actions.
- **GST & Non-GST Invoices (A4 Print/PDF):** Create/edit invoices with line items, line discounts, `No GST` (default while unregistered), `Regular GST` (`CGST + SGST` intra-state / `IGST` inter-state), and `Reverse Charge` modes, round-off to nearest rupee, Indian amount in words, print-ready A4 layout with ADNEX SOLVIX logo, and locally generated UPI QR (when UPI ID is configured).
- **Quotes, Credit Notes & Recurring:** Create quotes and convert `Sent`/`Accepted` quotes to `Draft` invoices (preventing double conversion); issue credit notes capped at original invoice line quantities/rates; generate invoices from `Active` recurring templates and advance next dates.
- **Payments, Dues & Share:** Record partial/full payments (`Cash`/`UPI`/`Bank Transfer`/`Cheque`), block overpayments, view Dues & Overdue sorted by due date with days overdue, and share reminders via WhatsApp (`wa.me`), clipboard copy, or `mailto:`.
- **Expenses & Other Income:** Track business expenses (14 seeded editable categories, optional vendor GSTIN/rate/amount for input-credit records, bill/receipt attachments in JPG/PNG/PDF up to 10 MB, payment modes `Cash`/`UPI`/`Bank Transfer`/`Card`/`Cheque`/`Other`), recurring expense templates (`Weekly`/`Monthly`/`Quarterly`/`Yearly` with due reminders and manual Record/Skip), and non-invoice other income (`Advance Received`, `Refund Received`, `Interest`, `Other`) on `/expenses` with date presets, filters, search, Dashboard `This Month` cards, and Reports category/mode summaries with CSV/Excel exports. Owner and Admin can add/edit/delete entries, attachments, templates, and categories; Cashier has view-only access enforced on the server.
- **Cash & Bank Accounts + Transfers:** Manage Cash, Bank, UPI Wallet, and Other accounts on `/accounts` (seeded defaults: `Cash in Hand` and `Bank Account`), link every invoice payment, expense, and other-income entry to an account (with sensible mode-based defaults), view chronological account ledgers with running balances, and record internal transfers between accounts without affecting Profit & Loss. Owner and Admin manage accounts/transfers; Cashier has view-only access enforced on the server.
- **Profit & Loss, Cash Flow & GST Input Credit:** On `/reports`, view accrual Profit & Loss (invoice income recognised on invoice date for `Sent+` invoices net of issued credit notes, plus other income, minus category expenses) side-by-side with Cash Flow (actual payments + other income received minus expenses paid out), a 12-month trend table, Indian FY / Quarter / Month presets, **GST Input Credit (Purchases)** helper grouped by vendor & GST rate, and CSV/Excel exports.
- **SQLite Persistence & Reports:** Local `node:sqlite` database, unique document numbering (`INV-1001`, `QT-1001`, `CN-1001` configurable in Settings), search & date-range filters, Reports (Sales, Tax by GST Slab, Receivables Ageing, Payments by Mode, Expenses by Category & Mode, Other Income, Top Customers/Items), local CSV & Excel (`.xlsx`) exports, and GSTR-1 / GSTR-3B helper summaries.
- **Roles, Settings, Backup & Malayalam UI:** Owner/Admin/Cashier logins (`scrypt` hashed passwords + `httpOnly` DB sessions), Business Profile & Numbering Settings, English / Malayalam (`മലയാളം`) UI toggle per user (A4 print remains English), timestamped `.db` backup download, validated restore with automatic safety backup, and activity log.

## Windows Prerequisites (Development / Source Run)

- **Windows 10 / 11**
- **Node.js 22.13+ (or 24+ / 26+)** with built-in `node:sqlite` support.

## Install & Run (Windows)

### Windows Installer (Recommended)
1. Build the installer (if building from source):
   ```powershell
   cd C:\Projects\adnex-invoice
   npm.cmd install
   npm.cmd run dist
   ```
   Outputs `dist\ADNEX-Invoice-Setup-1.2.0.exe` (git-ignored).
2. Run `ADNEX-Invoice-Setup-1.2.0.exe`. Because the installer is unsigned, Windows SmartScreen may show *"Windows protected your PC"* — click **More info → Run anyway**.
3. Installs per-user (no administrator rights required), allows choosing the install directory, and creates **ADNEX Invoice** Desktop & Start Menu shortcuts.
4. Double-click the **ADNEX Invoice** shortcut to launch (no terminal or separate Node.js install needed).
5. **Uninstall:** Use **Apps & features** (or `Uninstall ADNEX Invoice.exe`). Uninstalling removes the app binaries only and **preserves** your AppData database and Documents backups.

### Development Preview
```powershell
cd C:\Projects\adnex-invoice
npm.cmd install
npm.cmd run dev
```
Open **http://localhost:3200** in your browser.

### Windows Desktop App (From Source)
```powershell
cd C:\Projects\adnex-invoice
npm.cmd install
npm.cmd run desktop
```

### Developer Checks
- `npm.cmd run typecheck` — TypeScript check
- `npm.cmd run lint` — ESLint check
- `npm.cmd run build` — Production build

## First-Run Setup & Staff Accounts

1. On first launch, **ADNEX SOLVIX Invoice** opens the **First-Run Setup** screen (`/setup`).
2. Enter your **Owner** name, email, and password (stored hashed with `scrypt` + per-user salt), and confirm your **ADNEX SOLVIX** business profile.
3. After setup, open **Business Profile** (`/business-profile`) or **Settings** (`/settings`) to enter your **phone**, **email**, **bank details**, **UPI ID**, and (when registered) your 15-character **GSTIN**.
   - While the GSTIN placeholder is in place, the GSTIN line is omitted from A4 print/PDF and new invoices default to **No GST**.
   - Once a real 15-character GSTIN is saved, the default tax mode switches to **Regular GST**.
4. Open **Users & Activity** (`/users`) as Owner to create **Admin** or **Cashier** accounts for staff.

## Where Data Lives & Backup Routine

- **Desktop Database & Attachments:** `%APPDATA%\ADNEX Invoice\adnex-invoice-real.db` and `%APPDATA%\ADNEX Invoice\attachments\` (separate from any earlier demo database; never deleted on uninstall/reinstall).
- **Web/Dev Database & Attachments:** `C:\Projects\adnex-invoice\data\adnex-invoice-real.db` and `C:\Projects\adnex-invoice\data\attachments\` (git-ignored).
- **Backups:**
  - Desktop mode: `Documents\ADNEX Invoice Backups`
  - Web/dev mode: `C:\Projects\adnex-invoice\backups\` (git-ignored)
- **Routine:** Open **Backup & Restore** (`/backup`) weekly (or before major changes) and click **Download Backup (.zip)** (bundles both the SQLite database and all bill/receipt attachments), then copy the `.zip` file to an external drive or cloud backup.
- **Restore (Owner only):** Upload a `.zip` (or legacy `.db`) backup file in **Backup & Restore**, type `RESTORE`, and submit. The app validates the SQLite schema, saves a `safety-before-restore-*.zip` backup first, restores the database and attachments, and requires re-login.

## Known Limitations

- Single-machine local deployment; no multi-user cloud sync.
- GSTR-1 and GSTR-3B views are **helper summaries only** — always verify figures with a qualified accountant before filing.
- WhatsApp and email share open prefilled `wa.me` / `mailto:` links or copy text to clipboard; no automatic background messaging.
- Unsigned Windows installer (requires **More info → Run anyway** on SmartScreen).
- No password-reset email flow or two-factor authentication (Owner resets staff passwords in `/users`).

## Later Phases (Not Built — Require Separate Approval)

- Code signing for the Windows installer & auto-update
- Thermal counter receipt printing
- Customer self-service portal
- Official WhatsApp Business API / automated email sending
- E-invoice IRN / e-way bill portal integration
- Multi-firm / hosted cloud deployment
