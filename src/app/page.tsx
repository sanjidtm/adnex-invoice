"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  IndianRupee,
  FileMinus2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  FileSpreadsheet,
  Wallet,
  FilePlus2,
  ArrowRight,
  Receipt,
  TrendingUp,
  Landmark,
  Banknote,
  Repeat,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { computeAccountBalancePaise } from "@/lib/accounts";
import { t } from "@/lib/i18n";
import {
  calculateInvoiceTotals,
  computeInvoiceFinancials,
  formatDisplayDate,
  formatInrFromPaise,
  getTodayIso,
  toPaise,
} from "@/lib/gst";
import { DerivedInvoiceStatus } from "@/types/invoice";

const STATUS_BADGE_CLASSES: Record<DerivedInvoiceStatus, string> = {
  Draft: "bg-slate-100 text-slate-700 border-slate-200",
  Sent: "bg-blue-50 text-blue-700 border-blue-200",
  "Partially Paid": "bg-amber-50 text-amber-700 border-amber-200",
  Paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Overdue: "bg-rose-50 text-rose-700 border-rose-200",
};

export default function DashboardPage() {
  const {
    language,
    businessProfile,
    customers,
    items,
    invoices,
    creditNotes,
    payments,
    quotes,
    expenses,
    otherIncomes,
    accounts,
    transfers,
    recurringExpenses,
  } = useDemoStore();

  const invoiceSummaries = useMemo(() => {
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

  // Sent and later statuses only (Drafts excluded from invoiced/due totals)
  const activeSummaries = invoiceSummaries.filter(
    (s) => s.financials.derivedStatus !== "Draft"
  );

  const totalInvoicedPaise = activeSummaries.reduce(
    (sum, s) => sum + s.financials.totals.grandTotalPaise,
    0
  );
  const totalCreditsPaise = activeSummaries.reduce(
    (sum, s) => sum + s.financials.issuedCreditsPaise,
    0
  );
  const totalReceivedPaise = activeSummaries.reduce(
    (sum, s) => sum + s.financials.paymentsReceivedPaise,
    0
  );
  const totalDuePaise = activeSummaries.reduce(
    (sum, s) => sum + s.financials.balanceDuePaise,
    0
  );
  const overdueSummaries = activeSummaries.filter(
    (s) => s.financials.derivedStatus === "Overdue"
  );
  const overdueAmountPaise = overdueSummaries.reduce(
    (sum, s) => sum + s.financials.balanceDuePaise,
    0
  );

  const reconciles =
    totalInvoicedPaise - totalCreditsPaise - totalReceivedPaise ===
    totalDuePaise;

  const currentYm = getTodayIso().slice(0, 7);
  const thisMonthExpenses = expenses.filter((e) =>
    e.expenseDate.startsWith(currentYm)
  );
  const thisMonthExpensesPaise = thisMonthExpenses.reduce(
    (sum, e) => sum + toPaise(e.amountInr),
    0
  );
  const thisMonthOtherIncomes = otherIncomes.filter((inc) =>
    inc.incomeDate.startsWith(currentYm)
  );
  const thisMonthOtherIncomePaise = thisMonthOtherIncomes.reduce(
    (sum, inc) => sum + toPaise(inc.amountInr),
    0
  );

  // Account balances
  const accountBalances = accounts.map((acc) => ({
    account: acc,
    balancePaise: computeAccountBalancePaise(
      acc,
      payments,
      otherIncomes,
      expenses,
      transfers
    ),
  }));
  const totalBalancePaise = accountBalances.reduce(
    (sum, a) => sum + a.balancePaise,
    0
  );
  const cashBalancePaise = accountBalances
    .filter((a) => a.account.type === "Cash")
    .reduce((sum, a) => sum + a.balancePaise, 0);
  const bankBalancePaise = accountBalances
    .filter((a) => a.account.type === "Bank")
    .reduce((sum, a) => sum + a.balancePaise, 0);

  // This Month P&L (accrual: Sent+ invoices in current month net of issued credit notes + other income)
  const thisMonthInvoiceGrossPaise = activeSummaries
    .filter((s) => s.invoice.invoiceDate.startsWith(currentYm))
    .reduce((sum, s) => sum + s.financials.totals.grandTotalPaise, 0);
  const thisMonthIssuedCnPaise = creditNotes
    .filter(
      (cn) => cn.status === "Issued" && cn.creditDate.startsWith(currentYm)
    )
    .reduce((sum, cn) => {
      const origInv = invoices.find((i) => i.id === cn.invoiceId);
      const cust = origInv
        ? customers.find((c) => c.id === origInv.customerId)
        : undefined;
      const cnTotals = calculateInvoiceTotals({
        lines: cn.lines,
        taxType: cn.taxType,
        businessState: businessProfile.state,
        customerState: cust?.state ?? businessProfile.state,
      });
      return sum + cnTotals.grandTotalPaise;
    }, 0);
  const thisMonthInvoiceIncomePaise =
    thisMonthInvoiceGrossPaise - thisMonthIssuedCnPaise;
  const thisMonthTotalIncomePaise =
    thisMonthInvoiceIncomePaise + thisMonthOtherIncomePaise;
  const thisMonthNetPlPaise =
    thisMonthTotalIncomePaise - thisMonthExpensesPaise;

  const todayIso = getTodayIso();
  const dueRecurringExpenses = recurringExpenses.filter(
    (r) =>
      r.status === "Active" &&
      r.nextDueDate <= todayIso &&
      (!r.endDate || r.nextDueDate <= r.endDate)
  );
  const dueRecurringTotalPaise = dueRecurringExpenses.reduce(
    (sum, r) => sum + toPaise(r.amountInr),
    0
  );

  const summaryCards = [
    {
      label: t(language, "dash_total_invoiced"),
      value: formatInrFromPaise(totalInvoicedPaise, { showDecimals: false }),
      subtext: `${activeSummaries.length} sent/active (drafts excluded)`,
      icon: IndianRupee,
      accent: "bg-blue-50 text-blue-600",
    },
    {
      label: t(language, "dash_credits_issued"),
      value: formatInrFromPaise(totalCreditsPaise, { showDecimals: false }),
      subtext: `${creditNotes.filter((c) => c.status === "Issued").length} issued CN`,
      icon: FileMinus2,
      accent: "bg-indigo-50 text-indigo-600",
    },
    {
      label: t(language, "dash_amount_received"),
      value: formatInrFromPaise(totalReceivedPaise, { showDecimals: false }),
      subtext: `${payments.length} payment${payments.length === 1 ? "" : "s"} recorded`,
      icon: CheckCircle2,
      accent: "bg-emerald-50 text-emerald-600",
    },
    {
      label: t(language, "dash_amount_due"),
      value: formatInrFromPaise(totalDuePaise, { showDecimals: false }),
      subtext: reconciles
        ? "Invoiced − Credits − Received"
        : "Reconciliation check",
      icon: Clock,
      accent: "bg-amber-50 text-amber-600",
    },
    {
      label: t(language, "dash_overdue"),
      value: `${overdueSummaries.length} (${formatInrFromPaise(
        overdueAmountPaise,
        { showDecimals: false }
      )})`,
      subtext:
        overdueSummaries.length === 0
          ? "No overdue invoices"
          : "Past due date with balance > 0",
      icon: AlertTriangle,
      accent: "bg-rose-50 text-rose-600",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t(language, "dash_title")}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Overview for{" "}
            <span className="font-medium text-slate-800">
              {businessProfile.businessName}
            </span>{" "}
            ({businessProfile.state}) • {customers.length} customers •{" "}
            {items.length} items • {quotes.length} quotes
          </p>
        </div>

        <Link
          href="/invoices/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
        >
          <FilePlus2 className="h-4 w-4" />
          <span>{t(language, "dash_new_invoice")}</span>
        </Link>
      </div>

      {/* Summary Cards */}
      <section aria-label="Demo Financial Summary">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {summaryCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500">
                      {card.label}
                    </p>
                    <p className="mt-1.5 text-xl font-bold tracking-tight text-slate-900">
                      {card.value}
                    </p>
                  </div>
                  <div className={`shrink-0 rounded-lg p-2 ${card.accent}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <p className="mt-2.5 text-[11px] text-slate-500">
                  {card.subtext}
                </p>
              </div>
            );
          })}
        </div>

        {/* Account Balances */}
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Link
            href="/accounts"
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-emerald-300"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">
                  {t(language, "dash_total_balance")}
                </p>
                <p className="mt-1.5 text-xl font-bold tracking-tight text-slate-900">
                  {formatInrFromPaise(totalBalancePaise, {
                    showDecimals: false,
                  })}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Across {accounts.length} account
                  {accounts.length === 1 ? "" : "s"}
                </p>
              </div>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <Landmark className="h-4 w-4" />
              </div>
            </div>
          </Link>

          <Link
            href="/accounts"
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-emerald-300"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">
                  {t(language, "dash_cash_in_hand")}
                </p>
                <p className="mt-1.5 text-xl font-bold tracking-tight text-slate-900">
                  {formatInrFromPaise(cashBalancePaise, {
                    showDecimals: false,
                  })}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Cash account balance
                </p>
              </div>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <Banknote className="h-4 w-4" />
              </div>
            </div>
          </Link>

          <Link
            href="/accounts"
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-emerald-300"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">
                  {t(language, "dash_bank_balance")}
                </p>
                <p className="mt-1.5 text-xl font-bold tracking-tight text-slate-900">
                  {formatInrFromPaise(bankBalancePaise, {
                    showDecimals: false,
                  })}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Bank account balance
                </p>
              </div>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <Landmark className="h-4 w-4" />
              </div>
            </div>
          </Link>
        </div>

        {/* This Month: Income, Other Income, Expenses, Net Profit/Loss */}
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/reports"
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-emerald-300"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">
                  {t(language, "dash_income_month")}
                </p>
                <p className="mt-1.5 text-xl font-bold tracking-tight text-slate-900">
                  {formatInrFromPaise(thisMonthTotalIncomePaise, {
                    showDecimals: false,
                  })}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Invoices net CN + Other Income
                </p>
              </div>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <TrendingUp className="h-4 w-4" />
              </div>
            </div>
          </Link>

          <Link
            href="/expenses"
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-emerald-300"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">
                  {t(language, "dash_other_income_month")}
                </p>
                <p className="mt-1.5 text-xl font-bold tracking-tight text-slate-900">
                  {formatInrFromPaise(thisMonthOtherIncomePaise, {
                    showDecimals: false,
                  })}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {thisMonthOtherIncomes.length} entr
                  {thisMonthOtherIncomes.length === 1 ? "y" : "ies"} in{" "}
                  {currentYm}
                </p>
              </div>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <TrendingUp className="h-4 w-4" />
              </div>
            </div>
          </Link>

          <Link
            href="/expenses"
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-emerald-300"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">
                  {t(language, "dash_expenses_month")}
                </p>
                <p className="mt-1.5 text-xl font-bold tracking-tight text-slate-900">
                  {formatInrFromPaise(thisMonthExpensesPaise, {
                    showDecimals: false,
                  })}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {thisMonthExpenses.length} entr
                  {thisMonthExpenses.length === 1 ? "y" : "ies"} in {currentYm}
                </p>
              </div>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <Receipt className="h-4 w-4" />
              </div>
            </div>
          </Link>

          <Link
            href="/reports"
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-emerald-300"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">
                  {t(language, "dash_net_pl_month")}
                </p>
                <p
                  className={`mt-1.5 text-xl font-bold tracking-tight ${
                    thisMonthNetPlPaise >= 0
                      ? "text-emerald-700"
                      : "text-rose-700"
                  }`}
                >
                  {thisMonthNetPlPaise < 0 ? "−" : ""}
                  {formatInrFromPaise(Math.abs(thisMonthNetPlPaise), {
                    showDecimals: false,
                  })}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {thisMonthNetPlPaise >= 0 ? "Net Profit" : "Net Loss"} (
                  {currentYm})
                </p>
              </div>
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                  thisMonthNetPlPaise >= 0
                    ? "bg-emerald-50 text-emerald-600"
                    : "bg-rose-50 text-rose-600"
                }`}
              >
                <IndianRupee className="h-4 w-4" />
              </div>
            </div>
          </Link>
        </div>

        {/* Due Recurring Expenses Reminder */}
        {dueRecurringExpenses.length > 0 && (
          <Link
            href="/expenses"
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 shadow-xs transition hover:border-amber-300"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                <Repeat className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-amber-950">
                  {t(language, "dash_due_recurring_exp")}:{" "}
                  {dueRecurringExpenses.length} due (
                  {formatInrFromPaise(dueRecurringTotalPaise, {
                    showDecimals: false,
                  })}
                  )
                </p>
                <p className="text-xs text-amber-800">
                  {dueRecurringExpenses
                    .slice(0, 3)
                    .map((r) => r.name)
                    .join(", ")}
                  {dueRecurringExpenses.length > 3 ? "…" : ""} — Click to record
                  or skip
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-900">
              Review in Expenses
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        )}
      </section>

      {/* Main Grid: Recent Invoices + Quick Actions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent Demo Invoices */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {t(language, "dash_recent_invoices")}
              </h2>
              <p className="text-xs text-slate-500">
                Live derived status &amp; balance due — click any row for A4
                preview &amp; payments
              </p>
            </div>
            <Link
              href="/invoices"
              className="text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              View all →
            </Link>
          </div>

          {invoiceSummaries.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <FileText className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-700">
                No invoices yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Start by adding your first customer and item/service, then
                create your first invoice.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Link
                  href="/customers"
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Add Customer
                </Link>
                <Link
                  href="/items"
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Add Item / Service
                </Link>
                <Link
                  href="/invoices/new"
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  New Invoice
                </Link>
              </div>
            </div>
          ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Invoice #</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Due Date</th>
                  <th className="px-5 py-3 text-right">Total</th>
                  <th className="px-5 py-3 text-right">Balance Due</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoiceSummaries.slice(0, 6).map(({ invoice, customer, financials }) => (
                  <tr key={invoice.id} className="hover:bg-slate-50/60">
                    <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs font-semibold text-blue-600">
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
                    <td className="whitespace-nowrap px-5 py-3.5 text-right text-slate-700">
                      {formatInrFromPaise(financials.totals.grandTotalPaise, {
                        showDecimals: false,
                      })}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right font-semibold text-slate-900">
                      {invoice.status === "Draft"
                        ? "—"
                        : formatInrFromPaise(financials.balanceDuePaise, {
                            showDecimals: false,
                          })}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE_CLASSES[financials.derivedStatus]}`}
                      >
                        {financials.derivedStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
        </section>

        {/* Quick Actions */}
        <section className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900">
              {t(language, "dash_quick_actions")}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Documents, payments, and dues workflows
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
                href="/quotes"
                className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium text-slate-800 transition hover:border-blue-300 hover:bg-blue-50/50"
              >
                <span className="flex items-center gap-3">
                  <FileSpreadsheet className="h-4 w-4 text-blue-600" />
                  <span>Quotes &amp; Convert</span>
                </span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Link>

              <Link
                href="/payments"
                className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium text-slate-800 transition hover:border-blue-300 hover:bg-blue-50/50"
              >
                <span className="flex items-center gap-3">
                  <Wallet className="h-4 w-4 text-blue-600" />
                  <span>Payments &amp; Dues</span>
                </span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Link>

              <Link
                href="/credit-notes"
                className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium text-slate-800 transition hover:border-blue-300 hover:bg-blue-50/50"
              >
                <span className="flex items-center gap-3">
                  <FileMinus2 className="h-4 w-4 text-blue-600" />
                  <span>Credit Notes</span>
                </span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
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
            </div>
          </div>

          <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-4 text-xs text-emerald-900">
            <p className="font-semibold">ADNEX SOLVIX Invoice</p>
            <p className="mt-1 leading-relaxed text-emerald-800">
              All records are stored locally in SQLite. Remember to download
              regular backups from Backup &amp; Restore.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
