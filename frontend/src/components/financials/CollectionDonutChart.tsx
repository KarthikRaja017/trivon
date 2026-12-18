"use client";

import React, { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from "recharts";
import { formatIndianCurrency } from "../dashboard/RentSummaryWidget";

interface CollectionDonutChartProps {
  collected: number;
  pending: number;
  overdue: number;
}

export default function CollectionDonutChart({
  collected,
  pending,
  overdue,
}: CollectionDonutChartProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="w-full h-80 bg-white rounded-2xl border border-border/80 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary" />
      </div>
    );
  }

  const data = [
    { name: "Paid / Collected", value: collected, color: "#34C759" },
    { name: "Pending Dues", value: pending, color: "#FFB800" },
    { name: "Overdue Dues", value: overdue, color: "#FF3B30" },
  ];

  const total = collected + pending + overdue;
  const collectionRate = total > 0 ? Math.round((collected / total) * 100) : 0;

  // Custom formatted tooltip
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const percentage = total > 0 ? Math.round((payload[0].value / total) * 100) : 0;
      return (
        <div className="bg-white border border-border p-3.5 rounded-xl shadow-md select-none font-sans text-xs">
          <p className="font-bold text-textPrimary mb-1">{payload[0].name}</p>
          <p className="font-bold text-[13px]" style={{ color: payload[0].payload.color }}>
            {formatIndianCurrency(payload[0].value)} ({percentage}%)
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="w-full bg-white p-5 rounded-2xl border border-border/80 shadow-sm select-none flex flex-col justify-between h-[360px]">
      <div>
        <h4 className="text-sm font-bold text-textPrimary uppercase tracking-wider">
          Rent Collection Rate
        </h4>
        <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
          Outstanding vs Settled Dues
        </p>
      </div>

      <div className="relative h-48 w-full flex items-center justify-center my-2">
        {/* Center Text displaying collection rate */}
        <div className="absolute flex flex-col items-center justify-center font-sans pointer-events-none">
          <span className="text-[32px] font-extrabold text-textPrimary tracking-tight">
            {collectionRate}%
          </span>
          <span className="text-[9px] font-bold text-textMuted uppercase tracking-widest leading-none mt-0.5">
            Collected
          </span>
        </div>

        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={68}
              outerRadius={88}
              paddingAngle={4}
              dataKey="value"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* Structured Legend with metrics */}
      <div className="space-y-2 mt-2">
        {data.map((item, idx) => (
          <div key={idx} className="flex items-center justify-between text-xs font-semibold">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
              <span className="text-textSecondary">{item.name}</span>
            </div>
            <span className="text-textPrimary">{formatIndianCurrency(item.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
