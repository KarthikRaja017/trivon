"use client";

/**
 * Superadmin platform reports.
 * GET /superadmin/reports?from&to&plan — overview, subscriptions,
 * collections, dues ageing, growth, top properties, inactive owners,
 * module usage. CSV via GET /superadmin/reports/export.csv (auth'd).
 * Every number comes from the API; empty sections say so plainly.
 */
import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  Building2, CalendarRange, Download, Eye, IndianRupee, Loader2, PieChart as PieIcon,
  TrendingUp, UserX, Users, Wallet,
} from "lucide-react";
import {
  downloadReportsCsv, fetchReports, startViewAs, type ReportFilters,
} from "../../../../lib/superadmin";
import { fmtDate, inr, titleCase } from "../../../../lib/format";
import { Badge, Card, ErrorState, PageHeader } from "../../../../components/ui/primitives";
import { Illustration } from "../../../../components/illustrations/Illustrations";

const COLORS = ["#FF6B00", "#0E9594", "#7C4DFF", "#2563EB", "#16A34A", "#F59E0B", "#E11D48"];
const PLAN_OPTIONS = [
  { value: "", label: "All plans" },
  { value: "starter", label: "Starter" },
  { value: "professional", label: "Professional" },
  { value: "enterprise", label: "Enterprise" },
];

const iso = (d: Date) => d.toISOString().slice(0, 10);
function monthsAgo(n: number) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - n);
  return iso(d);
}

function Section({ title, subtitle, icon, children, className = "" }: {
  title: string; subtitle?: string; icon: React.ReactNode;
  children: React.ReactNode; className?: string;
}) {
  return (
    <Card className={`p-5 sm:p-6 ${className}`}>
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
          {icon}
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-base font-bold text-textPrimary">{title}</h2>
          {subtitle && <p className="text-xs font-medium text-textSecondary">{subtitle}</p>}
        </div>
      </div>
      {children}
    </Card>
  );
}

function NoData({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center px-4 py-8 text-center">
      <Illustration name="empty" className="w-32 max-w-full opacity-90" />
      <p className="mt-3 max-w-sm text-sm font-medium text-textSecondary">{message}</p>
    </div>
  );
}

const tooltipStyle = {
  borderRadius: 12, border: "1px solid #E7EAF0", fontSize: 12, fontWeight: 600,
} as const;

export default function SuperAdminReportsPage() {
  const queryClient = useQueryClient();
  const [from, setFrom] = useState(monthsAgo(11));
  const [to, setTo] = useState(iso(new Date()));
  const [plan, setPlan] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);

  const filters: ReportFilters = useMemo(() => ({ from, to, plan }), [from, to, plan]);
  const reports = useQuery({
    queryKey: ["superadmin-reports", from, to, plan],
    queryFn: () => fetchReports(filters),
    staleTime: 60 * 1000,
  });
  const data = reports.data;

  const presets = [
    { label: "30 days", apply: () => { const d = new Date(); d.setDate(d.getDate() - 29); setFrom(iso(d)); setTo(iso(new Date())); } },
    { label: "90 days", apply: () => { const d = new Date(); d.setDate(d.getDate() - 89); setFrom(iso(d)); setTo(iso(new Date())); } },
    { label: "12 months", apply: () => { setFrom(monthsAgo(11)); setTo(iso(new Date())); } },
    { label: "All time", apply: () => { setFrom(""); setTo(""); } },
  ];

  const onExport = async () => {
    setExporting(true);
    setExportError(null);
    try {
      await downloadReportsCsv(filters);
    } catch {
      setExportError("CSV export failed. Please retry.");
    } finally {
      setExporting(false);
    }
  };

  const viewOwner = async (id: string, name: string, email: string, ownerPlan: string | null) => {
    if (!id || viewingId) return;
    setViewingId(id);
    try {
      queryClient.clear();
      await startViewAs({ id, name, email, plan: ownerPlan });
    } catch {
      setViewingId(null);
    }
  };

  const ov = data?.overview;
  const kpis = [
    { label: "Total owners", value: ov?.totalOwners, icon: <Users size={17} aria-hidden />, accent: "violet" as const },
    { label: "Properties", value: ov?.totalProperties, icon: <Building2 size={17} aria-hidden />, accent: "teal" as const },
    { label: "Residents", value: ov?.totalResidents, icon: <Users size={17} aria-hidden />, accent: "blue" as const },
    { label: "Active subscriptions", value: ov?.activeSubscriptions, icon: <PieIcon size={17} aria-hidden />, accent: "green" as const },
    {
      label: data?.subscriptions.mrrIsEstimate ? "MRR (estimate)" : "MRR",
      value: data?.subscriptions.mrrEstimate ?? ov?.mrr, money: true,
      icon: <IndianRupee size={17} aria-hidden />, accent: "saffron" as const,
    },
    { label: "Collections (period)", value: ov?.totalCollections, money: true, icon: <Wallet size={17} aria-hidden />, accent: "green" as const },
    { label: "Outstanding dues", value: ov?.outstandingDues, money: true, icon: <Wallet size={17} aria-hidden />, accent: "rose" as const },
    {
      label: "Occupancy", value: ov?.occupancyRate, suffix: "%",
      icon: <TrendingUp size={17} aria-hidden />, accent: "amber" as const,
    },
  ];

  const collectionsEmpty =
    !data?.collections.byMonth.length ||
    data.collections.byMonth.every((m) => m.collected === 0 && !m.billed);
  const growthEmpty =
    !data?.growth.length || data.growth.every((g) => !g.owners && !g.residents);
  const ageingEmpty = !data?.duesAgeing.length || data.duesAgeing.every((b) => b.amount === 0);
  const moduleEmpty = !data?.moduleUsage.length || data.moduleUsage.every((m) => m.count === 0);

  return (
    <div className="animate-fadeIn space-y-6">
      <PageHeader
        eyebrow="Superadmin"
        title="Platform Reports"
        subtitle="Subscriptions, collections, growth and usage across every owner on Trivon."
        illustration="analytics"
        actions={
          <button type="button" onClick={onExport} disabled={exporting || reports.isLoading} className="btn-primary">
            {exporting ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Download size={16} aria-hidden />}
            {exporting ? "Preparing…" : "Export CSV"}
          </button>
        }
      />
      {exportError && (
        <p className="rounded-2xl border border-rose2-100 bg-rose2-50 px-4 py-3 text-xs font-bold text-error" role="alert">
          {exportError}
        </p>
      )}

      {/* Filters */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="report-from" className="mb-1.5 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-textMuted">
              <CalendarRange size={12} aria-hidden /> From
            </label>
            <input id="report-from" type="date" value={from} max={to || undefined}
              onChange={(e) => setFrom(e.target.value)} className="input py-2 text-[13px]" />
          </div>
          <div>
            <label htmlFor="report-to" className="mb-1.5 block text-[10px] font-black uppercase tracking-widest text-textMuted">To</label>
            <input id="report-to" type="date" value={to} min={from || undefined}
              onChange={(e) => setTo(e.target.value)} className="input py-2 text-[13px]" />
          </div>
          <div>
            <label htmlFor="report-plan" className="mb-1.5 block text-[10px] font-black uppercase tracking-widest text-textMuted">Plan</label>
            <select id="report-plan" value={plan} onChange={(e) => setPlan(e.target.value)} className="input py-2 text-[13px]">
              {PLAN_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div className="flex flex-wrap gap-1.5 pb-0.5">
            {presets.map((p) => (
              <button key={p.label} type="button" onClick={p.apply}
                className="rounded-full bg-hoverBg px-3.5 py-1.5 text-xs font-bold text-textSecondary transition-all hover:bg-primary-50 hover:text-primary-700 hover:-translate-y-px">
                {p.label}
              </button>
            ))}
          </div>
          {reports.isFetching && !reports.isLoading && (
            <span className="flex items-center gap-1.5 pb-2 text-xs font-bold text-textMuted">
              <Loader2 size={13} className="animate-spin" aria-hidden /> Updating…
            </span>
          )}
        </div>
      </Card>

      {reports.isLoading ? (
        <div className="space-y-6" aria-label="Loading reports">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-28 w-full" />)}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="skeleton h-80 w-full" /><div className="skeleton h-80 w-full" />
          </div>
        </div>
      ) : reports.isError || !data ? (
        <ErrorState
          title="Reports could not be loaded"
          message="The platform reports endpoint did not respond. Check the backend and retry."
          onRetry={() => reports.refetch()}
        />
      ) : (
        <>
          {/* Platform overview */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {kpis.map((k, i) => (
              <Card key={k.label} hover className="reveal p-5" >
                <div style={{ "--stagger": i } as React.CSSProperties}>
                  <span className={`badge-${k.accent} mb-3`}>{k.icon}</span>
                  <p className="text-[10px] font-black uppercase tracking-widest text-textMuted">{k.label}</p>
                  <p className="mt-1 font-display text-2xl font-bold text-textPrimary sm:text-3xl">
                    {k.value === null || k.value === undefined
                      ? "—"
                      : k.money ? inr(k.value)
                      : `${Number(k.value).toLocaleString("en-IN")}${k.suffix ?? ""}`}
                  </p>
                </div>
              </Card>
            ))}
          </div>
          {ov?.pendingProperties ? (
            <p className="text-xs font-bold text-textSecondary">
              {ov.pendingProperties} {ov.pendingProperties === 1 ? "property is" : "properties are"} waiting for approval —{" "}
              <a href="/superadmin/properties" className="text-primary-700 underline underline-offset-2">review them</a>.
            </p>
          ) : null}

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Subscriptions */}
            <Section title="Subscriptions" icon={<PieIcon size={17} aria-hidden />}
              subtitle={data.subscriptions.mrrEstimate !== null
                ? `${data.subscriptions.mrrIsEstimate ? "Estimated MRR" : "MRR"} ${inr(data.subscriptions.mrrEstimate)} / month${data.subscriptions.mrrIsEstimate ? " (from list pricing)" : ""}`
                : "By plan and status"}>
              {data.subscriptions.byPlan.length === 0 && data.subscriptions.byStatus.length === 0 ? (
                <NoData message="No subscription data yet — plans will appear here once owners subscribe." />
              ) : (
                <div className="grid items-center gap-4 sm:grid-cols-2">
                  {data.subscriptions.byPlan.length > 0 ? (
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={data.subscriptions.byPlan} dataKey="count" nameKey="plan"
                            innerRadius={52} outerRadius={82} paddingAngle={3} strokeWidth={0}>
                            {data.subscriptions.byPlan.map((p, i) => (
                              <Cell key={p.plan} fill={COLORS[i % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip contentStyle={tooltipStyle}
                            formatter={(v: number, name: string) => [`${v} owners`, titleCase(name)]} />
                          <Legend formatter={(v: string) => titleCase(v)} wrapperStyle={{ fontSize: 12, fontWeight: 600 }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  ) : <NoData message="No plan breakdown returned." />}
                  <div className="space-y-4">
                    {data.subscriptions.byPlan.length > 0 && (
                      <table className="table">
                        <thead><tr><th>Plan</th><th className="text-right">Owners</th><th className="text-right">MRR</th></tr></thead>
                        <tbody>
                          {data.subscriptions.byPlan.map((p) => (
                            <tr key={p.plan}>
                              <td><Badge accent="saffron">{titleCase(p.plan)}</Badge></td>
                              <td className="text-right font-bold">{p.count}</td>
                              <td className="text-right">{p.mrr !== null ? inr(p.mrr) : "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                    {data.subscriptions.byStatus.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {data.subscriptions.byStatus.map((s) => (
                          <span key={s.status} className="rounded-full bg-hoverBg px-3 py-1.5 text-xs font-bold text-textSecondary">
                            {titleCase(s.status)}: <span className="text-textPrimary">{s.count}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </Section>

            {/* Growth */}
            <Section title="Growth" icon={<TrendingUp size={17} aria-hidden />}
              subtitle="New owners and residents by month">
              {growthEmpty ? (
                <NoData message="No growth recorded in this period yet." />
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.growth} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EEF1F6" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend wrapperStyle={{ fontSize: 12, fontWeight: 600 }} />
                      <Line type="monotone" dataKey="owners" name="Owners" stroke="#7C4DFF" strokeWidth={2.5}
                        dot={{ r: 3 }} connectNulls />
                      <Line type="monotone" dataKey="residents" name="Residents" stroke="#0E9594" strokeWidth={2.5}
                        dot={{ r: 3 }} connectNulls />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Section>

            {/* Collections */}
            <Section title="Collections" icon={<IndianRupee size={17} aria-hidden />}
              subtitle={[
                data.collections.totalCollected !== null ? `Collected ${inr(data.collections.totalCollected)}` : null,
                data.collections.totalBilled !== null ? `billed ${inr(data.collections.totalBilled)}` : null,
              ].filter(Boolean).join(" · ") || "By month"}>
              {collectionsEmpty ? (
                <NoData message="No collections recorded in this period. Rent payments across all properties will chart here." />
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.collections.byMonth} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EEF1F6" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false}
                        tickFormatter={(v: number) => (v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`)} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(v: number, name: string) => [inr(v), name]} />
                      <Legend wrapperStyle={{ fontSize: 12, fontWeight: 600 }} />
                      <Bar dataKey="collected" name="Collected" fill="#FF6B00" radius={[6, 6, 0, 0]} />
                      {data.collections.byMonth.some((m) => m.billed !== null) && (
                        <Bar dataKey="billed" name="Billed" fill="#0E9594" radius={[6, 6, 0, 0]} />
                      )}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Section>

            {/* Dues ageing */}
            <Section title="Dues ageing" icon={<Wallet size={17} aria-hidden />}
              subtitle={ov?.outstandingDues !== null && ov?.outstandingDues !== undefined
                ? `${inr(ov.outstandingDues)} outstanding across the platform`
                : "Outstanding rent by age"}>
              {ageingEmpty ? (
                <NoData message="No outstanding dues — every invoice is settled or not yet due." />
              ) : (
                <>
                  <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.duesAgeing} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#EEF1F6" vertical={false} />
                        <XAxis dataKey="bucket" tick={{ fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false}
                          tickFormatter={(v: number) => (v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`)} />
                        <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [inr(v), "Outstanding"]} />
                        <Bar dataKey="amount" name="Outstanding" radius={[6, 6, 0, 0]}>
                          {data.duesAgeing.map((b, i) => (
                            <Cell key={b.bucket} fill={["#F59E0B", "#FF6B00", "#E11D48", "#7C4DFF"][i % 4]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <table className="table mt-2">
                    <thead><tr><th>Age</th><th className="text-right">Invoices</th><th className="text-right">Outstanding</th></tr></thead>
                    <tbody>
                      {data.duesAgeing.map((b) => (
                        <tr key={b.bucket}>
                          <td className="font-semibold">{titleCase(b.bucket)}</td>
                          <td className="text-right">{b.count ?? "—"}</td>
                          <td className="text-right font-bold">{inr(b.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </Section>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Top properties */}
            <Section title="Top properties" icon={<Building2 size={17} aria-hidden />}
              subtitle="Largest properties on the platform">
              {data.topProperties.length === 0 ? (
                <NoData message="No properties yet — top properties will rank here once owners add PGs." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="table">
                    <thead>
                      <tr><th>Property</th><th>Owner</th><th className="text-right">Residents</th>
                        <th className="text-right">Occupancy</th><th className="text-right">Collections</th></tr>
                    </thead>
                    <tbody>
                      {data.topProperties.map((p, i) => (
                        <tr key={p.id || `${p.name}-${i}`}>
                          <td className="font-bold">{p.name}</td>
                          <td className="text-textSecondary">{p.ownerName ?? "—"}</td>
                          <td className="text-right">{p.residents ?? "—"}</td>
                          <td className="text-right">{p.occupancyRate !== null ? `${Math.round(p.occupancyRate)}%` : "—"}</td>
                          <td className="text-right font-semibold">{p.collections !== null ? inr(p.collections) : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Section>

            {/* Module usage */}
            <Section title="Module usage" icon={<TrendingUp size={17} aria-hidden />}
              subtitle="Which parts of Trivon owners actually use">
              {moduleEmpty ? (
                <NoData message="No module usage recorded in this period yet." />
              ) : (
                <div style={{ height: Math.max(180, data.moduleUsage.length * 38) }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.moduleUsage} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EEF1F6" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="module" width={110}
                        tick={{ fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false}
                        tickFormatter={(v: string) => titleCase(v)} />
                      <Tooltip contentStyle={tooltipStyle}
                        formatter={(v: number) => [v.toLocaleString("en-IN"), "Usage"]}
                        labelFormatter={(v: string) => titleCase(v)} />
                      <Bar dataKey="count" name="Usage" radius={[0, 6, 6, 0]}>
                        {data.moduleUsage.map((m, i) => (
                          <Cell key={m.module} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Section>
          </div>

          {/* Inactive owners */}
          <Section title="Inactive owners" icon={<UserX size={17} aria-hidden />}
              subtitle="Owners who may need a nudge — open their screens to see what is blocking them">
            {data.inactiveOwners.length === 0 ? (
              <NoData message="No inactive owners in this period. Everyone is active." />
            ) : (
              <div className="overflow-x-auto">
                <table className="table">
                  <thead>
                    <tr><th>Owner</th><th>Plan</th><th className="text-right">Properties</th>
                      <th>Last active</th><th className="text-right">Support</th></tr>
                  </thead>
                  <tbody>
                    {data.inactiveOwners.map((o, i) => (
                      <tr key={o.id || `${o.email}-${i}`}>
                        <td>
                          <p className="font-bold">{o.name}</p>
                          <p className="text-xs text-textMuted">{o.email || "—"}</p>
                        </td>
                        <td>{o.plan ? <Badge accent="violet">{titleCase(o.plan)}</Badge> : "—"}</td>
                        <td className="text-right">{o.propertiesCount ?? "—"}</td>
                        <td className="text-textSecondary">{o.lastActiveAt ? fmtDate(o.lastActiveAt) : "Never / unknown"}</td>
                        <td className="text-right">
                          <button type="button" disabled={!o.id || viewingId === o.id}
                            onClick={() => viewOwner(o.id, o.name, o.email, o.plan)}
                            className="btn-secondary btn-sm">
                            {viewingId === o.id
                              ? <Loader2 size={13} className="animate-spin" aria-hidden />
                              : <Eye size={13} aria-hidden />}
                            View screens
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>
        </>
      )}
    </div>
  );
}
