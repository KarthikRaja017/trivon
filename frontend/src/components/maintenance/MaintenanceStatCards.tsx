import React from "react";
import { Wrench, Clock, CheckCircle2, AlertTriangle, Star } from "lucide-react";

interface MaintenanceStats {
  open_count: number;
  in_progress_count: number;
  resolved_this_month: number;
  avg_resolution_hours: number;
  overdue_count: number;
  avg_resident_rating: number;
}

interface StatCardProps {
  icon: React.ElementType;
  label: string;
  value: string | number;
  sub?: string;
  iconBg: string;
  iconColor: string;
}

function StatCard({ icon: Icon, label, value, sub, iconBg, iconColor }: StatCardProps) {
  return (
    <div className="bg-white rounded-2xl border border-border/80 shadow-sm p-4 flex items-center gap-4 select-none">
      <div
        className="w-10 h-10 flex items-center justify-center rounded-xl shrink-0"
        style={{ backgroundColor: iconBg }}
      >
        <Icon size={18} style={{ color: iconColor }} className="stroke-[2.5]" />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-extrabold text-textMuted uppercase tracking-widest leading-none mb-1">{label}</p>
        <p className="text-2xl font-black text-textPrimary tracking-tight">{value}</p>
        {sub && <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

export default function MaintenanceStatCards({ stats }: { stats: MaintenanceStats }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
      <StatCard
        icon={AlertTriangle}
        label="Open Requests"
        value={stats.open_count}
        sub="Awaiting action"
        iconBg="#FFEDEF"
        iconColor="#DC2626"
      />
      <StatCard
        icon={Wrench}
        label="In Progress"
        value={stats.in_progress_count}
        sub="Being worked on"
        iconBg="#FFF3E8"
        iconColor="#FF6B00"
      />
      <StatCard
        icon={CheckCircle2}
        label="Resolved (Month)"
        value={stats.resolved_this_month}
        sub="Closed this month"
        iconBg="#E6F7EC"
        iconColor="#16A34A"
      />
      <StatCard
        icon={Clock}
        label="Avg Resolution"
        value={`${stats.avg_resolution_hours}h`}
        sub="Average time taken"
        iconBg="#FFF6E0"
        iconColor="#D97706"
      />
      <StatCard
        icon={Star}
        label="Resident Rating"
        value={stats.avg_resident_rating.toFixed(1)}
        sub="Avg from feedback"
        iconBg="#E6F7EC"
        iconColor="#16A34A"
      />
    </div>
  );
}
