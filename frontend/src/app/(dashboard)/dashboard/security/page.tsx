"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Clock, LogIn, LogOut, MoonStar, Plus, ShieldAlert, TicketCheck, TriangleAlert, Users,
} from "lucide-react";
import api from "../../../../lib/axios";
import { fmtDate, fmtDateTime, titleCase } from "../../../../lib/format";
import { useAuthStore } from "../../../../store/authStore";
import { PageHeader, Button, Badge, ErrorState } from "../../../../components/ui/primitives";
import {
  KpiStrip, Tabs, Breadcrumbs, DataTable, StatusPill, Field,
} from "../../../../components/ui/industrial";

interface GatePass {
  id: string; pass_type: string; pass_date: string; expected_time: string | null;
  reason: string; guest_name: string | null; guest_phone: string | null;
  status: string; resident_name: string; room_number: string;
  decision_note: string | null; decided_by_name: string | null; created_at: string;
}
interface Visitor {
  id: string; visitor_name: string; visitor_phone: string; purpose: string;
  host_name: string; host_room: string; entry_time: string; exit_time: string | null;
  status: string; display_status: string; duration_minutes: number | null;
  is_overstay: boolean; gate_pass_code: string;
}
interface AccessLog {
  id: string; resident_name: string; room_number: string | null;
  access_point: string; method: string; direction: string; scan_time: string;
}
interface SosEvent {
  id: string; resident_name: string; room_number: string; location: string | null;
  message: string | null; status: string; note: string | null; created_at: string;
}
interface ResidentOption { id: string; name: string; room: string }
interface Summary {
  visitors_inside: number; overstays: number; passes_pending: number;
  late_entries_today: number; sos_30d: number; sos_open: number;
}
interface CurfewRow {
  resident_id: string; resident_name: string; room_number: string;
  last_exit_at: string; has_approved_late_pass: boolean;
}

function errMsg(e: unknown, fallback: string): string {
  const err = e as { response?: { data?: { message?: string } } };
  return err?.response?.data?.message || fallback;
}
const duration = (mins: number | null) =>
  mins === null ? "—" : mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)}h ${mins % 60}m`;

export default function SecurityPage() {
  const user = useAuthStore((s) => s.user);
  const role = user?.role ?? "resident";
  const isManager = role === "owner" || role === "staff";

  const [tab, setTab] = useState("passes");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [passes, setPasses] = useState<GatePass[]>([]);
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [logs, setLogs] = useState<AccessLog[]>([]);
  const [sos, setSos] = useState<SosEvent[]>([]);
  const [residents, setResidents] = useState<ResidentOption[]>([]);
  const [curfew, setCurfew] = useState<CurfewRow[]>([]);
  const [curfewBasis, setCurfewBasis] = useState("");
  const [overstayHours, setOverstayHours] = useState(4);
  const [logDate, setLogDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sumRes, passRes, visRes, logRes, sosRes] = await Promise.all([
        api.get("/security/summary"),
        api.get("/security/gate-passes"),
        api.get("/security/visitors", { params: { overstay_hours: overstayHours } }),
        api.get("/security/access-logs", { params: logDate ? { date: logDate } : {} }),
        api.get("/security/sos"),
      ]);
      setSummary(sumRes.data.data);
      setPasses(passRes.data.data ?? []);
      setVisitors(visRes.data.data ?? []);
      setLogs(logRes.data.data ?? []);
      setSos(sosRes.data.data?.events ?? []);
      if (isManager) {
        const [resRes, curfewRes] = await Promise.all([
          api.get("/residents").catch(() => ({ data: { data: [] } })),
          api.get("/security/curfew-status").catch(() => ({ data: { data: null } })),
        ]);
        const rows = (resRes.data.data ?? []) as {
          user: { name: string }; profile: { id: string }; room: { room_number: string };
        }[];
        setResidents(rows.map((r) => ({
          id: r.profile.id, name: r.user.name, room: r.room?.room_number ?? "—",
        })));
        setCurfew(curfewRes.data.data?.not_returned ?? []);
        setCurfewBasis(curfewRes.data.data?.basis ?? "");
      }
    } catch (e) {
      setError(errMsg(e, "Could not load security data. Is the backend running on port 5001?"));
    } finally {
      setLoading(false);
    }
  }, [isManager, overstayHours, logDate]);

  useEffect(() => { load(); }, [load]);

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setNotice(null);
    try {
      await fn();
      setNotice(ok);
      load();
    } catch (e) {
      setNotice(errMsg(e, "Action failed. Please retry."));
    }
  };

  return (
    <div>
      <Breadcrumbs items={[{ label: "Dashboard", href: "/dashboard" }, { label: "Security & Gate" }]} />
      <PageHeader
        eyebrow="Gate operations"
        title="Security & Gate"
        subtitle={isManager
          ? "Gate passes, visitor register, entry/exit log and SOS events for this property."
          : "Your gate passes, your visitors and your entry/exit history."}
        illustration="security"
      />

      <div className="mb-5 flex flex-wrap items-start gap-3 rounded-xl border border-amber2-100 bg-amber2-50 px-4 py-3 text-sm">
        <TriangleAlert size={17} className="mt-0.5 shrink-0 text-amber2-600" aria-hidden />
        <p className="max-w-3xl text-textPrimary">
          <strong>Hardware not connected yet:</strong> smart locks, facial recognition, CCTV and
          biometric/RFID scanners are not integrated, and SOS external dispatch (FCM/SMS) needs keys.
          Everything below is a manual gate register — entries are logged by people, not devices.
        </p>
      </div>

      {notice && (
        <p className="mb-4 rounded-xl bg-primary-50 px-4 py-2.5 text-sm font-medium text-primary-700" role="status">{notice}</p>
      )}

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          <KpiStrip kpis={[
            {
              label: "Visitors inside now", value: summary?.visitors_inside ?? "—",
              sub: `${summary?.overstays ?? 0} overstaying (>${overstayHours}h)`,
              icon: <Users size={16} className="text-accent-600" aria-hidden />,
            },
            {
              label: "Passes pending", value: summary?.passes_pending ?? "—",
              sub: isManager ? "Awaiting your decision" : "Awaiting approval",
              icon: <TicketCheck size={16} className="text-primary-600" aria-hidden />,
            },
            {
              label: "Late entries today", value: summary?.late_entries_today ?? "—",
              sub: "Entries after 10:00 PM (manual log)",
              icon: <MoonStar size={16} className="text-violet2-600" aria-hidden />,
            },
            {
              label: "SOS events (30d)", value: summary?.sos_30d ?? "—",
              sub: `${summary?.sos_open ?? 0} open / acknowledged`,
              icon: <ShieldAlert size={16} className="text-rose2-600" aria-hidden />,
            },
          ]} />

          <Tabs active={tab} onChange={setTab} tabs={[
            { key: "passes", label: "Gate passes", count: passes.filter((p) => p.status === "pending").length },
            { key: "visitors", label: "Visitors", count: visitors.filter((v) => v.status === "checked_in").length },
            { key: "entry", label: "Entry / Exit" },
            { key: "sos", label: "SOS log", count: sos.filter((s) => s.status !== "resolved").length },
          ]} />

          {loading ? (
            <div className="card p-5" aria-busy="true">
              {[1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton mb-3 h-5 w-full" />)}
            </div>
          ) : tab === "passes" ? (
            <GatePassesTab passes={passes} residents={residents} isManager={isManager} act={act} />
          ) : tab === "visitors" ? (
            <VisitorsTab visitors={visitors} residents={residents} isManager={isManager}
              overstayHours={overstayHours} setOverstayHours={setOverstayHours} act={act} />
          ) : tab === "entry" ? (
            <EntryExitTab logs={logs} residents={residents} isManager={isManager}
              logDate={logDate} setLogDate={setLogDate} curfew={curfew}
              curfewBasis={curfewBasis} act={act} />
          ) : (
            <SosTab events={sos} isManager={isManager} act={act} />
          )}
        </>
      )}
    </div>
  );
}

type Act = (fn: () => Promise<unknown>, ok: string) => Promise<void>;

/* ---------------- Gate passes ---------------- */

function GatePassesTab({ passes, residents, isManager, act }: {
  passes: GatePass[]; residents: ResidentOption[]; isManager: boolean; act: Act;
}) {
  const [showForm, setShowForm] = useState(false);
  const [passType, setPassType] = useState("late_entry");
  const [residentId, setResidentId] = useState("");
  const [passDate, setPassDate] = useState(new Date().toISOString().slice(0, 10));
  const [expectedTime, setExpectedTime] = useState("");
  const [reason, setReason] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const submit = async () => {
    if (!reason.trim()) { setFormError("A reason is required."); return; }
    if (passType === "guest_pass" && !guestName.trim()) {
      setFormError("Guest name is required for a guest pass."); return;
    }
    if (isManager && !residentId) { setFormError("Choose the resident."); return; }
    setFormError(null);
    await act(
      () => api.post("/security/gate-passes", {
        pass_type: passType, pass_date: passDate,
        expected_time: expectedTime ? expectedTime.replace("T", " ") : null,
        reason, guest_name: guestName || null, guest_phone: guestPhone || null,
        resident_id: isManager ? residentId : undefined,
      }),
      "Gate pass request submitted."
    );
    setShowForm(false);
    setReason("");
  };

  const decide = (p: GatePass, status: string) =>
    act(
      () => api.put(`/security/gate-passes/${p.id}/decide`, { status, note: notes[p.id] || null }),
      `Gate pass ${status} for ${p.resident_name}.`
    );

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setShowForm((v) => !v)}>
          <Plus size={15} aria-hidden /> {isManager ? "New gate pass" : "Request gate pass"}
        </Button>
      </div>
      {showForm && (
        <section className="card mb-4 px-5 py-4" aria-label="Gate pass request">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Pass type" required>
              <select className="input" value={passType} onChange={(e) => setPassType(e.target.value)}>
                <option value="late_entry">Late entry</option>
                <option value="guest_pass">Guest pass</option>
                <option value="leave">Leave / overnight out</option>
              </select>
            </Field>
            {isManager && (
              <Field label="Resident" required>
                <select className="input" value={residentId} onChange={(e) => setResidentId(e.target.value)}>
                  <option value="">Select resident…</option>
                  {residents.map((r) => (
                    <option key={r.id} value={r.id}>{r.name} · Room {r.room}</option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Date" required>
              <input className="input" type="date" value={passDate}
                onChange={(e) => setPassDate(e.target.value)} />
            </Field>
            <Field label={passType === "guest_pass" ? "Guest arrival time" : "Expected return time"}>
              <input className="input" type="datetime-local" value={expectedTime}
                onChange={(e) => setExpectedTime(e.target.value)} />
            </Field>
            {passType === "guest_pass" && (
              <>
                <Field label="Guest name" required>
                  <input className="input" value={guestName} onChange={(e) => setGuestName(e.target.value)} />
                </Field>
                <Field label="Guest phone">
                  <input className="input" value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder="10-digit mobile" />
                </Field>
              </>
            )}
            <Field label="Reason" required full>
              <input className="input" value={reason} onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Late shift, family visiting, going home for the weekend" />
            </Field>
          </div>
          {formError && <p className="field-error mt-2" role="alert">{formError}</p>}
          <div className="mt-4 flex gap-2">
            <Button onClick={submit}>Submit request</Button>
            <Button variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </section>
      )}

      <DataTable<GatePass>
        rows={passes}
        exportName="trivon-gate-passes.csv"
        searchKeys={(r) => `${r.resident_name} ${r.room_number} ${r.pass_type} ${r.reason} ${r.guest_name ?? ""}`}
        filters={[
          {
            key: "status", label: "Status",
            options: ["pending", "approved", "rejected"].map((s) => ({ value: s, label: titleCase(s) })),
          },
          {
            key: "type", label: "Type",
            options: [
              { value: "late_entry", label: "Late entry" },
              { value: "guest_pass", label: "Guest pass" },
              { value: "leave", label: "Leave" },
            ],
          },
        ]}
        filterFn={(r, active) =>
          (!active.status || r.status === active.status) &&
          (!active.type || r.pass_type === active.type)}
        emptyTitle="No gate pass requests"
        emptyMessage={isManager
          ? "Late-entry, guest and leave requests from residents will queue here for approval."
          : "Request a late-entry, guest or leave pass and track its approval here."}
        columns={[
          {
            key: "resident_name", header: "Resident", sortable: true,
            render: (r) => (
              <span>
                <span className="font-semibold text-textPrimary">{r.resident_name}</span>
                <span className="block text-xs text-textSecondary">Room {r.room_number}</span>
              </span>
            ),
          },
          { key: "pass_type", header: "Type", render: (r) => titleCase(r.pass_type) },
          {
            key: "pass_date", header: "Date / expected",
            render: (r) => (
              <span>{fmtDate(r.pass_date)}
                {r.expected_time && <span className="block text-xs text-textSecondary">{fmtDateTime(r.expected_time)}</span>}
              </span>
            ),
          },
          {
            key: "reason", header: "Reason / guest",
            render: (r) => (
              <span>{r.reason}
                {r.guest_name && <span className="block text-xs text-textSecondary">Guest: {r.guest_name}{r.guest_phone ? ` · ${r.guest_phone}` : ""}</span>}
              </span>
            ),
          },
          {
            key: "status", header: "Status",
            render: (r) => (
              <span>
                <StatusPill status={r.status} />
                {r.decision_note && <span className="block text-xs text-textSecondary">{r.decision_note}</span>}
                {r.decided_by_name && <span className="block text-xs text-textMuted">by {r.decided_by_name}</span>}
              </span>
            ),
          },
          {
            key: "actions", header: isManager ? "Decision" : "",
            render: (r) => isManager && r.status === "pending" ? (
              <span className="flex min-w-[220px] flex-col gap-1.5">
                <input className="input !py-1.5 text-sm" placeholder="Decision note (optional)"
                  value={notes[r.id] ?? ""}
                  onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} />
                <span className="flex gap-1.5">
                  <Button size="sm" onClick={() => decide(r, "approved")}>Approve</Button>
                  <Button size="sm" variant="danger" onClick={() => decide(r, "rejected")}>Reject</Button>
                </span>
              </span>
            ) : <span className="text-xs text-textMuted">{r.status === "pending" ? "Awaiting decision" : "Decided"}</span>,
          },
        ]}
      />
    </div>
  );
}

/* ---------------- Visitors ---------------- */

function VisitorsTab({ visitors, residents, isManager, overstayHours, setOverstayHours, act }: {
  visitors: Visitor[]; residents: ResidentOption[]; isManager: boolean;
  overstayHours: number; setOverstayHours: (n: number) => void; act: Act;
}) {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [purpose, setPurpose] = useState("");
  const [residentId, setResidentId] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const submit = async () => {
    if (!name.trim() || !phone.trim() || !purpose.trim()) {
      setFormError("Visitor name, phone and purpose are required."); return;
    }
    if (isManager && !residentId) { setFormError("Choose the host resident."); return; }
    setFormError(null);
    await act(
      () => api.post("/security/visitors", {
        visitor_name: name, visitor_phone: phone, purpose,
        resident_id: isManager ? residentId : undefined,
      }),
      isManager ? `${name} checked in at the gate.` : "Visitor pre-registered — awaiting gate approval."
    );
    setShowForm(false);
    setName(""); setPhone(""); setPurpose("");
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <label className="text-sm text-textSecondary">
          Overstay highlight after{" "}
          <input className="input !w-20 !py-1.5" type="number" min={1} max={24}
            value={overstayHours} aria-label="Overstay threshold in hours"
            onChange={(e) => setOverstayHours(Math.max(1, Number(e.target.value) || 4))} />{" "}
          hours inside
        </label>
        <Button onClick={() => setShowForm((v) => !v)}>
          <Plus size={15} aria-hidden /> {isManager ? "Check in visitor" : "Pre-register visitor"}
        </Button>
      </div>

      {showForm && (
        <section className="card mb-4 px-5 py-4" aria-label="Visitor check-in">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Visitor name" required>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Visitor phone" required>
              <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile" />
            </Field>
            {isManager && (
              <Field label="Visiting resident" required>
                <select className="input" value={residentId} onChange={(e) => setResidentId(e.target.value)}>
                  <option value="">Select resident…</option>
                  {residents.map((r) => (
                    <option key={r.id} value={r.id}>{r.name} · Room {r.room}</option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Purpose" required>
              <input className="input" value={purpose} onChange={(e) => setPurpose(e.target.value)}
                placeholder="e.g. Family visit, delivery, maintenance" />
            </Field>
          </div>
          {formError && <p className="field-error mt-2" role="alert">{formError}</p>}
          <div className="mt-4 flex gap-2">
            <Button onClick={submit}>{isManager ? "Check in" : "Pre-register"}</Button>
            <Button variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </section>
      )}

      <DataTable<Visitor>
        rows={visitors}
        exportName="trivon-visitor-register.csv"
        searchKeys={(r) => `${r.visitor_name} ${r.visitor_phone} ${r.host_name} ${r.purpose} ${r.gate_pass_code}`}
        filters={[{
          key: "status", label: "Status",
          options: [
            { value: "checked_in", label: "Inside" },
            { value: "awaiting_approval", label: "Awaiting approval" },
            { value: "checked_out", label: "Checked out" },
            { value: "rejected", label: "Rejected" },
          ],
        }]}
        filterFn={(r, active) => !active.status || r.status === active.status}
        emptyTitle="No visitors recorded"
        emptyMessage="Check visitors in at the gate; overstays are highlighted automatically."
        columns={[
          {
            key: "visitor_name", header: "Visitor", sortable: true,
            render: (r) => (
              <span>
                <span className="font-semibold text-textPrimary">{r.visitor_name}</span>
                <span className="block text-xs text-textSecondary">{r.visitor_phone} · {r.gate_pass_code}</span>
              </span>
            ),
          },
          {
            key: "host_name", header: "Visiting",
            render: (r) => (
              <span>{r.host_name}
                <span className="block text-xs text-textSecondary">Room {r.host_room}</span>
              </span>
            ),
          },
          { key: "purpose", header: "Purpose" },
          { key: "entry_time", header: "In time", sortable: true, render: (r) => fmtDateTime(r.entry_time) },
          { key: "exit_time", header: "Out time", render: (r) => r.exit_time ? fmtDateTime(r.exit_time) : "—" },
          {
            key: "duration_minutes", header: "Duration", value: (r) => r.duration_minutes ?? 0,
            render: (r) => (
              <span className={r.is_overstay ? "font-bold text-rose2-600" : ""}>
                {duration(r.duration_minutes)}
                {r.is_overstay && <Badge accent="rose" className="ml-2">Overstay</Badge>}
              </span>
            ),
          },
          { key: "status", header: "Status", render: (r) => <StatusPill status={r.display_status} /> },
          {
            key: "actions", header: "Actions",
            render: (r) => (
              <span className="flex gap-1.5">
                {isManager && r.status === "checked_in" && (
                  <Button size="sm" variant="secondary"
                    onClick={() => act(() => api.post(`/security/visitors/${r.id}/checkout`), `${r.visitor_name} checked out.`)}>
                    <LogOut size={13} aria-hidden /> Check out
                  </Button>
                )}
                {r.status === "awaiting_approval" && (
                  <>
                    <Button size="sm"
                      onClick={() => act(() => api.put(`/security/visitors/${r.id}`, { status: "checked_in" }), `${r.visitor_name} checked in.`)}>
                      Approve entry
                    </Button>
                    <Button size="sm" variant="ghost"
                      onClick={() => act(() => api.put(`/security/visitors/${r.id}`, { status: "rejected" }), `${r.visitor_name} entry rejected.`)}>
                      Reject
                    </Button>
                  </>
                )}
              </span>
            ),
          },
        ]}
      />
    </div>
  );
}

/* ---------------- Entry / exit + curfew ---------------- */

function EntryExitTab({ logs, residents, isManager, logDate, setLogDate, curfew, curfewBasis, act }: {
  logs: AccessLog[]; residents: ResidentOption[]; isManager: boolean;
  logDate: string; setLogDate: (d: string) => void;
  curfew: CurfewRow[]; curfewBasis: string; act: Act;
}) {
  const [residentId, setResidentId] = useState("");
  const [direction, setDirection] = useState("entry");
  const [accessPoint, setAccessPoint] = useState("Main Gate");
  const [formError, setFormError] = useState<string | null>(null);
  const residentOptions = useMemo(
    () => Array.from(new Set(logs.map((l) => l.resident_name))).sort()
      .map((n) => ({ value: n, label: n })),
    [logs]
  );

  const submit = async () => {
    if (!residentId) { setFormError("Choose the resident."); return; }
    setFormError(null);
    await act(
      () => api.post("/security/access-logs", {
        resident_id: residentId, direction, access_point: accessPoint,
      }),
      `${direction === "entry" ? "Entry" : "Exit"} logged.`
    );
  };

  return (
    <div>
      {isManager && (
        <section className="card mb-4 px-5 py-4" aria-label="Manual gate log">
          <h3 className="font-display text-base font-bold text-textPrimary">Manual gate log</h3>
          <p className="mt-0.5 text-sm text-textSecondary">
            Biometric/RFID scanners are not connected — the guard records entry and exit here.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-4">
            <Field label="Resident" required>
              <select className="input" value={residentId} onChange={(e) => setResidentId(e.target.value)}>
                <option value="">Select resident…</option>
                {residents.map((r) => (
                  <option key={r.id} value={r.id}>{r.name} · Room {r.room}</option>
                ))}
              </select>
            </Field>
            <Field label="Direction" required>
              <select className="input" value={direction} onChange={(e) => setDirection(e.target.value)}>
                <option value="entry">Entry (coming in)</option>
                <option value="exit">Exit (going out)</option>
              </select>
            </Field>
            <Field label="Access point">
              <select className="input" value={accessPoint} onChange={(e) => setAccessPoint(e.target.value)}>
                {["Main Gate", "Side Gate", "Terrace", "Kitchen", "Gym"].map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </Field>
            <div className="flex items-end">
              <Button onClick={submit}>
                {direction === "entry" ? <LogIn size={15} aria-hidden /> : <LogOut size={15} aria-hidden />}
                Log {direction}
              </Button>
            </div>
          </div>
          {formError && <p className="field-error mt-2" role="alert">{formError}</p>}
        </section>
      )}

      {isManager && (
        <section className="card mb-4 px-5 py-4" aria-label="Curfew status">
          <h3 className="flex items-center gap-2 font-display text-base font-bold text-textPrimary">
            <Clock size={16} aria-hidden /> Not returned yet (curfew 10:00 PM)
          </h3>
          <p className="mt-0.5 text-sm text-textSecondary">{curfewBasis}</p>
          {curfew.length === 0 ? (
            <p className="mt-3 text-sm font-medium text-green2-600">
              No resident is currently out based on today&apos;s gate log.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {curfew.map((c) => (
                <li key={c.resident_id}
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-border px-3.5 py-2.5 text-sm">
                  <span className="font-semibold text-textPrimary">{c.resident_name}</span>
                  <span className="text-textSecondary">Room {c.room_number} · exited {fmtDateTime(c.last_exit_at)}</span>
                  {c.has_approved_late_pass
                    ? <Badge accent="green">Approved late pass</Badge>
                    : <Badge accent="rose">No late pass</Badge>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="mb-3 flex items-end gap-3">
        <Field label="Filter by date">
          <input className="input !w-auto" type="date" value={logDate}
            onChange={(e) => setLogDate(e.target.value)} />
        </Field>
        {logDate && (
          <Button variant="ghost" size="sm" onClick={() => setLogDate("")}>Clear date</Button>
        )}
      </div>

      <DataTable<AccessLog>
        rows={logs}
        exportName="trivon-entry-exit-log.csv"
        searchKeys={(r) => `${r.resident_name} ${r.room_number ?? ""} ${r.access_point} ${r.direction}`}
        filters={[
          { key: "resident", label: "Resident", options: residentOptions },
          {
            key: "direction", label: "Direction",
            options: [
              { value: "entry", label: "Entry" },
              { value: "exit", label: "Exit" },
            ],
          },
        ]}
        filterFn={(r, active) =>
          (!active.resident || r.resident_name === active.resident) &&
          (!active.direction || r.direction === active.direction)}
        emptyTitle="No entry/exit records"
        emptyMessage="Manual gate entries and exits will appear here. Scanner hardware is not connected yet."
        columns={[
          { key: "scan_time", header: "Time", sortable: true, render: (r) => fmtDateTime(r.scan_time) },
          {
            key: "resident_name", header: "Resident", sortable: true,
            render: (r) => (
              <span>
                <span className="font-semibold text-textPrimary">{r.resident_name}</span>
                {r.room_number && <span className="block text-xs text-textSecondary">Room {r.room_number}</span>}
              </span>
            ),
          },
          {
            key: "direction", header: "Direction",
            render: (r) => (
              <Badge accent={r.direction === "entry" ? "teal" : "amber"} dot>
                {titleCase(r.direction)}
              </Badge>
            ),
          },
          { key: "access_point", header: "Access point" },
          { key: "method", header: "Method" },
        ]}
      />
    </div>
  );
}

/* ---------------- SOS ---------------- */

function SosTab({ events, isManager, act }: {
  events: SosEvent[]; isManager: boolean; act: Act;
}) {
  const [location, setLocation] = useState("");
  const [message, setMessage] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-start gap-3 rounded-xl border border-rose2-100 bg-rose2-50 px-4 py-3 text-sm">
        <ShieldAlert size={17} className="mt-0.5 shrink-0 text-rose2-600" aria-hidden />
        <p className="max-w-3xl text-textPrimary">
          <strong>External dispatch is not connected.</strong> SOS events are logged in Trivon for
          staff to acknowledge and resolve; no alert reaches police, an agency, FCM or SMS until
          those keys are configured. In a real emergency, call local emergency services directly.
        </p>
      </div>

      <section className="card mb-4 px-5 py-4" aria-label="Raise SOS">
        <h3 className="font-display text-base font-bold text-textPrimary">Raise an SOS</h3>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label="Location">
            <input className="input" value={location} onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Block A corridor, Room 101" />
          </Field>
          <Field label="What happened?">
            <input className="input" value={message} onChange={(e) => setMessage(e.target.value)}
              placeholder="Brief description" />
          </Field>
        </div>
        <Button variant="danger" className="mt-4"
          onClick={async () => {
            await act(
              () => api.post("/security/sos", { location: location || null, message: message || null }),
              "SOS logged in Trivon for staff. External dispatch is not connected."
            );
            setLocation(""); setMessage("");
          }}>
          <ShieldAlert size={15} aria-hidden /> Raise SOS
        </Button>
      </section>

      <DataTable<SosEvent>
        rows={events}
        exportName="trivon-sos-log.csv"
        searchKeys={(r) => `${r.resident_name} ${r.location ?? ""} ${r.message ?? ""} ${r.status}`}
        filters={[{
          key: "status", label: "Status",
          options: ["open", "acknowledged", "resolved"].map((s) => ({ value: s, label: titleCase(s) })),
        }]}
        filterFn={(r, active) => !active.status || r.status === active.status}
        emptyTitle="No SOS events"
        emptyMessage="SOS events raised in the app will be logged here for acknowledgement and resolution."
        columns={[
          { key: "created_at", header: "Raised", sortable: true, render: (r) => fmtDateTime(r.created_at) },
          {
            key: "resident_name", header: "Raised by",
            render: (r) => (
              <span>
                <span className="font-semibold text-textPrimary">{r.resident_name}</span>
                <span className="block text-xs text-textSecondary">Room {r.room_number}</span>
              </span>
            ),
          },
          {
            key: "location", header: "Location / message",
            render: (r) => (
              <span>{r.location || "—"}
                {r.message && <span className="block text-xs text-textSecondary">{r.message}</span>}
              </span>
            ),
          },
          {
            key: "status", header: "Status",
            render: (r) => (
              <span>
                <StatusPill status={r.status} />
                {r.note && <span className="block text-xs text-textSecondary">{r.note}</span>}
              </span>
            ),
          },
          {
            key: "actions", header: isManager ? "Response" : "",
            render: (r) => isManager && r.status !== "resolved" ? (
              <span className="flex min-w-[220px] flex-col gap-1.5">
                <input className="input !py-1.5 text-sm" placeholder="Response note"
                  value={notes[r.id] ?? ""}
                  onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} />
                <span className="flex gap-1.5">
                  {r.status === "open" && (
                    <Button size="sm" variant="secondary"
                      onClick={() => act(
                        () => api.put(`/security/sos/${r.id}`, { status: "acknowledged", note: notes[r.id] || null }),
                        "SOS acknowledged."
                      )}>
                      Acknowledge
                    </Button>
                  )}
                  <Button size="sm"
                    onClick={() => act(
                      () => api.put(`/security/sos/${r.id}`, { status: "resolved", note: notes[r.id] || null }),
                      "SOS resolved."
                    )}>
                    Resolve
                  </Button>
                </span>
              </span>
            ) : <span className="text-xs text-textMuted">{r.status === "resolved" ? "Closed" : "Awaiting staff"}</span>,
          },
        ]}
      />
    </div>
  );
}
