"use client";

/**
 * Industrial SaaS primitives — shared by every rebuilt module page.
 * DataTable (search / filter / sort / paginate / bulk / CSV export),
 * KpiStrip, StatusPill, Tabs, AuditTimeline, FormSection, Breadcrumbs.
 * Keep the light saffron design system; density is professional, not playful.
 */
import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Download,
  Search, Inbox,
} from "lucide-react";
import { Badge, Button, type Accent } from "./primitives";
import { downloadCsv, fmtDateTime, titleCase } from "../../lib/format";

/* ---------------- Status system ---------------- */
const STATUS_ACCENT: Record<string, Accent | "neutral"> = {
  paid: "green", resolved: "green", closed: "neutral", approved: "green",
  active: "green", present: "green", occupied: "violet", verified: "green",
  completed: "green", collected: "green", checked_in: "teal", confirmed: "green",
  pending: "amber", open: "blue", in_progress: "amber", assigned: "violet",
  partially_paid: "amber", partial: "amber", notice: "amber", reserved: "blue",
  draft: "neutral", sent: "blue", generated: "blue", scheduled: "blue",
  overdue: "rose", rejected: "rose", absent: "rose", breached: "rose",
  escalated: "rose", vacant: "green", available: "green", maintenance: "amber",
  low_stock: "rose", out_of_stock: "rose", in_stock: "green", held: "violet",
  refunded: "teal", partially_refunded: "amber", fully_refunded: "teal",
  vacated: "neutral", inactive: "neutral", cancelled: "neutral", waived: "neutral",
  skipped: "neutral", claimed: "teal", unclaimed: "amber", expired: "rose",
  on_leave: "blue", leave: "blue", sos: "rose", inside: "teal", outside: "neutral",
  checked_out: "neutral", due: "amber", unpaid: "rose", upcoming: "blue",
};

export function StatusPill({ status }: { status?: string | null }) {
  const key = (status ?? "").toLowerCase().replace(/[\s-]/g, "_");
  return <Badge accent={STATUS_ACCENT[key] ?? "neutral"} dot>{titleCase(status)}</Badge>;
}

/* ---------------- KPI strip ---------------- */
export interface Kpi { label: string; value: React.ReactNode; sub?: string; accent?: Accent; icon?: React.ReactNode }
export function KpiStrip({ kpis }: { kpis: Kpi[] }) {
  return (
    <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {kpis.map((k) => (
        <div key={k.label} className="card px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-textMuted">{k.label}</p>
            {k.icon}
          </div>
          <p className="mt-1 font-display text-2xl font-extrabold leading-none text-textPrimary">{k.value}</p>
          {k.sub && <p className="mt-1 text-xs text-textSecondary">{k.sub}</p>}
        </div>
      ))}
    </div>
  );
}

/* ---------------- Breadcrumbs ---------------- */
export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1.5 text-[13px] text-textSecondary">
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <ChevronRight size={13} className="text-textMuted" aria-hidden />}
          {it.href
            ? <Link href={it.href} className="font-medium hover:text-primary-700">{it.label}</Link>
            : <span className="font-semibold text-textPrimary">{it.label}</span>}
        </span>
      ))}
    </nav>
  );
}

/* ---------------- Tabs ---------------- */
export function Tabs({ tabs, active, onChange }: {
  tabs: { key: string; label: string; count?: number }[];
  active: string; onChange: (k: string) => void;
}) {
  return (
    <div className="mb-4 flex flex-wrap gap-1 border-b border-border" role="tablist">
      {tabs.map((t) => (
        <button key={t.key} role="tab" aria-selected={active === t.key} onClick={() => onChange(t.key)}
          className={`-mb-px border-b-2 px-3.5 py-2 text-sm font-semibold transition-colors ${
            active === t.key
              ? "border-primary-500 text-primary-700"
              : "border-transparent text-textSecondary hover:text-textPrimary"}`}>
          {t.label}
          {t.count !== undefined && (
            <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[11px] font-bold text-textSecondary">{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/* ---------------- DataTable ---------------- */
export interface Column<T> {
  key: string; header: string; sortable?: boolean; className?: string;
  render?: (row: T) => React.ReactNode;
  value?: (row: T) => string | number;
}
export interface FilterDef { key: string; label: string; options: { value: string; label: string }[] }

export function DataTable<T extends { id: string }>({
  rows, columns, loading, error, onRetry, searchKeys, filters, filterFn,
  rowHref, bulkActions, exportName, pageSize = 15, emptyTitle = "Nothing here yet",
  emptyMessage, toolbarExtra,
}: {
  rows: T[]; columns: Column<T>[]; loading?: boolean; error?: string | null;
  onRetry?: () => void;
  searchKeys?: (row: T) => string;
  filters?: FilterDef[];
  filterFn?: (row: T, active: Record<string, string>) => boolean;
  rowHref?: (row: T) => string;
  bulkActions?: { label: string; onClick: (rows: T[]) => void; danger?: boolean }[];
  exportName?: string; pageSize?: number;
  emptyTitle?: string; emptyMessage?: string; toolbarExtra?: React.ReactNode;
}) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState<Record<string, string>>({});
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<1 | -1>(1);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    let out = rows;
    if (q && searchKeys) out = out.filter((r) => searchKeys(r).toLowerCase().includes(q.toLowerCase()));
    if (filterFn) out = out.filter((r) => filterFn(r, active));
    if (sortKey) {
      const col = columns.find((c) => c.key === sortKey);
      const val = (r: T) => col?.value ? col.value(r) : String((r as Record<string, unknown>)[sortKey] ?? "");
      out = [...out].sort((a, b) => {
        const va = val(a), vb = val(b);
        return (typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb))) * sortDir;
      });
    }
    return out;
  }, [rows, q, active, sortKey, sortDir, columns, searchKeys, filterFn]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const allSelected = pageRows.length > 0 && pageRows.every((r) => selected.has(r.id));

  const toggleSort = (key: string) => {
    if (sortKey === key) setSortDir((d) => (d === 1 ? -1 : 1));
    else { setSortKey(key); setSortDir(1); }
  };
  const toggleRow = (id: string) => setSelected((s) => {
    const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n;
  });

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2.5 border-b border-border px-4 py-3">
        <label className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" aria-hidden />
          <input className="input !py-2 pl-9" placeholder="Search…" value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search table" />
        </label>
        {(filters ?? []).map((f) => (
          <select key={f.key} className="input !w-auto !py-2" aria-label={f.label}
            value={active[f.key] ?? ""}
            onChange={(e) => { setActive((a) => ({ ...a, [f.key]: e.target.value })); setPage(1); }}>
            <option value="">{f.label}: All</option>
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ))}
        <div className="ml-auto flex items-center gap-2">
          {toolbarExtra}
          {exportName && (
            <Button variant="secondary" size="sm" disabled={!filtered.length}
              onClick={() => downloadCsv(exportName, filtered.map((r) =>
                Object.fromEntries(columns.map((c) => [c.header, c.value ? c.value(r) : String((r as Record<string, unknown>)[c.key] ?? "")]))))}>
              <Download size={14} aria-hidden /> CSV
            </Button>
          )}
        </div>
      </div>

      {selected.size > 0 && bulkActions && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-primary-50 px-4 py-2 text-sm">
          <span className="font-semibold text-primary-700">{selected.size} selected</span>
          {bulkActions.map((b) => (
            <Button key={b.label} size="sm" variant={b.danger ? "danger" : "secondary"}
              onClick={() => { b.onClick(rows.filter((r) => selected.has(r.id))); setSelected(new Set()); }}>
              {b.label}
            </Button>
          ))}
          <button className="ml-auto text-xs font-semibold text-textSecondary hover:text-textPrimary"
            onClick={() => setSelected(new Set())}>Clear</button>
        </div>
      )}

      <div className="table-wrap !border-0">
        <table className="table">
          <thead className="sticky top-0 z-10">
            <tr>
              {bulkActions && (
                <th className="w-10">
                  <input type="checkbox" aria-label="Select all on page" checked={allSelected}
                    onChange={() => setSelected(allSelected ? new Set() : new Set(pageRows.map((r) => r.id)))} />
                </th>
              )}
              {columns.map((c) => (
                <th key={c.key} className={c.className}>
                  {c.sortable ? (
                    <button className="inline-flex items-center gap-1 font-inherit hover:text-primary-700"
                      onClick={() => toggleSort(c.key)} aria-label={`Sort by ${c.header}`}>
                      {c.header}
                      {sortKey === c.key
                        ? (sortDir === 1 ? <ArrowUp size={12} aria-hidden /> : <ArrowDown size={12} aria-hidden />)
                        : <ArrowUpDown size={12} className="opacity-40" aria-hidden />}
                    </button>
                  ) : c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && Array.from({ length: 6 }).map((_, i) => (
              <tr key={i}><td colSpan={columns.length + 1}><div className="skeleton h-5 w-full" /></td></tr>
            ))}
            {!loading && pageRows.map((row) => (
              <tr key={row.id} className={rowHref ? "cursor-pointer" : undefined}
                onClick={rowHref ? () => { window.location.href = rowHref(row); } : undefined}>
                {bulkActions && (
                  <td onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" aria-label="Select row" checked={selected.has(row.id)}
                      onChange={() => toggleRow(row.id)} />
                  </td>
                )}
                {columns.map((c) => (
                  <td key={c.key} className={c.className}>
                    {c.render ? c.render(row) : String((row as Record<string, unknown>)[c.key] ?? "—")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && error && (
          <div className="px-4 py-10 text-center" role="alert">
            <p className="font-semibold text-error">{error}</p>
            {onRetry && <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>Try again</Button>}
          </div>
        )}
        {!loading && !error && filtered.length === 0 && (
          <div className="px-4 py-12 text-center">
            <Inbox size={28} className="mx-auto text-textMuted" aria-hidden />
            <p className="mt-2 font-display font-bold text-textPrimary">{emptyTitle}</p>
            {emptyMessage && <p className="mx-auto mt-1 max-w-sm text-sm text-textSecondary">{emptyMessage}</p>}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2.5 text-[13px] text-textSecondary">
        <span>{filtered.length} record{filtered.length === 1 ? "" : "s"}{q || Object.values(active).some(Boolean) ? " (filtered)" : ""}</span>
        <span className="flex items-center gap-2">
          <button className="btn-ghost btn-sm" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)} aria-label="Previous page">
            <ChevronLeft size={14} aria-hidden /> Prev
          </button>
          <span>Page {safePage} of {pages}</span>
          <button className="btn-ghost btn-sm" disabled={safePage >= pages} onClick={() => setPage(safePage + 1)} aria-label="Next page">
            Next <ChevronRight size={14} aria-hidden />
          </button>
        </span>
      </div>
    </div>
  );
}

/* ---------------- Audit timeline ---------------- */
export interface AuditEntry {
  id: string; action: string; entity?: string; description?: string;
  actor_name?: string; created_at?: string;
}
export function AuditTimeline({ entries, loading }: { entries: AuditEntry[]; loading?: boolean }) {
  if (loading) return <div className="space-y-2">{[1, 2, 3].map((i) => <div key={i} className="skeleton h-10 w-full" />)}</div>;
  if (!entries.length) return <p className="py-6 text-center text-sm text-textSecondary">No activity recorded yet.</p>;
  return (
    <ol className="relative ml-2 space-y-4 border-l-2 border-border pl-5">
      {entries.map((e) => (
        <li key={e.id} className="relative">
          <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white bg-primary-500" aria-hidden />
          <p className="text-sm font-semibold text-textPrimary">{e.description || titleCase(e.action)}</p>
          <p className="text-xs text-textSecondary">
            {e.actor_name ? `${e.actor_name} · ` : ""}{fmtDateTime(e.created_at)}
          </p>
        </li>
      ))}
    </ol>
  );
}

/* ---------------- Form building blocks ---------------- */
export function FormSection({ title, description, children }: {
  title: string; description?: string; children: React.ReactNode;
}) {
  return (
    <section className="card mb-5 px-5 py-5">
      <h2 className="font-display text-base font-bold text-textPrimary">{title}</h2>
      {description && <p className="mb-4 mt-0.5 text-sm text-textSecondary">{description}</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export function Field({ label, error, hint, required, children, full }: {
  label: string; error?: string; hint?: string; required?: boolean;
  children: React.ReactNode; full?: boolean;
}) {
  return (
    <label className={`block ${full ? "sm:col-span-2" : ""}`}>
      <span className="label">{label}{required && <span className="text-error"> *</span>}</span>
      {children}
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && <span className="field-error" role="alert">{error}</span>}
    </label>
  );
}

/** Inline confirm bar — small destructive-action confirmations only. */
export function ConfirmBar({ message, confirmLabel = "Confirm", onConfirm, onCancel, busy }: {
  message: string; confirmLabel?: string; onConfirm: () => void; onCancel: () => void; busy?: boolean;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-rose2-100 bg-rose2-50 px-4 py-3 text-sm" role="alertdialog">
      <span className="font-medium text-textPrimary">{message}</span>
      <span className="ml-auto flex gap-2">
        <Button variant="secondary" size="sm" onClick={onCancel}>Cancel</Button>
        <Button variant="danger" size="sm" loading={busy} onClick={onConfirm}>{confirmLabel}</Button>
      </span>
    </div>
  );
}
