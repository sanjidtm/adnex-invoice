# ADNEX Invoice

Original GST invoice generator by ADNEX for small businesses, agencies, and consultants in India who send proper A4 invoices and get paid by bank transfer or UPI.

> Status: **Milestone 5 complete** (Owner/Admin/Cashier logins, Settings & numbering, Malayalam UI labels, Backup/Restore, and Activity Log — fictional demo data only). Awaiting preview verdict before Milestone 6.

## Demo Logins

**WARNING: These demo logins and passwords are for local preview only and MUST be changed before any real use.**

| Role | Email | Password | Permissions |
| --- | --- | --- | --- |
| **Owner** | `owner@adnex-demo.local` | `OwnerDemo#2027` | Full access: business operations, reports/exports, settings, user management, activity log, backup download, and database restore |
| **Admin** | `admin@adnex-demo.local` | `AdminDemo#2027` | Business operations, reports/exports, settings, and backup download (no user management, no activity log, no restore) |
| **Cashier** | `cashier@adnex-demo.local` | `CashierDemo#2027` | View dashboard/customers/items, create/edit invoices & quotes, record payments, print/share (no credit-note issuing, no payment deletion, no reports/exports, no settings, no users, no backup) |

## Database & Backups

- Local SQLite database (via Node's built-in `node:sqlite`): `data/adnex-invoice.db` (auto-created and seeded with fictional demo data on first run; git-ignored).
- **Backup (Owner/Admin):** Open **Backup & Restore** (`/backup`) and click **Download Backup (.db)** to save a timestamped snapshot in `backups/` (git-ignored) and download it.
- **Restore (Owner only):** Open **Backup & Restore** (`/backup`), upload a valid `.db` backup file, type `RESTORE` to confirm, and submit. The app validates the SQLite schema, automatically saves a `safety-before-restore-*.db` backup of the current database, restores, and requires re-login.

## Run locally (Windows)

```powershell
cd C:\Projects\adnex-invoice
npm.cmd install
npm.cmd run dev
```

Open **http://localhost:3200** in your browser.

Other useful checks:
- `npm.cmd run typecheck` — TypeScript check
- `npm.cmd run lint` — ESLint check
- `npm.cmd run build` — Production build

## What it will do

- Branded GST-ready A4 invoices, quotes, credit notes, and recurring invoices
- Automatic CGST/SGST vs IGST split based on business and customer state
- Amount in words, bank/UPI details, UPI QR code on the invoice
- Payments, dues, and payment reminders with WhatsApp share
- Reports with Excel/CSV export and GSTR-1 / GSTR-3B filing helpers
- Owner/Admin/Cashier roles, backup and restore
- English interface with Malayalam labels where helpful

## Build rules

- This is an **original ADNEX implementation**. `BILL-it-UP/billitup` (MIT) is a feature reference only; do not copy its code, text, or design assets.
- Stack: Next.js + TypeScript + Tailwind CSS + SQLite (offline-first, self-hosted).
- Local preview port: **3200**. Local folder: `C:\Projects\adnex-invoice`.
- Fictional demo data only. No real client, GSTIN, bank, or UPI details in the repo.
- Build milestone by milestone (see `MILESTONES.md`). Never start the next milestone without Shifin's approval.
- See `BLUEPRINT.md` for scope and data rules.
