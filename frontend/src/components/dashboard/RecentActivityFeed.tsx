"use client";

import React from "react";
import Link from "next/link";
import {
  IndianRupee,
  AlertTriangle,
  UtensilsCrossed,
  UserPlus,
  Wrench,
  Shield,
  Bell,
  Users,
  LucideIcon
} from "lucide-react";

import { ActivityItem } from "../../lib/mockData";

interface RecentActivityFeedProps {
  activities: ActivityItem[];
}

// Icon dictionary map to resolve dynamic activity types safely
const iconMap: Record<string, LucideIcon> = {
  IndianRupee,
  AlertTriangle,
  UtensilsCrossed,
  UserPlus,
  Wrench,
  Shield,
  Bell,
  Users
};

export default function RecentActivityFeed({ activities }: RecentActivityFeedProps) {
  // Select at most 6 activities for a clean timeline height
  const visibleActivities = activities.slice(0, 6);

  return (
    <div className="bg-white p-5 rounded-card border border-border/80 shadow-card select-none flex flex-col justify-between min-h-[360px]">
      
      {/* Title Header */}
      <div className="flex justify-between items-start mb-5">
        <div>
          <h4 className="text-sm font-bold text-textPrimary uppercase tracking-wider">
            Recent Activity
          </h4>
          <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
            Live operations timeline
          </p>
        </div>
        <Link
          href="/dashboard/activities"
          className="text-xs font-bold text-primary hover:text-primary-hover hover:underline transition-colors"
        >
          See All →
        </Link>
      </div>

      {/* Timeline listing container */}
      <div className="flex-1 space-y-4">
        {visibleActivities.map((act, idx) => {
          const Icon = iconMap[act.icon] || Bell;
          const isLast = idx === visibleActivities.length - 1;

          // Convert hex hex code to light opacity bg dynamically
          const softBgColor = `${act.color}15`; // ~10% opacity

          return (
            <div key={act.id} className="flex gap-4 relative">
              
              {/* Connector vertical timeline bar */}
              {!isLast && (
                <span 
                  className="absolute left-[15px] top-8 bottom-[-16px] w-[2px] bg-border/80" 
                  aria-hidden="true"
                />
              )}

              {/* Circled Timeline Icon */}
              <div 
                className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-sm relative z-10"
                style={{
                  backgroundColor: softBgColor,
                  color: act.color
                }}
              >
                <Icon size={15} className="stroke-[2.5]" />
              </div>

              {/* Detail block */}
              <div className="space-y-0.5 py-0.5">
                <p className="text-xs font-semibold text-textPrimary leading-normal">
                  {act.message}
                </p>
                <span className="text-[10px] text-textMuted font-bold uppercase tracking-wider block">
                  {act.time}
                </span>
              </div>

            </div>
          );
        })}
      </div>

    </div>
  );
}
