"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Trash2, AlertCircle, ArrowLeft, Save } from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { GST_SLABS, ITEM_UNITS } from "@/data/demo-data";
import {
  calculateInvoiceTotals,
  formatInrFromPaise,
  getTodayIso,
} from "@/lib/gst";
import {
  GstSlab,
  InvoiceLineItem,
  InvoiceTaxType,
  RecurringFrequency,
  RecurringStatus,
  RecurringTemplate,
} from "@/types/invoice";

interface RecurringFormProps {
  mode: "create" | "edit";
  initialTemplate?: RecurringTemplate;
}

function createEmptyLine(): InvoiceLineItem {
  return {
    id: `recline-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    itemId: "",
    description: "",
    hsnSac: "",
    quantity: 1,
    unit: "Months",
    rateInr: 0,
    discountInr: 0,
    gstSlab: 18,
  };
}

export function RecurringForm({ mode, initialTemplate }: RecurringFormProps) {
  const router = useRouter();
  const {
    businessProfile,
    customers,
    items,
    addRecurringTemplate,
    updateRecurringTemplate,
  } = useDemoStore();

  const [name, setName] = useState(initialTemplate?.name ?? "");
  const [customerId, setCustomerId] = useState(
    initialTemplate?.customerId ?? ""
  );
  const [frequency, setFrequency] = useState<RecurringFrequency>(
    initialTemplate?.frequency ?? "Monthly"
  );
  const [nextInvoiceDate, setNextInvoiceDate] = useState(
    initialTemplate?.nextInvoiceDate ?? getTodayIso()
  );
  const [status, setStatus] = useState<RecurringStatus>(
    initialTemplate?.status ?? "Active"
  );
  const [taxType, setTaxType] = useState<InvoiceTaxType>(
    initialTemplate?.taxType ?? "regular"
  );
  const [lines, setLines] = useState<InvoiceLineItem[]>(
    initialTemplate?.lines && initialTemplate.lines.length > 0
      ? initialTemplate.lines
      : [createEmptyLine()]
  );
  const [notes] = useState(initialTemplate?.notes ?? "");
  const [terms] = useState(
    initialTemplate?.terms ?? businessProfile.invoiceTerms
  );
  const [error, setError] = useState("");

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId),
    [customers, customerId]
  );

  const totals = useMemo(
    () =>
      calculateInvoiceTotals({
        lines,
        businessState: businessProfile.state,
        customerState: selectedCustomer?.state ?? businessProfile.state,
        taxType,
      }),
    [lines, businessProfile.state, selectedCustomer?.state, taxType]
  );

  const handleSelectCatalogItem = (lineIndex: number, itemId: string) => {
    const found = items.find((it) => it.id === itemId);
    if (!found) return;
    setLines((prev) =>
      prev.map((l, idx) =>
        idx === lineIndex
          ? {
              ...l,
              itemId: found.id,
              description: found.name,
              hsnSac: found.hsnSac,
              unit: found.unit,
              rateInr: found.rateInr,
              gstSlab: found.gstSlab,
            }
          : l
      )
    );
  };

  const updateLineField = <K extends keyof InvoiceLineItem>(
    lineIndex: number,
    field: K,
    value: InvoiceLineItem[K]
  ) => {
    setLines((prev) =>
      prev.map((l, idx) => (idx === lineIndex ? { ...l, [field]: value } : l))
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Template name is required.");
      return;
    }
    if (!customerId) {
      setError("Please select a customer.");
      return;
    }
    if (!nextInvoiceDate) {
      setError("Next invoice date is required.");
      return;
    }
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (!l.description.trim()) {
        setError(`Line ${i + 1}: description is required.`);
        return;
      }
      if (!Number.isFinite(l.quantity) || l.quantity <= 0) {
        setError(`Line ${i + 1}: quantity must be > 0.`);
        return;
      }
      if (!Number.isFinite(l.rateInr) || l.rateInr < 0) {
        setError(`Line ${i + 1}: rate cannot be negative.`);
        return;
      }
    }

    const payload = {
      name: name.trim(),
      customerId,
      frequency,
      nextInvoiceDate,
      taxType,
      lines: lines.map((l) => ({
        ...l,
        description: l.description.trim(),
        hsnSac: l.hsnSac.trim(),
      })),
      notes: notes.trim(),
      terms: terms.trim(),
      status,
    };

    if (mode === "edit" && initialTemplate) {
      const res = await updateRecurringTemplate(initialTemplate.id, payload);
      if (!res.ok) {
        setError(res.error);
        return;
      }
    } else {
      const res = await addRecurringTemplate(payload);
      if (!res.ok) {
        setError(res.error);
        return;
      }
    }
    router.push("/recurring");
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div>
        <Link
          href="/recurring"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Recurring Templates</span>
        </Link>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          {mode === "edit"
            ? "Edit Recurring Template"
            : "New Recurring Template"}
        </h1>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-700">
              Template Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Monthly Cloud Retainer"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-700">
              Customer *
            </label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
            >
              <option value="">Select a demo customer...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.businessName} ({c.name}) — {c.state}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Frequency
            </label>
            <select
              value={frequency}
              onChange={(e) =>
                setFrequency(e.target.value as RecurringFrequency)
              }
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
            >
              <option value="Monthly">Monthly</option>
              <option value="Quarterly">Quarterly</option>
              <option value="Yearly">Yearly</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Next Invoice Date *
            </label>
            <input
              type="date"
              value={nextInvoiceDate}
              onChange={(e) => setNextInvoiceDate(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as RecurringStatus)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
            >
              <option value="Active">Active</option>
              <option value="Paused">Paused</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Tax Mode
            </label>
            <select
              value={taxType}
              onChange={(e) => setTaxType(e.target.value as InvoiceTaxType)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
            >
              <option value="regular">Regular GST</option>
              <option value="no_gst">No GST</option>
              <option value="reverse_charge">Reverse Charge</option>
            </select>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">Line Items</h2>
          <button
            type="button"
            onClick={() => setLines((prev) => [...prev, createEmptyLine()])}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Line</span>
          </button>
        </div>
        <div className="divide-y divide-slate-200 p-4 sm:p-5 space-y-4">
          {lines.map((line, index) => (
            <div key={line.id} className="pt-4 first:pt-0 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <select
                  value={line.itemId ?? ""}
                  onChange={(e) =>
                    handleSelectCatalogItem(index, e.target.value)
                  }
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs"
                >
                  <option value="">Custom / Manual entry</option>
                  {items.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.name} (₹{it.rateInr} / {it.unit}, {it.gstSlab}%)
                    </option>
                  ))}
                </select>
                {lines.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setLines((prev) =>
                        prev.filter((_, idx) => idx !== index)
                      )
                    }
                    className="rounded p-1 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <input
                    type="text"
                    value={line.description}
                    onChange={(e) =>
                      updateLineField(index, "description", e.target.value)
                    }
                    placeholder="Description"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <input
                    type="text"
                    value={line.hsnSac}
                    onChange={(e) =>
                      updateLineField(index, "hsnSac", e.target.value)
                    }
                    placeholder="HSN/SAC"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm"
                  />
                </div>
                <div className="sm:col-span-2 flex gap-2">
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    value={line.quantity}
                    onChange={(e) =>
                      updateLineField(
                        index,
                        "quantity",
                        parseFloat(e.target.value) || 0
                      )
                    }
                    className="w-1/2 rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                  />
                  <select
                    value={line.unit}
                    onChange={(e) =>
                      updateLineField(index, "unit", e.target.value)
                    }
                    className="w-1/2 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                  >
                    {ITEM_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={line.rateInr}
                    onChange={(e) =>
                      updateLineField(
                        index,
                        "rateInr",
                        parseFloat(e.target.value) || 0
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <select
                    disabled={taxType === "no_gst"}
                    value={taxType === "no_gst" ? 0 : line.gstSlab}
                    onChange={(e) =>
                      updateLineField(
                        index,
                        "gstSlab",
                        Number(e.target.value) as GstSlab
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                  >
                    {GST_SLABS.map((s) => (
                      <option key={s} value={s}>
                        {s}% GST
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <p className="text-xs text-slate-500">Estimated Invoice Total</p>
          <p className="text-xl font-bold text-blue-700">
            {formatInrFromPaise(totals.grandTotalPaise, { showDecimals: true })}
          </p>
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Save className="h-4 w-4" />
          <span>Save Template</span>
        </button>
      </div>
    </form>
  );
}
