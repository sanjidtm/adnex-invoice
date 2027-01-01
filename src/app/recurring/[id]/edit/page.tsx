"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useDemoStore } from "@/context/DemoStoreContext";
import { RecurringForm } from "@/components/RecurringForm";

export default function EditRecurringPage() {
  const params = useParams<{ id: string }>();
  const { recurringTemplates } = useDemoStore();
  const tpl = recurringTemplates.find((t) => t.id === params.id);

  if (!tpl) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-lg font-semibold text-slate-900">
          Recurring template not found
        </h1>
        <Link
          href="/recurring"
          className="mt-4 inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to Recurring Templates
        </Link>
      </div>
    );
  }

  return <RecurringForm mode="edit" initialTemplate={tpl} />;
}
