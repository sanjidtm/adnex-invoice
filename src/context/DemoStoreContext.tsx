"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  SEED_BUSINESS_PROFILE,
  SEED_CREDIT_NOTES,
  SEED_CUSTOMERS,
  SEED_INVOICES,
  SEED_ITEMS,
  SEED_PAYMENTS,
  SEED_QUOTES,
  SEED_RECURRING_TEMPLATES,
} from "@/data/demo-data";
import {
  BusinessProfile,
  CreditNote,
  Customer,
  Invoice,
  ItemService,
  Payment,
  Quote,
  RecurringTemplate,
} from "@/types/invoice";
import type { DocCounterType, NumberingCounter, PersistedState } from "@/lib/db";

type MutateResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string };

interface DemoStoreContextValue {
  isLoaded: boolean;
  businessProfile: BusinessProfile;
  customers: Customer[];
  items: ItemService[];
  invoices: Invoice[];
  quotes: Quote[];
  creditNotes: CreditNote[];
  recurringTemplates: RecurringTemplate[];
  payments: Payment[];
  counters: Record<DocCounterType, NumberingCounter>;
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
    payment: Omit<Payment, "id" | "createdAt">
  ) => Promise<MutateResult<Payment>>;
  deletePayment: (paymentId: string) => Promise<MutateResult>;
}

const DEFAULT_COUNTERS: Record<DocCounterType, NumberingCounter> = {
  invoice: { docType: "invoice", prefix: "INV-", nextNumber: 2605 },
  quote: { docType: "quote", prefix: "QT-", nextNumber: 2604 },
  credit_note: { docType: "credit_note", prefix: "CN-", nextNumber: 2602 },
};

const DemoStoreContext = createContext<DemoStoreContextValue | undefined>(
  undefined
);

export function DemoStoreProvider({ children }: { children: React.ReactNode }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile>(
    SEED_BUSINESS_PROFILE
  );
  const [customers, setCustomers] = useState<Customer[]>(SEED_CUSTOMERS);
  const [items, setItems] = useState<ItemService[]>(SEED_ITEMS);
  const [invoices, setInvoices] = useState<Invoice[]>(SEED_INVOICES);
  const [quotes, setQuotes] = useState<Quote[]>(SEED_QUOTES);
  const [creditNotes, setCreditNotes] = useState<CreditNote[]>(
    SEED_CREDIT_NOTES
  );
  const [recurringTemplates, setRecurringTemplates] = useState<
    RecurringTemplate[]
  >(SEED_RECURRING_TEMPLATES);
  const [payments, setPayments] = useState<Payment[]>(SEED_PAYMENTS);
  const [counters, setCounters] =
    useState<Record<DocCounterType, NumberingCounter>>(DEFAULT_COUNTERS);

  const applyState = useCallback((state: PersistedState) => {
    setBusinessProfile(state.businessProfile);
    setCustomers(state.customers);
    setItems(state.items);
    setInvoices(state.invoices);
    setQuotes(state.quotes);
    setCreditNotes(state.creditNotes);
    setRecurringTemplates(state.recurringTemplates);
    setPayments(state.payments);
    if (state.counters) {
      setCounters(state.counters);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/state", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: PersistedState) => {
        if (active && data && data.businessProfile) {
          applyState(data);
        }
      })
      .catch(() => {
        // fallback already seeded
      })
      .finally(() => {
        if (active) setIsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [applyState]);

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
    [applyState]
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

  return (
    <DemoStoreContext.Provider
      value={{
        isLoaded,
        businessProfile,
        customers,
        items,
        invoices,
        quotes,
        creditNotes,
        recurringTemplates,
        payments,
        counters,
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
        deletePayment: (paymentId) => mutate("deletePayment", { paymentId }),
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
