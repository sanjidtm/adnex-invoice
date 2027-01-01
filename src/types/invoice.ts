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

export type DemoInvoiceStatus = "Paid" | "Due" | "Overdue" | "Partial";

export interface DemoInvoiceSummary {
  id: string;
  invoiceNumber: string;
  customerName: string;
  customerBusiness: string;
  issueDate: string;
  dueDate: string;
  amountInr: number;
  status: DemoInvoiceStatus;
}
