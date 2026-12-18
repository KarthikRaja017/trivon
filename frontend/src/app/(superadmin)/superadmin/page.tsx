"use client";

/**
 * Superadmin platform overview: KPIs from GET /superadmin/reports
 * (overview + subscriptions), pending approvals from dashboard-stats,
 * a collections/growth mini-chart, and a quick owner list whose
 * "View" button opens that owner's exact screens in support mode.
 */
import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  ArrowRight, BarChart3, Building2, Eye, IndianRupee, Loader2, Search,
  TrendingUp, Users, Wallet,
} from "lucide-react";
import api from "../../../lib/axios";
import { fetchOwners, fetchReports, startViewAs, type OwnerSummary } from "../../../lib/superadmin";
import { fmtDate, inr, titleCase } from "../../../lib/format";
import { Badge, Card, ErrorState, PageHeader } from "../../../components/ui/primitives";
import { Illustration } from "../../../components/illustrations/Illustrations";

const iso = (d: Date) => d.toISOString().slice(0, 10);
function monthsAgo(n: number) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - n);
  return iso(d);
}

export default function SuperAdminDashboard() {
  const queryClient = useQueryClient();
  const [ownerQuery, setOwnerQuery] = useState("");
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [viewError, setViewError] = useState<string | null>(null);

  const reports = useQuery({
    queryKey: ["superadmin-reports", "dashboard-12m"],
    queryFn: () => fetchReports({ from: monthsAgo(11), to: iso(new Date()) }),
    staleTime: 60 * 1000,
  });
  const owners = useQuery({
    queryKey: ["superadmin-owners"],
    queryFn: fetchOwners,
    staleTime: 30 * 1000,
  });
  const stats = useQuery({
    queryKey: ["superadmin-dashboard-stats"],
    queryFn: async () => {
      const res = await api.get("/superadmin/dashboard-stats");
      return (res.data?.data ?? {}) as {
        total_owners?: number; total_pgs?: number;
        pending_pgs?: number; total_residents?: number;
      };
    },
    staleTime: 60 * 1000,
  });

  const ov = reports.data?.overview;
  const pending = ov?.pendingProperties ?? stats.data?.pending_pgs ?? null;

  const kpis = [
    {
      label: "Total owners", accent: "violet" as const, icon: <Users size={17} aria-hidden />,
      value: ov?.totalOwners ?? stats.data?.total_owners ?? owners.data?.length ?? null,
      sub: "PG owners on Trivon",
    },
    {
      label: "Properties", accent: "teal" as const, icon: <Building2 size={17} aria-hidden />,
      value: ov?.totalProperties ?? stats.data?.total_pgs ?? null,
      sub: pending ? `${pending} pending approval` : "Across all owners",
    },
    {
      label: "Residents", accent: "blue" as const, icon: <Users size={17} aria-hidden />,
      value: ov?.totalResidents ?? stats.data?.total_residents ?? null,
      sub: ov?.occupancyRate !== null && ov?.occupancyRate !== undefined
        ? `${Math.round(ov.occupancyRate)}% platform occupancy` : "Living in Trivon PGs",
    },
    {
      label: reports.data?.subscriptions.mrrIsEstimate ? "MRR (estimate)" : "MRR",
      accent: "saffron" as const, icon: <IndianRupee size={17} aria-hidden />,
      value: reports.data?.subscriptions.mrrEstimate ?? ov?.mrr ?? null, money: true,
      sub: ov?.activeSubscriptions !== null && ov?.activeSubscriptions !== undefined
        ? `${ov.activeSubscriptions} active subscriptions` : "Monthly recurring revenue",
    },
    {
      label: "Collections (12 mo)", accent: "green" as const, icon: <Wallet size={17} aria-hidden />,
      value: ov?.totalCollections ?? null, money: true,
      sub: "Rent collected platform-wide",
    },
    {
      label: "Outstanding dues", accent: "rose" as const, icon: <Wallet size={17} aria-hidden />,
      value: ov?.outstandingDues ?? null, money: true,
      sub: "Unpaid rent across owners",
    },
  ];

  const visibleOwners = useMemo(() => {
    const all = [...(owners.data ?? [])].sort((a, b) =>
      String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""))
    );
    const q = ownerQuery.trim().toLowerCase();
    const filtered = q
      ? all.filter((o) => [o.name, o.email, o.plan ?? ""].some((v) => v.toLowerCase().includes(q)))
      : all;
    return filtered.slice(0, 8);
  }, [owners.data, ownerQuery]);

  const viewOwner = async (owner: OwnerSummary) => {
    if (viewingId) return;
    setViewingId(owner.id);
    setViewError(null);
    try {
      queryClient.clear();
      await startViewAs(owner); // lands on the owner's dashboard
    } catch {
      setViewingId(null);
      setViewError(`Could not open ${owner.name}'s screens. Please retry.`);
    }
  };

  const collections = reports.data?.collections.byMonth ?? [];
  const collectionsEmpty = !collections.length || collections.every((m) => m.collected === 0);

  if (reports.isLoading && owners.isLoading) {
    return (
      <div className="space-y-6" aria-label="Loading platform overview">
        <div className="skeleton h-20 w-2/3" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton h-32 w-full" />)}
        </div>
        <div className="skeleton h-72 w-full" />
      </div>
    );
  }

  return (
    <div className="animate-fadeIn space-y-6">
      <PageHeader
        eyebrow="Superadmin"
        title="Platform Overview"
        subtitle="Every owner, property and rupee on Trivon — open any owner's screens from here or the header switcher."
        illustration="analytics"
        actions={
          <>
            <Link href="/superadmin/reports" className="btn-primary">
              <BarChart3 size={16} aria-hidden /> Platform Reports
            </Link>
            <Link href="/superadmin/properties" className="btn-secondary">
              Property Approvals{pending ? ` (${pending} pending)` : ""}
            </Link>
          </>
        }
      />

      {reports.isError && owners.isError ? (
        <ErrorState
          title="Platform data could not be loaded"
          message="Neither reports nor owners responded. Check the backend and retry."
          onRetry={() => { reports.refetch(); owners.refetch(); stats.refetch(); }}
        />
      ) : (
        <>
          {reports.isError && (
            <p className="rounded-2xl border border-amber2-100 bg-amber2-50 px-4 py-3 text-xs font-bold text-amber2-600" role="alert">
              Report KPIs could not be loaded — showing owner and property counts only.{" "}
              <button type="button" onClick={() => reports.refetch()} className="underline underline-offset-2">Retry</button>
            </p>
          )}
          {viewError && (
            <p className="rounded-2xl border border-rose2-100 bg-rose2-50 px-4 py-3 text-xs font-bold text-error" role="alert">
              {viewError}
            </p>
          )}

          {/* Platform KPIs */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            {kpis.map((k) => (
              <Card key={k.label} hover className="reveal p-5">
                <span className={`badge-${k.accent} mb-3`}>{k.icon}</span>
                <p className="text-[10px] font-black uppercase tracking-widest text-textMuted">{k.label}</p>
                <p className="mt-1 font-display text-2xl font-bold text-textPrimary sm:text-3xl">
                  {k.value === null || k.value === undefined
                    ? "—"
                    : k.money ? inr(k.value) : Number(k.value).toLocaleString("en-IN")}
                </p>
                <p className="mt-1 text-xs font-medium text-textSecondary">{k.sub}</p>
              </Card>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            {/* Collections mini-chart */}
            <Card className="p-5 sm:p-6 lg:col-span-2">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-base font-bold text-textPrimary">
                    <TrendingUp size={17} className="text-primary-600" aria-hidden /> Collections
                  </h2>
                  <p className="text-xs font-medium text-textSecondary">Rent collected per month, all owners</p>
                </div>
                <Link href="/superadmin/reports" className="flex shrink-0 items-center gap-1 text-xs font-bold text-primary-700 hover:underline underline-offset-2">
                  Full reports <ArrowRight size={13} aria-hidden />
                </Link>
              </div>
              {collectionsEmpty ? (
                <div className="flex flex-col items-center px-4 py-8 text-center">
                  <Illustration name="billing" className="w-36 max-w-full" />
                  <p className="mt-3 max-w-xs text-sm font-medium text-textSecondary">
                    No collections recorded in the last 12 months yet.
                  </p>
                </div>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={collections} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EEF1F6" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 10.5, fontWeight: 600 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                      <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false}
                        tickFormatter={(v: number) => (v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`)} />
                      <Tooltip
                        contentStyle={{ borderRadius: 12, border: "1px solid #E7EAF0", fontSize: 12, fontWeight: 600 }}
                        formatter={(v: number) => [inr(v), "Collected"]}
                      />
                      <Bar dataKey="collected" name="Collected" fill="#FF6B00" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            {/* Quick owner list */}
            <Card className="p-5 sm:p-6 lg:col-span-3">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-base font-bold text-textPrimary">
                    <Users size={17} className="text-violet2-600" aria-hidden /> Owners
                  </h2>
                  <p className="text-xs font-medium text-textSecondary">
                    View opens the owner&apos;s exact screens and data in support mode.
                  </p>
                </div>
                <div className="relative">
                  <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" aria-hidden />
                  <input
                    value={ownerQuery}
                    onChange={(e) => setOwnerQuery(e.target.value)}
                    placeholder="Search owners…"
                    aria-label="Search owners"
                    className="input w-48 py-2 pl-8 pr-3 text-[13px]"
                  />
                </div>
              </div>

              {owners.isLoading ? (
                <p className="flex items-center justify-center gap-2 py-10 text-xs font-bold text-textMuted">
                  <Loader2 size={15} className="animate-spin" aria-hidden /> Loading owners…
                </p>
              ) : owners.isError ? (
                <div className="py-8 text-center">
                  <p className="text-sm font-bold text-error">Owners could not be loaded.</p>
                  <button type="button" onClick={() => owners.refetch()} className="btn-secondary btn-sm mt-3">Retry</button>
                </div>
              ) : visibleOwners.length === 0 ? (
                <div className="flex flex-col items-center px-4 py-8 text-center">
                  <Illustration name="community" className="w-36 max-w-full" />
                  <p className="mt-3 text-sm font-medium text-textSecondary">
                    {(owners.data?.length ?? 0) === 0
                      ? "No owners registered yet."
                      : `No owners match “${ownerQuery}”.`}
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-border/70">
                  {visibleOwners.map((o) => (
                    <li key={o.id} className="flex items-center gap-3 py-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet2-500 to-primary font-display text-xs font-bold text-white">
                        {o.name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-bold text-textPrimary">{o.name}</span>
                          {o.plan && <Badge accent="saffron">{titleCase(o.plan)}</Badge>}
                          {o.subscriptionStatus && (
                            <Badge accent={o.subscriptionStatus.toLowerCase() === "active" ? "green" : "neutral"}>
                              {titleCase(o.subscriptionStatus)}
                            </Badge>
                          )}
                        </p>
                        <p className="truncate text-xs font-medium text-textMuted">
                          {o.email || "—"} · {o.propertiesCount ?? "—"} properties · {o.residentsCount ?? "—"} residents
                          {o.createdAt ? ` · joined ${fmtDate(o.createdAt)}` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!!viewingId}
                        onClick={() => viewOwner(o)}
                        className="btn-secondary btn-sm shrink-0"
                        title={`Open ${o.name}'s screens`}
                      >
                        {viewingId === o.id
                          ? <Loader2 size={13} className="animate-spin" aria-hidden />
                          : <Eye size={13} aria-hidden />}
                        View
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {(owners.data?.length ?? 0) > visibleOwners.length && (
                <Link href="/superadmin/owners"
                  className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-hoverBg px-4 py-2.5 text-xs font-bold text-textSecondary transition-colors hover:bg-primary-50 hover:text-primary-700">
                  All {owners.data?.length} owners <ArrowRight size={13} aria-hidden />
                </Link>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
