"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Save,
  Send,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import {
  calculateInvoiceTotals,
  formatInrFromPaise,
  formatSignedInrFromPaise,
  getTodayIso,
} from "@/lib/gst";
import {
  CreditNote,
  CreditNoteStatus,
  InvoiceLineItem,
} from "@/types/invoice";

interface CreditNoteFormProps {
  mode: "create" | "edit";
  initialCreditNote?: CreditNote;
}

export function CreditNoteForm({
  mode,
  initialCreditNote,
}: CreditNoteFormProps) {
  const router = useRouter();
  const {
    businessProfile,
    customers,
    invoices,
    addCreditNote,
    updateCreditNote,
    getNextCreditNoteNumber,
  } = useDemoStore();

  const eligibleInvoices = useMemo(
    () => invoices.filter((inv) => inv.status !== "Draft"),
    [invoices]
  );

  const [creditNoteNumber, setCreditNoteNumber] = useState(
    initialCreditNote?.creditNoteNumber ?? getNextCreditNoteNumber()
  );
  const [invoiceId, setInvoiceId] = useState(
    initialCreditNote?.invoiceId ?? eligibleInvoices[0]?.id ?? ""
  );
  const [creditDate, setCreditDate] = useState(
    initialCreditNote?.creditDate ?? getTodayIso()
  );
  const [reason, setReason] = useState(initialCreditNote?.reason ?? "");
  const [notes, setNotes] = useState(initialCreditNote?.notes ?? "");
  const [lines, setLines] = useState<InvoiceLineItem[]>(() => {
    if (initialCreditNote?.lines) return initialCreditNote.lines;
    const inv = eligibleInvoices[0];
    return inv ? inv.lines.map((l) => ({ ...l })) : [];
  });
  const [error, setError] = useState("");

  const selectedInvoice = useMemo(
    () => invoices.find((i) => i.id === invoiceId),
    [invoices, invoiceId]
  );
  const customer = useMemo(
    () =>
      selectedInvoice
        ? customers.find((c) => c.id === selectedInvoice.customerId)
        : undefined,
    [customers, selectedInvoice]
  );

  const handleSelectInvoice = (newInvId: string) => {
    setError("");
    setInvoiceId(newInvId);
    const inv = invoices.find((i) => i.id === newInvId);
    if (inv) {
      setLines(inv.lines.map((l) => ({ ...l })));
    } else {
      setLines([]);
    }
  };

  const updateLine = (
    idx: number,
    field: "quantity" | "rateInr",
    value: number
  ) => {
    setError("");
    setLines((prev) =>
      prev.map((l, i) => (i === idx ? { ...l, [field]: value } : l))
    );
  };

  const totals = useMemo(() => {
    return calculateInvoiceTotals({
      lines,
      businessState: businessProfile.state,
      customerState: customer?.state ?? businessProfile.state,
      taxType: selectedInvoice?.taxType ?? "regular",
    });
  }, [
    lines,
    businessProfile.state,
    customer?.state,
    selectedInvoice?.taxType,
  ]);

  const handleSave = async (targetStatus: CreditNoteStatus) => {
    setError("");
    if (!selectedInvoice) {
      setError("Please select an original invoice.");
      return;
    }
    if (!creditNoteNumber.trim()) {
      setError("Credit note number is required.");
      return;
    }
    if (!reason.trim()) {
      setError("Please enter a reason for the credit note.");
      return;
    }
    if (lines.length === 0) {
      setError("At least one line item is required.");
      return;
    }

    let anyPositive = false;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const orig = selectedInvoice.lines[i];
      if (!Number.isFinite(line.quantity) || line.quantity < 0) {
        setError(`Line ${i + 1}: quantity cannot be negative.`);
        return;
      }
      if (!Number.isFinite(line.rateInr) || line.rateInr < 0) {
        setError(`Line ${i + 1}: rate cannot be negative.`);
        return;
      }
      if (orig) {
        if (line.quantity > orig.quantity) {
          setError(
            `Line ${i + 1}: quantity (${line.quantity}) cannot exceed original (${orig.quantity}).`
          );
          return;
        }
        if (line.rateInr > orig.rateInr) {
          setError(
            `Line ${i + 1}: rate (₹${line.rateInr}) cannot exceed original (₹${orig.rateInr}).`
          );
          return;
        }
        const lineGross = line.quantity * line.rateInr;
        const origGross = orig.quantity * orig.rateInr;
        if (lineGross > origGross + 0.0001) {
          setError(
            `Line ${i + 1}: amount cannot exceed original line amount.`
          );
          return;
        }
      }
      if (line.quantity * line.rateInr > 0) anyPositive = true;
    }

    if (!anyPositive) {
      setError("Credit note must have a positive amount on at least one line.");
      return;
    }

    const payload = {
      creditNoteNumber: creditNoteNumber.trim(),
      invoiceId: selectedInvoice.id,
      creditDate,
      reason: reason.trim(),
      taxType: selectedInvoice.taxType,
      lines: lines.map((l) => ({
        ...l,
        discountInr: Math.min(l.discountInr, l.quantity * l.rateInr),
      })),
      notes: notes.trim(),
      status: targetStatus,
    };

    if (mode === "edit" && initialCreditNote) {
      const res = await updateCreditNote(initialCreditNote.id, payload);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/credit-notes/${initialCreditNote.id}`);
    } else {
      const res = await addCreditNote(payload);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/credit-notes/${res.data.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/credit-notes"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Credit Notes</span>
        </Link>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          {mode === "edit"
            ? `Edit Credit Note ${initialCreditNote?.creditNoteNumber ?? ""}`
            : "New Credit Note"}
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
              htmlFor="cn-invoice"
              className="block text-sm font-medium text-slate-700"
            >
              Against Invoice <span className="text-rose-500">*</span>
            </label>
            <select
              id="cn-invoice"
              value={invoiceId}
              onChange={(e) => handleSelectInvoice(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900"
            >
              <option value="">Select a sent invoice...</option>
              {eligibleInvoices.map((inv) => {
                const c = customers.find((cu) => cu.id === inv.customerId);
                return (
                  <option key={inv.id} value={inv.id}>
                    {inv.invoiceNumber} — {c?.businessName ?? "Customer"} (
                    {c?.state ?? "—"})
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label
              htmlFor="cn-number"
              className="block text-sm font-medium text-slate-700"
            >
              Credit Note # *
            </label>
            <input
              id="cn-number"
              type="text"
              value={creditNoteNumber}
              onChange={(e) => setCreditNoteNumber(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="cn-date"
              className="block text-sm font-medium text-slate-700"
            >
              Credit Date *
            </label>
            <input
              id="cn-date"
              type="date"
              value={creditDate}
              onChange={(e) => setCreditDate(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-4">
            <label
              htmlFor="cn-reason"
              className="block text-sm font-medium text-slate-700"
            >
              Reason for Credit Note <span className="text-rose-500">*</span>
            </label>
            <input
              id="cn-reason"
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Service scope reduction, billing correction, return"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
        </div>
      </section>

      {selectedInvoice && (
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Credit Lines (capped at original invoice quantities &amp; rates)
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Orig. Qty / Rate</th>
                  <th className="px-4 py-3">Credit Qty</th>
                  <th className="px-4 py-3">Credit Rate (₹)</th>
                  <th className="px-4 py-3 text-right">GST</th>
                  <th className="px-4 py-3 text-right">Credit Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lines.map((line, idx) => {
                  const orig = selectedInvoice.lines[idx];
                  const computed = totals.lines[idx];
                  return (
                    <tr key={line.id}>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {line.description}
                        <div className="font-mono text-xs text-slate-400">
                          {line.hsnSac || "—"}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {orig
                          ? `${orig.quantity} ${orig.unit} @ ₹${orig.rateInr}`
                          : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min="0"
                          max={orig?.quantity}
                          step="any"
                          value={line.quantity}
                          onChange={(e) =>
                            updateLine(
                              idx,
                              "quantity",
                              parseFloat(e.target.value) || 0
                            )
                          }
                          className="w-24 rounded-md border border-slate-300 px-2.5 py-1 text-sm"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min="0"
                          max={orig?.rateInr}
                          step="any"
                          value={line.rateInr}
                          onChange={(e) =>
                            updateLine(
                              idx,
                              "rateInr",
                              parseFloat(e.target.value) || 0
                            )
                          }
                          className="w-32 rounded-md border border-slate-300 px-2.5 py-1 text-sm"
                        />
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600">
                        {computed ? `${computed.gstSlab}%` : `${line.gstSlab}%`}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        {computed
                          ? formatInrFromPaise(computed.lineTotalPaise, {
                              showDecimals: true,
                            })
                          : "₹0.00"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <label className="block text-sm font-medium text-slate-700">
            Notes
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
          />
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900">
              Credit Note Summary
            </h2>
            {totals.reconciles && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                <CheckCircle2 className="h-3 w-3" />
                Reconciled
              </span>
            )}
          </div>

          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt>Taxable Credit</dt>
              <dd className="font-semibold">
                {formatInrFromPaise(totals.taxableTotalPaise, {
                  showDecimals: true,
                })}
              </dd>
            </div>
            {totals.isIntraState ? (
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
              <dt className="text-base font-bold">Total Credit</dt>
              <dd className="text-xl font-bold text-indigo-700">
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
              onClick={() => handleSave("Draft")}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Save className="h-4 w-4" />
              <span>Save Draft</span>
            </button>
            <button
              type="button"
              onClick={() => handleSave("Issued")}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Send className="h-4 w-4" />
              <span>Save &amp; Issue</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
