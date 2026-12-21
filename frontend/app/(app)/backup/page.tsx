"use client";

import { useState } from "react";
import { api, errorText } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";

export default function BackupPage() {
  const { t } = usePrefs();
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<"merge" | "replace">("merge");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState("");

  async function download(format: "json" | "csv") {
    setDownloading(format);
    setError("");
    try {
      const res = await fetch(`/api/backup/export?format=${format}`, { credentials: "same-origin" });
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `family-tree-backup.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setDownloading("");
    }
  }

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");
    if (!file) {
      setError(t("backup.need_file"));
      return;
    }
    if (mode === "replace" && !window.confirm(t("backup.replace_warn"))) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const result = await api<{
        families: number; members: number; links: number; relationships: number; skipped: number;
      }>(`backup/import?mode=${mode}`, { method: "POST", body: form });
      setMessage(
        `${t("backup.result")}: ${result.families} families, ${result.members} members, ` +
        `${result.links} links, ${result.relationships} relationships, ${result.skipped} skipped.`
      );
      setFile(null);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("backup.title")}</h1>
        <p className="text-sm text-slate-500">{t("backup.subtitle")}</p>
      </div>

      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      {message && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</p>}

      <section className="card">
        <h2 className="mb-3 font-semibold">{t("backup.export")}</h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" onClick={() => download("json")}
            disabled={downloading !== ""}>
            {downloading === "json" ? "..." : t("backup.export_json")}
          </button>
          <button type="button" className="btn-outline" onClick={() => download("csv")}
            disabled={downloading !== ""}>
            {downloading === "csv" ? "..." : t("backup.export_csv")}
          </button>
        </div>
      </section>

      <form onSubmit={upload} className="card space-y-3">
        <h2 className="font-semibold">{t("backup.import")}</h2>
        <div>
          <label className="label" htmlFor="backup-file">{t("backup.file")}</label>
          <input id="backup-file" type="file" accept="application/json,.json"
            className="input file:mr-3 file:rounded file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </div>
        <div>
          <label className="label" htmlFor="backup-mode">{t("backup.mode")}</label>
          <select id="backup-mode" className="input" value={mode}
            onChange={(e) => setMode(e.target.value as "merge" | "replace")}>
            <option value="merge">{t("backup.merge")}</option>
            <option value="replace">{t("backup.replace")}</option>
          </select>
          {mode === "replace" && (
            <p className="mt-1 text-xs text-rose-600">{t("backup.replace_warn")}</p>
          )}
        </div>
        <button type="submit" className="btn-primary" disabled={busy || !file}>
          {busy ? t("common.loading") : t("backup.run")}
        </button>
      </form>
    </div>
  );
}
