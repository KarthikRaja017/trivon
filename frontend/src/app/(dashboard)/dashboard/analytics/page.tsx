"use client";

import React, { useState, useEffect } from "react";
import { formatINR } from "../../../../lib/utils";
import { 
  Building2, 
  Activity,
  Wallet,
  BedDouble,
  Wrench,
  PieChart as PieChartIcon,
  BarChart as BarChartIcon
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from "recharts";
import api from "../../../../lib/axios";
import { usePG } from "../../../../hooks/usePG";

interface AnalyticsMetrics {
  totalRooms: number;
  totalBeds: number;
  occupiedBeds: number;
  occupancyRate: number;
  maintenanceRooms: number;
  totalResidents: number;
  totalRevenue: number;
}

interface AnalyticsData {
  metrics: AnalyticsMetrics;
  chartData: any[];
  expensesBreakdown: any[];
  occupancyByRoomType: any[];
  rentStatus: any[];
  maintenanceStatus: any[];
}

const COLORS = ['#4F7CFF', '#34C759', '#FFB800', '#FF3B30', '#FF8C42', '#8B5CF6', '#EC4899'];

const EmptyChartMessage = ({ message }: { message: string }) => (
  <div className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-textMuted bg-gray-50/50 rounded-xl z-10">
    {message}
  </div>
);

export default function AnalyticsPage() {
  const { properties } = usePG();
  const [selectedPG, setSelectedPG] = useState<string>("all");
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  
  const [data, setData] = useState<AnalyticsData>({
    metrics: {
      totalRooms: 0,
      totalBeds: 0,
      occupiedBeds: 0,
      occupancyRate: 0,
      maintenanceRooms: 0,
      totalResidents: 0,
      totalRevenue: 0,
    },
    chartData: [],
    expensesBreakdown: [],
    occupancyByRoomType: [],
    rentStatus: [],
    maintenanceStatus: []
  });

  const fetchAnalytics = async (pgId: string) => {
    try {
      setLoading(true);
      setLoadError(null);
      const res = await api.get(`/analytics`, { params: { pg_id: pgId } });
      if (res.data.success) {
        setData(res.data.data);
      }
    } catch (err) {
      console.error("Failed to fetch analytics:", err);
      setLoadError("Analytics could not be loaded. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics(selectedPG);
  }, [selectedPG]);

  return (
    <div className="space-y-6 md:space-y-8 select-none max-w-7xl mx-auto animate-fadeIn pb-12">
      {/* Header & Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-textPrimary tracking-tight">
            Analytics & Reports
          </h1>
          <p className="text-sm text-textSecondary font-medium mt-1">
            Occupancy, revenue and P&amp;L insights across your co-living portfolio.
          </p>
        </div>

        <button
          type="button"
          disabled={loading || data.chartData.length === 0}
          onClick={() => {
            const rows = data.chartData as Record<string, unknown>[];
            const headers = Object.keys(rows[0] || {});
            const csv = [headers.join(","), ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? "")).join(","))].join("\n");
            const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
            const link = document.createElement("a");
            link.href = url;
            link.download = "trivon-analytics.csv";
            link.click();
            URL.revokeObjectURL(url);
          }}
          className="shrink-0 bg-orange-500 hover:bg-orange-600 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-xs uppercase tracking-wider px-5 py-3 rounded-xl"
          title={data.chartData.length === 0 ? "No chart data to export yet" : "Download chart data as CSV"}
        >
          Export CSV
        </button>

        <div className="w-full md:w-64 shrink-0">
          <label className="text-[10px] font-bold text-textMuted uppercase tracking-widest mb-1.5 block">
            Filter by Property
          </label>
          <div className="relative">
            <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" size={16} />
            <select
              value={selectedPG}
              onChange={(e) => setSelectedPG(e.target.value)}
              className="w-full bg-white border border-border/80 pl-10 pr-4 py-2.5 rounded-xl text-sm font-semibold text-textPrimary outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all cursor-pointer appearance-none shadow-sm"
            >
              <option value="all">All Properties (Portfolio)</option>
              {properties.map((pg) => (
                <option key={pg.id} value={pg.id}>
                  {pg.name}
                </option>
              ))}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
              <svg width="10" height="6" viewBox="0 0 10 6" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M1 1L5 5L9 1" stroke="#94A3B8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
          </div>
        </div>
      </div>

      {loadError && !loading && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-red-50 border border-red-200 rounded-2xl">
          <p className="text-xs font-bold text-red-700">{loadError}</p>
          <button type="button" onClick={() => fetchAnalytics(selectedPG)}
            className="shrink-0 bg-red-500 hover:bg-red-600 text-white font-bold text-xs uppercase tracking-wider px-4 py-2.5 rounded-xl">
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-6 animate-pulse" aria-label="Loading analytics">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200" />
            ))}
          </div>
          <div className="h-80 rounded-2xl bg-white border border-slate-200" />
        </div>
      ) : (
        <div className="space-y-6 md:space-y-8">
          {/* Key Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-border shadow-sm flex items-center gap-4 transition-transform hover:-translate-y-0.5">
              <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Activity size={24} className="stroke-[2.5]" />
              </div>
              <div>
                <p className="text-[10px] font-extrabold text-textMuted uppercase tracking-widest mb-1">Occupancy Rate</p>
                <div className="flex items-baseline gap-2">
                  <h3 className="font-black text-2xl text-textPrimary">{data.metrics.occupancyRate}%</h3>
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-border shadow-sm flex items-center gap-4 transition-transform hover:-translate-y-0.5">
              <div className="w-12 h-12 rounded-xl bg-success/10 text-success flex items-center justify-center shrink-0">
                <Wallet size={24} className="stroke-[2.5]" />
              </div>
              <div>
                <p className="text-[10px] font-extrabold text-textMuted uppercase tracking-widest mb-1">Total Revenue</p>
                <h3 className="font-black text-2xl text-textPrimary">{formatINR(data.metrics.totalRevenue)}</h3>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-border shadow-sm flex items-center gap-4 transition-transform hover:-translate-y-0.5">
              <div className="w-12 h-12 rounded-xl bg-accent/10 text-accent flex items-center justify-center shrink-0">
                <BedDouble size={24} className="stroke-[2.5]" />
              </div>
              <div>
                <p className="text-[10px] font-extrabold text-textMuted uppercase tracking-widest mb-1">Beds (Occ / Tot)</p>
                <h3 className="font-black text-2xl text-textPrimary">
                  {data.metrics.occupiedBeds} <span className="text-lg text-textMuted font-bold">/ {data.metrics.totalBeds}</span>
                </h3>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-border shadow-sm flex items-center gap-4 transition-transform hover:-translate-y-0.5">
              <div className="w-12 h-12 rounded-xl bg-danger/10 text-danger flex items-center justify-center shrink-0">
                <Wrench size={24} className="stroke-[2.5]" />
              </div>
              <div>
                <p className="text-[10px] font-extrabold text-textMuted uppercase tracking-widest mb-1">Under Maint.</p>
                <h3 className="font-black text-2xl text-textPrimary">{data.metrics.maintenanceRooms} Rooms</h3>
              </div>
            </div>
          </div>

          {/* Primary Trend Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-2xl border border-border shadow-sm space-y-4 relative">
              <div>
                <h3 className="font-extrabold text-textPrimary text-lg tracking-tight">Revenue vs Overhead</h3>
                <p className="text-xs font-semibold text-textSecondary">6 Month historical trends</p>
              </div>
              <div className="h-72 w-full mt-4 relative">
                {data.chartData.every(d => d.Revenue === 0 && d.Overhead === 0) && (
                  <EmptyChartMessage message="No financial data for the last 6 months" />
                )}
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 11, fontWeight: 600 }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 11, fontWeight: 600 }} tickFormatter={(val) => `₹${val / 1000}k`} />
                    <Tooltip cursor={{ fill: '#F8FAFC' }} contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} labelStyle={{ color: '#0F172A', fontWeight: 800, marginBottom: '4px' }} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12, fontWeight: 600, color: '#64748B', paddingTop: '20px' }} />
                    <Bar dataKey="Revenue" fill="#4F7CFF" radius={[4, 4, 0, 0]} maxBarSize={40} />
                    <Bar dataKey="Overhead" fill="#FF3B30" radius={[4, 4, 0, 0]} maxBarSize={40} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-border shadow-sm space-y-4 relative">
              <div>
                <h3 className="font-extrabold text-textPrimary text-lg tracking-tight">Net Profit Growth</h3>
                <p className="text-xs font-semibold text-textSecondary">EBITDA margin momentum</p>
              </div>
              <div className="h-72 w-full mt-4 relative">
                {data.chartData.every(d => d.Profit === 0) && (
                  <EmptyChartMessage message="No profit data available yet" />
                )}
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 11, fontWeight: 600 }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 11, fontWeight: 600 }} tickFormatter={(val) => `₹${val / 1000}k`} />
                    <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} labelStyle={{ color: '#0F172A', fontWeight: 800, marginBottom: '4px' }} />
                    <Line type="monotone" dataKey="Profit" stroke="#34C759" strokeWidth={3} dot={{ fill: "#34C759", strokeWidth: 2, r: 4 }} activeDot={{ r: 6, fill: "#34C759", stroke: "#FFF", strokeWidth: 2 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Secondary Breakdowns Row 1 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-2xl border border-border shadow-sm space-y-4 relative">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-orange-50 flex items-center justify-center text-orange-500">
                  <PieChartIcon size={16} />
                </div>
                <div>
                  <h3 className="font-extrabold text-textPrimary text-lg tracking-tight">Expense Breakdown</h3>
                  <p className="text-xs font-semibold text-textSecondary">Where your money goes</p>
                </div>
              </div>
              <div className="h-64 w-full mt-2 relative">
                {data.expensesBreakdown.length === 0 && <EmptyChartMessage message="No recorded expenses" />}
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.expensesBreakdown} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                      {data.expensesBreakdown.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} formatter={(val: number) => formatINR(val)} />
                    <Legend iconType="circle" layout="vertical" verticalAlign="middle" align="right" wrapperStyle={{ fontSize: 12, fontWeight: 600, color: '#64748B' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-border shadow-sm space-y-4 relative">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-sky-50 flex items-center justify-center text-sky-500">
                  <BarChartIcon size={16} />
                </div>
                <div>
                  <h3 className="font-extrabold text-textPrimary text-lg tracking-tight">Occupancy by Room Type</h3>
                  <p className="text-xs font-semibold text-textSecondary">Bed utilization efficiency</p>
                </div>
              </div>
              <div className="h-64 w-full mt-2 relative">
                {data.occupancyByRoomType.length === 0 && <EmptyChartMessage message="No room data available" />}
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.occupancyByRoomType} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 11, fontWeight: 600 }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 11, fontWeight: 600 }} />
                    <Tooltip cursor={{ fill: '#F8FAFC' }} contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0' }} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12, fontWeight: 600, color: '#64748B', paddingTop: '10px' }} />
                    <Bar dataKey="Total" fill="#E2E8F0" radius={[4, 4, 0, 0]} maxBarSize={40} />
                    <Bar dataKey="Occupied" fill="#4F7CFF" radius={[4, 4, 0, 0]} maxBarSize={40} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Secondary Breakdowns Row 2 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-2xl border border-border shadow-sm space-y-4 relative">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-500">
                  <PieChartIcon size={16} />
                </div>
                <div>
                  <h3 className="font-extrabold text-textPrimary text-lg tracking-tight">Rent Collection</h3>
                  <p className="text-xs font-semibold text-textSecondary">Current month invoice status</p>
                </div>
              </div>
              <div className="h-64 w-full mt-2 relative">
                {data.rentStatus.length === 0 && <EmptyChartMessage message="No invoices for current month" />}
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.rentStatus} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                      {data.rentStatus.map((entry, index) => {
                        let color = '#FFB800'; // pending
                        if (entry.name.toLowerCase() === 'paid') color = '#34C759';
                        if (entry.name.toLowerCase() === 'overdue') color = '#FF3B30';
                        return <Cell key={`cell-${index}`} fill={color} />;
                      })}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0' }} />
                    <Legend iconType="circle" layout="vertical" verticalAlign="middle" align="right" wrapperStyle={{ fontSize: 12, fontWeight: 600, color: '#64748B' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-border shadow-sm space-y-4 relative">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-500">
                  <PieChartIcon size={16} />
                </div>
                <div>
                  <h3 className="font-extrabold text-textPrimary text-lg tracking-tight">Maintenance Health</h3>
                  <p className="text-xs font-semibold text-textSecondary">All-time request distribution</p>
                </div>
              </div>
              <div className="h-64 w-full mt-2 relative">
                {data.maintenanceStatus.length === 0 && <EmptyChartMessage message="No maintenance requests" />}
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.maintenanceStatus} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                      {data.maintenanceStatus.map((entry, index) => {
                        let color = '#E2E8F0'; // default
                        if (entry.name.toLowerCase() === 'open') color = '#FF3B30';
                        if (entry.name.toLowerCase() === 'in_progress') color = '#FFB800';
                        if (entry.name.toLowerCase() === 'resolved' || entry.name.toLowerCase() === 'closed') color = '#34C759';
                        return <Cell key={`cell-${index}`} fill={color} />;
                      })}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0' }} />
                    <Legend iconType="circle" layout="vertical" verticalAlign="middle" align="right" wrapperStyle={{ fontSize: 12, fontWeight: 600, color: '#64748B' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
