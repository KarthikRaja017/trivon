"use client";

import React, { useEffect, useState } from "react";
import { 
  Users, 
  Building2, 
  IndianRupee, 
  AlertTriangle, 
  CheckCircle, 
  XCircle,
  FileWarning,
  Activity,
  ArrowRight,
  TrendingUp,
  Clock,
  Sparkles,
  CalendarDays,
  Box
} from "lucide-react";

import api from "../../../lib/axios";
import { useAuthStore } from "../../../store/authStore";
import { usePGStore } from "../../../store/pgStore";
import { formatINR } from "../../../lib/utils";
import ResidentDashboardHome from "../../../components/dashboard/ResidentDashboardHome";

interface DashboardData {
  pgName: string;
  metrics: {
    totalResidents: number;
    occupancyRate: number;
    pendingRent: number;
    openComplaints: number;
    totalBeds: number;
    occupiedBeds: number;
  };
  staffDuty: Array<{ name: string; role: string; status: string }>;
  financialSummary: {
    expected: number;
    collected: number;
    pending: number;
    overdue: number;
    collectionRate: number;
  };
  maintenanceQueue: Array<{
    id: string;
    title: string;
    category: string;
    priority: string;
    status: string;
    created_at: string;
  }>;
  recentActivity: Array<{
    id: string;
    title: string;
    description: string;
    type: string;
    created_at: string;
  }>;
  floorOccupancy: Array<{
    floor: number;
    total: number;
    occupied: number;
    percentage: number;
  }>;
  mealSummary: {
    breakfast: { expected: number; served: number };
    lunch: { expected: number; served: number };
    dinner: { expected: number; served: number };
  };
  liveStocks: Array<{
    name: string;
    stock: number;
    unit: string;
    min_stock: number;
    status: string;
  }>;
}

export default function DashboardHome() {
  const { user } = useAuthStore();
  const { currentPG: activePG } = usePGStore();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (user?.role === "resident") return;
    
    const fetchDashboard = async () => {
      try {
        setLoading(true);
        setLoadError(null);
        const res = await api.get('/operations/dashboard-summary', {
          params: { pg_id: activePG?.id || "all" }
        });
        if (res.data.success) {
          setData(res.data.data);
        }
      } catch (err) {
        console.error("Dashboard fetch error:", err);
        setLoadError("We could not load your dashboard summary. Check your connection and try again.");
      } finally {
        setLoading(false);
      }
    };
    
    fetchDashboard();
  }, [activePG, user, reloadKey]);

  if (user?.role === "resident") {
    return <ResidentDashboardHome />;
  }

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse" aria-label="Loading dashboard">
        <div className="h-44 rounded-[24px] bg-orange-100/70" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-[20px] bg-white border border-slate-200" />
          ))}
        </div>
        <div className="h-64 rounded-[24px] bg-white border border-slate-200" />
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center text-center gap-4 bg-white border border-slate-200 rounded-[24px] p-8">
        <div className="w-14 h-14 rounded-full bg-red-50 text-red-500 flex items-center justify-center">
          <AlertTriangle size={26} />
        </div>
        <div>
          <h1 className="text-xl font-black text-slate-900">Dashboard unavailable</h1>
          <p className="text-sm text-slate-600 mt-1 max-w-md">
            {loadError || "No dashboard data was returned for the selected property yet."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          className="bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs uppercase tracking-wider px-5 py-3 rounded-xl"
        >
          Retry
        </button>
      </div>
    );
  }

  const todayDate = new Intl.DateTimeFormat("en-IN", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  }).format(new Date());

  return (
    <div className="space-y-6 md:space-y-8 select-none animate-fadeIn pb-12 bg-[#F8F9FC] min-h-screen">
      
      {/* 1. Vibrant Colorful Welcome Banner with Background Image */}
      <div className="relative overflow-hidden rounded-[24px] p-8 md:p-10 border border-orange-200 shadow-lg shadow-orange-500/10 bg-white">
        {/* Saffron -> teal -> violet brand gradient */}
        <div className="absolute inset-0 bg-gradient-to-br from-orange-500 via-amber-500 to-teal-500"></div>
        <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-violet-500/30 blur-2xl"></div>

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white backdrop-blur-md">
                <CalendarDays size={16} />
              </div>
              <p className="text-xs font-bold uppercase tracking-widest text-white/90">{todayDate}</p>
            </div>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight text-white mb-2">
              Welcome back, {user?.name || "Admin"}
            </h1>
            <p className="text-white/90 text-sm md:text-base font-medium max-w-lg leading-relaxed">
              Here is what's happening at <span className="font-bold text-white">{data.pgName}</span> today. 
              Your portfolio is operating at an <span className="font-black bg-white/20 backdrop-blur-md text-white px-2 py-0.5 rounded-md border border-white/30">{data.metrics.occupancyRate}% occupancy rate</span>.
            </p>
          </div>
          
          <div className="shrink-0 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-5 text-center min-w-[160px] shadow-lg">
            <p className="text-[10px] font-extrabold uppercase tracking-widest text-white/80 mb-2">Active Residents</p>
            <div className="flex items-center justify-center gap-3">
              <Users className="text-white" size={28} />
              <p className="text-4xl font-black text-white">{data.metrics.totalResidents}</p>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Key Metrics Grid - Light Theme */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
        <div className="bg-white rounded-[20px] p-5 shadow-sm border border-border hover:border-primary/30 transition-all duration-300 group cursor-default">
          <div className="flex justify-between items-start mb-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary transition-all duration-300 group-hover:bg-primary group-hover:text-white">
              <Users size={24} className="stroke-[2.5]" />
            </div>
          </div>
          <h4 className="text-2xl font-black text-textPrimary tracking-tight">{data.metrics.totalResidents}</h4>
          <p className="text-xs font-bold text-textMuted mt-1 uppercase tracking-wider">Total Residents</p>
        </div>

        <div className="bg-white rounded-[20px] p-5 shadow-sm border border-border hover:border-success/30 transition-all duration-300 group cursor-default">
          <div className="flex justify-between items-start mb-4">
            <div className="w-12 h-12 rounded-xl bg-success/10 flex items-center justify-center text-success transition-all duration-300 group-hover:bg-success group-hover:text-white">
              <Building2 size={24} className="stroke-[2.5]" />
            </div>
          </div>
          <div className="flex items-end gap-2">
            <h4 className="text-2xl font-black text-textPrimary tracking-tight">{data.metrics.occupancyRate}%</h4>
            <span className="text-sm font-bold text-textMuted mb-0.5">{data.metrics.occupiedBeds}/{data.metrics.totalBeds} Beds</span>
          </div>
          <p className="text-xs font-bold text-textMuted mt-1 uppercase tracking-wider">Occupancy Rate</p>
        </div>

        <div className="bg-white rounded-[20px] p-5 shadow-sm border border-border hover:border-warning/30 transition-all duration-300 group cursor-default">
          <div className="flex justify-between items-start mb-4">
            <div className="w-12 h-12 rounded-xl bg-warning/10 flex items-center justify-center text-warning transition-all duration-300 group-hover:bg-warning group-hover:text-white">
              <IndianRupee size={24} className="stroke-[2.5]" />
            </div>
          </div>
          <h4 className="text-2xl font-black text-textPrimary tracking-tight">{formatINR(data.metrics.pendingRent)}</h4>
          <p className="text-xs font-bold text-textMuted mt-1 uppercase tracking-wider">Pending Rent Dues</p>
        </div>

        <div className="bg-white rounded-[20px] p-5 shadow-sm border border-border hover:border-danger/30 transition-all duration-300 group cursor-default">
          <div className="flex justify-between items-start mb-4">
            <div className="w-12 h-12 rounded-xl bg-danger/10 flex items-center justify-center text-danger transition-all duration-300 group-hover:bg-danger group-hover:text-white">
              <AlertTriangle size={24} className="stroke-[2.5]" />
            </div>
            {data.metrics.openComplaints > 0 && (
              <span className="flex h-3 w-3 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-danger/70 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-danger"></span>
              </span>
            )}
          </div>
          <h4 className="text-2xl font-black text-textPrimary tracking-tight">{data.metrics.openComplaints}</h4>
          <p className="text-xs font-bold text-textMuted mt-1 uppercase tracking-wider">Open Complaints</p>
        </div>
      </div>

      {/* 3. Deep Dive Grid - Light Theme */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8 items-start">
        
        {/* Left Column (Financials & Maintenance) */}
        <div className="lg:col-span-7 flex flex-col gap-6 md:gap-8">
          
          {/* Financial Summary */}
          <div className="bg-white rounded-[24px] border border-border/80 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-border/80 flex items-center justify-between bg-[#F8F9FC]/50">
              <div>
                <h3 className="text-lg font-black text-textPrimary">Financial Pulse</h3>
                <p className="text-xs font-bold text-textMuted uppercase tracking-wider mt-1">Current Billing Cycle</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                <TrendingUp size={18} className="stroke-[2.5]" />
              </div>
            </div>
            <div className="p-6 grid grid-cols-2 md:grid-cols-4 gap-4 divide-x divide-border/60">
              <div className="text-center px-2">
                <p className="text-[10px] font-bold text-textMuted uppercase tracking-widest mb-1.5">Expected</p>
                <p className="text-lg font-black text-textPrimary">{formatINR(data.financialSummary.expected)}</p>
              </div>
              <div className="text-center px-2">
                <p className="text-[10px] font-bold text-textMuted uppercase tracking-widest mb-1.5">Collected</p>
                <p className="text-lg font-black text-success">{formatINR(data.financialSummary.collected)}</p>
              </div>
              <div className="text-center px-2">
                <p className="text-[10px] font-bold text-textMuted uppercase tracking-widest mb-1.5">Pending</p>
                <p className="text-lg font-black text-warning">{formatINR(data.financialSummary.pending - data.financialSummary.overdue)}</p>
              </div>
              <div className="text-center px-2">
                <p className="text-[10px] font-bold text-textMuted uppercase tracking-widest mb-1.5">Overdue</p>
                <p className="text-lg font-black text-danger">{formatINR(data.financialSummary.overdue)}</p>
              </div>
            </div>
            {/* Progress bar */}
            <div className="px-6 pb-6 pt-2 border-t border-border/30">
              <div className="flex justify-between items-center mb-2">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-textMuted">Collection Rate</span>
                <span className="text-xs font-black text-primary">{data.financialSummary.collectionRate}%</span>
              </div>
              <div className="w-full bg-[#F8F9FC] border border-border h-3 rounded-full overflow-hidden flex">
                <div 
                  className="h-full bg-success transition-all duration-1000 ease-out" 
                  style={{ width: `${data.financialSummary.collectionRate}%` }} 
                />
              </div>
            </div>
          </div>

          {/* Maintenance Queue */}
          <div className="bg-white rounded-[24px] border border-border/80 shadow-sm p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-black text-textPrimary">Priority Maintenance</h3>
                <p className="text-xs font-bold text-textMuted uppercase tracking-wider mt-1">Issues requiring attention</p>
              </div>
              <button className="text-[10px] font-extrabold text-primary uppercase tracking-widest hover:bg-primary/10 px-4 py-2 rounded-xl transition-colors">
                View All
              </button>
            </div>
            
            {data.maintenanceQueue.length === 0 ? (
              <div className="py-10 text-center bg-[#F8F9FC] rounded-2xl border border-dashed border-border">
                <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center text-textMuted mx-auto mb-3 shadow-sm border border-border">
                  <CheckCircle size={20} />
                </div>
                <p className="text-sm font-bold text-textSecondary">All caught up!</p>
                <p className="text-[11px] font-semibold text-textMuted mt-1">No open maintenance requests.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {data.maintenanceQueue.map((req, idx) => (
                  <div key={idx} className="flex items-center justify-between p-4 rounded-xl border border-border/80 bg-white hover:border-primary/30 hover:shadow-sm transition-all group">
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        req.priority === 'urgent' ? 'bg-danger/10 text-danger' :
                        req.priority === 'high' ? 'bg-[#FFF8ED] text-[#FF8C42]' : 'bg-[#F8F9FC] text-textSecondary'
                      }`}>
                        <AlertTriangle size={18} />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-textPrimary">{req.title}</h4>
                        <p className="text-[10px] font-bold text-textMuted uppercase tracking-widest mt-1">
                          {new Date(req.created_at).toLocaleDateString()} • {req.category.replace('_', ' ')}
                        </p>
                      </div>
                    </div>
                    <span className="hidden sm:inline-flex px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest bg-[#F8F9FC] border border-border/60 text-textSecondary">
                      {req.status.replace("_", " ")}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live Stocks Inventory */}
          <div className="bg-white rounded-[24px] border border-border/80 shadow-sm p-6 overflow-hidden">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-black text-textPrimary">Live Stocks</h3>
                <p className="text-xs font-bold text-textMuted uppercase tracking-wider mt-1">Inventory monitor</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center text-purple-500">
                <Box size={18} className="stroke-[2.5]" />
              </div>
            </div>

            {data.liveStocks.length === 0 ? (
              <div className="py-6 text-center bg-[#F8F9FC] rounded-xl border border-border/60">
                <p className="text-[11px] font-bold text-textMuted uppercase tracking-widest">No stock records</p>
              </div>
            ) : (
              <div className="space-y-4">
                {data.liveStocks.map((stock, idx) => (
                  <div key={idx} className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-textPrimary">{stock.name}</p>
                      <p className="text-[10px] font-bold text-textMuted uppercase tracking-widest mt-0.5">
                        Min: {stock.min_stock} {stock.unit}
                      </p>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className={`text-sm font-black ${stock.status === 'critical' ? 'text-danger' : stock.status === 'low' ? 'text-warning' : 'text-textPrimary'}`}>
                        {stock.stock} <span className="text-[10px] font-bold text-textMuted uppercase tracking-widest">{stock.unit}</span>
                      </span>
                      {stock.status === 'critical' && (
                        <span className="text-[9px] font-black uppercase tracking-widest text-danger bg-danger/10 px-2 py-0.5 rounded mt-1">
                          Reorder
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column (Staff & Activity) - Light Theme */}
        <div className="lg:col-span-5 flex flex-col gap-6 md:gap-8">
          
          {/* Staff Roster - Converted from dark to light */}
          <div className="bg-white rounded-[24px] border border-border/80 shadow-sm p-6 overflow-hidden relative">
            
            <div className="relative z-10 flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-black text-textPrimary">Live Roster</h3>
                <p className="text-xs font-bold text-textMuted uppercase tracking-wider mt-1">Staff on duty</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center text-accent">
                <Users size={18} className="stroke-[2.5]" />
              </div>
            </div>

            {data.staffDuty.length === 0 ? (
              <div className="py-8 text-center bg-[#F8F9FC] rounded-xl border border-border/60">
                <p className="text-[11px] font-bold text-textMuted uppercase tracking-widest">No staff members configured</p>
              </div>
            ) : (
              <div className="space-y-4 relative z-10">
                {data.staffDuty.map((staff, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 rounded-xl hover:bg-[#F8F9FC] transition-colors border border-transparent hover:border-border/60">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-black text-primary border border-primary/20">
                        {staff.name.substring(0,2).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-textPrimary">{staff.name}</p>
                        <p className="text-[10px] font-bold text-textMuted uppercase tracking-widest mt-0.5">{staff.role}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-full border border-border/60 shadow-sm">
                      <div className={`w-2 h-2 rounded-full ${staff.status === 'present' ? 'bg-success shadow-[0_0_6px_rgba(52,199,89,0.5)]' : 'bg-danger'}`} />
                      <span className="text-[9px] font-black uppercase tracking-widest text-textSecondary">
                        {staff.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Today's Meals Summary */}
          <div className="bg-white rounded-[24px] border border-border/80 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-border/80 flex items-center justify-between bg-[#F8F9FC]/50">
              <div>
                <h3 className="text-lg font-black text-textPrimary">Today's Meals</h3>
                <p className="text-xs font-bold text-textMuted uppercase tracking-wider mt-1">Live service tracker</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-orange-500">
                <Activity size={18} className="stroke-[2.5]" />
              </div>
            </div>
            
            <div className="p-6 grid grid-cols-3 gap-4 divide-x divide-border/60">
              {/* Breakfast */}
              <div className="text-center px-1">
                <p className="text-[10px] font-bold text-textMuted uppercase tracking-widest mb-3">Breakfast</p>
                <div className="flex items-center justify-center gap-1.5 mb-1">
                  <span className="text-xl font-black text-textPrimary">{data.mealSummary.breakfast.served}</span>
                  <span className="text-xs font-bold text-textMuted">/ {data.mealSummary.breakfast.expected}</span>
                </div>
                <div className="w-full bg-[#F8F9FC] border border-border h-1.5 rounded-full overflow-hidden flex mx-auto max-w-[60px]">
                  <div 
                    className="h-full bg-orange-400 transition-all duration-1000" 
                    style={{ width: `${data.mealSummary.breakfast.expected ? (data.mealSummary.breakfast.served / data.mealSummary.breakfast.expected) * 100 : 0}%` }} 
                  />
                </div>
              </div>
              
              {/* Lunch */}
              <div className="text-center px-1">
                <p className="text-[10px] font-bold text-textMuted uppercase tracking-widest mb-3">Lunch</p>
                <div className="flex items-center justify-center gap-1.5 mb-1">
                  <span className="text-xl font-black text-textPrimary">{data.mealSummary.lunch.served}</span>
                  <span className="text-xs font-bold text-textMuted">/ {data.mealSummary.lunch.expected}</span>
                </div>
                <div className="w-full bg-[#F8F9FC] border border-border h-1.5 rounded-full overflow-hidden flex mx-auto max-w-[60px]">
                  <div 
                    className="h-full bg-sky-500 transition-all duration-1000" 
                    style={{ width: `${data.mealSummary.lunch.expected ? (data.mealSummary.lunch.served / data.mealSummary.lunch.expected) * 100 : 0}%` }} 
                  />
                </div>
              </div>

              {/* Dinner */}
              <div className="text-center px-1">
                <p className="text-[10px] font-bold text-textMuted uppercase tracking-widest mb-3">Dinner</p>
                <div className="flex items-center justify-center gap-1.5 mb-1">
                  <span className="text-xl font-black text-textPrimary">{data.mealSummary.dinner.served}</span>
                  <span className="text-xs font-bold text-textMuted">/ {data.mealSummary.dinner.expected}</span>
                </div>
                <div className="w-full bg-[#F8F9FC] border border-border h-1.5 rounded-full overflow-hidden flex mx-auto max-w-[60px]">
                  <div 
                    className="h-full bg-indigo-500 transition-all duration-1000" 
                    style={{ width: `${data.mealSummary.dinner.expected ? (data.mealSummary.dinner.served / data.mealSummary.dinner.expected) * 100 : 0}%` }} 
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Activity Timeline */}
          <div className="bg-white rounded-[24px] border border-border/80 shadow-sm p-6 flex-1 min-h-[300px]">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-black text-textPrimary">Recent Activity</h3>
                <p className="text-xs font-bold text-textMuted uppercase tracking-wider mt-1">System events log</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-sky-50 flex items-center justify-center text-sky-500">
                <Activity size={18} className="stroke-[2.5]" />
              </div>
            </div>
            
            {data.recentActivity.length === 0 ? (
              <div className="py-10 text-center bg-[#F8F9FC] rounded-2xl border border-dashed border-border">
                <Clock size={20} className="text-textMuted mx-auto mb-3" />
                <p className="text-sm font-bold text-textSecondary">Quiet today</p>
                <p className="text-[11px] font-semibold text-textMuted mt-1">No recent activities logged.</p>
              </div>
            ) : (
              <div className="relative border-l-2 border-[#F8F9FC] ml-4 space-y-6 pb-2">
                {data.recentActivity.map((log, idx) => (
                  <div key={idx} className="relative pl-6">
                    <div className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-[#EEF3FF] border-2 border-white flex items-center justify-center shadow-sm">
                      <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                    </div>
                    <p className="text-sm font-bold text-textPrimary">{log.title}</p>
                    <p className="text-xs font-semibold text-textSecondary mt-1 leading-relaxed">{log.description}</p>
                    <p className="text-[9px] font-extrabold text-textMuted uppercase tracking-widest mt-2">
                      {new Date(log.created_at).toLocaleString(undefined, {
                        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                      })}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
