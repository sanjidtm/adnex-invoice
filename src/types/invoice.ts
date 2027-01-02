export type GstSlab = 0 | 5 | 12 | 18 | 28;

export interface BusinessProfile {
  businessName: string;
  address: string;
  state: string;
  gstin: string;
  phone: string;
  email: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  ifscCode: string;
  branch: string;
  upiId: string;
  invoiceTerms: string;
}

export interface Customer {
  id: string;
  name: string;
  businessName: string;
  state: string;
  gstin: string; // empty string if unregistered, rendered as "—"
  phone: string;
  email?: string;
}

export interface ItemService {
  id: string;
  name: string;
  hsnSac: string;
  unit: string;
  rateInr: number;
  gstSlab: GstSlab;
}

export type InvoiceStatus = "Draft" | "Sent";

export type DerivedInvoiceStatus =
  | "Draft"
  | "Sent"
  | "Partially Paid"
  | "Paid"
  | "Overdue";

export type InvoiceTaxType = "regular" | "no_gst" | "reverse_charge";

export interface InvoiceLineItem {
  id: string;
  itemId?: string; // optional link to catalog ItemService
  description: string;
  hsnSac: string;
  quantity: number;
  unit: string;
  rateInr: number;
  discountInr: number;
  gstSlab: GstSlab;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  invoiceDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  taxType: InvoiceTaxType;
  lines: InvoiceLineItem[];
  notes: string;
  terms: string;
  status: InvoiceStatus;
  sourceQuoteId?: string;
  sourceRecurringId?: string;
  createdAt: string;
}

export type QuoteStatus =
  | "Draft"
  | "Sent"
  | "Accepted"
  | "Rejected"
  | "Converted";

export interface Quote {
  id: string;
  quoteNumber: string;
  customerId: string;
  quoteDate: string; // YYYY-MM-DD
  validTill: string; // YYYY-MM-DD
  taxType: InvoiceTaxType;
  lines: InvoiceLineItem[];
  notes: string;
  terms: string;
  status: QuoteStatus;
  convertedInvoiceId?: string;
  createdAt: string;
}

export type CreditNoteStatus = "Draft" | "Issued";

export interface CreditNote {
  id: string;
  creditNoteNumber: string;
  invoiceId: string;
  creditDate: string; // YYYY-MM-DD
  reason: string;
  taxType: InvoiceTaxType;
  lines: InvoiceLineItem[];
  notes: string;
  status: CreditNoteStatus;
  createdAt: string;
}

export type RecurringFrequency = "Monthly" | "Quarterly" | "Yearly";
export type RecurringStatus = "Active" | "Paused";

export interface RecurringTemplate {
  id: string;
  name: string;
  customerId: string;
  frequency: RecurringFrequency;
  nextInvoiceDate: string; // YYYY-MM-DD
  taxType: InvoiceTaxType;
  lines: InvoiceLineItem[];
  notes: string;
  terms: string;
  status: RecurringStatus;
  createdAt: string;
}

export type PaymentMode = "Cash" | "UPI" | "Bank Transfer" | "Cheque";

export type ExpensePaymentMode =
  | "Cash"
  | "UPI"
  | "Bank Transfer"
  | "Card"
  | "Cheque"
  | "Other";

export interface ExpenseCategory {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
}

export interface Expense {
  id: string;
  expenseDate: string; // YYYY-MM-DD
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
  attachmentFilename?: string;
  attachmentMime?: string;
  attachmentSize?: number;
  createdAt: string;
}

export type RecurringExpenseFrequency =
  | "Weekly"
  | "Monthly"
  | "Quarterly"
  | "Yearly";

export interface RecurringExpenseTemplate {
  id: string;
  name: string;
  categoryId: string;
  vendorName: string;
  amountInr: number;
  paymentMode: ExpensePaymentMode;
  accountId: string;
  frequency: RecurringExpenseFrequency;
  startDate: string; // YYYY-MM-DD
  nextDueDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  status: RecurringStatus;
  notes: string;
  createdAt: string;
}

export type OtherIncomeCategory =
  | "Advance Received"
  | "Refund Received"
  | "Interest"
  | "Other";

export interface OtherIncome {
  id: string;
  incomeDate: string; // YYYY-MM-DD
  category: OtherIncomeCategory;
  receivedFrom: string;
  amountInr: number;
  paymentMode: ExpensePaymentMode;
  accountId: string;
  reference: string;
  notes: string;
  createdAt: string;
}

export type MoneyAccountType = "Cash" | "Bank" | "UPI Wallet" | "Other";

export interface MoneyAccount {
  id: string;
  name: string;
  type: MoneyAccountType;
  openingBalanceInr: number;
  openingDate: string; // YYYY-MM-DD
  notes: string;
  isActive: boolean;
  createdAt: string;
}

export interface AccountTransfer {
  id: string;
  transferDate: string; // YYYY-MM-DD
  fromAccountId: string;
  toAccountId: string;
  amountInr: number;
  notes: string;
  createdAt: string;
}

export interface Payment {
  id: string;
  invoiceId: string;
  paymentDate: string; // YYYY-MM-DD
  amountInr: number;
  mode: PaymentMode;
  accountId: string;
  note: string;
  createdAt: string;
}

export type UserRole = "Owner" | "Admin" | "Cashier";

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  language: "en" | "ml";
  createdAt: string;
}

export interface AppSettings {
  defaultDueDays: number;
  defaultTaxType: InvoiceTaxType;
}

export interface ActivityLogEntry {
  id: string;
  userId: string | null;
  userName: string;
  userRole: string;
  action: string;
  detail: string;
  createdAt: string;
}
