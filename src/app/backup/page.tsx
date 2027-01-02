"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  DatabaseBackup,
  Download,
  ShieldAlert,
  Upload,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { t } from "@/lib/i18n";
import type { BackupFileInfo } from "@/lib/db";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function BackupPage() {
  const router = useRouter();
  const { currentUser, language } = useDemoStore();
  const [backups, setBackups] = useState<BackupFileInfo[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [confirmText, setConfirmText] = useState("");
  const [error, setError] = useState("");
  const [restoring, setRestoring] = useState(false);

  const loadBackups = useCallback(async () => {
    const res = await fetch("/api/backup", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { backups: BackupFileInfo[] };
      setBackups(json.backups);
    }
  }, []);

  useEffect(() => {
    if (currentUser && currentUser.role !== "Cashier") {
      loadBackups();
    }
  }, [currentUser, loadBackups]);

  if (currentUser && currentUser.role === "Cashier") {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-rose-900">
        <div className="flex items-center gap-2 font-semibold">
          <ShieldAlert className="h-5 w-5 text-rose-600" />
          <span>Access Restricted</span>
        </div>
        <p className="mt-1 text-sm">
          Backup and restore are not available for Cashier accounts.
        </p>
      </div>
    );
  }

  const handleDownloadBackup = async () => {
    setError("");
    const res = await fetch("/api/backup/download");
    if (!res.ok) {
      setError("Failed to download backup.");
      return;
    }
    const blob = await res.blob();
    const disposition = res.headers.get("Content-Disposition") ?? "";
    const match = disposition.match(/filename="([^"]+)"/);
    const filename = match?.[1] ?? "adnex-invoice-backup.zip";
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    await loadBackups();
  };

  const handleRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!file) {
      setError("Please select a .zip or .db backup file.");
      return;
    }
    if (confirmText.trim() !== "RESTORE") {
      setError('Please type "RESTORE" exactly to confirm.');
      return;
    }

    setRestoring(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("confirm", confirmText.trim());
      const res = await fetch("/api/backup/restore", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: string;
        requireRelogin?: boolean;
      };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Restore failed.");
        setRestoring(false);
        return;
      }
      router.replace("/login");
    } catch {
      setError("Network error during restore.");
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {t(language, "page_backup")}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Download a timestamped SQLite backup or restore from a previous
          backup file (Owner only).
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

      {/* Download Backup (Owner / Admin) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Download Database Backup
            </h2>
            <p className="text-xs text-slate-500">
              Creates a ZIP backup (SQLite database + bill attachments) and
              downloads it.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Download className="h-4 w-4" />
            <span>Download Backup (.zip)</span>
          </button>
        </div>

        <div className="border-t border-slate-100 pt-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Local Backups ({backups.length})
          </h3>
          {backups.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">
              No local backup files yet.
            </p>
          ) : (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2">Filename</th>
                    <th className="py-2">Created</th>
                    <th className="py-2 text-right">Size</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {backups.map((b) => (
                    <tr key={b.filename}>
                      <td className="py-2 font-mono text-slate-800">
                        {b.filename}
                      </td>
                      <td className="py-2 text-slate-600">
                        {b.createdAt.replace("T", " ").slice(0, 19)}
                      </td>
                      <td className="py-2 text-right font-mono text-slate-600">
                        {formatBytes(b.sizeBytes)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Restore (Owner only) */}
      {currentUser?.role === "Owner" ? (
        <form
          onSubmit={handleRestore}
          className="rounded-xl border border-amber-200 bg-white p-5 sm:p-6 shadow-xs space-y-4"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <DatabaseBackup className="h-5 w-5 text-amber-600" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Restore from Backup (Owner Only)
              </h2>
              <p className="text-xs text-slate-500">
                Validates SQLite schema first, saves a safety backup of current
                data, then restores and logs you out.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="restore-file"
                className="block text-sm font-medium text-slate-700"
              >
                Backup File (.zip or .db)
              </label>
              <input
                id="restore-file"
                type="file"
                accept=".zip,.db"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="mt-1.5 block w-full text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
              />
            </div>

            <div>
              <label
                htmlFor="restore-confirm"
                className="block text-sm font-medium text-slate-700"
              >
                Type <code>RESTORE</code> to confirm
              </label>
              <input
                id="restore-confirm"
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="RESTORE"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={restoring}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-700 disabled:bg-amber-400"
          >
            <Upload className="h-4 w-4" />
            <span>
              {restoring ? "Validating & Restoring..." : "Restore Database"}
            </span>
          </button>
        </form>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
          Database restore is restricted to the Owner role.
        </div>
      )}
    </div>
  );
}
