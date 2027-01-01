"use client";

import React, { createContext, useContext, useState } from "react";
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
  advanceDateByFrequency,
  computeInvoiceFinancials,
  getTodayIso,
  toPaise,
} from "@/lib/gst";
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

interface DemoStoreContextValue {
  businessProfile: BusinessProfile;
  customers: Customer[];
  items: ItemService[];
  invoices: Invoice[];
  quotes: Quote[];
  creditNotes: CreditNote[];
  recurringTemplates: RecurringTemplate[];
  payments: Payment[];
  updateBusinessProfile: (profile: BusinessProfile) => void;
  addCustomer: (customer: Omit<Customer, "id">) => void;
  addItem: (item: Omit<ItemService, "id">) => void;
  addInvoice: (invoice: Omit<Invoice, "id" | "createdAt">) => Invoice;
  updateInvoice: (
    id: string,
    invoice: Omit<Invoice, "id" | "createdAt">
  ) => void;
  markInvoiceAsSent: (id: string) => void;
  getNextInvoiceNumber: () => string;
  addQuote: (quote: Omit<Quote, "id" | "createdAt">) => Quote;
  updateQuote: (id: string, quote: Omit<Quote, "id" | "createdAt">) => void;
  convertQuoteToInvoice: (
    quoteId: string
  ) => { ok: true; invoice: Invoice } | { ok: false; error: string };
  getNextQuoteNumber: () => string;
  addCreditNote: (
    cn: Omit<CreditNote, "id" | "createdAt">
  ) => CreditNote;
  updateCreditNote: (
    id: string,
    cn: Omit<CreditNote, "id" | "createdAt">
  ) => void;
  issueCreditNote: (id: string) => void;
  getNextCreditNoteNumber: () => string;
  addRecurringTemplate: (
    tpl: Omit<RecurringTemplate, "id" | "createdAt">
  ) => RecurringTemplate;
  updateRecurringTemplate: (
    id: string,
    tpl: Omit<RecurringTemplate, "id" | "createdAt">
  ) => void;
  generateInvoiceFromTemplate: (
    templateId: string
  ) => { ok: true; invoice: Invoice } | { ok: false; error: string };
  addPayment: (
    payment: Omit<Payment, "id" | "createdAt">
  ) => { ok: true; payment: Payment } | { ok: false; error: string };
  deletePayment: (paymentId: string) => void;
}

const DemoStoreContext = createContext<DemoStoreContextValue | undefined>(
  undefined
);

function nextSeriesNumber(prefix: string, existingNumbers: string[], base: number): string {
  const maxNum = existingNumbers.reduce((max, numStr) => {
    const match = numStr.match(/(\d+)$/);
    if (!match) return max;
    const num = parseInt(match[1], 10);
    return Number.isFinite(num) && num > max ? num : max;
  }, base);
  return `${prefix}${maxNum + 1}`;
}

export function DemoStoreProvider({ children }: { children: React.ReactNode }) {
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

  const updateBusinessProfile = (profile: BusinessProfile) => {
    setBusinessProfile(profile);
  };

  const addCustomer = (customer: Omit<Customer, "id">) => {
    setCustomers((prev) => [{ ...customer, id: `cust-${Date.now()}` }, ...prev]);
  };

  const addItem = (item: Omit<ItemService, "id">) => {
    setItems((prev) => [{ ...item, id: `item-${Date.now()}` }, ...prev]);
  };

  const getNextInvoiceNumber = (): string =>
    nextSeriesNumber(
      "INV-",
      invoices.map((i) => i.invoiceNumber),
      2600
    );

  const getNextQuoteNumber = (): string =>
    nextSeriesNumber(
      "QT-",
      quotes.map((q) => q.quoteNumber),
      2600
    );

  const getNextCreditNoteNumber = (): string =>
    nextSeriesNumber(
      "CN-",
      creditNotes.map((c) => c.creditNoteNumber),
      2600
    );

  const addInvoice = (
    invoice: Omit<Invoice, "id" | "createdAt">
  ): Invoice => {
    const newInvoice: Invoice = {
      ...invoice,
      id: `inv-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setInvoices((prev) => [newInvoice, ...prev]);
    return newInvoice;
  };

  const updateInvoice = (
    id: string,
    invoice: Omit<Invoice, "id" | "createdAt">
  ) => {
    setInvoices((prev) =>
      prev.map((existing) =>
        existing.id === id ? { ...existing, ...invoice } : existing
      )
    );
  };

  const markInvoiceAsSent = (id: string) => {
    setInvoices((prev) =>
      prev.map((existing) =>
        existing.id === id ? { ...existing, status: "Sent" } : existing
      )
    );
  };

  const addQuote = (quote: Omit<Quote, "id" | "createdAt">): Quote => {
    const newQuote: Quote = {
      ...quote,
      id: `qt-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setQuotes((prev) => [newQuote, ...prev]);
    return newQuote;
  };

  const updateQuote = (
    id: string,
    quote: Omit<Quote, "id" | "createdAt">
  ) => {
    setQuotes((prev) =>
      prev.map((existing) =>
        existing.id === id ? { ...existing, ...quote } : existing
      )
    );
  };

  const convertQuoteToInvoice = (
    quoteId: string
  ): { ok: true; invoice: Invoice } | { ok: false; error: string } => {
    const quote = quotes.find((q) => q.id === quoteId);
    if (!quote) {
      return { ok: false, error: "Quote not found." };
    }
    if (quote.status === "Converted" || quote.convertedInvoiceId) {
      return { ok: false, error: "This quote has already been converted." };
    }
    if (quote.status !== "Sent" && quote.status !== "Accepted") {
      return {
        ok: false,
        error: "Only Sent or Accepted quotes can be converted to an invoice.",
      };
    }

    const today = getTodayIso();
    const dueDate = advanceDateByFrequency(today, "Monthly").slice(0, 10);
    const createdInvoice = addInvoice({
      invoiceNumber: getNextInvoiceNumber(),
      customerId: quote.customerId,
      invoiceDate: today,
      dueDate,
      taxType: quote.taxType,
      lines: quote.lines.map((l, idx) => ({
        ...l,
        id: `line-${Date.now()}-${idx}`,
      })),
      notes: quote.notes,
      terms: quote.terms,
      status: "Draft",
      sourceQuoteId: quote.id,
    });

    setQuotes((prev) =>
      prev.map((q) =>
        q.id === quote.id
          ? {
              ...q,
              status: "Converted",
              convertedInvoiceId: createdInvoice.id,
            }
          : q
      )
    );

    return { ok: true, invoice: createdInvoice };
  };

  const addCreditNote = (
    cn: Omit<CreditNote, "id" | "createdAt">
  ): CreditNote => {
    const newCn: CreditNote = {
      ...cn,
      id: `cn-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setCreditNotes((prev) => [newCn, ...prev]);
    return newCn;
  };

  const updateCreditNote = (
    id: string,
    cn: Omit<CreditNote, "id" | "createdAt">
  ) => {
    setCreditNotes((prev) =>
      prev.map((existing) =>
        existing.id === id ? { ...existing, ...cn } : existing
      )
    );
  };

  const issueCreditNote = (id: string) => {
    setCreditNotes((prev) =>
      prev.map((existing) =>
        existing.id === id ? { ...existing, status: "Issued" } : existing
      )
    );
  };

  const addRecurringTemplate = (
    tpl: Omit<RecurringTemplate, "id" | "createdAt">
  ): RecurringTemplate => {
    const newTpl: RecurringTemplate = {
      ...tpl,
      id: `rec-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setRecurringTemplates((prev) => [newTpl, ...prev]);
    return newTpl;
  };

  const updateRecurringTemplate = (
    id: string,
    tpl: Omit<RecurringTemplate, "id" | "createdAt">
  ) => {
    setRecurringTemplates((prev) =>
      prev.map((existing) =>
        existing.id === id ? { ...existing, ...tpl } : existing
      )
    );
  };

  const generateInvoiceFromTemplate = (
    templateId: string
  ): { ok: true; invoice: Invoice } | { ok: false; error: string } => {
    const tpl = recurringTemplates.find((t) => t.id === templateId);
    if (!tpl) {
      return { ok: false, error: "Recurring template not found." };
    }
    if (tpl.status !== "Active") {
      return { ok: false, error: "Only Active templates can generate invoices." };
    }

    const invoiceDate = tpl.nextInvoiceDate || getTodayIso();
    const dueObj = new Date(`${invoiceDate}T00:00:00`);
    dueObj.setDate(dueObj.getDate() + 15);
    const dueDate = `${dueObj.getFullYear()}-${String(
      dueObj.getMonth() + 1
    ).padStart(2, "0")}-${String(dueObj.getDate()).padStart(2, "0")}`;

    const createdInvoice = addInvoice({
      invoiceNumber: getNextInvoiceNumber(),
      customerId: tpl.customerId,
      invoiceDate,
      dueDate,
      taxType: tpl.taxType,
      lines: tpl.lines.map((l, idx) => ({
        ...l,
        id: `line-${Date.now()}-${idx}`,
      })),
      notes: tpl.notes,
      terms: tpl.terms,
      status: "Draft",
      sourceRecurringId: tpl.id,
    });

    const nextDate = advanceDateByFrequency(invoiceDate, tpl.frequency);
    setRecurringTemplates((prev) =>
      prev.map((t) =>
        t.id === tpl.id ? { ...t, nextInvoiceDate: nextDate } : t
      )
    );

    return { ok: true, invoice: createdInvoice };
  };

  const addPayment = (
    payment: Omit<Payment, "id" | "createdAt">
  ): { ok: true; payment: Payment } | { ok: false; error: string } => {
    const inv = invoices.find((i) => i.id === payment.invoiceId);
    if (!inv) {
      return { ok: false, error: "Invoice not found." };
    }
    if (inv.status === "Draft") {
      return {
        ok: false,
        error: "Cannot record payment against a Draft invoice. Mark it Sent first.",
      };
    }

    const amountPaise = toPaise(payment.amountInr);
    if (!Number.isFinite(payment.amountInr) || amountPaise <= 0) {
      return { ok: false, error: "Payment amount must be greater than zero." };
    }

    const customer = customers.find((c) => c.id === inv.customerId);
    const fin = computeInvoiceFinancials({
      invoice: inv,
      businessState: businessProfile.state,
      customerState: customer?.state ?? businessProfile.state,
      creditNotes,
      payments,
    });

    if (amountPaise > fin.balanceDuePaise) {
      return {
        ok: false,
        error: `Payment exceeds current balance due (₹${(
          fin.balanceDuePaise / 100
        ).toFixed(2)}).`,
      };
    }

    const newPayment: Payment = {
      ...payment,
      id: `pay-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setPayments((prev) => [newPayment, ...prev]);
    return { ok: true, payment: newPayment };
  };

  const deletePayment = (paymentId: string) => {
    setPayments((prev) => prev.filter((p) => p.id !== paymentId));
  };

  return (
    <DemoStoreContext.Provider
      value={{
        businessProfile,
        customers,
        items,
        invoices,
        quotes,
        creditNotes,
        recurringTemplates,
        payments,
        updateBusinessProfile,
        addCustomer,
        addItem,
        addInvoice,
        updateInvoice,
        markInvoiceAsSent,
        getNextInvoiceNumber,
        addQuote,
        updateQuote,
        convertQuoteToInvoice,
        getNextQuoteNumber,
        addCreditNote,
        updateCreditNote,
        issueCreditNote,
        getNextCreditNoteNumber,
        addRecurringTemplate,
        updateRecurringTemplate,
        generateInvoiceFromTemplate,
        addPayment,
        deletePayment,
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
