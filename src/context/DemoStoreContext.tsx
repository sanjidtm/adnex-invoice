"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { DEFAULT_BUSINESS_PROFILE } from "@/data/demo-data";
import {
  AccountTransfer,
  AppSettings,
  BusinessProfile,
  CreditNote,
  Customer,
  Expense,
  ExpenseCategory,
  Invoice,
  ItemService,
  MoneyAccount,
  OtherIncome,
  Payment,
  Quote,
  RecurringExpenseTemplate,
  RecurringTemplate,
  UserAccount,
} from "@/types/invoice";
import type { DocCounterType, NumberingCounter, PersistedState } from "@/lib/db";
import type { LanguageCode } from "@/lib/i18n";

type MutateResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string };

interface DemoStoreContextValue {
  isLoaded: boolean;
  currentUser: UserAccount | null;
  language: LanguageCode;
  businessProfile: BusinessProfile;
  customers: Customer[];
  items: ItemService[];
  invoices: Invoice[];
  quotes: Quote[];
  creditNotes: CreditNote[];
  recurringTemplates: RecurringTemplate[];
  payments: Payment[];
  expenseCategories: ExpenseCategory[];
  expenses: Expense[];
  otherIncomes: OtherIncome[];
  accounts: MoneyAccount[];
  transfers: AccountTransfer[];
  recurringExpenses: RecurringExpenseTemplate[];
  counters: Record<DocCounterType, NumberingCounter>;
  appSettings: AppSettings;
  refreshState: () => Promise<void>;
  setLanguage: (lang: LanguageCode) => Promise<void>;
  logout: () => Promise<void>;
  updateBusinessProfile: (profile: BusinessProfile) => Promise<MutateResult>;
  addCustomer: (customer: Omit<Customer, "id">) => Promise<MutateResult<Customer>>;
  addItem: (item: Omit<ItemService, "id">) => Promise<MutateResult<ItemService>>;
  addInvoice: (invoice: Omit<Invoice, "id" | "createdAt">) => Promise<MutateResult<Invoice>>;
  updateInvoice: (
    id: string,
    invoice: Omit<Invoice, "id" | "createdAt">
  ) => Promise<MutateResult>;
  markInvoiceAsSent: (id: string) => Promise<MutateResult>;
  getNextInvoiceNumber: () => string;
  addQuote: (quote: Omit<Quote, "id" | "createdAt">) => Promise<MutateResult<Quote>>;
  updateQuote: (id: string, quote: Omit<Quote, "id" | "createdAt">) => Promise<MutateResult>;
  convertQuoteToInvoice: (quoteId: string) => Promise<MutateResult<Invoice>>;
  getNextQuoteNumber: () => string;
  addCreditNote: (cn: Omit<CreditNote, "id" | "createdAt">) => Promise<MutateResult<CreditNote>>;
  updateCreditNote: (
    id: string,
    cn: Omit<CreditNote, "id" | "createdAt">
  ) => Promise<MutateResult>;
  issueCreditNote: (id: string) => Promise<MutateResult>;
  getNextCreditNoteNumber: () => string;
  addRecurringTemplate: (
    tpl: Omit<RecurringTemplate, "id" | "createdAt">
  ) => Promise<MutateResult<RecurringTemplate>>;
  updateRecurringTemplate: (
    id: string,
    tpl: Omit<RecurringTemplate, "id" | "createdAt">
  ) => Promise<MutateResult>;
  generateInvoiceFromTemplate: (
    templateId: string
  ) => Promise<MutateResult<Invoice>>;
  addPayment: (
    payment: Omit<Payment, "id" | "createdAt" | "accountId"> & {
      accountId?: string;
    }
  ) => Promise<MutateResult<Payment>>;
  updatePaymentAccount: (
    paymentId: string,
    accountId: string
  ) => Promise<MutateResult>;
  deletePayment: (paymentId: string) => Promise<MutateResult>;
  addExpenseCategory: (name: string) => Promise<MutateResult<ExpenseCategory>>;
  updateExpenseCategory: (
    id: string,
    updates: { name?: string; isActive?: boolean }
  ) => Promise<MutateResult<ExpenseCategory>>;
  deleteExpenseCategory: (id: string) => Promise<MutateResult>;
  addExpense: (
    expense: Omit<Expense, "id" | "createdAt" | "accountId"> & {
      accountId?: string;
    }
  ) => Promise<MutateResult<Expense>>;
  updateExpense: (
    id: string,
    expense: Omit<Expense, "id" | "createdAt" | "accountId"> & {
      accountId?: string;
    }
  ) => Promise<MutateResult<Expense>>;
  deleteExpense: (id: string) => Promise<MutateResult>;
  addOtherIncome: (
    income: Omit<OtherIncome, "id" | "createdAt" | "accountId"> & {
      accountId?: string;
    }
  ) => Promise<MutateResult<OtherIncome>>;
  updateOtherIncome: (
    id: string,
    income: Omit<OtherIncome, "id" | "createdAt" | "accountId"> & {
      accountId?: string;
    }
  ) => Promise<MutateResult<OtherIncome>>;
  deleteOtherIncome: (id: string) => Promise<MutateResult>;
  addMoneyAccount: (
    account: Omit<MoneyAccount, "id" | "isActive" | "createdAt">
  ) => Promise<MutateResult<MoneyAccount>>;
  updateMoneyAccount: (
    id: string,
    updates: Partial<
      Pick<
        MoneyAccount,
        | "name"
        | "type"
        | "openingBalanceInr"
        | "openingDate"
        | "notes"
        | "isActive"
      >
    >
  ) => Promise<MutateResult<MoneyAccount>>;
  deleteMoneyAccount: (id: string) => Promise<MutateResult>;
  addTransfer: (
    transfer: Omit<AccountTransfer, "id" | "createdAt">
  ) => Promise<MutateResult<AccountTransfer>>;
  updateTransfer: (
    id: string,
    transfer: Omit<AccountTransfer, "id" | "createdAt">
  ) => Promise<MutateResult<AccountTransfer>>;
  deleteTransfer: (id: string) => Promise<MutateResult>;
  addRecurringExpense: (
    template: Omit<RecurringExpenseTemplate, "id" | "createdAt">
  ) => Promise<MutateResult<RecurringExpenseTemplate>>;
  updateRecurringExpense: (
    id: string,
    template: Omit<RecurringExpenseTemplate, "id" | "createdAt">
  ) => Promise<MutateResult<RecurringExpenseTemplate>>;
  deleteRecurringExpense: (id: string) => Promise<MutateResult>;
  recordRecurringExpense: (
    templateId: string,
    overrides?: {
      expectedDueDate?: string;
      expenseDate?: string;
      amountInr?: number;
      paymentMode?: Expense["paymentMode"];
      accountId?: string;
      notes?: string;
    }
  ) => Promise<MutateResult<{ expense: Expense; nextDueDate: string }>>;
  skipRecurringExpenseCycle: (
    templateId: string,
    expectedDueDate?: string
  ) => Promise<MutateResult>;
}

const DEFAULT_COUNTERS: Record<DocCounterType, NumberingCounter> = {
  invoice: { docType: "invoice", prefix: "INV-", nextNumber: 1001 },
  quote: { docType: "quote", prefix: "QT-", nextNumber: 1001 },
  credit_note: { docType: "credit_note", prefix: "CN-", nextNumber: 1001 },
};

const DEFAULT_SETTINGS: AppSettings = {
  defaultDueDays: 15,
  defaultTaxType: "no_gst",
};

const DemoStoreContext = createContext<DemoStoreContextValue | undefined>(
  undefined
);

export function DemoStoreProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isLoaded, setIsLoaded] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile>(
    DEFAULT_BUSINESS_PROFILE
  );
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [items, setItems] = useState<ItemService[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [creditNotes, setCreditNotes] = useState<CreditNote[]>([]);
  const [recurringTemplates, setRecurringTemplates] = useState<
    RecurringTemplate[]
  >([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<ExpenseCategory[]>(
    []
  );
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [otherIncomes, setOtherIncomes] = useState<OtherIncome[]>([]);
  const [accounts, setAccounts] = useState<MoneyAccount[]>([]);
  const [transfers, setTransfers] = useState<AccountTransfer[]>([]);
  const [recurringExpenses, setRecurringExpenses] = useState<
    RecurringExpenseTemplate[]
  >([]);
  const [counters, setCounters] =
    useState<Record<DocCounterType, NumberingCounter>>(DEFAULT_COUNTERS);
  const [appSettings, setAppSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  const applyState = useCallback(
    (state: PersistedState & { currentUser?: UserAccount }) => {
      setBusinessProfile(state.businessProfile);
      setCustomers(state.customers);
      setItems(state.items);
      setInvoices(state.invoices);
      setQuotes(state.quotes);
      setCreditNotes(state.creditNotes);
      setRecurringTemplates(state.recurringTemplates);
      setPayments(state.payments);
      setExpenseCategories(state.expenseCategories ?? []);
      setExpenses(state.expenses ?? []);
      setOtherIncomes(state.otherIncomes ?? []);
      setAccounts(state.accounts ?? []);
      setTransfers(state.transfers ?? []);
      setRecurringExpenses(state.recurringExpenses ?? []);
      if (state.counters) setCounters(state.counters);
      if (state.appSettings) setAppSettings(state.appSettings);
      if (state.currentUser) setCurrentUser(state.currentUser);
    },
    []
  );

  const refreshState = useCallback(async () => {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (res.status === 401) {
        setCurrentUser(null);
        if (pathname !== "/login" && pathname !== "/setup") {
          const setupRes = await fetch("/api/auth/setup", {
            cache: "no-store",
          });
          const setupJson = (await setupRes.json()) as { needsSetup?: boolean };
          router.replace(setupJson.needsSetup ? "/setup" : "/login");
        }
        return;
      }
      const data = (await res.json()) as PersistedState & {
        currentUser?: UserAccount;
      };
      if (data && data.businessProfile) {
        applyState(data);
      }
    } catch {
      // ignore network error
    } finally {
      setIsLoaded(true);
    }
  }, [applyState, pathname, router]);

  useEffect(() => {
    if (pathname === "/login" || pathname === "/setup") {
      setIsLoaded(true);
      return;
    }
    refreshState();
  }, [pathname, refreshState]);

  const setLanguage = useCallback(async (lang: LanguageCode) => {
    setCurrentUser((prev) => (prev ? { ...prev, language: lang } : prev));
    await fetch("/api/auth/language", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language: lang }),
    });
  }, []);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setCurrentUser(null);
    router.replace("/login");
  }, [router]);

  const mutate = useCallback(
    async <T = void>(
      action: string,
      payload: unknown
    ): Promise<MutateResult<T>> => {
      try {
        const res = await fetch("/api/mutate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, payload }),
        });
        if (res.status === 401) {
          setCurrentUser(null);
          router.replace("/login");
          return { ok: false, error: "Session expired. Please log in." };
        }
        const json = (await res.json()) as {
          ok: boolean;
          data?: T;
          state?: PersistedState;
          error?: string;
        };
        if (!res.ok || !json.ok) {
          return {
            ok: false,
            error: json.error ?? "Operation failed.",
          };
        }
        if (json.state) {
          applyState(json.state);
        }
        return { ok: true, data: json.data as T };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "Network error.",
        };
      }
    },
    [applyState, router]
  );

  const getNextInvoiceNumber = (): string => {
    const c = counters.invoice;
    return `${c.prefix}${c.nextNumber}`;
  };

  const getNextQuoteNumber = (): string => {
    const c = counters.quote;
    return `${c.prefix}${c.nextNumber}`;
  };

  const getNextCreditNoteNumber = (): string => {
    const c = counters.credit_note;
    return `${c.prefix}${c.nextNumber}`;
  };

  const language: LanguageCode = currentUser?.language ?? "en";

  return (
    <DemoStoreContext.Provider
      value={{
        isLoaded,
        currentUser,
        language,
        businessProfile,
        customers,
        items,
        invoices,
        quotes,
        creditNotes,
        recurringTemplates,
        payments,
        expenseCategories,
        expenses,
        otherIncomes,
        accounts,
        transfers,
        recurringExpenses,
        counters,
        appSettings,
        refreshState,
        setLanguage,
        logout,
        updateBusinessProfile: (profile) =>
          mutate("updateBusinessProfile", profile),
        addCustomer: (customer) => mutate<Customer>("addCustomer", customer),
        addItem: (item) => mutate<ItemService>("addItem", item),
        addInvoice: (invoice) => mutate<Invoice>("addInvoice", invoice),
        updateInvoice: (id, invoice) =>
          mutate("updateInvoice", { id, invoice }),
        markInvoiceAsSent: (id) => mutate("markInvoiceAsSent", { id }),
        getNextInvoiceNumber,
        addQuote: (quote) => mutate<Quote>("addQuote", quote),
        updateQuote: (id, quote) => mutate("updateQuote", { id, quote }),
        convertQuoteToInvoice: (quoteId) =>
          mutate<Invoice>("convertQuoteToInvoice", { quoteId }),
        getNextQuoteNumber,
        addCreditNote: (cn) => mutate<CreditNote>("addCreditNote", cn),
        updateCreditNote: (id, cn) => mutate("updateCreditNote", { id, cn }),
        issueCreditNote: (id) => mutate("issueCreditNote", { id }),
        getNextCreditNoteNumber,
        addRecurringTemplate: (tpl) =>
          mutate<RecurringTemplate>("addRecurringTemplate", tpl),
        updateRecurringTemplate: (id, tpl) =>
          mutate("updateRecurringTemplate", { id, tpl }),
        generateInvoiceFromTemplate: (templateId) =>
          mutate<Invoice>("generateInvoiceFromTemplate", { templateId }),
        addPayment: (payment) => mutate<Payment>("addPayment", payment),
        updatePaymentAccount: (paymentId, accountId) =>
          mutate("updatePaymentAccount", { paymentId, accountId }),
        deletePayment: (paymentId) => mutate("deletePayment", { paymentId }),
        addExpenseCategory: (name) =>
          mutate<ExpenseCategory>("addExpenseCategory", { name }),
        updateExpenseCategory: (id, updates) =>
          mutate<ExpenseCategory>("updateExpenseCategory", { id, ...updates }),
        deleteExpenseCategory: (id) =>
          mutate("deleteExpenseCategory", { id }),
        addExpense: (expense) => mutate<Expense>("addExpense", expense),
        updateExpense: (id, expense) =>
          mutate<Expense>("updateExpense", { id, expense }),
        deleteExpense: (id) => mutate("deleteExpense", { id }),
        addOtherIncome: (income) => mutate<OtherIncome>("addOtherIncome", income),
        updateOtherIncome: (id, income) =>
          mutate<OtherIncome>("updateOtherIncome", { id, income }),
        deleteOtherIncome: (id) => mutate("deleteOtherIncome", { id }),
        addMoneyAccount: (account) =>
          mutate<MoneyAccount>("addMoneyAccount", account),
        updateMoneyAccount: (id, updates) =>
          mutate<MoneyAccount>("updateMoneyAccount", { id, updates }),
        deleteMoneyAccount: (id) => mutate("deleteMoneyAccount", { id }),
        addTransfer: (transfer) =>
          mutate<AccountTransfer>("addTransfer", transfer),
        updateTransfer: (id, transfer) =>
          mutate<AccountTransfer>("updateTransfer", { id, transfer }),
        deleteTransfer: (id) => mutate("deleteTransfer", { id }),
        addRecurringExpense: (template) =>
          mutate<RecurringExpenseTemplate>("addRecurringExpense", template),
        updateRecurringExpense: (id, template) =>
          mutate<RecurringExpenseTemplate>("updateRecurringExpense", {
            id,
            template,
          }),
        deleteRecurringExpense: (id) => mutate("deleteRecurringExpense", { id }),
        recordRecurringExpense: (templateId, overrides) =>
          mutate("recordRecurringExpense", { templateId, overrides }),
        skipRecurringExpenseCycle: (templateId, expectedDueDate) =>
          mutate("skipRecurringExpenseCycle", { templateId, expectedDueDate }),
      }}
    >
      {children}
    </DemoStoreContext.Provider>
  );
}

export function useDemoStore(): DemoStoreContextValue {
  const ctx = useContext(DemoStoreContext);
  if (!ctx) {
    throw new Error("useDemoStore must be used within a DemoStoreProvider");
  }
  return ctx;
}
