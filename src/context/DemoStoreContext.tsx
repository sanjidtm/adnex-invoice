"use client";

import React, { createContext, useContext, useState } from "react";
import {
  SEED_BUSINESS_PROFILE,
  SEED_CUSTOMERS,
  SEED_ITEMS,
} from "@/data/demo-data";
import { BusinessProfile, Customer, ItemService } from "@/types/invoice";

interface DemoStoreContextValue {
  businessProfile: BusinessProfile;
  customers: Customer[];
  items: ItemService[];
  updateBusinessProfile: (profile: BusinessProfile) => void;
  addCustomer: (customer: Omit<Customer, "id">) => void;
  addItem: (item: Omit<ItemService, "id">) => void;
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

  return (
    <DemoStoreContext.Provider
      value={{
        businessProfile,
        customers,
        items,
        updateBusinessProfile,
        addCustomer,
        addItem,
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
