"use client";

/** Resident 360 — overview, billing, KYC, complaints, gate passes, activity. */
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRightLeft, DoorOpen, Pencil, Timer } from "lucide-react";
import api from "../../../../../lib/axios";
import { fmtDate, inr, titleCase } from "../../../../../lib/format";
import { Badge, Button, Card, ErrorState, PageHeader } from "../../../../../components/ui/primitives";
import {
  AuditTimeline, Breadcrumbs, DataTable, Field, FormSection, KpiStrip,
  StatusPill, Tabs, type AuditEntry, type Column,
} from "../../../../../components/ui/industrial";
import {
  apiError, displayStatus, type Invoice, type Payment, type Resident360, type RoomRow,
} from "../../../../../components/residents/types";

function Detail({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] font-bold uppercase tracking-wider text-textMuted">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium text-textPrimary">{value ?? "—"}</dd>
    </div>
  );
}

export default function Resident360Page() {
  const { id } = useParams() as { id: string };
  const [data, setData] = useState<Resident360 | null>(null);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState("overview");
  const [action, setAction] = useState<"notice" | "transfer" | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [noticeForm, setNoticeForm] = useState({ notice_date: new Date().toISOString().slice(0, 10), reason: "", notice_period_days: 30 });
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [transfer, setTransfer] = useState({ room_id: "", bed_number: "" });
  const [docForm, setDocForm] = useState({ document_type: "id_proof", file_name: "", file_url: "" });
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [res, aud] = await Promise.all([
        api.get(`/residents/${id}`),
        api.get("/audit", { params: { entity: "resident", entity_id: id } }).catch(() => null),
      ]);
      setData(res.data.data);
      setAudit(aud?.data?.data?.items ?? []);
    } catch (e) { setError(apiError(e, "Could not load this resident.")); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const openTransfer = async () => {
    setAction("transfer"); setBanner(null);
    try {
      const res = await api.get("/residents/rooms/available");
      setRooms(res.data.data ?? []);
    } catch (e) { setBanner(apiError(e)); }
  };

  const run = async (fn: () => Promise<string>) => {
    setBusy(true); setBanner(null);
    try { setBanner(await fn()); setAction(null); await load(); }
    catch (e) { setBanner(apiError(e)); }
    finally { setBusy(false); }
  };

  if (loading) return <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="skeleton h-24 w-full" />)}</div>;
  if (error || !data) return <ErrorState message={error ?? "Resident not found."} onRetry={load} />;

  const p = data.profile;
  const vacated = p.status === "checked_out";
  const transferRoom = rooms.find((r) => r.id === transfer.room_id);

  const invoiceCols: Column<Invoice>[] = [
    { key: "invoice_number", header: "Invoice", render: (i) => (
      <Link className="font-semibold text-primary-700 hover:underline"
        href={`/dashboard/financials?invoice=${i.id}`}>{i.invoice_number}</Link>) },
    { key: "period", header: "Period", value: (i) => `${i.billing_year}-${i.billing_month}`,
      render: (i) => `${titleCase(new Date(i.billing_year, i.billing_month - 1).toLocaleString("en-IN", { month: "long" }))} ${i.billing_year}` },
    { key: "total_amount", header: "Total", sortable: true, value: (i) => i.total_amount, render: (i) => inr(i.total_amount) },
    { key: "due_date", header: "Due", render: (i) => fmtDate(i.due_date) },
    { key: "status", header: "Status", render: (i) => <StatusPill status={i.status} /> },
  ];
  const paymentCols: Column<Payment>[] = [
    { key: "receipt_number", header: "Receipt" },
    { key: "payment_date", header: "Date", render: (pay) => fmtDate(pay.payment_date) },
    { key: "payment_method", header: "Method", render: (pay) => titleCase(pay.payment_method) },
    { key: "amount_paid", header: "Amount", sortable: true, value: (pay) => pay.amount_paid, render: (pay) => inr(pay.amount_paid) },
    { key: "is_verified", header: "Verified", render: (pay) => pay.is_verified
      ? <Badge accent="green">Verified</Badge> : <Badge accent="amber">Pending</Badge> },
  ];

  return (
    <div>
      <Breadcrumbs items={[
        { label: "Residents", href: "/dashboard/residents" },
        { label: data.user?.name ?? "Resident" },
      ]} />
      <PageHeader eyebrow="Resident 360" title={data.user?.name ?? "Resident"}
        subtitle={`Room ${data.room.room_number} · Bed ${p.bed_number} · ${data.user?.phone ?? ""}`}
        illustration="community"
        actions={!vacated ? (
          <>
            <Link href={`/dashboard/residents/${id}/edit`}><Button variant="secondary"><Pencil size={15} aria-hidden /> Edit</Button></Link>
            <Button variant="secondary" onClick={openTransfer}><ArrowRightLeft size={15} aria-hidden /> Transfer room</Button>
            {p.status === "notice_period"
              ? <Button variant="secondary" loading={busy} onClick={() => run(async () => {
                  await api.post(`/residents/${id}/notice/withdraw`); return "Notice withdrawn — resident is active again."; })}>
                  Withdraw notice</Button>
              : <Button variant="secondary" onClick={() => { setAction("notice"); setBanner(null); }}>
                  <Timer size={15} aria-hidden /> Serve notice</Button>}
            <Link href={`/dashboard/residents/${id}/vacate`}>
              <Button variant="danger"><DoorOpen size={15} aria-hidden /> Vacate</Button></Link>
          </>
        ) : <StatusPill status="vacated" />} />

      <KpiStrip kpis={[
        { label: "Status", value: <StatusPill status={displayStatus(p)} />,
          sub: data.notice ? `Vacates ${fmtDate(data.notice.expected_vacate_date)} (${data.notice.days_remaining} days)` : undefined },
        { label: "Monthly rent", value: inr(p.monthly_rent), sub: `Due on day ${p.rent_due_date}` },
        { label: "Outstanding dues", value: inr(data.billing.outstanding.total_dues),
          sub: data.billing.outstanding.total_dues > 0 ? "Unpaid invoices + charges" : "All clear" },
        { label: "KYC", value: <StatusPill status={data.kyc_status} />,
          sub: `${data.documents.length} document(s) on file` },
      ]} />

      {banner && (
        <div className="mb-4 rounded-xl border border-primary-100 bg-primary-50 px-4 py-3 text-sm text-textPrimary" role="status">
          {banner}
        </div>
      )}

      {action === "notice" && (
        <FormSection title="Serve notice" description="Resident moves to on-notice with a vacate countdown. The bed stays occupied until vacate.">
          <Field label="Notice date" required>
            <input type="date" className="input" value={noticeForm.notice_date}
              onChange={(e) => setNoticeForm({ ...noticeForm, notice_date: e.target.value })} />
          </Field>
          <Field label="Notice period (days)" required>
            <input type="number" min={0} className="input" value={noticeForm.notice_period_days}
              onChange={(e) => setNoticeForm({ ...noticeForm, notice_period_days: Number(e.target.value) })} />
          </Field>
          <Field label="Reason" full>
            <input className="input" placeholder="e.g. Relocating for work" value={noticeForm.reason}
              onChange={(e) => setNoticeForm({ ...noticeForm, reason: e.target.value })} />
          </Field>
          <div className="flex gap-2 sm:col-span-2">
            <Button loading={busy} onClick={() => run(async () => {
              const res = await api.post(`/residents/${id}/notice`, noticeForm);
              return `Notice served. Expected vacate ${fmtDate(res.data.data.expected_vacate_date)}.`; })}>
              Serve notice</Button>
            <Button variant="secondary" onClick={() => setAction(null)}>Cancel</Button>
          </div>
        </FormSection>
      )}

      {action === "transfer" && (
        <FormSection title="Transfer room" description="Only vacant beds can be selected. Occupancy counts move with the resident.">
          <Field label="Target room" required>
            <select className="input" value={transfer.room_id}
              onChange={(e) => setTransfer({ room_id: e.target.value, bed_number: "" })}>
              <option value="">Select a room with vacant beds…</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  Room {r.room_number} (floor {r.floor}, {titleCase(r.room_type)}) — {r.vacant_beds.length} vacant
                </option>))}
            </select>
          </Field>
          <Field label="Vacant bed" required>
            <select className="input" value={transfer.bed_number} disabled={!transferRoom}
              onChange={(e) => setTransfer({ ...transfer, bed_number: e.target.value })}>
              <option value="">Select bed…</option>
              {(transferRoom?.vacant_beds ?? []).map((b) => <option key={b} value={b}>Bed {b}</option>)}
            </select>
          </Field>
          <div className="flex gap-2 sm:col-span-2">
            <Button loading={busy} disabled={!transfer.room_id || !transfer.bed_number}
              onClick={() => run(async () => {
                await api.post(`/residents/${id}/transfer`, transfer);
                return `Transferred to room ${transferRoom?.room_number} bed ${transfer.bed_number}.`; })}>
              Confirm transfer</Button>
            <Button variant="secondary" onClick={() => setAction(null)}>Cancel</Button>
          </div>
        </FormSection>
      )}

      <Tabs active={tab} onChange={setTab} tabs={[
        { key: "overview", label: "Overview" },
        { key: "billing", label: "Billing", count: data.billing.invoices.length },
        { key: "documents", label: "Documents / KYC", count: data.documents.length },
        { key: "complaints", label: "Complaints", count: data.complaints.length },
        { key: "gate", label: "Gate passes & visitors", count: data.gate_passes.length + data.visitors.length },
        { key: "activity", label: "Activity", count: audit.length },
      ]} />

      {tab === "overview" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="px-5 py-5">
            <h2 className="mb-4 font-display text-base font-bold text-textPrimary">Profile</h2>
            <dl className="grid grid-cols-2 gap-4">
              <Detail label="Name" value={data.user?.name} />
              <Detail label="Phone" value={data.user?.phone} />
              <Detail label="Email" value={data.user?.email} />
              <Detail label="Purpose of stay" value={titleCase(p.purpose_of_stay)} />
              <Detail label="Company / college" value={p.company_or_college} />
              <Detail label="From" value={`${p.city_of_origin}, ${p.state_of_origin}`} />
              <Detail label="Permanent address" value={p.permanent_address} />
              <Detail label="ID proof" value={`${titleCase(p.id_proof_type)} · ${p.id_proof_number}`} />
              <Detail label="Meals opted" value={p.meal_opted ? "Yes" : "No"} />
              <Detail label="Notes" value={p.notes} />
            </dl>
          </Card>
          <div className="space-y-4">
            <Card className="px-5 py-5">
              <h2 className="mb-4 font-display text-base font-bold text-textPrimary">Emergency contact</h2>
              <dl className="grid grid-cols-2 gap-4">
                <Detail label="Name" value={p.emergency_contact_name} />
                <Detail label="Relation" value={p.emergency_contact_relation} />
                <Detail label="Phone" value={p.emergency_contact_phone} />
              </dl>
            </Card>
            <Card className="px-5 py-5">
              <h2 className="mb-4 font-display text-base font-bold text-textPrimary">Stay details</h2>
              <dl className="grid grid-cols-2 gap-4">
                <Detail label="Room / bed" value={`Room ${data.room.room_number} · Bed ${p.bed_number} (floor ${data.room.floor})`} />
                <Detail label="Checked in" value={fmtDate(p.check_in_date)} />
                <Detail label="Monthly rent" value={inr(p.monthly_rent)} />
                <Detail label="Security deposit" value={inr(p.security_deposit)} />
                <Detail label="Rent due day" value={p.rent_due_date} />
                {p.notice_date && <Detail label="Notice served" value={fmtDate(p.notice_date)} />}
                {p.notice_reason && <Detail label="Notice reason" value={p.notice_reason} />}
                {vacated && <Detail label="Vacated" value={fmtDate(p.check_out_date)} />}
                {vacated && p.settlement_refund != null && (
                  <Detail label="Settlement refund" value={inr(p.settlement_refund)} />)}
              </dl>
            </Card>
          </div>
        </div>
      )}

      {tab === "billing" && (
        <div className="space-y-5">
          <Card className="px-5 py-4">
            <div className="flex flex-wrap items-center gap-6 text-sm">
              <span>Security deposit held: <strong>{inr(p.security_deposit)}</strong></span>
              <span>Outstanding: <strong>{inr(data.billing.outstanding.total_dues)}</strong>
                <span className="text-textSecondary"> (invoices {inr(data.billing.outstanding.invoice_balance)} +
                uninvoiced charges {inr(data.billing.outstanding.uninvoiced_charges)})</span></span>
              {data.billing.deposits.map((d) => (
                <span key={d.id}>Deposit record: <StatusPill status={d.status} />
                  {d.refund_amount > 0 && <> refund {inr(d.refund_amount)} on {fmtDate(d.refund_date)}</>}</span>
              ))}
            </div>
          </Card>
          <div>
            <h2 className="mb-2 font-display text-base font-bold text-textPrimary">Invoices</h2>
            <DataTable rows={data.billing.invoices} columns={invoiceCols}
              emptyTitle="No invoices yet" emptyMessage="Invoices appear here once generated from Financials." />
          </div>
          <div>
            <h2 className="mb-2 font-display text-base font-bold text-textPrimary">Payments</h2>
            <DataTable rows={data.billing.payments} columns={paymentCols}
              emptyTitle="No payments recorded" />
          </div>
        </div>
      )}

      {tab === "documents" && (
        <div className="space-y-4">
          <Card className="px-5 py-4 text-sm text-textSecondary">
            Verification is a manual review by owner/staff. External Aadhaar verification is
            <strong className="text-textPrimary"> not connected</strong> — recording a document
            stores its file name / URL only.
          </Card>
          {data.documents.length === 0 && (
            <Card className="px-5 py-8 text-center text-sm text-textSecondary">No documents on file yet.</Card>
          )}
          {data.documents.map((doc) => (
            <Card key={doc.id} className="px-5 py-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-textPrimary">{doc.file_name}</p>
                  <p className="text-xs text-textSecondary">
                    {titleCase(doc.document_type)} · uploaded {fmtDate(doc.uploaded_at)}
                    {doc.file_path?.startsWith("http") && <> · <a className="text-primary-700 hover:underline" href={doc.file_path} target="_blank" rel="noreferrer">Open file</a></>}
                  </p>
                  {doc.verification_status === "rejected" && doc.rejection_reason && (
                    <p className="mt-1 text-xs text-error">Rejected: {doc.rejection_reason}</p>)}
                </div>
                <span className="ml-auto flex items-center gap-2">
                  <StatusPill status={doc.verification_status ?? (doc.is_verified ? "verified" : "pending")} />
                  {doc.verification_status !== "verified" && (
                    <Button size="sm" loading={busy} onClick={() => run(async () => {
                      await api.put(`/residents/${id}/documents/${doc.id}/verify`);
                      return `${doc.file_name} verified.`; })}>Verify</Button>)}
                  {doc.verification_status !== "rejected" && (
                    <Button size="sm" variant="danger" onClick={() => setRejecting(doc.id)}>Reject</Button>)}
                </span>
              </div>
              {rejecting === doc.id && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <input className="input max-w-sm" placeholder="Reason for rejection"
                    value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
                  <Button size="sm" variant="danger" loading={busy} onClick={() => run(async () => {
                    await api.put(`/residents/${id}/documents/${doc.id}/reject`, { reason: rejectReason });
                    setRejecting(null); setRejectReason("");
                    return `${doc.file_name} rejected.`; })}>Confirm reject</Button>
                  <Button size="sm" variant="secondary" onClick={() => setRejecting(null)}>Cancel</Button>
                </div>
              )}
            </Card>
          ))}
          <FormSection title="Record a document" description="File name / URL record for KYC review.">
            <Field label="Document type">
              <select className="input" value={docForm.document_type}
                onChange={(e) => setDocForm({ ...docForm, document_type: e.target.value })}>
                <option value="id_proof">ID proof</option>
                <option value="address_proof">Address proof</option>
                <option value="rental_agreement">Rental agreement</option>
                <option value="photo">Photo</option>
              </select>
            </Field>
            <Field label="File name" required>
              <input className="input" placeholder="aadhaar-front.pdf" value={docForm.file_name}
                onChange={(e) => setDocForm({ ...docForm, file_name: e.target.value })} />
            </Field>
            <Field label="File URL (optional)" full>
              <input className="input" placeholder="https://…" value={docForm.file_url}
                onChange={(e) => setDocForm({ ...docForm, file_url: e.target.value })} />
            </Field>
            <div className="sm:col-span-2">
              <Button size="sm" loading={busy} disabled={!docForm.file_name.trim()}
                onClick={() => run(async () => {
                  await api.post(`/residents/${id}/documents/record`, docForm);
                  setDocForm({ document_type: "id_proof", file_name: "", file_url: "" });
                  return "Document recorded — pending verification."; })}>
                Record document</Button>
            </div>
          </FormSection>
        </div>
      )}

      {tab === "complaints" && (
        <DataTable rows={data.complaints} emptyTitle="No complaints"
          emptyMessage="Maintenance tickets raised by this resident appear here."
          columns={[
            { key: "title", header: "Ticket", render: (c) => (
              <span><span className="font-semibold text-textPrimary">{c.title}</span>
                <span className="block text-xs text-textSecondary">{titleCase(c.category)}</span></span>) },
            { key: "priority", header: "Priority", render: (c) => <StatusPill status={c.priority} /> },
            { key: "status", header: "Status", render: (c) => <StatusPill status={c.status} /> },
            { key: "created_at", header: "Raised", render: (c) => fmtDate(c.created_at) },
          ]} />
      )}

      {tab === "gate" && (
        <div className="space-y-5">
          <div>
            <h2 className="mb-2 font-display text-base font-bold text-textPrimary">Gate passes / curfew requests</h2>
            <DataTable rows={data.gate_passes} emptyTitle="No gate passes"
              columns={[
                { key: "request_date", header: "Date", render: (g) => fmtDate(g.request_date) },
                { key: "reason", header: "Reason" },
                { key: "expected_return_time", header: "Expected return", render: (g) => fmtDate(g.expected_return_time) },
                { key: "status", header: "Status", render: (g) => <StatusPill status={g.status} /> },
              ]} />
          </div>
          <div>
            <h2 className="mb-2 font-display text-base font-bold text-textPrimary">Visitors</h2>
            <DataTable rows={data.visitors} emptyTitle="No visitors recorded"
              columns={[
                { key: "visitor_name", header: "Visitor", render: (v) => (
                  <span><span className="font-semibold text-textPrimary">{v.visitor_name}</span>
                    <span className="block text-xs text-textSecondary">{v.visitor_phone}</span></span>) },
                { key: "purpose", header: "Purpose" },
                { key: "gate_pass_code", header: "Gate pass" },
                { key: "entry_time", header: "Entry", render: (v) => fmtDate(v.entry_time) },
                { key: "status", header: "Status", render: (v) => <StatusPill status={v.status} /> },
              ]} />
          </div>
        </div>
      )}

      {tab === "activity" && (
        <Card className="px-5 py-5">
          <AuditTimeline entries={audit} />
        </Card>
      )}
    </div>
  );
}
