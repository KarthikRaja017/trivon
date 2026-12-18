"use client";

/** Operations board (owner/staff): today at a glance, pending approvals,
 * SOS, notice board management, poll creation, package desk.
 * Data: GET /api/operations/today + resident-experience endpoints. */
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  IndianRupee, Megaphone, Package, Siren, Trash2, UserCheck, Users,
  UtensilsCrossed, Vote, Wrench,
} from "lucide-react";
import api from "../../../lib/axios";
import { fmtDate, fmtDateTime, inr, titleCase } from "../../../lib/format";
import { useAuthStore } from "../../../store/authStore";
import { usePGStore } from "../../../store/pgStore";
import { Badge, Button, Card, ErrorState, PageHeader } from "../../../components/ui/primitives";
import { Breadcrumbs, Field, KpiStrip, StatusPill, Tabs } from "../../../components/ui/industrial";
import {
  errMsg, type Notice, type PackageItem, type Poll, type SosItem, type TodayBoard,
} from "../../../components/dashboard/types";

interface ResidentOption { id: string; name: string }

export default function OperationsPage() {
  const { user } = useAuthStore();
  const { currentPG } = usePGStore();
  const [board, setBoard] = useState<TodayBoard | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [polls, setPolls] = useState<Poll[]>([]);
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [sosList, setSosList] = useState<SosItem[]>([]);
  const [residents, setResidents] = useState<ResidentOption[]>([]);
  const [tab, setTab] = useState("board");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [noticeForm, setNoticeForm] = useState({ title: "", body: "", category: "general", pinned: false });
  const [pollForm, setPollForm] = useState({ question: "", options: "" });
  const [pkgForm, setPkgForm] = useState({ resident_id: "", description: "", courier: "" });

  const pgParam = currentPG?.id ? { pg_id: currentPG.id } : {};

  const load = useCallback(async () => {
    if (user?.role === "resident") { setLoading(false); return; }
    setLoading(true); setError(null);
    try {
      const [b, n, p, pk, s] = await Promise.all([
        api.get("/operations/today", { params: pgParam }),
        api.get("/resident-experience/notices", { params: pgParam }),
        api.get("/resident-experience/polls", { params: pgParam }),
        api.get("/resident-experience/packages", { params: pgParam }),
        api.get("/resident-experience/sos", { params: pgParam }),
      ]);
      setBoard(b.data.data); setNotices(n.data.data); setPolls(p.data.data);
      setPackages(pk.data.data); setSosList(s.data.data);
      try {
        const r = await api.get("/residents");
        const rows = (r.data.data ?? []) as { user?: { name?: string }; profile?: { id?: string } }[];
        setResidents(rows.filter((x) => x.profile?.id)
          .map((x) => ({ id: x.profile!.id!, name: x.user?.name ?? "Resident" })));
      } catch { setResidents([]); }
    } catch (e) {
      setError(errMsg(e, "Could not load the operations board. Try again."));
    } finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.role, currentPG?.id]);

  useEffect(() => { load(); }, [load]);

  const act = async (fn: () => Promise<string>) => {
    setBusy(true); setFlash(null);
    try { setFlash(await fn()); await load(); }
    catch (e) { setFlash(errMsg(e, "Something went wrong. Try again.")); }
    finally { setBusy(false); }
  };

  if (user?.role === "resident") {
    return (
      <div>
        <PageHeader title="Operations" illustration="staff"
          subtitle="This board is for the property team. Your notices, packages and gate passes are in Resident experience." />
        <Link href="/resident-experience" className="btn-primary">Open resident experience</Link>
      </div>
    );
  }
  if (loading) {
    return <div className="space-y-4" aria-label="Loading operations">
      <div className="skeleton h-16 w-2/3" /><div className="skeleton h-64 w-full" />
    </div>;
  }
  if (error || !board) return <ErrorState message={error ?? undefined} onRetry={load} />;
  if (board.isEmpty) {
    return (
      <div>
        <PageHeader title="Operations" illustration="staff" subtitle="Add a property first." />
        <Link href="/dashboard/multi-pg/new" className="btn-primary">Add property</Link>
      </div>
    );
  }

  const a = board.approvals;
  const openSos = sosList.filter((s) => s.status !== "resolved");
  const approvals = [
    { label: "Gate passes", count: a.gate_passes, href: "/resident-experience?tab=gate-pass" },
    { label: "Guest meals", count: a.guest_meals, href: "/dashboard/food" },
    { label: "Curfew requests", count: a.curfews, href: "/dashboard/security" },
    { label: "Staff leave", count: a.staff_leave, href: "/dashboard/staff" },
  ];

  return (
    <div>
      <Breadcrumbs items={[{ label: "Home", href: "/dashboard" }, { label: "Operations" }]} />
      <PageHeader title="Operations board" illustration="staff"
        subtitle={`Today at ${board.pg_name} — meals, tickets, visitors, dues and approvals.`} />

      {flash && (
        <p className="mb-4 rounded-xl border border-green2-100 bg-green2-50 px-4 py-3 text-sm font-medium text-textPrimary" role="status">
          {flash}
        </p>
      )}
      {openSos.length > 0 && (
        <div className="mb-4 rounded-xl border border-rose2-100 bg-rose2-50 px-4 py-3" role="alert">
          <p className="flex items-center gap-2 font-bold text-rose2-600">
            <Siren size={17} aria-hidden /> {openSos.length} open SOS
          </p>
          <ul className="mt-2 space-y-2">
            {openSos.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>
                  <strong>{s.resident_name ?? "Resident"}</strong>
                  {s.room_number ? ` · Room ${s.room_number}` : ""}
                  {s.location ? ` · ${s.location}` : ""}
                  {s.message ? ` — ${s.message}` : ""}{" "}
                  <span className="text-textSecondary">{fmtDateTime(s.created_at)}</span>
                </span>
                <span className="flex items-center gap-2">
                  <StatusPill status={s.status} />
                  {s.status === "open" && (
                    <Button size="sm" loading={busy} onClick={() => act(async () => {
                      await api.put(`/resident-experience/sos/${s.id}`, { status: "acknowledged" });
                      return "SOS acknowledged.";
                    })}>Acknowledge</Button>
                  )}
                  <Button size="sm" variant="secondary" loading={busy} onClick={() => act(async () => {
                    await api.put(`/resident-experience/sos/${s.id}`, { status: "resolved" });
                    return "SOS resolved.";
                  })}>Resolve</Button>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-textSecondary">
            External emergency dispatch is not connected — SOS is flagged in Trivon only.
          </p>
        </div>
      )}

      <KpiStrip kpis={[
        { label: "Meals today", value: `${board.kpis.meals_today_claimed}/${board.kpis.meals_today_expected}`,
          sub: "claimed of expected", icon: <UtensilsCrossed size={16} className="text-amber2-600" aria-hidden /> },
        { label: "Open tickets", value: board.tickets.open,
          sub: board.tickets.breached ? `${board.tickets.breached} SLA breached` : "None breached",
          icon: <Wrench size={16} className="text-blue2-600" aria-hidden /> },
        { label: "Visitors inside", value: board.visitors_inside, sub: "checked in, not yet out",
          icon: <Users size={16} className="text-violet2-600" aria-hidden /> },
        { label: "Dues today", value: inr(board.dues.due_today_amount),
          sub: `${board.dues.due_today_count} invoice(s) due today · ${inr(board.dues.overdue_amount)} overdue`,
          icon: <IndianRupee size={16} className="text-green2-600" aria-hidden /> },
      ]} />

      <Tabs active={tab} onChange={setTab} tabs={[
        { key: "board", label: "Today" },
        { key: "notices", label: "Notice board", count: notices.length },
        { key: "polls", label: "Polls", count: polls.filter((p) => p.status === "open").length },
        { key: "packages", label: "Package desk", count: a.packages_waiting },
      ]} />

      {tab === "board" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card className="p-5">
            <h2 className="font-display font-bold text-textPrimary">Meals summary</h2>
            <ul className="mt-3 space-y-3">
              {Object.entries(board.meals).map(([meal, m]) => (
                <li key={meal}>
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold text-textPrimary">{titleCase(meal)}</span>
                    <span className="text-textSecondary">{m.claimed} claimed · {m.expected} expected · {m.skipped} skipped</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-amber2-500"
                      style={{ width: `${m.expected ? Math.round((m.claimed / m.expected) * 100) : 0}%` }} />
                  </div>
                </li>
              ))}
            </ul>
            <Link href="/dashboard/food" className="mt-4 inline-block text-sm font-semibold text-primary-700">
              Open food module
            </Link>
          </Card>

          <Card className="p-5">
            <h2 className="font-display font-bold text-textPrimary">Pending approvals</h2>
            <ul className="mt-3 divide-y divide-border">
              {approvals.map((x) => (
                <li key={x.label}>
                  <Link href={x.href} className="flex items-center justify-between py-2.5 text-sm hover:bg-muted/50">
                    <span className="font-medium text-textPrimary">{x.label}</span>
                    <Badge accent={x.count > 0 ? "amber" : "neutral"} dot>{x.count} pending</Badge>
                  </Link>
                </li>
              ))}
              <li className="flex items-center justify-between py-2.5 text-sm">
                <span className="flex items-center gap-1.5 font-medium text-textPrimary">
                  <UserCheck size={15} aria-hidden /> Staff present today
                </span>
                <span className="font-semibold text-textPrimary">
                  {board.staff.present_today} of {board.staff.active_total}
                  {board.staff.marked_today === 0 ? " (not marked yet)" : ""}
                </span>
              </li>
            </ul>
          </Card>

          <Card className="p-5">
            <h2 className="font-display font-bold text-textPrimary">Tickets needing attention</h2>
            {board.tickets.open_list.length === 0 ? (
              <p className="py-6 text-center text-sm text-textSecondary">No open tickets.</p>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {board.tickets.open_list.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                    <span className="min-w-0 truncate">
                      <span className="font-semibold text-textPrimary">{t.title}</span>{" "}
                      <span className="text-textSecondary">{titleCase(t.priority)} · {fmtDate(t.created_at)}</span>
                    </span>
                    <StatusPill status={t.sla_breached ? "breached" : t.status} />
                  </li>
                ))}
              </ul>
            )}
            <Link href="/dashboard/maintenance" className="mt-3 inline-block text-sm font-semibold text-primary-700">
              Open maintenance
            </Link>
          </Card>
        </div>
      )}

      {tab === "notices" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <Card className="p-5 lg:col-span-2 min-w-0">
            <h2 className="flex items-center gap-2 font-display font-bold text-textPrimary">
              <Megaphone size={16} className="text-primary-600" aria-hidden /> Post a notice
            </h2>
            <div className="mt-4 grid gap-4">
              <Field label="Title" required>
                <input className="input" value={noticeForm.title}
                  onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })} />
              </Field>
              <Field label="Category">
                <select className="input" value={noticeForm.category}
                  onChange={(e) => setNoticeForm({ ...noticeForm, category: e.target.value })}>
                  {["general", "food", "billing", "maintenance", "event", "urgent"]
                    .map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}
                </select>
              </Field>
              <Field label="Message" required>
                <textarea className="input" rows={4} value={noticeForm.body}
                  onChange={(e) => setNoticeForm({ ...noticeForm, body: e.target.value })} />
              </Field>
              <label className="flex items-center gap-2 text-sm font-medium text-textPrimary">
                <input type="checkbox" checked={noticeForm.pinned}
                  onChange={(e) => setNoticeForm({ ...noticeForm, pinned: e.target.checked })} />
                Pin to top
              </label>
              <Button loading={busy} disabled={!noticeForm.title.trim() || !noticeForm.body.trim()}
                onClick={() => act(async () => {
                  await api.post("/resident-experience/notices", { ...noticeForm, ...pgParam });
                  setNoticeForm({ title: "", body: "", category: "general", pinned: false });
                  return "Notice posted to residents.";
                })}>
                Post notice
              </Button>
              <p className="text-xs text-textMuted">
                Residents see it in-app. WhatsApp/push broadcast is not connected yet.
              </p>
            </div>
          </Card>
          <div className="space-y-3 lg:col-span-3 min-w-0">
            {notices.length === 0 ? (
              <Card className="p-8 text-center text-sm text-textSecondary">No notices posted yet.</Card>
            ) : notices.map((n) => (
              <Card key={n.id} className="p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display font-bold text-textPrimary">{n.title}</h3>
                  {n.pinned && <Badge accent="saffron">Pinned</Badge>}
                  <Badge accent="neutral">{titleCase(n.category)}</Badge>
                  <span className="text-xs text-textMuted">{fmtDate(n.created_at)}</span>
                  <button className="ml-auto text-rose2-600" aria-label={`Remove notice ${n.title}`}
                    onClick={() => act(async () => {
                      await api.delete(`/resident-experience/notices/${n.id}`);
                      return "Notice removed.";
                    })}>
                    <Trash2 size={16} aria-hidden />
                  </button>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm text-textSecondary">{n.body}</p>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === "polls" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <Card className="p-5 lg:col-span-2 min-w-0">
            <h2 className="flex items-center gap-2 font-display font-bold text-textPrimary">
              <Vote size={16} className="text-violet2-600" aria-hidden /> Create a poll
            </h2>
            <div className="mt-4 grid gap-4">
              <Field label="Question" required>
                <input className="input" value={pollForm.question} placeholder="e.g. Sunday special lunch?"
                  onChange={(e) => setPollForm({ ...pollForm, question: e.target.value })} />
              </Field>
              <Field label="Options (one per line)" required hint="At least two options.">
                <textarea className="input" rows={4} value={pollForm.options}
                  placeholder={"Chicken biryani\nVeg meals"}
                  onChange={(e) => setPollForm({ ...pollForm, options: e.target.value })} />
              </Field>
              <Button loading={busy}
                disabled={!pollForm.question.trim() ||
                  pollForm.options.split("\n").filter((o) => o.trim()).length < 2}
                onClick={() => act(async () => {
                  await api.post("/resident-experience/polls", {
                    question: pollForm.question,
                    options: pollForm.options.split("\n").map((o) => o.trim()).filter(Boolean),
                    ...pgParam,
                  });
                  setPollForm({ question: "", options: "" });
                  return "Poll created — residents can vote now.";
                })}>
                Create poll
              </Button>
            </div>
          </Card>
          <div className="space-y-3 lg:col-span-3 min-w-0">
            {polls.length === 0 ? (
              <Card className="p-8 text-center text-sm text-textSecondary">No polls yet.</Card>
            ) : polls.map((poll) => (
              <Card key={poll.id} className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-textPrimary">{poll.question}</h3>
                  <span className="flex items-center gap-2">
                    <StatusPill status={poll.status === "open" ? "open" : "closed"} />
                    {poll.status === "open" && (
                      <Button size="sm" variant="secondary" loading={busy}
                        onClick={() => act(async () => {
                          await api.post(`/resident-experience/polls/${poll.id}/close`);
                          return "Poll closed.";
                        })}>Close</Button>
                    )}
                  </span>
                </div>
                <ul className="mt-2 space-y-1 text-sm text-textSecondary">
                  {poll.results.map((r, i) => (
                    <li key={i} className="flex justify-between">
                      <span>{r.option}</span>
                      <span className="font-semibold text-textPrimary">
                        {r.votes} ({poll.total_votes ? Math.round((r.votes / poll.total_votes) * 100) : 0}%)
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === "packages" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <Card className="p-5 lg:col-span-2 min-w-0">
            <h2 className="flex items-center gap-2 font-display font-bold text-textPrimary">
              <Package size={16} className="text-accent-600" aria-hidden /> Log a package
            </h2>
            <div className="mt-4 grid gap-4">
              <Field label="Resident" required>
                <select className="input" value={pkgForm.resident_id}
                  onChange={(e) => setPkgForm({ ...pkgForm, resident_id: e.target.value })}>
                  <option value="">Select resident…</option>
                  {residents.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </Field>
              <Field label="Description" required>
                <input className="input" value={pkgForm.description} placeholder="e.g. Amazon box, medium"
                  onChange={(e) => setPkgForm({ ...pkgForm, description: e.target.value })} />
              </Field>
              <Field label="Courier">
                <input className="input" value={pkgForm.courier} placeholder="e.g. Delhivery"
                  onChange={(e) => setPkgForm({ ...pkgForm, courier: e.target.value })} />
              </Field>
              <Button loading={busy} disabled={!pkgForm.resident_id || !pkgForm.description.trim()}
                onClick={() => act(async () => {
                  await api.post("/resident-experience/packages", { ...pkgForm, ...pgParam });
                  setPkgForm({ resident_id: "", description: "", courier: "" });
                  return "Package logged — resident can see it in their app.";
                })}>
                Log package
              </Button>
            </div>
          </Card>
          <div className="space-y-3 lg:col-span-3 min-w-0">
            {packages.length === 0 ? (
              <Card className="p-8 text-center text-sm text-textSecondary">No packages logged yet.</Card>
            ) : packages.map((p) => (
              <Card key={p.id} className="flex flex-wrap items-center gap-3 p-4">
                <Package size={19} className="text-accent-600" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-textPrimary">{p.description}</p>
                  <p className="text-xs text-textSecondary">
                    {[p.resident_name, p.courier, fmtDateTime(p.created_at)].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <StatusPill status={p.status} />
                {p.status === "received" && (
                  <Button size="sm" loading={busy} onClick={() => act(async () => {
                    await api.post(`/resident-experience/packages/${p.id}/collect`);
                    return "Package marked collected.";
                  })}>Mark collected</Button>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
