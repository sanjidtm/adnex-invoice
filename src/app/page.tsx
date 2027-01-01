"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  IndianRupee,
  Clock,
  FileText,
  Send,
  Building2,
  Users,
  Package,
  FilePlus2,
  ArrowRight,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import {
  calculateInvoiceTotals,
  formatDisplayDate,
  formatInrFromPaise,
} from "@/lib/gst";
import { InvoiceStatus } from "@/types/invoice";

const STATUS_BADGE_CLASSES: Record<InvoiceStatus, string> = {
  Draft: "bg-slate-100 text-slate-700 border-slate-200",
  Sent: "bg-blue-50 text-blue-700 border-blue-200",
};

export default function DashboardPage() {
  const { businessProfile, customers, items, invoices } = useDemoStore();

  const invoiceSummaries = useMemo(() => {
    return invoices.map((inv) => {
      const customer = customers.find((c) => c.id === inv.customerId);
      const totals = calculateInvoiceTotals({
        lines: inv.lines,
        businessState: businessProfile.state,
        customerState: customer?.state ?? businessProfile.state,
        taxType: inv.taxType,
      });
      return {
        invoice: inv,
        customer,
        grandTotalPaise: totals.grandTotalPaise,
      };
    });
  }, [invoices, customers, businessProfile.state]);

  const totalInvoicedPaise = invoiceSummaries.reduce(
    (sum, entry) => sum + entry.grandTotalPaise,
    0
  );
  // Milestone 2: payments are Milestone 3, so amount due equals total invoiced.
  const amountDuePaise = totalInvoicedPaise;
  const draftCount = invoices.filter((inv) => inv.status === "Draft").length;
  const sentCount = invoices.filter((inv) => inv.status === "Sent").length;

  const summaryCards = [
    {
      label: "Total Invoiced (Demo)",
      value: formatInrFromPaise(totalInvoicedPaise, { showDecimals: false }),
      subtext: `${invoices.length} demo invoice${invoices.length === 1 ? "" : "s"}`,
      icon: IndianRupee,
      accent: "bg-blue-50 text-blue-600",
    },
    {
      label: "Amount Due (Demo)",
      value: formatInrFromPaise(amountDuePaise, { showDecimals: false }),
      subtext: "Equals total (payments in M3)",
      icon: Clock,
      accent: "bg-amber-50 text-amber-600",
    },
    {
      label: "Draft Invoices",
      value: String(draftCount),
      subtext: "Ready to review or send",
      icon: FileText,
      accent: "bg-slate-100 text-slate-600",
    },
    {
      label: "Sent Invoices",
      value: String(sentCount),
      subtext: "Marked as sent in session",
      icon: Send,
      accent: "bg-emerald-50 text-emerald-600",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Dashboard
            </h1>
            <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              Demo Data
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Overview for{" "}
            <span className="font-medium text-slate-800">
              {businessProfile.businessName}
            </span>{" "}
            ({businessProfile.state}) • {customers.length} demo customers •{" "}
            {items.length} demo items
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

      {/* Summary Cards */}
      <section aria-label="Demo Financial Summary">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      {card.label}
                    </p>
                    <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
                      {card.value}
                    </p>
                  </div>
                  <div className={`rounded-lg p-2.5 ${card.accent}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
                <p className="mt-3 text-xs text-slate-500">{card.subtext}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Main Grid: Recent Invoices + Quick Actions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent Demo Invoices */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Recent Invoices (Demo Data)
              </h2>
              <p className="text-xs text-slate-500">
                Synced with your in-session invoices — click any row for A4
                preview
              </p>
            </div>
            <Link
              href="/invoices"
              className="text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              View all →
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Invoice #</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Due Date</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoiceSummaries.slice(0, 6).map(({ invoice, customer, grandTotalPaise }) => (
                  <tr key={invoice.id} className="hover:bg-slate-50/60">
                    <td className="whitespace-nowrap px-5 py-3.5 font-medium text-blue-600">
                      <Link
                        href={`/invoices/${invoice.id}`}
                        className="hover:underline"
                      >
                        {invoice.invoiceNumber}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-800">
                        {customer?.businessName ?? "Unknown Customer"}
                      </div>
                      <div className="text-xs text-slate-500">
                        {customer?.name ?? "—"} •{" "}
                        {formatDisplayDate(invoice.invoiceDate)}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">
                      {formatDisplayDate(invoice.dueDate)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right font-semibold text-slate-900">
                      {formatInrFromPaise(grandTotalPaise, { showDecimals: false })}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE_CLASSES[invoice.status]}`}
                      >
                        {invoice.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Quick Actions */}
        <section className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900">
              Quick Actions
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Create GST invoices or manage demo masters
            </p>

            <div className="mt-4 space-y-2.5">
              <Link
                href="/invoices/new"
                className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50/60 px-4 py-3 text-sm font-semibold text-blue-700 transition hover:bg-blue-100/70"
              >
                <span className="flex items-center gap-3">
                  <FilePlus2 className="h-4 w-4 text-blue-600" />
                  <span>New GST Invoice</span>
                </span>
                <ArrowRight className="h-4 w-4 text-blue-500" />
              </Link>

              <Link
                href="/invoices"
                className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium text-slate-800 transition hover:border-blue-300 hover:bg-blue-50/50"
              >
                <span className="flex items-center gap-3">
                  <FileText className="h-4 w-4 text-blue-600" />
                  <span>All Invoices</span>
                </span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Link>

              <Link
                href="/customers"
                className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium text-slate-800 transition hover:border-blue-300 hover:bg-blue-50/50"
              >
                <span className="flex items-center gap-3">
                  <Users className="h-4 w-4 text-blue-600" />
                  <span>Manage Customers</span>
                </span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Link>

              <Link
                href="/items"
                className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium text-slate-800 transition hover:border-blue-300 hover:bg-blue-50/50"
              >
                <span className="flex items-center gap-3">
                  <Package className="h-4 w-4 text-blue-600" />
                  <span>Manage Items &amp; Services</span>
                </span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Link>

              <Link
                href="/business-profile"
                className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium text-slate-800 transition hover:border-blue-300 hover:bg-blue-50/50"
              >
                <span className="flex items-center gap-3">
                  <Building2 className="h-4 w-4 text-blue-600" />
                  <span>Edit Business Profile</span>
                </span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Link>
            </div>
          </div>

          <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-xs text-blue-900">
            <p className="font-semibold">Milestone 2 Scope</p>
            <p className="mt-1 leading-relaxed text-blue-800">
              Includes GST invoice creation/editing, CGST/SGST vs IGST split,
              No-GST &amp; Reverse Charge modes, round-off, Indian amount in
              words, A4 print view, and local demo UPI QR.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
