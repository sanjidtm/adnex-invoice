"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  FilePlus2,
  Search,
  FileText,
  Eye,
  Pencil,
  Send,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import {
  computeInvoiceFinancials,
  formatDisplayDate,
  formatInrFromPaise,
} from "@/lib/gst";
import { DerivedInvoiceStatus } from "@/types/invoice";

const STATUS_BADGE: Record<DerivedInvoiceStatus, string> = {
  Draft: "bg-slate-100 text-slate-700 border-slate-200",
  Sent: "bg-blue-50 text-blue-700 border-blue-200",
  "Partially Paid": "bg-amber-50 text-amber-700 border-amber-200",
  Paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Overdue: "bg-rose-50 text-rose-700 border-rose-200",
};

const FILTER_OPTIONS: Array<"All" | DerivedInvoiceStatus> = [
  "All",
  "Draft",
  "Sent",
  "Partially Paid",
  "Paid",
  "Overdue",
];

export default function InvoicesPage() {
  const {
    businessProfile,
    customers,
    invoices,
    creditNotes,
    payments,
    markInvoiceAsSent,
  } = useDemoStore();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "All" | DerivedInvoiceStatus
  >("All");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const enrichedInvoices = useMemo(() => {
    return invoices.map((inv) => {
      const customer = customers.find((c) => c.id === inv.customerId);
      const financials = computeInvoiceFinancials({
        invoice: inv,
        businessState: businessProfile.state,
        customerState: customer?.state ?? businessProfile.state,
        creditNotes,
        payments,
      });
      return {
        invoice: inv,
        customer,
        financials,
      };
    });
  }, [invoices, customers, businessProfile.state, creditNotes, payments]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedInvoices.filter(({ invoice, customer, financials }) => {
      if (
        statusFilter !== "All" &&
        financials.derivedStatus !== statusFilter
      ) {
        return false;
      }
      if (fromDate && invoice.invoiceDate < fromDate) return false;
      if (toDate && invoice.invoiceDate > toDate) return false;
      if (!q) return true;
      return (
        invoice.invoiceNumber.toLowerCase().includes(q) ||
        (customer?.businessName ?? "").toLowerCase().includes(q) ||
        (customer?.name ?? "").toLowerCase().includes(q)
      );
    });
  }, [enrichedInvoices, searchQuery, statusFilter, fromDate, toDate]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Invoices
            </h1>
            <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              {invoices.length} Demo
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Create GST invoices, edit drafts, mark as sent, record payments, and
            open A4 print previews.
          </p>
        </div>

        <Link
          href="/invoices/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700"
        >
          <FilePlus2 className="h-4 w-4" />
          <span>New Invoice</span>
        </Link>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by invoice number or customer..."
              aria-label="Search invoices"
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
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
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setFromDate("");
                  setToDate("");
                }}
                className="text-xs font-medium text-blue-600 hover:underline"
              >
                Clear dates
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs font-medium">
            {FILTER_OPTIONS.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-md px-2.5 py-1.5 transition ${
                  statusFilter === status
                    ? "bg-white text-blue-700 shadow-xs font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <FileText className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No matching demo invoices
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try changing your search/filter or create a new invoice.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Invoice #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Balance Due</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map(({ invoice, customer, financials }) => (
                  <tr key={invoice.id} className="hover:bg-slate-50/60">
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold text-blue-600">
                      <Link
                        href={`/invoices/${invoice.id}`}
                        className="hover:underline"
                      >
                        {invoice.invoiceNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-slate-900">
                        {customer?.businessName ?? "Unknown Customer"}
                      </div>
                      <div className="text-xs text-slate-500">
                        {customer?.name ?? "—"} •{" "}
                        {formatDisplayDate(invoice.invoiceDate)}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                      {formatDisplayDate(invoice.dueDate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right text-slate-700">
                      {formatInrFromPaise(financials.totals.grandTotalPaise, {
                        showDecimals: false,
                      })}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold text-slate-900">
                      {invoice.status === "Draft"
                        ? "—"
                        : formatInrFromPaise(financials.balanceDuePaise, {
                            showDecimals: false,
                          })}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[financials.derivedStatus]}`}
                      >
                        {financials.derivedStatus}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/invoices/${invoice.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          title="Open A4 Preview"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>A4</span>
                        </Link>
                        <Link
                          href={`/invoices/${invoice.id}/edit`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          title="Edit Invoice"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </Link>
                        {invoice.status === "Draft" && (
                          <button
                            type="button"
                            onClick={() => markInvoiceAsSent(invoice.id)}
                            className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                            title="Mark as Sent"
                          >
                            <Send className="h-3 w-3" />
                            <span>Mark Sent</span>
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
