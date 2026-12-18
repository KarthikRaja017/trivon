"use client";

/** Maintenance ticket detail: workflow actions, assignment, comments,
 *  photo evidence, status history + audit timeline. */
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ImagePlus, MessageSquare, Star } from "lucide-react";
import api from "../../../../../lib/axios";
import { fmtDateTime, inr, titleCase } from "../../../../../lib/format";
import { useAuthStore } from "../../../../../store/authStore";
import { Badge, Button, ErrorState, PageHeader } from "../../../../../components/ui/primitives";
import {
  AuditTimeline, Breadcrumbs, Field, FormSection, StatusPill, type AuditEntry,
} from "../../../../../components/ui/industrial";
import {
  PriorityPill, SlaBadge, errMsg, slaDueLabel,
  type Assignees, type Ticket,
} from "../../../../../components/maintenance/ticketUi";

const NEXT_LABEL: Record<string, string> = {
  assigned: "Mark assigned", in_progress: "Start work", on_hold: "Put on hold",
  resolved: "Resolve", closed: "Close ticket", cancelled: "Cancel ticket",
};

export default function TicketDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const isStaff = user?.role === "owner" || user?.role === "staff";
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [assignees, setAssignees] = useState<Assignees>({ staff: [], vendors: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [comment, setComment] = useState("");
  const [assignee, setAssignee] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [resolveForm, setResolveForm] = useState({ resolution_notes: "", actual_cost: "" });
  const [rating, setRating] = useState(0);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.get(`/maintenance/requests/${params.id}`);
      setTicket(res.data?.data ?? null);
      const a = await api.get("/audit", {
        params: { entity: "maintenance_request", entity_id: params.id, per_page: 50 },
      }).catch(() => null);
      setAudit(a?.data?.data?.items ?? []);
      if (isStaff) {
        const asg = await api.get("/maintenance/assignees").catch(() => null);
        if (asg) setAssignees(asg.data?.data ?? { staff: [], vendors: [] });
      }
    } catch (e) {
      setError(errMsg(e, "Could not load this ticket."));
    } finally { setLoading(false); }
  }, [params.id, isStaff]);

  useEffect(() => { void load(); }, [load]);

  const act = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true); setNotice(null);
    try {
      await fn();
      setNotice(done);
      await load();
    } catch (e) { setNotice(errMsg(e, "Action failed.")); }
    finally { setBusy(false); }
  };

  const changeStatus = (next: string) => act(
    () => api.post(`/maintenance/requests/${params.id}/status`, {
      new_status: next,
      ...(next === "resolved" ? {
        resolution_notes: resolveForm.resolution_notes || undefined,
        actual_cost: resolveForm.actual_cost ? Number(resolveForm.actual_cost) : undefined,
      } : {}),
    }),
    `Ticket moved to ${titleCase(next)}.`);

  const assign = () => {
    if (!assignee) { setNotice("Pick a staff member or vendor to assign."); return; }
    const [kind, id] = assignee.split(":");
    void act(
      () => api.post(`/maintenance/requests/${params.id}/assign`,
        kind === "vendor" ? { vendor_id: id } : { assigned_to: id }),
      "Ticket assigned.");
  };

  if (loading) return <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="skeleton h-24 w-full" />)}</div>;
  if (error || !ticket) {
    return (
      <div>
        <Breadcrumbs items={[{ label: "Maintenance", href: "/dashboard/maintenance" }, { label: "Ticket" }]} />
        <ErrorState message={error || "Ticket not found."} onRetry={() => void load()} />
      </div>
    );
  }

  const isOwnerResident = user?.id === ticket.resident_id;
  const canRate = isOwnerResident && ["resolved", "closed"].includes(ticket.status) && !ticket.resident_rating;

  return (
    <div>
      <Breadcrumbs items={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Maintenance", href: "/dashboard/maintenance" },
        { label: ticket.title },
      ]} />
      <PageHeader
        eyebrow={`${titleCase(ticket.category)} ticket`}
        title={ticket.title}
        subtitle={`Raised by ${ticket.resident_name ?? "resident"}${ticket.room ? ` · Room ${ticket.room}` : ""} · ${fmtDateTime(ticket.created_at)}`}
        illustration="maintenance"
        actions={
          <Button variant="secondary" onClick={() => router.push("/dashboard/maintenance")}>
            <ArrowLeft size={15} aria-hidden /> Back to queue
          </Button>
        }
      />
      {notice && (
        <p role="status" className="mb-4 rounded-xl bg-primary-50 px-4 py-2.5 text-sm font-medium text-primary-700">{notice}</p>
      )}

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <StatusPill status={ticket.status} />
        <PriorityPill priority={ticket.priority} />
        <SlaBadge ticket={ticket} />
        <span className="text-xs text-textSecondary">{slaDueLabel(ticket)}</span>
        <Badge accent="neutral">Assignee: {ticket.assigned_staff_name ?? "Unassigned"}</Badge>
        {ticket.actual_cost != null && <Badge accent="green">Actual cost {inr(ticket.actual_cost)}</Badge>}
        {ticket.estimated_cost != null && ticket.actual_cost == null &&
          <Badge accent="amber">Estimated {inr(ticket.estimated_cost)}</Badge>}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <FormSection title="Description">
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-textPrimary sm:col-span-2">
              {ticket.description}
            </p>
            {ticket.resolution_notes && (
              <p className="rounded-xl bg-green2-50 px-4 py-3 text-sm text-green2-600 sm:col-span-2">
                <span className="font-bold">Resolution:</span> {ticket.resolution_notes}
                {ticket.resolved_at && <> · {fmtDateTime(ticket.resolved_at)}</>}
              </p>
            )}
          </FormSection>

          <FormSection title="Photo evidence" description="Image URLs attached to this ticket.">
            <div className="sm:col-span-2">
              {(ticket.images ?? []).length === 0
                ? <p className="text-sm text-textSecondary">No photos attached yet.</p>
                : (
                  <ul className="flex flex-wrap gap-3">
                    {(ticket.images ?? []).map((src) => (
                      <li key={src}>
                        <a href={src} target="_blank" rel="noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={src} alt="Ticket evidence" className="h-28 w-36 rounded-xl border border-border object-cover" />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              <div className="mt-3 flex flex-wrap gap-2">
                <input className="input min-w-[240px] flex-1" value={photoUrl}
                  placeholder="Paste an image URL to attach…" aria-label="Photo URL"
                  onChange={(e) => setPhotoUrl(e.target.value)} />
                <Button variant="secondary" loading={busy} onClick={() => {
                  if (!photoUrl.trim()) { setNotice("Paste an image URL first."); return; }
                  void act(
                    () => api.put(`/maintenance/requests/${params.id}`,
                      { images: [...(ticket.images ?? []), photoUrl.trim()] }),
                    "Photo attached.").then(() => setPhotoUrl(""));
                }}>
                  <ImagePlus size={15} aria-hidden /> Attach
                </Button>
              </div>
            </div>
          </FormSection>

          <section className="card mb-5 px-5 py-5" aria-label="Comments">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-textPrimary">
              <MessageSquare size={17} className="text-blue2-600" aria-hidden /> Comments
            </h2>
            <ul className="mt-4 space-y-3">
              {(ticket.comments ?? []).map((c) => (
                <li key={c.id} className="rounded-xl bg-muted px-4 py-3">
                  <p className="text-sm text-textPrimary">{c.comment}</p>
                  <p className="mt-1 text-xs text-textSecondary">
                    {c.user_name ?? "User"}{c.role ? ` (${c.role})` : ""} · {fmtDateTime(c.created_at)}
                  </p>
                </li>
              ))}
              {(ticket.comments ?? []).length === 0 &&
                <li className="text-sm text-textSecondary">No comments yet.</li>}
            </ul>
            <div className="mt-4 flex flex-wrap gap-2">
              <input className="input min-w-[240px] flex-1" value={comment}
                placeholder="Add an update…" aria-label="New comment"
                onChange={(e) => setComment(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && comment.trim()) {
                    void act(() => api.post(`/maintenance/requests/${params.id}/comments`,
                      { comment: comment.trim() }), "Comment posted.").then(() => setComment(""));
                  }
                }} />
              <Button loading={busy} onClick={() => {
                if (!comment.trim()) { setNotice("Write a comment first."); return; }
                void act(() => api.post(`/maintenance/requests/${params.id}/comments`,
                  { comment: comment.trim() }), "Comment posted.").then(() => setComment(""));
              }}>Post</Button>
            </div>
          </section>
        </div>

        <div>
          {isStaff && (
            <FormSection title="Workflow" description="Transitions are enforced server-side.">
              <div className="space-y-3 sm:col-span-2">
                <Field label="Assign to staff / vendor">
                  <span className="flex gap-2">
                    <select className="input" value={assignee} aria-label="Assignee"
                      onChange={(e) => setAssignee(e.target.value)}>
                      <option value="">Select…</option>
                      {assignees.staff.map((s) => (
                        <option key={s.id} value={`staff:${s.id}`}>{s.name} ({s.role})</option>))}
                      {assignees.vendors.map((v) => (
                        <option key={v.id} value={`vendor:${v.id}`}>{v.name} (vendor · {titleCase(v.specialty)})</option>))}
                    </select>
                    <Button variant="secondary" loading={busy} onClick={assign}>Assign</Button>
                  </span>
                </Field>
                {(ticket.allowed_transitions ?? []).includes("resolved") && (
                  <>
                    <Field label="Resolution notes">
                      <textarea className="input" rows={2} value={resolveForm.resolution_notes}
                        placeholder="What was fixed?"
                        onChange={(e) => setResolveForm({ ...resolveForm, resolution_notes: e.target.value })} />
                    </Field>
                    <Field label="Actual cost (₹)">
                      <input type="number" min={0} className="input" value={resolveForm.actual_cost}
                        onChange={(e) => setResolveForm({ ...resolveForm, actual_cost: e.target.value })} />
                    </Field>
                  </>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  {(ticket.allowed_transitions ?? [])
                    .filter((n) => n !== "assigned")
                    .map((next) => (
                      <Button key={next} loading={busy}
                        variant={next === "cancelled" ? "danger" : next === "resolved" || next === "closed" ? "primary" : "secondary"}
                        onClick={() => void changeStatus(next)}>
                        {NEXT_LABEL[next] ?? titleCase(next)}
                      </Button>
                    ))}
                  {(ticket.allowed_transitions ?? []).length === 0 && (
                    <p className="text-sm text-textSecondary">This ticket is {ticket.status} — no further transitions.</p>
                  )}
                </div>
                {ticket.status === "open" && (
                  <p className="text-xs text-textSecondary">Assign the ticket to move it to Assigned, then start work.</p>
                )}
              </div>
            </FormSection>
          )}

          {canRate && (
            <FormSection title="Rate this repair">
              <div className="sm:col-span-2">
                <div className="flex gap-1" role="radiogroup" aria-label="Rating">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" aria-label={`${n} star`} onClick={() => setRating(n)}>
                      <Star size={24} className={n <= rating ? "fill-amber2-500 text-amber2-500" : "text-border"} />
                    </button>
                  ))}
                </div>
                <Button className="mt-3" loading={busy} disabled={!rating}
                  onClick={() => void act(
                    () => api.post(`/maintenance/requests/${params.id}/rate`, { rating }),
                    "Thanks for rating.")}>
                  Submit rating
                </Button>
              </div>
            </FormSection>
          )}
          {ticket.resident_rating != null && (
            <p className="card mb-5 px-5 py-4 text-sm text-textSecondary">
              Resident rating: <span className="font-bold text-textPrimary">{ticket.resident_rating}/5</span>
              {ticket.resident_feedback ? ` — ${ticket.resident_feedback}` : ""}
            </p>
          )}

          <section className="card mb-5 px-5 py-5" aria-label="Status history">
            <h2 className="mb-4 font-display text-base font-bold text-textPrimary">Status history</h2>
            <AuditTimeline entries={(ticket.history ?? []).map((h) => ({
              id: h.id,
              action: `${h.old_status} -> ${h.new_status}`,
              description: h.note || `${titleCase(h.old_status)} → ${titleCase(h.new_status)}`,
              actor_name: h.changed_by_name,
              created_at: h.created_at,
            }))} />
          </section>

          <section className="card px-5 py-5" aria-label="Audit trail">
            <h2 className="mb-4 font-display text-base font-bold text-textPrimary">Audit trail</h2>
            <AuditTimeline entries={audit} />
            <p className="mt-3 text-xs text-textMuted">
              <Link href="/dashboard/maintenance" className="font-semibold text-primary-700 hover:underline">
                Back to the ticket queue
              </Link>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
