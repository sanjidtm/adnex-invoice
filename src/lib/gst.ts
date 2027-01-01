import { InvoiceLineItem, InvoiceTaxType } from "@/types/invoice";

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
