"use client";

/** Analytics — occupancy, collections, dues ageing, food economics,
 *  complaint resolution, churn and property comparison. Real data only. */
import React, { useCallback, useEffect, useState } from "react";
import { BedDouble, Download, IndianRupee, Users, Wrench } from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import api from "../../../../lib/axios";
import { downloadCsv, inr, titleCase } from "../../../../lib/format";
import { usePGStore } from "../../../../store/pgStore";
import { Button, Card, EmptyState, ErrorState, PageHeader } from "../../../../components/ui/primitives";
import { Breadcrumbs, DataTable, KpiStrip } from "../../../../components/ui/industrial";
import { errMsg } from "../../../../components/financials/finUi";

interface Analytics {
  months: number;
  occupancy: {
    total_rooms: number; total_beds: number; occupied_beds: number;
    vacant_beds: number; occupancy_rate: number | null;
    maintenance_rooms: number;
    by_room_type: { name: string; rooms: number; Total: number; Occupied: number }[];
  } | null;
  collection_series: { label: string; billed: number; collected: number;
    collection_rate: number | null }[];
  dues_ageing: { bucket: string; amount: number; invoice_count: number }[];
  food: {
    series: { label: string; grocery_cost: number;
      meal_revenue_billed: number; margin: number }[];
    grocery_cost_total: number; meal_revenue_billed_total: number; note: string;
  } | null;
  complaints: {
    total: number; resolved: number; open: number;
    avg_resolution_hours: number | null;
    by_category: { category: string; total: number; resolved: number;
      avg_resolution_hours: number | null }[];
  } | null;
  churn_series: { label: string; joined: number; vacated: number; net: number }[];
  properties: {
    pg_id: string; name: string; city: string; rooms: number; beds: number;
    occupied_beds: number; vacant_beds: number; occupancy_rate: number | null;
    active_residents: number; billed: number; collected: number;
    collection_rate: number | null; outstanding: number; expenses: number;
    net: number;
  }[];
  metrics: { totalResidents: number; totalRevenue: number };
}

const BUCKET_COLORS: Record<string, string> = {
  "Not due": "#2563EB", "0–7 days": "#D97706", "8–15 days": "#FF6B00",
  "16–30 days": "#E11D48", "30+ days": "#9F1239",
};

function ChartCard({ title, sub, empty, children }: {
  title: string; sub: string; empty: boolean; children: React.ReactElement;
}) {
  return (
    <Card className="min-w-0 overflow-hidden px-5 py-4">
      <h3 className="font-display font-bold text-textPrimary">{title}</h3>
      <p className="mb-3 text-xs text-textSecondary">{sub}</p>
      {empty ? (
        <EmptyState illustration="analytics" title="No data in this range"
          message="This chart builds itself from real records — nothing is estimated or invented." />
      ) : (
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

const axisTick = { fontSize: 12 };
const inrTick = (v: number) => `₹${Math.round(v / 1000)}k`;
const inrTip = (v: number, name: string) => [inr(v), name] as [string, string];

export default function AnalyticsPage() {
  const currentPG = usePGStore((s) => s.currentPG);
  const [months, setMonths] = useState(6);
  const [scope, setScope] = useState<string>("current");
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const pgId = scope === "all" ? "all" : currentPG?.id;
      const res = await api.get("/analytics", {
        params: { months, ...(pgId ? { pg_id: pgId } : {}) },
      });
      setData(res.data?.data ?? null);
    } catch (e) {
      setError(errMsg(e, "Could not load analytics. Is the backend running?"));
    } finally { setLoading(false); }
  }, [months, scope, currentPG?.id]);

  useEffect(() => { void load(); }, [load]);

  const exportCsv = () => {
    if (!data) return;
    const rows: Record<string, unknown>[] = [];
    data.collection_series.forEach((c, i) => {
      rows.push({
        month: c.label, billed: c.billed, collected: c.collected,
        collection_rate_pct: c.collection_rate ?? "",
        grocery_cost: data.food?.series[i]?.grocery_cost ?? "",
        meal_revenue_billed: data.food?.series[i]?.meal_revenue_billed ?? "",
        joined: data.churn_series[i]?.joined ?? "",
        vacated: data.churn_series[i]?.vacated ?? "",
      });
    });
    downloadCsv(`analytics-${months}months.csv`, rows);
  };

  const occ = data?.occupancy;
  const lastCollection = data?.collection_series[data.collection_series.length - 1];

  return (
    <div>
      <Breadcrumbs items={[{ label: "Dashboard", href: "/dashboard" }, { label: "Analytics" }]} />
      <PageHeader
        eyebrow="Insights"
        title="Analytics"
        subtitle={scope === "all"
          ? "All your properties combined"
          : currentPG ? `Performance for ${currentPG.name}` : "Property performance"}
        illustration="analytics"
        actions={
          <>
            <select className="input !w-auto !py-2" value={scope}
              aria-label="Property scope"
              onChange={(e) => setScope(e.target.value)}>
              <option value="current">Current PG</option>
              <option value="all">All my PGs</option>
            </select>
            <div className="flex overflow-hidden rounded-xl border border-border" role="group"
              aria-label="Date range">
              {[3, 6, 12].map((m) => (
                <button key={m} onClick={() => setMonths(m)}
                  aria-pressed={months === m}
                  className={`px-3.5 py-2 text-sm font-semibold ${
                    months === m
                      ? "bg-primary-500 text-white"
                      : "bg-white text-textSecondary hover:text-textPrimary"}`}>
                  {m}M
                </button>
              ))}
            </div>
            <Button variant="secondary" onClick={exportCsv} disabled={!data}>
              <Download size={15} aria-hidden /> CSV
            </Button>
          </>
        }
      />

      {error && <ErrorState message={error} onRetry={load} />}
      {loading && !data && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="px-5 py-8"><div className="skeleton h-48 w-full" /></Card>
          ))}
        </div>
      )}

      {data && (
        <>
          <KpiStrip kpis={[
            {
              label: "Occupancy",
              value: occ?.occupancy_rate != null ? `${occ.occupancy_rate}%` : "—",
              sub: occ ? `${occ.occupied_beds} of ${occ.total_beds} beds · ${occ.vacant_beds} vacant` : "",
              icon: <BedDouble size={16} className="text-blue2-600" aria-hidden />,
            },
            {
              label: "Active residents",
              value: data.metrics.totalResidents,
              sub: occ ? `${occ.total_rooms} rooms · ${occ.maintenance_rooms} under maintenance` : "",
              icon: <Users size={16} className="text-violet2-600" aria-hidden />,
            },
            {
              label: "Collection rate (latest month)",
              value: lastCollection?.collection_rate != null
                ? `${lastCollection.collection_rate}%` : "—",
              sub: lastCollection
                ? `${inr(lastCollection.collected)} of ${inr(lastCollection.billed)} billed`
                : "",
              icon: <IndianRupee size={16} className="text-green2-600" aria-hidden />,
            },
            {
              label: "Avg complaint resolution",
              value: data.complaints?.avg_resolution_hours != null
                ? `${data.complaints.avg_resolution_hours}h` : "—",
              sub: data.complaints
                ? `${data.complaints.resolved} resolved · ${data.complaints.open} open (${months}M)`
                : "",
              icon: <Wrench size={16} className="text-primary-500" aria-hidden />,
            },
          ]} />

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <ChartCard title="Collection rate by month"
              sub="Billed vs verified collections. Rate = collected ÷ billed."
              empty={data.collection_series.every((c) => c.billed === 0 && c.collected === 0)}>
              <BarChart data={data.collection_series}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={axisTick} />
                <YAxis tick={axisTick} tickFormatter={inrTick} />
                <Tooltip formatter={inrTip} />
                <Legend />
                <Bar dataKey="billed" name="Billed" fill="#C7D2FE" radius={[4, 4, 0, 0]} />
                <Bar dataKey="collected" name="Collected" fill="#16A34A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartCard>

            <ChartCard title="Dues ageing"
              sub="Outstanding invoice balances by days past due date."
              empty={data.dues_ageing.every((b) => b.amount === 0)}>
              <BarChart data={data.dues_ageing}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="bucket" tick={axisTick} />
                <YAxis tick={axisTick} tickFormatter={inrTick} />
                <Tooltip formatter={inrTip} />
                <Bar dataKey="amount" name="Outstanding" radius={[4, 4, 0, 0]}>
                  {data.dues_ageing.map((b) => (
                    <Cell key={b.bucket} fill={BUCKET_COLORS[b.bucket] ?? "#FF6B00"} />
                  ))}
                </Bar>
              </BarChart>
            </ChartCard>

            <ChartCard title="Food cost vs meal revenue"
              sub={data.food?.note ?? "Grocery expenses vs meal-plan billing."}
              empty={!data.food || data.food.series.every(
                (f) => f.grocery_cost === 0 && f.meal_revenue_billed === 0)}>
              <BarChart data={data.food?.series ?? []}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={axisTick} />
                <YAxis tick={axisTick} tickFormatter={inrTick} />
                <Tooltip formatter={inrTip} />
                <Legend />
                <Bar dataKey="meal_revenue_billed" name="Meal revenue billed" fill="#0E9594" radius={[4, 4, 0, 0]} />
                <Bar dataKey="grocery_cost" name="Grocery cost" fill="#D97706" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartCard>

            <ChartCard title="Resident churn"
              sub="Check-ins (joined) vs check-outs (vacated) per month."
              empty={data.churn_series.every((c) => c.joined === 0 && c.vacated === 0)}>
              <LineChart data={data.churn_series}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={axisTick} />
                <YAxis tick={axisTick} allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="joined" name="Joined"
                  stroke="#16A34A" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="vacated" name="Vacated"
                  stroke="#E11D48" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ChartCard>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <Card className="min-w-0 overflow-hidden px-5 py-4">
              <h3 className="font-display font-bold text-textPrimary">Bed map summary</h3>
              <p className="mb-3 text-xs text-textSecondary">
                Occupied vs total beds by room type, right now.
              </p>
              {!occ || occ.by_room_type.length === 0 ? (
                <EmptyState illustration="rooms" title="No rooms yet"
                  message="Add rooms and beds to see occupancy by room type." />
              ) : (
                <ul className="space-y-3">
                  {occ.by_room_type.map((t) => (
                    <li key={t.name}>
                      <div className="flex justify-between text-sm">
                        <span className="font-medium text-textPrimary">
                          {t.name} <span className="text-textSecondary">· {t.rooms} room(s)</span>
                        </span>
                        <span className="text-textSecondary">
                          {t.Occupied}/{t.Total} beds
                          {t.Total ? ` · ${Math.round(t.Occupied / t.Total * 100)}%` : ""}
                        </span>
                      </div>
                      <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-blue2-600"
                          style={{ width: `${t.Total ? t.Occupied / t.Total * 100 : 0}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="min-w-0 overflow-hidden px-5 py-4">
              <h3 className="font-display font-bold text-textPrimary">
                Complaints by category ({months}M)
              </h3>
              <p className="mb-3 text-xs text-textSecondary">
                Maintenance requests, resolution time from raised to resolved.
              </p>
              {!data.complaints || data.complaints.by_category.length === 0 ? (
                <EmptyState illustration="maintenance" title="No complaints in range"
                  message="Maintenance requests raised in this period will appear here by category." />
              ) : (
                <div className="table-wrap !border-0">
                  <table className="table">
                    <thead><tr>
                      <th>Category</th><th>Raised</th><th>Resolved</th><th>Avg resolution</th>
                    </tr></thead>
                    <tbody>
                      {data.complaints.by_category.map((c) => (
                        <tr key={c.category}>
                          <td className="font-medium text-textPrimary">{titleCase(c.category)}</td>
                          <td>{c.total}</td>
                          <td>{c.resolved}</td>
                          <td>{c.avg_resolution_hours != null
                            ? `${c.avg_resolution_hours}h` : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>

          <h3 className="mb-3 mt-6 font-display text-lg font-bold text-textPrimary">
            Property comparison
          </h3>
          <p className="mb-3 -mt-2 text-sm text-textSecondary">
            Every property you own, over the last {months} month(s).
            Net = collected − expenses.
          </p>
          <DataTable
            rows={data.properties.map((p) => ({ ...p, id: p.pg_id }))}
            exportName="property-comparison.csv"
            searchKeys={(r) => `${r.name} ${r.city}`}
            emptyTitle="No properties yet"
            emptyMessage="Properties you own will be compared here."
            columns={[
              { key: "name", header: "Property", sortable: true,
                render: (r) => (<span className="font-semibold text-textPrimary">{r.name}
                  <span className="block text-xs font-normal text-textSecondary">{r.city}</span></span>) },
              { key: "occupancy_rate", header: "Occupancy", sortable: true,
                value: (r) => r.occupancy_rate ?? -1,
                render: (r) => r.occupancy_rate != null
                  ? `${r.occupancy_rate}% (${r.occupied_beds}/${r.beds})` : "—" },
              { key: "active_residents", header: "Residents", sortable: true },
              { key: "billed", header: "Billed", sortable: true,
                value: (r) => r.billed, render: (r) => inr(r.billed) },
              { key: "collected", header: "Collected", sortable: true,
                value: (r) => r.collected,
                render: (r) => <span className="font-semibold text-green2-600">{inr(r.collected)}</span> },
              { key: "collection_rate", header: "Collection %", sortable: true,
                value: (r) => r.collection_rate ?? -1,
                render: (r) => r.collection_rate != null ? `${r.collection_rate}%` : "—" },
              { key: "outstanding", header: "Outstanding", sortable: true,
                value: (r) => r.outstanding,
                render: (r) => r.outstanding > 0
                  ? <span className="font-semibold text-rose2-600">{inr(r.outstanding)}</span>
                  : inr(0) },
              { key: "expenses", header: "Expenses", sortable: true,
                value: (r) => r.expenses, render: (r) => inr(r.expenses) },
              { key: "net", header: "Net", sortable: true,
                value: (r) => r.net,
                render: (r) => <span className={`font-bold ${r.net >= 0 ? "text-green2-600" : "text-rose2-600"}`}>{inr(r.net)}</span> },
            ]}
          />
        </>
      )}
    </div>
  );
}
