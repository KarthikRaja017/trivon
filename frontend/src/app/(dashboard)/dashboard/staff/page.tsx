"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarCheck, ClipboardList, IndianRupee, Plus, UserCheck, Users,
} from "lucide-react";
import api from "../../../../lib/axios";
import { inr } from "../../../../lib/format";
import { useAuthStore } from "../../../../store/authStore";
import { PageHeader, ErrorState } from "../../../../components/ui/primitives";
import { KpiStrip, Tabs, Breadcrumbs } from "../../../../components/ui/industrial";
import {
  AttendanceTab, DirectoryTab, LeaveTab, PayrollTab, TasksTab,
} from "../../../../components/staff/StaffTabs";
import {
  errMsg, type StaffLeave, type StaffMember, type StaffTask,
} from "../../../../components/staff/types";

export default function StaffPage() {
  const user = useAuthStore((s) => s.user);
  const isOwner = user?.role === "owner";
  const [tab, setTab] = useState("directory");
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [tasks, setTasks] = useState<StaffTask[]>([]);
  const [leaves, setLeaves] = useState<StaffLeave[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [staffRes, taskRes, leaveRes] = await Promise.all([
        api.get("/staff"),
        api.get("/staff/tasks"),
        api.get("/staff/leave"),
      ]);
      setStaff(staffRes.data.data ?? []);
      setTasks(taskRes.data.data ?? []);
      setLeaves(leaveRes.data.data ?? []);
    } catch (e) {
      setError(errMsg(e, "Could not load staff. Is the backend running on port 5001?"));
    } finally {
      setLoading(false);
    }
  }, []);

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

  const active = staff.filter((s) => s.status === "active");
  const presentToday = active.filter((s) => s.shift_status === "Present").length;
  const payrollTotal = active.reduce((sum, s) => sum + (s.salary ?? 0), 0);
  const openTasks = tasks.filter((t) => !["verified"].includes(t.status)).length;
  const pendingLeave = leaves.filter((l) => l.status === "pending").length;

  return (
    <div>
      <Breadcrumbs items={[{ label: "Dashboard", href: "/dashboard" }, { label: "Staff" }]} />
      <PageHeader
        eyebrow="Team operations"
        title="Staff"
        subtitle="Directory, daily attendance, tasks with photo proof, payroll and leave — in one register."
        illustration="staff"
        actions={isOwner ? (
          <Link href="/dashboard/staff/new" className="btn-primary">
            <Plus size={16} aria-hidden /> Add staff
          </Link>
        ) : undefined}
      />

      {notice && (
        <p className="mb-4 rounded-xl bg-primary-50 px-4 py-2.5 text-sm font-medium text-primary-700" role="status">{notice}</p>
      )}

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          <KpiStrip kpis={[
            {
              label: "Active staff", value: active.length,
              sub: `${staff.length} total on record`,
              icon: <Users size={16} className="text-primary-600" aria-hidden />,
            },
            {
              label: "Present today", value: `${presentToday}/${active.length}`,
              sub: "From today's register / shift status",
              icon: <UserCheck size={16} className="text-green2-600" aria-hidden />,
            },
            {
              label: "Open tasks", value: openTasks,
              sub: `${tasks.filter((t) => t.status === "proof_submitted").length} awaiting verification`,
              icon: <ClipboardList size={16} className="text-blue2-600" aria-hidden />,
            },
            {
              label: isOwner ? "Monthly payroll (gross)" : "Leave pending",
              value: isOwner ? inr(payrollTotal) : pendingLeave,
              sub: isOwner ? `${pendingLeave} leave request(s) pending` : "Awaiting owner decision",
              icon: isOwner
                ? <IndianRupee size={16} className="text-accent-600" aria-hidden />
                : <CalendarCheck size={16} className="text-accent-600" aria-hidden />,
            },
          ]} />

          <Tabs active={tab} onChange={setTab} tabs={[
            { key: "directory", label: "Directory", count: staff.length },
            { key: "attendance", label: "Attendance" },
            { key: "tasks", label: "Tasks", count: openTasks },
            { key: "payroll", label: "Payroll" },
            { key: "leave", label: "Leave", count: pendingLeave },
          ]} />

          {loading ? (
            <div className="card p-5" aria-busy="true">
              {[1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton mb-3 h-5 w-full" />)}
            </div>
          ) : tab === "directory" ? (
            <DirectoryTab staff={staff} isOwner={isOwner} />
          ) : tab === "attendance" ? (
            <AttendanceTab staff={staff} act={act} />
          ) : tab === "tasks" ? (
            <TasksTab staff={staff} tasks={tasks} act={act} />
          ) : tab === "payroll" ? (
            <PayrollTab isOwner={isOwner} act={act} />
          ) : (
            <LeaveTab staff={staff} leaves={leaves} isOwner={isOwner} act={act} />
          )}
        </>
      )}
    </div>
  );
}
