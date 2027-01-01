"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FilePlus2,
  Search,
  FileSpreadsheet,
  Eye,
  Pencil,
  ArrowRightCircle,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import {
  calculateInvoiceTotals,
  formatDisplayDate,
  formatInrFromPaise,
} from "@/lib/gst";
import { QuoteStatus } from "@/types/invoice";

const QUOTE_BADGE: Record<QuoteStatus, string> = {
  Draft: "bg-slate-100 text-slate-700 border-slate-200",
  Sent: "bg-blue-50 text-blue-700 border-blue-200",
  Accepted: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Rejected: "bg-rose-50 text-rose-700 border-rose-200",
  Converted: "bg-indigo-50 text-indigo-700 border-indigo-200",
};

const FILTER_STATUSES: Array<"All" | QuoteStatus> = [
  "All",
  "Draft",
  "Sent",
  "Accepted",
  "Rejected",
  "Converted",
];

export default function QuotesPage() {
  const router = useRouter();
  const { businessProfile, customers, quotes, invoices, convertQuoteToInvoice } =
    useDemoStore();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | QuoteStatus>("All");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [actionError, setActionError] = useState("");

  const enriched = useMemo(() => {
    return quotes.map((q) => {
      const customer = customers.find((c) => c.id === q.customerId);
      const totals = calculateInvoiceTotals({
        lines: q.lines,
        businessState: businessProfile.state,
        customerState: customer?.state ?? businessProfile.state,
        taxType: q.taxType,
      });
      const linkedInvoice = q.convertedInvoiceId
        ? invoices.find((i) => i.id === q.convertedInvoiceId)
        : undefined;
      return { quote: q, customer, totals, linkedInvoice };
    });
  }, [quotes, customers, businessProfile.state, invoices]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enriched.filter(({ quote, customer }) => {
      if (statusFilter !== "All" && quote.status !== statusFilter) return false;
      if (fromDate && quote.quoteDate < fromDate) return false;
      if (toDate && quote.quoteDate > toDate) return false;
      if (!q) return true;
      return (
        quote.quoteNumber.toLowerCase().includes(q) ||
        (customer?.businessName ?? "").toLowerCase().includes(q) ||
        (customer?.name ?? "").toLowerCase().includes(q)
      );
    });
  }, [enriched, searchQuery, statusFilter, fromDate, toDate]);

  const handleConvert = async (quoteId: string) => {
    setActionError("");
    const res = await convertQuoteToInvoice(quoteId);
    if (!res.ok) {
      setActionError(res.error);
      return;
    }
    router.push(`/invoices/${res.data.id}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Quotes
            </h1>
            <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              {quotes.length} Demo
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Create GST quotations and convert Sent/Accepted quotes into Draft
            invoices.
          </p>
        </div>

        <Link
          href="/quotes/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700"
        >
          <FilePlus2 className="h-4 w-4" />
          <span>New Quote</span>
        </Link>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          {actionError}
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by quote number or customer..."
              aria-label="Search quotes"
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="From date"
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-700"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="To date"
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-700"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs font-medium">
            {FILTER_STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-md px-2.5 py-1.5 transition ${
                  statusFilter === st
                    ? "bg-white text-blue-700 shadow-xs font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <FileSpreadsheet className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No matching demo quotes
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Quote #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Valid Till</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map(({ quote, customer, totals, linkedInvoice }) => (
                  <tr key={quote.id} className="hover:bg-slate-50/60">
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold text-blue-600">
                      <Link
                        href={`/quotes/${quote.id}`}
                        className="hover:underline"
                      >
                        {quote.quoteNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-slate-900">
                        {customer?.businessName ?? "Unknown"}
                      </div>
                      <div className="text-xs text-slate-500">
                        {customer?.name ?? "—"} • {customer?.state ?? "—"}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                      {formatDisplayDate(quote.quoteDate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                      {formatDisplayDate(quote.validTill)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold text-slate-900">
                      {formatInrFromPaise(totals.grandTotalPaise, {
                        showDecimals: false,
                      })}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${QUOTE_BADGE[quote.status]}`}
                      >
                        {quote.status}
                      </span>
                      {linkedInvoice && (
                        <div className="mt-1 text-[11px]">
                          <Link
                            href={`/invoices/${linkedInvoice.id}`}
                            className="font-mono text-indigo-600 hover:underline"
                          >
                            → {linkedInvoice.invoiceNumber}
                          </Link>
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/quotes/${quote.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>A4</span>
                        </Link>
                        {quote.status !== "Converted" && (
                          <Link
                            href={`/quotes/${quote.id}/edit`}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </Link>
                        )}
                        {(quote.status === "Sent" ||
                          quote.status === "Accepted") && (
                          <button
                            type="button"
                            onClick={() => handleConvert(quote.id)}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            <ArrowRightCircle className="h-3.5 w-3.5" />
                            <span>Convert to Invoice</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
