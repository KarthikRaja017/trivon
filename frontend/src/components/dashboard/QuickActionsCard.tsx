"use client";

import React from "react";
import {
  UserPlus,
  UtensilsCrossed,
  IndianRupee,
  AlertTriangle,
  UserCheck,
  BarChart3
} from "lucide-react";

export default function QuickActionsCard() {
  const actions = [
    { label: "Add Resident", icon: UserPlus, color: "#4F7CFF" },
    { label: "Gen Tokens", icon: UtensilsCrossed, color: "#FF8C42" },
    { label: "Record Pay", icon: IndianRupee, color: "#34C759" },
    { label: "Log Complaint", icon: AlertTriangle, color: "#FFB800" },
    { label: "Add Staff", icon: UserCheck, color: "#6B7280" },
    { label: "View Reports", icon: BarChart3, color: "#4F7CFF" }
  ];

  return (
    <div className="bg-white p-5 rounded-card border border-border/80 shadow-card select-none flex flex-col justify-between min-h-[300px]">
      
      {/* Title Header */}
      <div className="mb-4">
        <h4 className="text-sm font-bold text-textPrimary uppercase tracking-wider">
          Quick Actions
        </h4>
        <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
          Execute common PG routines
        </p>
      </div>

      {/* Grid of buttons */}
      <div className="grid grid-cols-2 xs:grid-cols-3 md:grid-cols-2 gap-3 flex-1 items-center">
        {actions.map((act, idx) => {
          const Icon = act.icon;
          return (
            <button
              key={idx}
              className="flex flex-col items-center justify-center text-center p-3 rounded-2xl bg-inputBg border border-border hover:bg-primary/5 hover:border-primary/30 transition-all duration-150 group outline-none focus:ring-2 focus:ring-primary/20"
              title={act.label}
            >
              <div 
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm bg-white mb-2 transition-transform group-hover:scale-105"
                style={{ color: act.color }}
              >
                <Icon size={20} className="stroke-[2.2]" />
              </div>
              <span className="text-[10px] font-bold text-textPrimary uppercase tracking-wide truncate max-w-full">
                {act.label}
              </span>
            </button>
          );
        })}
      </div>

    </div>
  );
}
