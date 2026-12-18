import React from "react";
import { Utensils, AlertTriangle, Star, CheckSquare } from "lucide-react";

interface MealStatsWidgetProps {
  expectedCount: number;
  claimedCount: number;
  lowStockCount: number;
  avgRating: number;
}

export default function MealStatsWidget({
  expectedCount = 0,
  claimedCount = 0,
  lowStockCount = 0,
  avgRating = 0,
}: MealStatsWidgetProps) {
  
  const claimRate = expectedCount > 0 
    ? Math.round((claimedCount / expectedCount) * 100) 
    : 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 select-none">
      
      {/* Metric 1: Expected Meals today */}
      <div className="bg-white p-5 rounded-card border border-border/80 shadow-[0_1px_3px_rgba(0,0,0,0.08)] flex items-center justify-between gap-4 hover:shadow-md transition-shadow">
        <div className="space-y-1">
          <span className="block text-[10px] text-textMuted font-bold uppercase tracking-widest leading-none">
            Expected Meals Today
          </span>
          <span className="block text-2xl font-black text-textPrimary leading-none mt-1">
            {expectedCount}
          </span>
          <span className="block text-[9px] text-textSecondary font-semibold">
            Aggregated breakfast + lunch + dinner
          </span>
        </div>
        <div className="w-11 h-11 rounded-2xl bg-[#FFF3E8] text-primary flex items-center justify-center shrink-0 border border-primary/5">
          <Utensils size={18} className="stroke-[2]" />
        </div>
      </div>

      {/* Metric 2: Claimed rate */}
      <div className="bg-white p-5 rounded-card border border-border/80 shadow-[0_1px_3px_rgba(0,0,0,0.08)] flex items-center justify-between gap-4 hover:shadow-md transition-shadow">
        <div className="space-y-1">
          <span className="block text-[10px] text-textMuted font-bold uppercase tracking-widest leading-none">
            Fulfillment Rate
          </span>
          <span className="block text-2xl font-black text-[#16A34A] leading-none mt-1">
            {claimRate}%
          </span>
          <span className="block text-[9px] text-textSecondary font-semibold">
            {claimedCount} of {expectedCount} claimed
          </span>
        </div>
        <div className="w-11 h-11 rounded-2xl bg-[#E6F7EC] text-[#16A34A] flex items-center justify-center shrink-0 border border-[#16A34A]/5">
          <CheckSquare size={18} className="stroke-[2]" />
        </div>
      </div>

      {/* Metric 3: Low stock alerts */}
      <div className="bg-white p-5 rounded-card border border-border/80 shadow-[0_1px_3px_rgba(0,0,0,0.08)] flex items-center justify-between gap-4 hover:shadow-md transition-shadow">
        <div className="space-y-1">
          <span className="block text-[10px] text-textMuted font-bold uppercase tracking-widest leading-none">
            Low Stock Alerts
          </span>
          <span className={`block text-2xl font-black leading-none mt-1 ${lowStockCount > 0 ? "text-[#D97706]" : "text-textPrimary"}`}>
            {lowStockCount}
          </span>
          <span className="block text-[9px] text-textSecondary font-semibold">
            {lowStockCount > 0 ? "Requires restock replenishment" : "All grocery inventory safe"}
          </span>
        </div>
        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border transition-colors ${lowStockCount > 0 ? "bg-[#FFF6E0] text-[#D97706] border-[#D97706]/5" : "bg-gray-50 text-gray-400 border-gray-100"}`}>
          <AlertTriangle size={18} className="stroke-[2]" />
        </div>
      </div>

      {/* Metric 4: Average guest rating */}
      <div className="bg-white p-5 rounded-card border border-border/80 shadow-[0_1px_3px_rgba(0,0,0,0.08)] flex items-center justify-between gap-4 hover:shadow-md transition-shadow">
        <div className="space-y-1">
          <span className="block text-[10px] text-textMuted font-bold uppercase tracking-widest leading-none">
            Food Rating Score
          </span>
          <span className="block text-2xl font-black text-[#FF8433] leading-none mt-1">
            {avgRating.toFixed(1)} / 5.0
          </span>
          <span className="block text-[9px] text-textSecondary font-semibold">
            Overall resident food ratings
          </span>
        </div>
        <div className="w-11 h-11 rounded-2xl bg-[#FFF6E0] text-[#FF8433] flex items-center justify-center shrink-0 border border-[#FF8433]/5">
          <Star size={18} className="stroke-[2] fill-[#FF8433]/10" />
        </div>
      </div>

    </div>
  );
}
