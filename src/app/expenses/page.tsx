"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  ArrowUpDown,
  Tag,
  Receipt,
  TrendingUp,
  AlertCircle,
  Check,
  X,
  Repeat,
  Paperclip,
  ExternalLink,
  SkipForward,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { defaultAccountIdForPaymentMode } from "@/lib/accounts";
import { formatDisplayDate, formatInrFromPaise, getTodayIso, toPaise } from "@/lib/gst";
import { t } from "@/lib/i18n";
import {
  Expense,
  ExpensePaymentMode,
  OtherIncome,
  OtherIncomeCategory,
  RecurringExpenseFrequency,
  RecurringExpenseTemplate,
  RecurringStatus,
} from "@/types/invoice";

type ActiveTab = "expenses" | "other_income" | "recurring" | "categories";
type DatePreset =
  | "today"
  | "this_month"
  | "last_month"
  | "this_year"
  | "all_time"
  | "custom";

const EXPENSE_PAYMENT_MODES: ExpensePaymentMode[] = [
  "Cash",
  "UPI",
  "Bank Transfer",
  "Card",
  "Cheque",
  "Other",
];

const OTHER_INCOME_CATEGORIES: OtherIncomeCategory[] = [
  "Advance Received",
  "Refund Received",
  "Interest",
  "Other",
];

function getPresetBounds(
  preset: DatePreset,
  today: string
): { from: string; to: string } {
  const [yStr, mStr] = today.split("-");
  const y = Number(yStr);
  const m = Number(mStr);

  if (preset === "today") {
    return { from: today, to: today };
  }
  if (preset === "this_month") {
    const lastDay = new Date(y, m, 0).getDate();
    return {
      from: `${yStr}-${mStr}-01`,
      to: `${yStr}-${mStr}-${String(lastDay).padStart(2, "0")}`,
    };
  }
  if (preset === "last_month") {
    const prevDate = new Date(y, m - 2, 1);
    const py = prevDate.getFullYear();
    const pm = prevDate.getMonth() + 1;
    const lastDay = new Date(py, pm, 0).getDate();
    const pmStr = String(pm).padStart(2, "0");
    return {
      from: `${py}-${pmStr}-01`,
      to: `${py}-${pmStr}-${String(lastDay).padStart(2, "0")}`,
    };
  }
  if (preset === "this_year") {
    return { from: `${yStr}-01-01`, to: `${yStr}-12-31` };
  }
  return { from: "", to: "" };
}

export default function ExpensesPage() {
  const {
    currentUser,
    language,
    expenseCategories,
    expenses,
    otherIncomes,
    accounts,
    recurringExpenses,
    refreshState,
    addExpense,
    updateExpense,
    deleteExpense,
    addOtherIncome,
    updateOtherIncome,
    deleteOtherIncome,
    addExpenseCategory,
    updateExpenseCategory,
    deleteExpenseCategory,
    addRecurringExpense,
    updateRecurringExpense,
    deleteRecurringExpense,
    recordRecurringExpense,
    skipRecurringExpenseCycle,
  } = useDemoStore();

  const canManage =
    currentUser?.role === "Owner" || currentUser?.role === "Admin";
  const today = getTodayIso();
  const initialBounds = getPresetBounds("this_month", today);

  const [tab, setTab] = useState<ActiveTab>("expenses");
  const [datePreset, setDatePreset] = useState<DatePreset>("this_month");
  const [fromDate, setFromDate] = useState<string>(initialBounds.from);
  const [toDate, setToDate] = useState<string>(initialBounds.to);
  const [search, setSearch] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [modeFilter, setModeFilter] = useState<string>("all");
  const [sortDesc, setSortDesc] = useState<boolean>(true);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  // Expense Form State
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [expDate, setExpDate] = useState(today);
  const [expCategoryId, setExpCategoryId] = useState("");
  const [expVendor, setExpVendor] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expMode, setExpMode] = useState<ExpensePaymentMode>("UPI");
  const [expAccountId, setExpAccountId] = useState<string>("");
  const [expRef, setExpRef] = useState("");
  const [expNotes, setExpNotes] = useState("");
  const [expShowGst, setExpShowGst] = useState(false);
  const [expVendorGstin, setExpVendorGstin] = useState("");
  const [expGstRate, setExpGstRate] = useState("0");
  const [expGstAmount, setExpGstAmount] = useState("0");
  const [expAttachmentFile, setExpAttachmentFile] = useState<File | null>(null);
  const [expExistingAttachment, setExpExistingAttachment] = useState<string>("");
  const [recordingTemplate, setRecordingTemplate] =
    useState<RecurringExpenseTemplate | null>(null);
  const [expSaving, setExpSaving] = useState(false);

  // Recurring Expense Template Modal State
  const [showRecForm, setShowRecForm] = useState(false);
  const [editingRecId, setEditingRecId] = useState<string | null>(null);
  const [recName, setRecName] = useState("");
  const [recCategoryId, setRecCategoryId] = useState("");
  const [recVendor, setRecVendor] = useState("");
  const [recAmount, setRecAmount] = useState("");
  const [recMode, setRecMode] = useState<ExpensePaymentMode>("Bank Transfer");
  const [recAccountId, setRecAccountId] = useState("");
  const [recFreq, setRecFreq] = useState<RecurringExpenseFrequency>("Monthly");
  const [recStartDate, setRecStartDate] = useState(today);
  const [recNextDueDate, setRecNextDueDate] = useState(today);
  const [recEndDate, setRecEndDate] = useState("");
  const [recStatus, setRecStatus] = useState<RecurringStatus>("Active");
  const [recNotes, setRecNotes] = useState("");
  const [recSaving, setRecSaving] = useState(false);

  // Other Income Form State
  const [showIncomeForm, setShowIncomeForm] = useState(false);
  const [editingIncomeId, setEditingIncomeId] = useState<string | null>(null);
  const [incDate, setIncDate] = useState(today);
  const [incCategory, setIncCategory] =
    useState<OtherIncomeCategory>("Advance Received");
  const [incFrom, setIncFrom] = useState("");
  const [incAmount, setIncAmount] = useState("");
  const [incMode, setIncMode] = useState<ExpensePaymentMode>("Bank Transfer");
  const [incAccountId, setIncAccountId] = useState<string>("");
  const [incRef, setIncRef] = useState("");
  const [incNotes, setIncNotes] = useState("");
  const [incSaving, setIncSaving] = useState(false);

  // Category Form State
  const [newCatName, setNewCatName] = useState("");
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState("");

  // Delete Confirmation State
  const [pendingDelete, setPendingDelete] = useState<{
    kind: "expense" | "income" | "category" | "recurring";
    id: string;
    label: string;
  } | null>(null);

  const categoryMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of expenseCategories) {
      map.set(c.id, c.name);
    }
    return map;
  }, [expenseCategories]);

  const accountMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of accounts) {
      map.set(a.id, a.name);
    }
    return map;
  }, [accounts]);

  const activeCategories = useMemo(
    () => expenseCategories.filter((c) => c.isActive),
    [expenseCategories]
  );

  const dueRecurringExpenses = useMemo(
    () =>
      recurringExpenses.filter(
        (r) =>
          r.status === "Active" &&
          r.nextDueDate <= today &&
          (!r.endDate || r.nextDueDate <= r.endDate)
      ),
    [recurringExpenses, today]
  );

  const handlePresetChange = (next: DatePreset) => {
    setDatePreset(next);
    if (next !== "custom") {
      const bounds = getPresetBounds(next, today);
      setFromDate(bounds.from);
      setToDate(bounds.to);
    }
  };

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses
      .filter((e) => {
        if (fromDate && e.expenseDate < fromDate) return false;
        if (toDate && e.expenseDate > toDate) return false;
        if (categoryFilter !== "all" && e.categoryId !== categoryFilter)
          return false;
        if (modeFilter !== "all" && e.paymentMode !== modeFilter) return false;
        if (q) {
          const catName = (categoryMap.get(e.categoryId) ?? "").toLowerCase();
          const hay =
            `${e.vendorName} ${catName} ${e.reference} ${e.notes} ${e.vendorGstin}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const cmp = a.expenseDate.localeCompare(b.expenseDate);
        return sortDesc ? -cmp : cmp;
      });
  }, [
    expenses,
    fromDate,
    toDate,
    categoryFilter,
    modeFilter,
    search,
    sortDesc,
    categoryMap,
  ]);

  const filteredExpensesTotalPaise = useMemo(
    () =>
      filteredExpenses.reduce((sum, e) => sum + toPaise(e.amountInr), 0),
    [filteredExpenses]
  );

  const filteredIncomes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return otherIncomes
      .filter((inc) => {
        if (fromDate && inc.incomeDate < fromDate) return false;
        if (toDate && inc.incomeDate > toDate) return false;
        if (categoryFilter !== "all" && inc.category !== categoryFilter)
          return false;
        if (modeFilter !== "all" && inc.paymentMode !== modeFilter)
          return false;
        if (q) {
          const hay =
            `${inc.receivedFrom} ${inc.category} ${inc.reference} ${inc.notes}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const cmp = a.incomeDate.localeCompare(b.incomeDate);
        return sortDesc ? -cmp : cmp;
      });
  }, [
    otherIncomes,
    fromDate,
    toDate,
    categoryFilter,
    modeFilter,
    search,
    sortDesc,
  ]);

  const filteredIncomesTotalPaise = useMemo(
    () =>
      filteredIncomes.reduce((sum, inc) => sum + toPaise(inc.amountInr), 0),
    [filteredIncomes]
  );

  const openNewExpense = () => {
    setFeedback(null);
    setRecordingTemplate(null);
    setEditingExpenseId(null);
    setExpDate(today);
    setExpCategoryId(activeCategories[0]?.id ?? "");
    setExpVendor("");
    setExpAmount("");
    setExpMode("UPI");
    setExpAccountId(defaultAccountIdForPaymentMode("UPI", accounts));
    setExpRef("");
    setExpNotes("");
    setExpShowGst(false);
    setExpVendorGstin("");
    setExpGstRate("0");
    setExpGstAmount("0");
    setExpAttachmentFile(null);
    setExpExistingAttachment("");
    setShowExpenseForm(true);
  };

  const openRecordFromTemplate = (tpl: RecurringExpenseTemplate) => {
    setFeedback(null);
    setRecordingTemplate(tpl);
    setEditingExpenseId(null);
    setExpDate(today);
    setExpCategoryId(tpl.categoryId);
    setExpVendor(tpl.vendorName);
    setExpAmount(String(tpl.amountInr));
    setExpMode(tpl.paymentMode);
    setExpAccountId(tpl.accountId);
    setExpRef("");
    setExpNotes(tpl.notes || `Recurring: ${tpl.name}`);
    setExpShowGst(false);
    setExpVendorGstin("");
    setExpGstRate("0");
    setExpGstAmount("0");
    setExpAttachmentFile(null);
    setExpExistingAttachment("");
    setShowExpenseForm(true);
  };

  const openEditExpense = (exp: Expense) => {
    setFeedback(null);
    setRecordingTemplate(null);
    setEditingExpenseId(exp.id);
    setExpDate(exp.expenseDate);
    setExpCategoryId(exp.categoryId);
    setExpVendor(exp.vendorName);
    setExpAmount(String(exp.amountInr));
    setExpMode(exp.paymentMode);
    setExpAccountId(exp.accountId);
    setExpRef(exp.reference);
    setExpNotes(exp.notes);
    setExpShowGst(
      Boolean(exp.vendorGstin || exp.gstRate > 0 || exp.gstAmountInr > 0)
    );
    setExpVendorGstin(exp.vendorGstin);
    setExpGstRate(String(exp.gstRate ?? 0));
    setExpGstAmount(String(exp.gstAmountInr ?? 0));
    setExpAttachmentFile(null);
    setExpExistingAttachment(exp.attachmentFilename ?? "");
    setShowExpenseForm(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const amountNum = Number(expAmount);
    if (!expDate) {
      setFeedback({ type: "error", text: "Expense date is required." });
      return;
    }
    if (!expCategoryId) {
      setFeedback({ type: "error", text: "Expense category is required." });
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setFeedback({
        type: "error",
        text: "Expense amount must be greater than zero.",
      });
      return;
    }

    const payload: Omit<Expense, "id" | "createdAt"> = {
      expenseDate: expDate,
      categoryId: expCategoryId,
      vendorName: expVendor.trim(),
      amountInr: amountNum,
      paymentMode: expMode,
      accountId:
        expAccountId || defaultAccountIdForPaymentMode(expMode, accounts),
      reference: expRef.trim(),
      notes: expNotes.trim(),
      vendorGstin: expShowGst ? expVendorGstin.trim().toUpperCase() : "",
      gstRate: expShowGst ? Number(expGstRate || 0) : 0,
      gstAmountInr: expShowGst ? Number(expGstAmount || 0) : 0,
    };

    setExpSaving(true);
    let savedExpenseId: string | null = editingExpenseId;
    if (recordingTemplate) {
      const recRes = await recordRecurringExpense(recordingTemplate.id, {
        expectedDueDate: recordingTemplate.nextDueDate,
        expenseDate: payload.expenseDate,
        amountInr: payload.amountInr,
        paymentMode: payload.paymentMode,
        accountId: payload.accountId,
        notes: payload.notes,
      });
      if (!recRes.ok) {
        setExpSaving(false);
        setFeedback({ type: "error", text: recRes.error });
        return;
      }
      savedExpenseId = recRes.data.expense.id;
    } else {
      const res = editingExpenseId
        ? await updateExpense(editingExpenseId, payload)
        : await addExpense(payload);
      if (!res.ok) {
        setExpSaving(false);
        setFeedback({ type: "error", text: res.error });
        return;
      }
      if (!editingExpenseId && res.data) {
        savedExpenseId = res.data.id;
      }
    }

    if (expAttachmentFile && savedExpenseId) {
      const fd = new FormData();
      fd.append("file", expAttachmentFile);
      const attRes = await fetch(
        `/api/expenses/${savedExpenseId}/attachment`,
        { method: "POST", body: fd }
      );
      const attJson = (await attRes.json()) as { ok: boolean; error?: string };
      if (!attRes.ok || !attJson.ok) {
        setExpSaving(false);
        await refreshState();
        setShowExpenseForm(false);
        setFeedback({
          type: "error",
          text: `Expense saved, but attachment upload failed: ${
            attJson.error ?? "Invalid file"
          }`,
        });
        return;
      }
      await refreshState();
    }

    setExpSaving(false);
    setShowExpenseForm(false);
    setRecordingTemplate(null);
    setFeedback({
      type: "success",
      text: recordingTemplate
        ? `Recorded recurring expense "${recordingTemplate.name}".`
        : editingExpenseId
        ? "Expense updated."
        : "Expense added.",
    });
  };

  const openNewIncome = () => {
    setFeedback(null);
    setEditingIncomeId(null);
    setIncDate(today);
    setIncCategory("Advance Received");
    setIncFrom("");
    setIncAmount("");
    setIncMode("Bank Transfer");
    setIncAccountId(defaultAccountIdForPaymentMode("Bank Transfer", accounts));
    setIncRef("");
    setIncNotes("");
    setShowIncomeForm(true);
  };

  const openEditIncome = (inc: OtherIncome) => {
    setFeedback(null);
    setEditingIncomeId(inc.id);
    setIncDate(inc.incomeDate);
    setIncCategory(inc.category);
    setIncFrom(inc.receivedFrom);
    setIncAmount(String(inc.amountInr));
    setIncMode(inc.paymentMode);
    setIncAccountId(inc.accountId);
    setIncRef(inc.reference);
    setIncNotes(inc.notes);
    setShowIncomeForm(true);
  };

  const handleSaveIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const amountNum = Number(incAmount);
    if (!incDate) {
      setFeedback({ type: "error", text: "Income date is required." });
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setFeedback({
        type: "error",
        text: "Income amount must be greater than zero.",
      });
      return;
    }

    const payload: Omit<OtherIncome, "id" | "createdAt"> = {
      incomeDate: incDate,
      category: incCategory,
      receivedFrom: incFrom.trim(),
      amountInr: amountNum,
      paymentMode: incMode,
      accountId:
        incAccountId || defaultAccountIdForPaymentMode(incMode, accounts),
      reference: incRef.trim(),
      notes: incNotes.trim(),
    };

    setIncSaving(true);
    const res = editingIncomeId
      ? await updateOtherIncome(editingIncomeId, payload)
      : await addOtherIncome(payload);
    setIncSaving(false);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setShowIncomeForm(false);
    setFeedback({
      type: "success",
      text: editingIncomeId ? "Other income updated." : "Other income added.",
    });
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!newCatName.trim()) {
      setFeedback({ type: "error", text: "Category name is required." });
      return;
    }
    const res = await addExpenseCategory(newCatName.trim());
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setNewCatName("");
    setFeedback({ type: "success", text: `Category "${res.data.name}" added.` });
  };

  const openNewRec = () => {
    setFeedback(null);
    setEditingRecId(null);
    setRecName("");
    setRecCategoryId(activeCategories[0]?.id ?? "");
    setRecVendor("");
    setRecAmount("");
    setRecMode("Bank Transfer");
    setRecAccountId(defaultAccountIdForPaymentMode("Bank Transfer", accounts));
    setRecFreq("Monthly");
    setRecStartDate(today);
    setRecNextDueDate(today);
    setRecEndDate("");
    setRecStatus("Active");
    setRecNotes("");
    setShowRecForm(true);
  };

  const openEditRec = (tpl: RecurringExpenseTemplate) => {
    setFeedback(null);
    setEditingRecId(tpl.id);
    setRecName(tpl.name);
    setRecCategoryId(tpl.categoryId);
    setRecVendor(tpl.vendorName);
    setRecAmount(String(tpl.amountInr));
    setRecMode(tpl.paymentMode);
    setRecAccountId(tpl.accountId);
    setRecFreq(tpl.frequency);
    setRecStartDate(tpl.startDate);
    setRecNextDueDate(tpl.nextDueDate);
    setRecEndDate(tpl.endDate ?? "");
    setRecStatus(tpl.status);
    setRecNotes(tpl.notes);
    setShowRecForm(true);
  };

  const handleSaveRec = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const amountNum = Number(recAmount);
    if (!recName.trim()) {
      setFeedback({ type: "error", text: "Template name is required." });
      return;
    }
    if (!recCategoryId) {
      setFeedback({ type: "error", text: "Category is required." });
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setFeedback({ type: "error", text: "Amount must be greater than zero." });
      return;
    }
    setRecSaving(true);
    const payload: Omit<RecurringExpenseTemplate, "id" | "createdAt"> = {
      name: recName.trim(),
      categoryId: recCategoryId,
      vendorName: recVendor.trim(),
      amountInr: amountNum,
      paymentMode: recMode,
      accountId:
        recAccountId || defaultAccountIdForPaymentMode(recMode, accounts),
      frequency: recFreq,
      startDate: recStartDate,
      nextDueDate: recNextDueDate,
      endDate: recEndDate || undefined,
      status: recStatus,
      notes: recNotes.trim(),
    };
    const res = editingRecId
      ? await updateRecurringExpense(editingRecId, payload)
      : await addRecurringExpense(payload);
    setRecSaving(false);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setShowRecForm(false);
    setFeedback({
      type: "success",
      text: editingRecId
        ? "Recurring expense updated."
        : "Recurring expense created.",
    });
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setFeedback(null);
    const res =
      pendingDelete.kind === "expense"
        ? await deleteExpense(pendingDelete.id)
        : pendingDelete.kind === "income"
        ? await deleteOtherIncome(pendingDelete.id)
        : pendingDelete.kind === "recurring"
        ? await deleteRecurringExpense(pendingDelete.id)
        : await deleteExpenseCategory(pendingDelete.id);
    setPendingDelete(null);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setFeedback({
      type: "success",
      text: `Deleted ${pendingDelete.label}.`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {t(language, "page_expenses")}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track business expenses, optional GST input details, and non-invoice
            other income.
          </p>
        </div>

        {canManage && tab === "expenses" && (
          <button
            type="button"
            onClick={openNewExpense}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Add Expense
          </button>
        )}
        {canManage && tab === "other_income" && (
          <button
            type="button"
            onClick={openNewIncome}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Add Other Income
          </button>
        )}
        {canManage && tab === "recurring" && (
          <button
            type="button"
            onClick={openNewRec}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Add Recurring Template
          </button>
        )}
      </div>

      {!canManage && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
          View-only access: only Owner or Admin can add, edit, or delete
          expenses, other income, and categories.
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

      {/* Due Recurring Expenses */}
      {dueRecurringExpenses.length > 0 && (
        <section className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Repeat className="h-4 w-4 text-amber-700" />
              <h2 className="text-sm font-semibold text-amber-950">
                Due Recurring Expenses ({dueRecurringExpenses.length})
              </h2>
            </div>
            <span className="text-xs text-amber-800">
              Confirm each cycle manually — nothing is auto-recorded.
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {dueRecurringExpenses.map((tpl) => (
              <div
                key={tpl.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-white px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">
                    {tpl.name} •{" "}
                    {formatInrFromPaise(toPaise(tpl.amountInr), {
                      showDecimals: true,
                    })}
                  </p>
                  <p className="text-xs text-slate-500">
                    {categoryMap.get(tpl.categoryId) ?? ""} • Due{" "}
                    {formatDisplayDate(tpl.nextDueDate)} ({tpl.frequency})
                  </p>
                </div>
                {canManage && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openRecordFromTemplate(tpl)}
                      className="rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Record Expense
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await skipRecurringExpenseCycle(
                          tpl.id,
                          tpl.nextDueDate
                        );
                        if (!res.ok) {
                          setFeedback({ type: "error", text: res.error });
                        } else {
                          setFeedback({
                            type: "success",
                            text: `Skipped cycle for "${tpl.name}".`,
                          });
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      title="Skip this due cycle without recording"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      Skip
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => {
            setTab("expenses");
            setCategoryFilter("all");
          }}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
            tab === "expenses"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Receipt className="h-4 w-4" />
          Expenses ({expenses.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("other_income");
            setCategoryFilter("all");
          }}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
            tab === "other_income"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <TrendingUp className="h-4 w-4" />
          Other Income ({otherIncomes.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("recurring")}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
            tab === "recurring"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Repeat className="h-4 w-4" />
          Recurring ({recurringExpenses.length})
        </button>
        {canManage && (
          <button
            type="button"
            onClick={() => setTab("categories")}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
              tab === "categories"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Tag className="h-4 w-4" />
            Expense Categories ({expenseCategories.length})
          </button>
        )}
      </div>

      {/* Filters & Summary for Expenses / Other Income */}
      {(tab === "expenses" || tab === "other_income") && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ["today", "Today"],
                  ["this_month", "This Month"],
                  ["last_month", "Last Month"],
                  ["this_year", "This Year"],
                  ["all_time", "All Time"],
                  ["custom", "Custom"],
                ] as Array<[DatePreset, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handlePresetChange(key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium border ${
                    datePreset === key
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="relative lg:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    tab === "expenses"
                      ? "Search vendor, category, reference, notes..."
                      : "Search received from, category, reference, notes..."
                  }
                  className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                <option value="all">All Categories</option>
                {tab === "expenses"
                  ? expenseCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {!c.isActive ? " (Inactive)" : ""}
                      </option>
                    ))
                  : OTHER_INCOME_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
              </select>

              <select
                value={modeFilter}
                onChange={(e) => setModeFilter(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                <option value="all">All Payment Modes</option>
                {EXPENSE_PAYMENT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setSortDesc((s) => !s)}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <ArrowUpDown className="h-4 w-4" />
                {sortDesc ? "Newest First" : "Oldest First"}
              </button>
            </div>

            {datePreset === "custom" && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <label className="text-xs font-medium text-slate-600">
                  From:
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="ml-2 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                </label>
                <label className="text-xs font-medium text-slate-600">
                  To:
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="ml-2 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Filtered Total Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                {tab === "expenses"
                  ? "Filtered Expenses Total"
                  : "Filtered Other Income Total"}
              </p>
              <p className="mt-0.5 text-sm text-slate-600">
                {tab === "expenses"
                  ? `${filteredExpenses.length} expense entr${filteredExpenses.length === 1 ? "y" : "ies"}`
                  : `${filteredIncomes.length} income entr${filteredIncomes.length === 1 ? "y" : "ies"}`}
              </p>
            </div>
            <p className="text-2xl font-bold text-slate-900">
              {formatInrFromPaise(
                tab === "expenses"
                  ? filteredExpensesTotalPaise
                  : filteredIncomesTotalPaise
              )}
            </p>
          </div>
        </div>
      )}

      {/* Expenses Table */}
      {tab === "expenses" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {filteredExpenses.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm font-medium text-slate-700">
                No expenses match the current filters.
              </p>
              {canManage && (
                <button
                  type="button"
                  onClick={openNewExpense}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                >
                  <Plus className="h-4 w-4" />
                  Add First Expense
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Vendor / Payee</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Account</th>
                    <th className="px-4 py-3">Ref / Notes</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    {canManage && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredExpenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                        {formatDisplayDate(exp.expenseDate)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-medium text-slate-900">
                        {categoryMap.get(exp.categoryId) ?? "Unknown"}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <div>{exp.vendorName || "—"}</div>
                        {exp.vendorGstin && (
                          <div className="text-xs text-slate-500">
                            GSTIN: {exp.vendorGstin}
                            {exp.gstAmountInr > 0
                              ? ` • GST ₹${exp.gstAmountInr.toFixed(2)}`
                              : ""}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {exp.paymentMode}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-700">
                        {accountMap.get(exp.accountId) ?? "Cash in Hand"}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">
                        <div className="truncate">
                          {[exp.reference, exp.notes]
                            .filter(Boolean)
                            .join(" • ") || "—"}
                        </div>
                        {exp.attachmentFilename && (
                          <a
                            href={`/api/expenses/${exp.id}/attachment`}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline"
                          >
                            <Paperclip className="h-3 w-3" />
                            {exp.attachmentFilename}
                          </a>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right font-semibold text-slate-900">
                        {formatInrFromPaise(toPaise(exp.amountInr))}
                      </td>
                      {canManage && (
                        <td className="px-4 py-3 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditExpense(exp)}
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                              title="Edit expense"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPendingDelete({
                                  kind: "expense",
                                  id: exp.id,
                                  label: `expense ₹${exp.amountInr} (${
                                    categoryMap.get(exp.categoryId) ?? ""
                                  })`,
                                })
                              }
                              className="rounded p-1.5 text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                              title="Delete expense"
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
        </div>
      )}

      {/* Other Income Table */}
      {tab === "other_income" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {filteredIncomes.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm font-medium text-slate-700">
                No other income entries match the current filters.
              </p>
              {canManage && (
                <button
                  type="button"
                  onClick={openNewIncome}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                >
                  <Plus className="h-4 w-4" />
                  Add Other Income
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Source / Category</th>
                    <th className="px-4 py-3">Received From</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Account</th>
                    <th className="px-4 py-3">Ref / Notes</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    {canManage && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredIncomes.map((inc) => (
                    <tr key={inc.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                        {formatDisplayDate(inc.incomeDate)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-medium text-slate-900">
                        {inc.category}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {inc.receivedFrom || "—"}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {inc.paymentMode}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-700">
                        {accountMap.get(inc.accountId) ?? "Cash in Hand"}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 max-w-xs truncate">
                        {[inc.reference, inc.notes].filter(Boolean).join(" • ") ||
                          "—"}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right font-semibold text-emerald-700">
                        {formatInrFromPaise(toPaise(inc.amountInr))}
                      </td>
                      {canManage && (
                        <td className="px-4 py-3 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditIncome(inc)}
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                              title="Edit other income"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPendingDelete({
                                  kind: "income",
                                  id: inc.id,
                                  label: `other income ₹${inc.amountInr} (${inc.category})`,
                                })
                              }
                              className="rounded p-1.5 text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                              title="Delete other income"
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
        </div>
      )}

      {/* Recurring Expenses Tab */}
      {tab === "recurring" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {recurringExpenses.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm font-medium text-slate-700">
                No recurring expense templates yet.
              </p>
              {canManage && (
                <button
                  type="button"
                  onClick={openNewRec}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                >
                  <Plus className="h-4 w-4" />
                  Add Recurring Template
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Template</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Frequency</th>
                    <th className="px-4 py-3">Next Due</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    {canManage && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recurringExpenses.map((tpl) => (
                    <tr key={tpl.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {tpl.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {tpl.vendorName || "—"} •{" "}
                          {accountMap.get(tpl.accountId) ?? "Cash in Hand"}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {categoryMap.get(tpl.categoryId) ?? "Unknown"}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {tpl.frequency}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {formatDisplayDate(tpl.nextDueDate)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium border ${
                            tpl.status === "Active"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          }`}
                        >
                          {tpl.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        {formatInrFromPaise(toPaise(tpl.amountInr))}
                      </td>
                      {canManage && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {tpl.status === "Active" && (
                              <button
                                type="button"
                                onClick={() => openRecordFromTemplate(tpl)}
                                className="rounded bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                              >
                                Record
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditRec(tpl)}
                              className="rounded p-1 text-slate-500 hover:bg-slate-100"
                              title="Edit template"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPendingDelete({
                                  kind: "recurring",
                                  id: tpl.id,
                                  label: `recurring template "${tpl.name}"`,
                                })
                              }
                              className="rounded p-1 text-rose-500 hover:bg-rose-50"
                              title="Delete template"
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
        </div>
      )}

      {/* Categories Tab (Owner/Admin) */}
      {tab === "categories" && canManage && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddCategory}
            className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="New category name (e.g. Courier & Packaging)"
              className="flex-1 min-w-[220px] rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              Add Category
            </button>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Category Name</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expenseCategories.map((cat) => (
                  <tr key={cat.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {editingCatId === cat.id ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editingCatName}
                            onChange={(e) => setEditingCatName(e.target.value)}
                            className="rounded border border-slate-300 px-2.5 py-1 text-sm"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await updateExpenseCategory(cat.id, {
                                name: editingCatName,
                              });
                              if (!res.ok) {
                                setFeedback({ type: "error", text: res.error });
                              } else {
                                setEditingCatId(null);
                                setFeedback({
                                  type: "success",
                                  text: `Renamed category to "${res.data.name}".`,
                                });
                              }
                            }}
                            className="rounded bg-emerald-600 p-1 text-white hover:bg-emerald-700"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCatId(null)}
                            className="rounded bg-slate-100 p-1 text-slate-600 hover:bg-slate-200"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        cat.name
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium border ${
                          cat.isActive
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                        }`}
                      >
                        {cat.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCatId(cat.id);
                            setEditingCatName(cat.name);
                          }}
                          className="text-xs font-medium text-slate-600 hover:text-slate-900"
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await updateExpenseCategory(cat.id, {
                              isActive: !cat.isActive,
                            });
                            if (!res.ok) {
                              setFeedback({ type: "error", text: res.error });
                            }
                          }}
                          className="text-xs font-medium text-emerald-700 hover:text-emerald-900"
                        >
                          {cat.isActive ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({
                              kind: "category",
                              id: cat.id,
                              label: `category "${cat.name}"`,
                            })
                          }
                          className="text-xs font-medium text-rose-600 hover:text-rose-800"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Expense Modal */}
      {showExpenseForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingExpenseId ? "Edit Expense" : "Add Expense"}
              </h2>
              <button
                type="button"
                onClick={() => setShowExpenseForm(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Category *
                  </label>
                  <select
                    required
                    value={expCategoryId}
                    onChange={(e) => setExpCategoryId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">Select category…</option>
                    {expenseCategories
                      .filter((c) => c.isActive || c.id === expCategoryId)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                          {!c.isActive ? " (Inactive)" : ""}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Vendor / Payee
                  </label>
                  <input
                    type="text"
                    value={expVendor}
                    onChange={(e) => setExpVendor(e.target.value)}
                    placeholder="e.g. JioFiber, Landlord"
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
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    placeholder="0.00"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Payment Mode *
                  </label>
                  <select
                    value={expMode}
                    onChange={(e) => {
                      const nextMode = e.target.value as ExpensePaymentMode;
                      setExpMode(nextMode);
                      setExpAccountId(
                        defaultAccountIdForPaymentMode(nextMode, accounts)
                      );
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {EXPENSE_PAYMENT_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Paid From Account *
                  </label>
                  <select
                    value={
                      expAccountId ||
                      defaultAccountIdForPaymentMode(expMode, accounts)
                    }
                    onChange={(e) => setExpAccountId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {accounts
                      .filter((a) => a.isActive || a.id === expAccountId)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.type})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Reference / Transaction ID
                </label>
                <input
                  type="text"
                  value={expRef}
                  onChange={(e) => setExpRef(e.target.value)}
                  placeholder="Optional UTR / receipt no."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={expNotes}
                  onChange={(e) => setExpNotes(e.target.value)}
                  placeholder="Optional details..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={expShowGst}
                    onChange={(e) => setExpShowGst(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  Include optional GST details (for future input-credit records)
                </label>
                {expShowGst && (
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs text-slate-600">
                        Vendor GSTIN
                      </label>
                      <input
                        type="text"
                        value={expVendorGstin}
                        onChange={(e) => setExpVendorGstin(e.target.value)}
                        placeholder="Optional"
                        className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs uppercase"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600">
                        GST Rate (%)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={expGstRate}
                        onChange={(e) => setExpGstRate(e.target.value)}
                        className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600">
                        GST Amount (₹)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={expGstAmount}
                        onChange={(e) => setExpGstAmount(e.target.value)}
                        className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Bill / Receipt Attachment */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                <label className="block text-xs font-medium text-slate-700">
                  Bill / Receipt Attachment (JPG, PNG, or PDF — max 10 MB)
                </label>
                {editingExpenseId && expExistingAttachment && (
                  <div className="flex items-center justify-between rounded border border-slate-200 bg-white px-3 py-1.5 text-xs">
                    <a
                      href={`/api/expenses/${editingExpenseId}/attachment`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 font-medium text-blue-600 hover:underline truncate"
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      {expExistingAttachment}
                    </a>
                    <button
                      type="button"
                      onClick={async () => {
                        const delRes = await fetch(
                          `/api/expenses/${editingExpenseId}/attachment`,
                          { method: "DELETE" }
                        );
                        if (delRes.ok) {
                          setExpExistingAttachment("");
                          await refreshState();
                        }
                      }}
                      className="text-rose-600 hover:underline shrink-0 ml-2"
                    >
                      Remove
                    </button>
                  </div>
                )}
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                  onChange={(e) =>
                    setExpAttachmentFile(e.target.files?.[0] ?? null)
                  }
                  className="block w-full text-xs text-slate-600 file:mr-3 file:rounded file:border-0 file:bg-emerald-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-emerald-700 hover:file:bg-emerald-100"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowExpenseForm(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={expSaving}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {expSaving
                    ? "Saving…"
                    : editingExpenseId
                    ? "Save Changes"
                    : "Save Expense"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Recurring Expense Template Modal */}
      {showRecForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingRecId
                  ? "Edit Recurring Expense"
                  : "Add Recurring Expense Template"}
              </h2>
              <button
                type="button"
                onClick={() => setShowRecForm(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveRec} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Template Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={recName}
                    onChange={(e) => setRecName(e.target.value)}
                    placeholder="e.g. Office Rent, JioFiber"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Category *
                  </label>
                  <select
                    required
                    value={recCategoryId}
                    onChange={(e) => setRecCategoryId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {expenseCategories
                      .filter((c) => c.isActive || c.id === recCategoryId)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Vendor / Payee
                  </label>
                  <input
                    type="text"
                    value={recVendor}
                    onChange={(e) => setRecVendor(e.target.value)}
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
                    value={recAmount}
                    onChange={(e) => setRecAmount(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Frequency *
                  </label>
                  <select
                    value={recFreq}
                    onChange={(e) =>
                      setRecFreq(e.target.value as RecurringExpenseFrequency)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {(["Weekly", "Monthly", "Quarterly", "Yearly"] as const).map(
                      (f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Mode *
                  </label>
                  <select
                    value={recMode}
                    onChange={(e) => {
                      const nextMode = e.target.value as ExpensePaymentMode;
                      setRecMode(nextMode);
                      setRecAccountId(
                        defaultAccountIdForPaymentMode(nextMode, accounts)
                      );
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {EXPENSE_PAYMENT_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Account *
                  </label>
                  <select
                    value={
                      recAccountId ||
                      defaultAccountIdForPaymentMode(recMode, accounts)
                    }
                    onChange={(e) => setRecAccountId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {accounts
                      .filter((a) => a.isActive || a.id === recAccountId)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={recStartDate}
                    onChange={(e) => setRecStartDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Next Due Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={recNextDueDate}
                    onChange={(e) => setRecNextDueDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    End Date (optional)
                  </label>
                  <input
                    type="date"
                    value={recEndDate}
                    onChange={(e) => setRecEndDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Status
                  </label>
                  <select
                    value={recStatus}
                    onChange={(e) =>
                      setRecStatus(e.target.value as RecurringStatus)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Active">Active</option>
                    <option value="Paused">Paused</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Notes
                  </label>
                  <input
                    type="text"
                    value={recNotes}
                    onChange={(e) => setRecNotes(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRecForm(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={recSaving}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {recSaving ? "Saving…" : "Save Template"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Other Income Modal */}
      {showIncomeForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingIncomeId ? "Edit Other Income" : "Add Other Income"}
              </h2>
              <button
                type="button"
                onClick={() => setShowIncomeForm(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveIncome} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={incDate}
                    onChange={(e) => setIncDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Source / Category *
                  </label>
                  <select
                    value={incCategory}
                    onChange={(e) =>
                      setIncCategory(e.target.value as OtherIncomeCategory)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {OTHER_INCOME_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Received From
                  </label>
                  <input
                    type="text"
                    value={incFrom}
                    onChange={(e) => setIncFrom(e.target.value)}
                    placeholder="e.g. Client / Bank"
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
                    value={incAmount}
                    onChange={(e) => setIncAmount(e.target.value)}
                    placeholder="0.00"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Payment Mode *
                  </label>
                  <select
                    value={incMode}
                    onChange={(e) => {
                      const nextMode = e.target.value as ExpensePaymentMode;
                      setIncMode(nextMode);
                      setIncAccountId(
                        defaultAccountIdForPaymentMode(nextMode, accounts)
                      );
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {EXPENSE_PAYMENT_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Deposit To Account *
                  </label>
                  <select
                    value={
                      incAccountId ||
                      defaultAccountIdForPaymentMode(incMode, accounts)
                    }
                    onChange={(e) => setIncAccountId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {accounts
                      .filter((a) => a.isActive || a.id === incAccountId)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.type})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Reference
                </label>
                <input
                  type="text"
                  value={incRef}
                  onChange={(e) => setIncRef(e.target.value)}
                  placeholder="Optional reference"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={incNotes}
                  onChange={(e) => setIncNotes(e.target.value)}
                  placeholder="Optional details..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {/* Bill / Receipt Attachment */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                <label className="block text-xs font-medium text-slate-700">
                  Bill / Receipt Attachment (JPG, PNG, or PDF — max 10 MB)
                </label>
                {editingExpenseId && expExistingAttachment && (
                  <div className="flex items-center justify-between rounded border border-slate-200 bg-white px-3 py-1.5 text-xs">
                    <a
                      href={`/api/expenses/${editingExpenseId}/attachment`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 font-medium text-blue-600 hover:underline truncate"
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      {expExistingAttachment}
                    </a>
                    <button
                      type="button"
                      onClick={async () => {
                        const delRes = await fetch(
                          `/api/expenses/${editingExpenseId}/attachment`,
                          { method: "DELETE" }
                        );
                        if (delRes.ok) {
                          setExpExistingAttachment("");
                          await refreshState();
                        }
                      }}
                      className="text-rose-600 hover:underline shrink-0 ml-2"
                    >
                      Remove
                    </button>
                  </div>
                )}
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                  onChange={(e) =>
                    setExpAttachmentFile(e.target.files?.[0] ?? null)
                  }
                  className="block w-full text-xs text-slate-600 file:mr-3 file:rounded file:border-0 file:bg-emerald-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-emerald-700 hover:file:bg-emerald-100"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowIncomeForm(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={incSaving}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {incSaving
                    ? "Saving…"
                    : editingIncomeId
                    ? "Save Changes"
                    : "Save Income"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              Confirm Delete
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to delete {pendingDelete.label}? This action
              cannot be undone.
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
