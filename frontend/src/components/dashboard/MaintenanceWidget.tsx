"use client";

import React from "react";
import Link from "next/link";
export interface MaintenanceItem {
  id: string;
  title: string;
  priority: 'high' | 'medium' | 'low' | string;
  status: string;
  date: string;
  room?: string;
  issue?: string;
  time?: string;
}

interface MaintenanceWidgetProps {
  items: MaintenanceItem[];
}

export default function MaintenanceWidget({ items }: MaintenanceWidgetProps) {
  // Take at most 4 items for clean dashboard presentation
  const visibleItems = items.slice(0, 4);
  const openCount = items.filter(i => i.status !== "resolved").length;

  const priorityColors = {
    high: "bg-[#DC2626]",
    medium: "bg-[#D97706]",
    low: "bg-[#FF6B00]"
  };

  const statusBadges = {
    open: { bg: "bg-[#FFEDEF]", text: "text-[#DC2626]", label: "Open" },
    in_progress: { bg: "bg-[#FFF6E0]", text: "text-[#D97706]", label: "In Progress" },
    resolved: { bg: "bg-[#E6F7EC]", text: "text-[#16A34A]", label: "Resolved" }
  };

  return (
    <div className="bg-white p-5 rounded-card border border-border/80 shadow-card select-none flex flex-col justify-between min-h-[360px]">
      
      {/* Title Header with pending count badge */}
      <div className="flex justify-between items-start mb-4">
        <div className="flex items-center gap-2">
          <div>
            <h4 className="text-sm font-bold text-textPrimary uppercase tracking-wider">
              Open Complaints
            </h4>
            <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
              Urgent maintenance log
            </p>
          </div>
          {openCount > 0 && (
            <span className="bg-error/10 text-error text-[10px] font-extrabold px-2 py-0.5 rounded-full select-none">
              {openCount}
            </span>
          )}
        </div>
        <Link
          href="/dashboard/maintenance"
          className="text-xs font-bold text-primary hover:text-primary-hover hover:underline transition-colors"
        >
          View All →
        </Link>
      </div>

      {/* Complaints list grid */}
      <div className="flex-1 divide-y divide-border/60">
        {visibleItems.map((item) => {
          const badge = statusBadges[item.status];
          const dotColor = priorityColors[item.priority];

          return (
            <div key={item.id} className="py-3 flex items-center justify-between gap-4">
              
              {/* Left Segment: priority dot + room chip + issue description */}
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span 
                  className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} 
                  title={`Priority: ${item.priority}`} 
                />
                
                <span className="bg-hoverBg border border-border/80 text-[10px] font-bold text-textSecondary px-2 py-0.5 rounded-md shrink-0 select-none">
                  Rm {item.room}
                </span>

                <span className="text-xs font-bold text-textPrimary truncate" title={item.issue}>
                  {item.issue}
                </span>
              </div>

              {/* Right Segment: date + status badge */}
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-[10px] text-textMuted font-bold uppercase tracking-wider hidden xs:block">
                  {item.time}
                </span>
                
                <span className={`inline-block text-[9px] font-extrabold uppercase tracking-widest py-1 px-2.5 rounded-full select-none ${badge.bg} ${badge.text}`}>
                  {badge.label}
                </span>
              </div>

            </div>
          );
        })}

        {items.length === 0 && (
          <div className="flex items-center justify-center h-full text-xs font-bold text-textMuted uppercase tracking-wider py-8">
            No active complaints!
          </div>
        )}
      </div>

      {/* View Details link bottom */}
      <div className="pt-3 border-t border-border/60 text-center">
        <Link
          href="/dashboard/maintenance"
          className="text-[11px] font-extrabold text-primary uppercase tracking-widest hover:text-primary-hover hover:underline transition-all"
        >
          View all complaints →
        </Link>
      </div>

    </div>
  );
}
