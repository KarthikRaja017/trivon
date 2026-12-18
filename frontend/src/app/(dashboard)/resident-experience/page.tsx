"use client";

/** Resident experience: notices, polls, packages, complaint, gate pass, SOS.
 * Owner/staff see the same lists for their PG (management lives in Operations). */
import React, { useCallback, useEffect, useState } from "react";
import { Megaphone, Package, Siren, TicketCheck, Vote, Wrench } from "lucide-react";
import api from "../../../lib/axios";
import { fmtDate, fmtDateTime, titleCase } from "../../../lib/format";
import { useAuthStore } from "../../../store/authStore";
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader } from "../../../components/ui/primitives";
import { Breadcrumbs, Field, FormSection, StatusPill, Tabs } from "../../../components/ui/industrial";
import {
  errMsg, type GatePass, type Notice, type PackageItem, type Poll, type Ticket,
} from "../../../components/dashboard/types";

const TABS = [
  { key: "notices", label: "Notices" },
  { key: "polls", label: "Polls" },
  { key: "packages", label: "Packages" },
  { key: "complaint", label: "Raise complaint" },
  { key: "gate-pass", label: "Gate pass" },
  { key: "sos", label: "SOS" },
];

export default function ResidentExperiencePage() {
  const { user } = useAuthStore();
  const isResident = user?.role === "resident";
  const [tab, setTab] = useState("notices");
  const [notices, setNotices] = useState<Notice[]>([]);
  const [polls, setPolls] = useState<Poll[]>([]);
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [gatePasses, setGatePasses] = useState<GatePass[]>([]);
  const [complaints, setComplaints] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [complaint, setComplaint] = useState({ title: "", description: "", category: "other", priority: "medium" });
  const [gate, setGate] = useState({ pass_type: "guest_pass", visitor_name: "", visitor_phone: "", purpose: "", visit_date: "", expected_time: "" });
  const [sos, setSos] = useState({ message: "", location: "" });

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t && TABS.some((x) => x.key === t)) setTab(t);
  }, []);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [n, p, pk, g] = await Promise.all([
        api.get("/resident-experience/notices"),
        api.get("/resident-experience/polls"),
        api.get("/resident-experience/packages"),
        api.get("/resident-experience/gate-passes"),
      ]);
      setNotices(n.data.data); setPolls(p.data.data);
      setPackages(pk.data.data); setGatePasses(g.data.data);
      if (isResident) {
        const c = await api.get("/resident-experience/complaints");
        setComplaints(c.data.data);
      }
    } catch (e) {
      setError(errMsg(e, "Could not load. Check your connection and try again."));
    } finally { setLoading(false); }
  }, [isResident]);

  useEffect(() => { load(); }, [load]);

  const act = async (fn: () => Promise<string>) => {
    setBusy(true); setFlash(null);
    try { setFlash(await fn()); await load(); }
    catch (e) { setFlash(errMsg(e, "Something went wrong. Try again.")); }
    finally { setBusy(false); }
  };

  if (error && !loading) return <ErrorState message={error} onRetry={load} />;

  const waiting = packages.filter((p) => p.status === "received").length;

  return (
    <div>
      <Breadcrumbs items={[{ label: "Home", href: "/dashboard" }, { label: "Resident experience" }]} />
      <PageHeader title="Resident experience" illustration="community"
        subtitle={isResident
          ? "Notices, polls, packages, complaints, gate passes and SOS for your PG."
          : "What residents see for this property. Post notices, polls and log packages from Operations."} />

      {flash && (
        <p className="mb-4 rounded-xl border border-green2-100 bg-green2-50 px-4 py-3 text-sm font-medium text-textPrimary" role="status">
          {flash}
        </p>
      )}

      <Tabs tabs={TABS.map((t) => t.key === "packages" ? { ...t, count: waiting } : t)}
        active={tab} onChange={setTab} />

      {loading ? (
        <div className="space-y-3" aria-label="Loading">
          {[1, 2, 3].map((i) => <div key={i} className="skeleton h-20 w-full" />)}
        </div>
      ) : tab === "notices" ? (
        notices.length === 0 ? (
          <EmptyState illustration="notifications" title="No notices yet"
            message="Announcements from your PG office will appear here." />
        ) : (
          <div className="space-y-3">
            {notices.map((n) => (
              <Card key={n.id} className="p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Megaphone size={16} className="text-primary-600" aria-hidden />
                  <h3 className="font-display font-bold text-textPrimary">{n.title}</h3>
                  {n.pinned && <Badge accent="saffron">Pinned</Badge>}
                  <Badge accent="neutral">{titleCase(n.category)}</Badge>
                  <span className="ml-auto text-xs text-textMuted">{fmtDate(n.created_at)}</span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm text-textSecondary">{n.body}</p>
                {n.expires_at && <p className="mt-2 text-xs text-textMuted">Until {fmtDate(n.expires_at)}</p>}
              </Card>
            ))}
          </div>
        )
      ) : tab === "polls" ? (
        polls.length === 0 ? (
          <EmptyState illustration="community" title="No polls yet"
            message="When the office runs a poll — menu choices, event dates — vote here." />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {polls.map((poll) => (
              <Card key={poll.id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="flex items-center gap-2 font-display font-bold text-textPrimary">
                    <Vote size={16} className="text-violet2-600" aria-hidden />{poll.question}
                  </h3>
                  <StatusPill status={poll.status === "open" ? "open" : "closed"} />
                </div>
                <p className="mt-1 text-xs text-textMuted">
                  {poll.total_votes} vote{poll.total_votes === 1 ? "" : "s"}
                  {poll.closes_at ? ` · closes ${fmtDateTime(poll.closes_at)}` : ""}
                </p>
                <div className="mt-4 space-y-2.5">
                  {poll.results.map((r, i) => {
                    const pct = poll.total_votes ? Math.round((r.votes / poll.total_votes) * 100) : 0;
                    const mine = poll.my_vote === i;
                    return (
                      <div key={i}>
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <span className={mine ? "font-bold text-primary-700" : "font-medium text-textPrimary"}>
                            {r.option}{mine ? " · your vote" : ""}
                          </span>
                          <span className="text-textSecondary">{r.votes} · {pct}%</span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                          <div className={`h-full rounded-full ${mine ? "bg-primary-500" : "bg-violet2-500"}`}
                            style={{ width: `${pct}%` }} />
                        </div>
                        {isResident && poll.status === "open" && poll.my_vote === null && (
                          <Button size="sm" variant="secondary" className="mt-1.5" loading={busy}
                            onClick={() => act(async () => {
                              await api.post(`/resident-experience/polls/${poll.id}/vote`, { option_index: i });
                              return "Vote recorded. Thanks!";
                            })}>
                            Vote for {r.option}
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
                {isResident && poll.my_vote !== null && (
                  <p className="mt-3 text-xs text-textSecondary">One vote per resident — yours is counted above.</p>
                )}
              </Card>
            ))}
          </div>
        )
      ) : tab === "packages" ? (
        packages.length === 0 ? (
          <EmptyState illustration="inventory" title="No packages"
            message={isResident ? "Parcels logged for you at the desk will appear here." : "No packages logged for this property yet."} />
        ) : (
          <div className="space-y-3">
            {packages.map((p) => (
              <Card key={p.id} className="flex flex-wrap items-center gap-3 p-4">
                <Package size={20} className="text-accent-600" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-textPrimary">{p.description}</p>
                  <p className="text-xs text-textSecondary">
                    {[p.courier, !isResident ? p.resident_name : null, `received ${fmtDateTime(p.created_at)}`,
                      p.collected_at ? `collected ${fmtDateTime(p.collected_at)}` : null]
                      .filter(Boolean).join(" · ")}
                  </p>
                </div>
                <StatusPill status={p.status} />
                {p.status === "received" && (
                  <Button size="sm" loading={busy}
                    onClick={() => act(async () => {
                      await api.post(`/resident-experience/packages/${p.id}/collect`);
                      return "Package marked collected.";
                    })}>
                    Mark collected
                  </Button>
                )}
              </Card>
            ))}
          </div>
        )
      ) : tab === "complaint" ? (
        <div>
          {isResident ? (
            <FormSection title="Raise a complaint"
              description="Creates a maintenance ticket the property team can track and resolve.">
              <Field label="Title" required full>
                <input className="input" value={complaint.title} placeholder="e.g. Bathroom tap leaking"
                  onChange={(e) => setComplaint({ ...complaint, title: e.target.value })} />
              </Field>
              <Field label="Category">
                <select className="input" value={complaint.category}
                  onChange={(e) => setComplaint({ ...complaint, category: e.target.value })}>
                  {["plumbing", "electrical", "carpentry", "cleaning", "appliance", "pest_control", "internet", "security", "other"]
                    .map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}
                </select>
              </Field>
              <Field label="Priority">
                <select className="input" value={complaint.priority}
                  onChange={(e) => setComplaint({ ...complaint, priority: e.target.value })}>
                  {["low", "medium", "high", "urgent"].map((p) => <option key={p} value={p}>{titleCase(p)}</option>)}
                </select>
              </Field>
              <Field label="Description" required full>
                <textarea className="input" rows={4} value={complaint.description}
                  placeholder="What is wrong, and where exactly?"
                  onChange={(e) => setComplaint({ ...complaint, description: e.target.value })} />
              </Field>
              <div className="sm:col-span-2">
                <Button loading={busy} disabled={!complaint.title.trim() || !complaint.description.trim()}
                  onClick={() => act(async () => {
                    await api.post("/resident-experience/complaints", complaint);
                    setComplaint({ title: "", description: "", category: "other", priority: "medium" });
                    return "Complaint raised — the team has been notified in Trivon.";
                  })}>
                  <Wrench size={15} aria-hidden /> Submit complaint
                </Button>
              </div>
            </FormSection>
          ) : (
            <Card className="p-5 text-sm text-textSecondary">
              Residents raise complaints here; they land in the maintenance queue.
            </Card>
          )}
          {isResident && complaints.length > 0 && (
            <Card className="p-5">
              <h3 className="font-display font-bold text-textPrimary">My complaints</h3>
              <ul className="mt-3 divide-y divide-border">
                {complaints.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="min-w-0 truncate">
                      <span className="font-semibold text-textPrimary">{c.title}</span>{" "}
                      <span className="text-textSecondary">{titleCase(c.category)} · {titleCase(c.priority)} · {fmtDate(c.created_at)}</span>
                    </span>
                    <StatusPill status={c.sla_breached ? "breached" : c.status} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      ) : tab === "gate-pass" ? (
        <div>
          {isResident && (
            <FormSection title="Request a gate pass"
              description="Guest visit, late entry or leave — the office approves it here.">
              <Field label="Type">
                <select className="input" value={gate.pass_type}
                  onChange={(e) => setGate({ ...gate, pass_type: e.target.value })}>
                  <option value="guest_pass">Guest pass</option>
                  <option value="late_entry">Late entry</option>
                  <option value="leave">Leave</option>
                </select>
              </Field>
              <Field label="Date" required>
                <input type="date" className="input" value={gate.visit_date}
                  onChange={(e) => setGate({ ...gate, visit_date: e.target.value })} />
              </Field>
              {gate.pass_type === "guest_pass" && (
                <>
                  <Field label="Guest name" required>
                    <input className="input" value={gate.visitor_name}
                      onChange={(e) => setGate({ ...gate, visitor_name: e.target.value })} />
                  </Field>
                  <Field label="Guest phone">
                    <input className="input" value={gate.visitor_phone} inputMode="tel"
                      onChange={(e) => setGate({ ...gate, visitor_phone: e.target.value })} />
                  </Field>
                </>
              )}
              <Field label="Expected time">
                <input type="time" className="input" value={gate.expected_time}
                  onChange={(e) => setGate({ ...gate, expected_time: e.target.value })} />
              </Field>
              <Field label="Purpose / reason" required full>
                <input className="input" value={gate.purpose} placeholder="e.g. Cousin visiting for dinner"
                  onChange={(e) => setGate({ ...gate, purpose: e.target.value })} />
              </Field>
              <div className="sm:col-span-2">
                <Button loading={busy}
                  disabled={!gate.visit_date || !gate.purpose.trim() ||
                    (gate.pass_type === "guest_pass" && !gate.visitor_name.trim())}
                  onClick={() => act(async () => {
                    await api.post("/resident-experience/gate-passes", gate);
                    setGate({ pass_type: "guest_pass", visitor_name: "", visitor_phone: "", purpose: "", visit_date: "", expected_time: "" });
                    return "Gate pass request sent for approval.";
                  })}>
                  <TicketCheck size={15} aria-hidden /> Send request
                </Button>
              </div>
            </FormSection>
          )}
          <Card className="p-5">
            <h3 className="font-display font-bold text-textPrimary">
              {isResident ? "My requests" : "Gate pass requests"}
            </h3>
            {gatePasses.length === 0 ? (
              <p className="py-6 text-center text-sm text-textSecondary">No gate pass requests yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {gatePasses.map((g) => (
                  <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                    <span className="min-w-0">
                      <span className="font-semibold text-textPrimary">
                        {titleCase(g.pass_type)}{g.guest_name ? ` · ${g.guest_name}` : ""}
                      </span>{" "}
                      <span className="text-textSecondary">
                        {!isResident && g.resident_name ? `${g.resident_name} · ` : ""}
                        {fmtDate(g.pass_date)} · {g.reason}
                        {g.decision_note ? ` · note: ${g.decision_note}` : ""}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      <StatusPill status={g.status} />
                      {!isResident && g.status === "pending" && (
                        <>
                          <Button size="sm" loading={busy} onClick={() => act(async () => {
                            await api.put(`/resident-experience/gate-passes/${g.id}`, { status: "approved" });
                            return "Gate pass approved.";
                          })}>Approve</Button>
                          <Button size="sm" variant="danger" loading={busy} onClick={() => act(async () => {
                            await api.put(`/resident-experience/gate-passes/${g.id}`, { status: "rejected" });
                            return "Gate pass rejected.";
                          })}>Reject</Button>
                        </>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      ) : (
        <Card className="border-rose2-100 p-5">
          <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-rose2-600">
            <Siren size={20} aria-hidden /> SOS
          </h3>
          <p className="mt-2 max-w-xl text-sm text-textSecondary">
            This records an SOS in Trivon and flags it to the property team on their
            operations board. External emergency dispatch is <strong>not connected</strong> —
            for a real emergency call <strong>112</strong> first.
          </p>
          {isResident ? (
            <div className="mt-4 grid max-w-xl gap-4">
              <Field label="Where are you?">
                <input className="input" value={sos.location} placeholder="e.g. Room 101, 2nd floor"
                  onChange={(e) => setSos({ ...sos, location: e.target.value })} />
              </Field>
              <Field label="What happened?">
                <textarea className="input" rows={3} value={sos.message}
                  onChange={(e) => setSos({ ...sos, message: e.target.value })} />
              </Field>
              <Button variant="danger" size="lg" loading={busy}
                onClick={() => act(async () => {
                  const res = await api.post("/resident-experience/sos", sos);
                  setSos({ message: "", location: "" });
                  return res.data.message;
                })}>
                <Siren size={17} aria-hidden /> Send SOS to property team
              </Button>
            </div>
          ) : (
            <p className="mt-3 text-sm text-textSecondary">
              Open SOS events appear on the Operations board for acknowledgement.
            </p>
          )}
        </Card>
      )}
    </div>
  );
}
