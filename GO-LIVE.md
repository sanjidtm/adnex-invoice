# ADNEX Invoice — Pre-Go-Live Checklist

> **Important:** This build ships with **fictional demo data only**. **No real client data or production go-live is approved by this build alone.** Complete every item below before entering real business or customer data.

## 1. Security & Credentials
- [ ] Sign in as `owner@adnex-demo.local` and **change all three demo passwords** (`Owner`, `Admin`, `Cashier`) in **Users & Activity** (`/users`).
- [ ] Rename or deactivate unused demo accounts and create named accounts for real staff.
- [ ] Never share the Owner login with cashiers or external parties.

## 2. Business & Tax Setup
- [ ] Open **Business Profile** (`/business-profile`) and replace all demo values with the client's real business name, address, state, GSTIN, bank account details, UPI ID, and invoice terms.
- [ ] Open **Settings** (`/settings`) and configure the client's **Document Numbering Series** (`INV-`, `QT-`, `CN-` prefixes and starting numbers) plus default due days and default tax mode.
- [ ] Test one intra-state (`CGST + SGST`) and one inter-state (`IGST`) invoice and verify the A4 print layout and UPI QR scan with the client's real UPI ID.

## 3. Accountant & GST Verification
- [ ] Have the client's chartered accountant review GST slabs, HSN/SAC codes, Reverse Charge handling, and **GSTR-1 / GSTR-3B Helper** outputs before any tax filing.

## 4. Backup & Restore Drill
- [ ] Run **Backup & Restore** (`/backup`) -> **Download Backup (.db)** and copy the `.db` file to an external drive or secure local backup folder.
- [ ] Perform a non-destructive restore test on a staging copy to confirm the team knows the recovery procedure (`RESTORE` confirmation + re-login).

## 5. Staff Training
- [ ] Walk Cashiers through creating invoices/quotes, recording payments, printing A4 PDFs, and sharing payment reminders.
- [ ] Walk Admins through Reports, CSV/Excel exports, and downloading regular backups.
