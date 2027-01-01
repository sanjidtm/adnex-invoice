# ADNEX Invoice

Original GST invoice generator by ADNEX for small businesses, agencies, and consultants in India who send proper A4 invoices and get paid by bank transfer or UPI.

> Status: **Milestone 4 complete** (SQLite persistence at `data/adnex-invoice.db`, unique document numbering, search/filters, Reports, local CSV/Excel exports, and GSTR-1 / GSTR-3B helpers — fictional demo data only). Awaiting preview verdict before Milestone 5.

## Database

- Local SQLite database (via Node's built-in `node:sqlite`): `data/adnex-invoice.db` (auto-created and seeded with fictional demo data on first run; git-ignored).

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
