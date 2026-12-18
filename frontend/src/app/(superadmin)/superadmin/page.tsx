"use client";

import React, { useEffect, useState } from "react";
import api from "../../../lib/axios";
import Link from "next/link";
import { Users, Building2, Ticket, TrendingUp } from "lucide-react";

interface DashboardStats {
  total_owners: number;
  total_pgs: number;
  pending_pgs: number;
  total_residents: number;
}

export default function SuperAdminDashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchStats = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await api.get("/superadmin/dashboard-stats");
      if (res.data.success) {
        setStats(res.data.data);
      } else {
        setLoadError("Platform stats were not returned. Please retry.");
      }
    } catch (err) {
      console.error("Failed to fetch super admin stats", err);
      setLoadError("Platform stats could not be loaded. Please retry.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="space-y-8 animate-pulse" aria-label="Loading platform overview">
        <div className="h-16 w-72 rounded-2xl bg-white border border-slate-200" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-40 rounded-2xl bg-white border border-slate-200" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fadeIn space-y-8">
      <div>
        <h1 className="text-3xl font-black text-textPrimary tracking-tight mb-2">Platform Overview</h1>
        <p className="text-textSecondary font-medium">Monitor Trivon SaaS metrics and growth.</p>
      </div>

      {loadError && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-red-50 border border-red-200 rounded-2xl">
          <p className="text-xs font-bold text-red-700">{loadError}</p>
          <button type="button" onClick={fetchStats}
            className="shrink-0 bg-red-500 hover:bg-red-600 text-white font-bold text-xs uppercase tracking-wider px-4 py-2.5 rounded-xl">
            Retry
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <Link href="/superadmin/owners" className="bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs uppercase tracking-wider px-5 py-3 rounded-xl">
          Manage Owners
        </Link>
        <Link href="/superadmin/properties" className="bg-white border border-slate-200 hover:border-orange-300 text-slate-700 font-bold text-xs uppercase tracking-wider px-5 py-3 rounded-xl">
          Review Property Approvals{stats?.pending_pgs ? ` (${stats.pending_pgs} pending)` : ""}
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Metric 1 */}
        <div className="bg-white border border-border/80 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center text-primary">
              <Users size={24} className="stroke-[2.5]" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-success bg-success/10 px-2 py-1 rounded">Active</span>
          </div>
          <p className="text-xs font-bold text-textSecondary uppercase tracking-widest mb-1">Total Owners</p>
          <p className="text-4xl font-black text-textPrimary">{stats?.total_owners || 0}</p>
        </div>

        {/* Metric 2 */}
        <div className="bg-white border border-border/80 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-sky-500/10 rounded-xl flex items-center justify-center text-sky-500">
              <Building2 size={24} className="stroke-[2.5]" />
            </div>
          </div>
          <p className="text-xs font-bold text-textSecondary uppercase tracking-widest mb-1">Total Properties</p>
          <div className="flex items-end gap-3">
            <p className="text-4xl font-black text-textPrimary">{stats?.total_pgs || 0}</p>
            {stats?.pending_pgs ? (
              <p className="text-xs font-bold text-error mb-1">({stats.pending_pgs} Pending)</p>
            ) : null}
          </div>
        </div>

        {/* Metric 3 */}
        <div className="bg-white border border-border/80 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-emerald-500/10 rounded-xl flex items-center justify-center text-emerald-500">
              <TrendingUp size={24} className="stroke-[2.5]" />
            </div>
          </div>
          <p className="text-xs font-bold text-textSecondary uppercase tracking-widest mb-1">Total Residents</p>
          <p className="text-4xl font-black text-textPrimary">{stats?.total_residents || 0}</p>
        </div>

        {/* Metric 4 */}
        <div className="bg-white border border-border/80 rounded-2xl p-6 shadow-sm opacity-50">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-purple-500/10 rounded-xl flex items-center justify-center text-purple-500">
              <Ticket size={24} className="stroke-[2.5]" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-textMuted bg-gray-100 px-2 py-1 rounded">Soon</span>
          </div>
          <p className="text-xs font-bold text-textSecondary uppercase tracking-widest mb-1">Active Subscriptions</p>
          <p className="text-sm font-bold text-textMuted">Not live yet — connect Razorpay subscriptions to track plans here.</p>
        </div>
      </div>
    </div>
  );
}
