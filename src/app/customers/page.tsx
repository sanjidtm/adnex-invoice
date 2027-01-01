"use client";

import React, { useMemo, useState } from "react";
import { Search, UserPlus, Users, CheckCircle2 } from "lucide-react";
import { INDIAN_STATES } from "@/data/demo-data";
import { useDemoStore } from "@/context/DemoStoreContext";

export default function CustomersPage() {
  const { customers, addCustomer } = useDemoStore();
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);

  const [name, setName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [state, setState] = useState("Kerala");
  const [gstin, setGstin] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [formError, setFormError] = useState("");
  const [addedMessage, setAddedMessage] = useState("");

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.businessName.toLowerCase().includes(q) ||
        c.state.toLowerCase().includes(q) ||
        c.gstin.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
    );
  }, [customers, searchQuery]);

  const handleAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setAddedMessage("");

    if (!name.trim()) {
      setFormError("Contact name is required.");
      return;
    }
    if (!businessName.trim()) {
      setFormError("Business name is required.");
      return;
    }
    if (!state.trim()) {
      setFormError("State is required.");
      return;
    }
    if (!phone.trim() || phone.trim().length < 7) {
      setFormError("A valid phone number is required.");
      return;
    }
    const cleanGstin = gstin.trim().toUpperCase();
    if (cleanGstin && cleanGstin.length !== 15) {
      setFormError("GSTIN must be 15 characters if provided.");
      return;
    }

    addCustomer({
      name: name.trim(),
      businessName: businessName.trim(),
      state,
      gstin: cleanGstin,
      phone: phone.trim(),
      email: email.trim() || undefined,
    });

    setAddedMessage(`Added "${businessName.trim()}" to demo session.`);
    setName("");
    setBusinessName("");
    setState("Kerala");
    setGstin("");
    setPhone("");
    setEmail("");
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Customers
            </h1>
            <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              {customers.length} Demo
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Search fictional demo customers or add a new customer for this
            preview session.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowAddForm((prev) => !prev);
            setFormError("");
          }}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700"
        >
          <UserPlus className="h-4 w-4" />
          <span>{showAddForm ? "Close Form" : "Add Customer"}</span>
        </button>
      </div>

      {addedMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{addedMessage}</span>
        </div>
      )}

      {/* Add Customer Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddCustomer}
          className="rounded-xl border border-blue-200 bg-white p-5 sm:p-6 shadow-xs"
        >
          <h2 className="text-base font-semibold text-slate-900">
            New Demo Customer
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Saved locally in SQLite (data/adnex-invoice.db).
          </p>

          {formError && (
            <div
              role="alert"
              className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800"
            >
              {formError}
            </div>
          )}

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label
                htmlFor="cust-name"
                className="block text-sm font-medium text-slate-700"
              >
                Contact Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="cust-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Deepak Varma"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="cust-business"
                className="block text-sm font-medium text-slate-700"
              >
                Business Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="cust-business"
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. Cochin Demo Exports"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="cust-state"
                className="block text-sm font-medium text-slate-700"
              >
                State <span className="text-rose-500">*</span>
              </label>
              <select
                id="cust-state"
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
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
                htmlFor="cust-gstin"
                className="block text-sm font-medium text-slate-700"
              >
                GSTIN (optional)
              </label>
              <input
                id="cust-gstin"
                type="text"
                maxLength={15}
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
                placeholder="Leave blank if unregistered"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="cust-phone"
                className="block text-sm font-medium text-slate-700"
              >
                Phone <span className="text-rose-500">*</span>
              </label>
              <input
                id="cust-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 90000 00000"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="cust-email"
                className="block text-sm font-medium text-slate-700"
              >
                Email (optional)
              </label>
              <input
                id="cust-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="billing@demo.example"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Save Customer
            </button>
          </div>
        </form>
      )}

      {/* Search & List */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 p-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, business, state, GSTIN, or phone..."
              aria-label="Search customers"
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
        </div>

        {filteredCustomers.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <Users className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No matching demo customers
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try clearing your search or add a new customer above.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Business</th>
                  <th className="px-5 py-3">State</th>
                  <th className="px-5 py-3">GSTIN</th>
                  <th className="px-5 py-3">Phone</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCustomers.map((customer) => (
                  <tr key={customer.id} className="hover:bg-slate-50/60">
                    <td className="whitespace-nowrap px-5 py-3.5 font-medium text-slate-900">
                      {customer.name}
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">
                      <div>{customer.businessName}</div>
                      {customer.email && (
                        <div className="text-xs text-slate-400">
                          {customer.email}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">
                      {customer.state}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-slate-700">
                      {customer.gstin ? customer.gstin : "—"}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">
                      {customer.phone}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
