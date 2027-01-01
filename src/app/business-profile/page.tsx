"use client";

import React, { useState } from "react";
import { Building2, CheckCircle2, Landmark, QrCode, FileText } from "lucide-react";
import { INDIAN_STATES } from "@/data/demo-data";
import { useDemoStore } from "@/context/DemoStoreContext";
import { BusinessProfile } from "@/types/invoice";

export default function BusinessProfilePage() {
  const { businessProfile, updateBusinessProfile } = useDemoStore();
  const [form, setForm] = useState<BusinessProfile>(businessProfile);
  const [error, setError] = useState<string>("");
  const [savedBanner, setSavedBanner] = useState<boolean>(false);

  const handleChange = (
    field: keyof BusinessProfile,
    value: string
  ) => {
    setSavedBanner(false);
    setError("");
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.businessName.trim()) {
      setError("Business name is required.");
      return;
    }
    if (!form.address.trim()) {
      setError("Business address is required.");
      return;
    }
    if (!form.state.trim()) {
      setError("State is required.");
      return;
    }
    if (form.gstin.trim() && form.gstin.trim().length !== 15) {
      setError("GSTIN should be 15 characters (or leave blank if unregistered).");
      return;
    }
    if (form.upiId.trim() && !form.upiId.includes("@")) {
      setError("UPI ID should look like name@bank (e.g. adnexdemo@demoupi).");
      return;
    }

    updateBusinessProfile({
      ...form,
      businessName: form.businessName.trim(),
      address: form.address.trim(),
      gstin: form.gstin.trim().toUpperCase(),
      upiId: form.upiId.trim(),
    });
    setSavedBanner(true);
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Business Profile
          </h1>
          <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-medium text-slate-700">
            Demo Business
          </span>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Configure fictional demo studio details, bank transfer info, UPI ID,
          and default invoice terms.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          {error}
        </div>
      )}

      {savedBanner && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            Demo business profile updated in session memory (not saved to a
            database yet).
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Identity & Address */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
          <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <Building2 className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Business Identity &amp; Tax Details
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="businessName"
                className="block text-sm font-medium text-slate-700"
              >
                Business Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="businessName"
                type="text"
                value={form.businessName}
                onChange={(e) => handleChange("businessName", e.target.value)}
                placeholder="e.g. ADNEX Demo Studio"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="address"
                className="block text-sm font-medium text-slate-700"
              >
                Registered Address <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="address"
                rows={2}
                value={form.address}
                onChange={(e) => handleChange("address", e.target.value)}
                placeholder="Street, city, PIN code"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="state"
                className="block text-sm font-medium text-slate-700"
              >
                State <span className="text-rose-500">*</span>
              </label>
              <select
                id="state"
                value={form.state}
                onChange={(e) => handleChange("state", e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="gstin"
                className="block text-sm font-medium text-slate-700"
              >
                GSTIN (Demo)
              </label>
              <input
                id="gstin"
                type="text"
                maxLength={15}
                value={form.gstin}
                onChange={(e) => handleChange("gstin", e.target.value)}
                placeholder="15-character demo GSTIN"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm uppercase text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>
        </section>

        {/* Bank & UPI */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
            <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <Landmark className="h-5 w-5 text-blue-600" />
              <h2 className="text-base font-semibold text-slate-900">
                Bank Details (Demo)
              </h2>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="bankName"
                  className="block text-sm font-medium text-slate-700"
                >
                  Bank Name
                </label>
                <input
                  id="bankName"
                  type="text"
                  value={form.bankName}
                  onChange={(e) => handleChange("bankName", e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="accountName"
                  className="block text-sm font-medium text-slate-700"
                >
                  Account Holder Name
                </label>
                <input
                  id="accountName"
                  type="text"
                  value={form.accountName}
                  onChange={(e) => handleChange("accountName", e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="accountNumber"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Account Number
                  </label>
                  <input
                    id="accountNumber"
                    type="text"
                    value={form.accountNumber}
                    onChange={(e) =>
                      handleChange("accountNumber", e.target.value)
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ifscCode"
                    className="block text-sm font-medium text-slate-700"
                  >
                    IFSC Code
                  </label>
                  <input
                    id="ifscCode"
                    type="text"
                    value={form.ifscCode}
                    onChange={(e) => handleChange("ifscCode", e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm uppercase text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="branch"
                  className="block text-sm font-medium text-slate-700"
                >
                  Branch
                </label>
                <input
                  id="branch"
                  type="text"
                  value={form.branch}
                  onChange={(e) => handleChange("branch", e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            </div>
          </section>

          <div className="space-y-6">
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
              <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3">
                <QrCode className="h-5 w-5 text-blue-600" />
                <h2 className="text-base font-semibold text-slate-900">
                  UPI Payment ID (Demo)
                </h2>
              </div>

              <div>
                <label
                  htmlFor="upiId"
                  className="block text-sm font-medium text-slate-700"
                >
                  Demo UPI ID
                </label>
                <input
                  id="upiId"
                  type="text"
                  value={form.upiId}
                  onChange={(e) => handleChange("upiId", e.target.value)}
                  placeholder="adnexdemo@demoupi"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  Used in Milestone 2 for demo UPI QR rendering on A4 invoices.
                </p>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
              <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3">
                <FileText className="h-5 w-5 text-blue-600" />
                <h2 className="text-base font-semibold text-slate-900">
                  Default Invoice Terms
                </h2>
              </div>

              <div>
                <label
                  htmlFor="invoiceTerms"
                  className="block text-sm font-medium text-slate-700"
                >
                  Terms &amp; Conditions
                </label>
                <textarea
                  id="invoiceTerms"
                  rows={4}
                  value={form.invoiceTerms}
                  onChange={(e) => handleChange("invoiceTerms", e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            </section>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          <button
            type="submit"
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          >
            Save Demo Profile
          </button>
        </div>
      </form>
    </div>
  );
}
