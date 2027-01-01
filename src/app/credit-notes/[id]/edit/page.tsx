"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useDemoStore } from "@/context/DemoStoreContext";
import { CreditNoteForm } from "@/components/CreditNoteForm";

export default function EditCreditNotePage() {
  const params = useParams<{ id: string }>();
  const { creditNotes } = useDemoStore();
  const cn = creditNotes.find((c) => c.id === params.id);

  if (!cn) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-lg font-semibold text-slate-900">
          Credit note not found
        </h1>
        <Link
          href="/credit-notes"
          className="mt-4 inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to Credit Notes
        </Link>
      </div>
    );
  }

  return <CreditNoteForm mode="edit" initialCreditNote={cn} />;
}
