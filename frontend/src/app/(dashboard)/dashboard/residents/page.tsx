"use client";

/** Residents directory — KPIs, searchable/filterable table, CSV, bulk actions. */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BedDouble, Megaphone, ShieldAlert, Timer, UserPlus, Users } from "lucide-react";
import api from "../../../../lib/axios";
import { downloadCsv, fmtDate, inr, titleCase } from "../../../../lib/format";
import { Badge, Button, PageHeader } from "../../../../components/ui/primitives";
import { DataTable, KpiStrip, StatusPill, type Column } from "../../../../components/ui/industrial";
import { apiError, displayStatus, type DirectoryRow, type RoomRow } from "../../../../components/residents/types";

interface Stats {
  active_residents: number; on_notice: number; vacant_beds: number;
  kyc_pending: number; occupancy_rate: number; total_beds: number;
}

export default function ResidentsPage() {
  const [rows, setRows] = useState<DirectoryRow[]>([]);
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [announce, setAnnounce] = useState<{ targets: DirectoryRow[]; title: string; message: string } | null>(null);
  const [announceBusy, setAnnounceBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [res, st, rm] = await Promise.all([
        api.get("/residents", { params: { status: "all" } }),
        api.get("/residents/stats"),
        api.get("/residents/rooms"),
      ]);
      setRows(res.data.data ?? []);
      setStats(st.data.data ?? null);
      setRooms(rm.data.data ?? []);
    } catch (e) {
      setError(apiError(e, "Could not load residents."));
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const tableRows = useMemo(() => rows.map((r) => ({ ...r, id: r.profile.id })), [rows]);
  type Row = (typeof tableRows)[number];

  const columns: Column<Row>[] = [
    { key: "name", header: "Resident", sortable: true, value: (r) => r.user?.name ?? "",
      render: (r) => (
        <span>
          <span className="font-semibold text-textPrimary">{r.user?.name}</span>
          <span className="block text-xs text-textSecondary">{r.user?.email}</span>
        </span>) },
    { key: "room", header: "Room / Bed", sortable: true,
      value: (r) => `${r.room.room_number}-${r.profile.bed_number}`,
      render: (r) => r.room.id
        ? <span>Room {r.room.room_number} · Bed {r.profile.bed_number}
            <span className="block text-xs text-textSecondary">Floor {r.room.floor} · {titleCase(r.room.room_type)}</span></span>
        : "—" },
    { key: "phone", header: "Phone", value: (r) => r.user?.phone ?? "" },
    { key: "rent", header: "Rent", sortable: true, value: (r) => r.profile.monthly_rent,
      render: (r) => inr(r.profile.monthly_rent) },
    { key: "payment", header: "This month", value: (r) => r.payment_status,
      render: (r) => r.payment_status === "no_invoice"
        ? <Badge accent="neutral">No invoice</Badge>
        : <StatusPill status={r.payment_status} /> },
    { key: "kyc", header: "KYC", value: (r) => r.kyc_status,
      render: (r) => <StatusPill status={r.kyc_status} /> },
    { key: "status", header: "Status", value: (r) => displayStatus(r.profile),
      render: (r) => (
        <span>
          <StatusPill status={displayStatus(r.profile)} />
          {r.notice && <span className="block text-xs text-textSecondary">
            vacates {fmtDate(r.notice.expected_vacate_date)} ({r.notice.days_remaining}d)</span>}
        </span>) },
    { key: "joined", header: "Joined", sortable: true, value: (r) => r.profile.check_in_date,
      render: (r) => fmtDate(r.profile.check_in_date) },
  ];

  const exportSelected = (selected: Row[]) => downloadCsv("residents-selected.csv",
    selected.map((r) => ({
      Name: r.user?.name, Phone: r.user?.phone, Email: r.user?.email,
      Room: r.room.room_number, Bed: r.profile.bed_number,
      Rent: r.profile.monthly_rent, Payment: r.payment_status,
      KYC: r.kyc_status, Status: displayStatus(r.profile),
      Joined: r.profile.check_in_date,
    })));

  const sendAnnouncement = async () => {
    if (!announce) return;
    setAnnounceBusy(true);
    try {
      const res = await api.post("/residents/announcement", {
        resident_ids: announce.targets.map((r) => r.profile.id),
        title: announce.title, message: announce.message,
      });
      setNotice(`${res.data.data.recorded_in_app} resident(s) — ${res.data.data.note}`);
      setAnnounce(null);
    } catch (e) { setNotice(apiError(e)); }
    finally { setAnnounceBusy(false); }
  };

  return (
    <div>
      <PageHeader eyebrow="Residents" title="Resident directory"
        subtitle="Everyone staying at this PG — payment, KYC and notice status at a glance."
        illustration="community"
        actions={<Link href="/dashboard/residents/add"><Button><UserPlus size={16} aria-hidden /> Onboard resident</Button></Link>} />

      <KpiStrip kpis={[
        { label: "Active residents", value: stats?.active_residents ?? "—",
          sub: stats ? `${stats.occupancy_rate}% of ${stats.total_beds} beds occupied` : undefined,
          icon: <Users size={16} className="text-violet2-600" aria-hidden /> },
        { label: "On notice", value: stats?.on_notice ?? "—", sub: "Beds freeing up soon",
          icon: <Timer size={16} className="text-amber2-600" aria-hidden /> },
        { label: "Vacant beds", value: stats?.vacant_beds ?? "—", sub: "Ready to allot",
          icon: <BedDouble size={16} className="text-green2-600" aria-hidden /> },
        { label: "KYC pending", value: stats?.kyc_pending ?? "—", sub: "Documents awaiting verification",
          icon: <ShieldAlert size={16} className="text-rose2-600" aria-hidden /> },
      ]} />

      {notice && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-primary-100 bg-primary-50 px-4 py-3 text-sm text-textPrimary" role="status">
          <Megaphone size={16} className="mt-0.5 shrink-0 text-primary-700" aria-hidden />
          <span>{notice}</span>
          <button className="ml-auto font-semibold text-textSecondary" onClick={() => setNotice(null)}>Dismiss</button>
        </div>
      )}

      {announce && (
        <section className="card mb-4 px-5 py-4" aria-label="Notice-board announcement">
          <h2 className="font-display text-base font-bold text-textPrimary">
            Notice-board announcement to {announce.targets.length} resident(s)
          </h2>
          <p className="mt-0.5 text-sm text-textSecondary">
            Saved to each resident&apos;s in-app activity / notice board only.
            SMS, WhatsApp and push delivery are not connected.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block"><span className="label">Title</span>
              <input className="input" value={announce.title}
                onChange={(e) => setAnnounce({ ...announce, title: e.target.value })} /></label>
            <label className="block"><span className="label">Message</span>
              <input className="input" value={announce.message}
                onChange={(e) => setAnnounce({ ...announce, message: e.target.value })} /></label>
          </div>
          <div className="mt-3 flex gap-2">
            <Button size="sm" loading={announceBusy}
              disabled={!announce.title.trim() || !announce.message.trim()}
              onClick={sendAnnouncement}>Post in-app</Button>
            <Button size="sm" variant="secondary" onClick={() => setAnnounce(null)}>Cancel</Button>
          </div>
        </section>
      )}

      <DataTable rows={tableRows} columns={columns} loading={loading} error={error} onRetry={load}
        searchKeys={(r) => `${r.user?.name} ${r.user?.phone} ${r.user?.email} ${r.room.room_number} ${r.profile.bed_number}`}
        filters={[
          { key: "status", label: "Status", options: [
            { value: "active", label: "Active" }, { value: "on_notice", label: "On notice" },
            { value: "on_leave", label: "On leave" }, { value: "vacated", label: "Vacated" }] },
          { key: "room", label: "Room", options: rooms.map((r) => ({ value: r.id, label: `Room ${r.room_number}` })) },
          { key: "payment", label: "Payment", options: [
            { value: "paid", label: "Paid" }, { value: "due", label: "Due" },
            { value: "partially_paid", label: "Partially paid" }, { value: "overdue", label: "Overdue" },
            { value: "no_invoice", label: "No invoice" }] },
          { key: "kyc", label: "KYC", options: [
            { value: "verified", label: "Verified" }, { value: "pending", label: "Pending" },
            { value: "rejected", label: "Rejected" }] },
        ]}
        filterFn={(r, f) =>
          (!f.status || displayStatus(r.profile) === f.status) &&
          (!f.room || r.room.id === f.room) &&
          (!f.payment || r.payment_status === f.payment) &&
          (!f.kyc || r.kyc_status === f.kyc)}
        rowHref={(r) => `/dashboard/residents/${r.profile.id}`}
        bulkActions={[
          { label: "Notice-board announcement", onClick: (sel) => setAnnounce({ targets: sel, title: "", message: "" }) },
          { label: "Export selected", onClick: exportSelected },
        ]}
        exportName="residents.csv"
        emptyTitle="No residents yet"
        emptyMessage="Onboard your first resident to start filling beds." />
    </div>
  );
}
