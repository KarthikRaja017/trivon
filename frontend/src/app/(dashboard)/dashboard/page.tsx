"use client";

/** Dashboard home. Resident branch = ResidentDashboardHome.
 * Owner/staff branch = KPI strip, action-required queue, recent audit
 * activity, quick links — all from GET /api/operations/today. */
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle, Building2, IndianRupee, Package, Siren, TicketCheck,
  UserCheck, Users, UtensilsCrossed, Wrench,
} from "lucide-react";
import api from "../../../lib/axios";
import { fmtDate, inr, titleCase } from "../../../lib/format";
import { useAuthStore } from "../../../store/authStore";
import { usePGStore } from "../../../store/pgStore";
import { Badge, Card, ErrorState, PageHeader } from "../../../components/ui/primitives";
import { KpiStrip, StatusPill } from "../../../components/ui/industrial";
import ResidentDashboardHome from "../../../components/dashboard/ResidentDashboardHome";
import RecentActivityFeed from "../../../components/dashboard/RecentActivityFeed";
import { errMsg, type TodayBoard } from "../../../components/dashboard/types";

export default function DashboardHome() {
  const { user } = useAuthStore();
  const { currentPG } = usePGStore();
  const [data, setData] = useState<TodayBoard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (user?.role === "resident") return;
    setLoading(true); setError(null);
    try {
      const res = await api.get("/operations/today", {
        params: { pg_id: currentPG?.id || undefined },
      });
      setData(res.data.data);
    } catch (e) {
      setError(errMsg(e, "Could not load your dashboard. Check your connection and try again."));
    } finally { setLoading(false); }
  }, [currentPG?.id, user?.role]);

  useEffect(() => { load(); }, [load]);

  if (user?.role === "resident") return <ResidentDashboardHome />;
  if (loading) {
    return (
      <div className="space-y-4" aria-label="Loading dashboard">
        <div className="skeleton h-16 w-2/3" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <div key={i} className="skeleton h-24 w-full" />)}
        </div>
        <div className="skeleton h-56 w-full" />
      </div>
    );
  }
  if (error || !data) return <ErrorState message={error ?? undefined} onRetry={load} />;
  if (data.isEmpty) {
    return (
      <div>
        <PageHeader title="Dashboard" illustration="landing"
          subtitle="No property yet — add your first PG to get started." />
        <Link href="/dashboard/multi-pg/new" className="btn-primary">Add your first property</Link>
      </div>
    );
  }

  const k = data.kpis;
  const a = data.approvals;
  const pendingTotal = a.gate_passes + a.curfews + a.guest_meals + a.staff_leave;
  const collectionPct = k.billed_this_month > 0
    ? Math.round((k.collected_this_month / k.billed_this_month) * 100) : null;

  const queue: { label: string; detail: string; href: string; tone: "rose" | "amber" | "blue" }[] = [];
  if (a.sos_open > 0) queue.push({ label: `${a.sos_open} open SOS`, detail: "Resident needs help — acknowledge now", href: "/operations", tone: "rose" });
  if (k.breached_tickets > 0) queue.push({ label: `${k.breached_tickets} SLA-breached ticket${k.breached_tickets === 1 ? "" : "s"}`, detail: "Past resolution deadline", href: "/dashboard/maintenance", tone: "rose" });
  if (data.dues.overdue_count > 0) queue.push({ label: `${data.dues.overdue_count} overdue invoice${data.dues.overdue_count === 1 ? "" : "s"} · ${inr(data.dues.overdue_amount)}`, detail: "Follow up on collections", href: "/dashboard/financials", tone: "amber" });
  if (pendingTotal > 0) queue.push({ label: `${pendingTotal} pending approval${pendingTotal === 1 ? "" : "s"}`, detail: `${a.gate_passes} gate pass · ${a.guest_meals} guest meal · ${a.curfews} curfew · ${a.staff_leave} staff leave`, href: "/operations", tone: "blue" });
  if (a.packages_waiting > 0) queue.push({ label: `${a.packages_waiting} package${a.packages_waiting === 1 ? "" : "s"} at desk`, detail: "Waiting for resident pickup", href: "/operations", tone: "blue" });

  const quick = [
    { href: "/operations", label: "Operations board", icon: <TicketCheck size={17} aria-hidden /> },
    { href: "/dashboard/residents", label: "Residents", icon: <Users size={17} aria-hidden /> },
    { href: "/dashboard/financials", label: "Financials", icon: <IndianRupee size={17} aria-hidden /> },
    { href: "/dashboard/food", label: "Food & meals", icon: <UtensilsCrossed size={17} aria-hidden /> },
    { href: "/dashboard/maintenance", label: "Maintenance", icon: <Wrench size={17} aria-hidden /> },
    { href: "/dashboard/multi-pg", label: "All properties", icon: <Building2 size={17} aria-hidden /> },
  ];

  return (
    <div>
      <PageHeader
        eyebrow={data.pg_name}
        title={`Good day${user?.name ? `, ${user.name.split(" ")[0]}` : ""}`}
        subtitle="Occupancy, collections and everything that needs your attention today."
        illustration="landing"
        actions={<Link href="/operations" className="btn-primary">Open operations board</Link>}
      />

      <KpiStrip kpis={[
        { label: "Occupancy", value: `${k.occupancy_rate}%`,
          sub: `${k.occupied_beds} of ${k.total_beds} beds · ${k.active_residents} residents`,
          icon: <Users size={16} className="text-violet2-600" aria-hidden /> },
        { label: "Collected vs billed (month)", value: inr(k.collected_this_month),
          sub: `of ${inr(k.billed_this_month)} billed${collectionPct !== null ? ` · ${collectionPct}%` : ""}`,
          icon: <IndianRupee size={16} className="text-green2-600" aria-hidden /> },
        { label: "Open tickets", value: k.open_tickets,
          sub: k.breached_tickets > 0 ? `${k.breached_tickets} SLA breached` : "None breached",
          icon: <Wrench size={16} className="text-blue2-600" aria-hidden /> },
        { label: "Meals today", value: `${k.meals_today_claimed}/${k.meals_today_expected}`,
          sub: "claimed of expected across all meals",
          icon: <UtensilsCrossed size={16} className="text-amber2-600" aria-hidden /> },
      ]} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="p-5 lg:col-span-3 min-w-0">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-textPrimary">
            <AlertTriangle size={17} className="text-primary-600" aria-hidden /> Action required
          </h2>
          {queue.length === 0 ? (
            <p className="py-8 text-center text-sm text-textSecondary">
              Nothing needs attention right now — no overdue dues, breached tickets or pending approvals.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {queue.map((q) => (
                <li key={q.label}>
                  <Link href={q.href} className="flex items-center justify-between gap-3 py-3 hover:bg-muted/50">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-textPrimary">{q.label}</span>
                      <span className="block truncate text-xs text-textSecondary">{q.detail}</span>
                    </span>
                    <Badge accent={q.tone} dot>Review</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {data.dues.overdue_list.length > 0 && (
            <>
              <h3 className="mt-5 text-sm font-bold text-textPrimary">Oldest overdue invoices</h3>
              <ul className="mt-2 divide-y divide-border">
                {data.dues.overdue_list.map((inv) => (
                  <li key={inv.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="min-w-0 truncate">
                      <span className="font-semibold text-textPrimary">{inv.resident_name}</span>{" "}
                      <span className="text-textSecondary">{inv.invoice_number} · due {fmtDate(inv.due_date)}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="font-bold text-textPrimary">{inr(inv.balance)}</span>
                      <StatusPill status="overdue" />
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        <div className="space-y-4 lg:col-span-2 min-w-0">
          <Card className="p-5">
            <h2 className="font-display text-base font-bold text-textPrimary">Quick links</h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {quick.map((q) => (
                <Link key={q.href} href={q.href}
                  className="flex items-center gap-2 rounded-xl border border-border px-3 py-2.5 text-sm font-semibold text-textPrimary transition-colors hover:border-primary-100 hover:bg-primary-50">
                  <span className="text-primary-600">{q.icon}</span>{q.label}
                </Link>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-muted/60 px-2 py-3">
                <p className="font-display text-lg font-extrabold text-textPrimary">{data.visitors_inside}</p>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-textMuted">Visitors in</p>
              </div>
              <div className="rounded-xl bg-muted/60 px-2 py-3">
                <p className="flex items-center justify-center gap-1 font-display text-lg font-extrabold text-textPrimary">
                  <UserCheck size={15} aria-hidden />{data.staff.present_today}/{data.staff.active_total}
                </p>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-textMuted">Staff present</p>
              </div>
              <div className="rounded-xl bg-muted/60 px-2 py-3">
                <p className="flex items-center justify-center gap-1 font-display text-lg font-extrabold text-textPrimary">
                  <Package size={15} aria-hidden />{a.packages_waiting}
                </p>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-textMuted">Packages</p>
              </div>
            </div>
            {a.sos_open > 0 && (
              <p className="mt-3 flex items-center gap-2 rounded-xl border border-rose2-100 bg-rose2-50 px-3 py-2.5 text-sm font-bold text-rose2-600">
                <Siren size={16} aria-hidden /> {a.sos_open} open SOS — see operations board
              </p>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-4 font-display text-base font-bold text-textPrimary">Recent activity</h2>
            <RecentActivityFeed entries={data.recent_activity.map((x) => ({
              id: x.id, action: x.action, entity: x.entity,
              description: x.description, actor_name: x.actor_name ?? undefined,
              created_at: x.created_at,
            }))} />
            <p className="mt-3 text-xs text-textMuted">
              From the {titleCase("audit")} trail for {data.pg_name}.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
