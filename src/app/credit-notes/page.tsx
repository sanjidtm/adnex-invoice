"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  FilePlus2,
  Search,
  FileMinus2,
  Eye,
  Pencil,
  CheckCircle2,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import {
  calculateInvoiceTotals,
  formatDisplayDate,
  formatInrFromPaise,
} from "@/lib/gst";
import { CreditNoteStatus } from "@/types/invoice";

export default function CreditNotesPage() {
  const {
    currentUser,
    businessProfile,
    customers,
    invoices,
    creditNotes,
    issueCreditNote,
  } = useDemoStore();
  const isCashier = currentUser?.role === "Cashier";
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | CreditNoteStatus>(
    "All"
  );

  const enriched = useMemo(() => {
    return creditNotes.map((cn) => {
      const inv = invoices.find((i) => i.id === cn.invoiceId);
      const customer = inv
        ? customers.find((c) => c.id === inv.customerId)
        : undefined;
      const totals = calculateInvoiceTotals({
        lines: cn.lines,
        businessState: businessProfile.state,
        customerState: customer?.state ?? businessProfile.state,
        taxType: cn.taxType,
      });
      return { cn, inv, customer, totals };
    });
  }, [creditNotes, invoices, customers, businessProfile.state]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enriched.filter(({ cn, inv, customer }) => {
      if (statusFilter !== "All" && cn.status !== statusFilter) return false;
      if (!q) return true;
      return (
        cn.creditNoteNumber.toLowerCase().includes(q) ||
        (inv?.invoiceNumber ?? "").toLowerCase().includes(q) ||
        (customer?.businessName ?? "").toLowerCase().includes(q)
      );
    });
  }, [enriched, searchQuery, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Credit Notes
            </h1>
            <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              {creditNotes.length} Demo
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Issued credit notes reduce the linked invoice&apos;s balance due
            (never below zero).
          </p>
        </div>

        {!isCashier && (
          <Link
            href="/credit-notes/new"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700"
          >
            <FilePlus2 className="h-4 w-4" />
            <span>New Credit Note</span>
          </Link>
        )}
      </div>

      <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by CN #, invoice #, or customer..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3.5 text-sm"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs font-medium">
            {(["All", "Draft", "Issued"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-md px-3 py-1.5 ${
                  statusFilter === st
                    ? "bg-white text-blue-700 shadow-xs font-semibold"
                    : "text-slate-600"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <FileMinus2 className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No matching demo credit notes
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">CN #</th>
                  <th className="px-4 py-3">Invoice / Customer</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map(({ cn, inv, customer, totals }) => (
                  <tr key={cn.id} className="hover:bg-slate-50/60">
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold text-blue-600">
                      <Link
                        href={`/credit-notes/${cn.id}`}
                        className="hover:underline"
                      >
                        {cn.creditNoteNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-slate-900">
                        {inv ? (
                          <Link
                            href={`/invoices/${inv.id}`}
                            className="font-mono text-xs text-blue-600 hover:underline"
                          >
                            {inv.invoiceNumber}
                          </Link>
                        ) : (
                          "—"
                        )}{" "}
                        • {customer?.businessName ?? "Unknown"}
                      </div>
                      <div className="text-xs text-slate-500">{cn.reason}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                      {formatDisplayDate(cn.creditDate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold text-slate-900">
                      {formatInrFromPaise(totals.grandTotalPaise, {
                        showDecimals: false,
                      })}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          cn.status === "Issued"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-slate-200 bg-slate-100 text-slate-700"
                        }`}
                      >
                        {cn.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/credit-notes/${cn.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>A4</span>
                        </Link>
                        {cn.status === "Draft" && !isCashier && (
                          <>
                            <Link
                              href={`/credit-notes/${cn.id}/edit`}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              <span>Edit</span>
                            </Link>
                            <button
                              type="button"
                              onClick={() => issueCreditNote(cn.id)}
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Issue</span>
                            </button>
                          </>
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
