"use client";

import React, { useMemo, useState } from "react";
import {
  Landmark,
  Wallet,
  Smartphone,
  CreditCard,
  Plus,
  ArrowLeftRight,
  Pencil,
  Trash2,
  X,
  AlertCircle,
  BookOpen,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import {
  buildAccountLedger,
  computeAccountBalancePaise,
} from "@/lib/accounts";
import {
  formatDisplayDate,
  formatInrFromPaise,
  getTodayIso,
  toPaise,
} from "@/lib/gst";
import { t } from "@/lib/i18n";
import {
  AccountTransfer,
  MoneyAccount,
  MoneyAccountType,
} from "@/types/invoice";

const ACCOUNT_TYPES: MoneyAccountType[] = [
  "Cash",
  "Bank",
  "UPI Wallet",
  "Other",
];

function AccountIcon({ type }: { type: MoneyAccountType }) {
  if (type === "Cash") return <Wallet className="h-4 w-4" />;
  if (type === "Bank") return <Landmark className="h-4 w-4" />;
  if (type === "UPI Wallet") return <Smartphone className="h-4 w-4" />;
  return <CreditCard className="h-4 w-4" />;
}

export default function AccountsPage() {
  const {
    currentUser,
    language,
    accounts,
    transfers,
    payments,
    otherIncomes,
    expenses,
    invoices,
    customers,
    expenseCategories,
    addMoneyAccount,
    updateMoneyAccount,
    deleteMoneyAccount,
    addTransfer,
    updateTransfer,
    deleteTransfer,
  } = useDemoStore();

  const canManage =
    currentUser?.role === "Owner" || currentUser?.role === "Admin";
  const today = getTodayIso();

  const [selectedAccountId, setSelectedAccountId] = useState<string>("");
  const [ledgerFrom, setLedgerFrom] = useState<string>("");
  const [ledgerTo, setLedgerTo] = useState<string>("");
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  // Account Modal
  const [showAccModal, setShowAccModal] = useState(false);
  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [accName, setAccName] = useState("");
  const [accType, setAccType] = useState<MoneyAccountType>("Bank");
  const [accOpening, setAccOpening] = useState("0");
  const [accOpeningDate, setAccOpeningDate] = useState(today);
  const [accNotes, setAccNotes] = useState("");
  const [accActive, setAccActive] = useState(true);
  const [accSaving, setAccSaving] = useState(false);

  // Transfer Modal
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [editingTransferId, setEditingTransferId] = useState<string | null>(
    null
  );
  const [trDate, setTrDate] = useState(today);
  const [trFrom, setTrFrom] = useState("acc-cash");
  const [trTo, setTrTo] = useState("acc-bank");
  const [trAmount, setTrAmount] = useState("");
  const [trNotes, setTrNotes] = useState("");
  const [trSaving, setTrSaving] = useState(false);

  // Delete confirmation
  const [pendingDelete, setPendingDelete] = useState<{
    kind: "account" | "transfer";
    id: string;
    label: string;
  } | null>(null);

  const accountBalances = useMemo(() => {
    return accounts.map((acc) => ({
      account: acc,
      balancePaise: computeAccountBalancePaise(
        acc,
        payments,
        otherIncomes,
        expenses,
        transfers
      ),
    }));
  }, [accounts, payments, otherIncomes, expenses, transfers]);

  const totalBalancePaise = useMemo(
    () => accountBalances.reduce((sum, item) => sum + item.balancePaise, 0),
    [accountBalances]
  );

  const activeLedgerAccount =
    accounts.find((a) => a.id === selectedAccountId) ?? accounts[0] ?? null;

  const ledger = useMemo(() => {
    if (!activeLedgerAccount) return null;
    return buildAccountLedger({
      account: activeLedgerAccount,
      payments,
      otherIncomes,
      expenses,
      transfers,
      accounts,
      invoices,
      customers,
      expenseCategories,
      fromDate: ledgerFrom || undefined,
      toDate: ledgerTo || undefined,
    });
  }, [
    activeLedgerAccount,
    payments,
    otherIncomes,
    expenses,
    transfers,
    accounts,
    invoices,
    customers,
    expenseCategories,
    ledgerFrom,
    ledgerTo,
  ]);

  const accountMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.name])),
    [accounts]
  );

  const openNewAccount = () => {
    setFeedback(null);
    setEditingAccId(null);
    setAccName("");
    setAccType("Bank");
    setAccOpening("0");
    setAccOpeningDate(today);
    setAccNotes("");
    setAccActive(true);
    setShowAccModal(true);
  };

  const openEditAccount = (acc: MoneyAccount) => {
    setFeedback(null);
    setEditingAccId(acc.id);
    setAccName(acc.name);
    setAccType(acc.type);
    setAccOpening(String(acc.openingBalanceInr));
    setAccOpeningDate(acc.openingDate);
    setAccNotes(acc.notes);
    setAccActive(acc.isActive);
    setShowAccModal(true);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const openingNum = Number(accOpening || 0);
    if (!accName.trim()) {
      setFeedback({ type: "error", text: "Account name is required." });
      return;
    }
    if (!Number.isFinite(openingNum)) {
      setFeedback({ type: "error", text: "Invalid opening balance." });
      return;
    }

    setAccSaving(true);
    const res = editingAccId
      ? await updateMoneyAccount(editingAccId, {
          name: accName.trim(),
          type: accType,
          openingBalanceInr: openingNum,
          openingDate: accOpeningDate,
          notes: accNotes.trim(),
          isActive: accActive,
        })
      : await addMoneyAccount({
          name: accName.trim(),
          type: accType,
          openingBalanceInr: openingNum,
          openingDate: accOpeningDate,
          notes: accNotes.trim(),
        });
    setAccSaving(false);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setShowAccModal(false);
    setFeedback({
      type: "success",
      text: editingAccId ? "Account updated." : "Account created.",
    });
  };

  const openNewTransfer = () => {
    setFeedback(null);
    setEditingTransferId(null);
    setTrDate(today);
    const first = accounts[0]?.id ?? "acc-cash";
    const second = accounts[1]?.id ?? first;
    setTrFrom(first);
    setTrTo(second);
    setTrAmount("");
    setTrNotes("");
    setShowTransferModal(true);
  };

  const openEditTransfer = (tr: AccountTransfer) => {
    setFeedback(null);
    setEditingTransferId(tr.id);
    setTrDate(tr.transferDate);
    setTrFrom(tr.fromAccountId);
    setTrTo(tr.toAccountId);
    setTrAmount(String(tr.amountInr));
    setTrNotes(tr.notes);
    setShowTransferModal(true);
  };

  const handleSaveTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const amt = Number(trAmount);
    if (!trDate) {
      setFeedback({ type: "error", text: "Transfer date is required." });
      return;
    }
    if (trFrom === trTo) {
      setFeedback({
        type: "error",
        text: "From and To accounts must be different.",
      });
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setFeedback({
        type: "error",
        text: "Transfer amount must be greater than zero.",
      });
      return;
    }

    setTrSaving(true);
    const payload = {
      transferDate: trDate,
      fromAccountId: trFrom,
      toAccountId: trTo,
      amountInr: amt,
      notes: trNotes.trim(),
    };
    const res = editingTransferId
      ? await updateTransfer(editingTransferId, payload)
      : await addTransfer(payload);
    setTrSaving(false);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setShowTransferModal(false);
    setFeedback({
      type: "success",
      text: editingTransferId ? "Transfer updated." : "Transfer recorded.",
    });
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    const res =
      pendingDelete.kind === "account"
        ? await deleteMoneyAccount(pendingDelete.id)
        : await deleteTransfer(pendingDelete.id);
    setPendingDelete(null);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setFeedback({ type: "success", text: `Deleted ${pendingDelete.label}.` });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {t(language, "page_accounts")}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track Cash, Bank, and Wallet balances, record internal transfers,
            and inspect account ledgers.
          </p>
        </div>
        {canManage && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openNewTransfer}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeftRight className="h-4 w-4" />
              Transfer Money
            </button>
            <button
              type="button"
              onClick={openNewAccount}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              Add Account
            </button>
          </div>
        )}
      </div>

      {!canManage && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
          View-only access: only Owner or Admin can add, edit, or delete
          accounts and transfers.
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-2.5 text-sm ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 hover:opacity-70"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Total Balance Banner */}
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Total Balance (All Accounts)
          </p>
          <p className="text-xs text-emerald-800/80 mt-0.5">
            Opening + Payments + Other Income − Expenses + Transfers In −
            Transfers Out
          </p>
        </div>
        <p className="text-2xl font-bold text-emerald-950">
          {formatInrFromPaise(totalBalancePaise, { showDecimals: true })}
        </p>
      </div>

      {/* Account Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {accountBalances.map(({ account, balancePaise }) => {
          const isSelected = activeLedgerAccount?.id === account.id;
          return (
            <div
              key={account.id}
              onClick={() => setSelectedAccountId(account.id)}
              className={`cursor-pointer rounded-xl border bg-white p-4 shadow-xs transition ${
                isSelected
                  ? "border-emerald-500 ring-2 ring-emerald-500/20"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                    <AccountIcon type={account.type} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate font-semibold text-slate-900">
                      {account.name}
                    </h2>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                      <span>{account.type}</span>
                      {!account.isActive && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                          Inactive
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {canManage && (
                  <div
                    className="flex items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => openEditAccount(account)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      title="Edit account"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDelete({
                          kind: "account",
                          id: account.id,
                          label: `account "${account.name}"`,
                        })
                      }
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Delete account"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-baseline justify-between">
                <span className="text-xs text-slate-500">
                  Opening:{" "}
                  {formatInrFromPaise(toPaise(account.openingBalanceInr), {
                    showDecimals: true,
                  })}
                </span>
                <span
                  className={`text-lg font-bold ${
                    balancePaise < 0 ? "text-rose-700" : "text-slate-900"
                  }`}
                >
                  {formatInrFromPaise(balancePaise, { showDecimals: true })}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Account Ledger */}
      {activeLedgerAccount && ledger && (
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-emerald-600" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Account Ledger: {activeLedgerAccount.name}
                </h2>
                <p className="text-xs text-slate-500">
                  {ledgerFrom
                    ? `Starting Balance (before ${ledgerFrom}): `
                    : `Opening Balance (${formatDisplayDate(
                        activeLedgerAccount.openingDate
                      )}): `}
                  <span className="font-semibold text-slate-800">
                    {formatInrFromPaise(ledger.priorBalancePaise, {
                      showDecimals: true,
                    })}
                  </span>{" "}
                  • Closing Balance:{" "}
                  <span className="font-semibold text-emerald-700">
                    {formatInrFromPaise(ledger.closingBalancePaise, {
                      showDecimals: true,
                    })}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="text-slate-600">
                From:
                <input
                  type="date"
                  value={ledgerFrom}
                  onChange={(e) => setLedgerFrom(e.target.value)}
                  className="ml-1.5 rounded border border-slate-300 px-2 py-1 text-xs"
                />
              </label>
              <label className="text-slate-600">
                To:
                <input
                  type="date"
                  value={ledgerTo}
                  onChange={(e) => setLedgerTo(e.target.value)}
                  className="ml-1.5 rounded border border-slate-300 px-2 py-1 text-xs"
                />
              </label>
              {(ledgerFrom || ledgerTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setLedgerFrom("");
                    setLedgerTo("");
                  }}
                  className="rounded border border-slate-200 px-2 py-1 text-slate-600 hover:bg-slate-50"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {ledger.entries.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-slate-500">
              No transactions in this account for the selected dates.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Details</th>
                    <th className="px-4 py-3">Mode / Note</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3 text-right">Running Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledger.entries.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {formatDisplayDate(row.date)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {row.kind}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {row.description}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {row.modeOrCounterparty}
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-3 text-right font-semibold ${
                          row.deltaPaise >= 0
                            ? "text-emerald-700"
                            : "text-rose-700"
                        }`}
                      >
                        {row.deltaPaise >= 0 ? "+" : "−"}
                        {formatInrFromPaise(Math.abs(row.deltaPaise), {
                          showDecimals: true,
                        })}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-slate-900">
                        {formatInrFromPaise(row.runningBalancePaise, {
                          showDecimals: true,
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Transfers List */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="h-4 w-4 text-blue-600" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Account Transfers ({transfers.length})
              </h2>
              <p className="text-xs text-slate-500">
                Internal transfers move money between accounts and do not affect
                Profit &amp; Loss.
              </p>
            </div>
          </div>
        </div>

        {transfers.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500">
            No transfers recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">From</th>
                  <th className="px-4 py-3">To</th>
                  <th className="px-4 py-3">Notes</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  {canManage && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transfers.map((tr) => (
                  <tr key={tr.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {formatDisplayDate(tr.transferDate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                      {accountMap.get(tr.fromAccountId) ?? "Unknown"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                      {accountMap.get(tr.toAccountId) ?? "Unknown"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {tr.notes || "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-slate-900">
                      {formatInrFromPaise(toPaise(tr.amountInr), {
                        showDecimals: true,
                      })}
                    </td>
                    {canManage && (
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditTransfer(tr)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            title="Edit transfer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingDelete({
                                kind: "transfer",
                                id: tr.id,
                                label: `transfer ₹${tr.amountInr}`,
                              })
                            }
                            className="rounded p-1.5 text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                            title="Delete transfer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Account Modal */}
      {showAccModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingAccId ? "Edit Account" : "Add Account"}
              </h2>
              <button
                type="button"
                onClick={() => setShowAccModal(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveAccount} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Account Name *
                </label>
                <input
                  type="text"
                  required
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  placeholder="e.g. Business Current Account, UPI Wallet"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Type *
                  </label>
                  <select
                    value={accType}
                    onChange={(e) =>
                      setAccType(e.target.value as MoneyAccountType)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {ACCOUNT_TYPES.map((tp) => (
                      <option key={tp} value={tp}>
                        {tp}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Opening Balance (INR)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={accOpening}
                    onChange={(e) => setAccOpening(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Opening Date
                </label>
                <input
                  type="date"
                  value={accOpeningDate}
                  onChange={(e) => setAccOpeningDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Notes
                </label>
                <input
                  type="text"
                  value={accNotes}
                  onChange={(e) => setAccNotes(e.target.value)}
                  placeholder="Optional label or notes"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              {editingAccId && (
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={accActive}
                    onChange={(e) => setAccActive(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  Account is active
                </label>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAccModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={accSaving}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {accSaving ? "Saving…" : "Save Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Transfer Modal */}
      {showTransferModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingTransferId ? "Edit Transfer" : "Transfer Between Accounts"}
              </h2>
              <button
                type="button"
                onClick={() => setShowTransferModal(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveTransfer} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={trDate}
                    onChange={(e) => setTrDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Amount (INR) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={trAmount}
                    onChange={(e) => setTrAmount(e.target.value)}
                    placeholder="0.00"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  From Account *
                </label>
                <select
                  value={trFrom}
                  onChange={(e) => setTrFrom(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {accounts
                    .filter((a) => a.isActive || a.id === trFrom)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.type})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  To Account *
                </label>
                <select
                  value={trTo}
                  onChange={(e) => setTrTo(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {accounts
                    .filter((a) => a.isActive || a.id === trTo)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.type})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Notes
                </label>
                <input
                  type="text"
                  value={trNotes}
                  onChange={(e) => setTrNotes(e.target.value)}
                  placeholder="e.g. Cash deposited to bank"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTransferModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={trSaving}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {trSaving ? "Saving…" : "Save Transfer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              Confirm Delete
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to delete {pendingDelete.label}?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-lg bg-rose-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-rose-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
