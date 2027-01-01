import { toPaise } from "@/lib/gst";
import {
  AccountTransfer,
  Customer,
  Expense,
  ExpenseCategory,
  Invoice,
  MoneyAccount,
  OtherIncome,
  Payment,
} from "@/types/invoice";

export function defaultAccountIdForPaymentMode(
  mode: string,
  accounts: MoneyAccount[]
): string {
  const active = accounts.filter((a) => a.isActive);
  const pool = active.length > 0 ? active : accounts;
  if (mode === "Cash") {
    return (
      pool.find((a) => a.id === "acc-cash")?.id ??
      pool.find((a) => a.type === "Cash")?.id ??
      pool[0]?.id ??
      "acc-cash"
    );
  }
  return (
    pool.find((a) => a.id === "acc-bank")?.id ??
    pool.find((a) => a.type === "Bank")?.id ??
    pool[0]?.id ??
    "acc-bank"
  );
}

export function computeAccountBalancePaise(
  account: MoneyAccount,
  payments: Payment[],
  otherIncomes: OtherIncome[],
  expenses: Expense[],
  transfers: AccountTransfer[]
): number {
  let balance = toPaise(account.openingBalanceInr);

  for (const p of payments) {
    if (p.accountId === account.id) {
      balance += toPaise(p.amountInr);
    }
  }
  for (const inc of otherIncomes) {
    if (inc.accountId === account.id) {
      balance += toPaise(inc.amountInr);
    }
  }
  for (const exp of expenses) {
    if (exp.accountId === account.id) {
      balance -= toPaise(exp.amountInr);
    }
  }
  for (const tr of transfers) {
    if (tr.toAccountId === account.id) {
      balance += toPaise(tr.amountInr);
    }
    if (tr.fromAccountId === account.id) {
      balance -= toPaise(tr.amountInr);
    }
  }

  return balance;
}

export interface LedgerEntry {
  id: string;
  date: string;
  createdAt: string;
  kind:
    | "Invoice Payment"
    | "Other Income"
    | "Expense"
    | "Transfer In"
    | "Transfer Out";
  description: string;
  modeOrCounterparty: string;
  deltaPaise: number;
  runningBalancePaise: number;
}

export function buildAccountLedger(params: {
  account: MoneyAccount;
  payments: Payment[];
  otherIncomes: OtherIncome[];
  expenses: Expense[];
  transfers: AccountTransfer[];
  accounts: MoneyAccount[];
  invoices: Invoice[];
  customers: Customer[];
  expenseCategories: ExpenseCategory[];
  fromDate?: string;
  toDate?: string;
}): {
  openingBalancePaise: number;
  priorBalancePaise: number;
  entries: LedgerEntry[];
  closingBalancePaise: number;
} {
  const {
    account,
    payments,
    otherIncomes,
    expenses,
    transfers,
    accounts,
    invoices,
    customers,
    expenseCategories,
    fromDate,
    toDate,
  } = params;

  const accNameMap = new Map(accounts.map((a) => [a.id, a.name]));
  const invMap = new Map(invoices.map((i) => [i.id, i]));
  const custMap = new Map(customers.map((c) => [c.id, c]));
  const catMap = new Map(expenseCategories.map((c) => [c.id, c.name]));

  const raw: Array<Omit<LedgerEntry, "runningBalancePaise">> = [];

  for (const p of payments) {
    if (p.accountId !== account.id) continue;
    const inv = invMap.get(p.invoiceId);
    const cust = inv ? custMap.get(inv.customerId) : undefined;
    raw.push({
      id: `pay-${p.id}`,
      date: p.paymentDate,
      createdAt: p.createdAt,
      kind: "Invoice Payment",
      description: inv
        ? `${inv.invoiceNumber}${cust ? ` — ${cust.businessName}` : ""}`
        : "Invoice Payment",
      modeOrCounterparty: p.mode + (p.note ? ` (${p.note})` : ""),
      deltaPaise: toPaise(p.amountInr),
    });
  }

  for (const inc of otherIncomes) {
    if (inc.accountId !== account.id) continue;
    raw.push({
      id: `inc-${inc.id}`,
      date: inc.incomeDate,
      createdAt: inc.createdAt,
      kind: "Other Income",
      description: `${inc.category}${
        inc.receivedFrom ? ` — ${inc.receivedFrom}` : ""
      }`,
      modeOrCounterparty: inc.paymentMode + (inc.reference ? ` (${inc.reference})` : ""),
      deltaPaise: toPaise(inc.amountInr),
    });
  }

  for (const exp of expenses) {
    if (exp.accountId !== account.id) continue;
    const catName = catMap.get(exp.categoryId) ?? "Expense";
    raw.push({
      id: `exp-${exp.id}`,
      date: exp.expenseDate,
      createdAt: exp.createdAt,
      kind: "Expense",
      description: `${catName}${exp.vendorName ? ` — ${exp.vendorName}` : ""}`,
      modeOrCounterparty: exp.paymentMode + (exp.reference ? ` (${exp.reference})` : ""),
      deltaPaise: -toPaise(exp.amountInr),
    });
  }

  for (const tr of transfers) {
    if (tr.toAccountId === account.id) {
      raw.push({
        id: `trin-${tr.id}`,
        date: tr.transferDate,
        createdAt: tr.createdAt,
        kind: "Transfer In",
        description: `From ${accNameMap.get(tr.fromAccountId) ?? "Account"}`,
        modeOrCounterparty: tr.notes || "Internal transfer",
        deltaPaise: toPaise(tr.amountInr),
      });
    }
    if (tr.fromAccountId === account.id) {
      raw.push({
        id: `trout-${tr.id}`,
        date: tr.transferDate,
        createdAt: tr.createdAt,
        kind: "Transfer Out",
        description: `To ${accNameMap.get(tr.toAccountId) ?? "Account"}`,
        modeOrCounterparty: tr.notes || "Internal transfer",
        deltaPaise: -toPaise(tr.amountInr),
      });
    }
  }

  raw.sort((a, b) => {
    const d = a.date.localeCompare(b.date);
    if (d !== 0) return d;
    return a.createdAt.localeCompare(b.createdAt);
  });

  const openingBalancePaise = toPaise(account.openingBalanceInr);
  let running = openingBalancePaise;
  let priorBalancePaise = openingBalancePaise;
  const entries: LedgerEntry[] = [];

  for (const item of raw) {
    running += item.deltaPaise;
    if (fromDate && item.date < fromDate) {
      priorBalancePaise = running;
      continue;
    }
    if (toDate && item.date > toDate) {
      continue;
    }
    entries.push({
      ...item,
      runningBalancePaise: running,
    });
  }

  return {
    openingBalancePaise,
    priorBalancePaise,
    entries,
    closingBalancePaise:
      entries.length > 0
        ? entries[entries.length - 1].runningBalancePaise
        : priorBalancePaise,
  };
}
