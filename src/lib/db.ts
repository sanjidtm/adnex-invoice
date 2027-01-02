import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { DEFAULT_BUSINESS_PROFILE } from "@/data/demo-data";
import { createZipBuffer, extractZipBuffer } from "@/lib/zip";
import {
  advanceDateByFrequency,
  computeInvoiceFinancials,
  getTodayIso,
  isPlaceholderGstin,
  toPaise,
} from "@/lib/gst";
import {
  AccountTransfer,
  ActivityLogEntry,
  AppSettings,
  BusinessProfile,
  CreditNote,
  Customer,
  Expense,
  ExpenseCategory,
  ExpensePaymentMode,
  GstSlab,
  Invoice,
  InvoiceLineItem,
  InvoiceStatus,
  InvoiceTaxType,
  ItemService,
  MoneyAccount,
  MoneyAccountType,
  OtherIncome,
  OtherIncomeCategory,
  Payment,
  PaymentMode,
  Quote,
  QuoteStatus,
  RecurringExpenseFrequency,
  RecurringExpenseTemplate,
  RecurringFrequency,
  RecurringStatus,
  RecurringTemplate,
  UserAccount,
  UserRole,
} from "@/types/invoice";

export type DocCounterType = "invoice" | "quote" | "credit_note";

export interface NumberingCounter {
  docType: DocCounterType;
  prefix: string;
  nextNumber: number;
}

export interface PersistedState {
  businessProfile: BusinessProfile;
  customers: Customer[];
  items: ItemService[];
  invoices: Invoice[];
  quotes: Quote[];
  creditNotes: CreditNote[];
  recurringTemplates: RecurringTemplate[];
  payments: Payment[];
  expenseCategories: ExpenseCategory[];
  expenses: Expense[];
  otherIncomes: OtherIncome[];
  accounts: MoneyAccount[];
  transfers: AccountTransfer[];
  recurringExpenses: RecurringExpenseTemplate[];
  counters: Record<DocCounterType, NumberingCounter>;
  appSettings: AppSettings;
}

const DB_PATH = process.env.ADNEX_DB_PATH
  ? path.resolve(process.env.ADNEX_DB_PATH)
  : path.join(process.cwd(), "data", "adnex-invoice-real.db");
const DB_DIR = path.dirname(DB_PATH);
const ATTACHMENTS_DIR = process.env.ADNEX_ATTACHMENTS_DIR
  ? path.resolve(process.env.ADNEX_ATTACHMENTS_DIR)
  : path.join(DB_DIR, "attachments");
const BACKUPS_DIR = process.env.ADNEX_BACKUPS_DIR
  ? path.resolve(process.env.ADNEX_BACKUPS_DIR)
  : path.join(process.cwd(), "backups");

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

function verifyPasswordHash(
  password: string,
  salt: string,
  expectedHash: string
): boolean {
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, "hex");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

declare global {
  var __adnexSqliteDb: DatabaseSync | undefined;
}

function getDb(): DatabaseSync {
  if (globalThis.__adnexSqliteDb) {
    return globalThis.__adnexSqliteDb;
  }
  fs.mkdirSync(DB_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  initSchemaAndSeed(db);
  globalThis.__adnexSqliteDb = db;
  return db;
}

function withTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore rollback error
    }
    throw err;
  }
}

function initSchemaAndSeed(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS business_profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      business_name TEXT NOT NULL,
      address TEXT NOT NULL,
      state TEXT NOT NULL,
      gstin TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      bank_name TEXT NOT NULL,
      account_name TEXT NOT NULL,
      account_number TEXT NOT NULL,
      ifsc_code TEXT NOT NULL,
      branch TEXT NOT NULL,
      upi_id TEXT NOT NULL,
      invoice_terms TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS numbering_counters (
      doc_type TEXT PRIMARY KEY,
      prefix TEXT NOT NULL,
      next_number INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      business_name TEXT NOT NULL,
      state TEXT NOT NULL,
      gstin TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      hsn_sac TEXT NOT NULL,
      unit TEXT NOT NULL,
      rate_inr REAL NOT NULL,
      gst_slab INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,
      invoice_number TEXT UNIQUE NOT NULL,
      customer_id TEXT NOT NULL,
      invoice_date TEXT NOT NULL,
      due_date TEXT NOT NULL,
      tax_type TEXT NOT NULL,
      notes TEXT NOT NULL,
      terms TEXT NOT NULL,
      status TEXT NOT NULL,
      source_quote_id TEXT,
      source_recurring_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS invoice_lines (
      id TEXT PRIMARY KEY,
      invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      sort_order INTEGER NOT NULL,
      item_id TEXT,
      description TEXT NOT NULL,
      hsn_sac TEXT NOT NULL,
      quantity REAL NOT NULL,
      unit TEXT NOT NULL,
      rate_inr REAL NOT NULL,
      discount_inr REAL NOT NULL,
      gst_slab INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quotes (
      id TEXT PRIMARY KEY,
      quote_number TEXT UNIQUE NOT NULL,
      customer_id TEXT NOT NULL,
      quote_date TEXT NOT NULL,
      valid_till TEXT NOT NULL,
      tax_type TEXT NOT NULL,
      notes TEXT NOT NULL,
      terms TEXT NOT NULL,
      status TEXT NOT NULL,
      converted_invoice_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quote_lines (
      id TEXT PRIMARY KEY,
      quote_id TEXT NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
      sort_order INTEGER NOT NULL,
      item_id TEXT,
      description TEXT NOT NULL,
      hsn_sac TEXT NOT NULL,
      quantity REAL NOT NULL,
      unit TEXT NOT NULL,
      rate_inr REAL NOT NULL,
      discount_inr REAL NOT NULL,
      gst_slab INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS credit_notes (
      id TEXT PRIMARY KEY,
      credit_note_number TEXT UNIQUE NOT NULL,
      invoice_id TEXT NOT NULL,
      credit_date TEXT NOT NULL,
      reason TEXT NOT NULL,
      tax_type TEXT NOT NULL,
      notes TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS credit_note_lines (
      id TEXT PRIMARY KEY,
      credit_note_id TEXT NOT NULL REFERENCES credit_notes(id) ON DELETE CASCADE,
      sort_order INTEGER NOT NULL,
      item_id TEXT,
      description TEXT NOT NULL,
      hsn_sac TEXT NOT NULL,
      quantity REAL NOT NULL,
      unit TEXT NOT NULL,
      rate_inr REAL NOT NULL,
      discount_inr REAL NOT NULL,
      gst_slab INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recurring_templates (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      customer_id TEXT NOT NULL,
      frequency TEXT NOT NULL,
      next_invoice_date TEXT NOT NULL,
      tax_type TEXT NOT NULL,
      notes TEXT NOT NULL,
      terms TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recurring_lines (
      id TEXT PRIMARY KEY,
      template_id TEXT NOT NULL REFERENCES recurring_templates(id) ON DELETE CASCADE,
      sort_order INTEGER NOT NULL,
      item_id TEXT,
      description TEXT NOT NULL,
      hsn_sac TEXT NOT NULL,
      quantity REAL NOT NULL,
      unit TEXT NOT NULL,
      rate_inr REAL NOT NULL,
      discount_inr REAL NOT NULL,
      gst_slab INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      invoice_id TEXT NOT NULL,
      payment_date TEXT NOT NULL,
      amount_inr REAL NOT NULL,
      mode TEXT NOT NULL,
      note TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      role TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      language TEXT NOT NULL DEFAULT 'en',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      default_due_days INTEGER NOT NULL DEFAULT 15,
      default_tax_type TEXT NOT NULL DEFAULT 'regular'
    );

    CREATE TABLE IF NOT EXISTS activity_log (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      user_name TEXT NOT NULL,
      user_role TEXT NOT NULL,
      action TEXT NOT NULL,
      detail TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS expense_categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      expense_date TEXT NOT NULL,
      category_id TEXT NOT NULL REFERENCES expense_categories(id),
      vendor_name TEXT NOT NULL DEFAULT '',
      amount_inr REAL NOT NULL,
      payment_mode TEXT NOT NULL,
      reference TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      vendor_gstin TEXT NOT NULL DEFAULT '',
      gst_rate REAL NOT NULL DEFAULT 0,
      gst_amount_inr REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS other_income (
      id TEXT PRIMARY KEY,
      income_date TEXT NOT NULL,
      category TEXT NOT NULL,
      received_from TEXT NOT NULL DEFAULT '',
      amount_inr REAL NOT NULL,
      payment_mode TEXT NOT NULL,
      reference TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS money_accounts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL,
      opening_balance_inr REAL NOT NULL DEFAULT 0,
      opening_date TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS account_transfers (
      id TEXT PRIMARY KEY,
      transfer_date TEXT NOT NULL,
      from_account_id TEXT NOT NULL REFERENCES money_accounts(id),
      to_account_id TEXT NOT NULL REFERENCES money_accounts(id),
      amount_inr REAL NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recurring_expenses (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category_id TEXT NOT NULL REFERENCES expense_categories(id),
      vendor_name TEXT NOT NULL DEFAULT '',
      amount_inr REAL NOT NULL,
      payment_mode TEXT NOT NULL,
      account_id TEXT NOT NULL DEFAULT 'acc-cash',
      frequency TEXT NOT NULL,
      start_date TEXT NOT NULL,
      next_due_date TEXT NOT NULL,
      end_date TEXT,
      status TEXT NOT NULL DEFAULT 'Active',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
  `);

  try {
    db.exec("ALTER TABLE business_profile ADD COLUMN phone TEXT NOT NULL DEFAULT ''");
  } catch {
    // column already exists
  }
  try {
    db.exec("ALTER TABLE business_profile ADD COLUMN email TEXT NOT NULL DEFAULT ''");
  } catch {
    // column already exists
  }
  try {
    db.exec("ALTER TABLE payments ADD COLUMN account_id TEXT NOT NULL DEFAULT 'acc-cash'");
  } catch {
    // column already exists
  }
  try {
    db.exec("ALTER TABLE expenses ADD COLUMN account_id TEXT NOT NULL DEFAULT 'acc-cash'");
  } catch {
    // column already exists
  }
  try {
    db.exec("ALTER TABLE other_income ADD COLUMN account_id TEXT NOT NULL DEFAULT 'acc-cash'");
  } catch {
    // column already exists
  }
  for (const stmt of [
    "ALTER TABLE expenses ADD COLUMN attachment_filename TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE expenses ADD COLUMN attachment_mime TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE expenses ADD COLUMN attachment_size INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE expenses ADD COLUMN attachment_stored_name TEXT NOT NULL DEFAULT ''",
  ]) {
    try {
      db.exec(stmt);
    } catch {
      // column already exists
    }
  }

  withTransaction(db, () => {
    const row = db
      .prepare("SELECT COUNT(*) AS count FROM business_profile")
      .get() as { count: number };

    if (row.count === 0) {
      db.prepare(
        `INSERT INTO business_profile (
          id, business_name, address, state, gstin, phone, email,
          bank_name, account_name, account_number, ifsc_code, branch, upi_id, invoice_terms
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        DEFAULT_BUSINESS_PROFILE.businessName,
        DEFAULT_BUSINESS_PROFILE.address,
        DEFAULT_BUSINESS_PROFILE.state,
        DEFAULT_BUSINESS_PROFILE.gstin,
        DEFAULT_BUSINESS_PROFILE.phone,
        DEFAULT_BUSINESS_PROFILE.email,
        DEFAULT_BUSINESS_PROFILE.bankName,
        DEFAULT_BUSINESS_PROFILE.accountName,
        DEFAULT_BUSINESS_PROFILE.accountNumber,
        DEFAULT_BUSINESS_PROFILE.ifscCode,
        DEFAULT_BUSINESS_PROFILE.branch,
        DEFAULT_BUSINESS_PROFILE.upiId,
        DEFAULT_BUSINESS_PROFILE.invoiceTerms
      );
    }

    const counterCount = db
      .prepare("SELECT COUNT(*) AS count FROM numbering_counters")
      .get() as { count: number };
    if (counterCount.count === 0) {
      const insertCounter = db.prepare(
        "INSERT INTO numbering_counters (doc_type, prefix, next_number) VALUES (?, ?, ?)"
      );
      insertCounter.run("invoice", "INV-", 1001);
      insertCounter.run("quote", "QT-", 1001);
      insertCounter.run("credit_note", "CN-", 1001);
    }

    const settingsCount = db
      .prepare("SELECT COUNT(*) AS count FROM app_settings")
      .get() as { count: number };
    if (settingsCount.count === 0) {
      db.prepare(
        "INSERT INTO app_settings (id, default_due_days, default_tax_type) VALUES (1, 15, 'no_gst')"
      ).run();
    }

    const expCatCount = db
      .prepare("SELECT COUNT(*) AS count FROM expense_categories")
      .get() as { count: number };
    if (expCatCount.count === 0) {
      const defaultCategories = [
        "Rent",
        "Salary & Wages",
        "Internet & Phone",
        "Software & Subscriptions",
        "Travel & Fuel",
        "Food & Refreshments",
        "Marketing & Ads",
        "Office Supplies",
        "Electricity & Utilities",
        "Maintenance",
        "Professional Fees",
        "Bank Charges",
        "Taxes & Fees",
        "Miscellaneous",
      ];
      const insertCat = db.prepare(
        "INSERT INTO expense_categories (id, name, is_active, created_at) VALUES (?, ?, 1, ?)"
      );
      const now = new Date().toISOString();
      defaultCategories.forEach((catName, idx) => {
        insertCat.run(`expcat-${idx + 1}`, catName, now);
      });
    }

    const accCount = db
      .prepare("SELECT COUNT(*) AS count FROM money_accounts")
      .get() as { count: number };
    if (accCount.count === 0) {
      const now = new Date().toISOString();
      const todayIso = getTodayIso();
      const insertAcc = db.prepare(
        `INSERT INTO money_accounts (
          id, name, type, opening_balance_inr, opening_date, notes, is_active, created_at
        ) VALUES (?, ?, ?, 0, ?, '', 1, ?)`
      );
      insertAcc.run("acc-cash", "Cash in Hand", "Cash", todayIso, now);
      insertAcc.run("acc-bank", "Bank Account", "Bank", todayIso, now);
    }
  });
}

function mapLineRow(r: Record<string, unknown>): InvoiceLineItem {
  return {
    id: String(r.id),
    itemId: r.item_id ? String(r.item_id) : undefined,
    description: String(r.description),
    hsnSac: String(r.hsn_sac),
    quantity: Number(r.quantity),
    unit: String(r.unit),
    rateInr: Number(r.rate_inr),
    discountInr: Number(r.discount_inr),
    gstSlab: Number(r.gst_slab) as GstSlab,
  };
}

function groupLinesByParent(
  rows: Array<Record<string, unknown>>,
  parentKey: string
): Map<string, InvoiceLineItem[]> {
  const map = new Map<string, InvoiceLineItem[]>();
  for (const r of rows) {
    const key = String(r[parentKey]);
    const list = map.get(key) ?? [];
    list.push(mapLineRow(r));
    map.set(key, list);
  }
  return map;
}

export function getFullState(): PersistedState {
  const db = getDb();

  const bpRow = db
    .prepare("SELECT * FROM business_profile WHERE id = 1")
    .get() as Record<string, unknown>;
  const businessProfile: BusinessProfile = {
    businessName: String(bpRow.business_name),
    address: String(bpRow.address),
    state: String(bpRow.state),
    gstin: String(bpRow.gstin),
    phone: String(bpRow.phone ?? ""),
    email: String(bpRow.email ?? ""),
    bankName: String(bpRow.bank_name),
    accountName: String(bpRow.account_name),
    accountNumber: String(bpRow.account_number),
    ifscCode: String(bpRow.ifsc_code),
    branch: String(bpRow.branch),
    upiId: String(bpRow.upi_id),
    invoiceTerms: String(bpRow.invoice_terms),
  };

  const counterRows = db
    .prepare("SELECT * FROM numbering_counters")
    .all() as Array<Record<string, unknown>>;
  const counters = {} as Record<DocCounterType, NumberingCounter>;
  for (const c of counterRows) {
    const docType = String(c.doc_type) as DocCounterType;
    counters[docType] = {
      docType,
      prefix: String(c.prefix),
      nextNumber: Number(c.next_number),
    };
  }

  const customers: Customer[] = (
    db
      .prepare("SELECT * FROM customers ORDER BY created_at DESC")
      .all() as Array<Record<string, unknown>>
  ).map((c) => ({
    id: String(c.id),
    name: String(c.name),
    businessName: String(c.business_name),
    state: String(c.state),
    gstin: String(c.gstin),
    phone: String(c.phone),
    email: c.email ? String(c.email) : undefined,
  }));

  const items: ItemService[] = (
    db
      .prepare("SELECT * FROM items ORDER BY created_at DESC")
      .all() as Array<Record<string, unknown>>
  ).map((it) => ({
    id: String(it.id),
    name: String(it.name),
    hsnSac: String(it.hsn_sac),
    unit: String(it.unit),
    rateInr: Number(it.rate_inr),
    gstSlab: Number(it.gst_slab) as GstSlab,
  }));

  const invLineMap = groupLinesByParent(
    db
      .prepare("SELECT * FROM invoice_lines ORDER BY sort_order ASC")
      .all() as Array<Record<string, unknown>>,
    "invoice_id"
  );
  const invoices: Invoice[] = (
    db
      .prepare("SELECT * FROM invoices ORDER BY created_at DESC")
      .all() as Array<Record<string, unknown>>
  ).map((inv) => ({
    id: String(inv.id),
    invoiceNumber: String(inv.invoice_number),
    customerId: String(inv.customer_id),
    invoiceDate: String(inv.invoice_date),
    dueDate: String(inv.due_date),
    taxType: String(inv.tax_type) as InvoiceTaxType,
    lines: invLineMap.get(String(inv.id)) ?? [],
    notes: String(inv.notes),
    terms: String(inv.terms),
    status: String(inv.status) as InvoiceStatus,
    sourceQuoteId: inv.source_quote_id ? String(inv.source_quote_id) : undefined,
    sourceRecurringId: inv.source_recurring_id
      ? String(inv.source_recurring_id)
      : undefined,
    createdAt: String(inv.created_at),
  }));

  const qLineMap = groupLinesByParent(
    db
      .prepare("SELECT * FROM quote_lines ORDER BY sort_order ASC")
      .all() as Array<Record<string, unknown>>,
    "quote_id"
  );
  const quotes: Quote[] = (
    db
      .prepare("SELECT * FROM quotes ORDER BY created_at DESC")
      .all() as Array<Record<string, unknown>>
  ).map((q) => ({
    id: String(q.id),
    quoteNumber: String(q.quote_number),
    customerId: String(q.customer_id),
    quoteDate: String(q.quote_date),
    validTill: String(q.valid_till),
    taxType: String(q.tax_type) as InvoiceTaxType,
    lines: qLineMap.get(String(q.id)) ?? [],
    notes: String(q.notes),
    terms: String(q.terms),
    status: String(q.status) as QuoteStatus,
    convertedInvoiceId: q.converted_invoice_id
      ? String(q.converted_invoice_id)
      : undefined,
    createdAt: String(q.created_at),
  }));

  const cnLineMap = groupLinesByParent(
    db
      .prepare("SELECT * FROM credit_note_lines ORDER BY sort_order ASC")
      .all() as Array<Record<string, unknown>>,
    "credit_note_id"
  );
  const creditNotes: CreditNote[] = (
    db
      .prepare("SELECT * FROM credit_notes ORDER BY created_at DESC")
      .all() as Array<Record<string, unknown>>
  ).map((cn) => ({
    id: String(cn.id),
    creditNoteNumber: String(cn.credit_note_number),
    invoiceId: String(cn.invoice_id),
    creditDate: String(cn.credit_date),
    reason: String(cn.reason),
    taxType: String(cn.tax_type) as InvoiceTaxType,
    lines: cnLineMap.get(String(cn.id)) ?? [],
    notes: String(cn.notes),
    status: String(cn.status) as "Draft" | "Issued",
    createdAt: String(cn.created_at),
  }));

  const recLineMap = groupLinesByParent(
    db
      .prepare("SELECT * FROM recurring_lines ORDER BY sort_order ASC")
      .all() as Array<Record<string, unknown>>,
    "template_id"
  );
  const recurringTemplates: RecurringTemplate[] = (
    db
      .prepare("SELECT * FROM recurring_templates ORDER BY created_at DESC")
      .all() as Array<Record<string, unknown>>
  ).map((tpl) => ({
    id: String(tpl.id),
    name: String(tpl.name),
    customerId: String(tpl.customer_id),
    frequency: String(tpl.frequency) as RecurringFrequency,
    nextInvoiceDate: String(tpl.next_invoice_date),
    taxType: String(tpl.tax_type) as InvoiceTaxType,
    lines: recLineMap.get(String(tpl.id)) ?? [],
    notes: String(tpl.notes),
    terms: String(tpl.terms),
    status: String(tpl.status) as RecurringStatus,
    createdAt: String(tpl.created_at),
  }));

  const payments: Payment[] = (
    db
      .prepare("SELECT * FROM payments ORDER BY created_at DESC")
      .all() as Array<Record<string, unknown>>
  ).map((p) => ({
    id: String(p.id),
    invoiceId: String(p.invoice_id),
    paymentDate: String(p.payment_date),
    amountInr: Number(p.amount_inr),
    mode: String(p.mode) as PaymentMode,
    accountId: String(p.account_id ?? "acc-cash"),
    note: String(p.note),
    createdAt: String(p.created_at),
  }));

  const settingsRow = db
    .prepare("SELECT * FROM app_settings WHERE id = 1")
    .get() as Record<string, unknown> | undefined;
  const appSettings: AppSettings = settingsRow
    ? {
        defaultDueDays: Number(settingsRow.default_due_days),
        defaultTaxType: String(settingsRow.default_tax_type) as InvoiceTaxType,
      }
    : { defaultDueDays: 15, defaultTaxType: "regular" };

  const expenseCategoryRows = db
    .prepare("SELECT * FROM expense_categories ORDER BY name ASC")
    .all() as Array<Record<string, unknown>>;
  const expenseCategories: ExpenseCategory[] = expenseCategoryRows.map((c) => ({
    id: String(c.id),
    name: String(c.name),
    isActive: Number(c.is_active) === 1,
    createdAt: String(c.created_at),
  }));

  const expenseRows = db
    .prepare("SELECT * FROM expenses ORDER BY expense_date DESC, created_at DESC")
    .all() as Array<Record<string, unknown>>;
  const expenses: Expense[] = expenseRows.map((e) => ({
    id: String(e.id),
    expenseDate: String(e.expense_date),
    categoryId: String(e.category_id),
    vendorName: String(e.vendor_name ?? ""),
    amountInr: Number(e.amount_inr),
    paymentMode: String(e.payment_mode) as ExpensePaymentMode,
    accountId: String(e.account_id ?? "acc-cash"),
    reference: String(e.reference ?? ""),
    notes: String(e.notes ?? ""),
    vendorGstin: String(e.vendor_gstin ?? ""),
    gstRate: Number(e.gst_rate ?? 0),
    gstAmountInr: Number(e.gst_amount_inr ?? 0),
    attachmentFilename: String(e.attachment_filename ?? "") || undefined,
    attachmentMime: String(e.attachment_mime ?? "") || undefined,
    attachmentSize: Number(e.attachment_size ?? 0) || undefined,
    createdAt: String(e.created_at),
  }));

  const otherIncomeRows = db
    .prepare("SELECT * FROM other_income ORDER BY income_date DESC, created_at DESC")
    .all() as Array<Record<string, unknown>>;
  const otherIncomes: OtherIncome[] = otherIncomeRows.map((o) => ({
    id: String(o.id),
    incomeDate: String(o.income_date),
    category: String(o.category) as OtherIncomeCategory,
    receivedFrom: String(o.received_from ?? ""),
    amountInr: Number(o.amount_inr),
    paymentMode: String(o.payment_mode) as ExpensePaymentMode,
    accountId: String(o.account_id ?? "acc-cash"),
    reference: String(o.reference ?? ""),
    notes: String(o.notes ?? ""),
    createdAt: String(o.created_at),
  }));

  const accountRows = db
    .prepare("SELECT * FROM money_accounts ORDER BY created_at ASC")
    .all() as Array<Record<string, unknown>>;
  const accounts: MoneyAccount[] = accountRows.map((a) => ({
    id: String(a.id),
    name: String(a.name),
    type: String(a.type) as MoneyAccountType,
    openingBalanceInr: Number(a.opening_balance_inr ?? 0),
    openingDate: String(a.opening_date),
    notes: String(a.notes ?? ""),
    isActive: Number(a.is_active) === 1,
    createdAt: String(a.created_at),
  }));

  const transferRows = db
    .prepare("SELECT * FROM account_transfers ORDER BY transfer_date DESC, created_at DESC")
    .all() as Array<Record<string, unknown>>;
  const transfers: AccountTransfer[] = transferRows.map((tr) => ({
    id: String(tr.id),
    transferDate: String(tr.transfer_date),
    fromAccountId: String(tr.from_account_id),
    toAccountId: String(tr.to_account_id),
    amountInr: Number(tr.amount_inr),
    notes: String(tr.notes ?? ""),
    createdAt: String(tr.created_at),
  }));

  const recurringExpenseRows = db
    .prepare("SELECT * FROM recurring_expenses ORDER BY next_due_date ASC, created_at DESC")
    .all() as Array<Record<string, unknown>>;
  const recurringExpenses: RecurringExpenseTemplate[] = recurringExpenseRows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    categoryId: String(r.category_id),
    vendorName: String(r.vendor_name ?? ""),
    amountInr: Number(r.amount_inr),
    paymentMode: String(r.payment_mode) as ExpensePaymentMode,
    accountId: String(r.account_id ?? "acc-cash"),
    frequency: String(r.frequency) as RecurringExpenseFrequency,
    startDate: String(r.start_date),
    nextDueDate: String(r.next_due_date),
    endDate: r.end_date ? String(r.end_date) : undefined,
    status: String(r.status) as RecurringStatus,
    notes: String(r.notes ?? ""),
    createdAt: String(r.created_at),
  }));

  return {
    businessProfile,
    customers,
    items,
    invoices,
    quotes,
    creditNotes,
    recurringTemplates,
    payments,
    expenseCategories,
    expenses,
    otherIncomes,
    accounts,
    transfers,
    recurringExpenses,
    counters,
    appSettings,
  };
}

function advanceCounterIfMatched(
  db: DatabaseSync,
  docType: DocCounterType,
  usedNumber: string
): void {
  const counter = db
    .prepare("SELECT prefix, next_number FROM numbering_counters WHERE doc_type = ?")
    .get(docType) as { prefix: string; next_number: number } | undefined;
  if (!counter) return;
  const match = usedNumber.trim().match(/(\d+)$/);
  if (!match) return;
  const num = parseInt(match[1], 10);
  if (Number.isFinite(num) && num >= counter.next_number) {
    db.prepare(
      "UPDATE numbering_counters SET next_number = ? WHERE doc_type = ?"
    ).run(num + 1, docType);
  }
}

export function dbUpdateBusinessProfile(profile: BusinessProfile): void {
  const db = getDb();
  withTransaction(db, () => {
    db.prepare(
      `UPDATE business_profile SET
        business_name = ?, address = ?, state = ?, gstin = ?, phone = ?, email = ?,
        bank_name = ?, account_name = ?, account_number = ?, ifsc_code = ?,
        branch = ?, upi_id = ?, invoice_terms = ?
       WHERE id = 1`
    ).run(
      profile.businessName,
      profile.address,
      profile.state,
      profile.gstin,
      profile.phone ?? "",
      profile.email ?? "",
      profile.bankName,
      profile.accountName,
      profile.accountNumber,
      profile.ifscCode,
      profile.branch,
      profile.upiId,
      profile.invoiceTerms
    );

    if (!isPlaceholderGstin(profile.gstin)) {
      const s = db
        .prepare("SELECT default_tax_type FROM app_settings WHERE id = 1")
        .get() as { default_tax_type: string } | undefined;
      if (s && s.default_tax_type === "no_gst") {
        db.prepare(
          "UPDATE app_settings SET default_tax_type = 'regular' WHERE id = 1"
        ).run();
      }
    }
  });
}

export function dbAddCustomer(customer: Omit<Customer, "id">): Customer {
  const db = getDb();
  const created: Customer = { ...customer, id: `cust-${Date.now()}` };
  db.prepare(
    `INSERT INTO customers (id, name, business_name, state, gstin, phone, email, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    created.id,
    created.name,
    created.businessName,
    created.state,
    created.gstin,
    created.phone,
    created.email ?? null,
    new Date().toISOString()
  );
  return created;
}

export function dbAddItem(item: Omit<ItemService, "id">): ItemService {
  const db = getDb();
  const created: ItemService = { ...item, id: `item-${Date.now()}` };
  db.prepare(
    `INSERT INTO items (id, name, hsn_sac, unit, rate_inr, gst_slab, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    created.id,
    created.name,
    created.hsnSac,
    created.unit,
    created.rateInr,
    created.gstSlab,
    new Date().toISOString()
  );
  return created;
}

export function dbAddInvoice(
  invoice: Omit<Invoice, "id" | "createdAt">
): Invoice {
  const db = getDb();
  return withTransaction(db, () => {
    const dup = db
      .prepare("SELECT id FROM invoices WHERE LOWER(invoice_number) = LOWER(?)")
      .get(invoice.invoiceNumber.trim());
    if (dup) {
      throw new Error(
        `Invoice number "${invoice.invoiceNumber.trim()}" already exists. Please use a unique number.`
      );
    }

    const created: Invoice = {
      ...invoice,
      invoiceNumber: invoice.invoiceNumber.trim(),
      id: `inv-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };

    db.prepare(
      `INSERT INTO invoices (
        id, invoice_number, customer_id, invoice_date, due_date, tax_type,
        notes, terms, status, source_quote_id, source_recurring_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      created.id,
      created.invoiceNumber,
      created.customerId,
      created.invoiceDate,
      created.dueDate,
      created.taxType,
      created.notes,
      created.terms,
      created.status,
      created.sourceQuoteId ?? null,
      created.sourceRecurringId ?? null,
      created.createdAt
    );

    const insertLine = db.prepare(
      `INSERT INTO invoice_lines (
        id, invoice_id, sort_order, item_id, description, hsn_sac,
        quantity, unit, rate_inr, discount_inr, gst_slab
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    created.lines.forEach((l, idx) => {
      insertLine.run(
        l.id || `line-${Date.now()}-${idx}`,
        created.id,
        idx,
        l.itemId ?? null,
        l.description,
        l.hsnSac,
        l.quantity,
        l.unit,
        l.rateInr,
        l.discountInr,
        l.gstSlab
      );
    });

    advanceCounterIfMatched(db, "invoice", created.invoiceNumber);
    return created;
  });
}

export function dbUpdateInvoice(
  id: string,
  invoice: Omit<Invoice, "id" | "createdAt">
): void {
  const db = getDb();
  withTransaction(db, () => {
    const dup = db
      .prepare(
        "SELECT id FROM invoices WHERE LOWER(invoice_number) = LOWER(?) AND id != ?"
      )
      .get(invoice.invoiceNumber.trim(), id);
    if (dup) {
      throw new Error(
        `Invoice number "${invoice.invoiceNumber.trim()}" already exists. Please use a unique number.`
      );
    }

    db.prepare(
      `UPDATE invoices SET
        invoice_number = ?, customer_id = ?, invoice_date = ?, due_date = ?,
        tax_type = ?, notes = ?, terms = ?, status = ?
       WHERE id = ?`
    ).run(
      invoice.invoiceNumber.trim(),
      invoice.customerId,
      invoice.invoiceDate,
      invoice.dueDate,
      invoice.taxType,
      invoice.notes,
      invoice.terms,
      invoice.status,
      id
    );

    db.prepare("DELETE FROM invoice_lines WHERE invoice_id = ?").run(id);
    const insertLine = db.prepare(
      `INSERT INTO invoice_lines (
        id, invoice_id, sort_order, item_id, description, hsn_sac,
        quantity, unit, rate_inr, discount_inr, gst_slab
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    invoice.lines.forEach((l, idx) => {
      insertLine.run(
        l.id || `line-${Date.now()}-${idx}`,
        id,
        idx,
        l.itemId ?? null,
        l.description,
        l.hsnSac,
        l.quantity,
        l.unit,
        l.rateInr,
        l.discountInr,
        l.gstSlab
      );
    });

    advanceCounterIfMatched(db, "invoice", invoice.invoiceNumber.trim());
  });
}

export function dbMarkInvoiceAsSent(id: string): void {
  const db = getDb();
  db.prepare("UPDATE invoices SET status = 'Sent' WHERE id = ?").run(id);
}

export function dbAddQuote(quote: Omit<Quote, "id" | "createdAt">): Quote {
  const db = getDb();
  return withTransaction(db, () => {
    const dup = db
      .prepare("SELECT id FROM quotes WHERE LOWER(quote_number) = LOWER(?)")
      .get(quote.quoteNumber.trim());
    if (dup) {
      throw new Error(
        `Quote number "${quote.quoteNumber.trim()}" already exists. Please use a unique number.`
      );
    }

    const created: Quote = {
      ...quote,
      quoteNumber: quote.quoteNumber.trim(),
      id: `qt-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };

    db.prepare(
      `INSERT INTO quotes (
        id, quote_number, customer_id, quote_date, valid_till, tax_type,
        notes, terms, status, converted_invoice_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      created.id,
      created.quoteNumber,
      created.customerId,
      created.quoteDate,
      created.validTill,
      created.taxType,
      created.notes,
      created.terms,
      created.status,
      created.convertedInvoiceId ?? null,
      created.createdAt
    );

    const insertLine = db.prepare(
      `INSERT INTO quote_lines (
        id, quote_id, sort_order, item_id, description, hsn_sac,
        quantity, unit, rate_inr, discount_inr, gst_slab
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    created.lines.forEach((l, idx) => {
      insertLine.run(
        l.id || `qline-${Date.now()}-${idx}`,
        created.id,
        idx,
        l.itemId ?? null,
        l.description,
        l.hsnSac,
        l.quantity,
        l.unit,
        l.rateInr,
        l.discountInr,
        l.gstSlab
      );
    });

    advanceCounterIfMatched(db, "quote", created.quoteNumber);
    return created;
  });
}

export function dbUpdateQuote(
  id: string,
  quote: Omit<Quote, "id" | "createdAt">
): void {
  const db = getDb();
  withTransaction(db, () => {
    const dup = db
      .prepare(
        "SELECT id FROM quotes WHERE LOWER(quote_number) = LOWER(?) AND id != ?"
      )
      .get(quote.quoteNumber.trim(), id);
    if (dup) {
      throw new Error(
        `Quote number "${quote.quoteNumber.trim()}" already exists. Please use a unique number.`
      );
    }

    db.prepare(
      `UPDATE quotes SET
        quote_number = ?, customer_id = ?, quote_date = ?, valid_till = ?,
        tax_type = ?, notes = ?, terms = ?, status = ?
       WHERE id = ?`
    ).run(
      quote.quoteNumber.trim(),
      quote.customerId,
      quote.quoteDate,
      quote.validTill,
      quote.taxType,
      quote.notes,
      quote.terms,
      quote.status,
      id
    );

    db.prepare("DELETE FROM quote_lines WHERE quote_id = ?").run(id);
    const insertLine = db.prepare(
      `INSERT INTO quote_lines (
        id, quote_id, sort_order, item_id, description, hsn_sac,
        quantity, unit, rate_inr, discount_inr, gst_slab
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    quote.lines.forEach((l, idx) => {
      insertLine.run(
        l.id || `qline-${Date.now()}-${idx}`,
        id,
        idx,
        l.itemId ?? null,
        l.description,
        l.hsnSac,
        l.quantity,
        l.unit,
        l.rateInr,
        l.discountInr,
        l.gstSlab
      );
    });

    advanceCounterIfMatched(db, "quote", quote.quoteNumber.trim());
  });
}

export function dbConvertQuoteToInvoice(quoteId: string): Invoice {
  const db = getDb();
  return withTransaction(db, () => {
    const qRow = db
      .prepare("SELECT * FROM quotes WHERE id = ?")
      .get(quoteId) as Record<string, unknown> | undefined;
    if (!qRow) throw new Error("Quote not found.");
    if (String(qRow.status) === "Converted" || qRow.converted_invoice_id) {
      throw new Error("This quote has already been converted.");
    }
    if (String(qRow.status) !== "Sent" && String(qRow.status) !== "Accepted") {
      throw new Error(
        "Only Sent or Accepted quotes can be converted to an invoice."
      );
    }

    const qLines = (
      db
        .prepare("SELECT * FROM quote_lines WHERE quote_id = ? ORDER BY sort_order ASC")
        .all(quoteId) as Array<Record<string, unknown>>
    ).map(mapLineRow);

    const counter = db
      .prepare("SELECT prefix, next_number FROM numbering_counters WHERE doc_type = 'invoice'")
      .get() as { prefix: string; next_number: number };
    const invoiceNumber = `${counter.prefix}${counter.next_number}`;
    const today = getTodayIso();
    const dueDate = advanceDateByFrequency(today, "Monthly");
    const created: Invoice = {
      id: `inv-${Date.now()}`,
      invoiceNumber,
      customerId: String(qRow.customer_id),
      invoiceDate: today,
      dueDate,
      taxType: String(qRow.tax_type) as InvoiceTaxType,
      lines: qLines.map((l, idx) => ({
        ...l,
        id: `line-${Date.now()}-${idx}`,
      })),
      notes: String(qRow.notes),
      terms: String(qRow.terms),
      status: "Draft",
      sourceQuoteId: quoteId,
      createdAt: new Date().toISOString(),
    };

    db.prepare(
      `INSERT INTO invoices (
        id, invoice_number, customer_id, invoice_date, due_date, tax_type,
        notes, terms, status, source_quote_id, source_recurring_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      created.id,
      created.invoiceNumber,
      created.customerId,
      created.invoiceDate,
      created.dueDate,
      created.taxType,
      created.notes,
      created.terms,
      created.status,
      created.sourceQuoteId ?? null,
      null,
      created.createdAt
    );

    const insertLine = db.prepare(
      `INSERT INTO invoice_lines (
        id, invoice_id, sort_order, item_id, description, hsn_sac,
        quantity, unit, rate_inr, discount_inr, gst_slab
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    created.lines.forEach((l, idx) => {
      insertLine.run(
        l.id,
        created.id,
        idx,
        l.itemId ?? null,
        l.description,
        l.hsnSac,
        l.quantity,
        l.unit,
        l.rateInr,
        l.discountInr,
        l.gstSlab
      );
    });

    db.prepare(
      "UPDATE numbering_counters SET next_number = ? WHERE doc_type = 'invoice'"
    ).run(counter.next_number + 1);

    db.prepare(
      "UPDATE quotes SET status = 'Converted', converted_invoice_id = ? WHERE id = ?"
    ).run(created.id, quoteId);

    return created;
  });
}

export function dbAddCreditNote(
  cn: Omit<CreditNote, "id" | "createdAt">
): CreditNote {
  const db = getDb();
  return withTransaction(db, () => {
    const dup = db
      .prepare(
        "SELECT id FROM credit_notes WHERE LOWER(credit_note_number) = LOWER(?)"
      )
      .get(cn.creditNoteNumber.trim());
    if (dup) {
      throw new Error(
        `Credit note number "${cn.creditNoteNumber.trim()}" already exists.`
      );
    }

    const created: CreditNote = {
      ...cn,
      creditNoteNumber: cn.creditNoteNumber.trim(),
      id: `cn-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };

    db.prepare(
      `INSERT INTO credit_notes (
        id, credit_note_number, invoice_id, credit_date, reason, tax_type,
        notes, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      created.id,
      created.creditNoteNumber,
      created.invoiceId,
      created.creditDate,
      created.reason,
      created.taxType,
      created.notes,
      created.status,
      created.createdAt
    );

    const insertLine = db.prepare(
      `INSERT INTO credit_note_lines (
        id, credit_note_id, sort_order, item_id, description, hsn_sac,
        quantity, unit, rate_inr, discount_inr, gst_slab
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    created.lines.forEach((l, idx) => {
      insertLine.run(
        l.id || `cnline-${Date.now()}-${idx}`,
        created.id,
        idx,
        l.itemId ?? null,
        l.description,
        l.hsnSac,
        l.quantity,
        l.unit,
        l.rateInr,
        l.discountInr,
        l.gstSlab
      );
    });

    advanceCounterIfMatched(db, "credit_note", created.creditNoteNumber);
    return created;
  });
}

export function dbUpdateCreditNote(
  id: string,
  cn: Omit<CreditNote, "id" | "createdAt">
): void {
  const db = getDb();
  withTransaction(db, () => {
    const dup = db
      .prepare(
        "SELECT id FROM credit_notes WHERE LOWER(credit_note_number) = LOWER(?) AND id != ?"
      )
      .get(cn.creditNoteNumber.trim(), id);
    if (dup) {
      throw new Error(
        `Credit note number "${cn.creditNoteNumber.trim()}" already exists.`
      );
    }

    db.prepare(
      `UPDATE credit_notes SET
        credit_note_number = ?, invoice_id = ?, credit_date = ?, reason = ?,
        tax_type = ?, notes = ?, status = ?
       WHERE id = ?`
    ).run(
      cn.creditNoteNumber.trim(),
      cn.invoiceId,
      cn.creditDate,
      cn.reason,
      cn.taxType,
      cn.notes,
      cn.status,
      id
    );

    db.prepare("DELETE FROM credit_note_lines WHERE credit_note_id = ?").run(
      id
    );
    const insertLine = db.prepare(
      `INSERT INTO credit_note_lines (
        id, credit_note_id, sort_order, item_id, description, hsn_sac,
        quantity, unit, rate_inr, discount_inr, gst_slab
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    cn.lines.forEach((l, idx) => {
      insertLine.run(
        l.id || `cnline-${Date.now()}-${idx}`,
        id,
        idx,
        l.itemId ?? null,
        l.description,
        l.hsnSac,
        l.quantity,
        l.unit,
        l.rateInr,
        l.discountInr,
        l.gstSlab
      );
    });

    advanceCounterIfMatched(db, "credit_note", cn.creditNoteNumber.trim());
  });
}

export function dbIssueCreditNote(id: string): void {
  const db = getDb();
  db.prepare("UPDATE credit_notes SET status = 'Issued' WHERE id = ?").run(id);
}

export function dbAddRecurringTemplate(
  tpl: Omit<RecurringTemplate, "id" | "createdAt">
): RecurringTemplate {
  const db = getDb();
  return withTransaction(db, () => {
    const created: RecurringTemplate = {
      ...tpl,
      id: `rec-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    db.prepare(
      `INSERT INTO recurring_templates (
        id, name, customer_id, frequency, next_invoice_date, tax_type,
        notes, terms, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      created.id,
      created.name,
      created.customerId,
      created.frequency,
      created.nextInvoiceDate,
      created.taxType,
      created.notes,
      created.terms,
      created.status,
      created.createdAt
    );

    const insertLine = db.prepare(
      `INSERT INTO recurring_lines (
        id, template_id, sort_order, item_id, description, hsn_sac,
        quantity, unit, rate_inr, discount_inr, gst_slab
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    created.lines.forEach((l, idx) => {
      insertLine.run(
        l.id || `recline-${Date.now()}-${idx}`,
        created.id,
        idx,
        l.itemId ?? null,
        l.description,
        l.hsnSac,
        l.quantity,
        l.unit,
        l.rateInr,
        l.discountInr,
        l.gstSlab
      );
    });

    return created;
  });
}

export function dbUpdateRecurringTemplate(
  id: string,
  tpl: Omit<RecurringTemplate, "id" | "createdAt">
): void {
  const db = getDb();
  withTransaction(db, () => {
    db.prepare(
      `UPDATE recurring_templates SET
        name = ?, customer_id = ?, frequency = ?, next_invoice_date = ?,
        tax_type = ?, notes = ?, terms = ?, status = ?
       WHERE id = ?`
    ).run(
      tpl.name,
      tpl.customerId,
      tpl.frequency,
      tpl.nextInvoiceDate,
      tpl.taxType,
      tpl.notes,
      tpl.terms,
      tpl.status,
      id
    );

    db.prepare("DELETE FROM recurring_lines WHERE template_id = ?").run(id);
    const insertLine = db.prepare(
      `INSERT INTO recurring_lines (
        id, template_id, sort_order, item_id, description, hsn_sac,
        quantity, unit, rate_inr, discount_inr, gst_slab
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    tpl.lines.forEach((l, idx) => {
      insertLine.run(
        l.id || `recline-${Date.now()}-${idx}`,
        id,
        idx,
        l.itemId ?? null,
        l.description,
        l.hsnSac,
        l.quantity,
        l.unit,
        l.rateInr,
        l.discountInr,
        l.gstSlab
      );
    });
  });
}

export function dbGenerateInvoiceFromTemplate(templateId: string): Invoice {
  const db = getDb();
  return withTransaction(db, () => {
    const tRow = db
      .prepare("SELECT * FROM recurring_templates WHERE id = ?")
      .get(templateId) as Record<string, unknown> | undefined;
    if (!tRow) throw new Error("Recurring template not found.");
    if (String(tRow.status) !== "Active") {
      throw new Error("Only Active templates can generate invoices.");
    }

    const tLines = (
      db
        .prepare("SELECT * FROM recurring_lines WHERE template_id = ? ORDER BY sort_order ASC")
        .all(templateId) as Array<Record<string, unknown>>
    ).map(mapLineRow);

    const counter = db
      .prepare("SELECT prefix, next_number FROM numbering_counters WHERE doc_type = 'invoice'")
      .get() as { prefix: string; next_number: number };
    const invoiceNumber = `${counter.prefix}${counter.next_number}`;
    const invoiceDate = String(tRow.next_invoice_date) || getTodayIso();
    const dueObj = new Date(`${invoiceDate}T00:00:00`);
    dueObj.setDate(dueObj.getDate() + 15);
    const dueDate = `${dueObj.getFullYear()}-${String(
      dueObj.getMonth() + 1
    ).padStart(2, "0")}-${String(dueObj.getDate()).padStart(2, "0")}`;

    const created: Invoice = {
      id: `inv-${Date.now()}`,
      invoiceNumber,
      customerId: String(tRow.customer_id),
      invoiceDate,
      dueDate,
      taxType: String(tRow.tax_type) as InvoiceTaxType,
      lines: tLines.map((l, idx) => ({
        ...l,
        id: `line-${Date.now()}-${idx}`,
      })),
      notes: String(tRow.notes),
      terms: String(tRow.terms),
      status: "Draft",
      sourceRecurringId: templateId,
      createdAt: new Date().toISOString(),
    };

    db.prepare(
      `INSERT INTO invoices (
        id, invoice_number, customer_id, invoice_date, due_date, tax_type,
        notes, terms, status, source_quote_id, source_recurring_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      created.id,
      created.invoiceNumber,
      created.customerId,
      created.invoiceDate,
      created.dueDate,
      created.taxType,
      created.notes,
      created.terms,
      created.status,
      null,
      created.sourceRecurringId ?? null,
      created.createdAt
    );

    const insertLine = db.prepare(
      `INSERT INTO invoice_lines (
        id, invoice_id, sort_order, item_id, description, hsn_sac,
        quantity, unit, rate_inr, discount_inr, gst_slab
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    created.lines.forEach((l, idx) => {
      insertLine.run(
        l.id,
        created.id,
        idx,
        l.itemId ?? null,
        l.description,
        l.hsnSac,
        l.quantity,
        l.unit,
        l.rateInr,
        l.discountInr,
        l.gstSlab
      );
    });

    db.prepare(
      "UPDATE numbering_counters SET next_number = ? WHERE doc_type = 'invoice'"
    ).run(counter.next_number + 1);

    const nextDate = advanceDateByFrequency(
      invoiceDate,
      String(tRow.frequency) as RecurringFrequency
    );
    db.prepare(
      "UPDATE recurring_templates SET next_invoice_date = ? WHERE id = ?"
    ).run(nextDate, templateId);

    return created;
  });
}

function resolveAndValidateAccountId(
  db: DatabaseSync,
  accountId: string | undefined,
  mode: string
): string {
  const candidate = String(accountId ?? "").trim();
  if (candidate) {
    const found = db
      .prepare("SELECT id FROM money_accounts WHERE id = ?")
      .get(candidate) as { id: string } | undefined;
    if (!found) {
      throw new Error("Selected account does not exist.");
    }
    return found.id;
  }
  const preferredId = mode === "Cash" ? "acc-cash" : "acc-bank";
  const pref = db
    .prepare("SELECT id FROM money_accounts WHERE id = ?")
    .get(preferredId) as { id: string } | undefined;
  if (pref) return pref.id;
  const fallback = db
    .prepare("SELECT id FROM money_accounts ORDER BY created_at ASC LIMIT 1")
    .get() as { id: string } | undefined;
  return fallback?.id ?? "acc-cash";
}

export function dbAddPayment(
  payment: Omit<Payment, "id" | "createdAt" | "accountId"> & {
    accountId?: string;
  }
): Payment {
  const db = getDb();
  return withTransaction(db, () => {
    const state = getFullState();
    const inv = state.invoices.find((i) => i.id === payment.invoiceId);
    if (!inv) throw new Error("Invoice not found.");
    if (inv.status === "Draft") {
      throw new Error(
        "Cannot record payment against a Draft invoice. Mark it Sent first."
      );
    }

    const amountPaise = toPaise(payment.amountInr);
    if (!Number.isFinite(payment.amountInr) || amountPaise <= 0) {
      throw new Error("Payment amount must be greater than zero.");
    }

    const customer = state.customers.find((c) => c.id === inv.customerId);
    const fin = computeInvoiceFinancials({
      invoice: inv,
      businessState: state.businessProfile.state,
      customerState: customer?.state ?? state.businessProfile.state,
      creditNotes: state.creditNotes,
      payments: state.payments,
    });

    if (amountPaise > fin.balanceDuePaise) {
      throw new Error(
        `Payment exceeds current balance due (₹${(
          fin.balanceDuePaise / 100
        ).toFixed(2)}).`
      );
    }

    const accountId = resolveAndValidateAccountId(
      db,
      payment.accountId,
      payment.mode
    );

    const created: Payment = {
      ...payment,
      accountId,
      id: `pay-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    db.prepare(
      `INSERT INTO payments (id, invoice_id, payment_date, amount_inr, mode, account_id, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      created.id,
      created.invoiceId,
      created.paymentDate,
      created.amountInr,
      created.mode,
      created.accountId,
      created.note,
      created.createdAt
    );

    return created;
  });
}

export function dbUpdatePaymentAccount(
  paymentId: string,
  accountId: string
): void {
  const db = getDb();
  const existing = db
    .prepare("SELECT id FROM payments WHERE id = ?")
    .get(paymentId) as { id: string } | undefined;
  if (!existing) throw new Error("Payment not found.");
  const acc = db
    .prepare("SELECT id FROM money_accounts WHERE id = ?")
    .get(accountId) as { id: string } | undefined;
  if (!acc) throw new Error("Selected account does not exist.");
  db.prepare("UPDATE payments SET account_id = ? WHERE id = ?").run(
    accountId,
    paymentId
  );
}

export function dbDeletePayment(paymentId: string): void {
  const db = getDb();
  db.prepare("DELETE FROM payments WHERE id = ?").run(paymentId);
}

// ---------- Auth, Users, Settings, Activity Log, Backup & Restore ----------

export function dbAuthenticateUser(
  email: string,
  password: string
): UserAccount | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM users WHERE LOWER(email) = LOWER(?)")
    .get(email.trim()) as Record<string, unknown> | undefined;
  if (!row) return null;
  if (Number(row.is_active) !== 1) return null;
  const ok = verifyPasswordHash(
    password,
    String(row.password_salt),
    String(row.password_hash)
  );
  if (!ok) return null;
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    role: String(row.role) as UserRole,
    isActive: Number(row.is_active) === 1,
    language: String(row.language) === "ml" ? "ml" : "en",
    createdAt: String(row.created_at),
  };
}

export function dbCreateSession(userId: string): {
  token: string;
  expiresAt: string;
} {
  const db = getDb();
  const token = crypto.randomBytes(32).toString("hex");
  const now = new Date();
  const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const expiresAt = expires.toISOString();
  db.prepare(
    "INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)"
  ).run(token, userId, expiresAt, now.toISOString());
  return { token, expiresAt };
}

export function dbGetSessionUser(token: string): UserAccount | null {
  if (!token) return null;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > ? AND u.is_active = 1`
    )
    .get(token, new Date().toISOString()) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    role: String(row.role) as UserRole,
    isActive: Number(row.is_active) === 1,
    language: String(row.language) === "ml" ? "ml" : "en",
    createdAt: String(row.created_at),
  };
}

export function dbDeleteSession(token: string): void {
  if (!token) return;
  const db = getDb();
  db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

export function dbSetUserLanguage(userId: string, language: "en" | "ml"): void {
  const db = getDb();
  db.prepare("UPDATE users SET language = ? WHERE id = ?").run(
    language,
    userId
  );
}

export function dbListUsers(): UserAccount[] {
  const db = getDb();
  return (
    db
      .prepare("SELECT * FROM users ORDER BY created_at ASC")
      .all() as Array<Record<string, unknown>>
  ).map((row) => ({
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    role: String(row.role) as UserRole,
    isActive: Number(row.is_active) === 1,
    language: String(row.language) === "ml" ? "ml" : "en",
    createdAt: String(row.created_at),
  }));
}

export function dbAddUser(params: {
  name: string;
  email: string;
  role: UserRole;
  password: string;
}): UserAccount {
  const db = getDb();
  const cleanEmail = params.email.trim().toLowerCase();
  if (!params.name.trim()) throw new Error("Name is required.");
  if (!cleanEmail || !cleanEmail.includes("@")) {
    throw new Error("A valid email is required.");
  }
  if (!params.password || params.password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }
  const dup = db
    .prepare("SELECT id FROM users WHERE LOWER(email) = LOWER(?)")
    .get(cleanEmail);
  if (dup) {
    throw new Error(`A user with email "${cleanEmail}" already exists.`);
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = hashPassword(params.password, salt);
  const created: UserAccount = {
    id: `user-${Date.now()}`,
    name: params.name.trim(),
    email: cleanEmail,
    role: params.role,
    isActive: true,
    language: "en",
    createdAt: new Date().toISOString(),
  };
  db.prepare(
    `INSERT INTO users (id, name, email, role, password_hash, password_salt, is_active, language, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, 'en', ?)`
  ).run(
    created.id,
    created.name,
    created.email,
    created.role,
    hash,
    salt,
    created.createdAt
  );
  return created;
}

export function dbSetUserActive(
  targetUserId: string,
  isActive: boolean,
  actingUserId: string
): void {
  const db = getDb();
  withTransaction(db, () => {
    const target = db
      .prepare("SELECT * FROM users WHERE id = ?")
      .get(targetUserId) as Record<string, unknown> | undefined;
    if (!target) throw new Error("User not found.");

    if (!isActive) {
      if (targetUserId === actingUserId) {
        throw new Error("You cannot deactivate your own account.");
      }
      if (String(target.role) === "Owner") {
        const activeOwners = db
          .prepare(
            "SELECT COUNT(*) AS count FROM users WHERE role = 'Owner' AND is_active = 1"
          )
          .get() as { count: number };
        if (activeOwners.count <= 1) {
          throw new Error("Cannot deactivate the last active Owner.");
        }
      }
      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(targetUserId);
    }

    db.prepare("UPDATE users SET is_active = ? WHERE id = ?").run(
      isActive ? 1 : 0,
      targetUserId
    );
  });
}

export function dbResetUserPassword(
  targetUserId: string,
  newPassword: string
): void {
  if (!newPassword || newPassword.length < 6) {
    throw new Error("New password must be at least 6 characters.");
  }
  const db = getDb();
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = hashPassword(newPassword, salt);
  db.prepare(
    "UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?"
  ).run(hash, salt, targetUserId);
}

export function dbUpdateSettingsAndCounters(params: {
  appSettings: AppSettings;
  counters: Record<DocCounterType, { prefix: string; nextNumber: number }>;
}): void {
  const db = getDb();
  withTransaction(db, () => {
    const { appSettings, counters } = params;
    if (
      !Number.isFinite(appSettings.defaultDueDays) ||
      appSettings.defaultDueDays < 0 ||
      appSettings.defaultDueDays > 365
    ) {
      throw new Error("Default due days must be between 0 and 365.");
    }

    const checks: Array<{
      docType: DocCounterType;
      table: string;
      col: string;
      label: string;
    }> = [
      {
        docType: "invoice",
        table: "invoices",
        col: "invoice_number",
        label: "Invoice",
      },
      {
        docType: "quote",
        table: "quotes",
        col: "quote_number",
        label: "Quote",
      },
      {
        docType: "credit_note",
        table: "credit_notes",
        col: "credit_note_number",
        label: "Credit Note",
      },
    ];

    for (const c of checks) {
      const cfg = counters[c.docType];
      if (!cfg.prefix.trim()) {
        throw new Error(`${c.label} prefix is required.`);
      }
      if (!Number.isInteger(cfg.nextNumber) || cfg.nextNumber < 1) {
        throw new Error(`${c.label} next number must be a positive integer.`);
      }
      const candidate = `${cfg.prefix.trim()}${cfg.nextNumber}`;
      const exists = db
        .prepare(`SELECT id FROM ${c.table} WHERE LOWER(${c.col}) = LOWER(?)`)
        .get(candidate);
      if (exists) {
        throw new Error(
          `${c.label} number "${candidate}" already exists. Choose a higher next number or different prefix.`
        );
      }
    }

    db.prepare(
      "UPDATE app_settings SET default_due_days = ?, default_tax_type = ? WHERE id = 1"
    ).run(Math.round(appSettings.defaultDueDays), appSettings.defaultTaxType);

    const upd = db.prepare(
      "UPDATE numbering_counters SET prefix = ?, next_number = ? WHERE doc_type = ?"
    );
    for (const c of checks) {
      const cfg = counters[c.docType];
      upd.run(cfg.prefix.trim(), cfg.nextNumber, c.docType);
    }
  });
}

export function dbLogActivity(
  user: Pick<UserAccount, "id" | "name" | "role"> | null,
  action: string,
  detail: string
): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO activity_log (id, user_id, user_name, user_role, action, detail, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    user?.id ?? null,
    user?.name ?? "System",
    user?.role ?? "System",
    action,
    detail,
    new Date().toISOString()
  );
}

export function dbListActivityLog(limit = 50): ActivityLogEntry[] {
  const db = getDb();
  return (
    db
      .prepare("SELECT * FROM activity_log ORDER BY created_at DESC LIMIT ?")
      .all(limit) as Array<Record<string, unknown>>
  ).map((r) => ({
    id: String(r.id),
    userId: r.user_id ? String(r.user_id) : null,
    userName: String(r.user_name),
    userRole: String(r.user_role),
    action: String(r.action),
    detail: String(r.detail),
    createdAt: String(r.created_at),
  }));
}

export interface BackupFileInfo {
  filename: string;
  sizeBytes: number;
  createdAt: string;
}

export function dbCreateBackupFile(prefix = "adnex-invoice-backup"): {
  filename: string;
  filePath: string;
  buffer: Buffer;
} {
  const db = getDb();
  db.exec("PRAGMA wal_checkpoint(TRUNCATE);");
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  const stamp = new Date()
    .toISOString()
    .replace(/[:.]/g, "-")
    .slice(0, 19);
  const filename = `${prefix}-${stamp}.zip`;
  const filePath = path.join(BACKUPS_DIR, filename);

  const entries: Array<{ name: string; data: Buffer }> = [
    { name: "adnex-invoice.db", data: fs.readFileSync(DB_PATH) },
  ];

  if (fs.existsSync(ATTACHMENTS_DIR)) {
    const attFiles = fs.readdirSync(ATTACHMENTS_DIR);
    for (const f of attFiles) {
      const full = path.join(ATTACHMENTS_DIR, f);
      if (fs.statSync(full).isFile()) {
        entries.push({
          name: `attachments/${f}`,
          data: fs.readFileSync(full),
        });
      }
    }
  }

  const buffer = createZipBuffer(entries);
  fs.writeFileSync(filePath, buffer);
  return { filename, filePath, buffer };
}

export function dbListBackups(): BackupFileInfo[] {
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  const files = fs
    .readdirSync(BACKUPS_DIR)
    .filter(
      (f) => (f.endsWith(".zip") || f.endsWith(".db")) && !f.startsWith(".tmp-")
    );
  return files
    .map((filename) => {
      const stat = fs.statSync(path.join(BACKUPS_DIR, filename));
      return {
        filename,
        sizeBytes: stat.size,
        createdAt: stat.mtime.toISOString(),
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

const REQUIRED_BACKUP_TABLES = [
  "business_profile",
  "customers",
  "items",
  "invoices",
  "invoice_lines",
  "numbering_counters",
];

export function dbValidateAndRestoreBackup(
  uploadedBuffer: Buffer,
  actor: UserAccount
): { safetyBackupFilename: string } {
  if (!uploadedBuffer || uploadedBuffer.length < 100) {
    throw new Error("Invalid backup file: file is empty or too small.");
  }

  const isZip =
    uploadedBuffer[0] === 0x50 &&
    uploadedBuffer[1] === 0x4b &&
    uploadedBuffer[2] === 0x03 &&
    uploadedBuffer[3] === 0x04;

  let dbBuffer: Buffer;
  const attachmentFiles: Array<{ storedName: string; data: Buffer }> = [];

  if (isZip) {
    const entries = extractZipBuffer(uploadedBuffer);
    const dbEntry = entries.find(
      (e) =>
        e.name === "adnex-invoice.db" ||
        e.name.endsWith("/adnex-invoice.db") ||
        e.name.endsWith(".db")
    );
    if (!dbEntry) {
      throw new Error(
        "Invalid ZIP backup: missing database file (adnex-invoice.db)."
      );
    }
    dbBuffer = dbEntry.data;
    for (const entry of entries) {
      if (entry.name.startsWith("attachments/")) {
        const base = path.basename(entry.name);
        if (base && !base.includes("..")) {
          attachmentFiles.push({ storedName: base, data: entry.data });
        }
      }
    }
  } else {
    dbBuffer = uploadedBuffer;
  }

  const header = dbBuffer.subarray(0, 16).toString("utf8");
  if (!header.startsWith("SQLite format 3")) {
    throw new Error("Invalid backup file: not a SQLite database or ZIP backup.");
  }

  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  const tmpPath = path.join(BACKUPS_DIR, `.tmp-restore-${Date.now()}.db`);
  fs.writeFileSync(tmpPath, dbBuffer);

  try {
    const testDb = new DatabaseSync(tmpPath, { readOnly: true });
    try {
      const tables = (
        testDb
          .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
          .all() as Array<{ name: string }>
      ).map((t) => t.name);
      for (const reqTable of REQUIRED_BACKUP_TABLES) {
        if (!tables.includes(reqTable)) {
          throw new Error(
            `Invalid backup file: missing required table "${reqTable}".`
          );
        }
      }
      const bp = testDb
        .prepare("SELECT COUNT(*) AS count FROM business_profile")
        .get() as { count: number };
      if (bp.count < 1) {
        throw new Error(
          "Invalid backup file: business_profile table is empty."
        );
      }
    } finally {
      testDb.close();
    }

    // Valid ADNEX backup — save safety backup of current DB + attachments first
    const safety = dbCreateBackupFile("safety-before-restore");

    if (globalThis.__adnexSqliteDb) {
      globalThis.__adnexSqliteDb.close();
      globalThis.__adnexSqliteDb = undefined;
    }

    for (const suffix of ["-wal", "-shm", "-journal"]) {
      const sidecar = `${DB_PATH}${suffix}`;
      if (fs.existsSync(sidecar)) {
        fs.unlinkSync(sidecar);
      }
    }

    fs.copyFileSync(tmpPath, DB_PATH);

    if (isZip) {
      fs.mkdirSync(ATTACHMENTS_DIR, { recursive: true });
      for (const oldFile of fs.readdirSync(ATTACHMENTS_DIR)) {
        const oldFull = path.join(ATTACHMENTS_DIR, oldFile);
        if (fs.statSync(oldFull).isFile()) {
          fs.unlinkSync(oldFull);
        }
      }
      for (const att of attachmentFiles) {
        fs.writeFileSync(path.join(ATTACHMENTS_DIR, att.storedName), att.data);
      }
    }

    // Re-open and run migrations so restored DB has all latest columns/tables
    const restoredDb = getDb();
    restoredDb.exec("DELETE FROM sessions;");
    dbLogActivity(
      actor,
      "restore_performed",
      `Restored backup (${attachmentFiles.length} attachment(s), safety backup: ${safety.filename})`
    );

    return { safetyBackupFilename: safety.filename };
  } finally {
    if (fs.existsSync(tmpPath)) {
      fs.unlinkSync(tmpPath);
    }
  }
}

export function dbNeedsSetup(): boolean {
  const db = getDb();
  const row = db
    .prepare("SELECT COUNT(*) AS count FROM users")
    .get() as { count: number };
  return row.count === 0;
}

export function dbCompleteFirstRunSetup(params: {
  ownerName: string;
  ownerEmail: string;
  ownerPassword: string;
  businessProfile: BusinessProfile;
}): UserAccount {
  const db = getDb();
  return withTransaction(db, () => {
    const existing = db
      .prepare("SELECT COUNT(*) AS count FROM users")
      .get() as { count: number };
    if (existing.count > 0) {
      throw new Error("Initial setup has already been completed.");
    }

    const name = params.ownerName.trim();
    const email = params.ownerEmail.trim().toLowerCase();
    const password = params.ownerPassword;
    if (!name) throw new Error("Owner name is required.");
    if (!email || !email.includes("@")) {
      throw new Error("A valid email address is required.");
    }
    if (!password || password.length < 6) {
      throw new Error("Password must be at least 6 characters.");
    }
    if (!params.businessProfile.businessName.trim()) {
      throw new Error("Business name is required.");
    }
    if (!params.businessProfile.address.trim()) {
      throw new Error("Business address is required.");
    }

    const salt = crypto.randomBytes(16).toString("hex");
    const hash = hashPassword(password, salt);
    const now = new Date().toISOString();
    const owner: UserAccount = {
      id: `user-owner-${Date.now()}`,
      name,
      email,
      role: "Owner",
      isActive: true,
      language: "en",
      createdAt: now,
    };

    db.prepare(
      `INSERT INTO users (id, name, email, role, password_hash, password_salt, is_active, language, created_at)
       VALUES (?, ?, ?, 'Owner', ?, ?, 1, 'en', ?)`
    ).run(owner.id, owner.name, owner.email, hash, salt, now);

    db.prepare(
      `UPDATE business_profile SET
        business_name = ?, address = ?, state = ?, gstin = ?, phone = ?, email = ?,
        bank_name = ?, account_name = ?, account_number = ?, ifsc_code = ?,
        branch = ?, upi_id = ?, invoice_terms = ?
       WHERE id = 1`
    ).run(
      params.businessProfile.businessName.trim(),
      params.businessProfile.address.trim(),
      params.businessProfile.state.trim() || "Kerala",
      params.businessProfile.gstin.trim(),
      (params.businessProfile.phone ?? "").trim(),
      (params.businessProfile.email ?? "").trim(),
      params.businessProfile.bankName.trim(),
      params.businessProfile.accountName.trim(),
      params.businessProfile.accountNumber.trim(),
      params.businessProfile.ifscCode.trim().toUpperCase(),
      params.businessProfile.branch.trim(),
      params.businessProfile.upiId.trim(),
      params.businessProfile.invoiceTerms.trim()
    );

    if (!isPlaceholderGstin(params.businessProfile.gstin)) {
      db.prepare(
        "UPDATE app_settings SET default_tax_type = 'regular' WHERE id = 1"
      ).run();
    }

    dbLogActivity(
      owner,
      "setup_completed",
      `Completed first-run setup for ${params.businessProfile.businessName.trim()}`
    );

    return owner;
  });
}

const VALID_EXPENSE_MODES: ExpensePaymentMode[] = [
  "Cash",
  "UPI",
  "Bank Transfer",
  "Card",
  "Cheque",
  "Other",
];

const VALID_OTHER_INCOME_CATEGORIES: OtherIncomeCategory[] = [
  "Advance Received",
  "Refund Received",
  "Interest",
  "Other",
];

export function dbAddExpenseCategory(name: string): ExpenseCategory {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error("Category name is required.");
  }
  const db = getDb();
  const dup = db
    .prepare("SELECT id FROM expense_categories WHERE LOWER(name) = LOWER(?)")
    .get(trimmed) as { id: string } | undefined;
  if (dup) {
    throw new Error(`Category "${trimmed}" already exists.`);
  }
  const entry: ExpenseCategory = {
    id: `expcat-${crypto.randomUUID()}`,
    name: trimmed,
    isActive: true,
    createdAt: new Date().toISOString(),
  };
  db.prepare(
    "INSERT INTO expense_categories (id, name, is_active, created_at) VALUES (?, ?, 1, ?)"
  ).run(entry.id, entry.name, entry.createdAt);
  return entry;
}

export function dbUpdateExpenseCategory(
  id: string,
  updates: { name?: string; isActive?: boolean }
): ExpenseCategory {
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM expense_categories WHERE id = ?")
    .get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    throw new Error("Expense category not found.");
  }
  const nextName =
    updates.name !== undefined ? updates.name.trim() : String(existing.name);
  if (!nextName) {
    throw new Error("Category name is required.");
  }
  const dup = db
    .prepare(
      "SELECT id FROM expense_categories WHERE LOWER(name) = LOWER(?) AND id != ?"
    )
    .get(nextName, id) as { id: string } | undefined;
  if (dup) {
    throw new Error(`Category "${nextName}" already exists.`);
  }
  const nextActive =
    updates.isActive !== undefined
      ? updates.isActive
      : Number(existing.is_active) === 1;
  db.prepare(
    "UPDATE expense_categories SET name = ?, is_active = ? WHERE id = ?"
  ).run(nextName, nextActive ? 1 : 0, id);
  return {
    id,
    name: nextName,
    isActive: nextActive,
    createdAt: String(existing.created_at),
  };
}

export function dbDeleteExpenseCategory(id: string): { name: string } {
  const db = getDb();
  const existing = db
    .prepare("SELECT name FROM expense_categories WHERE id = ?")
    .get(id) as { name: string } | undefined;
  if (!existing) {
    throw new Error("Expense category not found.");
  }
  const inUse = db
    .prepare("SELECT COUNT(*) AS count FROM expenses WHERE category_id = ?")
    .get(id) as { count: number };
  if (inUse.count > 0) {
    throw new Error(
      `Cannot delete "${existing.name}" because ${inUse.count} expense(s) use it. Deactivate it instead.`
    );
  }
  db.prepare("DELETE FROM expense_categories WHERE id = ?").run(id);
  return { name: existing.name };
}

function validateExpensePayload(
  db: DatabaseSync,
  payload: Omit<Expense, "id" | "createdAt" | "accountId"> & {
    accountId?: string;
  }
): {
  expenseDate: string;
  categoryId: string;
  vendorName: string;
  amountInr: number;
  paymentMode: ExpensePaymentMode;
  accountId: string;
  reference: string;
  notes: string;
  vendorGstin: string;
  gstRate: number;
  gstAmountInr: number;
} {
  const expenseDate = String(payload.expenseDate ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expenseDate)) {
    throw new Error("Valid expense date (YYYY-MM-DD) is required.");
  }
  const categoryId = String(payload.categoryId ?? "").trim();
  if (!categoryId) {
    throw new Error("Expense category is required.");
  }
  const cat = db
    .prepare("SELECT id FROM expense_categories WHERE id = ?")
    .get(categoryId) as { id: string } | undefined;
  if (!cat) {
    throw new Error("Selected expense category does not exist.");
  }
  const amountInr = Number(payload.amountInr);
  if (!Number.isFinite(amountInr) || amountInr <= 0) {
    throw new Error("Expense amount must be greater than zero.");
  }
  const paymentMode = payload.paymentMode;
  if (!VALID_EXPENSE_MODES.includes(paymentMode)) {
    throw new Error("Invalid payment mode.");
  }
  const gstRate = Number(payload.gstRate ?? 0);
  const gstAmountInr = Number(payload.gstAmountInr ?? 0);
  if (!Number.isFinite(gstRate) || gstRate < 0) {
    throw new Error("GST rate cannot be negative.");
  }
  if (!Number.isFinite(gstAmountInr) || gstAmountInr < 0) {
    throw new Error("GST amount cannot be negative.");
  }
  const accountId = resolveAndValidateAccountId(
    db,
    payload.accountId,
    paymentMode
  );
  return {
    expenseDate,
    categoryId,
    vendorName: String(payload.vendorName ?? "").trim(),
    amountInr: Math.round(amountInr * 100) / 100,
    paymentMode,
    accountId,
    reference: String(payload.reference ?? "").trim(),
    notes: String(payload.notes ?? "").trim(),
    vendorGstin: String(payload.vendorGstin ?? "").trim().toUpperCase(),
    gstRate,
    gstAmountInr: Math.round(gstAmountInr * 100) / 100,
  };
}

export function dbAddExpense(
  payload: Omit<Expense, "id" | "createdAt" | "accountId"> & {
    accountId?: string;
  }
): Expense {
  const db = getDb();
  const clean = validateExpensePayload(db, payload);
  const entry: Expense = {
    id: `exp-${crypto.randomUUID()}`,
    ...clean,
    createdAt: new Date().toISOString(),
  };
  withTransaction(db, () => {
    db.prepare(
      `INSERT INTO expenses (
        id, expense_date, category_id, vendor_name, amount_inr, payment_mode,
        account_id, reference, notes, vendor_gstin, gst_rate, gst_amount_inr, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      entry.id,
      entry.expenseDate,
      entry.categoryId,
      entry.vendorName,
      entry.amountInr,
      entry.paymentMode,
      entry.accountId,
      entry.reference,
      entry.notes,
      entry.vendorGstin,
      entry.gstRate,
      entry.gstAmountInr,
      entry.createdAt
    );
  });
  return entry;
}

export function dbUpdateExpense(
  id: string,
  payload: Omit<Expense, "id" | "createdAt" | "accountId"> & {
    accountId?: string;
  }
): Expense {
  const db = getDb();
  const existing = db
    .prepare("SELECT created_at FROM expenses WHERE id = ?")
    .get(id) as { created_at: string } | undefined;
  if (!existing) {
    throw new Error("Expense entry not found.");
  }
  const clean = validateExpensePayload(db, payload);
  withTransaction(db, () => {
    db.prepare(
      `UPDATE expenses SET
        expense_date = ?, category_id = ?, vendor_name = ?, amount_inr = ?,
        payment_mode = ?, account_id = ?, reference = ?, notes = ?, vendor_gstin = ?,
        gst_rate = ?, gst_amount_inr = ?
       WHERE id = ?`
    ).run(
      clean.expenseDate,
      clean.categoryId,
      clean.vendorName,
      clean.amountInr,
      clean.paymentMode,
      clean.accountId,
      clean.reference,
      clean.notes,
      clean.vendorGstin,
      clean.gstRate,
      clean.gstAmountInr,
      id
    );
  });
  return {
    id,
    ...clean,
    createdAt: existing.created_at,
  };
}

export function dbDeleteExpense(id: string): {
  amountInr: number;
  expenseDate: string;
  vendorName: string;
} {
  const db = getDb();
  const existing = db
    .prepare(
      "SELECT amount_inr, expense_date, vendor_name, attachment_stored_name FROM expenses WHERE id = ?"
    )
    .get(id) as
    | {
        amount_inr: number;
        expense_date: string;
        vendor_name: string;
        attachment_stored_name: string;
      }
    | undefined;
  if (!existing) {
    throw new Error("Expense entry not found.");
  }
  db.prepare("DELETE FROM expenses WHERE id = ?").run(id);
  if (existing.attachment_stored_name) {
    const filePath = path.join(
      ATTACHMENTS_DIR,
      path.basename(existing.attachment_stored_name)
    );
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
  return {
    amountInr: Number(existing.amount_inr),
    expenseDate: String(existing.expense_date),
    vendorName: String(existing.vendor_name ?? ""),
  };
}

function validateOtherIncomePayload(
  db: DatabaseSync,
  payload: Omit<OtherIncome, "id" | "createdAt" | "accountId"> & {
    accountId?: string;
  }
): {
  incomeDate: string;
  category: OtherIncomeCategory;
  receivedFrom: string;
  amountInr: number;
  paymentMode: ExpensePaymentMode;
  accountId: string;
  reference: string;
  notes: string;
} {
  const incomeDate = String(payload.incomeDate ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(incomeDate)) {
    throw new Error("Valid income date (YYYY-MM-DD) is required.");
  }
  const category = payload.category;
  if (!VALID_OTHER_INCOME_CATEGORIES.includes(category)) {
    throw new Error("Valid other-income category is required.");
  }
  const amountInr = Number(payload.amountInr);
  if (!Number.isFinite(amountInr) || amountInr <= 0) {
    throw new Error("Income amount must be greater than zero.");
  }
  const paymentMode = payload.paymentMode;
  if (!VALID_EXPENSE_MODES.includes(paymentMode)) {
    throw new Error("Invalid payment mode.");
  }
  const accountId = resolveAndValidateAccountId(
    db,
    payload.accountId,
    paymentMode
  );
  return {
    incomeDate,
    category,
    receivedFrom: String(payload.receivedFrom ?? "").trim(),
    amountInr: Math.round(amountInr * 100) / 100,
    paymentMode,
    accountId,
    reference: String(payload.reference ?? "").trim(),
    notes: String(payload.notes ?? "").trim(),
  };
}

export function dbAddOtherIncome(
  payload: Omit<OtherIncome, "id" | "createdAt" | "accountId"> & {
    accountId?: string;
  }
): OtherIncome {
  const db = getDb();
  const clean = validateOtherIncomePayload(db, payload);
  const entry: OtherIncome = {
    id: `inc-${crypto.randomUUID()}`,
    ...clean,
    createdAt: new Date().toISOString(),
  };
  withTransaction(db, () => {
    db.prepare(
      `INSERT INTO other_income (
        id, income_date, category, received_from, amount_inr, payment_mode,
        account_id, reference, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      entry.id,
      entry.incomeDate,
      entry.category,
      entry.receivedFrom,
      entry.amountInr,
      entry.paymentMode,
      entry.accountId,
      entry.reference,
      entry.notes,
      entry.createdAt
    );
  });
  return entry;
}

export function dbUpdateOtherIncome(
  id: string,
  payload: Omit<OtherIncome, "id" | "createdAt" | "accountId"> & {
    accountId?: string;
  }
): OtherIncome {
  const db = getDb();
  const existing = db
    .prepare("SELECT created_at FROM other_income WHERE id = ?")
    .get(id) as { created_at: string } | undefined;
  if (!existing) {
    throw new Error("Other income entry not found.");
  }
  const clean = validateOtherIncomePayload(db, payload);
  withTransaction(db, () => {
    db.prepare(
      `UPDATE other_income SET
        income_date = ?, category = ?, received_from = ?, amount_inr = ?,
        payment_mode = ?, account_id = ?, reference = ?, notes = ?
       WHERE id = ?`
    ).run(
      clean.incomeDate,
      clean.category,
      clean.receivedFrom,
      clean.amountInr,
      clean.paymentMode,
      clean.accountId,
      clean.reference,
      clean.notes,
      id
    );
  });
  return {
    id,
    ...clean,
    createdAt: existing.created_at,
  };
}

export function dbDeleteOtherIncome(id: string): {
  amountInr: number;
  incomeDate: string;
  category: string;
} {
  const db = getDb();
  const existing = db
    .prepare("SELECT amount_inr, income_date, category FROM other_income WHERE id = ?")
    .get(id) as
    | { amount_inr: number; income_date: string; category: string }
    | undefined;
  if (!existing) {
    throw new Error("Other income entry not found.");
  }
  db.prepare("DELETE FROM other_income WHERE id = ?").run(id);
  return {
    amountInr: Number(existing.amount_inr),
    incomeDate: String(existing.income_date),
    category: String(existing.category),
  };
}

const VALID_ACCOUNT_TYPES: MoneyAccountType[] = [
  "Cash",
  "Bank",
  "UPI Wallet",
  "Other",
];

export function dbAddMoneyAccount(
  payload: Omit<MoneyAccount, "id" | "isActive" | "createdAt">
): MoneyAccount {
  const db = getDb();
  const name = String(payload.name ?? "").trim();
  if (!name) throw new Error("Account name is required.");
  if (!VALID_ACCOUNT_TYPES.includes(payload.type)) {
    throw new Error("Invalid account type.");
  }
  const dup = db
    .prepare("SELECT id FROM money_accounts WHERE LOWER(name) = LOWER(?)")
    .get(name) as { id: string } | undefined;
  if (dup) throw new Error(`Account "${name}" already exists.`);

  const openingBalanceInr = Number(payload.openingBalanceInr ?? 0);
  if (!Number.isFinite(openingBalanceInr)) {
    throw new Error("Invalid opening balance.");
  }
  const openingDate =
    String(payload.openingDate ?? "").trim() || getTodayIso();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(openingDate)) {
    throw new Error("Valid opening date (YYYY-MM-DD) is required.");
  }

  const entry: MoneyAccount = {
    id: `acc-${crypto.randomUUID()}`,
    name,
    type: payload.type,
    openingBalanceInr: Math.round(openingBalanceInr * 100) / 100,
    openingDate,
    notes: String(payload.notes ?? "").trim(),
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  db.prepare(
    `INSERT INTO money_accounts (
      id, name, type, opening_balance_inr, opening_date, notes, is_active, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
  ).run(
    entry.id,
    entry.name,
    entry.type,
    entry.openingBalanceInr,
    entry.openingDate,
    entry.notes,
    entry.createdAt
  );
  return entry;
}

export function dbUpdateMoneyAccount(
  id: string,
  updates: Partial<
    Pick<
      MoneyAccount,
      "name" | "type" | "openingBalanceInr" | "openingDate" | "notes" | "isActive"
    >
  >
): MoneyAccount {
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM money_accounts WHERE id = ?")
    .get(id) as Record<string, unknown> | undefined;
  if (!existing) throw new Error("Account not found.");

  const nextName =
    updates.name !== undefined ? updates.name.trim() : String(existing.name);
  if (!nextName) throw new Error("Account name is required.");
  const dup = db
    .prepare(
      "SELECT id FROM money_accounts WHERE LOWER(name) = LOWER(?) AND id != ?"
    )
    .get(nextName, id) as { id: string } | undefined;
  if (dup) throw new Error(`Account "${nextName}" already exists.`);

  const nextType =
    updates.type !== undefined
      ? updates.type
      : (String(existing.type) as MoneyAccountType);
  if (!VALID_ACCOUNT_TYPES.includes(nextType)) {
    throw new Error("Invalid account type.");
  }

  const nextOpening =
    updates.openingBalanceInr !== undefined
      ? Number(updates.openingBalanceInr)
      : Number(existing.opening_balance_inr);
  if (!Number.isFinite(nextOpening)) {
    throw new Error("Invalid opening balance.");
  }

  const nextOpeningDate =
    updates.openingDate !== undefined
      ? updates.openingDate.trim()
      : String(existing.opening_date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nextOpeningDate)) {
    throw new Error("Valid opening date (YYYY-MM-DD) is required.");
  }

  const nextNotes =
    updates.notes !== undefined
      ? updates.notes.trim()
      : String(existing.notes ?? "");
  const nextActive =
    updates.isActive !== undefined
      ? updates.isActive
      : Number(existing.is_active) === 1;

  db.prepare(
    `UPDATE money_accounts SET
      name = ?, type = ?, opening_balance_inr = ?, opening_date = ?, notes = ?, is_active = ?
     WHERE id = ?`
  ).run(
    nextName,
    nextType,
    Math.round(nextOpening * 100) / 100,
    nextOpeningDate,
    nextNotes,
    nextActive ? 1 : 0,
    id
  );

  return {
    id,
    name: nextName,
    type: nextType,
    openingBalanceInr: Math.round(nextOpening * 100) / 100,
    openingDate: nextOpeningDate,
    notes: nextNotes,
    isActive: nextActive,
    createdAt: String(existing.created_at),
  };
}

export function dbDeleteMoneyAccount(id: string): { name: string } {
  const db = getDb();
  const existing = db
    .prepare("SELECT name FROM money_accounts WHERE id = ?")
    .get(id) as { name: string } | undefined;
  if (!existing) throw new Error("Account not found.");

  const payCount = (
    db
      .prepare("SELECT COUNT(*) AS count FROM payments WHERE account_id = ?")
      .get(id) as { count: number }
  ).count;
  const expCount = (
    db
      .prepare("SELECT COUNT(*) AS count FROM expenses WHERE account_id = ?")
      .get(id) as { count: number }
  ).count;
  const incCount = (
    db
      .prepare("SELECT COUNT(*) AS count FROM other_income WHERE account_id = ?")
      .get(id) as { count: number }
  ).count;
  const trCount = (
    db
      .prepare(
        "SELECT COUNT(*) AS count FROM account_transfers WHERE from_account_id = ? OR to_account_id = ?"
      )
      .get(id, id) as { count: number }
  ).count;

  if (payCount + expCount + incCount + trCount > 0) {
    throw new Error(
      `Cannot delete "${existing.name}" because it has linked transactions. Deactivate it instead.`
    );
  }
  db.prepare("DELETE FROM money_accounts WHERE id = ?").run(id);
  return { name: existing.name };
}

function validateTransferPayload(
  db: DatabaseSync,
  payload: Omit<AccountTransfer, "id" | "createdAt">
): {
  transferDate: string;
  fromAccountId: string;
  toAccountId: string;
  amountInr: number;
  notes: string;
} {
  const transferDate = String(payload.transferDate ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(transferDate)) {
    throw new Error("Valid transfer date (YYYY-MM-DD) is required.");
  }
  const fromAccountId = String(payload.fromAccountId ?? "").trim();
  const toAccountId = String(payload.toAccountId ?? "").trim();
  if (!fromAccountId || !toAccountId) {
    throw new Error("Both source and destination accounts are required.");
  }
  if (fromAccountId === toAccountId) {
    throw new Error("From and To accounts must be different.");
  }
  const fromAcc = db
    .prepare("SELECT id FROM money_accounts WHERE id = ?")
    .get(fromAccountId) as { id: string } | undefined;
  const toAcc = db
    .prepare("SELECT id FROM money_accounts WHERE id = ?")
    .get(toAccountId) as { id: string } | undefined;
  if (!fromAcc || !toAcc) {
    throw new Error("Selected account does not exist.");
  }
  const amountInr = Number(payload.amountInr);
  if (!Number.isFinite(amountInr) || amountInr <= 0) {
    throw new Error("Transfer amount must be greater than zero.");
  }
  return {
    transferDate,
    fromAccountId,
    toAccountId,
    amountInr: Math.round(amountInr * 100) / 100,
    notes: String(payload.notes ?? "").trim(),
  };
}

export function dbAddTransfer(
  payload: Omit<AccountTransfer, "id" | "createdAt">
): AccountTransfer {
  const db = getDb();
  const clean = validateTransferPayload(db, payload);
  const entry: AccountTransfer = {
    id: `tr-${crypto.randomUUID()}`,
    ...clean,
    createdAt: new Date().toISOString(),
  };
  withTransaction(db, () => {
    db.prepare(
      `INSERT INTO account_transfers (
        id, transfer_date, from_account_id, to_account_id, amount_inr, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      entry.id,
      entry.transferDate,
      entry.fromAccountId,
      entry.toAccountId,
      entry.amountInr,
      entry.notes,
      entry.createdAt
    );
  });
  return entry;
}

export function dbUpdateTransfer(
  id: string,
  payload: Omit<AccountTransfer, "id" | "createdAt">
): AccountTransfer {
  const db = getDb();
  const existing = db
    .prepare("SELECT created_at FROM account_transfers WHERE id = ?")
    .get(id) as { created_at: string } | undefined;
  if (!existing) throw new Error("Transfer not found.");
  const clean = validateTransferPayload(db, payload);
  withTransaction(db, () => {
    db.prepare(
      `UPDATE account_transfers SET
        transfer_date = ?, from_account_id = ?, to_account_id = ?, amount_inr = ?, notes = ?
       WHERE id = ?`
    ).run(
      clean.transferDate,
      clean.fromAccountId,
      clean.toAccountId,
      clean.amountInr,
      clean.notes,
      id
    );
  });
  return {
    id,
    ...clean,
    createdAt: existing.created_at,
  };
}

export function dbDeleteTransfer(id: string): {
  amountInr: number;
  transferDate: string;
} {
  const db = getDb();
  const existing = db
    .prepare("SELECT amount_inr, transfer_date FROM account_transfers WHERE id = ?")
    .get(id) as { amount_inr: number; transfer_date: string } | undefined;
  if (!existing) throw new Error("Transfer not found.");
  db.prepare("DELETE FROM account_transfers WHERE id = ?").run(id);
  return {
    amountInr: Number(existing.amount_inr),
    transferDate: String(existing.transfer_date),
  };
}

// ---------- Expense Attachments ----------

export function dbSaveExpenseAttachment(params: {
  expenseId: string;
  filename: string;
  mime: string;
  buffer: Buffer;
}): { filename: string; mime: string; size: number } {
  const db = getDb();
  const existing = db
    .prepare("SELECT attachment_stored_name FROM expenses WHERE id = ?")
    .get(params.expenseId) as { attachment_stored_name: string } | undefined;
  if (!existing) {
    throw new Error("Expense entry not found.");
  }

  fs.mkdirSync(ATTACHMENTS_DIR, { recursive: true });
  const ext =
    params.mime === "application/pdf"
      ? ".pdf"
      : params.mime === "image/png"
      ? ".png"
      : ".jpg";
  const storedName = `${params.expenseId}-${crypto.randomUUID()}${ext}`;
  fs.writeFileSync(path.join(ATTACHMENTS_DIR, storedName), params.buffer);

  db.prepare(
    `UPDATE expenses SET
      attachment_filename = ?, attachment_mime = ?, attachment_size = ?, attachment_stored_name = ?
     WHERE id = ?`
  ).run(
    params.filename,
    params.mime,
    params.buffer.length,
    storedName,
    params.expenseId
  );

  if (existing.attachment_stored_name) {
    const oldPath = path.join(
      ATTACHMENTS_DIR,
      path.basename(existing.attachment_stored_name)
    );
    if (fs.existsSync(oldPath)) {
      fs.unlinkSync(oldPath);
    }
  }

  return {
    filename: params.filename,
    mime: params.mime,
    size: params.buffer.length,
  };
}

export function dbGetExpenseAttachment(expenseId: string): {
  filename: string;
  mime: string;
  buffer: Buffer;
} | null {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT attachment_filename, attachment_mime, attachment_stored_name FROM expenses WHERE id = ?"
    )
    .get(expenseId) as
    | {
        attachment_filename: string;
        attachment_mime: string;
        attachment_stored_name: string;
      }
    | undefined;
  if (!row || !row.attachment_stored_name) return null;
  const fullPath = path.join(
    ATTACHMENTS_DIR,
    path.basename(row.attachment_stored_name)
  );
  if (!fs.existsSync(fullPath)) return null;
  return {
    filename: row.attachment_filename || "attachment",
    mime: row.attachment_mime || "application/octet-stream",
    buffer: fs.readFileSync(fullPath),
  };
}

export function dbDeleteExpenseAttachment(expenseId: string): {
  filename: string;
} {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT attachment_filename, attachment_stored_name FROM expenses WHERE id = ?"
    )
    .get(expenseId) as
    | { attachment_filename: string; attachment_stored_name: string }
    | undefined;
  if (!row) throw new Error("Expense entry not found.");
  if (row.attachment_stored_name) {
    const fullPath = path.join(
      ATTACHMENTS_DIR,
      path.basename(row.attachment_stored_name)
    );
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  }
  db.prepare(
    `UPDATE expenses SET
      attachment_filename = '', attachment_mime = '', attachment_size = 0, attachment_stored_name = ''
     WHERE id = ?`
  ).run(expenseId);
  return { filename: row.attachment_filename || "attachment" };
}

// ---------- Recurring Expenses ----------

const VALID_EXP_FREQUENCIES: RecurringExpenseFrequency[] = [
  "Weekly",
  "Monthly",
  "Quarterly",
  "Yearly",
];

function advanceDateByExpenseFrequency(
  dateIso: string,
  frequency: RecurringExpenseFrequency
): string {
  if (frequency === "Weekly") {
    const [y, m, d] = dateIso.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + 7));
    return dt.toISOString().slice(0, 10);
  }
  return advanceDateByFrequency(dateIso, frequency);
}

function validateRecurringExpensePayload(
  db: DatabaseSync,
  payload: Omit<RecurringExpenseTemplate, "id" | "createdAt">
): Omit<RecurringExpenseTemplate, "id" | "createdAt"> {
  const name = String(payload.name ?? "").trim();
  if (!name) throw new Error("Template name is required.");
  const categoryId = String(payload.categoryId ?? "").trim();
  const cat = db
    .prepare("SELECT id FROM expense_categories WHERE id = ?")
    .get(categoryId);
  if (!cat) throw new Error("Selected expense category does not exist.");

  const amountInr = Number(payload.amountInr);
  if (!Number.isFinite(amountInr) || amountInr <= 0) {
    throw new Error("Amount must be greater than zero.");
  }
  if (!VALID_EXPENSE_MODES.includes(payload.paymentMode)) {
    throw new Error("Invalid payment mode.");
  }
  const accountId = resolveAndValidateAccountId(
    db,
    payload.accountId,
    payload.paymentMode
  );
  if (!VALID_EXP_FREQUENCIES.includes(payload.frequency)) {
    throw new Error("Invalid frequency.");
  }
  const startDate = String(payload.startDate ?? "").trim();
  const nextDueDate = String(payload.nextDueDate ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    throw new Error("Valid start date (YYYY-MM-DD) is required.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDueDate)) {
    throw new Error("Valid next due date (YYYY-MM-DD) is required.");
  }
  const endDate = payload.endDate ? String(payload.endDate).trim() : undefined;
  if (endDate && !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    throw new Error("Valid end date (YYYY-MM-DD) is required.");
  }
  const status: RecurringStatus =
    payload.status === "Paused" ? "Paused" : "Active";

  return {
    name,
    categoryId,
    vendorName: String(payload.vendorName ?? "").trim(),
    amountInr: Math.round(amountInr * 100) / 100,
    paymentMode: payload.paymentMode,
    accountId,
    frequency: payload.frequency,
    startDate,
    nextDueDate,
    endDate: endDate || undefined,
    status,
    notes: String(payload.notes ?? "").trim(),
  };
}

export function dbAddRecurringExpense(
  payload: Omit<RecurringExpenseTemplate, "id" | "createdAt">
): RecurringExpenseTemplate {
  const db = getDb();
  const clean = validateRecurringExpensePayload(db, payload);
  const created: RecurringExpenseTemplate = {
    id: `recexp-${crypto.randomUUID()}`,
    ...clean,
    createdAt: new Date().toISOString(),
  };
  db.prepare(
    `INSERT INTO recurring_expenses (
      id, name, category_id, vendor_name, amount_inr, payment_mode, account_id,
      frequency, start_date, next_due_date, end_date, status, notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    created.id,
    created.name,
    created.categoryId,
    created.vendorName,
    created.amountInr,
    created.paymentMode,
    created.accountId,
    created.frequency,
    created.startDate,
    created.nextDueDate,
    created.endDate ?? null,
    created.status,
    created.notes,
    created.createdAt
  );
  return created;
}

export function dbUpdateRecurringExpense(
  id: string,
  payload: Omit<RecurringExpenseTemplate, "id" | "createdAt">
): RecurringExpenseTemplate {
  const db = getDb();
  const existing = db
    .prepare("SELECT created_at FROM recurring_expenses WHERE id = ?")
    .get(id) as { created_at: string } | undefined;
  if (!existing) throw new Error("Recurring expense template not found.");
  const clean = validateRecurringExpensePayload(db, payload);
  db.prepare(
    `UPDATE recurring_expenses SET
      name = ?, category_id = ?, vendor_name = ?, amount_inr = ?, payment_mode = ?,
      account_id = ?, frequency = ?, start_date = ?, next_due_date = ?, end_date = ?,
      status = ?, notes = ?
     WHERE id = ?`
  ).run(
    clean.name,
    clean.categoryId,
    clean.vendorName,
    clean.amountInr,
    clean.paymentMode,
    clean.accountId,
    clean.frequency,
    clean.startDate,
    clean.nextDueDate,
    clean.endDate ?? null,
    clean.status,
    clean.notes,
    id
  );
  return {
    id,
    ...clean,
    createdAt: existing.created_at,
  };
}

export function dbDeleteRecurringExpense(id: string): { name: string } {
  const db = getDb();
  const existing = db
    .prepare("SELECT name FROM recurring_expenses WHERE id = ?")
    .get(id) as { name: string } | undefined;
  if (!existing) throw new Error("Recurring expense template not found.");
  db.prepare("DELETE FROM recurring_expenses WHERE id = ?").run(id);
  return { name: existing.name };
}

export function dbRecordRecurringExpense(
  templateId: string,
  overrides?: {
    expectedDueDate?: string;
    expenseDate?: string;
    amountInr?: number;
    paymentMode?: ExpensePaymentMode;
    accountId?: string;
    notes?: string;
  }
): { expense: Expense; nextDueDate: string } {
  const db = getDb();
  return withTransaction(db, () => {
    const row = db
      .prepare("SELECT * FROM recurring_expenses WHERE id = ?")
      .get(templateId) as Record<string, unknown> | undefined;
    if (!row) throw new Error("Recurring expense template not found.");
    if (String(row.status) !== "Active") {
      throw new Error("Paused recurring expense template cannot be recorded.");
    }
    const currentDue = String(row.next_due_date);
    if (
      overrides?.expectedDueDate &&
      overrides.expectedDueDate !== currentDue
    ) {
      throw new Error(
        `This cycle (${overrides.expectedDueDate}) has already been recorded or skipped.`
      );
    }

    const freq = String(row.frequency) as RecurringExpenseFrequency;
    const mode = (overrides?.paymentMode ??
      String(row.payment_mode)) as ExpensePaymentMode;
    const expensePayload = validateExpensePayload(db, {
      expenseDate: overrides?.expenseDate ?? currentDue,
      categoryId: String(row.category_id),
      vendorName: String(row.vendor_name ?? ""),
      amountInr:
        overrides?.amountInr !== undefined
          ? overrides.amountInr
          : Number(row.amount_inr),
      paymentMode: mode,
      accountId: overrides?.accountId ?? String(row.account_id),
      reference: "",
      notes:
        overrides?.notes !== undefined
          ? overrides.notes
          : String(row.notes ?? "") || `Recurring: ${String(row.name)}`,
      vendorGstin: "",
      gstRate: 0,
      gstAmountInr: 0,
    });

    const expense: Expense = {
      id: `exp-${crypto.randomUUID()}`,
      ...expensePayload,
      createdAt: new Date().toISOString(),
    };
    db.prepare(
      `INSERT INTO expenses (
        id, expense_date, category_id, vendor_name, amount_inr, payment_mode,
        account_id, reference, notes, vendor_gstin, gst_rate, gst_amount_inr, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      expense.id,
      expense.expenseDate,
      expense.categoryId,
      expense.vendorName,
      expense.amountInr,
      expense.paymentMode,
      expense.accountId,
      expense.reference,
      expense.notes,
      expense.vendorGstin,
      expense.gstRate,
      expense.gstAmountInr,
      expense.createdAt
    );

    const nextDueDate = advanceDateByExpenseFrequency(currentDue, freq);
    const endDate = row.end_date ? String(row.end_date) : undefined;
    const nextStatus = endDate && nextDueDate > endDate ? "Paused" : "Active";

    db.prepare(
      "UPDATE recurring_expenses SET next_due_date = ?, status = ? WHERE id = ?"
    ).run(nextDueDate, nextStatus, templateId);

    return { expense, nextDueDate };
  });
}

export function dbSkipRecurringExpenseCycle(
  templateId: string,
  expectedDueDate?: string
): { name: string; nextDueDate: string } {
  const db = getDb();
  return withTransaction(db, () => {
    const row = db
      .prepare("SELECT * FROM recurring_expenses WHERE id = ?")
      .get(templateId) as Record<string, unknown> | undefined;
    if (!row) throw new Error("Recurring expense template not found.");
    const currentDue = String(row.next_due_date);
    if (expectedDueDate && expectedDueDate !== currentDue) {
      throw new Error(
        `This cycle (${expectedDueDate}) has already been recorded or skipped.`
      );
    }
    const freq = String(row.frequency) as RecurringExpenseFrequency;
    const nextDueDate = advanceDateByExpenseFrequency(currentDue, freq);
    const endDate = row.end_date ? String(row.end_date) : undefined;
    const nextStatus =
      endDate && nextDueDate > endDate ? "Paused" : String(row.status);
    db.prepare(
      "UPDATE recurring_expenses SET next_due_date = ?, status = ? WHERE id = ?"
    ).run(nextDueDate, nextStatus, templateId);
    return { name: String(row.name), nextDueDate };
  });
}
