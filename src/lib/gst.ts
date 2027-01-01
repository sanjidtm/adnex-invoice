import {
  CreditNote,
  DerivedInvoiceStatus,
  Invoice,
  InvoiceLineItem,
  InvoiceTaxType,
  Payment,
  RecurringFrequency,
} from "@/types/invoice";

export interface ComputedLineItem {
  id: string;
  description: string;
  hsnSac: string;
  quantity: number;
  unit: string;
  ratePaise: number;
  grossPaise: number;
  discountPaise: number;
  taxablePaise: number;
  gstSlab: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  taxPaise: number;
  lineTotalPaise: number;
}

export interface ComputedInvoiceTotals {
  lines: ComputedLineItem[];
  isIntraState: boolean;
  taxType: InvoiceTaxType;
  grossTotalPaise: number;
  totalDiscountPaise: number;
  taxableTotalPaise: number;
  cgstTotalPaise: number;
  sgstTotalPaise: number;
  igstTotalPaise: number;
  totalTaxPaise: number;
  payableTaxPaise: number;
  beforeRoundOffPaise: number;
  roundOffPaise: number;
  grandTotalPaise: number;
  grandTotalRupees: number;
  reconciles: boolean;
  amountInWords: string;
}

export function isPlaceholderGstin(gstin: string | undefined | null): boolean {
  const clean = (gstin ?? "").trim().toUpperCase();
  if (!clean) return true;
  if (clean.includes("DEMO") || clean.includes("UPDATE IN SETTINGS")) return true;
  return clean.length !== 15;
}

export function toPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) return 0;
  return Math.round((rupees + Number.EPSILON) * 100);
}

export function fromPaise(paise: number): number {
  return paise / 100;
}

export function formatInrFromPaise(
  paise: number,
  options?: { showDecimals?: boolean }
): string {
  const showDecimals = options?.showDecimals ?? paise % 100 !== 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(paise / 100);
}

export function formatSignedInrFromPaise(paise: number): string {
  if (paise === 0) return "₹0.00";
  const sign = paise > 0 ? "+" : "-";
  const absFormatted = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(paise) / 100);
  return `${sign}${absFormatted}`;
}

export function calculateInvoiceTotals(params: {
  lines: InvoiceLineItem[];
  businessState: string;
  customerState: string;
  taxType: InvoiceTaxType;
}): ComputedInvoiceTotals {
  const { lines, businessState, customerState, taxType } = params;
  const isIntraState =
    businessState.trim().toLowerCase() !== "" &&
    businessState.trim().toLowerCase() === customerState.trim().toLowerCase();

  const computedLines: ComputedLineItem[] = lines.map((line) => {
    const qty = Number.isFinite(line.quantity) && line.quantity > 0 ? line.quantity : 0;
    const ratePaise = Math.max(0, toPaise(line.rateInr));
    const grossPaise = Math.round(qty * ratePaise);
    const discountPaise = Math.min(grossPaise, Math.max(0, toPaise(line.discountInr)));
    const taxablePaise = Math.max(0, grossPaise - discountPaise);

    let cgstPaise = 0;
    let sgstPaise = 0;
    let igstPaise = 0;

    if (taxType !== "no_gst" && line.gstSlab > 0) {
      if (isIntraState) {
        cgstPaise = Math.round((taxablePaise * (line.gstSlab / 2)) / 100);
        sgstPaise = cgstPaise;
      } else {
        igstPaise = Math.round((taxablePaise * line.gstSlab) / 100);
      }
    }

    const taxPaise = cgstPaise + sgstPaise + igstPaise;
    const lineTotalPaise =
      taxType === "regular" ? taxablePaise + taxPaise : taxablePaise;

    return {
      id: line.id,
      description: line.description,
      hsnSac: line.hsnSac,
      quantity: qty,
      unit: line.unit,
      ratePaise,
      grossPaise,
      discountPaise,
      taxablePaise,
      gstSlab: taxType === "no_gst" ? 0 : line.gstSlab,
      cgstPaise,
      sgstPaise,
      igstPaise,
      taxPaise,
      lineTotalPaise,
    };
  });

  const grossTotalPaise = computedLines.reduce((acc, l) => acc + l.grossPaise, 0);
  const totalDiscountPaise = computedLines.reduce((acc, l) => acc + l.discountPaise, 0);
  const taxableTotalPaise = computedLines.reduce((acc, l) => acc + l.taxablePaise, 0);
  const cgstTotalPaise = computedLines.reduce((acc, l) => acc + l.cgstPaise, 0);
  const sgstTotalPaise = computedLines.reduce((acc, l) => acc + l.sgstPaise, 0);
  const igstTotalPaise = computedLines.reduce((acc, l) => acc + l.igstPaise, 0);
  const totalTaxPaise = cgstTotalPaise + sgstTotalPaise + igstTotalPaise;

  const payableTaxPaise = taxType === "regular" ? totalTaxPaise : 0;
  const beforeRoundOffPaise = taxableTotalPaise + payableTaxPaise;
  const grandTotalRupees = Math.round(beforeRoundOffPaise / 100);
  const grandTotalPaise = grandTotalRupees * 100;
  const roundOffPaise = grandTotalPaise - beforeRoundOffPaise;

  const reconciles =
    taxableTotalPaise + payableTaxPaise + roundOffPaise === grandTotalPaise;

  return {
    lines: computedLines,
    isIntraState,
    taxType,
    grossTotalPaise,
    totalDiscountPaise,
    taxableTotalPaise,
    cgstTotalPaise,
    sgstTotalPaise,
    igstTotalPaise,
    totalTaxPaise,
    payableTaxPaise,
    beforeRoundOffPaise,
    roundOffPaise,
    grandTotalPaise,
    grandTotalRupees,
    reconciles,
    amountInWords: numberToIndianRupeesWords(grandTotalRupees),
  };
}

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];

const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

function twoDigitsToWords(n: number): string {
  if (n === 0) return "";
  if (n < 20) return ONES[n];
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return one > 0 ? `${TENS[ten]}-${ONES[one]}` : TENS[ten];
}

function threeDigitsToWords(n: number): string {
  if (n === 0) return "";
  const hundred = Math.floor(n / 100);
  const rest = n % 100;
  const parts: string[] = [];
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);
  if (rest > 0) parts.push(twoDigitsToWords(rest));
  return parts.join(" ");
}

function integerToIndianWords(n: number): string {
  if (n === 0) return "Zero";
  const parts: string[] = [];

  const crore = Math.floor(n / 10000000);
  const remAfterCrore = n % 10000000;
  if (crore > 0) {
    parts.push(`${integerToIndianWords(crore)} Crore`);
  }

  const lakh = Math.floor(remAfterCrore / 100000);
  const remAfterLakh = remAfterCrore % 100000;
  if (lakh > 0) {
    parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  }

  const thousand = Math.floor(remAfterLakh / 1000);
  const hundreds = remAfterLakh % 1000;
  if (thousand > 0) {
    parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  }
  if (hundreds > 0) {
    parts.push(threeDigitsToWords(hundreds));
  }

  return parts.join(" ").trim();
}

export function numberToIndianRupeesWords(rupees: number): string {
  const safe = Math.max(0, Math.round(rupees));
  return `Rupees ${integerToIndianWords(safe)} Only`;
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return "—";
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function advanceDateByFrequency(
  isoDate: string,
  frequency: RecurringFrequency
): string {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  if (frequency === "Monthly") {
    d.setMonth(d.getMonth() + 1);
  } else if (frequency === "Quarterly") {
    d.setMonth(d.getMonth() + 3);
  } else {
    d.setFullYear(d.getFullYear() + 1);
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function computeDaysOverdue(
  dueDateIso: string,
  todayIso: string = getTodayIso()
): number {
  const due = new Date(`${dueDateIso}T00:00:00`);
  const today = new Date(`${todayIso}T00:00:00`);
  if (Number.isNaN(due.getTime()) || Number.isNaN(today.getTime())) return 0;
  const diffMs = today.getTime() - due.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  return diffDays > 0 ? diffDays : 0;
}

export interface InvoiceFinancials {
  totals: ComputedInvoiceTotals;
  issuedCreditsPaise: number;
  paymentsReceivedPaise: number;
  balanceDuePaise: number;
  daysOverdue: number;
  derivedStatus: DerivedInvoiceStatus;
}

export function computeInvoiceFinancials(params: {
  invoice: Invoice;
  businessState: string;
  customerState: string;
  creditNotes: CreditNote[];
  payments: Payment[];
  todayIso?: string;
}): InvoiceFinancials {
  const {
    invoice,
    businessState,
    customerState,
    creditNotes,
    payments,
    todayIso = getTodayIso(),
  } = params;

  const totals = calculateInvoiceTotals({
    lines: invoice.lines,
    businessState,
    customerState,
    taxType: invoice.taxType,
  });

  const rawIssuedCreditsPaise = creditNotes
    .filter((cn) => cn.invoiceId === invoice.id && cn.status === "Issued")
    .reduce((sum, cn) => {
      const cnTotals = calculateInvoiceTotals({
        lines: cn.lines,
        businessState,
        customerState,
        taxType: cn.taxType,
      });
      return sum + cnTotals.grandTotalPaise;
    }, 0);

  const issuedCreditsPaise = Math.min(
    totals.grandTotalPaise,
    rawIssuedCreditsPaise
  );

  const rawPaymentsPaise = payments
    .filter((p) => p.invoiceId === invoice.id)
    .reduce((sum, p) => sum + toPaise(p.amountInr), 0);

  const paymentsReceivedPaise = Math.min(
    Math.max(0, totals.grandTotalPaise - issuedCreditsPaise),
    rawPaymentsPaise
  );

  const balanceDuePaise = Math.max(
    0,
    totals.grandTotalPaise - issuedCreditsPaise - paymentsReceivedPaise
  );

  const daysOverdue =
    invoice.status === "Sent" && balanceDuePaise > 0
      ? computeDaysOverdue(invoice.dueDate, todayIso)
      : 0;

  let derivedStatus: DerivedInvoiceStatus = "Draft";
  if (invoice.status === "Sent") {
    if (balanceDuePaise === 0) {
      derivedStatus = "Paid";
    } else if (paymentsReceivedPaise > 0) {
      derivedStatus = "Partially Paid";
    } else if (daysOverdue > 0) {
      derivedStatus = "Overdue";
    } else {
      derivedStatus = "Sent";
    }
  }

  return {
    totals,
    issuedCreditsPaise,
    paymentsReceivedPaise,
    balanceDuePaise,
    daysOverdue,
    derivedStatus,
  };
}

export function buildShareMessages(params: {
  businessName: string;
  invoiceNumber: string;
  balanceDuePaise: number;
  dueDate: string;
  customerName?: string;
}) {
  const {
    businessName,
    invoiceNumber,
    balanceDuePaise,
    dueDate,
    customerName,
  } = params;
  const formattedDue = formatInrFromPaise(balanceDuePaise, {
    showDecimals: balanceDuePaise % 100 !== 0,
  });
  const formattedDate = formatDisplayDate(dueDate);
  const greeting = customerName ? `Hello ${customerName},` : "Hello,";

  const whatsappText = `${greeting}\n\nThis is a friendly reminder from ${businessName} regarding Invoice ${invoiceNumber}.\nBalance Due: ${formattedDue}\nDue Date: ${formattedDate}\n\nThank you for your business!`;

  const emailSubject = `Invoice ${invoiceNumber} from ${businessName} — Balance Due ${formattedDue}`;
  const emailBody = `${greeting}\n\nPlease find the payment details for Invoice ${invoiceNumber} from ${businessName}:\n\n- Invoice Number: ${invoiceNumber}\n- Balance Due: ${formattedDue}\n- Due Date: ${formattedDate}\n\nKindly let us know once payment is initiated.\n\nRegards,\n${businessName}`;
  const fullEmailCopy = `Subject: ${emailSubject}\n\n${emailBody}`;

  return {
    whatsappText,
    emailSubject,
    emailBody,
    fullEmailCopy,
  };
}
