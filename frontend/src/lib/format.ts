/** Shared formatting helpers — industrial pass. */
export const inr = (v: number | string | null | undefined) =>
  "₹" + Number(v ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });

export const inr2 = (v: number | string | null | undefined) =>
  "₹" + Number(v ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";

export const fmtDateTime = (d?: string | null) =>
  d ? new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "—";

export const daysBetween = (a: Date, b: Date) =>
  Math.floor((b.getTime() - a.getTime()) / 86400000);

export const ageingBucket = (due?: string | null): string => {
  if (!due) return "—";
  const days = daysBetween(new Date(due), new Date());
  if (days <= 0) return "Not due";
  if (days <= 7) return "0–7 days";
  if (days <= 15) return "8–15 days";
  if (days <= 30) return "16–30 days";
  return "30+ days";
};

export const titleCase = (s?: string | null) =>
  (s ?? "—").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.join(","), ...rows.map((r) => headers.map((h) => esc(r[h])).join(","))].join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}
