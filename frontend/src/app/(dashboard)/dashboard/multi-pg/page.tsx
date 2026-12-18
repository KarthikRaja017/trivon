"use client";

/** Multi-PG portfolio: KPI strip + per-property metrics from
 * GET /api/portfolio/summary. Owner only. */
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Building2, IndianRupee, Plus, Users, Wrench } from "lucide-react";
import api from "../../../../lib/axios";
import { inr, titleCase } from "../../../../lib/format";
import { useAuthStore } from "../../../../store/authStore";
import { usePGStore } from "../../../../store/pgStore";
import { Badge, Button, EmptyState, ErrorState, PageHeader } from "../../../../components/ui/primitives";
import { Breadcrumbs, DataTable, KpiStrip, StatusPill } from "../../../../components/ui/industrial";
import { errMsg, type PropertyMetrics } from "../../../../components/dashboard/types";

interface Summary {
  totals: {
    properties: number; beds: number; occupied_beds: number; occupancy_rate: number;
    active_residents: number; collected_this_month: number;
    billed_this_month: number; open_tickets: number;
  };
  properties: PropertyMetrics[];
}

export default function MultiPgPage() {
  const { user } = useAuthStore();
  const { currentPG, setPG } = usePGStore();
  const [data, setData] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [switching, setSwitching] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (user && user.role !== "owner") { setLoading(false); return; }
    setLoading(true); setError(null);
    try {
      const res = await api.get("/portfolio/summary");
      setData(res.data.data);
    } catch (e) {
      setError(errMsg(e, "Could not load your portfolio. Try again."));
    } finally { setLoading(false); }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const switchTo = async (p: PropertyMetrics) => {
    setSwitching(p.id); setFlash(null);
    try {
      await api.post("/portfolio/select", { pg_id: p.id });
      setPG({
        id: p.id, name: p.name, address: p.address, city: p.city, pincode: p.pincode,
        owner_id: p.owner_id, total_floors: p.total_floors, total_rooms: p.total_rooms,
        total_beds: p.total_beds, amenities: p.amenities ?? [], is_active: p.is_active,
      });
      setFlash(`Now managing ${p.name}.`);
    } catch (e) {
      setFlash(errMsg(e, "Could not switch property."));
    } finally { setSwitching(null); }
  };

  if (user && user.role !== "owner") {
    return (
      <div>
        <PageHeader title="Multi-PG" illustration="portfolio"
          subtitle="Portfolio view is for owners managing more than one property." />
        <Link href="/dashboard" className="btn-primary">Back to dashboard</Link>
      </div>
    );
  }
  if (error && !loading) return <ErrorState message={error} onRetry={load} />;

  const t = data?.totals;
  return (
    <div>
      <Breadcrumbs items={[{ label: "Home", href: "/dashboard" }, { label: "Multi-PG" }]} />
      <PageHeader title="All properties" illustration="portfolio"
        subtitle="Every PG you own, with live occupancy, collections and tickets."
        actions={<Link href="/dashboard/multi-pg/new" className="btn-primary"><Plus size={16} aria-hidden /> Add property</Link>} />

      {flash && (
        <p className="mb-4 rounded-xl border border-green2-100 bg-green2-50 px-4 py-3 text-sm font-medium text-textPrimary" role="status">
          {flash}
        </p>
      )}

      {t && (
        <KpiStrip kpis={[
          { label: "Properties", value: t.properties, sub: `${t.beds} beds total`,
            icon: <Building2 size={16} className="text-green2-600" aria-hidden /> },
          { label: "Occupancy", value: `${t.occupancy_rate}%`,
            sub: `${t.occupied_beds} of ${t.beds} beds · ${t.active_residents} residents`,
            icon: <Users size={16} className="text-violet2-600" aria-hidden /> },
          { label: "Collected this month", value: inr(t.collected_this_month),
            sub: `of ${inr(t.billed_this_month)} billed`,
            icon: <IndianRupee size={16} className="text-green2-600" aria-hidden /> },
          { label: "Open tickets", value: t.open_tickets, sub: "across all properties",
            icon: <Wrench size={16} className="text-blue2-600" aria-hidden /> },
        ]} />
      )}

      {!loading && data && data.properties.length === 0 ? (
        <EmptyState illustration="portfolio" title="No properties yet"
          message="Add your first PG and Trivon will set up its rooms and beds."
          action={<Link href="/dashboard/multi-pg/new" className="btn-primary">Add property</Link>} />
      ) : (
        <DataTable<PropertyMetrics>
          rows={data?.properties ?? []} loading={loading} error={error} onRetry={load}
          emptyTitle="No properties yet"
          searchKeys={(p) => `${p.name} ${p.city}`}
          exportName="portfolio.csv"
          columns={[
            { key: "name", header: "Property", sortable: true, render: (p) => (
              <span>
                <Link href={`/dashboard/multi-pg/${p.id}`} className="font-semibold text-primary-700 hover:underline">
                  {p.name}
                </Link>
                {currentPG?.id === p.id && <Badge accent="saffron" className="ml-2">Active</Badge>}
                <span className="block text-xs text-textSecondary">{p.city} · {p.pincode}</span>
              </span>) },
            { key: "occupancy_rate", header: "Occupancy", sortable: true, value: (p) => p.occupancy_rate,
              render: (p) => (
                <span>
                  <span className="font-semibold text-textPrimary">{p.occupancy_rate}%</span>
                  <span className="block text-xs text-textSecondary">{p.occupied_beds}/{p.beds} beds · {p.active_residents} residents</span>
                </span>) },
            { key: "collected_this_month", header: "Collected (month)", sortable: true,
              value: (p) => p.collected_this_month,
              render: (p) => (
                <span>{inr(p.collected_this_month)}
                  <span className="block text-xs text-textSecondary">of {inr(p.billed_this_month)} billed</span>
                </span>) },
            { key: "open_tickets", header: "Open tickets", sortable: true, value: (p) => p.open_tickets },
            { key: "approval_status", header: "Status",
              render: (p) => <StatusPill status={p.approval_status ?? (p.is_active ? "active" : "inactive")} /> },
            { key: "subscription_plan", header: "Plan",
              render: (p) => titleCase(p.subscription_plan ?? "free") },
            { key: "actions", header: "", render: (p) => (
              <span className="flex gap-2">
                <Link href={`/dashboard/multi-pg/${p.id}`} className="btn-secondary btn-sm">View</Link>
                <Button size="sm" variant="ghost" loading={switching === p.id}
                  disabled={currentPG?.id === p.id} onClick={() => switchTo(p)}>
                  {currentPG?.id === p.id ? "Managing" : "Switch"}
                </Button>
              </span>) },
          ]}
        />
      )}
    </div>
  );
}
