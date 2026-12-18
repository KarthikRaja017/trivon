"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Camera, FileText, IndianRupee, Phone, Mail } from "lucide-react";
import api from "../../../../../lib/axios";
import { inr, fmtDate, titleCase } from "../../../../../lib/format";
import { useAuthStore } from "../../../../../store/authStore";
import {
  PageHeader, Button, Badge, ErrorState,
} from "../../../../../components/ui/primitives";
import {
  Breadcrumbs, DataTable, StatusPill, AuditTimeline, type AuditEntry,
} from "../../../../../components/ui/industrial";
import {
  errMsg, MONTHS, type SalaryPayment, type StaffLeave, type StaffMember,
  type StaffTask,
} from "../../../../../components/staff/types";

interface StaffDoc {
  id: string; document_type: string; file_path: string; file_name: string;
  notes: string | null;
}
interface Detail {
  profile: StaffMember;
  documents: StaffDoc[];
  salary_history: SalaryPayment[];
  attendance_summary: { present: number; absent: number; half_day: number; leave: number };
  attendance_month: { month: number; year: number };
  tasks: StaffTask[];
  leave_requests: StaffLeave[];
}

export default function StaffDetailPage() {
  const params = useParams();
  const staffId = String(params.id);
  const user = useAuthStore((s) => s.user);
  const isOwner = user?.role === "owner";
  const [detail, setDetail] = useState<Detail | null>(null);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, auditRes] = await Promise.all([
        api.get(`/staff/${staffId}`),
        api.get("/audit", { params: { entity: "staff_task" } })
          .catch(() => ({ data: { data: [] } })),
      ]);
      setDetail(res.data.data);
      const auditData = auditRes.data.data;
      const entries: AuditEntry[] = Array.isArray(auditData) ? auditData : auditData?.entries ?? [];
      const taskIds = new Set((res.data.data.tasks ?? []).map((t: StaffTask) => t.id));
      setAudit(entries.filter((e) => taskIds.has(String((e as { entity_id?: string }).entity_id ?? ""))));
    } catch (e) {
      setError(errMsg(e, "Could not load this staff member."));
    } finally {
      setLoading(false);
    }
  }, [staffId]);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <div className="card p-5" aria-busy="true">
        {[1, 2, 3, 4].map((i) => <div key={i} className="skeleton mb-3 h-6 w-full" />)}
      </div>
    );
  }
  if (error || !detail) return <ErrorState message={error ?? "Staff member not found."} onRetry={load} />;

  const p = detail.profile;
  const att = detail.attendance_summary;

  const toggleStatus = async () => {
    setNotice(null);
    try {
      await api.put(`/staff/${staffId}`, {
        status: p.status === "active" ? "inactive" : "active",
      });
      setNotice(p.status === "active" ? `${p.name} marked inactive.` : `${p.name} reactivated.`);
      load();
    } catch (e) {
      setNotice(errMsg(e, "Status update failed."));
    }
  };

  return (
    <div>
      <Breadcrumbs items={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Staff", href: "/dashboard/staff" },
        { label: p.name },
      ]} />
      <PageHeader
        eyebrow={p.role_title}
        title={p.name}
        subtitle={`Joined ${fmtDate(p.joining_date)} · ${titleCase(p.status)} · Today: ${p.shift_status}`}
        illustration="staff"
        actions={isOwner ? (
          <Button variant="secondary" onClick={toggleStatus}>
            {p.status === "active" ? "Mark inactive" : "Reactivate"}
          </Button>
        ) : undefined}
      />

      {notice && (
        <p className="mb-4 rounded-xl bg-primary-50 px-4 py-2.5 text-sm font-medium text-primary-700" role="status">{notice}</p>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section className="card px-5 py-5" aria-label="Profile">
          <h2 className="font-display text-base font-bold text-textPrimary">Profile</h2>
          <dl className="mt-3 space-y-2.5 text-sm">
            <div className="flex items-center gap-2">
              <Phone size={14} className="text-textMuted" aria-hidden />
              <a href={`tel:${p.phone}`} className="font-medium text-textPrimary hover:text-primary-700">{p.phone}</a>
            </div>
            {p.email && (
              <div className="flex items-center gap-2">
                <Mail size={14} className="text-textMuted" aria-hidden />
                <span className="text-textPrimary">{p.email}</span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <IndianRupee size={14} className="text-textMuted" aria-hidden />
              <span className="text-textPrimary">
                {p.salary === null ? "Salary hidden (owner only)" : `${inr(p.salary)} / month`}
              </span>
            </div>
            {p.id_proof_type && (
              <p className="text-textSecondary">
                {p.id_proof_type}{p.id_proof_number ? `: ${p.id_proof_number}` : ""}
              </p>
            )}
            {isOwner && p.bank_name && (
              <p className="text-textSecondary">
                {p.bank_name}
                {p.account_number ? ` · A/c ${p.account_number}` : ""}
                {p.ifsc_code ? ` · ${p.ifsc_code}` : ""}
              </p>
            )}
            {isOwner && p.pan_number && <p className="text-textSecondary">PAN: {p.pan_number}</p>}
          </dl>

          <h3 className="mb-2 mt-6 font-display text-sm font-bold text-textPrimary">
            Attendance — {MONTHS[detail.attendance_month.month - 1]} {detail.attendance_month.year}
          </h3>
          <div className="grid grid-cols-4 gap-2 text-center">
            {([
              ["Present", att.present, "text-green2-600"],
              ["Absent", att.absent, "text-rose2-600"],
              ["Half day", att.half_day, "text-amber2-600"],
              ["Leave", att.leave, "text-blue2-600"],
            ] as [string, number, string][]).map(([label, value, cls]) => (
              <div key={label} className="rounded-xl bg-muted px-1 py-2.5">
                <p className={`font-display text-lg font-extrabold ${cls}`}>{value}</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-textMuted">{label}</p>
              </div>
            ))}
          </div>

          <h3 className="mb-2 mt-6 font-display text-sm font-bold text-textPrimary">Documents</h3>
          {detail.documents.length === 0 && !p.id_proof_file && !p.contract_file ? (
            <p className="text-sm text-textSecondary">
              No document scans uploaded yet. ID proof and contract files appear here once uploaded.
            </p>
          ) : (
            <ul className="space-y-2">
              {p.id_proof_file && (
                <li>
                  <a href={p.id_proof_file} target="_blank" rel="noreferrer"
                    className="flex items-center gap-2 text-sm font-medium text-primary-700 hover:underline">
                    <FileText size={14} aria-hidden /> ID proof
                  </a>
                </li>
              )}
              {p.contract_file && (
                <li>
                  <a href={p.contract_file} target="_blank" rel="noreferrer"
                    className="flex items-center gap-2 text-sm font-medium text-primary-700 hover:underline">
                    <FileText size={14} aria-hidden /> Contract
                  </a>
                </li>
              )}
              {detail.documents.map((d) => (
                <li key={d.id}>
                  <a href={d.file_path} target="_blank" rel="noreferrer"
                    className="flex items-center gap-2 text-sm font-medium text-primary-700 hover:underline">
                    <FileText size={14} aria-hidden />
                    {titleCase(d.document_type)} — {d.file_name}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-5 lg:col-span-2">
          <section aria-label="Tasks">
            <h2 className="mb-3 font-display text-base font-bold text-textPrimary">Tasks</h2>
            <DataTable<StaffTask>
              rows={detail.tasks}
              searchKeys={(r) => `${r.title} ${r.category} ${r.status}`}
              emptyTitle="No tasks assigned"
              emptyMessage="Tasks assigned from the Staff → Tasks board appear here with proof status."
              columns={[
                { key: "title", header: "Task", sortable: true },
                { key: "category", header: "Category", render: (r) => titleCase(r.category) },
                {
                  key: "priority", header: "Priority",
                  render: (r) => (
                    <Badge accent={r.priority === "high" ? "rose" : r.priority === "medium" ? "amber" : "blue"}>
                      {titleCase(r.priority)}
                    </Badge>
                  ),
                },
                { key: "due_date", header: "Due", render: (r) => r.due_date ? fmtDate(r.due_date) : "—" },
                {
                  key: "proof_url", header: "Proof",
                  render: (r) => r.proof_url ? (
                    <a href={r.proof_url} target="_blank" rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-primary-700 hover:underline">
                      <Camera size={13} aria-hidden /> View
                    </a>
                  ) : "—",
                },
                { key: "status", header: "Status", render: (r) => <StatusPill status={r.status} /> },
              ]}
            />
          </section>

          <section aria-label="Leave">
            <h2 className="mb-3 font-display text-base font-bold text-textPrimary">Leave history</h2>
            <DataTable<StaffLeave>
              rows={detail.leave_requests}
              searchKeys={(r) => `${r.leave_type} ${r.reason ?? ""} ${r.status}`}
              emptyTitle="No leave requests"
              emptyMessage="Leave requested for this staff member appears here."
              columns={[
                { key: "leave_type", header: "Type", render: (r) => titleCase(r.leave_type) },
                {
                  key: "from_date", header: "Dates", sortable: true,
                  render: (r) => `${fmtDate(r.from_date)} → ${fmtDate(r.to_date)} (${r.days}d)`,
                },
                { key: "reason", header: "Reason", render: (r) => r.reason || "—" },
                { key: "status", header: "Status", render: (r) => <StatusPill status={r.status} /> },
              ]}
            />
          </section>

          <section aria-label="Salary history">
            <h2 className="mb-3 font-display text-base font-bold text-textPrimary">Salary history</h2>
            {detail.salary_history.length === 0 ? (
              <p className="card px-5 py-6 text-sm text-textSecondary">
                {p.salary === null
                  ? "Salary history is visible to the owner (and the staff member) only."
                  : "No salary payments recorded yet. Confirm a payroll run from Staff → Payroll."}
              </p>
            ) : (
              <DataTable<SalaryPayment>
                rows={detail.salary_history}
                exportName={`trivon-salary-${p.name.replace(/\s+/g, "-").toLowerCase()}.csv`}
                searchKeys={(r) => `${MONTHS[r.month - 1]} ${r.year} ${r.payment_method}`}
                columns={[
                  {
                    key: "month", header: "Period", sortable: true,
                    value: (r) => r.year * 100 + r.month,
                    render: (r) => `${MONTHS[r.month - 1]} ${r.year}`,
                  },
                  { key: "amount", header: "Net paid", sortable: true, render: (r) => inr(r.amount) },
                  { key: "payment_date", header: "Paid on", render: (r) => fmtDate(r.payment_date) },
                  { key: "payment_method", header: "Method", render: (r) => titleCase(r.payment_method) },
                  { key: "status", header: "Status", render: (r) => <StatusPill status={r.status} /> },
                  { key: "notes", header: "Notes", render: (r) => r.notes || "—" },
                ]}
              />
            )}
          </section>

          {audit.length > 0 && (
            <section className="card px-5 py-5" aria-label="Task activity">
              <h2 className="mb-3 font-display text-base font-bold text-textPrimary">Task activity</h2>
              <AuditTimeline entries={audit} />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
