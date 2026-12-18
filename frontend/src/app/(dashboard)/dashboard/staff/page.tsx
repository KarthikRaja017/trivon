"use client";

import React, { useState, useEffect } from "react";
import { Briefcase, Plus, Search, Filter, RefreshCw, UserCheck, Calendar, Receipt, DollarSign, ExternalLink, Trash2 } from "lucide-react";

import { useStaff } from "../../../../hooks/useStaff";
import AddStaffModal from "../../../../components/staff/AddStaffModal";
import RecordSalaryModal from "../../../../components/staff/RecordSalaryModal";
import StaffProfileView from "../../../../components/staff/StaffProfileView";

const formatIndianCurrency = (amount: number): string =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);

const monthsList = [
  "", "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

export default function StaffPage() {
  const {
    staffList,
    allSalaryPayments,
    selectedStaffDetail,
    loading,
    error,
    fetchStaffList,
    fetchAllSalaryPayments,
    fetchStaffDetail,
    addStaff,
    updateStaff,
    deleteStaff,
    toggleAttendance,
    recordSalaryPayment,
    deleteSalaryPayment,
    uploadDocument,
    deleteDocument,
    setSelectedStaffDetail
  } = useStaff();

  // Page level tabs: "roster" or "payroll"
  const [activeTab, setActiveTab] = useState<"roster" | "payroll">("roster");

  // Filters
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Payout filters
  const [payrollMonth, setPayrollMonth] = useState<number>(new Date().getMonth() + 1);
  const [payrollYear, setPayrollYear] = useState<number>(new Date().getFullYear());

  // Modal open states
  const [isAddStaffOpen, setIsAddStaffOpen] = useState(false);
  const [isRecordSalaryOpen, setIsRecordSalaryOpen] = useState(false);

  // Initial data loading
  useEffect(() => {
    fetchStaffList();
    fetchAllSalaryPayments();
  }, [fetchStaffList, fetchAllSalaryPayments]);

  const handleRefresh = () => {
    fetchStaffList({
      search: search || undefined,
      status: statusFilter !== "all" ? statusFilter : undefined,
      role: roleFilter || undefined
    });
    fetchAllSalaryPayments();
  };

  // Trigger search / filters fetch
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      fetchStaffList({
        search: search || undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
        role: roleFilter || undefined
      });
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [search, roleFilter, statusFilter, fetchStaffList]);

  // Statistics calculation
  const totalStaffCount = staffList.length;
  const presentTodayCount = staffList.filter(s => s.shift_status === "Present").length;
  const monthlyPayrollCost = staffList.filter(s => s.status === "active").reduce((sum, s) => sum + s.salary, 0);

  // Current month payouts
  const currentMonthPayouts = allSalaryPayments.filter(
    p => p.month === (new Date().getMonth() + 1) && p.year === new Date().getFullYear()
  );
  const totalDisbursedThisMonth = currentMonthPayouts.reduce((sum, p) => sum + p.amount, 0);
  const pendingPayrollCost = Math.max(0, monthlyPayrollCost - totalDisbursedThisMonth);

  // Handler for Profile Update inside Subview
  const handleProfileUpdate = async (data: any) => {
    if (!selectedStaffDetail) return null;
    const res = await updateStaff(selectedStaffDetail.profile.id, data);
    return res;
  };

  // Handler for Document upload inside Subview
  const handleDocumentUpload = async (file: File, docType: string, notes?: string) => {
    if (!selectedStaffDetail) return null;
    const res = await uploadDocument(selectedStaffDetail.profile.id, file, docType, notes);
    return res;
  };

  // Handler for Document deletion inside Subview
  const handleDocumentDelete = async (docId: string) => {
    if (!selectedStaffDetail) return false;
    const res = await deleteDocument(selectedStaffDetail.profile.id, docId);
    return res;
  };

  // Handler for Recording salary inside Subview
  const handleRecordSalary = async (data: any) => {
    if (!selectedStaffDetail) return null;
    const res = await recordSalaryPayment(selectedStaffDetail.profile.id, data);
    // Also refresh global payroll ledger
    fetchAllSalaryPayments();
    return res;
  };

  // Handler for Deleting salary payment
  const handleDeleteSalaryPayment = async (paymentId: string) => {
    if (!selectedStaffDetail) return false;
    const res = await deleteSalaryPayment(selectedStaffDetail.profile.id, paymentId);
    fetchAllSalaryPayments();
    return res;
  };

  // Global Ledger record salary payment helper
  const handleGlobalRecordSalary = async (staffId: string, data: any) => {
    const res = await recordSalaryPayment(staffId, data);
    fetchAllSalaryPayments();
    return res;
  };

  // Global Ledger delete salary payment helper
  const handleGlobalDeleteSalary = async (paymentId: string) => {
    const payment = allSalaryPayments.find(p => p.id === paymentId);
    if (!payment) return false;
    // We can use the deleteSalaryPayment hook method
    const res = await deleteSalaryPayment(payment.staff_id, paymentId);
    fetchAllSalaryPayments();
    return res;
  };

  // Render Subview if selectedStaffDetail is present
  if (selectedStaffDetail) {
    return (
      <div className="animate-fadeIn p-4 md:p-6 bg-[#F0F4FF] min-h-screen font-sans text-xs">
        <StaffProfileView
          staffDetail={selectedStaffDetail}
          onBack={() => setSelectedStaffDetail(null)}
          onUpdate={handleProfileUpdate}
          onUploadDoc={handleDocumentUpload}
          onDeleteDoc={handleDocumentDelete}
          onRecordSalary={handleRecordSalary}
          onDeleteSalary={handleDeleteSalaryPayment}
        />
      </div>
    );
  }

  // Filtered salary payments for the global payroll ledger tab
  const filteredSalaryPayments = allSalaryPayments.filter(p => {
    if (payrollMonth && p.month !== payrollMonth) return false;
    if (payrollYear && p.year !== payrollYear) return false;
    return true;
  });

  return (
    <div className="space-y-6 animate-fadeIn font-sans text-xs select-none p-4 md:p-6">
      
      {/* Header Banner */}
      <div className="flex justify-between items-start">
        <div className="space-y-1">
          <span className="text-[10px] font-extrabold text-accent uppercase tracking-widest leading-none">
            Roster & Payroll
          </span>
          <h1 className="font-extrabold text-2xl text-textPrimary uppercase tracking-tight">
            Staff Management
          </h1>
          <p className="text-textSecondary font-semibold">
            Manage daily attendance, monthly payroll disbursements, contracts, and employee profiles.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={handleRefresh}
            className="p-2.5 bg-white border border-border/80 hover:bg-hoverBg text-textSecondary rounded-xl transition-colors outline-none"
            title="Refresh Data"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          </button>
          
          {activeTab === "roster" ? (
            <button
              onClick={() => setIsAddStaffOpen(true)}
              className="flex items-center gap-1.5 bg-primary hover:bg-primary/95 text-white px-4 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors shadow-sm outline-none"
            >
              <Plus size={14} /> Add Employee
            </button>
          ) : (
            <button
              onClick={() => setIsRecordSalaryOpen(true)}
              className="flex items-center gap-1.5 bg-accent hover:bg-accent/95 text-white px-4 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors shadow-sm outline-none"
            >
              <Plus size={14} /> Record Salary Payout
            </button>
          )}
        </div>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        
        {/* KPI 1 */}
        <div className="bg-white rounded-2xl border border-border/80 shadow-sm p-4 flex items-center gap-4">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl shrink-0 bg-primary/10 text-primary">
            <Briefcase size={18} className="stroke-[2.5]" />
          </div>
          <div>
            <p className="text-[9px] font-extrabold text-textMuted uppercase tracking-widest mb-0.5">Total Roster</p>
            <h3 className="text-xl font-black text-textPrimary leading-none">{totalStaffCount} Members</h3>
            <p className="text-[9px] font-bold text-textMuted uppercase tracking-wider mt-1">Property staff directory</p>
          </div>
        </div>

        {/* KPI 2 */}
        <div className="bg-white rounded-2xl border border-border/80 shadow-sm p-4 flex items-center gap-4">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl shrink-0 bg-success/10 text-success">
            <UserCheck size={18} className="stroke-[2.5]" />
          </div>
          <div>
            <p className="text-[9px] font-extrabold text-textMuted uppercase tracking-widest mb-0.5">Daily Attendance</p>
            <h3 className="text-xl font-black text-textPrimary leading-none">{presentTodayCount} / {totalStaffCount} Present</h3>
            <p className="text-[9px] font-bold text-success uppercase tracking-wider mt-1">
              {totalStaffCount > 0 ? Math.round((presentTodayCount / totalStaffCount) * 100) : 0}% Shift Present rate
            </p>
          </div>
        </div>

        {/* KPI 3 */}
        <div className="bg-white rounded-2xl border border-border/80 shadow-sm p-4 flex items-center gap-4">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl shrink-0 bg-[#FFF8ED] text-warning">
            <DollarSign size={18} className="stroke-[2.5]" />
          </div>
          <div>
            <p className="text-[9px] font-extrabold text-textMuted uppercase tracking-widest mb-0.5">Payroll overhead</p>
            <h3 className="text-xl font-black text-textPrimary leading-none">{formatIndianCurrency(monthlyPayrollCost)}</h3>
            <p className="text-[9px] font-bold text-textMuted uppercase tracking-wider mt-1">Total monthly salaries</p>
          </div>
        </div>

        {/* KPI 4 */}
        <div className="bg-white rounded-2xl border border-border/80 shadow-sm p-4 flex items-center gap-4">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl shrink-0 bg-accent/10 text-accent">
            <Receipt size={18} className="stroke-[2.5]" />
          </div>
          <div>
            <p className="text-[9px] font-extrabold text-textMuted uppercase tracking-widest mb-0.5">Salary Payout Pending</p>
            <h3 className="text-xl font-black text-textPrimary leading-none">{formatIndianCurrency(pendingPayrollCost)}</h3>
            <p className={`text-[9px] font-bold uppercase tracking-wider mt-1 ${pendingPayrollCost === 0 ? "text-success" : "text-accent"}`}>
              {pendingPayrollCost === 0 ? "✓ Month fully paid" : "Pending payouts"}
            </p>
          </div>
        </div>
      </div>

      {/* Main Tab Controls */}
      <div className="flex border-b border-border/80 text-xs font-bold uppercase tracking-wider">
        <button
          onClick={() => setActiveTab("roster")}
          className={`flex items-center gap-1.5 px-5 py-3 border-b-2 transition-colors outline-none ${
            activeTab === "roster" ? "border-primary text-primary" : "border-transparent text-textSecondary hover:text-textPrimary"
          }`}
        >
          <Briefcase size={14} /> Employee Roster & Shifts
        </button>
        <button
          onClick={() => setActiveTab("payroll")}
          className={`flex items-center gap-1.5 px-5 py-3 border-b-2 transition-colors outline-none ${
            activeTab === "payroll" ? "border-primary text-primary" : "border-transparent text-textSecondary hover:text-textPrimary"
          }`}
        >
          <Receipt size={14} /> Payroll & Salary Ledger
        </button>
      </div>

      {/* Roster & Attendance tab view */}
      {activeTab === "roster" && (
        <div className="space-y-4">
          
          {/* Search and Filters */}
          <div className="bg-white rounded-2xl border border-border shadow-sm p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="relative w-full md:max-w-xs">
              <Search className="absolute left-3 top-3 text-textMuted" size={14} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search staff by name or phone..."
                className="w-full bg-inputBg border border-border/75 pl-9 pr-4 py-2.5 rounded-xl font-semibold outline-none focus:border-primary transition-colors text-xs text-textPrimary"
              />
            </div>

            <div className="flex w-full md:w-auto gap-3 items-center justify-end">
              <div className="flex items-center gap-1.5 text-textSecondary font-bold">
                <Filter size={12} className="text-textMuted" />
                <span className="uppercase text-[9px] tracking-wider">Role</span>
              </div>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="bg-inputBg border border-border/80 px-3 py-2 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary text-xs"
              >
                <option value="">All Roles</option>
                <option value="housekeeping">Housekeeping</option>
                <option value="chef">Chef / Cook</option>
                <option value="security">Security Guard</option>
                <option value="manager">Property Manager</option>
                <option value="maintenance">Electrician / Plumber</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-inputBg border border-border/80 px-3 py-2 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary text-xs"
              >
                <option value="all">All Status</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
              </select>
            </div>
          </div>

          {/* Roster Table */}
          <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
            {error && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-red-50 border border-red-200 p-4 rounded-xl m-4">
                <p className="text-xs font-bold text-red-700">{error}</p>
                <button type="button" onClick={handleRefresh}
                  className="shrink-0 bg-red-500 hover:bg-red-600 text-white font-bold text-xs uppercase tracking-wider px-4 py-2.5 rounded-xl">
                  Retry
                </button>
              </div>
            )}

            {loading && staffList.length === 0 ? (
              <div className="p-4 space-y-3 animate-pulse" aria-label="Loading staff">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-14 rounded-xl bg-slate-100" />
                ))}
              </div>
            ) : staffList.length === 0 ? (
              <div className="py-12 text-center text-textMuted font-bold">
                No employees found. Add your first employee to build the roster.
              </div>
            ) : (
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F8F9FC] border-b border-border/70 text-[9px] font-extrabold uppercase text-textMuted tracking-widest">
                      <th className="py-3 px-4">Employee Details</th>
                      <th className="py-3 px-4">Role Title</th>
                      <th className="py-3 px-4">Contact Phone</th>
                      <th className="py-3 px-4">Salary / mo</th>
                      <th className="py-3 px-4">Shift Status</th>
                      <th className="py-3 px-4 text-center">Daily Shift Toggle</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {staffList.map((s) => (
                      <tr key={s.id} className="hover:bg-[#F8F9FC]/60 transition-colors font-semibold text-textSecondary">
                        
                        {/* Name with initials / Avatar */}
                        <td className="py-3 px-4 flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-extrabold text-xs shrink-0 overflow-hidden">
                            {s.profile_photo ? (
                              <img
                                src={`${process.env.NEXT_PUBLIC_API_URL?.replace("/api", "") || "http://localhost:5001"}${s.profile_photo}`}
                                alt={s.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              s.name.charAt(0)
                            )}
                          </div>
                          <div>
                            <p className="text-textPrimary font-extrabold text-xs">{s.name}</p>
                            <p className="text-[9px] text-textMuted mt-0.5">Joined {new Date(s.joining_date).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}</p>
                          </div>
                        </td>

                        <td className="py-3 px-4 uppercase text-[10px] tracking-wide text-textPrimary">
                          {s.role_title}
                        </td>

                        <td className="py-3 px-4 text-xs font-semibold">
                          {s.phone}
                        </td>

                        <td className="py-3 px-4 font-black text-textPrimary">
                          {formatIndianCurrency(s.salary)}
                        </td>

                        <td className="py-3 px-4">
                          <span
                            className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-widest select-none ${
                              s.shift_status === "Present"
                                ? "bg-[#EDFDF3] text-[#34C759]"
                                : "bg-[#FFF1F0] text-[#FF3B30]"
                            }`}
                          >
                            {s.shift_status}
                          </span>
                        </td>

                        {/* Daily Shift Toggle */}
                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={() => toggleAttendance(s.id)}
                            className={`inline-flex items-center gap-1 py-1 px-2.5 rounded-lg border text-[9px] font-bold uppercase tracking-wider transition-colors outline-none ${
                              s.shift_status === "Present"
                                ? "bg-[#FFF1F0] border-danger/10 text-danger hover:bg-danger/8"
                                : "bg-[#EDFDF3] border-success/10 text-success hover:bg-success/8"
                            }`}
                          >
                            {s.shift_status === "Present" ? "Mark Absent" : "Mark Present"}
                          </button>
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-4 text-right">
                          <div className="flex justify-end gap-1.5">
                            <button
                              onClick={() => fetchStaffDetail(s.id)}
                              className="px-2.5 py-1.5 border border-border hover:bg-hoverBg text-primary rounded-xl font-bold uppercase tracking-wider transition-colors"
                            >
                              View Profile
                            </button>
                            <button
                              onClick={async () => {
                                if (confirm(`Are you sure you want to offboard/delete ${s.name}?`)) {
                                  await deleteStaff(s.id);
                                }
                              }}
                              className="p-1.5 border border-border hover:bg-[#FFF1F0] text-danger rounded-xl transition-colors"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Payroll Ledger Tab View */}
      {activeTab === "payroll" && (
        <div className="space-y-4">
          
          {/* Payroll Filters */}
          <div className="bg-white rounded-2xl border border-border shadow-sm p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="text-primary" size={16} />
              <h4 className="font-extrabold text-[10px] text-textMuted uppercase tracking-widest">
                Payroll Period Selection
              </h4>
            </div>

            <div className="flex gap-3">
              <select
                value={payrollMonth}
                onChange={(e) => setPayrollMonth(Number(e.target.value))}
                className="bg-inputBg border border-border/80 px-3 py-2 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary text-xs"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    {monthsList[m]}
                  </option>
                ))}
              </select>

              <select
                value={payrollYear}
                onChange={(e) => setPayrollYear(Number(e.target.value))}
                className="bg-inputBg border border-border/80 px-3 py-2 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary text-xs"
              >
                <option value={new Date().getFullYear()}>{new Date().getFullYear()}</option>
                <option value={new Date().getFullYear() - 1}>{new Date().getFullYear() - 1}</option>
              </select>
            </div>
          </div>

          {/* Salary Payments Ledger Table */}
          <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
            {filteredSalaryPayments.length === 0 ? (
              <div className="py-12 text-center text-textMuted font-bold">
                No salary disbursements logged for {monthsList[payrollMonth]} {payrollYear}.
              </div>
            ) : (
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F8F9FC] border-b border-border/70 text-[9px] font-extrabold uppercase text-textMuted tracking-widest">
                      <th className="py-3 px-4">Employee Name</th>
                      <th className="py-3 px-4">Role Title</th>
                      <th className="py-3 px-4">Disbursement Cycle</th>
                      <th className="py-3 px-4">Date Paid</th>
                      <th className="py-3 px-4">Method & Ref</th>
                      <th className="py-3 px-4 font-black">Amount Disbursed</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {filteredSalaryPayments.map((p) => (
                      <tr key={p.id} className="hover:bg-[#F8F9FC]/60 transition-colors font-semibold text-textSecondary">
                        
                        <td className="py-3.5 px-4 text-textPrimary font-extrabold">
                          {p.staff_name}
                        </td>

                        <td className="py-3.5 px-4 uppercase text-[10px] tracking-wide text-textPrimary">
                          {p.staff_role}
                        </td>

                        <td className="py-3.5 px-4 font-extrabold text-textPrimary">
                          {monthsList[p.month]} {p.year}
                        </td>

                        <td className="py-3.5 px-4 text-[10px] text-textMuted">
                          {new Date(p.payment_date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                        </td>

                        <td className="py-3.5 px-4">
                          <span className="inline-flex px-2 py-0.5 rounded bg-primary/8 text-primary uppercase text-[8px] font-extrabold tracking-wider mr-1.5">
                            {p.payment_method}
                          </span>
                          <span className="text-[10px] text-textMuted font-mono">{p.transaction_reference || "—"}</span>
                        </td>

                        <td className="py-3.5 px-4 font-black text-textPrimary text-xs">
                          {formatIndianCurrency(p.amount)}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <button
                            onClick={async () => {
                              if (confirm("Are you sure you want to delete this payroll payout log? This will also remove the recorded cost from property financials.")) {
                                await handleGlobalDeleteSalary(p.id);
                              }
                            }}
                            className="p-1.5 border border-border hover:bg-[#FFF1F0] text-danger rounded-xl transition-colors"
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modals */}
      <AddStaffModal
        isOpen={isAddStaffOpen}
        onClose={() => setIsAddStaffOpen(false)}
        onAdd={addStaff}
      />

      <RecordSalaryModal
        isOpen={isRecordSalaryOpen}
        onClose={() => setIsRecordSalaryOpen(false)}
        staffList={staffList}
        onRecord={handleGlobalRecordSalary}
      />
    </div>
  );
}
