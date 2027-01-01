"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Pencil, Printer } from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import {
  calculateInvoiceTotals,
  formatDisplayDate,
  formatInrFromPaise,
  formatSignedInrFromPaise,
  isPlaceholderGstin,
} from "@/lib/gst";

export default function CreditNoteA4PreviewPage() {
  const params = useParams<{ id: string }>();
  const {
    businessProfile,
    customers,
    invoices,
    creditNotes,
    issueCreditNote,
  } = useDemoStore();

  const cn = creditNotes.find((c) => c.id === params.id);
  const inv = useMemo(
    () => (cn ? invoices.find((i) => i.id === cn.invoiceId) : undefined),
    [invoices, cn]
  );
  const customer = useMemo(
    () =>
      inv ? customers.find((c) => c.id === inv.customerId) : undefined,
    [customers, inv]
  );

  const totals = useMemo(() => {
    if (!cn) return null;
    return calculateInvoiceTotals({
      lines: cn.lines,
      businessState: businessProfile.state,
      customerState: customer?.state ?? businessProfile.state,
      taxType: cn.taxType,
    });
  }, [cn, businessProfile.state, customer?.state]);

  if (!cn || !totals) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-lg font-semibold text-slate-900">
          Credit note not found
        </h1>
        <Link
          href="/credit-notes"
          className="mt-4 inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to Credit Notes
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs print:hidden">
        <div className="flex items-center gap-3">
          <Link
            href="/credit-notes"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Credit Notes</span>
          </Link>
          <span className="text-slate-300">|</span>
          <span className="font-mono text-sm font-semibold text-slate-900">
            {cn.creditNoteNumber}
          </span>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
              cn.status === "Issued"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-slate-100 text-slate-700"
            }`}
          >
            {cn.status}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {cn.status === "Draft" && (
            <>
              <Link
                href={`/credit-notes/${cn.id}/edit`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Pencil className="h-4 w-4" />
                <span>Edit</span>
              </Link>
              <button
                type="button"
                onClick={() => issueCreditNote(cn.id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Issue Credit Note</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Printer className="h-4 w-4" />
            <span>Print / Save as PDF</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto pb-6 print:overflow-visible print:pb-0">
        <article className="mx-auto w-full max-w-[210mm] min-h-[297mm] rounded-xl border border-slate-200 bg-white p-8 sm:p-10 shadow-sm text-slate-900 print:max-w-none print:min-h-0 print:rounded-none print:border-0 print:p-0 print:shadow-none flex flex-col justify-between">
          <div className="space-y-6">
            <header className="flex flex-col gap-4 border-b-2 border-slate-900 pb-5 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="mb-1.5 inline-block rounded bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/adnex-solvix-logo.png"
                    alt="ADNEX SOLVIX"
                    className="h-10 w-auto object-contain"
                  />
                </div>
                <h1 className="text-lg font-bold text-slate-900">
                  {businessProfile.businessName}
                </h1>
                <p className="mt-0.5 max-w-sm whitespace-pre-line text-xs text-slate-600">
                  {businessProfile.address}
                </p>
                <p className="mt-1 text-xs text-slate-700">
                  State: {businessProfile.state}
                  {!isPlaceholderGstin(businessProfile.gstin) && (
                    <>
                      {" "}• GSTIN:{" "}
                      <span className="font-mono">
                        {businessProfile.gstin}
                      </span>
                    </>
                  )}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-xs font-bold uppercase tracking-widest text-indigo-700">
                  Credit Note
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-slate-900">
                  {cn.creditNoteNumber}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Date: {formatDisplayDate(cn.creditDate)}
                </p>
                {inv && (
                  <p className="text-xs text-slate-600">
                    Against Invoice:{" "}
                    <span className="font-mono font-semibold">
                      {inv.invoiceNumber}
                    </span>
                  </p>
                )}
              </div>
            </header>

            <section className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50/60 p-4 text-xs sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Customer
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {customer?.businessName ?? "Unknown"}
                </p>
                <p className="text-slate-700">
                  State: {customer?.state ?? "—"} • GSTIN:{" "}
                  <span className="font-mono">{customer?.gstin || "—"}</span>
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Reason
                </p>
                <p className="mt-1 font-medium text-slate-800">{cn.reason}</p>
              </div>
            </section>

            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-y border-slate-300 bg-slate-100 text-[11px] font-bold uppercase text-slate-700">
                  <th className="px-2.5 py-2">#</th>
                  <th className="px-2.5 py-2">Description</th>
                  <th className="px-2.5 py-2">HSN/SAC</th>
                  <th className="px-2.5 py-2 text-right">Qty</th>
                  <th className="px-2.5 py-2 text-right">Rate</th>
                  <th className="px-2.5 py-2 text-right">Taxable</th>
                  <th className="px-2.5 py-2 text-right">GST</th>
                  <th className="px-2.5 py-2 text-right">Credit Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {totals.lines.map((line, idx) => (
                  <tr key={line.id}>
                    <td className="px-2.5 py-2">{idx + 1}</td>
                    <td className="px-2.5 py-2 font-medium">
                      {line.description}
                    </td>
                    <td className="px-2.5 py-2 font-mono">{line.hsnSac || "—"}</td>
                    <td className="px-2.5 py-2 text-right">
                      {line.quantity} {line.unit}
                    </td>
                    <td className="px-2.5 py-2 text-right">
                      {formatInrFromPaise(line.ratePaise, { showDecimals: true })}
                    </td>
                    <td className="px-2.5 py-2 text-right">
                      {formatInrFromPaise(line.taxablePaise, {
                        showDecimals: true,
                      })}
                    </td>
                    <td className="px-2.5 py-2 text-right">{line.gstSlab}%</td>
                    <td className="px-2.5 py-2 text-right font-semibold">
                      {formatInrFromPaise(line.lineTotalPaise, {
                        showDecimals: true,
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-12">
              <div className="sm:col-span-7 space-y-2 text-xs">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                  <p className="text-[11px] font-bold uppercase text-slate-500">
                    Amount in Words
                  </p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {totals.amountInWords}
                  </p>
                </div>
                {cn.notes && (
                  <p className="text-slate-600">
                    <strong>Notes:</strong> {cn.notes}
                  </p>
                )}
              </div>

              <dl className="sm:col-span-5 space-y-1.5 rounded-lg border border-slate-200 p-3.5 text-xs">
                <div className="flex justify-between">
                  <dt>Taxable Credit</dt>
                  <dd>
                    {formatInrFromPaise(totals.taxableTotalPaise, {
                      showDecimals: true,
                    })}
                  </dd>
                </div>
                {cn.taxType === "no_gst" ? (
                  <div className="flex justify-between text-slate-500">
                    <dt>GST (No GST)</dt>
                    <dd>₹0.00</dd>
                  </div>
                ) : totals.isIntraState ? (
                  <>
                    <div className="flex justify-between">
                      <dt>CGST</dt>
                      <dd>
                        {formatInrFromPaise(totals.cgstTotalPaise, {
                          showDecimals: true,
                        })}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>SGST</dt>
                      <dd>
                        {formatInrFromPaise(totals.sgstTotalPaise, {
                          showDecimals: true,
                        })}
                      </dd>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between">
                    <dt>IGST</dt>
                    <dd>
                      {formatInrFromPaise(totals.igstTotalPaise, {
                        showDecimals: true,
                      })}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt>Round-off</dt>
                  <dd className="font-mono">
                    {formatSignedInrFromPaise(totals.roundOffPaise)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-slate-300 pt-2 text-sm font-bold">
                  <dt>Total Credit</dt>
                  <dd className="text-indigo-700">
                    {formatInrFromPaise(totals.grandTotalPaise, {
                      showDecimals: true,
                    })}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <footer className="mt-8 border-t border-slate-200 pt-4 text-right text-xs text-slate-500">
            For {businessProfile.businessName} • Authorised Signatory (Placeholder)
          </footer>
        </article>
      </div>
    </div>
  );
}
