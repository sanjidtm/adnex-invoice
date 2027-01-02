"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { GST_SLABS } from "@/data/demo-data";
import {
  calculateInvoiceTotals,
  computeInvoiceFinancials,
  formatDisplayDate,
  formatInrFromPaise,
  getTodayIso,
  toPaise,
} from "@/lib/gst";
import { downloadCsv, downloadXlsx } from "@/lib/exports";
import { PaymentMode } from "@/types/invoice";

type PeriodPreset =
  | "current_month"
  | "last_month"
  | "this_quarter"
  | "this_fy"
  | "last_fy"
  | "all_time"
  | "custom";

function getMonthBounds(ym: string): { from: string; to: string } {
  const [yStr, mStr] = ym.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    from: `${yStr}-${mStr}-01`,
    to: `${yStr}-${mStr}-${String(lastDay).padStart(2, "0")}`,
  };
}

function getPresetBounds(
  preset: Exclude<PeriodPreset, "custom">,
  todayIso: string
): { from: string; to: string } {
  if (preset === "all_time") return { from: "", to: "" };
  const [yStr, mStr] = todayIso.split("-");
  const y = Number(yStr);
  const m = Number(mStr); // 1..12

  if (preset === "current_month") {
    return getMonthBounds(`${yStr}-${mStr}`);
  }
  if (preset === "last_month") {
    const d = new Date(y, m - 2, 1);
    const ly = d.getFullYear();
    const lm = String(d.getMonth() + 1).padStart(2, "0");
    return getMonthBounds(`${ly}-${lm}`);
  }
  if (preset === "this_quarter") {
    const qStartMonth = Math.floor((m - 1) / 3) * 3 + 1;
    const qEndMonth = qStartMonth + 2;
    const lastDay = new Date(y, qEndMonth, 0).getDate();
    return {
      from: `${y}-${String(qStartMonth).padStart(2, "0")}-01`,
      to: `${y}-${String(qEndMonth).padStart(2, "0")}-${String(lastDay).padStart(
        2,
        "0"
      )}`,
    };
  }
  // Indian Financial Year: April (4) to March (3)
  const fyStartYear = m >= 4 ? y : y - 1;
  if (preset === "this_fy") {
    return { from: `${fyStartYear}-04-01`, to: `${fyStartYear + 1}-03-31` };
  }
  // last_fy
  return { from: `${fyStartYear - 1}-04-01`, to: `${fyStartYear}-03-31` };
}

export default function ReportsPage() {
  const {
    currentUser,
    businessProfile,
    customers,
    invoices,
    creditNotes,
    payments,
    expenseCategories,
    expenses,
    otherIncomes,
  } = useDemoStore();

  const today = getTodayIso();
  const currentYm = today.slice(0, 7);
  const currentBounds = getMonthBounds(currentYm);

  const [preset, setPreset] = useState<PeriodPreset>("current_month");
  const [fromDate, setFromDate] = useState<string>(currentBounds.from);
  const [toDate, setToDate] = useState<string>(currentBounds.to);
  const [gstrMonth, setGstrMonth] = useState<string>(currentYm);

  const handlePresetChange = (next: PeriodPreset) => {
    setPreset(next);
    if (next !== "custom") {
      const bounds = getPresetBounds(next, today);
      setFromDate(bounds.from);
      setToDate(bounds.to);
    }
  };

  // Sent+ invoices in selected period
  const activeInvoicesInPeriod = useMemo(() => {
    return invoices
      .filter((inv) => inv.status !== "Draft")
      .filter((inv) => {
        if (fromDate && inv.invoiceDate < fromDate) return false;
        if (toDate && inv.invoiceDate > toDate) return false;
        return true;
      })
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
      });
  }, [
    invoices,
    customers,
    businessProfile.state,
    creditNotes,
    payments,
    fromDate,
    toDate,
  ]);

  // Sales Summary (reconciles with Dashboard for All Time)
  const salesSummary = useMemo(() => {
    const totalInvoicedPaise = activeInvoicesInPeriod.reduce(
      (sum, entry) => sum + entry.financials.totals.grandTotalPaise,
      0
    );
    const totalCreditsPaise = activeInvoicesInPeriod.reduce(
      (sum, entry) => sum + entry.financials.issuedCreditsPaise,
      0
    );
    const totalReceivedPaise = activeInvoicesInPeriod.reduce(
      (sum, entry) => sum + entry.financials.paymentsReceivedPaise,
      0
    );
    const totalDuePaise = activeInvoicesInPeriod.reduce(
      (sum, entry) => sum + entry.financials.balanceDuePaise,
      0
    );
    return {
      totalInvoicedPaise,
      totalCreditsPaise,
      totalReceivedPaise,
      totalDuePaise,
      reconciles:
        totalInvoicedPaise - totalCreditsPaise - totalReceivedPaise ===
        totalDuePaise,
    };
  }, [activeInvoicesInPeriod]);

  // Tax Summary grouped by GST slab
  const taxBySlab = useMemo(() => {
    const map = new Map<
      number,
      {
        slab: number;
        taxablePaise: number;
        cgstPaise: number;
        sgstPaise: number;
        igstPaise: number;
        totalTaxPaise: number;
      }
    >();
    for (const s of GST_SLABS) {
      map.set(s, {
        slab: s,
        taxablePaise: 0,
        cgstPaise: 0,
        sgstPaise: 0,
        igstPaise: 0,
        totalTaxPaise: 0,
      });
    }
    for (const { financials } of activeInvoicesInPeriod) {
      for (const line of financials.totals.lines) {
        const bucket = map.get(line.gstSlab) ?? {
          slab: line.gstSlab,
          taxablePaise: 0,
          cgstPaise: 0,
          sgstPaise: 0,
          igstPaise: 0,
          totalTaxPaise: 0,
        };
        bucket.taxablePaise += line.taxablePaise;
        bucket.cgstPaise += line.cgstPaise;
        bucket.sgstPaise += line.sgstPaise;
        bucket.igstPaise += line.igstPaise;
        bucket.totalTaxPaise += line.taxPaise;
        map.set(line.gstSlab, bucket);
      }
    }
    return Array.from(map.values());
  }, [activeInvoicesInPeriod]);

  const taxTotals = useMemo(() => {
    return taxBySlab.reduce(
      (acc, row) => ({
        taxablePaise: acc.taxablePaise + row.taxablePaise,
        cgstPaise: acc.cgstPaise + row.cgstPaise,
        sgstPaise: acc.sgstPaise + row.sgstPaise,
        igstPaise: acc.igstPaise + row.igstPaise,
        totalTaxPaise: acc.totalTaxPaise + row.totalTaxPaise,
      }),
      {
        taxablePaise: 0,
        cgstPaise: 0,
        sgstPaise: 0,
        igstPaise: 0,
        totalTaxPaise: 0,
      }
    );
  }, [taxBySlab]);

  // Receivables Ageing (all open sent+ invoices in period)
  const ageingBuckets = useMemo(() => {
    const buckets = {
      notDue: 0,
      days1to30: 0,
      days31to60: 0,
      days60Plus: 0,
    };
    for (const { financials } of activeInvoicesInPeriod) {
      if (financials.balanceDuePaise <= 0) continue;
      const d = financials.daysOverdue;
      if (d <= 0) buckets.notDue += financials.balanceDuePaise;
      else if (d <= 30) buckets.days1to30 += financials.balanceDuePaise;
      else if (d <= 60) buckets.days31to60 += financials.balanceDuePaise;
      else buckets.days60Plus += financials.balanceDuePaise;
    }
    return buckets;
  }, [activeInvoicesInPeriod]);

  // Payments in selected period
  const paymentsInPeriod = useMemo(() => {
    return payments.filter((p) => {
      if (fromDate && p.paymentDate < fromDate) return false;
      if (toDate && p.paymentDate > toDate) return false;
      return true;
    });
  }, [payments, fromDate, toDate]);

  const paymentsByMode = useMemo(() => {
    const modes: PaymentMode[] = ["Cash", "UPI", "Bank Transfer", "Cheque"];
    return modes.map((mode) => {
      const totalPaise = paymentsInPeriod
        .filter((p) => p.mode === mode)
        .reduce((sum, p) => sum + Math.round(p.amountInr * 100), 0);
      return { mode, totalPaise };
    });
  }, [paymentsInPeriod]);

  // Top Customers & Top Items
  const topCustomers = useMemo(() => {
    const map = new Map<
      string,
      { name: string; businessName: string; totalPaise: number; count: number }
    >();
    for (const { invoice, customer, financials } of activeInvoicesInPeriod) {
      const existing = map.get(invoice.customerId) ?? {
        name: customer?.name ?? "—",
        businessName: customer?.businessName ?? "Unknown",
        totalPaise: 0,
        count: 0,
      };
      existing.totalPaise += financials.totals.grandTotalPaise;
      existing.count += 1;
      map.set(invoice.customerId, existing);
    }
    return Array.from(map.values())
      .sort((a, b) => b.totalPaise - a.totalPaise)
      .slice(0, 5);
  }, [activeInvoicesInPeriod]);

  const topItems = useMemo(() => {
    const map = new Map<
      string,
      { description: string; hsnSac: string; totalPaise: number; qty: number }
    >();
    for (const { financials } of activeInvoicesInPeriod) {
      for (const line of financials.totals.lines) {
        const key = `${line.description}||${line.hsnSac}`;
        const existing = map.get(key) ?? {
          description: line.description,
          hsnSac: line.hsnSac,
          totalPaise: 0,
          qty: 0,
        };
        existing.totalPaise += line.lineTotalPaise;
        existing.qty += line.quantity;
        map.set(key, existing);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.totalPaise - a.totalPaise)
      .slice(0, 5);
  }, [activeInvoicesInPeriod]);

  // Expenses & Other Income in selected period
  const expenseCategoryMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of expenseCategories) {
      map.set(c.id, c.name);
    }
    return map;
  }, [expenseCategories]);

  const expensesInPeriod = useMemo(() => {
    return expenses.filter((e) => {
      if (fromDate && e.expenseDate < fromDate) return false;
      if (toDate && e.expenseDate > toDate) return false;
      return true;
    });
  }, [expenses, fromDate, toDate]);

  const expensesTotalPaise = useMemo(
    () => expensesInPeriod.reduce((sum, e) => sum + toPaise(e.amountInr), 0),
    [expensesInPeriod]
  );

  const expensesByCategory = useMemo(() => {
    const map = new Map<
      string,
      { categoryId: string; name: string; count: number; totalPaise: number }
    >();
    for (const e of expensesInPeriod) {
      const name = expenseCategoryMap.get(e.categoryId) ?? "Unknown";
      const existing = map.get(e.categoryId) ?? {
        categoryId: e.categoryId,
        name,
        count: 0,
        totalPaise: 0,
      };
      existing.count += 1;
      existing.totalPaise += toPaise(e.amountInr);
      map.set(e.categoryId, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.totalPaise - a.totalPaise);
  }, [expensesInPeriod, expenseCategoryMap]);

  const expensesByMode = useMemo(() => {
    const modes = [
      "Cash",
      "UPI",
      "Bank Transfer",
      "Card",
      "Cheque",
      "Other",
    ] as const;
    return modes.map((mode) => ({
      mode,
      totalPaise: expensesInPeriod
        .filter((e) => e.paymentMode === mode)
        .reduce((sum, e) => sum + toPaise(e.amountInr), 0),
    }));
  }, [expensesInPeriod]);

  const otherIncomesInPeriod = useMemo(() => {
    return otherIncomes.filter((inc) => {
      if (fromDate && inc.incomeDate < fromDate) return false;
      if (toDate && inc.incomeDate > toDate) return false;
      return true;
    });
  }, [otherIncomes, fromDate, toDate]);

  const otherIncomesTotalPaise = useMemo(
    () =>
      otherIncomesInPeriod.reduce(
        (sum, inc) => sum + toPaise(inc.amountInr),
        0
      ),
    [otherIncomesInPeriod]
  );

  // GST Input Credit (Purchases) in selected period
  const gstInputCredit = useMemo(() => {
    const eligible = expensesInPeriod.filter(
      (e) => e.vendorGstin.trim() !== "" && e.gstAmountInr > 0
    );
    const excludedCount = expensesInPeriod.length - eligible.length;

    const byVendorMap = new Map<
      string,
      {
        vendorGstin: string;
        vendorName: string;
        count: number;
        taxablePaise: number;
        gstPaise: number;
        totalPaise: number;
      }
    >();
    const byRateMap = new Map<
      number,
      {
        gstRate: number;
        count: number;
        taxablePaise: number;
        gstPaise: number;
        totalPaise: number;
      }
    >();

    let totalTaxablePaise = 0;
    let totalGstPaise = 0;
    let totalAmountPaise = 0;

    for (const e of eligible) {
      const totalP = toPaise(e.amountInr);
      const gstP = toPaise(e.gstAmountInr);
      const taxableP = Math.max(0, totalP - gstP);
      totalTaxablePaise += taxableP;
      totalGstPaise += gstP;
      totalAmountPaise += totalP;

      const gstin = e.vendorGstin.trim().toUpperCase();
      const vKey = `${gstin}||${e.vendorName || "Unnamed Vendor"}`;
      const vEntry = byVendorMap.get(vKey) ?? {
        vendorGstin: gstin,
        vendorName: e.vendorName || "Unnamed Vendor",
        count: 0,
        taxablePaise: 0,
        gstPaise: 0,
        totalPaise: 0,
      };
      vEntry.count += 1;
      vEntry.taxablePaise += taxableP;
      vEntry.gstPaise += gstP;
      vEntry.totalPaise += totalP;
      byVendorMap.set(vKey, vEntry);

      const rate = Number(e.gstRate ?? 0);
      const rEntry = byRateMap.get(rate) ?? {
        gstRate: rate,
        count: 0,
        taxablePaise: 0,
        gstPaise: 0,
        totalPaise: 0,
      };
      rEntry.count += 1;
      rEntry.taxablePaise += taxableP;
      rEntry.gstPaise += gstP;
      rEntry.totalPaise += totalP;
      byRateMap.set(rate, rEntry);
    }

    return {
      eligibleCount: eligible.length,
      excludedCount,
      byVendor: Array.from(byVendorMap.values()).sort(
        (a, b) => b.gstPaise - a.gstPaise
      ),
      byRate: Array.from(byRateMap.values()).sort(
        (a, b) => a.gstRate - b.gstRate
      ),
      totalTaxablePaise,
      totalGstPaise,
      totalAmountPaise,
    };
  }, [expensesInPeriod]);

  // Profit & Loss + Cash-Flow Summary
  const plSummary = useMemo(() => {
    const invoiceGrossPaise = activeInvoicesInPeriod.reduce(
      (sum, entry) => sum + entry.financials.totals.grandTotalPaise,
      0
    );
    const issuedCreditNotesPaise = creditNotes
      .filter((cn) => {
        if (cn.status !== "Issued") return false;
        if (fromDate && cn.creditDate < fromDate) return false;
        if (toDate && cn.creditDate > toDate) return false;
        return true;
      })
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

    const invoiceIncomeNetPaise = invoiceGrossPaise - issuedCreditNotesPaise;
    const totalIncomePaise = invoiceIncomeNetPaise + otherIncomesTotalPaise;
    const netProfitLossPaise = totalIncomePaise - expensesTotalPaise;

    // Cash-Flow Summary (actual money in vs out in period)
    const invoicePaymentsCashInPaise = payments
      .filter((p) => {
        if (fromDate && p.paymentDate < fromDate) return false;
        if (toDate && p.paymentDate > toDate) return false;
        return true;
      })
      .reduce((sum, p) => sum + toPaise(p.amountInr), 0);
    const cashInPaise = invoicePaymentsCashInPaise + otherIncomesTotalPaise;
    const cashOutPaise = expensesTotalPaise;
    const netCashFlowPaise = cashInPaise - cashOutPaise;

    return {
      invoiceGrossPaise,
      issuedCreditNotesPaise,
      invoiceIncomeNetPaise,
      otherIncomesTotalPaise,
      totalIncomePaise,
      expensesTotalPaise,
      netProfitLossPaise,
      invoicePaymentsCashInPaise,
      cashInPaise,
      cashOutPaise,
      netCashFlowPaise,
    };
  }, [
    activeInvoicesInPeriod,
    creditNotes,
    invoices,
    customers,
    businessProfile.state,
    fromDate,
    toDate,
    otherIncomesTotalPaise,
    expensesTotalPaise,
    payments,
  ]);

  // Last 12 Months P&L breakdown
  const last12MonthsPl = useMemo(() => {
    const [yStr, mStr] = currentYm.split("-");
    const y = Number(yStr);
    const m = Number(mStr);
    const months: Array<{
      ym: string;
      label: string;
      incomePaise: number;
      expensePaise: number;
      netPaise: number;
    }> = [];

    for (let offset = 11; offset >= 0; offset -= 1) {
      const d = new Date(y, m - 1 - offset, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
        2,
        "0"
      )}`;
      const label = d.toLocaleDateString("en-IN", {
        month: "short",
        year: "2-digit",
      });

      const invGross = invoices
        .filter((inv) => inv.status !== "Draft" && inv.invoiceDate.startsWith(ym))
        .reduce((sum, inv) => {
          const cust = customers.find((c) => c.id === inv.customerId);
          const totals = calculateInvoiceTotals({
            lines: inv.lines,
            taxType: inv.taxType,
            businessState: businessProfile.state,
            customerState: cust?.state ?? businessProfile.state,
          });
          return sum + totals.grandTotalPaise;
        }, 0);

      const cnOut = creditNotes
        .filter((cn) => cn.status === "Issued" && cn.creditDate.startsWith(ym))
        .reduce((sum, cn) => {
          const origInv = invoices.find((i) => i.id === cn.invoiceId);
          const cust = origInv
            ? customers.find((c) => c.id === origInv.customerId)
            : undefined;
          const totals = calculateInvoiceTotals({
            lines: cn.lines,
            taxType: cn.taxType,
            businessState: businessProfile.state,
            customerState: cust?.state ?? businessProfile.state,
          });
          return sum + totals.grandTotalPaise;
        }, 0);

      const otherInc = otherIncomes
        .filter((o) => o.incomeDate.startsWith(ym))
        .reduce((sum, o) => sum + toPaise(o.amountInr), 0);

      const exp = expenses
        .filter((e) => e.expenseDate.startsWith(ym))
        .reduce((sum, e) => sum + toPaise(e.amountInr), 0);

      const incomePaise = invGross - cnOut + otherInc;
      months.push({
        ym,
        label,
        incomePaise,
        expensePaise: exp,
        netPaise: incomePaise - exp,
      });
    }
    return months;
  }, [
    currentYm,
    invoices,
    creditNotes,
    customers,
    businessProfile.state,
    otherIncomes,
    expenses,
  ]);

  // Export Handlers
  const periodLabel =
    preset === "all_time"
      ? "all-time"
      : `${fromDate || "start"}_to_${toDate || "end"}`;

  const handleExportProfitLoss = (fmt: "csv" | "xlsx") => {
    const headers = ["Section", "Line Item", "Amount (INR)"];
    const rows: Array<Array<string | number>> = [
      [
        "Income (Accrual)",
        "Invoice Income (Sent+ net of Issued Credit Notes)",
        (plSummary.invoiceIncomeNetPaise / 100).toFixed(2),
      ],
      [
        "Income (Accrual)",
        "Other Income",
        (plSummary.otherIncomesTotalPaise / 100).toFixed(2),
      ],
      [
        "Income (Accrual)",
        "Total Income",
        (plSummary.totalIncomePaise / 100).toFixed(2),
      ],
      ...expensesByCategory.map((c) => [
        "Expenses",
        c.name,
        (c.totalPaise / 100).toFixed(2),
      ]),
      [
        "Expenses",
        "Total Expenses",
        (plSummary.expensesTotalPaise / 100).toFixed(2),
      ],
      [
        "Profit & Loss",
        plSummary.netProfitLossPaise >= 0 ? "Net Profit" : "Net Loss",
        (plSummary.netProfitLossPaise / 100).toFixed(2),
      ],
      [
        "Cash Flow",
        "Money Received (Invoice Payments + Other Income)",
        (plSummary.cashInPaise / 100).toFixed(2),
      ],
      [
        "Cash Flow",
        "Money Paid Out (Expenses)",
        (plSummary.cashOutPaise / 100).toFixed(2),
      ],
      [
        "Cash Flow",
        "Net Cash Flow",
        (plSummary.netCashFlowPaise / 100).toFixed(2),
      ],
    ];
    if (fmt === "csv") {
      downloadCsv(`adnex-profit-loss-${periodLabel}.csv`, headers, rows);
    } else {
      downloadXlsx(
        `adnex-profit-loss-${periodLabel}.xlsx`,
        "Profit & Loss",
        headers,
        rows
      );
    }
  };

  const handleExportGstInputCredit = (fmt: "csv" | "xlsx") => {
    const headers = [
      "Group",
      "Vendor GSTIN / Rate",
      "Vendor Name",
      "Bills",
      "Taxable Value (INR)",
      "GST Amount (INR)",
      "Total (INR)",
    ];
    const rows: Array<Array<string | number>> = [
      ...gstInputCredit.byVendor.map((v) => [
        "By Vendor",
        v.vendorGstin,
        v.vendorName,
        v.count,
        (v.taxablePaise / 100).toFixed(2),
        (v.gstPaise / 100).toFixed(2),
        (v.totalPaise / 100).toFixed(2),
      ]),
      ...gstInputCredit.byRate.map((r) => [
        "By GST Rate",
        `${r.gstRate}%`,
        "—",
        r.count,
        (r.taxablePaise / 100).toFixed(2),
        (r.gstPaise / 100).toFixed(2),
        (r.totalPaise / 100).toFixed(2),
      ]),
      [
        "TOTAL",
        "",
        "",
        gstInputCredit.eligibleCount,
        (gstInputCredit.totalTaxablePaise / 100).toFixed(2),
        (gstInputCredit.totalGstPaise / 100).toFixed(2),
        (gstInputCredit.totalAmountPaise / 100).toFixed(2),
      ],
    ];
    if (fmt === "csv") {
      downloadCsv(`adnex-gst-input-credit-${periodLabel}.csv`, headers, rows);
    } else {
      downloadXlsx(
        `adnex-gst-input-credit-${periodLabel}.xlsx`,
        "GST Input Credit",
        headers,
        rows
      );
    }
  };

  const handleExportExpenses = (fmt: "csv" | "xlsx") => {
    const headers = [
      "Date",
      "Category",
      "Vendor / Payee",
      "Payment Mode",
      "Reference",
      "Notes",
      "Vendor GSTIN",
      "GST Rate (%)",
      "GST Amount (INR)",
      "Amount (INR)",
    ];
    const rows = expensesInPeriod.map((e) => [
      e.expenseDate,
      expenseCategoryMap.get(e.categoryId) ?? "Unknown",
      e.vendorName,
      e.paymentMode,
      e.reference,
      e.notes,
      e.vendorGstin,
      e.gstRate,
      e.gstAmountInr.toFixed(2),
      e.amountInr.toFixed(2),
    ]);
    rows.push([
      "TOTAL",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      (expensesTotalPaise / 100).toFixed(2),
    ]);
    if (fmt === "csv") {
      downloadCsv(`adnex-expenses-${periodLabel}.csv`, headers, rows);
    } else {
      downloadXlsx(
        `adnex-expenses-${periodLabel}.xlsx`,
        "Expenses",
        headers,
        rows
      );
    }
  };

  const handleExportOtherIncome = (fmt: "csv" | "xlsx") => {
    const headers = [
      "Date",
      "Source / Category",
      "Received From",
      "Payment Mode",
      "Reference",
      "Notes",
      "Amount (INR)",
    ];
    const rows = otherIncomesInPeriod.map((inc) => [
      inc.incomeDate,
      inc.category,
      inc.receivedFrom,
      inc.paymentMode,
      inc.reference,
      inc.notes,
      inc.amountInr.toFixed(2),
    ]);
    rows.push([
      "TOTAL",
      "",
      "",
      "",
      "",
      "",
      (otherIncomesTotalPaise / 100).toFixed(2),
    ]);
    if (fmt === "csv") {
      downloadCsv(`adnex-other-income-${periodLabel}.csv`, headers, rows);
    } else {
      downloadXlsx(
        `adnex-other-income-${periodLabel}.xlsx`,
        "Other Income",
        headers,
        rows
      );
    }
  };

  const handleExportInvoices = (fmt: "csv" | "xlsx") => {
    const headers = [
      "Invoice Number",
      "Invoice Date",
      "Due Date",
      "Customer",
      "Customer GSTIN",
      "State",
      "Status",
      "Taxable (INR)",
      "CGST (INR)",
      "SGST (INR)",
      "IGST (INR)",
      "Grand Total (INR)",
      "Credits (INR)",
      "Received (INR)",
      "Balance Due (INR)",
    ];
    const rows = activeInvoicesInPeriod.map(
      ({ invoice, customer, financials }) => [
        invoice.invoiceNumber,
        invoice.invoiceDate,
        invoice.dueDate,
        customer?.businessName ?? "Unknown",
        customer?.gstin || "—",
        customer?.state ?? "—",
        financials.derivedStatus,
        Number((financials.totals.taxableTotalPaise / 100).toFixed(2)),
        Number((financials.totals.cgstTotalPaise / 100).toFixed(2)),
        Number((financials.totals.sgstTotalPaise / 100).toFixed(2)),
        Number((financials.totals.igstTotalPaise / 100).toFixed(2)),
        Number((financials.totals.grandTotalPaise / 100).toFixed(2)),
        Number((financials.issuedCreditsPaise / 100).toFixed(2)),
        Number((financials.paymentsReceivedPaise / 100).toFixed(2)),
        Number((financials.balanceDuePaise / 100).toFixed(2)),
      ]
    );
    if (fmt === "csv") {
      downloadCsv(`adnex-invoices-${periodLabel}.csv`, headers, rows);
    } else {
      downloadXlsx(
        `adnex-invoices-${periodLabel}.xlsx`,
        "Invoices",
        headers,
        rows
      );
    }
  };

  const handleExportPayments = (fmt: "csv" | "xlsx") => {
    const headers = [
      "Payment Date",
      "Invoice Number",
      "Customer",
      "Mode",
      "Amount (INR)",
      "Note",
    ];
    const rows = paymentsInPeriod.map((p) => {
      const inv = invoices.find((i) => i.id === p.invoiceId);
      const cust = inv
        ? customers.find((c) => c.id === inv.customerId)
        : undefined;
      return [
        p.paymentDate,
        inv?.invoiceNumber ?? "—",
        cust?.businessName ?? "—",
        p.mode,
        Number(p.amountInr.toFixed(2)),
        p.note,
      ];
    });
    if (fmt === "csv") {
      downloadCsv(`adnex-payments-${periodLabel}.csv`, headers, rows);
    } else {
      downloadXlsx(
        `adnex-payments-${periodLabel}.xlsx`,
        "Payments",
        headers,
        rows
      );
    }
  };

  const handleExportTaxSummary = (fmt: "csv" | "xlsx") => {
    const headers = [
      "GST Slab (%)",
      "Taxable (INR)",
      "CGST (INR)",
      "SGST (INR)",
      "IGST (INR)",
      "Total Tax (INR)",
    ];
    const rows = taxBySlab.map((r) => [
      `${r.slab}%`,
      Number((r.taxablePaise / 100).toFixed(2)),
      Number((r.cgstPaise / 100).toFixed(2)),
      Number((r.sgstPaise / 100).toFixed(2)),
      Number((r.igstPaise / 100).toFixed(2)),
      Number((r.totalTaxPaise / 100).toFixed(2)),
    ]);
    rows.push([
      "Total",
      Number((taxTotals.taxablePaise / 100).toFixed(2)),
      Number((taxTotals.cgstPaise / 100).toFixed(2)),
      Number((taxTotals.sgstPaise / 100).toFixed(2)),
      Number((taxTotals.igstPaise / 100).toFixed(2)),
      Number((taxTotals.totalTaxPaise / 100).toFixed(2)),
    ]);
    if (fmt === "csv") {
      downloadCsv(`adnex-tax-summary-${periodLabel}.csv`, headers, rows);
    } else {
      downloadXlsx(
        `adnex-tax-summary-${periodLabel}.xlsx`,
        "Tax Summary",
        headers,
        rows
      );
    }
  };

  // GSTR-1 & GSTR-3B Helper Data for selected gstrMonth (YYYY-MM)
  const gstrData = useMemo(() => {
    const monthBounds = getMonthBounds(gstrMonth);
    const monthInvoices = invoices
      .filter(
        (inv) =>
          inv.status !== "Draft" &&
          inv.invoiceDate >= monthBounds.from &&
          inv.invoiceDate <= monthBounds.to
      )
      .map((inv) => {
        const customer = customers.find((c) => c.id === inv.customerId);
        const totals = calculateInvoiceTotals({
          lines: inv.lines,
          businessState: businessProfile.state,
          customerState: customer?.state ?? businessProfile.state,
          taxType: inv.taxType,
        });
        return { invoice: inv, customer, totals };
      });

    const b2b = monthInvoices.filter((e) => Boolean(e.customer?.gstin?.trim()));
    const b2c = monthInvoices.filter((e) => !e.customer?.gstin?.trim());

    const b2cSummary = b2c.reduce(
      (acc, e) => ({
        count: acc.count + 1,
        taxablePaise: acc.taxablePaise + e.totals.taxableTotalPaise,
        cgstPaise: acc.cgstPaise + e.totals.cgstTotalPaise,
        sgstPaise: acc.sgstPaise + e.totals.sgstTotalPaise,
        igstPaise: acc.igstPaise + e.totals.igstTotalPaise,
        totalPaise: acc.totalPaise + e.totals.grandTotalPaise,
      }),
      {
        count: 0,
        taxablePaise: 0,
        cgstPaise: 0,
        sgstPaise: 0,
        igstPaise: 0,
        totalPaise: 0,
      }
    );

    const monthCredits = creditNotes
      .filter(
        (cn) =>
          cn.status === "Issued" &&
          cn.creditDate >= monthBounds.from &&
          cn.creditDate <= monthBounds.to
      )
      .map((cn) => {
        const inv = invoices.find((i) => i.id === cn.invoiceId);
        const cust = inv
          ? customers.find((c) => c.id === inv.customerId)
          : undefined;
        const totals = calculateInvoiceTotals({
          lines: cn.lines,
          businessState: businessProfile.state,
          customerState: cust?.state ?? businessProfile.state,
          taxType: cn.taxType,
        });
        return { cn, inv, cust, totals };
      });

    const hsnMap = new Map<
      string,
      {
        hsnSac: string;
        description: string;
        qty: number;
        taxablePaise: number;
        cgstPaise: number;
        sgstPaise: number;
        igstPaise: number;
      }
    >();
    for (const { totals } of monthInvoices) {
      for (const l of totals.lines) {
        const key = l.hsnSac || "UNSPECIFIED";
        const cur = hsnMap.get(key) ?? {
          hsnSac: key,
          description: l.description,
          qty: 0,
          taxablePaise: 0,
          cgstPaise: 0,
          sgstPaise: 0,
          igstPaise: 0,
        };
        cur.qty += l.quantity;
        cur.taxablePaise += l.taxablePaise;
        cur.cgstPaise += l.cgstPaise;
        cur.sgstPaise += l.sgstPaise;
        cur.igstPaise += l.igstPaise;
        hsnMap.set(key, cur);
      }
    }

    const outward = monthInvoices.reduce(
      (acc, e) => ({
        taxablePaise: acc.taxablePaise + e.totals.taxableTotalPaise,
        cgstPaise: acc.cgstPaise + e.totals.cgstTotalPaise,
        sgstPaise: acc.sgstPaise + e.totals.sgstTotalPaise,
        igstPaise: acc.igstPaise + e.totals.igstTotalPaise,
      }),
      { taxablePaise: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0 }
    );

    const creditAdj = monthCredits.reduce(
      (acc, e) => ({
        taxablePaise: acc.taxablePaise + e.totals.taxableTotalPaise,
        cgstPaise: acc.cgstPaise + e.totals.cgstTotalPaise,
        sgstPaise: acc.sgstPaise + e.totals.sgstTotalPaise,
        igstPaise: acc.igstPaise + e.totals.igstTotalPaise,
      }),
      { taxablePaise: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0 }
    );

    const net3b = {
      taxablePaise: outward.taxablePaise - creditAdj.taxablePaise,
      cgstPaise: outward.cgstPaise - creditAdj.cgstPaise,
      sgstPaise: outward.sgstPaise - creditAdj.sgstPaise,
      igstPaise: outward.igstPaise - creditAdj.igstPaise,
    };

    return {
      b2b,
      b2cSummary,
      monthCredits,
      hsnSummary: Array.from(hsnMap.values()),
      outward,
      creditAdj,
      net3b,
    };
  }, [invoices, creditNotes, customers, businessProfile.state, gstrMonth]);

  const handleExportGstr1Csv = () => {
    const headers = [
      "Section",
      "GSTIN",
      "Doc Number",
      "Date",
      "Taxable (INR)",
      "CGST (INR)",
      "SGST (INR)",
      "IGST (INR)",
      "Total (INR)",
    ];
    const rows: Array<Array<string | number>> = [];
    for (const e of gstrData.b2b) {
      rows.push([
        "B2B",
        e.customer?.gstin ?? "",
        e.invoice.invoiceNumber,
        e.invoice.invoiceDate,
        Number((e.totals.taxableTotalPaise / 100).toFixed(2)),
        Number((e.totals.cgstTotalPaise / 100).toFixed(2)),
        Number((e.totals.sgstTotalPaise / 100).toFixed(2)),
        Number((e.totals.igstTotalPaise / 100).toFixed(2)),
        Number((e.totals.grandTotalPaise / 100).toFixed(2)),
      ]);
    }
    rows.push([
      `B2C Summary (${gstrData.b2cSummary.count} invoices)`,
      "—",
      "—",
      gstrMonth,
      Number((gstrData.b2cSummary.taxablePaise / 100).toFixed(2)),
      Number((gstrData.b2cSummary.cgstPaise / 100).toFixed(2)),
      Number((gstrData.b2cSummary.sgstPaise / 100).toFixed(2)),
      Number((gstrData.b2cSummary.igstPaise / 100).toFixed(2)),
      Number((gstrData.b2cSummary.totalPaise / 100).toFixed(2)),
    ]);
    for (const c of gstrData.monthCredits) {
      rows.push([
        "Credit Note",
        c.cust?.gstin || "—",
        c.cn.creditNoteNumber,
        c.cn.creditDate,
        Number((c.totals.taxableTotalPaise / 100).toFixed(2)),
        Number((c.totals.cgstTotalPaise / 100).toFixed(2)),
        Number((c.totals.sgstTotalPaise / 100).toFixed(2)),
        Number((c.totals.igstTotalPaise / 100).toFixed(2)),
        Number((c.totals.grandTotalPaise / 100).toFixed(2)),
      ]);
    }
    downloadCsv(`adnex-gstr1-helper-${gstrMonth}.csv`, headers, rows);
  };

  const handleExportGstr3bCsv = () => {
    const headers = [
      "Particulars",
      "Taxable (INR)",
      "CGST (INR)",
      "SGST (INR)",
      "IGST (INR)",
    ];
    const rows: Array<Array<string | number>> = [
      [
        "Outward Taxable Supplies",
        Number((gstrData.outward.taxablePaise / 100).toFixed(2)),
        Number((gstrData.outward.cgstPaise / 100).toFixed(2)),
        Number((gstrData.outward.sgstPaise / 100).toFixed(2)),
        Number((gstrData.outward.igstPaise / 100).toFixed(2)),
      ],
      [
        "Less: Credit Notes Issued",
        Number((gstrData.creditAdj.taxablePaise / 100).toFixed(2)),
        Number((gstrData.creditAdj.cgstPaise / 100).toFixed(2)),
        Number((gstrData.creditAdj.sgstPaise / 100).toFixed(2)),
        Number((gstrData.creditAdj.igstPaise / 100).toFixed(2)),
      ],
      [
        "Net Tax Payable (Helper)",
        Number((gstrData.net3b.taxablePaise / 100).toFixed(2)),
        Number((gstrData.net3b.cgstPaise / 100).toFixed(2)),
        Number((gstrData.net3b.sgstPaise / 100).toFixed(2)),
        Number((gstrData.net3b.igstPaise / 100).toFixed(2)),
      ],
    ];
    downloadCsv(`adnex-gstr3b-helper-${gstrMonth}.csv`, headers, rows);
  };

  if (currentUser && currentUser.role === "Cashier") {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-rose-900">
        <div className="flex items-center gap-2 font-semibold">
          <AlertTriangle className="h-5 w-5 text-rose-600" />
          <span>Access Restricted</span>
        </div>
        <p className="mt-1 text-sm">
          Reports, CSV/Excel exports, and GSTR helpers are only available to
          Owner and Admin roles.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Period Filter */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Reports &amp; GSTR Helpers
            </h1>
            <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              SQLite Live
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Sales, GST tax summary, receivables ageing, CSV/Excel exports, and
            GSTR-1 / GSTR-3B helpers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-2 shadow-xs">
          {(
            [
              ["current_month", "This Month"],
              ["last_month", "Last Month"],
              ["this_quarter", "This Quarter"],
              ["this_fy", "This FY"],
              ["last_fy", "Last FY"],
              ["all_time", "All Time"],
            ] as Array<[Exclude<PeriodPreset, "custom">, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => handlePresetChange(key)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                preset === key
                  ? "bg-blue-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {label}
            </button>
          ))}
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setPreset("custom");
              setFromDate(e.target.value);
            }}
            aria-label="Report from date"
            className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setPreset("custom");
              setToDate(e.target.value);
            }}
            aria-label="Report to date"
            className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
          />
        </div>
      </div>

      {/* Sales Summary */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Sales Summary ({activeInvoicesInPeriod.length} Sent+ Invoices)
            </h2>
          </div>
          {salesSummary.reconciles && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Invoiced − Credits − Received = Due
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">
              Total Invoiced (Sent+)
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {formatInrFromPaise(salesSummary.totalInvoicedPaise, {
                showDecimals: false,
              })}
            </p>
          </div>
          <div className="rounded-lg bg-indigo-50/70 p-4">
            <p className="text-xs font-medium text-indigo-700">
              Credit Notes Issued
            </p>
            <p className="mt-1 text-xl font-bold text-indigo-900">
              {formatInrFromPaise(salesSummary.totalCreditsPaise, {
                showDecimals: false,
              })}
            </p>
          </div>
          <div className="rounded-lg bg-emerald-50/70 p-4">
            <p className="text-xs font-medium text-emerald-700">
              Amount Received
            </p>
            <p className="mt-1 text-xl font-bold text-emerald-900">
              {formatInrFromPaise(salesSummary.totalReceivedPaise, {
                showDecimals: false,
              })}
            </p>
          </div>
          <div className="rounded-lg bg-amber-50/70 p-4">
            <p className="text-xs font-medium text-amber-800">Amount Due</p>
            <p className="mt-1 text-xl font-bold text-amber-900">
              {formatInrFromPaise(salesSummary.totalDuePaise, {
                showDecimals: false,
              })}
            </p>
          </div>
        </div>
      </section>

      {/* Exports Bar */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">
          Export Selected Period (Local CSV &amp; Excel .xlsx)
        </h2>
        <div className="mt-3 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => handleExportInvoices("csv")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Invoices CSV</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportInvoices("xlsx")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Invoices Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportPayments("csv")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Payments CSV</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportPayments("xlsx")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Payments Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportTaxSummary("csv")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Tax Summary CSV</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportTaxSummary("xlsx")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Tax Summary Excel (.xlsx)</span>
          </button>
        </div>
      </section>

      {/* Tax Summary & Receivables Ageing */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-7">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Tax Summary by GST Slab
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Slab</th>
                  <th className="px-4 py-2.5 text-right">Taxable</th>
                  <th className="px-4 py-2.5 text-right">CGST</th>
                  <th className="px-4 py-2.5 text-right">SGST</th>
                  <th className="px-4 py-2.5 text-right">IGST</th>
                  <th className="px-4 py-2.5 text-right">Total Tax</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {taxBySlab.map((row) => (
                  <tr key={row.slab}>
                    <td className="px-4 py-2.5 font-semibold">{row.slab}%</td>
                    <td className="px-4 py-2.5 text-right">
                      {formatInrFromPaise(row.taxablePaise, {
                        showDecimals: true,
                      })}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {formatInrFromPaise(row.cgstPaise, {
                        showDecimals: true,
                      })}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {formatInrFromPaise(row.sgstPaise, {
                        showDecimals: true,
                      })}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {formatInrFromPaise(row.igstPaise, {
                        showDecimals: true,
                      })}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold">
                      {formatInrFromPaise(row.totalTaxPaise, {
                        showDecimals: true,
                      })}
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-50 font-bold text-slate-900">
                  <td className="px-4 py-2.5">Total</td>
                  <td className="px-4 py-2.5 text-right">
                    {formatInrFromPaise(taxTotals.taxablePaise, {
                      showDecimals: true,
                    })}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {formatInrFromPaise(taxTotals.cgstPaise, {
                      showDecimals: true,
                    })}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {formatInrFromPaise(taxTotals.sgstPaise, {
                      showDecimals: true,
                    })}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {formatInrFromPaise(taxTotals.igstPaise, {
                      showDecimals: true,
                    })}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {formatInrFromPaise(taxTotals.totalTaxPaise, {
                      showDecimals: true,
                    })}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900">
              Receivables Ageing
            </h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-600">Not due</dt>
                <dd className="font-semibold">
                  {formatInrFromPaise(ageingBuckets.notDue, {
                    showDecimals: true,
                  })}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-amber-700">1–30 days overdue</dt>
                <dd className="font-semibold text-amber-800">
                  {formatInrFromPaise(ageingBuckets.days1to30, {
                    showDecimals: true,
                  })}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-orange-700">31–60 days overdue</dt>
                <dd className="font-semibold text-orange-800">
                  {formatInrFromPaise(ageingBuckets.days31to60, {
                    showDecimals: true,
                  })}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-rose-700">60+ days overdue</dt>
                <dd className="font-semibold text-rose-800">
                  {formatInrFromPaise(ageingBuckets.days60Plus, {
                    showDecimals: true,
                  })}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900">
              Payments by Mode
            </h2>
            <dl className="mt-3 space-y-2 text-sm">
              {paymentsByMode.map((m) => (
                <div key={m.mode} className="flex justify-between">
                  <dt className="text-slate-600">{m.mode}</dt>
                  <dd className="font-semibold">
                    {formatInrFromPaise(m.totalPaise, { showDecimals: true })}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>

      {/* Profit & Loss & Cash-Flow Summary */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Profit &amp; Loss &amp; Cash-Flow Summary
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Accrual basis: Invoice income is recognised on invoice date for
              Sent+ invoices net of issued credit notes, plus other income.
              Transfers between accounts are excluded.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleExportProfitLoss("csv")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              P&amp;L CSV
            </button>
            <button
              type="button"
              onClick={() => handleExportProfitLoss("xlsx")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              P&amp;L Excel
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Accrual P&L */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Profit &amp; Loss (Accrual Basis)
            </h3>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-600">
                  Invoice Income (Sent+ net of Credit Notes)
                </dt>
                <dd className="font-semibold text-slate-900">
                  {formatInrFromPaise(plSummary.invoiceIncomeNetPaise, {
                    showDecimals: true,
                  })}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Other Income</dt>
                <dd className="font-semibold text-slate-900">
                  {formatInrFromPaise(plSummary.otherIncomesTotalPaise, {
                    showDecimals: true,
                  })}
                </dd>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2">
                <dt className="font-semibold text-slate-900">Total Income</dt>
                <dd className="font-bold text-slate-900">
                  {formatInrFromPaise(plSummary.totalIncomePaise, {
                    showDecimals: true,
                  })}
                </dd>
              </div>
            </dl>

            <div className="pt-2 border-t border-slate-200">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Expenses by Category
              </p>
              {expensesByCategory.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No expenses in this period.
                </p>
              ) : (
                <dl className="space-y-1 text-sm">
                  {expensesByCategory.map((c) => (
                    <div key={c.categoryId} className="flex justify-between">
                      <dt className="text-slate-600">{c.name}</dt>
                      <dd className="font-medium text-slate-800">
                        {formatInrFromPaise(c.totalPaise, {
                          showDecimals: true,
                        })}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 text-sm">
                <span className="font-semibold text-slate-900">
                  Total Expenses
                </span>
                <span className="font-bold text-rose-700">
                  {formatInrFromPaise(plSummary.expensesTotalPaise, {
                    showDecimals: true,
                  })}
                </span>
              </div>
            </div>

            <div
              className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 ${
                plSummary.netProfitLossPaise >= 0
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-rose-200 bg-rose-50 text-rose-900"
              }`}
            >
              <span className="text-sm font-bold">
                {plSummary.netProfitLossPaise >= 0
                  ? "Net Profit"
                  : "Net Loss"}
              </span>
              <span className="text-lg font-bold">
                {plSummary.netProfitLossPaise < 0 ? "−" : ""}
                {formatInrFromPaise(Math.abs(plSummary.netProfitLossPaise), {
                  showDecimals: true,
                })}
              </span>
            </div>
          </div>

          {/* Cash-Flow Summary */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Cash Flow (Actual Money In vs Money Out)
            </h3>
            <p className="text-xs text-slate-500">
              Shows actual money received (invoice payments + other income)
              versus money paid out (expenses) in the selected period.
            </p>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-600">Invoice Payments Received</dt>
                <dd className="font-semibold text-slate-900">
                  {formatInrFromPaise(plSummary.invoicePaymentsCashInPaise, {
                    showDecimals: true,
                  })}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Other Income Received</dt>
                <dd className="font-semibold text-slate-900">
                  {formatInrFromPaise(plSummary.otherIncomesTotalPaise, {
                    showDecimals: true,
                  })}
                </dd>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2">
                <dt className="font-semibold text-slate-900">
                  Total Money Received
                </dt>
                <dd className="font-bold text-emerald-700">
                  {formatInrFromPaise(plSummary.cashInPaise, {
                    showDecimals: true,
                  })}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="font-semibold text-slate-900">
                  Total Money Paid Out (Expenses)
                </dt>
                <dd className="font-bold text-rose-700">
                  {formatInrFromPaise(plSummary.cashOutPaise, {
                    showDecimals: true,
                  })}
                </dd>
              </div>
            </dl>

            <div
              className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 ${
                plSummary.netCashFlowPaise >= 0
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-rose-200 bg-rose-50 text-rose-900"
              }`}
            >
              <span className="text-sm font-bold">Net Cash Flow</span>
              <span className="text-lg font-bold">
                {plSummary.netCashFlowPaise < 0 ? "−" : ""}
                {formatInrFromPaise(Math.abs(plSummary.netCashFlowPaise), {
                  showDecimals: true,
                })}
              </span>
            </div>
          </div>
        </div>

        {/* Last 12 Months Summary */}
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
            Last 12 Months (Income vs Expense vs Net)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 text-left">Month</th>
                  <th className="py-2 text-right">Income</th>
                  <th className="py-2 text-right">Expenses</th>
                  <th className="py-2 text-right">Net Profit/Loss</th>
                  <th className="py-2 pl-4 text-left w-48">Bar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(() => {
                  const maxVal = Math.max(
                    1,
                    ...last12MonthsPl.map((r) =>
                      Math.max(r.incomePaise, r.expensePaise)
                    )
                  );
                  return last12MonthsPl.map((row) => (
                    <tr key={row.ym}>
                      <td className="py-1.5 font-medium text-slate-700">
                        {row.label}
                      </td>
                      <td className="py-1.5 text-right text-slate-900">
                        {formatInrFromPaise(row.incomePaise, {
                          showDecimals: false,
                        })}
                      </td>
                      <td className="py-1.5 text-right text-rose-700">
                        {formatInrFromPaise(row.expensePaise, {
                          showDecimals: false,
                        })}
                      </td>
                      <td
                        className={`py-1.5 text-right font-semibold ${
                          row.netPaise >= 0
                            ? "text-emerald-700"
                            : "text-rose-700"
                        }`}
                      >
                        {row.netPaise < 0 ? "−" : ""}
                        {formatInrFromPaise(Math.abs(row.netPaise), {
                          showDecimals: false,
                        })}
                      </td>
                      <td className="py-1.5 pl-4">
                        <div className="space-y-1">
                          <div className="h-1.5 w-full rounded bg-slate-100 overflow-hidden">
                            <div
                              className="h-full bg-emerald-500"
                              style={{
                                width: `${Math.round(
                                  (row.incomePaise / maxVal) * 100
                                )}%`,
                              }}
                            />
                          </div>
                          <div className="h-1.5 w-full rounded bg-slate-100 overflow-hidden">
                            <div
                              className="h-full bg-rose-400"
                              style={{
                                width: `${Math.round(
                                  (row.expensePaise / maxVal) * 100
                                )}%`,
                              }}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  ));
                })()}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Expenses & Other Income Summary */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Expenses & Other Income Summary (Selected Period)
            </h2>
            <p className="text-xs text-slate-500">
              {expensesInPeriod.length} expense(s) totalling{" "}
              <span className="font-semibold text-slate-800">
                {formatInrFromPaise(expensesTotalPaise, { showDecimals: true })}
              </span>{" "}
              • {otherIncomesInPeriod.length} other income entr
              {otherIncomesInPeriod.length === 1 ? "y" : "ies"} totalling{" "}
              <span className="font-semibold text-emerald-700">
                {formatInrFromPaise(otherIncomesTotalPaise, {
                  showDecimals: true,
                })}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleExportExpenses("csv")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Expenses CSV
            </button>
            <button
              type="button"
              onClick={() => handleExportExpenses("xlsx")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Expenses Excel
            </button>
            <button
              type="button"
              onClick={() => handleExportOtherIncome("csv")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Other Income CSV
            </button>
            <button
              type="button"
              onClick={() => handleExportOtherIncome("xlsx")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Other Income Excel
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Expenses by Category
            </h3>
            {expensesByCategory.length === 0 ? (
              <p className="text-sm text-slate-500">
                No expenses in this period.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-slate-200 text-xs text-slate-500">
                    <tr>
                      <th className="py-2 text-left">Category</th>
                      <th className="py-2 text-right">Count</th>
                      <th className="py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {expensesByCategory.map((row) => (
                      <tr key={row.categoryId}>
                        <td className="py-2 font-medium text-slate-800">
                          {row.name}
                        </td>
                        <td className="py-2 text-right text-slate-600">
                          {row.count}
                        </td>
                        <td className="py-2 text-right font-semibold text-slate-900">
                          {formatInrFromPaise(row.totalPaise, {
                            showDecimals: true,
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Expenses by Payment Mode & Other Income
            </h3>
            <dl className="space-y-2 text-sm">
              {expensesByMode.map((m) => (
                <div key={m.mode} className="flex justify-between">
                  <dt className="text-slate-600">{m.mode}</dt>
                  <dd className="font-semibold text-slate-900">
                    {formatInrFromPaise(m.totalPaise, { showDecimals: true })}
                  </dd>
                </div>
              ))}
              <div className="flex justify-between border-t border-slate-200 pt-2">
                <dt className="font-semibold text-slate-900">Total Expenses</dt>
                <dd className="font-bold text-rose-700">
                  {formatInrFromPaise(expensesTotalPaise, {
                    showDecimals: true,
                  })}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="font-semibold text-slate-900">
                  Other Income Total
                </dt>
                <dd className="font-bold text-emerald-700">
                  {formatInrFromPaise(otherIncomesTotalPaise, {
                    showDecimals: true,
                  })}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* GST Input Credit (Purchases) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              GST Input Credit (Purchases)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Helper summary for when GST registration is active — verify with
              your accountant before claiming input tax credit.{" "}
              <span className="font-medium text-slate-700">
                {gstInputCredit.excludedCount} expense
                {gstInputCredit.excludedCount === 1 ? "" : "s"} without GST
                details excluded.
              </span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleExportGstInputCredit("csv")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Input Credit CSV
            </button>
            <button
              type="button"
              onClick={() => handleExportGstInputCredit("xlsx")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Input Credit Excel
            </button>
          </div>
        </div>

        {gstInputCredit.eligibleCount === 0 ? (
          <p className="text-sm text-slate-500">
            No expenses with Vendor GSTIN and GST amount in this period.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                By Vendor
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-slate-200 text-xs text-slate-500">
                    <tr>
                      <th className="py-2 text-left">Vendor &amp; GSTIN</th>
                      <th className="py-2 text-right">Taxable</th>
                      <th className="py-2 text-right">GST</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {gstInputCredit.byVendor.map((v) => (
                      <tr key={v.vendorGstin}>
                        <td className="py-2">
                          <div className="font-medium text-slate-800">
                            {v.vendorName}
                          </div>
                          <div className="font-mono text-xs text-slate-500">
                            {v.vendorGstin} ({v.count})
                          </div>
                        </td>
                        <td className="py-2 text-right text-slate-700">
                          {formatInrFromPaise(v.taxablePaise, {
                            showDecimals: true,
                          })}
                        </td>
                        <td className="py-2 text-right font-semibold text-emerald-700">
                          {formatInrFromPaise(v.gstPaise, {
                            showDecimals: true,
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                By GST Rate
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-slate-200 text-xs text-slate-500">
                    <tr>
                      <th className="py-2 text-left">GST Rate</th>
                      <th className="py-2 text-right">Bills</th>
                      <th className="py-2 text-right">Taxable</th>
                      <th className="py-2 text-right">GST</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {gstInputCredit.byRate.map((r) => (
                      <tr key={r.gstRate}>
                        <td className="py-2 font-medium text-slate-800">
                          {r.gstRate}%
                        </td>
                        <td className="py-2 text-right text-slate-600">
                          {r.count}
                        </td>
                        <td className="py-2 text-right text-slate-700">
                          {formatInrFromPaise(r.taxablePaise, {
                            showDecimals: true,
                          })}
                        </td>
                        <td className="py-2 text-right font-semibold text-emerald-700">
                          {formatInrFromPaise(r.gstPaise, {
                            showDecimals: true,
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-slate-200 font-semibold text-slate-900">
                    <tr>
                      <td className="py-2">Total</td>
                      <td className="py-2 text-right">
                        {gstInputCredit.eligibleCount}
                      </td>
                      <td className="py-2 text-right">
                        {formatInrFromPaise(gstInputCredit.totalTaxablePaise, {
                          showDecimals: true,
                        })}
                      </td>
                      <td className="py-2 text-right text-emerald-700">
                        {formatInrFromPaise(gstInputCredit.totalGstPaise, {
                          showDecimals: true,
                        })}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Top Customers & Top Items */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            Top Customers (Selected Period)
          </h2>
          {topCustomers.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              No invoiced customers in this period.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {topCustomers.map((c) => (
                <li
                  key={c.businessName}
                  className="flex items-center justify-between py-2.5"
                >
                  <div>
                    <p className="font-medium text-slate-900">
                      {c.businessName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {c.count} invoice{c.count === 1 ? "" : "s"}
                    </p>
                  </div>
                  <span className="font-semibold text-slate-900">
                    {formatInrFromPaise(c.totalPaise, { showDecimals: false })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            Top Items / Services (Selected Period)
          </h2>
          {topItems.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              No items invoiced in this period.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {topItems.map((it) => (
                <li
                  key={`${it.description}-${it.hsnSac}`}
                  className="flex items-center justify-between py-2.5"
                >
                  <div>
                    <p className="font-medium text-slate-900">
                      {it.description}
                    </p>
                    <p className="text-xs text-slate-500">
                      HSN/SAC {it.hsnSac || "—"} • Qty {it.qty}
                    </p>
                  </div>
                  <span className="font-semibold text-slate-900">
                    {formatInrFromPaise(it.totalPaise, { showDecimals: false })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* GSTR-1 & GSTR-3B Helpers */}
      <section className="rounded-xl border border-amber-200 bg-white p-5 sm:p-6 shadow-xs space-y-6">
        <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <h2 className="text-lg font-bold text-slate-900">
                GSTR-1 &amp; GSTR-3B Helpers
              </h2>
            </div>
            <p className="mt-1 text-xs font-semibold text-amber-800">
              Helper summary only — verify with your accountant before filing.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="gstr-month"
              className="text-xs font-medium text-slate-600"
            >
              Filing Month:
            </label>
            <input
              id="gstr-month"
              type="month"
              value={gstrMonth}
              onChange={(e) => setGstrMonth(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
        </div>

        {/* GSTR-1 */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900">
              GSTR-1 Helper ({gstrMonth})
            </h3>
            <button
              type="button"
              onClick={handleExportGstr1Csv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export GSTR-1 CSV</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 p-4">
              <h4 className="text-xs font-bold uppercase text-slate-500">
                B2B Invoices (Registered GSTIN) — {gstrData.b2b.length}
              </h4>
              {gstrData.b2b.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  No B2B invoices in {gstrMonth}.
                </p>
              ) : (
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-1.5">GSTIN</th>
                        <th className="py-1.5">Inv #</th>
                        <th className="py-1.5">Date</th>
                        <th className="py-1.5 text-right">Taxable</th>
                        <th className="py-1.5 text-right">Tax</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {gstrData.b2b.map(({ invoice, customer, totals }) => (
                        <tr key={invoice.id}>
                          <td className="py-1.5 font-mono">
                            {customer?.gstin}
                          </td>
                          <td className="py-1.5 font-mono">
                            <Link
                              href={`/invoices/${invoice.id}`}
                              className="text-blue-600 hover:underline"
                            >
                              {invoice.invoiceNumber}
                            </Link>
                          </td>
                          <td className="py-1.5">
                            {formatDisplayDate(invoice.invoiceDate)}
                          </td>
                          <td className="py-1.5 text-right">
                            {formatInrFromPaise(totals.taxableTotalPaise, {
                              showDecimals: true,
                            })}
                          </td>
                          <td className="py-1.5 text-right">
                            {formatInrFromPaise(totals.totalTaxPaise, {
                              showDecimals: true,
                            })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 p-4 text-xs">
                <h4 className="font-bold uppercase text-slate-500">
                  B2C Summary (Unregistered) — {gstrData.b2cSummary.count}{" "}
                  invoice(s)
                </h4>
                <p className="mt-2 text-slate-700">
                  Taxable:{" "}
                  <strong>
                    {formatInrFromPaise(gstrData.b2cSummary.taxablePaise, {
                      showDecimals: true,
                    })}
                  </strong>{" "}
                  • CGST:{" "}
                  {formatInrFromPaise(gstrData.b2cSummary.cgstPaise, {
                    showDecimals: true,
                  })}{" "}
                  • SGST:{" "}
                  {formatInrFromPaise(gstrData.b2cSummary.sgstPaise, {
                    showDecimals: true,
                  })}{" "}
                  • IGST:{" "}
                  {formatInrFromPaise(gstrData.b2cSummary.igstPaise, {
                    showDecimals: true,
                  })}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 p-4 text-xs">
                <h4 className="font-bold uppercase text-slate-500">
                  Credit Notes in {gstrMonth} — {gstrData.monthCredits.length}
                </h4>
                {gstrData.monthCredits.length === 0 ? (
                  <p className="mt-1 text-slate-500">
                    No issued credit notes in {gstrMonth}.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1">
                    {gstrData.monthCredits.map(({ cn, totals }) => (
                      <li key={cn.id} className="flex justify-between">
                        <span className="font-mono">{cn.creditNoteNumber}</span>
                        <span>
                          Taxable:{" "}
                          {formatInrFromPaise(totals.taxableTotalPaise, {
                            showDecimals: true,
                          })}{" "}
                          • Tax:{" "}
                          {formatInrFromPaise(totals.totalTaxPaise, {
                            showDecimals: true,
                          })}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {/* HSN/SAC Summary */}
          <div className="rounded-lg border border-slate-200 p-4">
            <h4 className="text-xs font-bold uppercase text-slate-500">
              HSN / SAC Summary ({gstrMonth})
            </h4>
            {gstrData.hsnSummary.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                No outward supplies in {gstrMonth}.
              </p>
            ) : (
              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1.5">HSN/SAC</th>
                      <th className="py-1.5 text-right">Qty</th>
                      <th className="py-1.5 text-right">Taxable</th>
                      <th className="py-1.5 text-right">CGST</th>
                      <th className="py-1.5 text-right">SGST</th>
                      <th className="py-1.5 text-right">IGST</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {gstrData.hsnSummary.map((h) => (
                      <tr key={h.hsnSac}>
                        <td className="py-1.5 font-mono">{h.hsnSac}</td>
                        <td className="py-1.5 text-right">{h.qty}</td>
                        <td className="py-1.5 text-right">
                          {formatInrFromPaise(h.taxablePaise, {
                            showDecimals: true,
                          })}
                        </td>
                        <td className="py-1.5 text-right">
                          {formatInrFromPaise(h.cgstPaise, {
                            showDecimals: true,
                          })}
                        </td>
                        <td className="py-1.5 text-right">
                          {formatInrFromPaise(h.sgstPaise, {
                            showDecimals: true,
                          })}
                        </td>
                        <td className="py-1.5 text-right">
                          {formatInrFromPaise(h.igstPaise, {
                            showDecimals: true,
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* GSTR-3B */}
        <div className="space-y-3 border-t border-slate-200 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900">
              GSTR-3B Helper ({gstrMonth})
            </h3>
            <button
              type="button"
              onClick={handleExportGstr3bCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export GSTR-3B CSV</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Particulars</th>
                  <th className="px-4 py-2.5 text-right">Taxable</th>
                  <th className="px-4 py-2.5 text-right">CGST</th>
                  <th className="px-4 py-2.5 text-right">SGST</th>
                  <th className="px-4 py-2.5 text-right">IGST</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-4 py-2.5 font-medium">
                    Outward Taxable Supplies
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {formatInrFromPaise(gstrData.outward.taxablePaise, {
                      showDecimals: true,
                    })}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {formatInrFromPaise(gstrData.outward.cgstPaise, {
                      showDecimals: true,
                    })}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {formatInrFromPaise(gstrData.outward.sgstPaise, {
                      showDecimals: true,
                    })}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {formatInrFromPaise(gstrData.outward.igstPaise, {
                      showDecimals: true,
                    })}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 text-indigo-700">
                    Less: Credit Note Tax Adjustment
                  </td>
                  <td className="px-4 py-2.5 text-right text-indigo-700">
                    -
                    {formatInrFromPaise(gstrData.creditAdj.taxablePaise, {
                      showDecimals: true,
                    })}
                  </td>
                  <td className="px-4 py-2.5 text-right text-indigo-700">
                    -
                    {formatInrFromPaise(gstrData.creditAdj.cgstPaise, {
                      showDecimals: true,
                    })}
                  </td>
                  <td className="px-4 py-2.5 text-right text-indigo-700">
                    -
                    {formatInrFromPaise(gstrData.creditAdj.sgstPaise, {
                      showDecimals: true,
                    })}
                  </td>
                  <td className="px-4 py-2.5 text-right text-indigo-700">
                    -
                    {formatInrFromPaise(gstrData.creditAdj.igstPaise, {
                      showDecimals: true,
                    })}
                  </td>
                </tr>
                <tr className="bg-slate-50 font-bold text-slate-900">
                  <td className="px-4 py-2.5">Net Tax Payable (Helper)</td>
                  <td className="px-4 py-2.5 text-right">
                    {formatInrFromPaise(gstrData.net3b.taxablePaise, {
                      showDecimals: true,
                    })}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {formatInrFromPaise(gstrData.net3b.cgstPaise, {
                      showDecimals: true,
                    })}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {formatInrFromPaise(gstrData.net3b.sgstPaise, {
                      showDecimals: true,
                    })}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {formatInrFromPaise(gstrData.net3b.igstPaise, {
                      showDecimals: true,
                    })}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
