"use client";

/** Maintenance — ticket system queue (industrial rebuild). */
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock, Inbox, Plus, Wrench } from "lucide-react";
import api from "../../../../lib/axios";
import { fmtDateTime, titleCase } from "../../../../lib/format";
import { useAuthStore } from "../../../../store/authStore";
import { usePGStore } from "../../../../store/pgStore";
import { Button, ErrorState, PageHeader } from "../../../../components/ui/primitives";
import { Breadcrumbs, DataTable, KpiStrip, StatusPill, Tabs } from "../../../../components/ui/industrial";
import {
  BreachBanner, CATEGORIES, CategoryAnalytics, PRIORITIES, PriorityPill,
  SlaBadge, STATUSES, VendorsRegister, errMsg,
  type Assignees, type CategoryStat, type Ticket,
} from "../../../../components/maintenance/ticketUi";

interface Stats {
  open_count: number; in_progress_count: number; assigned_count: number;
  active_count: number; sla_breached_count: number;
  avg_resolution_hours: number | null; category_analytics: CategoryStat[];
}

export default function MaintenancePage() {
  const user = useAuthStore((s) => s.user);
  const currentPG = usePGStore((s) => s.currentPG);
  const isStaff = user?.role === "owner" || user?.role === "staff";
  const [tab, setTab] = useState("queue");
  const [rows, setRows] = useState<Ticket[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [assignees, setAssignees] = useState<Assignees>({ staff: [], vendors: [] });
  const [bulkAssignee, setBulkAssignee] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [reqRes, statsRes] = await Promise.all([
        api.get("/maintenance/requests", { params: { per_page: 200, sort_by: "created_at", sort_order: "desc" } }),
        api.get("/maintenance/stats"),
      ]);
      setRows(reqRes.data?.data?.requests ?? []);
      setStats(statsRes.data?.data ?? null);
      if (isStaff) {
        const a = await api.get("/maintenance/assignees").catch(() => null);
        if (a) setAssignees(a.data?.data ?? { staff: [], vendors: [] });
      }
    } catch (e) {
      setError(errMsg(e, "Could not load maintenance tickets. Is the backend running?"));
    } finally { setLoading(false); }
  }, [isStaff]);

  useEffect(() => { void load(); }, [load, currentPG?.id]);

  const bulk = async (selected: Ticket[], body: Record<string, unknown>) => {
    setNotice(null);
    try {
      const res = await api.post("/maintenance/requests/bulk", {
        ids: selected.map((t) => t.id), ...body,
      });
      const d = res.data?.data ?? {};
      const skipped = (d.skipped ?? []) as { reason: string }[];
      setNotice(`${res.data?.message ?? "Bulk update done."}` +
        (skipped.length ? ` Skipped: ${skipped.map((s) => s.reason).join("; ")}` : ""));
      await load();
    } catch (e) { setNotice(errMsg(e, "Bulk update failed.")); }
  };

  const bulkAssign = (selected: Ticket[]) => {
    if (!bulkAssignee) { setNotice("Pick a staff member or vendor in the toolbar first, then bulk-assign."); return; }
    const [kind, id] = bulkAssignee.split(":");
    void bulk(selected, kind === "vendor"
      ? { action: "assign", vendor_id: id }
      : { action: "assign", assigned_to: id });
  };

  return (
    <div>
      <Breadcrumbs items={[{ label: "Dashboard", href: "/dashboard" }, { label: "Maintenance" }]} />
      <PageHeader
        eyebrow="Ticket system"
        title="Maintenance"
        subtitle={currentPG ? `Repairs & requests for ${currentPG.name}` : "Repairs & requests"}
        illustration="maintenance"
        actions={
          <Link href="/dashboard/maintenance/new">
            <Button><Plus size={16} aria-hidden /> New ticket</Button>
          </Link>
        }
      />

      {error && rows.length === 0 ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : (
        <>
          <KpiStrip kpis={[
            { label: "Open", accent: "blue",
              icon: <Inbox size={16} className="text-blue2-600" aria-hidden />,
              value: stats ? stats.open_count : "—",
              sub: stats ? `${stats.assigned_count} assigned, awaiting start` : undefined },
            { label: "In progress", accent: "amber",
              icon: <Wrench size={16} className="text-amber2-600" aria-hidden />,
              value: stats ? stats.in_progress_count : "—",
              sub: stats ? `${stats.active_count} active ticket(s) total` : undefined },
            { label: "SLA breached", accent: "rose",
              icon: <AlertTriangle size={16} className="text-rose2-600" aria-hidden />,
              value: stats ? stats.sla_breached_count : "—",
              sub: "Open past SLA — escalated" },
            { label: "Avg resolution", accent: "green",
              icon: <CheckCircle2 size={16} className="text-green2-600" aria-hidden />,
              value: stats?.avg_resolution_hours != null ? `${stats.avg_resolution_hours}h` : "—",
              sub: stats?.avg_resolution_hours != null ? "Real average, resolved tickets" : "No resolved tickets yet" },
          ]} />

          <BreachBanner count={stats?.sla_breached_count ?? 0} />
          {notice && (
            <p role="status" className="mb-4 rounded-xl bg-primary-50 px-4 py-2.5 text-sm font-medium text-primary-700">
              {notice}
            </p>
          )}

          <Tabs tabs={[
            { key: "queue", label: "Ticket queue", count: rows.length },
            { key: "analytics", label: "Category analytics" },
            { key: "vendors", label: "Vendors" },
          ]} active={tab} onChange={setTab} />

          {tab === "queue" && (
            <DataTable<Ticket>
              rows={rows} loading={loading} error={error} onRetry={() => void load()}
              exportName="maintenance-tickets.csv"
              rowHref={(r) => `/dashboard/maintenance/${r.id}`}
              searchKeys={(r) => `${r.title} ${r.resident_name ?? ""} ${r.room ?? ""} ${r.category}`}
              filters={[
                { key: "status", label: "Status", options: STATUSES.map((s) => ({ value: s, label: titleCase(s) })) },
                { key: "priority", label: "Priority", options: PRIORITIES.map((p) => ({ value: p, label: titleCase(p) })) },
                { key: "category", label: "Category", options: CATEGORIES.map((c) => ({ value: c, label: titleCase(c) })) },
              ]}
              filterFn={(r, active) =>
                (!active.status || r.status === active.status) &&
                (!active.priority || r.priority === active.priority) &&
                (!active.category || r.category === active.category)}
              toolbarExtra={isStaff ? (
                <select className="input !w-auto !py-2" value={bulkAssignee}
                  aria-label="Bulk assignee" onChange={(e) => setBulkAssignee(e.target.value)}>
                  <option value="">Bulk assign to…</option>
                  {assignees.staff.map((s) => (
                    <option key={s.id} value={`staff:${s.id}`}>{s.name} ({s.role})</option>))}
                  {assignees.vendors.map((v) => (
                    <option key={v.id} value={`vendor:${v.id}`}>{v.name} (vendor)</option>))}
                </select>
              ) : undefined}
              bulkActions={isStaff ? [
                { label: "Assign selected", onClick: bulkAssign },
                { label: "Start work", onClick: (sel) => void bulk(sel, { action: "status", new_status: "in_progress" }) },
                { label: "Resolve", onClick: (sel) => void bulk(sel, { action: "status", new_status: "resolved" }) },
                { label: "Close", onClick: (sel) => void bulk(sel, { action: "status", new_status: "closed" }) },
              ] : undefined}
              emptyTitle="No tickets"
              emptyMessage={isStaff
                ? "Resident repair requests will appear here with SLA tracking."
                : "You have not raised any maintenance tickets yet."}
              columns={[
                { key: "title", header: "Ticket", sortable: true,
                  render: (r) => (
                    <span>
                      <span className="font-semibold text-textPrimary">{r.title}</span>
                      <span className="block text-xs text-textSecondary">
                        {titleCase(r.category)} · {fmtDateTime(r.created_at)}
                      </span>
                    </span>), value: (r) => r.title },
                { key: "priority", header: "Priority", sortable: true,
                  render: (r) => <PriorityPill priority={r.priority} />, value: (r) => r.priority },
                { key: "resident_name", header: "Resident / room", sortable: true,
                  render: (r) => <span>{r.resident_name ?? "—"}
                    {r.room && <span className="block text-xs text-textSecondary">Room {r.room}</span>}</span>,
                  value: (r) => r.resident_name ?? "" },
                { key: "assigned_staff_name", header: "Assignee",
                  render: (r) => r.assigned_staff_name ?? "Unassigned",
                  value: (r) => r.assigned_staff_name ?? "" },
                { key: "sla", header: "SLA", sortable: true,
                  render: (r) => <SlaBadge ticket={r} />,
                  value: (r) => r.sla_hours_remaining ?? 9999 },
                { key: "status", header: "Status", sortable: true,
                  render: (r) => <StatusPill status={r.status} />, value: (r) => r.status },
              ]}
            />
          )}
          {tab === "analytics" && (
            <CategoryAnalytics stats={stats?.category_analytics ?? []} />)}
          {tab === "vendors" && <VendorsRegister canEdit={isStaff} />}

          <p className="mt-4 flex items-center gap-1.5 text-xs text-textMuted">
            <Clock size={13} aria-hidden />
            SLA by priority: urgent 4h · high 24h · medium 72h · low 168h. Workflow is enforced
            server-side: Open → Assigned → In Progress → Resolved → Closed.
          </p>
        </>
      )}
    </div>
  );
}
