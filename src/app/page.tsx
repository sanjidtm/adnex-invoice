"use client";

import React from "react";
import Link from "next/link";
import {
  IndianRupee,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Building2,
  Users,
  Package,
  FilePlus2,
  ArrowRight,
} from "lucide-react";
import { DEMO_INVOICES, formatInr } from "@/data/demo-data";
import { useDemoStore } from "@/context/DemoStoreContext";
import { DemoInvoiceStatus } from "@/types/invoice";

const STATUS_BADGE_CLASSES: Record<DemoInvoiceStatus, string> = {
  Paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Due: "bg-blue-50 text-blue-700 border-blue-200",
  Overdue: "bg-rose-50 text-rose-700 border-rose-200",
  Partial: "bg-amber-50 text-amber-700 border-amber-200",
};

export default function DashboardPage() {
  const { businessProfile, customers, items } = useDemoStore();

  // Fictional demo summary metrics (Milestone 1 static demo figures)
  const totalInvoiced = 181380;
  const amountReceived = 74500;
  const amountDue = 106880;
  const overdueCount = 1;

  const summaryCards = [
    {
      label: "Total Invoiced (Demo)",
      value: formatInr(totalInvoiced),
      subtext: "5 fictional invoices",
      icon: IndianRupee,
      accent: "bg-blue-50 text-blue-600",
    },
    {
      label: "Amount Received (Demo)",
      value: formatInr(amountReceived),
      subtext: "Demo collections",
      icon: CheckCircle2,
      accent: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Amount Due (Demo)",
      value: formatInr(amountDue),
      subtext: "Across open demo bills",
      icon: Clock,
      accent: "bg-amber-50 text-amber-600",
    },
    {
      label: "Overdue Count (Demo)",
      value: String(overdueCount),
      subtext: "1 demo invoice past due",
      icon: AlertTriangle,
      accent: "bg-rose-50 text-rose-600",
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
                Fictional sample list — invoice creation &amp; GST math arrive in
                Milestone 2
              </p>
            </div>
            <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
              Preview only
            </span>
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
                {DEMO_INVOICES.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/60">
                    <td className="whitespace-nowrap px-5 py-3.5 font-medium text-slate-900">
                      {inv.invoiceNumber}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-800">
                        {inv.customerBusiness}
                      </div>
                      <div className="text-xs text-slate-500">
                        {inv.customerName} • {inv.issueDate}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">
                      {inv.dueDate}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right font-semibold text-slate-900">
                      {formatInr(inv.amountInr)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE_CLASSES[inv.status]}`}
                      >
                        {inv.status}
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
              Explore and test Milestone 1 foundation screens
            </p>

            <div className="mt-4 space-y-2.5">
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

              <button
                type="button"
                disabled
                title="Invoice creation arrives in Milestone 2"
                className="flex w-full cursor-not-allowed items-center justify-between rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-400"
              >
                <span className="flex items-center gap-3">
                  <FilePlus2 className="h-4 w-4 text-slate-300" />
                  <span>New GST Invoice</span>
                </span>
                <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                  M2
                </span>
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-xs text-blue-900">
            <p className="font-semibold">Milestone 1 Scope</p>
            <p className="mt-1 leading-relaxed text-blue-800">
              All figures and records shown here are fictional demo data stored
              in memory for UI preview. Database persistence, GST calculations,
              and A4 PDF print views are planned for later milestones.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
