"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Pencil,
  Printer,
  Send,
  CheckCircle2,
  PlusCircle,
  Trash2,
  Copy,
  Mail,
  MessageCircle,
  AlertCircle,
  FileMinus2,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import {
  buildShareMessages,
  calculateInvoiceTotals,
  computeInvoiceFinancials,
  formatDisplayDate,
  formatInrFromPaise,
  formatSignedInrFromPaise,
  getTodayIso,
  isPlaceholderGstin,
} from "@/lib/gst";
import { UpiQrCode } from "@/components/UpiQrCode";
import { DerivedInvoiceStatus, PaymentMode } from "@/types/invoice";

const STATUS_BADGE: Record<DerivedInvoiceStatus, string> = {
  Draft: "border-slate-200 bg-slate-100 text-slate-700",
  Sent: "border-blue-200 bg-blue-50 text-blue-700",
  "Partially Paid": "border-amber-200 bg-amber-50 text-amber-700",
  Paid: "border-emerald-200 bg-emerald-50 text-emerald-700",
  Overdue: "border-rose-200 bg-rose-50 text-rose-700",
};

const PAYMENT_MODES: PaymentMode[] = [
  "UPI",
  "Bank Transfer",
  "Cash",
  "Cheque",
];

export default function InvoiceA4PreviewPage() {
  const params = useParams<{ id: string }>();
  const {
    businessProfile,
    customers,
    invoices,
    quotes,
    creditNotes,
    payments,
    markInvoiceAsSent,
    addPayment,
    deletePayment,
  } = useDemoStore();

  const invoice = invoices.find((inv) => inv.id === params.id);
  const customer = useMemo(
    () =>
      invoice
        ? customers.find((c) => c.id === invoice.customerId)
        : undefined,
    [customers, invoice]
  );

  const financials = useMemo(() => {
    if (!invoice) return null;
    return computeInvoiceFinancials({
      invoice,
      businessState: businessProfile.state,
      customerState: customer?.state ?? businessProfile.state,
      creditNotes,
      payments,
    });
  }, [invoice, businessProfile.state, customer?.state, creditNotes, payments]);

  const linkedCreditNotes = useMemo(() => {
    if (!invoice) return [];
    return creditNotes
      .filter((cn) => cn.invoiceId === invoice.id)
      .map((cn) => ({
        cn,
        totals: calculateInvoiceTotals({
          lines: cn.lines,
          businessState: businessProfile.state,
          customerState: customer?.state ?? businessProfile.state,
          taxType: cn.taxType,
        }),
      }));
  }, [creditNotes, invoice, businessProfile.state, customer?.state]);

  const invoicePayments = useMemo(
    () => (invoice ? payments.filter((p) => p.invoiceId === invoice.id) : []),
    [payments, invoice]
  );

  const sourceQuote = useMemo(
    () =>
      invoice?.sourceQuoteId
        ? quotes.find((q) => q.id === invoice.sourceQuoteId)
        : undefined,
    [quotes, invoice?.sourceQuoteId]
  );

  // Payment form state
  const [payDate, setPayDate] = useState(getTodayIso());
  const [payAmount, setPayAmount] = useState("");
  const [payMode, setPayMode] = useState<PaymentMode>("UPI");
  const [payNote, setPayNote] = useState("");
  const [payError, setPayError] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<"wa" | "email" | null>(null);

  if (!invoice || !financials) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-lg font-semibold text-slate-900">
          Invoice not found
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          This demo invoice does not exist in the current session.
        </p>
        <Link
          href="/invoices"
          className="mt-4 inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Back to Invoices
        </Link>
      </div>
    );
  }

  const { totals, issuedCreditsPaise, paymentsReceivedPaise, balanceDuePaise, derivedStatus } =
    financials;

  const shareMessages = buildShareMessages({
    businessName: businessProfile.businessName,
    invoiceNumber: invoice.invoiceNumber,
    balanceDuePaise,
    dueDate: invoice.dueDate,
    customerName: customer?.name,
  });

  const phoneDigits = (customer?.phone ?? "").replace(/\D/g, "");
  const whatsappUrl = phoneDigits
    ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(
        shareMessages.whatsappText
      )}`
    : `https://wa.me/?text=${encodeURIComponent(shareMessages.whatsappText)}`;

  const mailtoUrl = customer?.email
    ? `mailto:${encodeURIComponent(
        customer.email
      )}?subject=${encodeURIComponent(
        shareMessages.emailSubject
      )}&body=${encodeURIComponent(shareMessages.emailBody)}`
    : undefined;

  const handleCopy = async (kind: "wa" | "email", text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayError("");
    const amt = Number(payAmount);
    if (!payAmount.trim() || Number.isNaN(amt) || amt <= 0) {
      setPayError("Payment amount must be greater than zero.");
      return;
    }
    const res = await addPayment({
      invoiceId: invoice.id,
      paymentDate: payDate,
      amountInr: Math.round(amt * 100) / 100,
      mode: payMode,
      note: payNote.trim(),
    });
    if (!res.ok) {
      setPayError(res.error);
      return;
    }
    setPayAmount("");
    setPayNote("");
  };

  const qrAmountRupees = balanceDuePaise / 100;

  return (
    <div className="space-y-5">
      {/* Screen Toolbar (hidden when printing) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/invoices"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Invoices</span>
          </Link>
          <span className="text-slate-300">|</span>
          <span className="font-mono text-sm font-semibold text-slate-900">
            {invoice.invoiceNumber}
          </span>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[derivedStatus]}`}
          >
            {derivedStatus}
          </span>
          {sourceQuote && (
            <Link
              href={`/quotes/${sourceQuote.id}`}
              className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 hover:underline"
            >
              From {sourceQuote.quoteNumber}
            </Link>
          )}
          {totals.reconciles && (
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Totals Reconciled
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/invoices/${invoice.id}/edit`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Pencil className="h-4 w-4" />
            <span>Edit</span>
          </Link>
          {invoice.status === "Draft" && (
            <button
              type="button"
              onClick={() => markInvoiceAsSent(invoice.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-100"
            >
              <Send className="h-4 w-4" />
              <span>Mark as Sent</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-blue-700"
          >
            <Printer className="h-4 w-4" />
            <span>Print / Save as PDF</span>
          </button>
        </div>
      </div>

      {/* Share & Payments Management Panels (hidden when printing) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 print:hidden">
        {/* Share Panel */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-5">
          <h2 className="text-sm font-semibold text-slate-900">
            Share Invoice Reminder
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Shares current balance due:{" "}
            <strong className="text-slate-800">
              {formatInrFromPaise(balanceDuePaise, { showDecimals: true })}
            </strong>
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>WhatsApp Share</span>
            </a>

            <button
              type="button"
              onClick={() => handleCopy("wa", shareMessages.whatsappText)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>
                {copiedType === "wa" ? "Copied!" : "Copy share text"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleCopy("email", shareMessages.fullEmailCopy)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>
                {copiedType === "email" ? "Copied!" : "Copy email text"}
              </span>
            </button>

            {mailtoUrl && (
              <a
                href={mailtoUrl}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>Open Email</span>
              </a>
            )}
          </div>
        </section>

        {/* Record Payment & Credit Notes Panel */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Payments &amp; Credit Notes
            </h2>
            <Link
              href="/credit-notes/new"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
            >
              <FileMinus2 className="h-3.5 w-3.5" />
              <span>New Credit Note</span>
            </Link>
          </div>

          {payError && (
            <div
              role="alert"
              className="mt-2 flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{payError}</span>
            </div>
          )}

          {invoice.status === "Draft" ? (
            <p className="mt-2 text-xs text-slate-500">
              Mark this invoice as Sent before recording payments.
            </p>
          ) : balanceDuePaise === 0 ? (
            <p className="mt-2 text-xs font-medium text-emerald-700">
              Invoice is settled in full (Balance Due: ₹0.00).
            </p>
          ) : (
            <form
              onSubmit={handleRecordPayment}
              className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-5"
            >
              <input
                type="number"
                step="any"
                value={payAmount}
                onChange={(e) => {
                  setPayError("");
                  setPayAmount(e.target.value);
                }}
                placeholder={`Amount (max ₹${(balanceDuePaise / 100).toFixed(2)})`}
                aria-label="Payment amount"
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs sm:col-span-2"
              />
              <select
                value={payMode}
                onChange={(e) => setPayMode(e.target.value as PaymentMode)}
                aria-label="Payment mode"
                className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
              >
                {PAYMENT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                aria-label="Payment date"
                className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="Payment note / UTR (optional)"
                aria-label="Payment note"
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs sm:col-span-5"
              />
            </form>
          )}

          {invoicePayments.length > 0 && (
            <div className="mt-3 border-t border-slate-100 pt-2.5 space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Payment History
              </p>
              {invoicePayments.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded bg-slate-50 px-2.5 py-1.5 text-xs"
                >
                  <span>
                    <strong>
                      {formatInrFromPaise(Math.round(p.amountInr * 100), {
                        showDecimals: true,
                      })}
                    </strong>{" "}
                    • {p.mode} • {formatDisplayDate(p.paymentDate)}
                    {p.note ? ` (${p.note})` : ""}
                  </span>
                  {confirmDeleteId === p.id ? (
                    <span className="inline-flex gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          deletePayment(p.id);
                          setConfirmDeleteId(null);
                        }}
                        className="rounded bg-rose-600 px-2 py-0.5 text-[11px] font-semibold text-white"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded border border-slate-300 px-1.5 py-0.5 text-[11px]"
                      >
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(p.id)}
                      className="text-slate-400 hover:text-rose-600"
                      title="Delete payment"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {linkedCreditNotes.length > 0 && (
            <div className="mt-3 border-t border-slate-100 pt-2.5 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Linked Credit Notes
              </p>
              {linkedCreditNotes.map(({ cn, totals: cnTotals }) => (
                <div
                  key={cn.id}
                  className="flex items-center justify-between text-xs"
                >
                  <Link
                    href={`/credit-notes/${cn.id}`}
                    className="font-mono font-semibold text-indigo-600 hover:underline"
                  >
                    {cn.creditNoteNumber} ({cn.status})
                  </Link>
                  <span className="font-medium text-slate-700">
                    -
                    {formatInrFromPaise(cnTotals.grandTotalPaise, {
                      showDecimals: true,
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* A4 Sheet Container */}
      <div className="overflow-x-auto pb-6 print:overflow-visible print:pb-0">
        <article
          aria-label="A4 Tax Invoice"
          className="mx-auto w-full max-w-[210mm] min-h-[297mm] rounded-xl border border-slate-200 bg-white p-8 sm:p-10 shadow-sm text-slate-900 print:max-w-none print:min-h-0 print:rounded-none print:border-0 print:p-0 print:shadow-none flex flex-col justify-between"
        >
          <div className="space-y-6">
            {/* Header: Business Info & Invoice Title */}
            <header className="flex flex-col gap-4 border-b-2 border-slate-900 pb-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1.5">
                <div className="inline-block rounded bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/adnex-solvix-logo.png"
                    alt="ADNEX SOLVIX"
                    className="h-11 w-auto object-contain"
                  />
                </div>
                <div>
                  <h1 className="text-lg font-bold tracking-tight text-slate-900">
                    {businessProfile.businessName}
                  </h1>
                  <p className="mt-0.5 max-w-sm whitespace-pre-line text-xs leading-relaxed text-slate-600">
                    {businessProfile.address}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-slate-700">
                    <span>
                      <strong>State:</strong> {businessProfile.state}
                    </span>
                    {!isPlaceholderGstin(businessProfile.gstin) && (
                      <span>
                        <strong>GSTIN:</strong>{" "}
                        <span className="font-mono">
                          {businessProfile.gstin}
                        </span>
                      </span>
                    )}
                    {businessProfile.phone && (
                      <span>
                        <strong>Phone:</strong> {businessProfile.phone}
                      </span>
                    )}
                    {businessProfile.email && (
                      <span>
                        <strong>Email:</strong> {businessProfile.email}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="sm:text-right">
                <p className="text-xs font-bold uppercase tracking-widest text-blue-700">
                  {invoice.taxType === "no_gst"
                    ? "Bill of Supply / Invoice"
                    : "Tax Invoice"}
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-slate-900">
                  {invoice.invoiceNumber}
                </p>
                <dl className="mt-2 space-y-0.5 text-xs text-slate-600">
                  <div>
                    <dt className="inline font-medium text-slate-700">
                      Invoice Date:{" "}
                    </dt>
                    <dd className="inline">
                      {formatDisplayDate(invoice.invoiceDate)}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline font-medium text-slate-700">
                      Due Date:{" "}
                    </dt>
                    <dd className="inline">
                      {formatDisplayDate(invoice.dueDate)}
                    </dd>
                  </div>
                </dl>
              </div>
            </header>

            {/* Billed To & Place of Supply */}
            <section className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Billed To
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {customer?.businessName ?? "Unknown Customer"}
                </p>
                <p className="text-xs text-slate-700">
                  Attn: {customer?.name ?? "—"}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Phone: {customer?.phone ?? "—"}
                  {customer?.email ? ` • ${customer.email}` : ""}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Place of Supply &amp; Tax Info
                </p>
                <p className="mt-1 text-xs text-slate-700">
                  <strong>State:</strong> {customer?.state ?? "—"}
                </p>
                <p className="mt-0.5 text-xs text-slate-700">
                  <strong>Customer GSTIN:</strong>{" "}
                  <span className="font-mono">{customer?.gstin || "—"}</span>
                </p>
                <p className="mt-1 text-xs font-medium text-slate-600">
                  {invoice.taxType === "no_gst"
                    ? "No GST Applied"
                    : invoice.taxType === "reverse_charge"
                    ? "Tax Payable Under Reverse Charge"
                    : totals.isIntraState
                    ? "Intra-State Supply (CGST + SGST)"
                    : "Inter-State Supply (IGST)"}
                </p>
              </div>
            </section>

            {/* Line Items Table */}
            <section>
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-y border-slate-300 bg-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-700">
                    <th className="px-2.5 py-2.5">#</th>
                    <th className="px-2.5 py-2.5">Description</th>
                    <th className="px-2.5 py-2.5">HSN/SAC</th>
                    <th className="px-2.5 py-2.5 text-right">Qty</th>
                    <th className="px-2.5 py-2.5 text-right">Rate</th>
                    <th className="px-2.5 py-2.5 text-right">Disc.</th>
                    <th className="px-2.5 py-2.5 text-right">Taxable</th>
                    <th className="px-2.5 py-2.5 text-right">GST</th>
                    <th className="px-2.5 py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {totals.lines.map((line, idx) => (
                    <tr key={line.id}>
                      <td className="px-2.5 py-2.5 text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-2.5 py-2.5 font-medium text-slate-900">
                        {line.description}
                      </td>
                      <td className="px-2.5 py-2.5 font-mono text-slate-600">
                        {line.hsnSac || "—"}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 text-right text-slate-700">
                        {line.quantity} {line.unit}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 text-right text-slate-700">
                        {formatInrFromPaise(line.ratePaise, {
                          showDecimals: true,
                        })}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 text-right text-slate-600">
                        {line.discountPaise > 0
                          ? formatInrFromPaise(line.discountPaise, {
                              showDecimals: true,
                            })
                          : "—"}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 text-right font-medium text-slate-800">
                        {formatInrFromPaise(line.taxablePaise, {
                          showDecimals: true,
                        })}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 text-right text-slate-600">
                        {line.gstSlab}%
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 text-right font-semibold text-slate-900">
                        {formatInrFromPaise(line.lineTotalPaise, {
                          showDecimals: true,
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {/* Totals + Amount in Words */}
            <section className="grid grid-cols-1 gap-6 sm:grid-cols-12">
              <div className="space-y-3 sm:col-span-7">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Amount in Words
                  </p>
                  <p className="mt-1 text-xs font-semibold text-slate-900">
                    {totals.amountInWords}
                  </p>
                </div>

                {invoice.taxType === "reverse_charge" && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
                    Tax payable under reverse charge — GST of{" "}
                    {formatInrFromPaise(totals.totalTaxPaise, {
                      showDecimals: true,
                    })}{" "}
                    is not added to the invoice total payable.
                  </div>
                )}

                {invoice.notes && (
                  <div className="text-xs text-slate-600">
                    <p className="font-semibold text-slate-700">Notes</p>
                    <p className="mt-0.5 whitespace-pre-line">{invoice.notes}</p>
                  </div>
                )}
              </div>

              <div className="sm:col-span-5">
                <dl className="space-y-1.5 rounded-lg border border-slate-200 p-3.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <dt>Taxable Subtotal</dt>
                    <dd className="font-medium text-slate-900">
                      {formatInrFromPaise(totals.taxableTotalPaise, {
                        showDecimals: true,
                      })}
                    </dd>
                  </div>
                  {totals.totalDiscountPaise > 0 && (
                    <div className="flex justify-between text-slate-500">
                      <dt>Total Discount Applied</dt>
                      <dd>
                        -
                        {formatInrFromPaise(totals.totalDiscountPaise, {
                          showDecimals: true,
                        })}
                      </dd>
                    </div>
                  )}

                  {invoice.taxType === "no_gst" ? (
                    <div className="flex justify-between text-slate-500">
                      <dt>GST (No GST)</dt>
                      <dd>₹0.00</dd>
                    </div>
                  ) : totals.isIntraState ? (
                    <>
                      <div className="flex justify-between text-slate-600">
                        <dt>
                          CGST
                          {invoice.taxType === "reverse_charge" ? " (RCM)" : ""}
                        </dt>
                        <dd className="font-medium text-slate-900">
                          {formatInrFromPaise(totals.cgstTotalPaise, {
                            showDecimals: true,
                          })}
                        </dd>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <dt>
                          SGST
                          {invoice.taxType === "reverse_charge" ? " (RCM)" : ""}
                        </dt>
                        <dd className="font-medium text-slate-900">
                          {formatInrFromPaise(totals.sgstTotalPaise, {
                            showDecimals: true,
                          })}
                        </dd>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between text-slate-600">
                      <dt>
                        IGST
                        {invoice.taxType === "reverse_charge" ? " (RCM)" : ""}
                      </dt>
                      <dd className="font-medium text-slate-900">
                        {formatInrFromPaise(totals.igstTotalPaise, {
                          showDecimals: true,
                        })}
                      </dd>
                    </div>
                  )}

                  <div className="flex justify-between text-slate-600">
                    <dt>Round-off</dt>
                    <dd className="font-mono">
                      {formatSignedInrFromPaise(totals.roundOffPaise)}
                    </dd>
                  </div>

                  <div className="flex items-baseline justify-between border-t border-slate-300 pt-2 text-sm font-bold text-slate-900">
                    <dt>Grand Total</dt>
                    <dd className="text-base text-blue-700 print:text-slate-900">
                      {formatInrFromPaise(totals.grandTotalPaise, {
                        showDecimals: true,
                      })}
                    </dd>
                  </div>

                  {issuedCreditsPaise > 0 && (
                    <div className="flex justify-between text-indigo-700">
                      <dt>Credit Notes Issued</dt>
                      <dd>
                        -
                        {formatInrFromPaise(issuedCreditsPaise, {
                          showDecimals: true,
                        })}
                      </dd>
                    </div>
                  )}

                  {paymentsReceivedPaise > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <dt>Payments Received</dt>
                      <dd>
                        -
                        {formatInrFromPaise(paymentsReceivedPaise, {
                          showDecimals: true,
                        })}
                      </dd>
                    </div>
                  )}

                  {(issuedCreditsPaise > 0 || paymentsReceivedPaise > 0) && (
                    <div className="flex items-baseline justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                      <dt>Balance Due</dt>
                      <dd>
                        {formatInrFromPaise(balanceDuePaise, {
                          showDecimals: true,
                        })}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            </section>
          </div>

          {/* Footer: Bank Details, UPI QR, Terms, Signature */}
          <footer className="mt-8 space-y-5 border-t border-slate-200 pt-5">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-12 items-start">
              <div className="space-y-2 text-xs sm:col-span-5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Bank Details
                </p>
                {businessProfile.bankName || businessProfile.accountNumber ? (
                  <dl className="space-y-0.5 text-slate-700">
                    {businessProfile.bankName && (
                      <div>
                        <dt className="inline text-slate-500">Bank: </dt>
                        <dd className="inline font-medium">
                          {businessProfile.bankName}
                        </dd>
                      </div>
                    )}
                    {businessProfile.accountName && (
                      <div>
                        <dt className="inline text-slate-500">A/C Name: </dt>
                        <dd className="inline font-medium">
                          {businessProfile.accountName}
                        </dd>
                      </div>
                    )}
                    {businessProfile.accountNumber && (
                      <div>
                        <dt className="inline text-slate-500">A/C No: </dt>
                        <dd className="inline font-mono">
                          {businessProfile.accountNumber}
                        </dd>
                      </div>
                    )}
                    {businessProfile.ifscCode && (
                      <div>
                        <dt className="inline text-slate-500">IFSC: </dt>
                        <dd className="inline font-mono">
                          {businessProfile.ifscCode}
                        </dd>
                      </div>
                    )}
                    {businessProfile.branch && (
                      <div>
                        <dt className="inline text-slate-500">Branch: </dt>
                        <dd className="inline">{businessProfile.branch}</dd>
                      </div>
                    )}
                  </dl>
                ) : (
                  <p className="text-slate-400">
                    Bank details not configured yet.
                  </p>
                )}
              </div>

              <div className="sm:col-span-3 flex justify-start sm:justify-center">
                {balanceDuePaise <= 0 ? (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-center">
                    <p className="text-xs font-bold text-emerald-700">
                      PAID IN FULL
                    </p>
                    <p className="mt-0.5 text-[10px] text-emerald-600">
                      No balance due
                    </p>
                  </div>
                ) : businessProfile.upiId.trim() ? (
                  <UpiQrCode
                    upiId={businessProfile.upiId}
                    payeeName={businessProfile.businessName}
                    amountRupees={qrAmountRupees}
                    invoiceNumber={invoice.invoiceNumber}
                  />
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-center text-[10px] text-slate-400">
                    UPI ID not configured
                  </div>
                )}
              </div>

              <div className="sm:col-span-4 flex flex-col justify-between sm:items-end sm:text-right">
                <div className="text-xs text-slate-600 w-full">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Terms &amp; Conditions
                  </p>
                  <p className="mt-1 whitespace-pre-line text-[11px] leading-relaxed">
                    {invoice.terms || businessProfile.invoiceTerms}
                  </p>
                </div>

                <div className="mt-8 w-44 border-t border-slate-300 pt-1.5 text-center sm:text-right">
                  <p className="text-[11px] font-semibold text-slate-700">
                    For {businessProfile.businessName}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Authorised Signatory (Placeholder)
                  </p>
                </div>
              </div>
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
}
