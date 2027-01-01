"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  ShieldAlert,
  UserPlus,
  Users,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { t } from "@/lib/i18n";
import { ActivityLogEntry, UserAccount, UserRole } from "@/types/invoice";

export default function UsersPage() {
  const { currentUser, language } = useDemoStore();
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [activity, setActivity] = useState<ActivityLogEntry[]>([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Add user form
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<UserRole>("Cashier");
  const [password, setPassword] = useState("");

  // Reset password inline
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");

  const loadData = useCallback(async () => {
    const [uRes, aRes] = await Promise.all([
      fetch("/api/users", { cache: "no-store" }),
      fetch("/api/activity", { cache: "no-store" }),
    ]);
    if (uRes.ok) {
      const uJson = (await uRes.json()) as { users: UserAccount[] };
      setUsers(uJson.users);
    }
    if (aRes.ok) {
      const aJson = (await aRes.json()) as { entries: ActivityLogEntry[] };
      setActivity(aJson.entries);
    }
  }, []);

  useEffect(() => {
    if (currentUser?.role === "Owner") {
      loadData();
    }
  }, [currentUser?.role, loadData]);

  if (currentUser && currentUser.role !== "Owner") {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-rose-900">
        <div className="flex items-center gap-2 font-semibold">
          <ShieldAlert className="h-5 w-5 text-rose-600" />
          <span>Access Restricted</span>
        </div>
        <p className="mt-1 text-sm">
          User management and activity logs are only available to the Owner.
        </p>
      </div>
    );
  }

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add",
        name,
        email,
        role,
        password,
      }),
    });
    const json = (await res.json()) as {
      ok: boolean;
      users?: UserAccount[];
      error?: string;
    };
    if (!res.ok || !json.ok) {
      setError(json.error ?? "Could not add user.");
      return;
    }
    if (json.users) setUsers(json.users);
    setSuccess(`Added user ${email}.`);
    setName("");
    setEmail("");
    setPassword("");
  };

  const handleToggleActive = async (user: UserAccount) => {
    setError("");
    setSuccess("");
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "toggleActive",
        userId: user.id,
        isActive: !user.isActive,
      }),
    });
    const json = (await res.json()) as {
      ok: boolean;
      users?: UserAccount[];
      error?: string;
    };
    if (!res.ok || !json.ok) {
      setError(json.error ?? "Could not update user status.");
      return;
    }
    if (json.users) setUsers(json.users);
    setSuccess(
      `${user.email} is now ${!user.isActive ? "active" : "inactive"}.`
    );
  };

  const handleResetPassword = async (userId: string) => {
    setError("");
    setSuccess("");
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "resetPassword",
        userId,
        password: newPassword,
      }),
    });
    const json = (await res.json()) as { ok: boolean; error?: string };
    if (!res.ok || !json.ok) {
      setError(json.error ?? "Password reset failed.");
      return;
    }
    setResetUserId(null);
    setNewPassword("");
    setSuccess("Password updated.");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {t(language, "page_users")}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage Owner, Admin, and Cashier accounts and review recent system
          activity.
        </p>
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

      {success && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{success}</span>
        </div>
      )}

      {/* Add User Form */}
      <form
        onSubmit={handleAddUser}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
          <UserPlus className="h-5 w-5 text-blue-600" />
          <h2 className="text-base font-semibold text-slate-900">Add User</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Staff Name"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Email *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="staff@adnex-demo.local"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Role
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="Cashier">Cashier</option>
              <option value="Admin">Admin</option>
              <option value="Owner">Owner</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Password (min 6) *
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Create User
            </button>
          </div>
        </div>
      </form>

      {/* Users Table */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
          <Users className="h-4 w-4 text-blue-600" />
          <h2 className="text-base font-semibold text-slate-900">
            Users ({users.length})
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {u.name}
                    {currentUser?.id === u.id && (
                      <span className="ml-2 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                        You
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {u.email}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        u.isActive
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-rose-200 bg-rose-50 text-rose-700"
                      }`}
                    >
                      {u.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(u)}
                        className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {u.isActive ? "Deactivate" : "Activate"}
                      </button>

                      {resetUserId === u.id ? (
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="password"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="New pass"
                            className="w-28 rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleResetPassword(u.id)}
                            className="rounded bg-blue-600 px-2 py-1 text-xs font-semibold text-white"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setResetUserId(null)}
                            className="rounded border border-slate-300 px-2 py-1 text-xs"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setResetUserId(u.id);
                            setNewPassword("");
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <KeyRound className="h-3 w-3" />
                          <span>Reset Password</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Activity Log */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
          <Activity className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base font-semibold text-slate-900">
            Recent Activity Log
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">User</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activity.map((entry) => (
                <tr key={entry.id}>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-slate-500">
                    {entry.createdAt.replace("T", " ").slice(0, 19)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-medium text-slate-800">
                    {entry.userName} ({entry.userRole})
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-blue-700">
                    {entry.action}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{entry.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
