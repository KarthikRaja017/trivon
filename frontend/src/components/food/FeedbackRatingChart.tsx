"use client";

import React from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { Star, Smile } from "lucide-react";

interface FeedbackRatingChartProps {
  ratings: {
    breakfast: number;
    lunch: number;
    dinner: number;
  };
}

export default function FeedbackRatingChart({ ratings }: FeedbackRatingChartProps) {
  // Map data specifically for Recharts
  const chartData = [
    { name: "Breakfast", rating: ratings.breakfast, fill: "#FF6B00" },
    { name: "Lunch", rating: ratings.lunch, fill: "#FF8433" },
    { name: "Dinner", rating: ratings.dinner, fill: "#D97706" },
  ];

  // Custom tooltips for charting hover animations
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 rounded-xl border border-border/80 shadow-md font-bold text-xs text-textPrimary select-none">
          <span className="block uppercase text-[9px] text-textMuted font-extrabold tracking-widest leading-none">
            {payload[0].payload.name} Average
          </span>
          <span className="flex items-center gap-1 text-primary font-black mt-1 text-sm">
            <Star size={12} className="fill-current text-primary" />
            {payload[0].value.toFixed(1)} / 5.0
          </span>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white p-6 rounded-card border border-border/80 shadow-[0_1px_3px_rgba(0,0,0,0.08)] select-none flex flex-col justify-between min-h-[300px]">
      
      {/* Title Header */}
      <div className="flex items-center justify-between pb-4 border-b border-border/60">
        <div>
          <h4 className="text-sm font-bold text-textPrimary uppercase tracking-wider flex items-center gap-1.5">
            <Smile size={14} className="text-[#16A34A]" />
            Meal Feedback Ratings
          </h4>
          <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
            Rolling averages of resident food satisfactions
          </p>
        </div>
      </div>

      {/* Recharts Container */}
      <div className="flex-1 min-h-[190px] mt-4 relative">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F0E2D6/60" />
            <XAxis 
              dataKey="name" 
              tickLine={false} 
              axisLine={false} 
              tick={{ fontSize: 10, fontWeight: 700, fill: "#5B6472" }} 
            />
            <YAxis 
              domain={[0, 5]} 
              tickLine={false} 
              axisLine={false} 
              tickCount={6}
              tick={{ fontSize: 10, fontWeight: 700, fill: "#8A93A3" }} 
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: "#FFFDFB", opacity: 0.6 }} />
            <Bar dataKey="rating" radius={[8, 8, 0, 0]} barSize={40}>
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Numeric Quick Badges */}
      <div className="grid grid-cols-3 gap-2 border-t border-border/60 pt-4 mt-2">
        <div className="text-center bg-[#FFFDFB] py-2 px-1.5 rounded-xl border border-border/40">
          <span className="block text-[8px] text-textMuted font-extrabold uppercase tracking-widest leading-none">Breakfast</span>
          <span className="inline-flex items-center gap-0.5 text-xs font-black text-[#FF6B00] mt-1.5">
            {ratings.breakfast.toFixed(1)} ★
          </span>
        </div>
        <div className="text-center bg-[#FFFDFB] py-2 px-1.5 rounded-xl border border-border/40">
          <span className="block text-[8px] text-textMuted font-extrabold uppercase tracking-widest leading-none">Lunch</span>
          <span className="inline-flex items-center gap-0.5 text-xs font-black text-[#FF8433] mt-1.5">
            {ratings.lunch.toFixed(1)} ★
          </span>
        </div>
        <div className="text-center bg-[#FFFDFB] py-2 px-1.5 rounded-xl border border-border/40">
          <span className="block text-[8px] text-textMuted font-extrabold uppercase tracking-widest leading-none">Dinner</span>
          <span className="inline-flex items-center gap-0.5 text-xs font-black text-[#D97706] mt-1.5">
            {ratings.dinner.toFixed(1)} ★
          </span>
        </div>
      </div>

    </div>
  );
}
