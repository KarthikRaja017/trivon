"use client";

/** Room detail — beds, allot/transfer, maintenance, audit history. */
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRightLeft, Pencil, UserPlus, Wrench } from "lucide-react";
import api from "../../../../../lib/axios";
import { fmtDate, inr, titleCase } from "../../../../../lib/format";
import { Badge, Button, Card, ErrorState, PageHeader } from "../../../../../components/ui/primitives";
import {
  AuditTimeline, Breadcrumbs, DataTable, Field, FormSection, KpiStrip,
  StatusPill, type AuditEntry,
} from "../../../../../components/ui/industrial";
import { BedChipView, BedLegend } from "../../../../../components/rooms/BedMap";
import {
  apiError, displayStatus, type DirectoryRow, type RoomRow,
} from "../../../../../components/residents/types";

export default function RoomDetailPage() {
  const { id } = useParams() as { id: string };
  const [room, setRoom] = useState<RoomRow | null>(null);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [allotBed, setAllotBed] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<DirectoryRow[]>([]);
  const [candidateId, setCandidateId] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [res, aud] = await Promise.all([
        api.get(`/rooms/room/${id}`),
        api.get("/audit", { params: { entity: "room", entity_id: id } }).catch(() => null),
      ]);
      setRoom(res.data.data);
      setAudit(aud?.data?.data?.items ?? []);
    } catch (e) { setError(apiError(e, "Could not load this room.")); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const run = async (fn: () => Promise<string>) => {
    setBusy(true); setBanner(null);
    try { setBanner(await fn()); await load(); }
    catch (e) { setBanner(apiError(e)); }
    finally { setBusy(false); }
  };

  const openAllot = async (bed: string) => {
    setAllotBed(bed); setCandidateId(""); setBanner(null);
    try {
      const res = await api.get("/residents");
      setCandidates((res.data.data ?? []).filter(
        (r: DirectoryRow) => r.profile.status !== "checked_out"));
    } catch (e) { setBanner(apiError(e)); }
  };

  if (loading) return <div className="space-y-3">{[1, 2].map((i) => <div key={i} className="skeleton h-32 w-full" />)}</div>;
  if (error || !room) return <ErrorState message={error ?? "Room not found."} onRetry={load} />;

  return (
    <div>
      <Breadcrumbs items={[{ label: "Rooms & beds", href: "/dashboard/rooms" },
        { label: `Room ${room.room_number}` }]} />
      <PageHeader eyebrow="Room detail" title={`Room ${room.room_number}`}
        subtitle={`${room.floor === 0 ? "Ground floor" : `Floor ${room.floor}`} · ${titleCase(room.room_type)} · ${inr(room.monthly_rent)}/bed`}
        illustration="rooms"
        actions={(
          <>
            <Link href={`/dashboard/rooms/${id}/edit`}>
              <Button variant="secondary"><Pencil size={15} aria-hidden /> Edit room</Button></Link>
            {room.status !== "maintenance"
              ? <Button variant="secondary" loading={busy} disabled={room.occupied_beds > 0}
                  title={room.occupied_beds > 0 ? "Room has occupants — use per-bed maintenance" : undefined}
                  onClick={() => run(async () => {
                    await api.put(`/rooms/room/${id}`, { status: "maintenance" });
                    return "Room marked under maintenance."; })}>
                  <Wrench size={15} aria-hidden /> Mark maintenance</Button>
              : <Button variant="secondary" loading={busy}
                  onClick={() => run(async () => {
                    await api.put(`/rooms/room/${id}`, { status: "available" });
                    return "Room is available again."; })}>
                  Mark available</Button>}
          </>
        )} />

      <KpiStrip kpis={[
        { label: "Occupied", value: `${room.occupied_beds}/${room.total_beds}`, sub: "Beds filled" },
        { label: "Vacant beds", value: room.vacant_beds.length,
          sub: room.vacant_beds.length ? room.vacant_beds.join(", ") : "None" },
        { label: "Rent / bed", value: inr(room.monthly_rent) },
        { label: "Status", value: <StatusPill status={room.status} /> },
      ]} />

      {banner && (
        <div className="mb-4 rounded-xl border border-primary-100 bg-primary-50 px-4 py-3 text-sm" role="status">{banner}</div>
      )}

      <Card className="mb-5 px-5 py-5">
        <h2 className="mb-1 font-display text-base font-bold text-textPrimary">Beds</h2>
        <p className="mb-3 text-sm text-textSecondary">
          Click a vacant bed to allot or transfer a resident. Maintenance beds are blocked from allotment.
        </p>
        <BedLegend />
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {room.beds.map((bed) => (
            <div key={bed.bed_number}>
              {bed.resident_id
                ? <Link href={`/dashboard/residents/${bed.resident_id}`}><BedChipView bed={bed} /></Link>
                : <BedChipView bed={bed} onClick={bed.state === "vacant" ? () => openAllot(bed.bed_number) : undefined} />}
              {(bed.state === "vacant" || bed.state === "maintenance") && room.status !== "maintenance" && (
                <button type="button"
                  className="mt-1.5 text-xs font-semibold text-textSecondary hover:text-primary-700"
                  onClick={() => run(async () => {
                    await api.post(`/rooms/room/${id}/beds/${bed.bed_number}/maintenance`,
                      { maintenance: bed.state === "vacant" });
                    return bed.state === "vacant"
                      ? `Bed ${bed.bed_number} is under maintenance.`
                      : `Bed ${bed.bed_number} is available again.`; })}>
                  {bed.state === "vacant" ? "Mark maintenance" : "Mark available"}
                </button>
              )}
            </div>
          ))}
        </div>
        {room.amenities.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {room.amenities.map((a) => <Badge key={a} accent="blue">{a}</Badge>)}
          </div>
        )}
      </Card>

      {allotBed && (
        <FormSection title={`Allot bed ${allotBed}`}
          description="Pick an existing resident to move here, or onboard a new resident straight into this bed.">
          <Field label="Existing resident (transfer)" full>
            <select className="input" value={candidateId} onChange={(e) => setCandidateId(e.target.value)}>
              <option value="">Select resident…</option>
              {candidates.map((r) => (
                <option key={r.profile.id} value={r.profile.id}>
                  {r.user?.name} — currently room {r.room.room_number} bed {r.profile.bed_number} ({titleCase(displayStatus(r.profile))})
                </option>))}
            </select>
          </Field>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button loading={busy} disabled={!candidateId}
              onClick={() => run(async () => {
                await api.post(`/rooms/room/${id}/allot`, { resident_id: candidateId, bed_number: allotBed });
                setAllotBed(null);
                return `Bed ${allotBed} allotted.`; })}>
              <ArrowRightLeft size={15} aria-hidden /> Allot / transfer</Button>
            <Link href="/dashboard/residents/add">
              <Button variant="secondary"><UserPlus size={15} aria-hidden /> Onboard new resident</Button></Link>
            <Button variant="ghost" onClick={() => setAllotBed(null)}>Cancel</Button>
          </div>
        </FormSection>
      )}

      <h2 className="mb-2 font-display text-base font-bold text-textPrimary">Residents in this room</h2>
      <div className="mb-5">
        <DataTable rows={(room.residents ?? []).map((r) => ({ ...r }))}
          emptyTitle="No residents in this room"
          columns={[
            { key: "name", header: "Resident", render: (r) => (
              <Link className="font-semibold text-primary-700 hover:underline"
                href={`/dashboard/residents/${r.id}`}>{r.name ?? "—"}</Link>) },
            { key: "bed_number", header: "Bed", render: (r) => `Bed ${r.bed_number}` },
            { key: "phone", header: "Phone", render: (r) => r.phone ?? "—" },
            { key: "monthly_rent", header: "Rent", value: (r) => r.monthly_rent, render: (r) => inr(r.monthly_rent) },
            { key: "status", header: "Status", render: (r) => (
              <StatusPill status={r.status === "notice_period" ? "on_notice" : r.status} />) },
            { key: "check_in_date", header: "Since", render: (r) => fmtDate(r.check_in_date) },
          ]} />
      </div>

      <Card className="px-5 py-5">
        <h2 className="mb-4 font-display text-base font-bold text-textPrimary">Room activity</h2>
        <AuditTimeline entries={audit} />
      </Card>
    </div>
  );
}
