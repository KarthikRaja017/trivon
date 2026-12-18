"use client";

/**
 * Food daily-operations console sections: cook's headcount board,
 * QR/code token verify, confirmations register, guest-meal approvals,
 * week menu planner, feedback log and cut-off settings.
 * All numbers come from /api/food/* — nothing is invented client-side.
 */
import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2, Clock, Coffee, Moon, RefreshCw, ScanLine, Star, Sun,
  Users, XCircle,
} from "lucide-react";
import api from "../../lib/axios";
import { fmtDate, fmtDateTime, inr, titleCase } from "../../lib/format";
import { Badge, Button } from "../ui/primitives";
import { DataTable, Field, FormSection, StatusPill } from "../ui/industrial";

export type MealType = "breakfast" | "lunch" | "dinner";
export const MEALS: MealType[] = ["breakfast", "lunch", "dinner"];
const MEAL_ICON: Record<MealType, React.ReactNode> = {
  breakfast: <Coffee size={18} className="text-amber2-600" aria-hidden />,
  lunch: <Sun size={18} className="text-primary-600" aria-hidden />,
  dinner: <Moon size={18} className="text-violet2-600" aria-hidden />,
};

export interface MealBoard {
  meal_type: MealType; enabled: boolean; meal_time: string | null;
  cutoff_time: string; cutoff_state: "open" | "closed";
  confirmed: number; claimed: number; remaining: number; skipped: number;
  missed: number; guest_approved: number; guest_pending: number;
  plates_to_prepare: number;
}
export interface OperationsBoard {
  date: string; meals: Record<MealType, MealBoard>;
  totals: { confirmed: number; claimed: number; skipped: number; missed: number;
            guest_approved: number; guest_pending: number; remaining: number };
  guest_unit_charge: number; server_time_ist: string;
}

const errMsg = (e: unknown, fallback: string) => {
  const err = e as { response?: { data?: { message?: string } } };
  return err?.response?.data?.message || fallback;
};

/* ---------------- Cook's live headcount board ---------------- */
export function HeadcountBoard({ board, loading, onRefresh }: {
  board: OperationsBoard | null; loading: boolean; onRefresh: () => void;
}) {
  return (
    <section aria-label="Cook's headcount board" className="mb-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold text-textPrimary">
          Cook&apos;s headcount board
          {board && <span className="ml-2 text-sm font-medium text-textSecondary">
            {fmtDate(board.date)} · server {board.server_time_ist} IST</span>}
        </h2>
        <Button variant="secondary" size="sm" onClick={onRefresh} loading={loading}>
          <RefreshCw size={14} aria-hidden /> Refresh
        </Button>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {MEALS.map((meal) => {
          const m = board?.meals[meal];
          const pct = m && m.confirmed > 0 ? Math.round((m.claimed / m.confirmed) * 100) : 0;
          return (
            <div key={meal} className="card px-4 py-4">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-2 font-display font-bold text-textPrimary">
                  {MEAL_ICON[meal]} {titleCase(meal)}
                  {m?.meal_time && <span className="text-xs font-medium text-textSecondary">{m.meal_time}</span>}
                </p>
                {m && (m.cutoff_state === "open"
                  ? <Badge accent="green" dot>Cut-off {m.cutoff_time} · open</Badge>
                  : <Badge accent="rose" dot>Cut-off {m.cutoff_time} · closed</Badge>)}
              </div>
              {loading && !m ? <div className="skeleton mt-4 h-16 w-full" /> : m ? (
                <>
                  <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                    {[
                      ["Confirmed", m.confirmed], ["Claimed", m.claimed],
                      ["Remaining", m.remaining], ["Guests", m.guest_approved],
                    ].map(([label, value]) => (
                      <div key={label as string} className="rounded-lg bg-muted px-1 py-2">
                        <p className="font-display text-lg font-extrabold leading-none text-textPrimary">{value}</p>
                        <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-textMuted">{label}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted" role="progressbar"
                    aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${meal} claimed`}>
                    <div className="h-full rounded-full bg-primary-500 transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="mt-2 text-xs text-textSecondary">
                    {pct}% claimed · {m.skipped} skipped
                    {m.guest_pending > 0 && <> · <span className="font-semibold text-amber2-600">{m.guest_pending} guest request(s) pending</span></>}
                    {" "}· prepare <span className="font-semibold text-textPrimary">{m.plates_to_prepare}</span> more plate(s)
                  </p>
                </>
              ) : <p className="mt-3 text-sm text-textSecondary">No board data.</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ---------------- QR / code token verify ---------------- */
export function TokenVerify({ onClaimed }: { onClaimed: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const verify = async () => {
    const tokenCode = code.trim();
    if (!tokenCode) { setResult({ ok: false, text: "Enter or scan a token code first." }); return; }
    setBusy(true); setResult(null);
    try {
      const res = await api.post("/food/tokens/verify", { token_code: tokenCode });
      const d = res.data?.data ?? {};
      setResult({ ok: true, text: `${titleCase(d.meal_type)} claimed for ${d.resident_name ?? "resident"}${d.room_number ? ` · Room ${d.room_number}` : ""} (${fmtDate(d.date)}).` });
      setCode("");
      onClaimed();
    } catch (e) {
      setResult({ ok: false, text: errMsg(e, "Verification failed. Check the code and try again.") });
    } finally { setBusy(false); }
  };

  return (
    <section className="card mb-5 px-5 py-5" aria-label="Verify meal token">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-textPrimary">
        <ScanLine size={18} className="text-primary-600" aria-hidden /> Verify meal token
      </h2>
      <p className="mt-0.5 text-sm text-textSecondary">
        Scan the resident&apos;s QR or type the token code. A code can be claimed only once —
        duplicates are rejected.
      </p>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="block min-w-[220px] flex-1 sm:max-w-sm">
          <span className="label">Token code</span>
          <input className="input font-mono text-lg tracking-widest" value={code}
            onChange={(e) => setCode(e.target.value)} placeholder="e.g. 4242"
            onKeyDown={(e) => { if (e.key === "Enter") void verify(); }}
            autoComplete="off" aria-label="Token code" />
        </label>
        <Button onClick={() => void verify()} loading={busy}>Verify &amp; claim</Button>
      </div>
      {result && (
        <p role="alert" className={`mt-3 flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium ${
          result.ok ? "bg-green2-50 text-green2-600" : "bg-rose2-50 text-rose2-600"}`}>
          {result.ok ? <CheckCircle2 size={16} aria-hidden /> : <XCircle size={16} aria-hidden />}
          {result.text}
        </p>
      )}
    </section>
  );
}

/* ---------------- Confirmations register ---------------- */
interface ConfirmationRow {
  id: string; kind: string; resident_name: string; room_number: string | null;
  meal_type: string; date: string; status: string; token_code: string | null;
  claimed_at: string | null; notes: string | null; guest_count: number; charge_amount: number;
}

export function ConfirmationsRegister({ date, refreshKey }: { date: string; refreshKey: number }) {
  const [rows, setRows] = useState<ConfirmationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<"day" | "week" | "month">("day");

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const end = new Date(`${date}T00:00:00`);
      const start = new Date(end);
      if (range === "week") start.setDate(start.getDate() - 6);
      if (range === "month") start.setDate(start.getDate() - 29);
      const iso = (d: Date) => d.toISOString().slice(0, 10);
      const res = await api.get("/food/confirmations", {
        params: { date_from: iso(start), date_to: iso(end), per_page: 500 },
      });
      setRows(res.data?.data?.items ?? []);
    } catch (e) {
      setError(errMsg(e, "Could not load confirmations."));
    } finally { setLoading(false); }
  }, [date, range]);

  useEffect(() => { void load(); }, [load, refreshKey]);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="font-display text-base font-bold text-textPrimary">Meal confirmations register</h2>
        <select className="input !w-auto !py-1.5" value={range} aria-label="Date range"
          onChange={(e) => setRange(e.target.value as typeof range)}>
          <option value="day">Selected day</option>
          <option value="week">Last 7 days</option>
          <option value="month">Last 30 days</option>
        </select>
      </div>
      <DataTable<ConfirmationRow>
        rows={rows} loading={loading} error={error} onRetry={() => void load()}
        exportName="meal-confirmations.csv"
        searchKeys={(r) => `${r.resident_name} ${r.room_number ?? ""} ${r.token_code ?? ""}`}
        filters={[
          { key: "meal_type", label: "Meal", options: MEALS.map((m) => ({ value: m, label: titleCase(m) })) },
          { key: "status", label: "Status", options: ["confirmed", "claimed", "skipped", "missed", "guest"]
            .map((s) => ({ value: s, label: titleCase(s) })) },
        ]}
        filterFn={(r, active) =>
          (!active.meal_type || r.meal_type === active.meal_type) &&
          (!active.status || r.status === active.status)}
        emptyTitle="No confirmations in this range"
        emptyMessage="Generate today's tokens or wait for residents to confirm meals."
        columns={[
          { key: "resident_name", header: "Resident", sortable: true,
            render: (r) => <span className="font-semibold text-textPrimary">{r.resident_name}
              {r.room_number && <span className="ml-1.5 text-xs font-medium text-textSecondary">Room {r.room_number}</span>}</span> },
          { key: "meal_type", header: "Meal", sortable: true, render: (r) => titleCase(r.meal_type),
            value: (r) => r.meal_type },
          { key: "date", header: "Date", sortable: true, render: (r) => fmtDate(r.date), value: (r) => r.date },
          { key: "status", header: "Status", sortable: true, render: (r) => <StatusPill status={r.status} />,
            value: (r) => r.status },
          { key: "token_code", header: "Token", render: (r) => r.token_code
              ? <span className="font-mono">{r.token_code}</span> : "—", value: (r) => r.token_code ?? "" },
          { key: "claimed_at", header: "Claimed at", render: (r) => fmtDateTime(r.claimed_at),
            value: (r) => r.claimed_at ?? "" },
          { key: "charge_amount", header: "Guest charge",
            render: (r) => r.status === "guest" ? `${r.guest_count} guest(s) · ${inr(r.charge_amount)}` : "—",
            value: (r) => r.charge_amount },
        ]}
      />
    </div>
  );
}

/* ---------------- Guest meal approvals ---------------- */
interface GuestMeal {
  id: string; resident_name: string; room_number: string | null; guest_name: string | null;
  meal_type: string; date: string; guest_count: number; charge_amount: number;
  status: string; notes: string | null;
}

export function GuestApprovals({ canDecide, refreshKey, onChanged }: {
  canDecide: boolean; refreshKey: number; onChanged: () => void;
}) {
  const [rows, setRows] = useState<GuestMeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState({ meal_type: "dinner", date: new Date().toISOString().slice(0, 10),
                                     guest_name: "", guest_count: 1 });

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.get("/food/guest-meals");
      setRows(res.data?.data ?? []);
    } catch (e) { setError(errMsg(e, "Could not load guest meals.")); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load, refreshKey]);

  const decide = async (id: string, action: "approve" | "reject") => {
    setBusyId(id); setNotice(null);
    try {
      const res = await api.post(`/food/guest-meals/${id}/${action}`);
      setNotice(res.data?.message ?? "Done.");
      await load(); onChanged();
    } catch (e) { setNotice(errMsg(e, "Could not update this request.")); }
    finally { setBusyId(null); }
  };

  const request = async () => {
    setNotice(null);
    try {
      await api.post("/food/guest-meals", form);
      setNotice("Guest meal request submitted for approval.");
      setForm((f) => ({ ...f, guest_name: "", guest_count: 1 }));
      await load(); onChanged();
    } catch (e) { setNotice(errMsg(e, "Could not submit the request.")); }
  };

  const pending = rows.filter((r) => r.status === "pending");
  return (
    <div>
      <h2 className="mb-1 flex items-center gap-2 font-display text-base font-bold text-textPrimary">
        <Users size={18} className="text-primary-600" aria-hidden /> Guest meal approvals
        {pending.length > 0 && <Badge accent="amber">{pending.length} pending</Badge>}
      </h2>
      <p className="mb-3 text-sm text-textSecondary">
        Approving adds the guest charge to the resident&apos;s account as an Other Charge.
      </p>
      {notice && <p role="status" className="mb-3 rounded-xl bg-primary-50 px-4 py-2.5 text-sm font-medium text-primary-700">{notice}</p>}

      <div className="card mb-4 px-4 py-4">
        <p className="mb-3 text-sm font-bold text-textPrimary">Request a guest meal</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          <Field label="Meal">
            <select className="input" value={form.meal_type}
              onChange={(e) => setForm({ ...form, meal_type: e.target.value })}>
              {MEALS.map((m) => <option key={m} value={m}>{titleCase(m)}</option>)}
            </select>
          </Field>
          <Field label="Date">
            <input type="date" className="input" value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <Field label="Guest name">
            <input className="input" value={form.guest_name} placeholder="Optional"
              onChange={(e) => setForm({ ...form, guest_name: e.target.value })} />
          </Field>
          <Field label="Guests">
            <input type="number" min={1} max={20} className="input" value={form.guest_count}
              onChange={(e) => setForm({ ...form, guest_count: Number(e.target.value) })} />
          </Field>
          <div className="flex items-end"><Button onClick={() => void request()}>Submit request</Button></div>
        </div>
      </div>

      <DataTable<GuestMeal>
        rows={rows} loading={loading} error={error} onRetry={() => void load()}
        exportName="guest-meals.csv"
        searchKeys={(r) => `${r.resident_name} ${r.guest_name ?? ""}`}
        filters={[{ key: "status", label: "Status", options: ["pending", "approved", "rejected"]
          .map((s) => ({ value: s, label: titleCase(s) })) }]}
        filterFn={(r, active) => !active.status || r.status === active.status}
        emptyTitle="No guest meal requests"
        emptyMessage="Requests from residents will appear here for approval."
        columns={[
          { key: "resident_name", header: "Resident", sortable: true,
            render: (r) => <span className="font-semibold text-textPrimary">{r.resident_name}
              {r.room_number && <span className="ml-1.5 text-xs font-medium text-textSecondary">Room {r.room_number}</span>}</span> },
          { key: "guest_name", header: "Guest", render: (r) => r.guest_name || "—", value: (r) => r.guest_name ?? "" },
          { key: "meal_type", header: "Meal", render: (r) => `${titleCase(r.meal_type)} · ${fmtDate(r.date)}`,
            value: (r) => `${r.date} ${r.meal_type}` },
          { key: "guest_count", header: "Guests", sortable: true },
          { key: "charge_amount", header: "Charge", sortable: true, render: (r) => inr(r.charge_amount),
            value: (r) => r.charge_amount },
          { key: "status", header: "Status", render: (r) => <StatusPill status={r.status} />, value: (r) => r.status },
          { key: "actions", header: "Decision", value: () => "",
            render: (r) => canDecide && r.status === "pending" ? (
              <span className="flex gap-1.5">
                <Button size="sm" loading={busyId === r.id} onClick={() => void decide(r.id, "approve")}>Approve</Button>
                <Button size="sm" variant="danger" loading={busyId === r.id}
                  onClick={() => void decide(r.id, "reject")}>Reject</Button>
              </span>
            ) : <span className="text-xs text-textMuted">{r.status === "pending" ? "Awaiting staff" : "Decided"}</span> },
        ]}
      />
    </div>
  );
}

/* ---------------- Week menu planner ---------------- */
interface MenuDay { day_of_week: number; breakfast_items: string; lunch_items: string; dinner_items: string }
const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function MenuPlanner({ canEdit }: { canEdit: boolean }) {
  const [days, setDays] = useState<MenuDay[]>(
    DAY_NAMES.map((_, i) => ({ day_of_week: i, breakfast_items: "", lunch_items: "", dinner_items: "" })));
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get("/food/menu");
        const byDay = new Map<number, MenuDay>((res.data?.data ?? []).map((d: MenuDay) => [d.day_of_week, d]));
        setDays(DAY_NAMES.map((_, i) => ({
          day_of_week: i,
          breakfast_items: byDay.get(i)?.breakfast_items ?? "",
          lunch_items: byDay.get(i)?.lunch_items ?? "",
          dinner_items: byDay.get(i)?.dinner_items ?? "",
        })));
      } catch (e) { setNotice(errMsg(e, "Could not load the menu.")); }
      finally { setLoading(false); }
    })();
  }, []);

  const save = async () => {
    setBusy(true); setNotice(null);
    try {
      await api.put("/food/menu/week", { days });
      setNotice("Weekly menu saved.");
    } catch (e) { setNotice(errMsg(e, "Could not save the menu.")); }
    finally { setBusy(false); }
  };

  const set = (i: number, field: keyof MenuDay, value: string) =>
    setDays((ds) => ds.map((d, j) => (j === i ? { ...d, [field]: value } : d)));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold text-textPrimary">Menu week planner</h2>
        {canEdit && <Button size="sm" loading={busy} onClick={() => void save()}>Save week</Button>}
      </div>
      {notice && <p role="status" className="mb-3 rounded-xl bg-primary-50 px-4 py-2.5 text-sm font-medium text-primary-700">{notice}</p>}
      {loading ? <div className="skeleton h-64 w-full" /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Day</th><th>Breakfast</th><th>Lunch</th><th>Dinner</th></tr></thead>
            <tbody>
              {days.map((d, i) => (
                <tr key={d.day_of_week}>
                  <td className="font-semibold text-textPrimary">{DAY_NAMES[i]}</td>
                  {(["breakfast_items", "lunch_items", "dinner_items"] as const).map((field) => (
                    <td key={field}>
                      <input className="input !py-1.5" value={d[field]} disabled={!canEdit}
                        placeholder={canEdit ? "Items…" : "—"}
                        aria-label={`${DAY_NAMES[i]} ${field.replace("_items", "")}`}
                        onChange={(e) => set(i, field, e.target.value)} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ---------------- Feedback log ---------------- */
interface FeedbackRow {
  id: string; resident_name: string; room_number: string | null; date: string;
  meal_type: string; rating: number; comment: string | null;
}

export function FeedbackLog() {
  const [rows, setRows] = useState<FeedbackRow[]>([]);
  const [avg, setAvg] = useState<number | null>(null);
  const [meal, setMeal] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.get("/food/feedback", { params: { meal_type: meal || undefined, per_page: 200 } });
      setRows(res.data?.data?.items ?? []);
      setAvg(res.data?.data?.average_rating ?? null);
    } catch (e) { setError(errMsg(e, "Could not load feedback.")); }
    finally { setLoading(false); }
  }, [meal]);
  useEffect(() => { void load(); }, [load]);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="font-display text-base font-bold text-textPrimary">Feedback log</h2>
        <span className="flex items-center gap-1.5 rounded-full bg-amber2-50 px-3 py-1 text-sm font-bold text-amber2-600">
          <Star size={14} aria-hidden /> {avg !== null ? `${avg.toFixed(2)} average` : "No ratings yet"}
          <span className="font-medium text-textSecondary">({rows.length} shown)</span>
        </span>
        <select className="input !w-auto !py-1.5" value={meal} aria-label="Filter by meal"
          onChange={(e) => setMeal(e.target.value)}>
          <option value="">All meals</option>
          {MEALS.map((m) => <option key={m} value={m}>{titleCase(m)}</option>)}
        </select>
      </div>
      <DataTable<FeedbackRow>
        rows={rows} loading={loading} error={error} onRetry={() => void load()}
        exportName="meal-feedback.csv"
        searchKeys={(r) => `${r.resident_name} ${r.comment ?? ""}`}
        emptyTitle="No feedback yet"
        emptyMessage="Resident meal ratings and comments will appear here."
        columns={[
          { key: "resident_name", header: "Resident", sortable: true,
            render: (r) => <span className="font-semibold text-textPrimary">{r.resident_name}
              {r.room_number && <span className="ml-1.5 text-xs font-medium text-textSecondary">Room {r.room_number}</span>}</span> },
          { key: "date", header: "Date", sortable: true, render: (r) => fmtDate(r.date), value: (r) => r.date },
          { key: "meal_type", header: "Meal", render: (r) => titleCase(r.meal_type), value: (r) => r.meal_type },
          { key: "rating", header: "Rating", sortable: true,
            render: (r) => <span className="flex gap-0.5" aria-label={`${r.rating} of 5`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Star key={n} size={14} aria-hidden
                  className={n <= r.rating ? "fill-amber2-500 text-amber2-500" : "text-border"} />))}
            </span>, value: (r) => r.rating },
          { key: "comment", header: "Comment", render: (r) => r.comment || "—", value: (r) => r.comment ?? "" },
        ]}
      />
    </div>
  );
}

/* ---------------- Cut-off settings ---------------- */
export function CutoffSettings({ canEdit, onSaved }: { canEdit: boolean; onSaved: () => void }) {
  const [form, setForm] = useState({ breakfast_cutoff: "", lunch_cutoff: "", dinner_cutoff: "",
                                     guest_meal_charge: "" });
  const [meta, setMeta] = useState<{ per_meal_cost: number; effective: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/food/settings/cutoffs");
      const d = res.data?.data ?? {};
      setForm({ breakfast_cutoff: d.breakfast_cutoff ?? "", lunch_cutoff: d.lunch_cutoff ?? "",
                dinner_cutoff: d.dinner_cutoff ?? "",
                guest_meal_charge: String(d.guest_meal_charge ?? 0) });
      setMeta({ per_meal_cost: d.per_meal_cost ?? 0, effective: d.effective_guest_charge ?? 0 });
    } catch (e) { setNotice(errMsg(e, "Could not load cut-off settings.")); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    setBusy(true); setNotice(null);
    try {
      await api.put("/food/settings/cutoffs", {
        breakfast_cutoff: form.breakfast_cutoff, lunch_cutoff: form.lunch_cutoff,
        dinner_cutoff: form.dinner_cutoff,
        guest_meal_charge: Number(form.guest_meal_charge || 0),
      });
      setNotice("Cut-off settings saved.");
      await load(); onSaved();
    } catch (e) { setNotice(errMsg(e, "Could not save settings.")); }
    finally { setBusy(false); }
  };

  return (
    <div>
      {notice && <p role="status" className="mb-3 rounded-xl bg-primary-50 px-4 py-2.5 text-sm font-medium text-primary-700">{notice}</p>}
      <FormSection title="Confirmation cut-offs"
        description="After the cut-off (IST) the headcount locks for the cook. Defaults are meal time minus 2 hours.">
        {MEALS.map((meal) => (
          <Field key={meal} label={`${titleCase(meal)} cut-off`}>
            <span className="relative block">
              <Clock size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" aria-hidden />
              <input type="time" className="input pl-9" disabled={!canEdit}
                value={form[`${meal}_cutoff` as keyof typeof form]}
                onChange={(e) => setForm({ ...form, [`${meal}_cutoff`]: e.target.value })} />
            </span>
          </Field>
        ))}
        <Field label="Guest meal charge (₹ per guest)"
          hint={meta ? `0 = use per-meal cost (${inr(meta.per_meal_cost)}). Effective now: ${inr(meta.effective)}.` : undefined}>
          <input type="number" min={0} className="input" disabled={!canEdit} value={form.guest_meal_charge}
            onChange={(e) => setForm({ ...form, guest_meal_charge: e.target.value })} />
        </Field>
      </FormSection>
      {canEdit && <Button loading={busy} onClick={() => void save()}>Save settings</Button>}
    </div>
  );
}
