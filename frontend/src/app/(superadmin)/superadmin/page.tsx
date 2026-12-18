"use client";

import React, { useEffect, useState } from "react";
import api from "../../../lib/axios";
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

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await api.get("/superadmin/dashboard-stats");
        if (res.data.success) {
          setStats(res.data.data);
        }
      } catch (err) {
        console.error("Failed to fetch super admin stats", err);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-indigo-500" />
      </div>
    );
  }

  return (
    <div className="animate-fadeIn space-y-8">
      <div>
        <h1 className="text-3xl font-black text-textPrimary tracking-tight mb-2">Platform Overview</h1>
        <p className="text-textSecondary font-medium">Monitor Trivon SaaS metrics and growth.</p>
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
          <p className="text-4xl font-black text-textPrimary">-</p>
        </div>
      </div>
    </div>
  );
}
