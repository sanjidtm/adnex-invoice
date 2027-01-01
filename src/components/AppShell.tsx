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
  UserCog,
  DatabaseBackup,
  Menu,
  X,
  Info,
  LogOut,
  Languages,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { t } from "@/lib/i18n";
import { UserRole } from "@/types/invoice";

interface NavItem {
  labelKey: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: UserRole[];
}

const ACTIVE_NAV: NavItem[] = [
  { labelKey: "nav_dashboard", href: "/", icon: LayoutDashboard },
  { labelKey: "nav_invoices", href: "/invoices", icon: FileText },
  { labelKey: "nav_quotes", href: "/quotes", icon: FileSpreadsheet },
  { labelKey: "nav_credit_notes", href: "/credit-notes", icon: FileMinus2 },
  { labelKey: "nav_recurring", href: "/recurring", icon: Repeat },
  { labelKey: "nav_payments", href: "/payments", icon: Wallet },
  {
    labelKey: "nav_reports",
    href: "/reports",
    icon: BarChart3,
    roles: ["Owner", "Admin"],
  },
  {
    labelKey: "nav_business_profile",
    href: "/business-profile",
    icon: Building2,
    roles: ["Owner", "Admin"],
  },
  { labelKey: "nav_customers", href: "/customers", icon: Users },
  { labelKey: "nav_items", href: "/items", icon: Package },
  {
    labelKey: "nav_settings",
    href: "/settings",
    icon: Settings,
    roles: ["Owner", "Admin"],
  },
  {
    labelKey: "nav_users",
    href: "/users",
    icon: UserCog,
    roles: ["Owner"],
  },
  {
    labelKey: "nav_backup",
    href: "/backup",
    icon: DatabaseBackup,
    roles: ["Owner", "Admin"],
  },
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
          Client Demo Ready
        </p>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isLoaded, businessProfile, currentUser, language, setLanguage, logout } =
    useDemoStore();

  if (pathname === "/login") {
    return <>{children}</>;
  }

  if (!isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          <p className="text-sm font-medium">Loading ADNEX Invoice…</p>
        </div>
      </div>
    );
  }

  const visibleNav = ACTIVE_NAV.filter(
    (item) =>
      !item.roles || (currentUser && item.roles.includes(currentUser.role))
  );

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
        className="flex-1 overflow-y-auto px-3 py-4"
        aria-label="Main Navigation"
      >
        <ul className="space-y-1">
          {visibleNav.map((item) => {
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
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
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
                  <span className="truncate">{t(language, item.labelKey)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-slate-200 p-4 pb-12">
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
      <div className="flex min-h-screen min-w-0 flex-1 flex-col overflow-x-hidden lg:pl-64 print:pl-0 print:overflow-visible">
        {/* Top Bar (User, Role, Language Toggle, Logout) */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8 print:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="lg:hidden min-w-0">
              <AdnexLogo />
            </div>
            {currentUser && (
              <div className="hidden lg:flex items-center gap-2 text-xs text-slate-600">
                <span className="font-semibold text-slate-900">
                  {currentUser.name}
                </span>
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-700 border border-blue-200">
                  {currentUser.role}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {currentUser && (
              <span className="lg:hidden rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 border border-blue-200">
                {currentUser.role}
              </span>
            )}

            <button
              type="button"
              onClick={() => setLanguage(language === "en" ? "ml" : "en")}
              title="Toggle English / Malayalam labels"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Languages className="h-3.5 w-3.5 text-blue-600" />
              <span>{language === "ml" ? "മലയാളം" : "EN"}</span>
            </button>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {t(language, "sign_out")}
              </span>
            </button>
          </div>
        </header>

        {/* Demo Banner */}
        <div
          role="status"
          className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-amber-900 sm:px-6 lg:px-8 print:hidden"
        >
          <div className="mx-auto flex max-w-6xl items-center gap-2 text-xs font-medium">
            <Info className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              ADNEX Invoice — Demo data saved locally in SQLite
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
