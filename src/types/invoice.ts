export type GstSlab = 0 | 5 | 12 | 18 | 28;

export interface BusinessProfile {
  businessName: string;
  address: string;
  state: string;
  gstin: string;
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
  createdAt: string;
}
