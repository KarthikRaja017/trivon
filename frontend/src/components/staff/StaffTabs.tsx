"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarCheck, Camera, Check, IndianRupee, Plus, X,
} from "lucide-react";
import api from "../../lib/axios";
import { inr, fmtDate, titleCase } from "../../lib/format";
import { Button, Badge } from "../ui/primitives";
import { DataTable, StatusPill, Field, ConfirmBar } from "../ui/industrial";
import {
  errMsg, MONTHS, type AttendanceRow, type AttendanceSummaryRow,
  type PayrollRow, type SalaryPayment, type StaffLeave, type StaffMember,
  type StaffTask,
} from "./types";

export type Act = (fn: () => Promise<unknown>, ok: string) => Promise<void>;

/* ---------------- Directory ---------------- */

export function DirectoryTab({ staff, isOwner }: { staff: StaffMember[]; isOwner: boolean }) {
  const roles = useMemo(
    () => Array.from(new Set(staff.map((s) => s.role_title))).sort()
      .map((r) => ({ value: r, label: r })),
    [staff]
  );
  return (
    <DataTable<StaffMember>
      rows={staff}
      exportName="trivon-staff-directory.csv"
      searchKeys={(r) => `${r.name} ${r.phone} ${r.role_title} ${r.email ?? ""}`}
      filters={[
        { key: "role", label: "Role", options: roles },
        {
          key: "status", label: "Status",
          options: ["active", "inactive", "suspended"].map((s) => ({ value: s, label: titleCase(s) })),
        },
      ]}
      filterFn={(r, active) =>
        (!active.role || r.role_title === active.role) &&
        (!active.status || r.status === active.status)}
      emptyTitle="No staff yet"
      emptyMessage="Add cooks, guards, housekeeping and managers to run attendance, tasks and payroll."
      toolbarExtra={isOwner ? (
        <Link href="/dashboard/staff/new" className="btn-primary btn-sm">
          <Plus size={14} aria-hidden /> Add staff
        </Link>
      ) : undefined}
      columns={[
        {
          key: "name", header: "Name", sortable: true,
          render: (r) => (
            <Link href={`/dashboard/staff/${r.id}`} className="font-semibold text-textPrimary hover:text-primary-700">
              {r.name}
              <span className="block text-xs font-normal text-textSecondary">
                Joined {fmtDate(r.joining_date)}
              </span>
            </Link>
          ),
        },
        { key: "role_title", header: "Role" },
        { key: "phone", header: "Phone" },
        {
          key: "salary", header: "Monthly salary", sortable: true,
          value: (r) => r.salary ?? 0,
          render: (r) => (r.salary === null ? <span className="text-textMuted">Hidden</span> : inr(r.salary)),
        },
        {
          key: "shift_status", header: "Today",
          render: (r) => <StatusPill status={r.shift_status.toLowerCase()} />,
        },
        { key: "status", header: "Status", render: (r) => <StatusPill status={r.status} /> },
      ]}
    />
  );
}

/* ---------------- Attendance register ---------------- */

const ATT_OPTIONS = [
  { value: "present", label: "Present" },
  { value: "absent", label: "Absent" },
  { value: "half_day", label: "Half day" },
  { value: "leave", label: "Leave" },
];

export function AttendanceTab({ staff, act }: { staff: StaffMember[]; act: Act }) {
  const today = new Date();
  const [date, setDate] = useState(today.toISOString().slice(0, 10));
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [year, setYear] = useState(today.getFullYear());
  const [summary, setSummary] = useState<AttendanceSummaryRow[]>([]);
  const [loadingDay, setLoadingDay] = useState(false);

  const activeStaff = staff.filter((s) => s.status === "active");

  useEffect(() => {
    let cancelled = false;
    setLoadingDay(true);
    api.get("/staff/attendance", { params: { date } })
      .then((res) => {
        if (cancelled) return;
        const rows = (res.data.data ?? []) as AttendanceRow[];
        const next: Record<string, string> = {};
        activeStaff.forEach((s) => { next[s.id] = "present"; });
        rows.forEach((r) => { next[r.staff_id] = r.status; });
        setMarks(next);
      })
      .catch(() => { /* keep defaults; save will surface errors */ })
      .finally(() => { if (!cancelled) setLoadingDay(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, staff.length]);

  const loadSummary = async (m = month, y = year) => {
    try {
      const res = await api.get("/staff/attendance/summary", { params: { month: m, year: y } });
      setSummary(res.data.data?.summary ?? []);
    } catch { setSummary([]); }
  };
  useEffect(() => { loadSummary(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const save = async () => {
    await act(
      () => api.post("/staff/attendance/bulk", {
        date,
        entries: activeStaff.map((s) => ({ staff_id: s.id, status: marks[s.id] ?? "present" })),
      }),
      `Attendance saved for ${activeStaff.length} staff on ${fmtDate(date)}.`
    );
    loadSummary();
  };

  return (
    <div>
      <section className="card mb-5 px-5 py-4" aria-label="Daily attendance register">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-textPrimary">
              <CalendarCheck size={17} aria-hidden /> Daily register
            </h3>
            <p className="mt-0.5 text-sm text-textSecondary">
              Mark everyone, then save once. Absent and half-days drive payroll deductions.
            </p>
          </div>
          <Field label="Date">
            <input className="input !w-auto" type="date" value={date}
              onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>

        {activeStaff.length === 0 ? (
          <p className="mt-4 text-sm text-textSecondary">No active staff to mark.</p>
        ) : (
          <ul className="mt-4 divide-y divide-border">
            {activeStaff.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <span className="min-w-[180px]">
                  <span className="font-semibold text-textPrimary">{s.name}</span>
                  <span className="block text-xs text-textSecondary">{s.role_title}</span>
                </span>
                <span className="ml-auto flex flex-wrap gap-1.5" role="radiogroup" aria-label={`Attendance for ${s.name}`}>
                  {ATT_OPTIONS.map((o) => (
                    <button key={o.value} type="button" role="radio"
                      aria-checked={(marks[s.id] ?? "present") === o.value}
                      disabled={loadingDay}
                      onClick={() => setMarks({ ...marks, [s.id]: o.value })}
                      className={`rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                        (marks[s.id] ?? "present") === o.value
                          ? o.value === "absent"
                            ? "border-rose2-500 bg-rose2-50 text-rose2-600"
                            : o.value === "present"
                              ? "border-green2-500 bg-green2-50 text-green2-600"
                              : "border-primary-500 bg-primary-50 text-primary-700"
                          : "border-border bg-white text-textSecondary hover:text-textPrimary"
                      }`}>
                      {o.label}
                    </button>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        )}
        <Button className="mt-4" disabled={activeStaff.length === 0 || loadingDay} onClick={save}>
          Save attendance for {fmtDate(date)}
        </Button>
      </section>

      <div className="mb-3 flex flex-wrap items-end gap-3">
        <h3 className="font-display text-base font-bold text-textPrimary">Monthly summary</h3>
        <span className="ml-auto flex items-end gap-2">
          <Field label="Month">
            <select className="input !w-auto !py-2" value={month}
              onChange={(e) => { const m = Number(e.target.value); setMonth(m); loadSummary(m, year); }}>
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
          </Field>
          <Field label="Year">
            <input className="input !w-24 !py-2" type="number" value={year}
              onChange={(e) => { const y = Number(e.target.value) || today.getFullYear(); setYear(y); loadSummary(month, y); }} />
          </Field>
        </span>
      </div>
      <DataTable<AttendanceSummaryRow & { id: string }>
        rows={summary.map((s) => ({ ...s, id: s.staff_id }))}
        exportName={`trivon-attendance-${year}-${month}.csv`}
        searchKeys={(r) => `${r.staff_name} ${r.staff_role}`}
        emptyTitle="No attendance recorded this month"
        emptyMessage="Mark the daily register above; monthly counts build up here."
        columns={[
          { key: "staff_name", header: "Staff", sortable: true },
          { key: "staff_role", header: "Role" },
          { key: "present", header: "Present" },
          { key: "absent", header: "Absent" },
          { key: "half_day", header: "Half days" },
          { key: "leave", header: "Leave" },
          { key: "recorded_days", header: "Days recorded" },
        ]}
      />
    </div>
  );
}

/* ---------------- Tasks ---------------- */

const TASK_COLUMNS = [
  { key: "assigned", label: "Assigned" },
  { key: "in_progress", label: "In progress" },
  { key: "proof_submitted", label: "Proof submitted" },
  { key: "verified", label: "Verified" },
  { key: "rejected", label: "Rejected" },
];

export function TasksTab({ staff, tasks, act }: {
  staff: StaffMember[]; tasks: StaffTask[]; act: Act;
}) {
  const [showForm, setShowForm] = useState(false);
  const [staffId, setStaffId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("cleaning");
  const [priority, setPriority] = useState("medium");
  const [dueDate, setDueDate] = useState("");
  const [proof, setProof] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const submit = async () => {
    if (!staffId) { setFormError("Choose who the task is for."); return; }
    if (!title.trim()) { setFormError("Task title is required."); return; }
    setFormError(null);
    await act(
      () => api.post("/staff/tasks", {
        staff_id: staffId, title, description: description || null,
        category, priority, due_date: dueDate || null,
      }),
      "Task assigned."
    );
    setShowForm(false);
    setTitle("");
  };

  const move = (t: StaffTask, status: string) => {
    if (status === "proof_submitted" && !(proof[t.id] ?? "").trim()) {
      setFormError(`Paste a photo proof URL for “${t.title}” before submitting proof.`);
      return;
    }
    setFormError(null);
    act(
      () => api.put(`/staff/tasks/${t.id}`, {
        status, proof_url: proof[t.id] || undefined,
      }),
      `Task “${t.title}” marked ${titleCase(status)}.`
    );
  };

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setShowForm((v) => !v)}>
          <Plus size={15} aria-hidden /> Assign task
        </Button>
      </div>
      {formError && (
        <p className="mb-3 rounded-xl bg-rose2-50 px-4 py-2.5 text-sm font-medium text-rose2-600" role="alert">{formError}</p>
      )}
      {showForm && (
        <section className="card mb-4 px-5 py-4" aria-label="Assign task">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Assign to" required>
              <select className="input" value={staffId} onChange={(e) => setStaffId(e.target.value)}>
                <option value="">Select staff…</option>
                {staff.filter((s) => s.status === "active").map((s) => (
                  <option key={s.id} value={s.id}>{s.name} · {s.role_title}</option>
                ))}
              </select>
            </Field>
            <Field label="Task title" required>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Deep-clean Block A bathrooms" />
            </Field>
            <Field label="Category">
              <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
                {["cleaning", "kitchen", "security", "maintenance", "general"].map((c) => (
                  <option key={c} value={c}>{titleCase(c)}</option>
                ))}
              </select>
            </Field>
            <Field label="Priority">
              <select className="input" value={priority} onChange={(e) => setPriority(e.target.value)}>
                {["low", "medium", "high"].map((p) => (
                  <option key={p} value={p}>{titleCase(p)}</option>
                ))}
              </select>
            </Field>
            <Field label="Due date">
              <input className="input" type="date" value={dueDate}
                onChange={(e) => setDueDate(e.target.value)} />
            </Field>
            <Field label="Description">
              <input className="input" value={description}
                onChange={(e) => setDescription(e.target.value)} />
            </Field>
          </div>
          <div className="mt-4 flex gap-2">
            <Button onClick={submit}>Assign task</Button>
            <Button variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 xl:grid-cols-5">
        {TASK_COLUMNS.map((col) => {
          const colTasks = tasks.filter((t) => t.status === col.key);
          return (
            <section key={col.key} aria-label={`${col.label} tasks`}
              className="rounded-2xl border border-border bg-muted/40 p-3">
              <h3 className="mb-3 flex items-center justify-between px-1 font-display text-sm font-bold text-textPrimary">
                {col.label}
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-textSecondary">
                  {colTasks.length}
                </span>
              </h3>
              <div className="space-y-2.5">
                {colTasks.length === 0 && (
                  <p className="px-1 py-3 text-[13px] text-textMuted">Nothing here.</p>
                )}
                {colTasks.map((t) => (
                  <article key={t.id} className="rounded-xl border border-border bg-white p-3 shadow-sm">
                    <p className="text-sm font-semibold text-textPrimary">{t.title}</p>
                    <p className="mt-0.5 text-xs text-textSecondary">
                      {t.staff_name} · {titleCase(t.category)}
                      {t.due_date ? ` · due ${fmtDate(t.due_date)}` : ""}
                    </p>
                    <p className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge accent={t.priority === "high" ? "rose" : t.priority === "medium" ? "amber" : "blue"}>
                        {titleCase(t.priority)} priority
                      </Badge>
                      {t.proof_url && (
                        <a href={t.proof_url} target="_blank" rel="noreferrer"
                          className="badge-teal hover:underline">
                          <Camera size={11} aria-hidden /> View proof
                        </a>
                      )}
                    </p>
                    {t.review_note && (
                      <p className="mt-1.5 text-xs text-textSecondary">Review: {t.review_note}</p>
                    )}
                    {(t.status === "assigned" || t.status === "in_progress" || t.status === "rejected") && (
                      <div className="mt-2.5 space-y-1.5">
                        <input className="input !py-1.5 text-sm" placeholder="Photo proof URL"
                          aria-label={`Photo proof URL for ${t.title}`}
                          value={proof[t.id] ?? ""}
                          onChange={(e) => setProof({ ...proof, [t.id]: e.target.value })} />
                        <div className="flex gap-1.5">
                          {t.status !== "in_progress" && (
                            <Button size="sm" variant="secondary" onClick={() => move(t, "in_progress")}>
                              Start
                            </Button>
                          )}
                          <Button size="sm" onClick={() => move(t, "proof_submitted")}>
                            Submit proof
                          </Button>
                        </div>
                      </div>
                    )}
                    {t.status === "proof_submitted" && (
                      <div className="mt-2.5 flex gap-1.5">
                        <Button size="sm" onClick={() => move(t, "verified")}>
                          <Check size={13} aria-hidden /> Verify
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => move(t, "rejected")}>
                          <X size={13} aria-hidden /> Reject
                        </Button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- Payroll ---------------- */

export function PayrollTab({ isOwner, act }: { isOwner: boolean; act: Act }) {
  const today = new Date();
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [year, setYear] = useState(today.getFullYear());
  const [rows, setRows] = useState<PayrollRow[]>([]);
  const [basis, setBasis] = useState("");
  const [history, setHistory] = useState<SalaryPayment[]>([]);
  const [method, setMethod] = useState("bank_transfer");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async (m = month, y = year) => {
    if (!isOwner) return;
    setError(null);
    try {
      const [preview, hist] = await Promise.all([
        api.get("/staff/payroll/preview", { params: { month: m, year: y } }),
        api.get("/staff/salary"),
      ]);
      setRows(preview.data.data?.rows ?? []);
      setBasis(preview.data.data?.basis ?? "");
      setHistory(hist.data.data ?? []);
    } catch (e) {
      setError(errMsg(e, "Could not load payroll."));
    }
  };
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  if (!isOwner) {
    return (
      <div className="card px-5 py-8 text-center">
        <IndianRupee size={28} className="mx-auto text-textMuted" aria-hidden />
        <p className="mt-2 font-display font-bold text-textPrimary">Payroll is owner-only</p>
        <p className="mx-auto mt-1 max-w-sm text-sm text-textSecondary">
          Salary amounts and payroll runs are visible only to the property owner.
        </p>
      </div>
    );
  }

  const payable = rows.filter((r) => !r.already_paid);
  const totalNet = payable.reduce((sum, r) => sum + r.net_amount, 0);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Field label="Payroll month">
          <select className="input !w-auto !py-2" value={month}
            onChange={(e) => { const m = Number(e.target.value); setMonth(m); load(m, year); }}>
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </Field>
        <Field label="Year">
          <input className="input !w-24 !py-2" type="number" value={year}
            onChange={(e) => { const y = Number(e.target.value) || today.getFullYear(); setYear(y); load(month, y); }} />
        </Field>
        <Field label="Payment method">
          <select className="input !w-auto !py-2" value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="bank_transfer">Bank transfer</option>
            <option value="upi">UPI</option>
            <option value="cash">Cash</option>
            <option value="cheque">Cheque</option>
          </select>
        </Field>
        <span className="ml-auto text-right">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-textMuted">
            Net payable ({payable.length} staff)
          </span>
          <span className="font-display text-2xl font-extrabold text-textPrimary">{inr(totalNet)}</span>
        </span>
      </div>

      {error && (
        <p className="mb-3 rounded-xl bg-rose2-50 px-4 py-2.5 text-sm font-medium text-rose2-600" role="alert">{error}</p>
      )}
      {basis && <p className="mb-3 text-[13px] text-textSecondary">{basis}</p>}

      {confirming && (
        <ConfirmBar
          message={`Confirm payroll for ${MONTHS[month - 1]} ${year}? This creates ${payable.length} salary payment(s) totalling ${inr(totalNet)} and logs them as expenses.`}
          confirmLabel="Confirm payroll"
          onCancel={() => setConfirming(false)}
          onConfirm={async () => {
            setConfirming(false);
            await act(
              () => api.post("/staff/payroll/run", { month, year, payment_method: method }),
              `Payroll confirmed for ${MONTHS[month - 1]} ${year}.`
            );
            load();
          }}
        />
      )}

      <DataTable<PayrollRow & { id: string }>
        rows={rows.map((r) => ({ ...r, id: r.staff_id }))}
        exportName={`trivon-payroll-${year}-${month}.csv`}
        searchKeys={(r) => `${r.staff_name} ${r.staff_role}`}
        emptyTitle="No active staff for payroll"
        emptyMessage="Add staff with monthly salaries, mark attendance, then run payroll here."
        toolbarExtra={
          <Button size="sm" disabled={payable.length === 0} onClick={() => setConfirming(true)}>
            <IndianRupee size={14} aria-hidden /> Confirm payroll run
          </Button>
        }
        columns={[
          {
            key: "staff_name", header: "Staff", sortable: true,
            render: (r) => (
              <span>
                <span className="font-semibold text-textPrimary">{r.staff_name}</span>
                <span className="block text-xs text-textSecondary">{r.staff_role}</span>
              </span>
            ),
          },
          { key: "working_days", header: "Working days" },
          {
            key: "present_days", header: "Present days",
            render: (r) => (
              <span>{r.present_days}
                {r.recorded_days === 0 && (
                  <Badge accent="amber" className="ml-2">No attendance recorded</Badge>
                )}
              </span>
            ),
          },
          { key: "daily_rate", header: "Daily rate", render: (r) => inr(r.daily_rate) },
          {
            key: "deductions", header: "Deductions", sortable: true,
            render: (r) => r.deductions > 0
              ? <span className="font-semibold text-rose2-600">−{inr(r.deductions)} ({r.absent_days}d)</span>
              : "—",
          },
          { key: "gross_amount", header: "Gross", render: (r) => inr(r.gross_amount) },
          {
            key: "net_amount", header: "Net pay", sortable: true,
            render: (r) => (
              <span className="font-bold text-textPrimary">{inr(r.net_amount)}
                {r.already_paid && <Badge accent="green" className="ml-2">Already paid</Badge>}
              </span>
            ),
          },
        ]}
      />

      <h3 className="mb-3 mt-6 font-display text-base font-bold text-textPrimary">Payment history</h3>
      <DataTable<SalaryPayment>
        rows={history}
        exportName="trivon-salary-history.csv"
        searchKeys={(r) => `${r.staff_name ?? ""} ${r.staff_role ?? ""}`}
        emptyTitle="No salary payments yet"
        emptyMessage="Confirmed payroll runs and manual salary payments appear in this register."
        columns={[
          { key: "staff_name", header: "Staff", render: (r) => r.staff_name || "—" },
          {
            key: "month", header: "Period", sortable: true,
            value: (r) => r.year * 100 + r.month,
            render: (r) => `${MONTHS[r.month - 1]} ${r.year}`,
          },
          { key: "amount", header: "Amount", sortable: true, render: (r) => inr(r.amount) },
          { key: "payment_date", header: "Paid on", render: (r) => fmtDate(r.payment_date) },
          { key: "payment_method", header: "Method", render: (r) => titleCase(r.payment_method) },
          { key: "status", header: "Status", render: (r) => <StatusPill status={r.status} /> },
        ]}
      />
    </div>
  );
}

/* ---------------- Leave ---------------- */

export function LeaveTab({ staff, leaves, isOwner, act }: {
  staff: StaffMember[]; leaves: StaffLeave[]; isOwner: boolean; act: Act;
}) {
  const [showForm, setShowForm] = useState(false);
  const [staffId, setStaffId] = useState("");
  const [leaveType, setLeaveType] = useState("casual");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const submit = async () => {
    if (!staffId) { setFormError("Choose the staff member."); return; }
    if (!fromDate || !toDate) { setFormError("From and to dates are required."); return; }
    if (toDate < fromDate) { setFormError("To date cannot be before from date."); return; }
    setFormError(null);
    await act(
      () => api.post("/staff/leave", {
        staff_id: staffId, leave_type: leaveType,
        from_date: fromDate, to_date: toDate, reason: reason || null,
      }),
      "Leave request submitted."
    );
    setShowForm(false);
  };

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setShowForm((v) => !v)}>
          <Plus size={15} aria-hidden /> Request leave
        </Button>
      </div>
      {showForm && (
        <section className="card mb-4 px-5 py-4" aria-label="Leave request">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Staff member" required>
              <select className="input" value={staffId} onChange={(e) => setStaffId(e.target.value)}>
                <option value="">Select staff…</option>
                {staff.filter((s) => s.status === "active").map((s) => (
                  <option key={s.id} value={s.id}>{s.name} · {s.role_title}</option>
                ))}
              </select>
            </Field>
            <Field label="Leave type">
              <select className="input" value={leaveType} onChange={(e) => setLeaveType(e.target.value)}>
                {["casual", "sick", "earned", "unpaid"].map((t) => (
                  <option key={t} value={t}>{titleCase(t)}</option>
                ))}
              </select>
            </Field>
            <Field label="Reason">
              <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
            <Field label="From" required>
              <input className="input" type="date" value={fromDate}
                onChange={(e) => setFromDate(e.target.value)} />
            </Field>
            <Field label="To" required>
              <input className="input" type="date" value={toDate}
                onChange={(e) => setToDate(e.target.value)} />
            </Field>
          </div>
          {formError && <p className="field-error mt-2" role="alert">{formError}</p>}
          <div className="mt-4 flex gap-2">
            <Button onClick={submit}>Submit request</Button>
            <Button variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </section>
      )}

      <DataTable<StaffLeave>
        rows={leaves}
        exportName="trivon-staff-leave.csv"
        searchKeys={(r) => `${r.staff_name} ${r.leave_type} ${r.reason ?? ""}`}
        filters={[{
          key: "status", label: "Status",
          options: ["pending", "approved", "rejected"].map((s) => ({ value: s, label: titleCase(s) })),
        }]}
        filterFn={(r, active) => !active.status || r.status === active.status}
        emptyTitle="No leave requests"
        emptyMessage="Leave requests queue here for owner approval. Approved leave is paid in payroll."
        columns={[
          {
            key: "staff_name", header: "Staff", sortable: true,
            render: (r) => (
              <span>
                <span className="font-semibold text-textPrimary">{r.staff_name}</span>
                <span className="block text-xs text-textSecondary">{r.staff_role}</span>
              </span>
            ),
          },
          { key: "leave_type", header: "Type", render: (r) => titleCase(r.leave_type) },
          {
            key: "from_date", header: "Dates", sortable: true,
            render: (r) => `${fmtDate(r.from_date)} → ${fmtDate(r.to_date)} (${r.days}d)`,
          },
          { key: "reason", header: "Reason", render: (r) => r.reason || "—" },
          {
            key: "status", header: "Status",
            render: (r) => (
              <span>
                <StatusPill status={r.status} />
                {r.decision_note && <span className="block text-xs text-textSecondary">{r.decision_note}</span>}
              </span>
            ),
          },
          {
            key: "actions", header: isOwner ? "Decision" : "",
            render: (r) => isOwner && r.status === "pending" ? (
              <span className="flex min-w-[200px] flex-col gap-1.5">
                <input className="input !py-1.5 text-sm" placeholder="Decision note (optional)"
                  value={notes[r.id] ?? ""}
                  onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} />
                <span className="flex gap-1.5">
                  <Button size="sm" onClick={() => act(
                    () => api.put(`/staff/leave/${r.id}/decide`, { status: "approved", note: notes[r.id] || null }),
                    `Leave approved for ${r.staff_name}.`
                  )}>Approve</Button>
                  <Button size="sm" variant="danger" onClick={() => act(
                    () => api.put(`/staff/leave/${r.id}/decide`, { status: "rejected", note: notes[r.id] || null }),
                    `Leave rejected for ${r.staff_name}.`
                  )}>Reject</Button>
                </span>
              </span>
            ) : <span className="text-xs text-textMuted">{r.status === "pending" ? "Awaiting owner" : "Decided"}</span>,
          },
        ]}
      />
    </div>
  );
}
