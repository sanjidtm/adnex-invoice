"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  PlusCircle,
  Trash2,
  Wallet,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { defaultAccountIdForPaymentMode } from "@/lib/accounts";
import {
  computeInvoiceFinancials,
  formatDisplayDate,
  formatInrFromPaise,
  getTodayIso,
} from "@/lib/gst";
import { PaymentMode } from "@/types/invoice";

const PAYMENT_MODES: PaymentMode[] = [
  "UPI",
  "Bank Transfer",
  "Cash",
  "Cheque",
];

export default function PaymentsPage() {
  const {
    currentUser,
    businessProfile,
    customers,
    invoices,
    creditNotes,
    payments,
    accounts,
    addPayment,
    updatePaymentAccount,
    deletePayment,
  } = useDemoStore();
  const canManageAccounts =
    currentUser?.role === "Owner" || currentUser?.role === "Admin";

  const duesList = useMemo(() => {
    return invoices
      .filter((inv) => inv.status !== "Draft")
      .map((inv) => {
        const customer = customers.find((c) => c.id === inv.customerId);
        const financials = computeInvoiceFinancials({
          invoice: inv,
          businessState: businessProfile.state,
          customerState: customer?.state ?? businessProfile.state,
          creditNotes,
          payments,
        });
        return { invoice: inv, customer, financials };
      })
      .filter((entry) => entry.financials.balanceDuePaise > 0)
      .sort((a, b) => a.invoice.dueDate.localeCompare(b.invoice.dueDate));
  }, [invoices, customers, businessProfile.state, creditNotes, payments]);

  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>("");
  const [paymentDate, setPaymentDate] = useState<string>(getTodayIso());
  const [amountInput, setAmountInput] = useState<string>("");
  const [mode, setMode] = useState<PaymentMode>("UPI");
  const [accountId, setAccountId] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [formError, setFormError] = useState<string>("");
  const [successMsg, setSuccessMsg] = useState<string>("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activeInvoiceId = selectedInvoiceId || duesList[0]?.invoice.id || "";
  const effectiveAccountId =
    accountId || defaultAccountIdForPaymentMode(mode, accounts);

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setSuccessMsg("");

    if (!activeInvoiceId) {
      setFormError("No open invoice selected.");
      return;
    }
    const amt = Number(amountInput);
    if (!amountInput.trim() || Number.isNaN(amt) || amt <= 0) {
      setFormError("Payment amount must be greater than zero.");
      return;
    }

    const res = await addPayment({
      invoiceId: activeInvoiceId,
      paymentDate,
      amountInr: Math.round(amt * 100) / 100,
      mode,
      accountId: effectiveAccountId,
      note: note.trim(),
    });

    if (!res.ok) {
      setFormError(res.error);
      return;
    }

    setSuccessMsg(
      `Recorded ${formatInrFromPaise(Math.round(amt * 100), {
        showDecimals: true,
      })} payment.`
    );
    setAmountInput("");
    setNote("");
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Payments &amp; Dues
          </h1>
          <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-medium text-slate-700">
            {duesList.length} Open
          </span>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Track open balances sorted by due date, inspect overdue days, and
          record demo payments.
        </p>
      </div>

      {/* Record Payment Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
        <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
          <PlusCircle className="h-5 w-5 text-blue-600" />
          <h2 className="text-base font-semibold text-slate-900">
            Record Payment
          </h2>
        </div>

        {formError && (
          <div
            role="alert"
            className="mb-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{formError}</span>
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        )}

        {duesList.length === 0 ? (
          <p className="text-sm text-slate-500">
            All sent demo invoices are currently paid in full.
          </p>
        ) : (
          <form
            onSubmit={handleRecordPayment}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600">
                Invoice *
              </label>
              <select
                value={activeInvoiceId}
                onChange={(e) => {
                  setFormError("");
                  setSelectedInvoiceId(e.target.value);
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {duesList.map(({ invoice, customer, financials }) => (
                  <option key={invoice.id} value={invoice.id}>
                    {invoice.invoiceNumber} — {customer?.businessName ?? "Customer"} (Due:{" "}
                    {formatInrFromPaise(financials.balanceDuePaise, {
                      showDecimals: true,
                    })}
                    )
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">
                Amount (INR) *
              </label>
              <input
                type="number"
                step="any"
                value={amountInput}
                onChange={(e) => {
                  setFormError("");
                  setAmountInput(e.target.value);
                }}
                placeholder="e.g. 5000"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">
                Mode
              </label>
              <select
                value={mode}
                onChange={(e) => {
                  const nextMode = e.target.value as PaymentMode;
                  setMode(nextMode);
                  setAccountId(
                    defaultAccountIdForPaymentMode(nextMode, accounts)
                  );
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {PAYMENT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">
                Deposit Account
              </label>
              <select
                value={effectiveAccountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {accounts
                  .filter((a) => a.isActive || a.id === effectiveAccountId)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.type})
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">
                Date *
              </label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <label className="block text-xs font-medium text-slate-600">
                Note (optional)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="UTR / reference note (demo)"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Record Payment
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Dues & Overdue Table */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Dues &amp; Overdue (sorted by due date)
            </h2>
          </div>
        </div>

        {duesList.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-slate-500">
            No open dues right now.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Invoice #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3">Days Overdue</th>
                  <th className="px-4 py-3 text-right">Balance Due</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {duesList.map(({ invoice, customer, financials }) => (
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
                        {customer?.businessName ?? "Unknown"}
                      </div>
                      <div className="text-xs text-slate-500">
                        {customer?.name ?? "—"}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                      {formatDisplayDate(invoice.dueDate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      {financials.daysOverdue > 0 ? (
                        <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                          {financials.daysOverdue} day
                          {financials.daysOverdue === 1 ? "" : "s"} overdue
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500">On time</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold text-slate-900">
                      {formatInrFromPaise(financials.balanceDuePaise, {
                        showDecimals: true,
                      })}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedInvoiceId(invoice.id);
                          setAmountInput(
                            String(financials.balanceDuePaise / 100)
                          );
                          setFormError("");
                        }}
                        className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                      >
                        Pay Full
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Payment History */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
          <Wallet className="h-4 w-4 text-emerald-600" />
          <h2 className="text-base font-semibold text-slate-900">
            Recorded Payments ({payments.length})
          </h2>
        </div>

        {payments.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-slate-500">
            No payments recorded in this session yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Invoice #</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Account</th>
                  <th className="px-4 py-3">Note</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => {
                  const inv = invoices.find((i) => i.id === p.invoiceId);
                  return (
                    <tr key={p.id}>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {formatDisplayDate(p.paymentDate)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-blue-600">
                        {inv ? (
                          <Link
                            href={`/invoices/${inv.id}`}
                            className="hover:underline"
                          >
                            {inv.invoiceNumber}
                          </Link>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                        {p.mode}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                        {canManageAccounts ? (
                          <select
                            value={p.accountId}
                            onChange={async (e) => {
                              const res = await updatePaymentAccount(
                                p.id,
                                e.target.value
                              );
                              if (!res.ok) setFormError(res.error);
                            }}
                            className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                          >
                            {accounts
                              .filter((a) => a.isActive || a.id === p.accountId)
                              .map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.name}
                                </option>
                              ))}
                          </select>
                        ) : (
                          accounts.find((a) => a.id === p.accountId)?.name ??
                          "Cash in Hand"
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {p.note || "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-emerald-700">
                        {formatInrFromPaise(Math.round(p.amountInr * 100), {
                          showDecimals: true,
                        })}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {confirmDeleteId === p.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                deletePayment(p.id);
                                setConfirmDeleteId(null);
                              }}
                              className="rounded bg-rose-600 px-2 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-600"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(p.id)}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
