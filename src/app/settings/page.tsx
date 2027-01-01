"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Hash,
  Save,
  Settings,
  ShieldAlert,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { t } from "@/lib/i18n";
import { InvoiceTaxType } from "@/types/invoice";

export default function SettingsPage() {
  const {
    currentUser,
    language,
    counters,
    appSettings,
    refreshState,
  } = useDemoStore();

  const [invPrefix, setInvPrefix] = useState(counters.invoice.prefix);
  const [invNext, setInvNext] = useState(String(counters.invoice.nextNumber));
  const [qtPrefix, setQtPrefix] = useState(counters.quote.prefix);
  const [qtNext, setQtNext] = useState(String(counters.quote.nextNumber));
  const [cnPrefix, setCnPrefix] = useState(counters.credit_note.prefix);
  const [cnNext, setCnNext] = useState(String(counters.credit_note.nextNumber));
  const [dueDays, setDueDays] = useState(String(appSettings.defaultDueDays));
  const [taxType, setTaxType] = useState<InvoiceTaxType>(
    appSettings.defaultTaxType
  );
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [resetConfirm, setResetConfirm] = useState("");
  const [resetMsg, setResetMsg] = useState("");
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    setInvPrefix(counters.invoice.prefix);
    setInvNext(String(counters.invoice.nextNumber));
    setQtPrefix(counters.quote.prefix);
    setQtNext(String(counters.quote.nextNumber));
    setCnPrefix(counters.credit_note.prefix);
    setCnNext(String(counters.credit_note.nextNumber));
    setDueDays(String(appSettings.defaultDueDays));
    setTaxType(appSettings.defaultTaxType);
  }, [counters, appSettings]);

  if (currentUser && currentUser.role === "Cashier") {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-rose-900">
        <div className="flex items-center gap-2 font-semibold">
          <ShieldAlert className="h-5 w-5 text-rose-600" />
          <span>Access Restricted</span>
        </div>
        <p className="mt-1 text-sm">
          Settings are only available to Owner and Admin roles.
        </p>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaved(false);

    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        appSettings: {
          defaultDueDays: Number(dueDays),
          defaultTaxType: taxType,
        },
        counters: {
          invoice: { prefix: invPrefix, nextNumber: Number(invNext) },
          quote: { prefix: qtPrefix, nextNumber: Number(qtNext) },
          credit_note: { prefix: cnPrefix, nextNumber: Number(cnNext) },
        },
      }),
    });
    const json = (await res.json()) as { ok: boolean; error?: string };
    if (!res.ok || !json.ok) {
      setError(json.error ?? "Failed to save settings.");
      return;
    }
    await refreshState();
    setSaved(true);
  };

  const handleResetDemo = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaved(false);
    setResetMsg("");

    if (resetConfirm.trim() !== "RESET") {
      setError('Please type "RESET" exactly to reset demo data.');
      return;
    }

    setResetting(true);
    try {
      const res = await fetch("/api/settings/reset-demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: resetConfirm.trim() }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        safetyBackupFilename?: string;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Demo reset failed.");
        return;
      }
      await refreshState();
      setResetConfirm("");
      setResetMsg(
        `Demo data reset to clean seeded defaults (safety backup: ${json.safetyBackupFilename ?? "saved"}).`
      );
    } catch {
      setError("Network error during demo reset.");
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t(language, "page_settings")}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure document numbering series, invoice defaults, and business
            profile.
          </p>
        </div>

        <Link
          href="/business-profile"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <Building2 className="h-4 w-4 text-blue-600" />
          <span>Edit Business Profile</span>
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {saved && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>Settings saved to SQLite database.</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Numbering Settings */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
          <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
            <Hash className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Document Numbering Series
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 p-4 space-y-3">
              <p className="text-xs font-bold uppercase text-slate-500">
                Invoices
              </p>
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Prefix
                </label>
                <input
                  type="text"
                  value={invPrefix}
                  onChange={(e) => setInvPrefix(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Next Number
                </label>
                <input
                  type="number"
                  min="1"
                  value={invNext}
                  onChange={(e) => setInvNext(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm"
                />
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-4 space-y-3">
              <p className="text-xs font-bold uppercase text-slate-500">
                Quotes
              </p>
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Prefix
                </label>
                <input
                  type="text"
                  value={qtPrefix}
                  onChange={(e) => setQtPrefix(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Next Number
                </label>
                <input
                  type="number"
                  min="1"
                  value={qtNext}
                  onChange={(e) => setQtNext(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm"
                />
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-4 space-y-3">
              <p className="text-xs font-bold uppercase text-slate-500">
                Credit Notes
              </p>
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Prefix
                </label>
                <input
                  type="text"
                  value={cnPrefix}
                  onChange={(e) => setCnPrefix(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Next Number
                </label>
                <input
                  type="number"
                  min="1"
                  value={cnNext}
                  onChange={(e) => setCnNext(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Invoice Defaults */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
          <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
            <Settings className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Invoice Defaults
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="default-due-days"
                className="block text-sm font-medium text-slate-700"
              >
                Default Due Days
              </label>
              <input
                id="default-due-days"
                type="number"
                min="0"
                max="365"
                value={dueDays}
                onChange={(e) => setDueDays(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="default-tax-type"
                className="block text-sm font-medium text-slate-700"
              >
                Default Tax Mode
              </label>
              <select
                id="default-tax-type"
                value={taxType}
                onChange={(e) => setTaxType(e.target.value as InvoiceTaxType)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
              >
                <option value="regular">Regular GST</option>
                <option value="no_gst">No GST</option>
                <option value="reverse_charge">Reverse Charge</option>
              </select>
            </div>
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Save className="h-4 w-4" />
            <span>Save Settings</span>
          </button>
        </div>
      </form>

      {/* Owner-only Demo Data Reset */}
      {currentUser?.role === "Owner" && (
        <form
          onSubmit={handleResetDemo}
          className="rounded-xl border border-rose-200 bg-white p-5 sm:p-6 shadow-xs space-y-4"
        >
          <div>
            <h2 className="text-base font-semibold text-rose-900">
              Reset Demo Data (Owner Only)
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Saves a safety backup first, then restores the coherent seeded
              fictional demo business, customers, items, invoices, quotes,
              credit notes, recurring templates, payments, and demo users.
            </p>
          </div>

          {resetMsg && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{resetMsg}</span>
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 max-w-xs">
              <label
                htmlFor="reset-demo-confirm"
                className="block text-xs font-medium text-slate-700"
              >
                Type <code>RESET</code> to confirm
              </label>
              <input
                id="reset-demo-confirm"
                type="text"
                value={resetConfirm}
                onChange={(e) => setResetConfirm(e.target.value)}
                placeholder="RESET"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={resetting}
              className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:bg-rose-400"
            >
              {resetting ? "Resetting..." : "Reset Demo Data"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
