"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FilePlus2, Pencil, Play, Repeat } from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import {
  calculateInvoiceTotals,
  formatDisplayDate,
  formatInrFromPaise,
} from "@/lib/gst";

export default function RecurringPage() {
  const router = useRouter();
  const {
    businessProfile,
    customers,
    recurringTemplates,
    generateInvoiceFromTemplate,
  } = useDemoStore();
  const [error, setError] = useState("");

  const enriched = useMemo(() => {
    return recurringTemplates.map((tpl) => {
      const customer = customers.find((c) => c.id === tpl.customerId);
      const totals = calculateInvoiceTotals({
        lines: tpl.lines,
        businessState: businessProfile.state,
        customerState: customer?.state ?? businessProfile.state,
        taxType: tpl.taxType,
      });
      return { tpl, customer, totals };
    });
  }, [recurringTemplates, customers, businessProfile.state]);

  const handleGenerate = async (templateId: string) => {
    setError("");
    const res = await generateInvoiceFromTemplate(templateId);
    if (!res.ok) {
      setError(res.error);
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
              Recurring Templates
            </h1>
            <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              {recurringTemplates.length} Demo
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Generate a Draft invoice manually and advance the next invoice date
            (no automatic background scheduler).
          </p>
        </div>

        <Link
          href="/recurring/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700"
        >
          <FilePlus2 className="h-4 w-4" />
          <span>New Template</span>
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          {error}
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
        {enriched.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <Repeat className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No recurring templates yet
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Template Name</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Frequency</th>
                  <th className="px-4 py-3">Next Invoice Date</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {enriched.map(({ tpl, customer, totals }) => (
                  <tr key={tpl.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3.5 font-medium text-slate-900">
                      {tpl.name}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      {customer?.businessName ?? "Unknown"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                      {tpl.frequency}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-slate-700">
                      {formatDisplayDate(tpl.nextInvoiceDate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold text-slate-900">
                      {formatInrFromPaise(totals.grandTotalPaise, {
                        showDecimals: false,
                      })}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          tpl.status === "Active"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-slate-200 bg-slate-100 text-slate-600"
                        }`}
                      >
                        {tpl.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/recurring/${tpl.id}/edit`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </Link>
                        {tpl.status === "Active" && (
                          <button
                            type="button"
                            onClick={() => handleGenerate(tpl.id)}
                            className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                          >
                            <Play className="h-3 w-3" />
                            <span>Generate invoice now</span>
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
