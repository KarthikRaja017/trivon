"use client";

import React from "react";
import { ArrowUpRight, ArrowDownRight, LucideIcon } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  iconColor: string;
  iconBg: string;
  trend?: {
    value: number;
    isPositive: boolean;
    label: string;
  };
  onClick?: () => void;
}

export default function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  iconColor,
  iconBg,
  trend,
  onClick,
}: StatCardProps) {
  const isClickable = !!onClick;

  return (
    <div
      onClick={onClick}
      className={`bg-white p-5 rounded-card border border-border/80 shadow-card transition-all duration-200 ${
        isClickable
          ? "cursor-pointer hover:-translate-y-0.5 hover:shadow-md hover:border-primary/20"
          : "select-none"
      }`}
    >
      {/* Top row: title & circled icon */}
      <div className="flex justify-between items-start">
        <span className="text-xs font-bold text-textSecondary uppercase tracking-wider">
          {title}
        </span>
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm"
          style={{
            backgroundColor: iconBg,
            color: iconColor,
          }}
        >
          <Icon size={20} className="stroke-[2.2]" />
        </div>
      </div>

      {/* Main value display */}
      <div className="mt-2.5">
        <h3 className="text-2xl md:text-3xl font-extrabold text-textPrimary tracking-tight">
          {value}
        </h3>
        
        {subtitle && (
          <p className="text-[12px] text-textMuted font-medium mt-1">
            {subtitle}
          </p>
        )}
      </div>

      {/* Dynamic trend panel */}
      {trend && (
        <div className="flex items-center gap-1.5 mt-3 animate-fadeIn">
          <div
            className={`flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase ${
              trend.isPositive
                ? "bg-success/8 text-success"
                : "bg-error/8 text-error"
            }`}
          >
            {trend.isPositive ? (
              <ArrowUpRight size={12} className="stroke-[2.5]" />
            ) : (
              <ArrowDownRight size={12} className="stroke-[2.5]" />
            )}
            <span>{trend.value}%</span>
          </div>
          <span className="text-[10px] font-bold text-textMuted uppercase tracking-wider">
            {trend.label}
          </span>
        </div>
      )}

    </div>
  );
}
