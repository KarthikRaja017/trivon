"use client";

/** Rooms & beds — floor-wise occupancy board + rooms table. */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BedDouble, Plus, Timer, Wrench } from "lucide-react";
import api from "../../../../lib/axios";
import { inr, titleCase } from "../../../../lib/format";
import { Button, PageHeader } from "../../../../components/ui/primitives";
import { DataTable, KpiStrip, StatusPill, Tabs, type Column } from "../../../../components/ui/industrial";
import { BedLegend, RoomBedCard } from "../../../../components/rooms/BedMap";
import { apiError, type RoomRow } from "../../../../components/residents/types";

interface Board {
  floors: { floor: number; rooms: RoomRow[] }[];
  rooms: RoomRow[];
  kpis: { total_beds: number; occupied: number; vacant: number;
          on_notice: number; maintenance: number; occupancy_rate: number };
}

export default function RoomsPage() {
  const [board, setBoard] = useState<Board | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState("board");

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.get("/rooms/bed-map");
      setBoard(res.data.data);
    } catch (e) { setError(apiError(e, "Could not load rooms.")); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const columns: Column<RoomRow>[] = useMemo(() => [
    { key: "room_number", header: "Room", sortable: true,
      render: (r) => <span className="font-semibold text-textPrimary">Room {r.room_number}</span> },
    { key: "floor", header: "Floor", sortable: true, value: (r) => r.floor,
      render: (r) => (r.floor === 0 ? "Ground" : r.floor) },
    { key: "room_type", header: "Type", render: (r) => titleCase(r.room_type) },
    { key: "total_beds", header: "Beds", sortable: true, value: (r) => r.total_beds },
    { key: "occupied_beds", header: "Occupied", sortable: true, value: (r) => r.occupied_beds,
      render: (r) => `${r.occupied_beds} / ${r.total_beds}` },
    { key: "vacant", header: "Vacant beds", value: (r) => r.vacant_beds.join(", "),
      render: (r) => r.vacant_beds.length ? r.vacant_beds.join(", ") : "—" },
    { key: "monthly_rent", header: "Rent / bed", sortable: true, value: (r) => r.monthly_rent,
      render: (r) => inr(r.monthly_rent) },
    { key: "status", header: "Status", render: (r) => <StatusPill status={r.status} /> },
  ], []);

  const floors = useMemo(() => Array.from(new Set((board?.rooms ?? []).map((r) => r.floor))).sort((a, b) => a - b), [board]);

  return (
    <div>
      <PageHeader eyebrow="Rooms & beds" title="Occupancy board"
        subtitle="Every bed at a glance — occupied, vacant, on notice or under maintenance."
        illustration="rooms"
        actions={<Link href="/dashboard/rooms/new"><Button><Plus size={16} aria-hidden /> Add room</Button></Link>} />

      <KpiStrip kpis={[
        { label: "Occupancy", value: board ? `${board.kpis.occupancy_rate}%` : "—",
          sub: board ? `${board.kpis.occupied} of ${board.kpis.total_beds} beds` : undefined,
          icon: <BedDouble size={16} className="text-blue2-600" aria-hidden /> },
        { label: "Vacant beds", value: board?.kpis.vacant ?? "—", sub: "Ready to allot" },
        { label: "On notice", value: board?.kpis.on_notice ?? "—", sub: "Freeing up soon",
          icon: <Timer size={16} className="text-amber2-600" aria-hidden /> },
        { label: "Maintenance", value: board?.kpis.maintenance ?? "—", sub: "Beds blocked",
          icon: <Wrench size={16} className="text-textMuted" aria-hidden /> },
      ]} />

      <Tabs active={tab} onChange={setTab} tabs={[
        { key: "board", label: "Bed map" },
        { key: "table", label: "Rooms table", count: board?.rooms.length },
      ]} />

      {loading && <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[1, 2, 3].map((i) => <div key={i} className="skeleton h-40 w-full" />)}</div>}
      {!loading && error && (
        <div className="card px-5 py-8 text-center" role="alert">
          <p className="font-semibold text-error">{error}</p>
          <Button variant="secondary" size="sm" className="mt-3" onClick={load}>Try again</Button>
        </div>
      )}

      {!loading && !error && tab === "board" && (
        <div>
          <BedLegend />
          {(board?.floors ?? []).length === 0 && (
            <div className="card px-5 py-10 text-center text-sm text-textSecondary">
              No rooms yet. <Link className="font-semibold text-primary-700 hover:underline" href="/dashboard/rooms/new">Add your first room</Link>.
            </div>
          )}
          {(board?.floors ?? []).map(({ floor, rooms }) => (
            <section key={floor} className="mb-6" aria-label={`Floor ${floor}`}>
              <h2 className="mb-3 font-display text-base font-extrabold text-textPrimary">
                {floor === 0 ? "Ground floor" : `Floor ${floor}`}
                <span className="ml-2 text-sm font-semibold text-textSecondary">
                  {rooms.reduce((n, r) => n + r.occupied_beds, 0)}/
                  {rooms.reduce((n, r) => n + r.total_beds, 0)} beds occupied
                </span>
              </h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {rooms.map((room) => <RoomBedCard key={room.id} room={room} />)}
              </div>
            </section>
          ))}
        </div>
      )}

      {!loading && tab === "table" && (
        <DataTable rows={board?.rooms ?? []} columns={columns} loading={loading}
          error={error} onRetry={load}
          searchKeys={(r) => `${r.room_number} ${r.room_type} ${r.amenities.join(" ")}`}
          filters={[
            { key: "floor", label: "Floor", options: floors.map((f) => ({
              value: String(f), label: f === 0 ? "Ground" : `Floor ${f}` })) },
            { key: "type", label: "Type", options: ["single", "double", "triple", "dormitory"]
              .map((t) => ({ value: t, label: titleCase(t) })) },
            { key: "status", label: "Status", options: [
              { value: "available", label: "Available" },
              { value: "fully_occupied", label: "Fully occupied" },
              { value: "maintenance", label: "Maintenance" },
              { value: "reserved", label: "Reserved" }] },
            { key: "vacancy", label: "Vacancy", options: [
              { value: "has_vacant", label: "Has vacant beds" },
              { value: "full", label: "Full" }] },
          ]}
          filterFn={(r, f) =>
            (!f.floor || String(r.floor) === f.floor) &&
            (!f.type || r.room_type === f.type) &&
            (!f.status || r.status === f.status) &&
            (!f.vacancy || (f.vacancy === "has_vacant" ? r.vacant_beds.length > 0 : r.vacant_beds.length === 0))}
          rowHref={(r) => `/dashboard/rooms/${r.id}`}
          exportName="rooms.csv"
          emptyTitle="No rooms yet" emptyMessage="Add a room to start allotting beds." />
      )}
    </div>
  );
}
