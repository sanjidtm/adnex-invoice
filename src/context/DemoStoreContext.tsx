"use client";

import React, { createContext, useContext, useState } from "react";
import {
  SEED_BUSINESS_PROFILE,
  SEED_CUSTOMERS,
  SEED_INVOICES,
  SEED_ITEMS,
} from "@/data/demo-data";
import {
  BusinessProfile,
  Customer,
  Invoice,
  ItemService,
} from "@/types/invoice";

interface DemoStoreContextValue {
  businessProfile: BusinessProfile;
  customers: Customer[];
  items: ItemService[];
  invoices: Invoice[];
  updateBusinessProfile: (profile: BusinessProfile) => void;
  addCustomer: (customer: Omit<Customer, "id">) => void;
  addItem: (item: Omit<ItemService, "id">) => void;
  addInvoice: (invoice: Omit<Invoice, "id" | "createdAt">) => Invoice;
  updateInvoice: (id: string, invoice: Omit<Invoice, "id" | "createdAt">) => void;
  markInvoiceAsSent: (id: string) => void;
  getNextInvoiceNumber: () => string;
}

const DemoStoreContext = createContext<DemoStoreContextValue | undefined>(
  undefined
);

export function DemoStoreProvider({ children }: { children: React.ReactNode }) {
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile>(
    SEED_BUSINESS_PROFILE
  );
  const [customers, setCustomers] = useState<Customer[]>(SEED_CUSTOMERS);
  const [items, setItems] = useState<ItemService[]>(SEED_ITEMS);
  const [invoices, setInvoices] = useState<Invoice[]>(SEED_INVOICES);

  const updateBusinessProfile = (profile: BusinessProfile) => {
    setBusinessProfile(profile);
  };

  const addCustomer = (customer: Omit<Customer, "id">) => {
    const newCustomer: Customer = {
      ...customer,
      id: `cust-${Date.now()}`,
    };
    setCustomers((prev) => [newCustomer, ...prev]);
  };

  const addItem = (item: Omit<ItemService, "id">) => {
    const newItem: ItemService = {
      ...item,
      id: `item-${Date.now()}`,
    };
    setItems((prev) => [newItem, ...prev]);
  };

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

  const getNextInvoiceNumber = (): string => {
    const maxNum = invoices.reduce((max, inv) => {
      const match = inv.invoiceNumber.match(/(\d+)$/);
      if (!match) return max;
      const num = parseInt(match[1], 10);
      return Number.isFinite(num) && num > max ? num : max;
    }, 2600);
    return `INV-${maxNum + 1}`;
  };

  return (
    <DemoStoreContext.Provider
      value={{
        businessProfile,
        customers,
        items,
        invoices,
        updateBusinessProfile,
        addCustomer,
        addItem,
        addInvoice,
        updateInvoice,
        markInvoiceAsSent,
        getNextInvoiceNumber,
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
