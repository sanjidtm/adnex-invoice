"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useDemoStore } from "@/context/DemoStoreContext";
import { QuoteForm } from "@/components/QuoteForm";

export default function EditQuotePage() {
  const params = useParams<{ id: string }>();
  const { quotes } = useDemoStore();
  const quote = quotes.find((q) => q.id === params.id);

  if (!quote) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-lg font-semibold text-slate-900">
          Quote not found
        </h1>
        <Link
          href="/quotes"
          className="mt-4 inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to Quotes
        </Link>
      </div>
    );
  }

  return <QuoteForm mode="edit" initialQuote={quote} />;
}
