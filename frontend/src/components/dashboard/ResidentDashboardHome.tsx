"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { 
  Building, 
  Utensils, 
  Wrench, 
  Megaphone, 
  IndianRupee, 
  ArrowUpRight, 
  CheckCircle,
  Clock,
  Calendar,
  AlertTriangle,
  ChevronRight
} from "lucide-react";
import { useResidentById } from "../../hooks/residents/useResidentById";
import { useGetTodayTokens } from "../../hooks/food/useTokens";
import { useGetFoodMenu } from "../../hooks/food/useFoodMenu";
import { useMaintenanceRequests } from "../../hooks/maintenance/useMaintenanceRequests";
import { useInvoices } from "../../hooks/financials/useInvoices";
import { useAuth } from "../../hooks/useAuth";
import LoadingSpinner from "../ui/LoadingSpinner";

export default function ResidentDashboardHome() {
  const { user } = useAuth();
  const todayDate = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  const { data: residentData, isLoading: isResidentLoading } = useResidentById(user?.id || "");
  const profileId = residentData?.profile?.id || "";

  // Fetch financials
  const { invoices, loading: isInvoicesLoading } = useInvoices(
    profileId ? { resident_id: profileId } : undefined
  );
  
  // Calculate total unpaid amount
  const unpaidInvoices = invoices.filter((inv) => inv.status === "unpaid" || inv.status === "partially_paid");
  const totalDues = unpaidInvoices.reduce((acc, inv) => acc + inv.total_amount, 0);

  // Fetch today's meal tokens
  const todayDateStr = new Date().toISOString().split("T")[0];
  const { data: todayTokens, isLoading: isTokensLoading } = useGetTodayTokens(todayDateStr, "all");
  
  // Fetch maintenance complaints
  const { requests, loading: isMaintenanceLoading } = useMaintenanceRequests();
  const myComplaints = requests.filter(
    (r) => r.resident_id === user?.id || r.room === residentData?.room?.room_number
  );
  const activeComplaintsCount = myComplaints.filter(
    (r) => r.status === "open" || r.status === "assigned" || r.status === "in_progress"
  ).length;

  if (isResidentLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-2">
        <LoadingSpinner size="lg" />
        <span className="text-xs font-bold text-textSecondary uppercase tracking-widest animate-pulse">
          Loading Resident Portal...
        </span>
      </div>
    );
  }

  const roomNum = residentData?.room?.room_number || "—";
  const bedNum = residentData?.profile?.bed_number || "—";
  const roomType = residentData?.room?.room_type || "—";

  // Mock Announcements
  const announcements = [
    { id: 1, title: "Sunday Biometric Audit", content: "Please verify your thumbprints with security on Sunday evening between 5 PM and 8 PM.", date: "28-May-2026", type: "critical" },
    { id: 2, title: "Recreation Room Updates", content: "We've added a new Carrom board and refreshed Board games in the lounge room. Enjoy!", date: "25-May-2026", type: "info" }
  ];

  return (
    <div className="space-y-6 md:space-y-8 select-none">
      
      {/* Welcome Banner Card */}
      <div
        className="card relative select-none overflow-hidden bg-[linear-gradient(120deg,#FFFFFF_0%,#E6F7EC_55%,#FFF3E8_125%)] p-6 md:p-8"
      >
        <div 
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage: "radial-gradient(circle at 1px 1px, #86D8A6 1px, transparent 0)",
            backgroundSize: "20px 20px"
          }}
        />

        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 relative z-10">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            {/* Resident Profile Image Pic */}
            {user?.profile_photo ? (
              <img
                src={user.profile_photo}
                alt={user?.name}
                className="h-20 w-20 shrink-0 select-none rounded-2xl border-2 border-white object-cover shadow-card"
              />
            ) : (
              <div className="flex h-20 w-20 shrink-0 select-none items-center justify-center rounded-2xl bg-gradient-to-br from-green2-500 to-accent font-display text-2xl font-bold text-white shadow-card">
                {(user?.name || "R").split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase()}
              </div>
            )}

            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold leading-tight tracking-tight text-textPrimary md:text-3xl">
                Welcome home, {user?.name.split(" ")[0]}
              </h2>
              <p className="max-w-lg text-sm font-medium text-textSecondary md:text-base">
                Hope you have a comfortable stay today.
              </p>
              <div className="pt-1 text-xs font-bold uppercase tracking-wider text-textMuted">
                {todayDate}
              </div>

              {/* Room & Bed details */}
              <div className="flex flex-wrap items-center gap-3 pt-3">
                <div className="flex items-center gap-2 bg-white border border-border rounded-xl text-textPrimary shadow-sm py-1.5 px-3 text-xs font-black uppercase tracking-wider backdrop-blur-sm select-none">
                  <Building size={13} className="stroke-[2.5]" />
                  <span>Room {roomNum}</span>
                </div>
                <div className="flex items-center gap-2 bg-white border border-border rounded-xl text-textPrimary shadow-sm py-1.5 px-3 text-xs font-black uppercase tracking-wider backdrop-blur-sm select-none">
                  <span>Bed {bedNum}</span>
                </div>
                <div className="flex items-center gap-2 bg-white border border-border rounded-xl text-textPrimary shadow-sm py-1.5 px-3 text-xs font-black uppercase tracking-wider backdrop-blur-sm select-none">
                  <span className="opacity-90">{roomType} occupancy</span>
                </div>
              </div>
            </div>
          </div>

          {/* Large display of bed location */}
          <div className="hidden md:flex flex-col items-center shrink-0 pr-4 text-center">
            <div className="flex h-[90px] w-[90px] flex-col items-center justify-center rounded-full border border-green2-100 bg-white shadow-card">
              <span className="font-display text-2xl font-bold text-textPrimary">{roomNum}</span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-textMuted">Bed {bedNum}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Cards Section */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Rent & Financial Dues Card */}
        <div className="bg-white p-5 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)] flex flex-col justify-between hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="block text-[10px] text-textMuted font-bold uppercase tracking-widest leading-none">
                Rent & Dues
              </span>
              <span className="block text-2xl font-black text-textPrimary leading-none mt-1.5">
                ₹{totalDues.toLocaleString("en-IN")}.00
              </span>
              <span className="block text-[10px] text-textSecondary font-bold mt-1">
                {unpaidInvoices.length > 0 
                  ? `${unpaidInvoices.length} pending bill(s)` 
                  : "All settled! No pending dues."}
              </span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-[#FFF6E0] text-[#D97706] flex items-center justify-center shrink-0 border border-[#D97706]/5">
              <IndianRupee size={18} className="stroke-[2.5]" />
            </div>
          </div>
          <div className="pt-5 border-t border-border/50 mt-4 flex items-center justify-between">
            <Link 
              href="/dashboard/financials" 
              className="text-[11px] font-extrabold text-[#FF6B00] uppercase tracking-widest hover:underline flex items-center gap-1 group"
            >
              <span>View Invoices & Pay</span>
              <ChevronRight size={12} className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>

        {/* Today's Food RSVPs Card */}
        <div className="bg-white p-5 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)] flex flex-col justify-between hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="block text-[10px] text-textMuted font-bold uppercase tracking-widest leading-none">
                Meals RSVP Today
              </span>
              <span className="block text-2xl font-black text-primary leading-none mt-1.5">
                {todayTokens ? todayTokens.filter(t => t.status === "pending" || t.status === "claimed").length : 0} / 3 Servings
              </span>
              <span className="block text-[10px] text-textSecondary font-bold mt-1">
                {todayTokens && todayTokens.some(t => t.status === "claimed")
                  ? "Plate claimed and verified"
                  : "Show PIN at dining counter"}
              </span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-[#FFF3E8] text-[#FF6B00] flex items-center justify-center shrink-0 border border-[#FF6B00]/5">
              <Utensils size={18} className="stroke-[2.5]" />
            </div>
          </div>
          <div className="pt-5 border-t border-border/50 mt-4 flex items-center justify-between">
            <Link 
              href="/dashboard/food" 
              className="text-[11px] font-extrabold text-primary uppercase tracking-widest hover:underline flex items-center gap-1 group"
            >
              <span>Manage Dining RSVP</span>
              <ChevronRight size={12} className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>

        {/* Active Complaints Card */}
        <div className="bg-white p-5 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)] flex flex-col justify-between hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="block text-[10px] text-textMuted font-bold uppercase tracking-widest leading-none">
                Maintenance Tickets
              </span>
              <span className="block text-2xl font-black text-[#DC2626] leading-none mt-1.5">
                {activeComplaintsCount} Active
              </span>
              <span className="block text-[10px] text-textSecondary font-bold mt-1">
                Total complaints registered: {myComplaints.length}
              </span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-[#FFEDEF] text-[#DC2626] flex items-center justify-center shrink-0 border border-[#DC2626]/5">
              <Wrench size={18} className="stroke-[2.5]" />
            </div>
          </div>
          <div className="pt-5 border-t border-border/50 mt-4 flex items-center justify-between">
            <Link 
              href="/dashboard/maintenance" 
              className="text-[11px] font-extrabold text-[#DC2626] uppercase tracking-widest hover:underline flex items-center gap-1 group"
            >
              <span>File Room Complaint</span>
              <ChevronRight size={12} className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>

      </div>

      {/* Community Announcement Board & Meal Passes block */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8 items-start">
        
        {/* Left Side: Community announcements board */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white p-6 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)] space-y-4">
            <div>
              <h3 className="font-extrabold text-sm text-textPrimary uppercase tracking-wider flex items-center gap-2">
                <Megaphone size={16} className="text-primary stroke-[2.5]" />
                Co-Living Community Alerts
              </h3>
              <p className="text-[10px] text-textMuted font-bold uppercase tracking-wider mt-0.5">
                Latest updates from property management
              </p>
            </div>

            <div className="space-y-4 pt-2">
              {announcements.map((ann) => (
                <div 
                  key={ann.id} 
                  className={`p-4 rounded-2xl border transition-all ${
                    ann.type === "critical" 
                      ? "bg-[#FFEDEF]/50 border-[#DC2626]/10" 
                      : "bg-[#FFFDFB] border-border/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <h4 className={`text-xs font-extrabold uppercase tracking-wide ${ann.type === "critical" ? "text-[#DC2626]" : "text-textPrimary"}`}>
                      {ann.title}
                    </h4>
                    <span className="text-[9px] text-textMuted font-extrabold uppercase tracking-wider">{ann.date}</span>
                  </div>
                  <p className="text-xs text-textSecondary font-semibold leading-relaxed mt-2">{ann.content}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Side: Quick Action / Guidelines info card */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white p-6 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)] space-y-5">
            <div>
              <h3 className="font-extrabold text-sm text-textPrimary uppercase tracking-wider flex items-center gap-2">
                🏠 Co-Living Guidelines
              </h3>
              <p className="text-[10px] text-textMuted font-bold uppercase tracking-wider mt-0.5">
                Standard resident rules & info
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[#E6F7EC] text-[#16A34A] flex items-center justify-center shrink-0 font-bold text-xs">
                  ✓
                </div>
                <div>
                  <h5 className="text-xs font-bold text-textPrimary">Rent payment cycle</h5>
                  <p className="text-[10px] text-textSecondary font-medium leading-relaxed mt-0.5">
                    Monthly PG rent invoices are generated on 1st of every month and are due by the 5th. Late fee applies post due date.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[#FFF3E8] text-primary flex items-center justify-center shrink-0 font-bold text-xs">
                  ⏰
                </div>
                <div>
                  <h5 className="text-xs font-bold text-textPrimary">Visitors timing</h5>
                  <p className="text-[10px] text-textSecondary font-medium leading-relaxed mt-0.5">
                    Guests are allowed in the lounge and recreation rooms between 10:00 AM and 8:00 PM with security entry logging.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}
