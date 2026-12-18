"use client";

/** Property drill-down: KPIs, floor occupancy, switch-to-property. */
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Building2, IndianRupee, Users, Wrench } from "lucide-react";
import api from "../../../../../lib/axios";
import { inr, titleCase } from "../../../../../lib/format";
import { usePGStore } from "../../../../../store/pgStore";
import { Badge, Button, Card, ErrorState, PageHeader } from "../../../../../components/ui/primitives";
import { Breadcrumbs, KpiStrip, StatusPill } from "../../../../../components/ui/industrial";
import { errMsg, type PropertyMetrics } from "../../../../../components/dashboard/types";

export default function PropertyDetailPage() {
  const params = useParams<{ pgId: string }>();
  const router = useRouter();
  const { currentPG, setPG } = usePGStore();
  const [data, setData] = useState<PropertyMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.get(`/portfolio/${params.pgId}/summary`);
      setData(res.data.data);
    } catch (e) {
      setError(errMsg(e, "Property not found, or it is not one of yours."));
    } finally { setLoading(false); }
  }, [params.pgId]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="space-y-4" aria-label="Loading property">
    <div className="skeleton h-16 w-1/2" /><div className="skeleton h-64 w-full" /></div>;
  if (error || !data) return <ErrorState message={error ?? undefined} onRetry={load} />;

  const isActive = currentPG?.id === data.id;
  const switchTo = async () => {
    setBusy(true); setFlash(null);
    try {
      await api.post("/portfolio/select", { pg_id: data.id });
      setPG({
        id: data.id, name: data.name, address: data.address, city: data.city,
        pincode: data.pincode, owner_id: data.owner_id,
        total_floors: data.total_floors, total_rooms: data.total_rooms,
        total_beds: data.total_beds, amenities: data.amenities ?? [],
        is_active: data.is_active,
      });
      router.push("/dashboard");
    } catch (e) {
      setFlash(errMsg(e, "Could not switch property."));
    } finally { setBusy(false); }
  };

  return (
    <div>
      <Breadcrumbs items={[
        { label: "Home", href: "/dashboard" },
        { label: "Multi-PG", href: "/dashboard/multi-pg" },
        { label: data.name },
      ]} />
      <PageHeader title={data.name} illustration="portfolio"
        subtitle={`${data.address}, ${data.city} ${data.pincode}`}
        actions={
          <span className="flex items-center gap-2">
            <StatusPill status={data.approval_status ?? "active"} />
            <Badge accent="neutral">{titleCase(data.subscription_plan ?? "free")} plan</Badge>
            <Button loading={busy} disabled={isActive} onClick={switchTo}>
              {isActive ? "Currently managing" : "Switch to this property"}
            </Button>
          </span>
        } />

      {flash && (
        <p className="mb-4 rounded-xl border border-rose2-100 bg-rose2-50 px-4 py-3 text-sm font-medium text-textPrimary" role="alert">
          {flash}
        </p>
      )}

      <KpiStrip kpis={[
        { label: "Occupancy", value: `${data.occupancy_rate}%`,
          sub: `${data.occupied_beds} of ${data.beds} beds`,
          icon: <Users size={16} className="text-violet2-600" aria-hidden /> },
        { label: "Residents", value: data.active_residents,
          sub: `${data.rooms_count} rooms set up`,
          icon: <Building2 size={16} className="text-green2-600" aria-hidden /> },
        { label: "Collected this month", value: inr(data.collected_this_month),
          sub: `of ${inr(data.billed_this_month)} billed`,
          icon: <IndianRupee size={16} className="text-green2-600" aria-hidden /> },
        { label: "Open tickets", value: data.open_tickets, sub: "maintenance queue",
          icon: <Wrench size={16} className="text-blue2-600" aria-hidden /> },
      ]} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-display font-bold text-textPrimary">Floor occupancy</h2>
          {!data.floors || data.floors.length === 0 ? (
            <p className="py-6 text-center text-sm text-textSecondary">
              No rooms set up yet for this property.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {data.floors.map((f) => (
                <li key={f.floor}>
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold text-textPrimary">Floor {f.floor}</span>
                    <span className="text-textSecondary">
                      {f.occupied}/{f.beds} beds · {f.rooms} rooms
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-green2-500"
                      style={{ width: `${f.beds ? Math.round((f.occupied / f.beds) * 100) : 0}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="font-display font-bold text-textPrimary">Property</h2>
          <dl className="mt-3 divide-y divide-border text-sm">
            {[
              ["Declared floors", data.total_floors],
              ["Declared rooms", data.total_rooms],
              ["Declared beds", data.total_beds],
              ["Amenities", (data.amenities ?? []).join(", ") || "—"],
            ].map(([label, value]) => (
              <div key={String(label)} className="flex justify-between gap-3 py-2.5">
                <dt className="text-textSecondary">{label}</dt>
                <dd className="text-right font-semibold text-textPrimary">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/dashboard/settings" className="btn-secondary btn-sm">Property settings</Link>
            <Link href="/operations" className="btn-secondary btn-sm">Operations board</Link>
            <Link href="/dashboard/multi-pg" className="btn-ghost btn-sm">All properties</Link>
          </div>
          {!isActive && (
            <p className="mt-3 text-xs text-textMuted">
              Switch to this property to manage its residents, billing and operations.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
