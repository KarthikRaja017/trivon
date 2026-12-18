"use client";

import React from "react";
import { ArrowUpRight, ArrowDownRight, LucideIcon } from "lucide-react";
import AnimatedCounter from "../ui/AnimatedCounter";
import { ACCENT, type Accent } from "../ui/primitives";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  /** Legacy per-call colours (still honoured). Prefer `accent`. */
  iconColor?: string;
  iconBg?: string;
  /** Module accent — drives icon chip + top accent bar. */
  accent?: Accent;
  /** Animate numeric values counting up (plain numbers only). */
  animateValue?: boolean;
  trend?: { value: number; isPositive: boolean; label: string };
  onClick?: () => void;
}

export default function StatCard({
  title, value, subtitle, icon: Icon, iconColor, iconBg,
  accent = "saffron", animateValue, trend, onClick,
}: StatCardProps) {
  const a = ACCENT[accent];
  return (
    <div
      onClick={onClick}
      className={`stat-card group ${onClick ? "cursor-pointer" : "select-none"}`}
    >
      <span aria-hidden className="absolute inset-x-0 top-0 h-1" style={{ background: `linear-gradient(90deg, ${a.hex}, transparent 75%)` }} />
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-bold uppercase tracking-wider text-textSecondary">{title}</span>
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-110 ${iconBg ? "" : `${a.bg} ${a.text}`}`}
          style={iconBg ? { backgroundColor: iconBg, color: iconColor } : undefined}
        >
          <Icon size={20} className="stroke-[2.2]" aria-hidden />
        </span>
      </div>

      <div className="mt-2">
        <h3 className="font-display text-2xl font-bold tracking-tight text-textPrimary md:text-3xl">
          {animateValue && typeof value === "number" ? <AnimatedCounter value={value} /> : value}
        </h3>
        {subtitle && <p className="mt-1 text-[12px] font-medium text-textMuted">{subtitle}</p>}
      </div>

      {trend && (
        <div className="mt-3 flex animate-fadeIn items-center gap-1.5">
          <span className={`flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${trend.isPositive ? "bg-green2-50 text-green2-600" : "bg-rose2-50 text-rose2-600"}`}>
            {trend.isPositive ? <ArrowUpRight size={12} strokeWidth={2.5} /> : <ArrowDownRight size={12} strokeWidth={2.5} />}
            {trend.value}%
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-textMuted">{trend.label}</span>
        </div>
      )}
    </div>
  );
}
