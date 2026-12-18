"use client";

/** Maintenance ticket-system shared UI: types, SLA/priority badges,
 *  category analytics bars and the vendors register. */
import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Clock, Phone } from "lucide-react";
import api from "../../lib/axios";
import { fmtDateTime, titleCase } from "../../lib/format";
import { Badge, Button, type Accent } from "../ui/primitives";
import { DataTable, Field, StatusPill } from "../ui/industrial";

export const CATEGORIES = [
  "plumbing", "electrical", "carpentry", "cleaning", "appliance",
  "pest_control", "painting", "internet", "security", "other",
] as const;
export const PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export const STATUSES = ["open", "assigned", "in_progress", "on_hold", "resolved", "closed", "cancelled"] as const;

export interface Ticket {
  id: string; title: string; description: string; category: string;
  priority: string; status: string; resident_id: string; resident_name?: string;
  room?: string | null; room_id?: string | null; assigned_to?: string | null;
  assigned_staff_name?: string; vendor_name?: string | null; vendor_phone?: string | null;
  images?: string[]; resolution_notes?: string | null;
  estimated_cost?: number | null; actual_cost?: number | null;
  resident_rating?: number | null; resident_feedback?: string | null;
  created_at?: string; resolved_at?: string | null; due_date?: string | null;
  sla_hours?: number; sla_due_at?: string | null; sla_breached?: boolean;
  escalated?: boolean; sla_hours_remaining?: number | null;
  allowed_transitions?: string[];
  comments?: TicketComment[]; history?: TicketHistory[];
}
export interface TicketComment {
  id: string; comment: string; user_name?: string; role?: string;
  images?: string[]; created_at?: string;
}
export interface TicketHistory {
  id: string; old_status: string; new_status: string; note?: string | null;
  changed_by_name?: string; created_at?: string;
}
export interface Vendor {
  id: string; name: string; phone: string; specialty: string;
  address?: string | null; notes?: string | null; is_active: boolean;
}
export interface Assignees {
  staff: { id: string; name: string; role: string }[];
  vendors: Vendor[];
}

export const errMsg = (e: unknown, fallback: string) => {
  const err = e as { response?: { data?: { message?: string } } };
  return err?.response?.data?.message || fallback;
};

const PRIORITY_ACCENT: Record<string, Accent> = {
  urgent: "rose", high: "amber", medium: "blue", low: "teal",
};
export function PriorityPill({ priority }: { priority: string }) {
  return <Badge accent={PRIORITY_ACCENT[priority] ?? "neutral"} dot>{titleCase(priority)}</Badge>;
}

export function SlaBadge({ ticket }: { ticket: Ticket }) {
  if (ticket.status === "resolved" || ticket.status === "closed" || ticket.status === "cancelled") {
    return ticket.sla_breached
      ? <Badge accent="rose">SLA breached</Badge>
      : <Badge accent="green">Within SLA</Badge>;
  }
  if (ticket.escalated) {
    return (
      <span className="inline-flex items-center gap-1">
        <Badge accent="rose" dot>SLA breached</Badge>
        <span className="text-xs font-semibold text-rose2-600">Escalated</span>
      </span>
    );
  }
  const remaining = ticket.sla_hours_remaining;
  if (remaining === null || remaining === undefined) return <span className="text-textMuted">—</span>;
  const label = remaining >= 48
    ? `${Math.round(remaining / 24)}d left`
    : remaining >= 1 ? `${Math.round(remaining)}h left` : `${Math.max(1, Math.round(remaining * 60))}m left`;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold ${
      remaining <= 4 ? "text-rose2-600" : remaining <= 24 ? "text-amber2-600" : "text-textSecondary"}`}>
      <Clock size={13} aria-hidden /> {label}
      <span className="font-medium text-textMuted">of {ticket.sla_hours}h SLA</span>
    </span>
  );
}

export { StatusPill };

/* ---------------- Category analytics ---------------- */
export interface CategoryStat {
  category: string; count: number; open: number; resolved: number;
  avg_resolution_hours: number | null;
}

export function CategoryAnalytics({ stats }: { stats: CategoryStat[] }) {
  const max = Math.max(1, ...stats.map((s) => s.count));
  return (
    <section className="card mb-5 px-5 py-5" aria-label="Category analytics">
      <h2 className="font-display text-base font-bold text-textPrimary">Tickets by category</h2>
      <p className="mb-4 mt-0.5 text-sm text-textSecondary">
        Volume, still-open count and real average resolution time per category.
      </p>
      {stats.length === 0
        ? <p className="py-4 text-center text-sm text-textSecondary">No tickets yet — analytics appear once tickets are raised.</p>
        : (
          <ul className="space-y-3">
            {stats.map((s) => (
              <li key={s.category}>
                <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <span className="font-semibold text-textPrimary">{titleCase(s.category)}</span>
                  <span className="text-textSecondary">
                    {s.count} ticket(s) · {s.open} open ·{" "}
                    {s.avg_resolution_hours !== null
                      ? `avg resolution ${s.avg_resolution_hours}h`
                      : "no resolutions yet"}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-blue2-500"
                    style={{ width: `${Math.round((s.count / max) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
    </section>
  );
}

/* ---------------- Vendors register ---------------- */
export function VendorsRegister({ canEdit }: { canEdit: boolean }) {
  const [rows, setRows] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", specialty: "plumbing", address: "", notes: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.get("/maintenance/vendors");
      setRows(res.data?.data ?? []);
    } catch (e) { setError(errMsg(e, "Could not load vendors.")); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const add = async () => {
    if (!form.name.trim() || !form.phone.trim()) {
      setNotice("Vendor name and phone are required."); return;
    }
    setBusy(true); setNotice(null);
    try {
      await api.post("/maintenance/vendors", form);
      setNotice(`Vendor ${form.name} added.`);
      setForm({ name: "", phone: "", specialty: "plumbing", address: "", notes: "" });
      await load();
    } catch (e) { setNotice(errMsg(e, "Could not add the vendor.")); }
    finally { setBusy(false); }
  };

  return (
    <div>
      {notice && <p role="status" className="mb-3 rounded-xl bg-primary-50 px-4 py-2.5 text-sm font-medium text-primary-700">{notice}</p>}
      {canEdit && (
        <div className="card mb-4 px-4 py-4">
          <p className="mb-3 text-sm font-bold text-textPrimary">Add vendor</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Name" required>
              <input className="input" value={form.name} placeholder="e.g. Ramesh Plumbing"
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="Phone" required>
              <input className="input" value={form.phone} placeholder="10-digit mobile"
                onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </Field>
            <Field label="Specialty">
              <select className="input" value={form.specialty}
                onChange={(e) => setForm({ ...form, specialty: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}
              </select>
            </Field>
            <Field label="Address">
              <input className="input" value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </Field>
            <Field label="Notes">
              <input className="input" value={form.notes} placeholder="Rates, availability…"
                onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </Field>
            <div className="flex items-end">
              <Button loading={busy} onClick={() => void add()}>Add vendor</Button>
            </div>
          </div>
        </div>
      )}
      <DataTable<Vendor>
        rows={rows} loading={loading} error={error} onRetry={() => void load()}
        exportName="vendors.csv"
        searchKeys={(r) => `${r.name} ${r.phone} ${r.specialty}`}
        filters={[{ key: "specialty", label: "Specialty",
          options: CATEGORIES.map((c) => ({ value: c, label: titleCase(c) })) }]}
        filterFn={(r, active) => !active.specialty || r.specialty === active.specialty}
        emptyTitle="No vendors yet"
        emptyMessage="Add plumbers, electricians and other contractors to assign tickets to them."
        columns={[
          { key: "name", header: "Vendor", sortable: true,
            render: (r) => <span className="font-semibold text-textPrimary">{r.name}</span> },
          { key: "specialty", header: "Specialty", render: (r) => <Badge accent="blue">{titleCase(r.specialty)}</Badge>,
            value: (r) => r.specialty },
          { key: "phone", header: "Phone",
            render: (r) => <a className="inline-flex items-center gap-1 font-medium text-primary-700 hover:underline"
              href={`tel:${r.phone}`} onClick={(e) => e.stopPropagation()}>
              <Phone size={13} aria-hidden /> {r.phone}</a>, value: (r) => r.phone },
          { key: "address", header: "Address", render: (r) => r.address || "—", value: (r) => r.address ?? "" },
          { key: "notes", header: "Notes", render: (r) => r.notes || "—", value: (r) => r.notes ?? "" },
        ]}
      />
    </div>
  );
}

export function BreachBanner({ count }: { count: number }) {
  if (!count) return null;
  return (
    <p role="alert" className="mb-4 flex items-center gap-2 rounded-xl border border-rose2-100 bg-rose2-50 px-4 py-3 text-sm font-medium text-rose2-600">
      <AlertTriangle size={16} aria-hidden />
      {count} open ticket(s) have breached their SLA and are escalated — assign or resolve them first.
    </p>
  );
}

export const slaDueLabel = (t: Ticket) =>
  t.sla_due_at ? `SLA due ${fmtDateTime(t.sla_due_at)}` : "";
