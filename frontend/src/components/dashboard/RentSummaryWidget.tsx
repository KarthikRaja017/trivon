"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

interface RentData {
  totalExpected: number;
  collected: number;
  pending: number;
  overdue: number;
  collectionRate: number;
}

interface RentSummaryWidgetProps {
  rentData: RentData;
}

// Strictly format amounts inside the Indian number format
export const formatIndianCurrency = (amount: number): string => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
};

export default function RentSummaryWidget({ rentData }: RentSummaryWidgetProps) {
  const [mounted, setMounted] = useState(false);

  // Sync state post-mount to bypass recharts SSR dimension warnings
  useEffect(() => {
    setMounted(true);
  }, []);

  const chartData = [
    { name: "Collected", value: rentData.collected, color: "#34C759" },
    { name: "Pending", value: rentData.pending, color: "#FFB800" },
    { name: "Overdue", value: rentData.overdue, color: "#FF3B30" }
  ];

  return (
    <div className="bg-white p-5 rounded-card border border-border/80 shadow-card select-none flex flex-col justify-between min-h-[360px]">
      
      {/* Title Header */}
      <div className="flex justify-between items-start mb-2">
        <div>
          <h4 className="text-sm font-bold text-textPrimary uppercase tracking-wider">
            May Rent Collection
          </h4>
          <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
            Real-time billing analytics
          </p>
        </div>
        <Link
          href="/dashboard/billing"
          className="text-xs font-bold text-primary hover:text-primary-hover hover:underline transition-colors"
        >
          View Details →
        </Link>
      </div>

      {/* Donut Chart container */}
      <div className="h-[160px] w-full relative flex items-center justify-center my-3">
        {mounted && (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={70}
                paddingAngle={4}
                dataKey="value"
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        )}

        {/* Center overlay label */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xl font-black text-textPrimary tracking-tight">
            {rentData.collectionRate}%
          </span>
          <span className="text-[9px] text-textSecondary uppercase tracking-widest font-extrabold mt-0.5">
            Collected
          </span>
        </div>
      </div>

      {/* Legend details listings */}
      <div className="space-y-2.5 font-medium text-xs">
        {chartData.map((item, idx) => (
          <div key={idx} className="flex justify-between items-center py-1">
            <div className="flex items-center gap-2">
              <span 
                className="w-2.5 h-2.5 rounded-full shrink-0" 
                style={{ backgroundColor: item.color }} 
              />
              <span className="text-textSecondary uppercase text-[10px] tracking-wider font-bold">
                {item.name}
              </span>
            </div>
            <span className="text-textPrimary font-bold">
              {formatIndianCurrency(item.value)}
            </span>
          </div>
        ))}
      </div>

    </div>
  );
}
