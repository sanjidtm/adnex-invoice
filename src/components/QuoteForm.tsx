"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Save,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { GST_SLABS, ITEM_UNITS } from "@/data/demo-data";
import {
  calculateInvoiceTotals,
  formatInrFromPaise,
  formatSignedInrFromPaise,
  getTodayIso,
} from "@/lib/gst";
import {
  GstSlab,
  InvoiceLineItem,
  InvoiceTaxType,
  Quote,
  QuoteStatus,
} from "@/types/invoice";

interface QuoteFormProps {
  mode: "create" | "edit";
  initialQuote?: Quote;
}

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function createEmptyLine(): InvoiceLineItem {
  return {
    id: `qline-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    itemId: "",
    description: "",
    hsnSac: "",
    quantity: 1,
    unit: "Project",
    rateInr: 0,
    discountInr: 0,
    gstSlab: 18,
  };
}

export function QuoteForm({ mode, initialQuote }: QuoteFormProps) {
  const router = useRouter();
  const {
    isLoaded,
    businessProfile,
    customers,
    items,
    addQuote,
    updateQuote,
    getNextQuoteNumber,
  } = useDemoStore();

  const today = getTodayIso();
  const [numberTouched, setNumberTouched] = useState(false);
  const [quoteNumber, setQuoteNumber] = useState<string>(
    initialQuote?.quoteNumber ?? getNextQuoteNumber()
  );
  const nextSuggestedQuote = getNextQuoteNumber();
  useEffect(() => {
    if (mode === "create" && isLoaded && !numberTouched) {
      setQuoteNumber(nextSuggestedQuote);
    }
  }, [mode, isLoaded, numberTouched, nextSuggestedQuote]);
  const [customerId, setCustomerId] = useState<string>(
    initialQuote?.customerId ?? ""
  );
  const [quoteDate, setQuoteDate] = useState<string>(
    initialQuote?.quoteDate ?? today
  );
  const [validTill, setValidTill] = useState<string>(
    initialQuote?.validTill ?? addDaysIso(today, 30)
  );
  const [status, setStatus] = useState<QuoteStatus>(
    initialQuote?.status ?? "Draft"
  );
  const [taxType, setTaxType] = useState<InvoiceTaxType>(
    initialQuote?.taxType ?? "regular"
  );
  const [lines, setLines] = useState<InvoiceLineItem[]>(
    initialQuote?.lines && initialQuote.lines.length > 0
      ? initialQuote.lines
      : [createEmptyLine()]
  );
  const [notes, setNotes] = useState<string>(initialQuote?.notes ?? "");
  const [terms, setTerms] = useState<string>(
    initialQuote?.terms ?? businessProfile.invoiceTerms
  );
  const [error, setError] = useState<string>("");

  const isConverted = initialQuote?.status === "Converted";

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
    setError("");
    if (!itemId) {
      setLines((prev) =>
        prev.map((l, idx) => (idx === lineIndex ? { ...l, itemId: "" } : l))
      );
      return;
    }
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
    setError("");
    setLines((prev) =>
      prev.map((l, idx) => (idx === lineIndex ? { ...l, [field]: value } : l))
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (isConverted) {
      setError("Converted quotes cannot be edited.");
      return;
    }
    if (!customerId) {
      setError("Please select a customer.");
      return;
    }
    if (!quoteNumber.trim()) {
      setError("Quote number is required.");
      return;
    }
    if (!quoteDate || !validTill) {
      setError("Quote date and valid-till date are required.");
      return;
    }
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const rowNum = i + 1;
      if (!line.description.trim()) {
        setError(`Line ${rowNum}: description is required.`);
        return;
      }
      if (!Number.isFinite(line.quantity) || line.quantity <= 0) {
        setError(`Line ${rowNum}: quantity must be greater than 0.`);
        return;
      }
      if (!Number.isFinite(line.rateInr) || line.rateInr < 0) {
        setError(`Line ${rowNum}: rate cannot be negative.`);
        return;
      }
      if (!Number.isFinite(line.discountInr) || line.discountInr < 0) {
        setError(`Line ${rowNum}: discount cannot be negative.`);
        return;
      }
      if (line.discountInr > line.quantity * line.rateInr + 0.0001) {
        setError(`Line ${rowNum}: discount cannot exceed line amount.`);
        return;
      }
    }

    const payload = {
      quoteNumber: quoteNumber.trim(),
      customerId,
      quoteDate,
      validTill,
      taxType,
      lines: lines.map((l) => ({
        ...l,
        description: l.description.trim(),
        hsnSac: l.hsnSac.trim(),
      })),
      notes: notes.trim(),
      terms: terms.trim(),
      status: status === "Converted" ? "Accepted" : status,
    };

    if (mode === "edit" && initialQuote) {
      const res = await updateQuote(initialQuote.id, payload);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/quotes/${initialQuote.id}`);
    } else {
      const res = await addQuote(payload);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/quotes/${res.data.id}`);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div>
        <Link
          href="/quotes"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Quotes</span>
        </Link>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          {mode === "edit"
            ? `Edit Quote ${initialQuote?.quoteNumber ?? ""}`
            : "New Quote"}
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
            <label
              htmlFor="qt-customer"
              className="block text-sm font-medium text-slate-700"
            >
              Customer <span className="text-rose-500">*</span>
            </label>
            <select
              id="qt-customer"
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            >
              <option value="">Select a demo customer...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.businessName} ({c.name}) — {c.state}
                </option>
              ))}
            </select>
            {selectedCustomer && (
              <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-600">
                <span className="rounded bg-slate-100 px-2 py-0.5">
                  State: {selectedCustomer.state}
                </span>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono">
                  GSTIN: {selectedCustomer.gstin || "—"}
                </span>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="qt-number"
              className="block text-sm font-medium text-slate-700"
            >
              Quote Number *
            </label>
            <input
              id="qt-number"
              type="text"
              value={quoteNumber}
              onChange={(e) => {
                setNumberTouched(true);
                setQuoteNumber(e.target.value);
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="qt-status"
              className="block text-sm font-medium text-slate-700"
            >
              Quote Status
            </label>
            <select
              id="qt-status"
              disabled={isConverted}
              value={status}
              onChange={(e) => setStatus(e.target.value as QuoteStatus)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            >
              <option value="Draft">Draft</option>
              <option value="Sent">Sent</option>
              <option value="Accepted">Accepted</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="qt-date"
              className="block text-sm font-medium text-slate-700"
            >
              Quote Date *
            </label>
            <input
              id="qt-date"
              type="date"
              value={quoteDate}
              onChange={(e) => setQuoteDate(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="qt-valid"
              className="block text-sm font-medium text-slate-700"
            >
              Valid Till *
            </label>
            <input
              id="qt-valid"
              type="date"
              value={validTill}
              onChange={(e) => setValidTill(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-700">
              Tax Mode
            </label>
            <div className="mt-1.5 grid grid-cols-3 rounded-lg border border-slate-300 bg-slate-50 p-0.5 text-xs font-medium">
              {(
                [
                  { id: "regular", label: "Regular GST" },
                  { id: "no_gst", label: "No GST" },
                  { id: "reverse_charge", label: "Rev. Charge" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTaxType(opt.id)}
                  className={`rounded-md px-2 py-1.5 transition ${
                    taxType === opt.id
                      ? "bg-white text-blue-700 shadow-xs font-semibold"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Line Items */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">Line Items</h2>
          <button
            type="button"
            onClick={() => setLines((prev) => [...prev, createEmptyLine()])}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Line</span>
          </button>
        </div>

        <div className="divide-y divide-slate-200 p-4 sm:p-5 space-y-4">
          {lines.map((line, index) => (
            <div key={line.id} className="pt-4 first:pt-0 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Item #{index + 1}
                </span>
                <div className="flex items-center gap-3">
                  <select
                    value={line.itemId ?? ""}
                    onChange={(e) =>
                      handleSelectCatalogItem(index, e.target.value)
                    }
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700"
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
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label className="block text-xs font-medium text-slate-600">
                    Description *
                  </label>
                  <input
                    type="text"
                    value={line.description}
                    onChange={(e) =>
                      updateLineField(index, "description", e.target.value)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600">
                    HSN / SAC
                  </label>
                  <input
                    type="text"
                    value={line.hsnSac}
                    onChange={(e) =>
                      updateLineField(index, "hsnSac", e.target.value)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 sm:col-span-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      Qty *
                    </label>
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
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      Unit
                    </label>
                    <select
                      value={line.unit}
                      onChange={(e) =>
                        updateLineField(index, "unit", e.target.value)
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                    >
                      {ITEM_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600">
                    Rate (INR) *
                  </label>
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
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 sm:col-span-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      Disc. (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={line.discountInr}
                      onChange={(e) =>
                        updateLineField(
                          index,
                          "discountInr",
                          parseFloat(e.target.value) || 0
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      GST %
                    </label>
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
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm disabled:bg-slate-100"
                    >
                      {GST_SLABS.map((slab) => (
                        <option key={slab} value={slab}>
                          {slab}%
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Summary & Notes */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Terms &amp; Conditions
            </label>
            <textarea
              rows={3}
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900">
              Quote Summary
            </h2>
            {totals.reconciles && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                <CheckCircle2 className="h-3 w-3" />
                Reconciled
              </span>
            )}
          </div>

          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between text-slate-700">
              <dt>Taxable Amount</dt>
              <dd className="font-semibold">
                {formatInrFromPaise(totals.taxableTotalPaise, {
                  showDecimals: true,
                })}
              </dd>
            </div>
            {taxType === "no_gst" ? (
              <div className="flex justify-between text-slate-500">
                <dt>GST (No GST)</dt>
                <dd>₹0.00</dd>
              </div>
            ) : totals.isIntraState ? (
              <>
                <div className="flex justify-between text-slate-600">
                  <dt>CGST</dt>
                  <dd>
                    {formatInrFromPaise(totals.cgstTotalPaise, {
                      showDecimals: true,
                    })}
                  </dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>SGST</dt>
                  <dd>
                    {formatInrFromPaise(totals.sgstTotalPaise, {
                      showDecimals: true,
                    })}
                  </dd>
                </div>
              </>
            ) : (
              <div className="flex justify-between text-slate-600">
                <dt>IGST</dt>
                <dd>
                  {formatInrFromPaise(totals.igstTotalPaise, {
                    showDecimals: true,
                  })}
                </dd>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <dt>Round-off</dt>
              <dd className="font-mono text-xs">
                {formatSignedInrFromPaise(totals.roundOffPaise)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between border-t border-slate-200 pt-3">
              <dt className="text-base font-bold text-slate-900">Grand Total</dt>
              <dd className="text-xl font-bold text-blue-700">
                {formatInrFromPaise(totals.grandTotalPaise, {
                  showDecimals: true,
                })}
              </dd>
            </div>
          </dl>

          <p className="mt-3 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700">
            <span className="font-semibold">Amount in words:</span>{" "}
            {totals.amountInWords}
          </p>

          <button
            type="submit"
            disabled={isConverted}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:bg-slate-300"
          >
            <Save className="h-4 w-4" />
            <span>Save Quote</span>
          </button>
        </section>
      </div>
    </form>
  );
}
