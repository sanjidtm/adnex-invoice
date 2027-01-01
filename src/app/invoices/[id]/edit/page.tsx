"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useDemoStore } from "@/context/DemoStoreContext";
import { InvoiceForm } from "@/components/InvoiceForm";

export default function EditInvoicePage() {
  const params = useParams<{ id: string }>();
  const { invoices } = useDemoStore();
  const invoice = invoices.find((inv) => inv.id === params.id);

  if (!invoice) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-lg font-semibold text-slate-900">
          Invoice not found
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          This demo invoice does not exist in the current session.
        </p>
        <Link
          href="/invoices"
          className="mt-4 inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Back to Invoices
        </Link>
      </div>
    );
  }

  return <InvoiceForm mode="edit" initialInvoice={invoice} />;
}
