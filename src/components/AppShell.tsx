"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  Users,
  Package,
  FileText,
  FileSpreadsheet,
  FileMinus2,
  Repeat,
  Wallet,
  BarChart3,
  Settings,
  Menu,
  X,
  Info,
  Lock,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface FutureNavItem {
  label: string;
  milestone: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ACTIVE_NAV: NavItem[] = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Invoices", href: "/invoices", icon: FileText },
  { label: "Quotes", href: "/quotes", icon: FileSpreadsheet },
  { label: "Credit Notes", href: "/credit-notes", icon: FileMinus2 },
  { label: "Recurring", href: "/recurring", icon: Repeat },
  { label: "Payments / Dues", href: "/payments", icon: Wallet },
  { label: "Reports", href: "/reports", icon: BarChart3 },
  { label: "Business Profile", href: "/business-profile", icon: Building2 },
  { label: "Customers", href: "/customers", icon: Users },
  { label: "Items / Services", href: "/items", icon: Package },
];

const FUTURE_NAV: FutureNavItem[] = [
  { label: "Settings", milestone: "Milestone 5", icon: Settings },
];

function AdnexLogo() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700 shadow-sm">
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5 text-white"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 19L12 4L19 19" />
          <path d="M8.5 13.5H15.5" />
        </svg>
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-base font-bold tracking-tight text-slate-900">
            ADNEX
          </span>
          <span className="text-base font-medium text-blue-600">Invoice</span>
        </div>
        <p className="text-[11px] font-medium text-slate-500">
          Milestone 4 Preview
        </p>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { businessProfile } = useDemoStore();

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="focus:outline-none"
        >
          <AdnexLogo />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav
        className="flex-1 space-y-6 overflow-y-auto px-3 py-5"
        aria-label="Main Navigation"
      >
        <div>
          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </p>
          <ul className="space-y-1">
            {ACTIVE_NAV.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-blue-50 text-blue-700"
                        : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? "text-blue-600" : "text-slate-400"
                      }`}
                    />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        <div>
          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Coming Later
          </p>
          <ul className="space-y-1">
            {FUTURE_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.label}>
                  <div
                    aria-disabled="true"
                    title={`${item.label} — coming in ${item.milestone}`}
                    className="flex cursor-not-allowed items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-400 select-none"
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4 shrink-0 text-slate-300" />
                      <span>{item.label}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                      <Lock className="h-2.5 w-2.5" />
                      {item.milestone.replace("Milestone ", "M")}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      <div className="border-t border-slate-200 p-4">
        <div className="rounded-lg bg-slate-50 p-3 border border-slate-200/80">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Active Demo Business
          </p>
          <p className="mt-1 truncate text-sm font-semibold text-slate-800">
            {businessProfile.businessName || "ADNEX Demo Studio"}
          </p>
          <p className="truncate text-xs text-slate-500">
            {businessProfile.state} • Demo GSTIN
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex print:bg-white">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 print:hidden">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden print:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 max-w-[85vw]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-64 print:pl-0">
        {/* Mobile Header */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden print:hidden">
          <Link href="/" className="focus:outline-none">
            <AdnexLogo />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>

        {/* Demo Banner */}
        <div
          role="status"
          className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-amber-900 sm:px-6 lg:px-8 print:hidden"
        >
          <div className="mx-auto flex max-w-6xl items-center gap-2.5 text-xs sm:text-sm font-medium">
            <Info className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Milestone 4 preview — demo data saved locally in SQLite
              (data/adnex-invoice.db).
            </span>
          </div>
        </div>

        {/* Page Body */}
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 print:p-0">
          <div className="mx-auto max-w-6xl print:max-w-none">{children}</div>
        </main>
      </div>
    </div>
  );
}
