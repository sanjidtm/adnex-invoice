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
  Send,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { t } from "@/lib/i18n";
import { GST_SLABS, ITEM_UNITS } from "@/data/demo-data";
import {
  calculateInvoiceTotals,
  formatInrFromPaise,
  formatSignedInrFromPaise,
} from "@/lib/gst";
import {
  GstSlab,
  Invoice,
  InvoiceLineItem,
  InvoiceStatus,
  InvoiceTaxType,
} from "@/types/invoice";

interface InvoiceFormProps {
  mode: "create" | "edit";
  initialInvoice?: Invoice;
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function createEmptyLine(): InvoiceLineItem {
  return {
    id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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

export function InvoiceForm({ mode, initialInvoice }: InvoiceFormProps) {
  const router = useRouter();
  const {
    isLoaded,
    language,
    appSettings,
    businessProfile,
    customers,
    items,
    addInvoice,
    updateInvoice,
    getNextInvoiceNumber,
  } = useDemoStore();

  const today = getTodayIso();
  const [numberTouched, setNumberTouched] = useState(false);
  const [invoiceNumber, setInvoiceNumber] = useState<string>(
    initialInvoice?.invoiceNumber ?? getNextInvoiceNumber()
  );
  const nextSuggested = getNextInvoiceNumber();
  useEffect(() => {
    if (mode === "create" && isLoaded && !numberTouched) {
      setInvoiceNumber(nextSuggested);
    }
  }, [mode, isLoaded, numberTouched, nextSuggested]);
  const [customerId, setCustomerId] = useState<string>(
    initialInvoice?.customerId ?? ""
  );
  const [invoiceDate, setInvoiceDate] = useState<string>(
    initialInvoice?.invoiceDate ?? today
  );
  const [dueDate, setDueDate] = useState<string>(
    initialInvoice?.dueDate ?? addDaysIso(today, appSettings.defaultDueDays)
  );
  const [taxType, setTaxType] = useState<InvoiceTaxType>(
    initialInvoice?.taxType ?? appSettings.defaultTaxType
  );
  const [lines, setLines] = useState<InvoiceLineItem[]>(
    initialInvoice?.lines && initialInvoice.lines.length > 0
      ? initialInvoice.lines
      : [createEmptyLine()]
  );
  const [notes, setNotes] = useState<string>(initialInvoice?.notes ?? "");
  const [terms, setTerms] = useState<string>(
    initialInvoice?.terms ?? businessProfile.invoiceTerms
  );
  const [error, setError] = useState<string>("");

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

  const handleAddLine = () => {
    setLines((prev) => [...prev, createEmptyLine()]);
  };

  const handleRemoveLine = (lineIndex: number) => {
    if (lines.length <= 1) return;
    setLines((prev) => prev.filter((_, idx) => idx !== lineIndex));
  };

  const validateAndSave = async (targetStatus: InvoiceStatus) => {
    setError("");

    if (!customerId) {
      setError("Please select a customer.");
      return;
    }
    if (!invoiceNumber.trim()) {
      setError("Invoice number is required.");
      return;
    }
    if (!invoiceDate) {
      setError("Invoice date is required.");
      return;
    }
    if (!dueDate) {
      setError("Due date is required.");
      return;
    }
    if (lines.length === 0) {
      setError("At least one line item is required.");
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
      const lineGross = line.quantity * line.rateInr;
      if (line.discountInr > lineGross + 0.0001) {
        setError(
          `Line ${rowNum}: discount cannot exceed line amount (₹${lineGross.toFixed(2)}).`
        );
        return;
      }
    }

    if (!totals.reconciles) {
      setError("Totals reconciliation check failed. Please review line items.");
      return;
    }

    const payload = {
      invoiceNumber: invoiceNumber.trim(),
      customerId,
      invoiceDate,
      dueDate,
      taxType,
      lines: lines.map((l) => ({
        ...l,
        description: l.description.trim(),
        hsnSac: l.hsnSac.trim(),
      })),
      notes: notes.trim(),
      terms: terms.trim(),
      status: targetStatus,
    };

    if (mode === "edit" && initialInvoice) {
      const res = await updateInvoice(initialInvoice.id, payload);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/invoices/${initialInvoice.id}`);
    } else {
      const res = await addInvoice(payload);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/invoices/${res.data.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/invoices"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Invoices</span>
          </Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {mode === "edit"
              ? `Edit Invoice ${initialInvoice?.invoiceNumber ?? ""}`
              : t(language, "form_new_invoice")}
          </h1>
        </div>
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

      {/* Header Details */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <label
              htmlFor="inv-customer"
              className="block text-sm font-medium text-slate-700"
            >
              {t(language, "form_customer")} <span className="text-rose-500">*</span>
            </label>
            <select
              id="inv-customer"
              value={customerId}
              onChange={(e) => {
                setError("");
                setCustomerId(e.target.value);
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="">Select a demo customer...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.businessName} ({c.name}) — {c.state}
                </option>
              ))}
            </select>

            {selectedCustomer && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span className="rounded bg-slate-100 px-2 py-0.5 font-medium">
                  State: {selectedCustomer.state}
                </span>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono">
                  GSTIN: {selectedCustomer.gstin || "—"}
                </span>
                <span
                  className={`rounded px-2 py-0.5 font-medium ${
                    taxType === "no_gst"
                      ? "bg-slate-100 text-slate-600"
                      : totals.isIntraState
                      ? "bg-blue-50 text-blue-700"
                      : "bg-indigo-50 text-indigo-700"
                  }`}
                >
                  {taxType === "no_gst"
                    ? "No GST"
                    : totals.isIntraState
                    ? `Same state (${businessProfile.state}) → CGST + SGST`
                    : `Inter-state (${businessProfile.state} → ${selectedCustomer.state}) → IGST`}
                </span>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="inv-number"
              className="block text-sm font-medium text-slate-700"
            >
              {t(language, "form_invoice_number")} <span className="text-rose-500">*</span>
            </label>
            <input
              id="inv-number"
              type="text"
              value={invoiceNumber}
              onChange={(e) => {
                setError("");
                setNumberTouched(true);
                setInvoiceNumber(e.target.value);
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div>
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

          <div>
            <label
              htmlFor="inv-date"
              className="block text-sm font-medium text-slate-700"
            >
              Invoice Date <span className="text-rose-500">*</span>
            </label>
            <input
              id="inv-date"
              type="date"
              value={invoiceDate}
              onChange={(e) => setInvoiceDate(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div>
            <label
              htmlFor="inv-due-date"
              className="block text-sm font-medium text-slate-700"
            >
              Due Date <span className="text-rose-500">*</span>
            </label>
            <input
              id="inv-due-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
        </div>
      </section>

      {/* Line Items */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {t(language, "form_line_items")}
            </h2>
            <p className="text-xs text-slate-500">
              Pick a demo item/service or enter details manually
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddLine}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t(language, "form_add_line")}</span>
          </button>
        </div>

        <div className="divide-y divide-slate-200 p-4 sm:p-5 space-y-4">
          {lines.map((line, index) => {
            const computed = totals.lines[index];
            return (
              <div
                key={line.id}
                className="pt-4 first:pt-0 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Item #{index + 1}
                  </span>
                  <div className="flex items-center gap-3">
                    <select
                      aria-label={`Pick catalog item for line ${index + 1}`}
                      value={line.itemId ?? ""}
                      onChange={(e) =>
                        handleSelectCatalogItem(index, e.target.value)
                      }
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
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
                        onClick={() => handleRemoveLine(index)}
                        aria-label={`Remove line ${index + 1}`}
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
                      placeholder="Service or item description"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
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
                      placeholder="998314"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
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
                        className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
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
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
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
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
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
                        className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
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
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:border-blue-500 focus:outline-none"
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

                {computed && (
                  <div className="flex flex-wrap justify-end gap-4 text-xs text-slate-500">
                    <span>
                      Taxable:{" "}
                      <strong className="text-slate-800">
                        {formatInrFromPaise(computed.taxablePaise, {
                          showDecimals: true,
                        })}
                      </strong>
                    </span>
                    {taxType !== "no_gst" && (
                      <span>
                        Tax:{" "}
                        <strong className="text-slate-800">
                          {formatInrFromPaise(computed.taxPaise, {
                            showDecimals: true,
                          })}
                        </strong>
                      </span>
                    )}
                    <span>
                      Line Total:{" "}
                      <strong className="text-slate-900">
                        {formatInrFromPaise(computed.lineTotalPaise, {
                          showDecimals: true,
                        })}
                      </strong>
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Notes, Terms & Totals Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <div>
            <label
              htmlFor="inv-notes"
              className="block text-sm font-medium text-slate-700"
            >
              Notes (shown on invoice)
            </label>
            <textarea
              id="inv-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note for the customer..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="inv-terms"
              className="block text-sm font-medium text-slate-700"
            >
              Terms &amp; Conditions
            </label>
            <textarea
              id="inv-terms"
              rows={3}
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900">
              {t(language, "form_summary")}
            </h2>
            {totals.reconciles && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                <CheckCircle2 className="h-3 w-3" />
                Reconciled
              </span>
            )}
          </div>

          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <dt>Gross Subtotal</dt>
              <dd className="font-medium text-slate-900">
                {formatInrFromPaise(totals.grossTotalPaise, {
                  showDecimals: true,
                })}
              </dd>
            </div>
            {totals.totalDiscountPaise > 0 && (
              <div className="flex justify-between text-slate-600">
                <dt>Total Discount</dt>
                <dd className="font-medium text-rose-600">
                  -
                  {formatInrFromPaise(totals.totalDiscountPaise, {
                    showDecimals: true,
                  })}
                </dd>
              </div>
            )}
            <div className="flex justify-between text-slate-700 border-t border-slate-100 pt-2">
              <dt className="font-medium">Taxable Amount</dt>
              <dd className="font-semibold text-slate-900">
                {formatInrFromPaise(totals.taxableTotalPaise, {
                  showDecimals: true,
                })}
              </dd>
            </div>

            {taxType === "no_gst" ? (
              <div className="flex justify-between text-slate-500">
                <dt>GST (No GST mode)</dt>
                <dd>₹0.00</dd>
              </div>
            ) : totals.isIntraState ? (
              <>
                <div className="flex justify-between text-slate-600">
                  <dt>CGST</dt>
                  <dd className="font-medium text-slate-900">
                    {formatInrFromPaise(totals.cgstTotalPaise, {
                      showDecimals: true,
                    })}
                  </dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>SGST</dt>
                  <dd className="font-medium text-slate-900">
                    {formatInrFromPaise(totals.sgstTotalPaise, {
                      showDecimals: true,
                    })}
                  </dd>
                </div>
              </>
            ) : (
              <div className="flex justify-between text-slate-600">
                <dt>IGST</dt>
                <dd className="font-medium text-slate-900">
                  {formatInrFromPaise(totals.igstTotalPaise, {
                    showDecimals: true,
                  })}
                </dd>
              </div>
            )}

            {taxType === "reverse_charge" && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                Tax payable under reverse charge (not added to amount payable).
              </div>
            )}

            <div className="flex justify-between text-slate-600">
              <dt>Round-off</dt>
              <dd className="font-mono text-xs text-slate-700">
                {formatSignedInrFromPaise(totals.roundOffPaise)}
              </dd>
            </div>

            <div className="flex items-baseline justify-between border-t border-slate-200 pt-3">
              <dt className="text-base font-bold text-slate-900">
                {t(language, "form_grand_total")}
              </dt>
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

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => validateAndSave("Draft")}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Save className="h-4 w-4" />
              <span>
                {mode === "edit" ? "Save as Draft" : t(language, "form_save_draft")}
              </span>
            </button>
            <button
              type="button"
              onClick={() => validateAndSave("Sent")}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Send className="h-4 w-4" />
              <span>{t(language, "form_save_sent")}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
