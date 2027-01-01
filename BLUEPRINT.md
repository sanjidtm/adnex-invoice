# ADNEX Invoice — Blueprint

## Product

A self-hosted, no-subscription GST invoice generator for Kerala/Indian small businesses, agencies, freelancers, and consultants. It is built for A4 documents that get emailed, shared on WhatsApp, and filed — not thermal counter receipts (a later phase only if approved).

## Reference rule

`BILL-it-UP/billitup` is a feature reference only. This codebase is original ADNEX work: no copied code, copy, or assets from that repository.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- SQLite for local/offline-first storage (from Milestone 4; earlier milestones may use seeded in-memory/demo state and must say so in the UI)
- Preview port 3200 (`npm.cmd run dev` on Windows)
- PDF via print-ready A4 view first; server PDF only if a milestone approves it

## Core data

- Business profile: name, logo placeholder, address, state, GSTIN (demo), bank details (demo), UPI ID (demo), terms, signature placeholder
- Customer: name, business name, address, state, GSTIN (optional), phone, email
- Item/service: name, HSN/SAC, unit, rate, GST slab
- Document: type (invoice/quote/credit note/recurring template), number, dates, customer, line items, discount, tax split, round-off, total, amount in words, status (draft/sent/paid/partial/overdue/cancelled)
- Payment: document, date, amount, mode (cash/UPI/bank/cheque), note

## GST rules

- Same state (business state = customer state): CGST + SGST, each half the slab.
- Different state: IGST at the full slab.
- No-GST and reverse-charge flags per document (from Milestone 2 if simple, otherwise Milestone 4).
- Totals must reconcile: line taxable + tax − discount + round-off = grand total; payment split must equal paid total. A mismatch blocks a client demo.

## Screens

Dashboard, Invoices, Create/Edit Invoice, Invoice A4 Preview, Quotes, Credit Notes, Recurring, Customers, Items/Services, Payments/Dues, Reports, Settings (business profile, numbering, roles, backup).

## Data and safety rules

- Fictional demo data only; clearly labelled demo business.
- No real passwords, API keys, GSTINs, bank accounts, or UPI IDs in code, docs, or screenshots.
- Demo logins (when roles arrive) are documented in README, demo-only, and must be changed before real use. Never share an owner login with a client; use a separate demo account.
- Backup/restore must be tested non-destructively before any real data is approved.

## Out of scope until separately approved

Thermal printing, inventory/stock, e-invoice IRN/e-way bill integration, payment gateway collection, official WhatsApp Business API sending, multi-firm login, customer portal login, cloud hosting for a real client.
