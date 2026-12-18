"use client";

import React, { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { formatIndianCurrency } from "../dashboard/RentSummaryWidget";

interface MonthlyTrend {
  month: string;
  year: number;
  revenue: number;
  expenses: number;
  profit: number;
}

interface RevenueExpenseChartProps {
  data: MonthlyTrend[];
}

export default function RevenueExpenseChart({ data }: RevenueExpenseChartProps) {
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

  // Custom formatted tooltip
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white border border-border p-3.5 rounded-xl shadow-md select-none font-sans text-xs">
          <p className="font-bold text-textPrimary mb-1.5">{`${label} ${payload[0].payload.year}`}</p>
          <div className="space-y-1">
            <p className="text-primary font-medium">
              Revenue: <span className="font-bold">{formatIndianCurrency(payload[0].value)}</span>
            </p>
            <p className="text-accent font-medium">
              Expenses: <span className="font-bold">{formatIndianCurrency(payload[1].value)}</span>
            </p>
            <p className="text-success font-medium">
              Profit: <span className="font-bold">{formatIndianCurrency(payload[0].value - payload[1].value)}</span>
            </p>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="w-full bg-white p-5 rounded-2xl border border-border/80 shadow-sm select-none">
      <div className="mb-4">
        <h4 className="text-sm font-bold text-textPrimary uppercase tracking-wider">
          Financial Trends
        </h4>
        <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
          Revenue vs Operating Expenses (Last 6 Months)
        </p>
      </div>

      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
            barGap={6}
          >
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "#6B7280", fontSize: 11, fontWeight: 500 }}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `₹${v >= 1000 ? `${v / 1000}k` : v}`}
              tick={{ fill: "#6B7280", fontSize: 11, fontWeight: 500 }}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend
              verticalAlign="top"
              height={36}
              iconType="circle"
              iconSize={8}
              wrapperStyle={{ fontSize: 12, fontWeight: 500 }}
            />
            <Bar
              name="Revenue"
              dataKey="revenue"
              fill="#4F7CFF"
              radius={[4, 4, 0, 0]}
              maxBarSize={32}
            />
            <Bar
              name="Expenses"
              dataKey="expenses"
              fill="#FF8C42"
              radius={[4, 4, 0, 0]}
              maxBarSize={32}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
