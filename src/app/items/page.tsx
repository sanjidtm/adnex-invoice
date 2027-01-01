"use client";

import React, { useMemo, useState } from "react";
import { Search, PlusCircle, Package, CheckCircle2 } from "lucide-react";
import { formatInr, GST_SLABS, ITEM_UNITS } from "@/data/demo-data";
import { useDemoStore } from "@/context/DemoStoreContext";
import { GstSlab } from "@/types/invoice";

export default function ItemsPage() {
  const { items, addItem } = useDemoStore();
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);

  const [name, setName] = useState("");
  const [hsnSac, setHsnSac] = useState("");
  const [unit, setUnit] = useState("Project");
  const [rateInput, setRateInput] = useState("");
  const [gstSlab, setGstSlab] = useState<GstSlab>(18);
  const [formError, setFormError] = useState("");
  const [addedMessage, setAddedMessage] = useState("");

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.hsnSac.toLowerCase().includes(q) ||
        item.unit.toLowerCase().includes(q) ||
        String(item.gstSlab).includes(q)
    );
  }, [items, searchQuery]);

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setAddedMessage("");

    if (!name.trim()) {
      setFormError("Item or service name is required.");
      return;
    }
    if (!hsnSac.trim() || hsnSac.trim().length < 4) {
      setFormError("HSN/SAC code is required (at least 4 characters).");
      return;
    }
    if (!unit.trim()) {
      setFormError("Unit is required.");
      return;
    }
    const parsedRate = Number(rateInput);
    if (!rateInput.trim() || Number.isNaN(parsedRate) || parsedRate <= 0) {
      setFormError("Please enter a valid positive rate in INR.");
      return;
    }
    if (!GST_SLABS.includes(gstSlab)) {
      setFormError("Please select a valid GST slab.");
      return;
    }

    addItem({
      name: name.trim(),
      hsnSac: hsnSac.trim(),
      unit,
      rateInr: Math.round(parsedRate * 100) / 100,
      gstSlab,
    });

    setAddedMessage(`Added "${name.trim()}" to demo items.`);
    setName("");
    setHsnSac("");
    setUnit("Project");
    setRateInput("");
    setGstSlab(18);
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Items &amp; Services
            </h1>
            <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              {items.length} Demo
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Search demo catalog items/services or add a new entry with HSN/SAC,
            INR rate, and GST slab.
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
          <PlusCircle className="h-4 w-4" />
          <span>{showAddForm ? "Close Form" : "Add Item / Service"}</span>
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

      {/* Add Item Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddItem}
          className="rounded-xl border border-blue-200 bg-white p-5 sm:p-6 shadow-xs"
        >
          <h2 className="text-base font-semibold text-slate-900">
            New Demo Item / Service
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

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="sm:col-span-2">
              <label
                htmlFor="item-name"
                className="block text-sm font-medium text-slate-700"
              >
                Item / Service Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="item-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. SEO Audit & Retainer"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="item-hsn"
                className="block text-sm font-medium text-slate-700"
              >
                HSN / SAC <span className="text-rose-500">*</span>
              </label>
              <input
                id="item-hsn"
                type="text"
                maxLength={8}
                value={hsnSac}
                onChange={(e) => setHsnSac(e.target.value)}
                placeholder="e.g. 998361"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="item-unit"
                className="block text-sm font-medium text-slate-700"
              >
                Unit <span className="text-rose-500">*</span>
              </label>
              <select
                id="item-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {ITEM_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:col-span-2 lg:col-span-1">
              <div>
                <label
                  htmlFor="item-rate"
                  className="block text-sm font-medium text-slate-700"
                >
                  Rate (INR) <span className="text-rose-500">*</span>
                </label>
                <input
                  id="item-rate"
                  type="number"
                  min="1"
                  step="any"
                  value={rateInput}
                  onChange={(e) => setRateInput(e.target.value)}
                  placeholder="5000"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="item-gst"
                  className="block text-sm font-medium text-slate-700"
                >
                  GST Slab <span className="text-rose-500">*</span>
                </label>
                <select
                  id="item-gst"
                  value={gstSlab}
                  onChange={(e) =>
                    setGstSlab(Number(e.target.value) as GstSlab)
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  {GST_SLABS.map((slab) => (
                    <option key={slab} value={slab}>
                      {slab}%
                    </option>
                  ))}
                </select>
              </div>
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
              Save Item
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
              placeholder="Search by item name, HSN/SAC, unit, or GST slab..."
              aria-label="Search items and services"
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <Package className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No matching demo items or services
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try clearing your search or add a new item above.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Item / Service</th>
                  <th className="px-5 py-3">HSN / SAC</th>
                  <th className="px-5 py-3">Unit</th>
                  <th className="px-5 py-3 text-right">Rate (INR)</th>
                  <th className="px-5 py-3 text-right">GST Slab</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5 font-medium text-slate-900">
                      {item.name}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-slate-700">
                      {item.hsnSac}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">
                      {item.unit}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right font-semibold text-slate-900">
                      {formatInr(item.rateInr)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {item.gstSlab}%
                      </span>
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
