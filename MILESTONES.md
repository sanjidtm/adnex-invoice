# ADNEX Invoice — Milestones (6 total)

Build one milestone per Antigravity prompt. Verify each push on GitHub before starting the next. Optional later phases are separate from this total.

- [x] **Milestone 1 — Foundation preview:** Next.js/TypeScript/Tailwind app on port 3200; dashboard, business profile, customers, items/services screens with fictional demo data; ADNEX branding. No invoice maths, no database yet. Preview verdict from Shifin gates Milestone 2.
- [x] **Milestone 2 — GST invoice core:** Create/edit invoice with line items, discount, CGST/SGST vs IGST split, round-off, amount in words, A4 preview/print view, UPI QR (demo UPI ID). Totals reconciliation checks.
- [x] **Milestone 3 — Documents and payments:** Quotes (convert to invoice), credit notes, recurring templates, payments/dues tracking, overdue list, WhatsApp share link and email-ready share text.
- [x] **Milestone 4 — Persistence and reports:** SQLite storage, invoice numbering series, search/filter, sales/receivables/payments reports, Excel/CSV export, GSTR-1 and GSTR-3B helper summaries.
- [x] **Milestone 5 — Roles, settings, backup:** Owner/Admin/Cashier logins, business/numbering settings, Malayalam labels, backup/restore with non-destructive restore test.
- [x] **Milestone 6 — QA and demo readiness:** End-to-end checks, demo data polish, README run/setup guide for a client install, known-limitations list. No real client data or go-live without separate approval.

Optional later phases (not in the 6, each needs separate approval):
- [x] **Phase 7A — Electron Windows desktop wrapper:** Desktop window via `npm.cmd run desktop` bound to `127.0.0.1` (prefers port `3200`, auto-fallbacks if busy), AppData SQLite database, `Documents\ADNEX Invoice Backups`, single-instance lock, external browser links, and native Print/PDF.
- [x] **Phase 7B — Windows NSIS installer:** Standalone Next.js + Electron x64 per-user NSIS installer (`dist/ADNEX-Invoice-Setup-1.0.0.exe` via `npm.cmd run dist`), Desktop/Start Menu shortcuts, data-safe uninstall/reinstall, and A4 PDF print verification.
- [x] **Real Version Conversion (v1.1.0):** ADNEX SOLVIX logo & A/S mark icons, real business defaults (`ADNEX SOLVIX`, Malappuram, Kerala), empty DB with First-Run Owner Setup, No-GST default while GSTIN placeholder is active, `adnex-invoice-real.db` preserving old demo DB, and `dist/ADNEX-Invoice-Setup-1.1.0.exe`.

Phase 8 — Income & Expense Management (3 milestones):
- [x] **Phase 8 Milestone 1 — Expense & Other-Income Core:** Expenses & Other Income page (`/expenses` with tabs + category management), 14 seeded editable categories, optional GST fields, date/category/mode/search filters, Dashboard This Month cards, Reports category/mode summaries + CSV/Excel exports, backup/restore support, and Owner/Admin/Cashier server-side role enforcement.
- [x] **Phase 8 Milestone 2 — Accounts, Transfers & Profit/Loss:** Cash/bank account balances, inter-account transfers, and Profit & Loss statement.
- [x] **Phase 8 Milestone 3 — Recurring Expenses, Attachments & Input GST:** Recurring expenses (`Weekly`/`Monthly`/`Quarterly`/`Yearly` templates with due list, manual record/skip, duplicate protection), bill/receipt attachments (JPG/PNG/PDF max 10 MB, login-protected, bundled in `.zip` backup/restore), GST input-credit purchases report + CSV/Excel export, final Phase 8 QA, and `dist/ADNEX-Invoice-Setup-1.2.0.exe` release.

- [ ] **Later phases:** Code signing, auto-update, thermal printing, customer portal, official WhatsApp API, e-invoice integration, hosted deployment.
