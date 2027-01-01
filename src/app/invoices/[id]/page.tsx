"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Pencil, Printer, Send, CheckCircle2 } from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import {
  calculateInvoiceTotals,
  formatDisplayDate,
  formatInrFromPaise,
  formatSignedInrFromPaise,
} from "@/lib/gst";
import { UpiQrCode } from "@/components/UpiQrCode";

export default function InvoiceA4PreviewPage() {
  const params = useParams<{ id: string }>();
  const { businessProfile, customers, invoices, markInvoiceAsSent } =
    useDemoStore();

  const invoice = invoices.find((inv) => inv.id === params.id);
  const customer = useMemo(
    () =>
      invoice
        ? customers.find((c) => c.id === invoice.customerId)
        : undefined,
    [customers, invoice]
  );

  const totals = useMemo(() => {
    if (!invoice) return null;
    return calculateInvoiceTotals({
      lines: invoice.lines,
      businessState: businessProfile.state,
      customerState: customer?.state ?? businessProfile.state,
      taxType: invoice.taxType,
    });
  }, [invoice, businessProfile.state, customer?.state]);

  if (!invoice || !totals) {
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

  return (
    <div className="space-y-4">
      {/* Screen Toolbar (hidden when printing) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs print:hidden">
        <div className="flex items-center gap-3">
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
            className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
              invoice.status === "Sent"
                ? "border-blue-200 bg-blue-50 text-blue-700"
                : "border-slate-200 bg-slate-100 text-slate-700"
            }`}
          >
            {invoice.status}
          </span>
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

      {/* A4 Sheet Container */}
      <div className="overflow-x-auto pb-6 print:overflow-visible print:pb-0">
        <article
          aria-label="A4 Tax Invoice"
          className="mx-auto w-full max-w-[210mm] min-h-[297mm] rounded-xl border border-slate-200 bg-white p-8 sm:p-10 shadow-sm text-slate-900 print:max-w-none print:min-h-0 print:rounded-none print:border-0 print:p-0 print:shadow-none flex flex-col justify-between"
        >
          <div className="space-y-6">
            {/* Header: Business Info & Invoice Title */}
            <header className="flex flex-col gap-4 border-b-2 border-slate-900 pb-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700 text-white font-bold text-lg print:bg-blue-700">
                  A
                </div>
                <div>
                  <h1 className="text-xl font-bold tracking-tight text-slate-900">
                    {businessProfile.businessName}
                  </h1>
                  <p className="mt-0.5 max-w-sm whitespace-pre-line text-xs leading-relaxed text-slate-600">
                    {businessProfile.address}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-slate-700">
                    <span>
                      <strong>State:</strong> {businessProfile.state}
                    </span>
                    <span>
                      <strong>GSTIN (Demo):</strong>{" "}
                      <span className="font-mono">
                        {businessProfile.gstin || "—"}
                      </span>
                    </span>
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
                </dl>
              </div>
            </section>
          </div>

          {/* Footer: Bank Details, UPI QR, Terms, Signature */}
          <footer className="mt-8 space-y-5 border-t border-slate-200 pt-5">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-12 items-start">
              <div className="space-y-2 text-xs sm:col-span-5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Bank Details (Demo)
                </p>
                <dl className="space-y-0.5 text-slate-700">
                  <div>
                    <dt className="inline text-slate-500">Bank: </dt>
                    <dd className="inline font-medium">
                      {businessProfile.bankName}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline text-slate-500">A/C Name: </dt>
                    <dd className="inline font-medium">
                      {businessProfile.accountName}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline text-slate-500">A/C No: </dt>
                    <dd className="inline font-mono">
                      {businessProfile.accountNumber}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline text-slate-500">IFSC: </dt>
                    <dd className="inline font-mono">
                      {businessProfile.ifscCode}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline text-slate-500">Branch: </dt>
                    <dd className="inline">{businessProfile.branch}</dd>
                  </div>
                </dl>
              </div>

              <div className="sm:col-span-3 flex justify-start sm:justify-center">
                <UpiQrCode
                  upiId={businessProfile.upiId}
                  payeeName={businessProfile.businessName}
                  amountRupees={totals.grandTotalRupees}
                  invoiceNumber={invoice.invoiceNumber}
                />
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
