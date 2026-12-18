"use client";

import React from "react";
import Link from "next/link";
import { Coffee, Sun, Moon } from "lucide-react";

interface MealData {
  expected: number;
  claimed: number;
  missed: number;
  upcoming?: boolean;
}

interface MealSummaryWidgetProps {
  meals: {
    breakfast: MealData;
    lunch: MealData;
    dinner: MealData;
  };
}

export default function MealSummaryWidget({ meals }: MealSummaryWidgetProps) {
  const mealPeriods = [
    { key: "breakfast", label: "Breakfast", icon: Coffee, data: meals.breakfast, color: "bg-[#FFF6E0] text-[#D97706]" },
    { key: "lunch", label: "Lunch", icon: Sun, data: meals.lunch, color: "bg-[#E6F7EC] text-[#16A34A]" },
    { key: "dinner", label: "Dinner", icon: Moon, data: meals.dinner, color: "bg-[#FFF3E8] text-[#FF6B00]" }
  ];

  return (
    <div className="bg-white p-5 rounded-card border border-border/80 shadow-card select-none flex flex-col justify-between min-h-[300px]">
      
      {/* Title Header with link */}
      <div className="flex justify-between items-start mb-4">
        <div>
          <h4 className="text-sm font-bold text-textPrimary uppercase tracking-wider">
            Today's Meals
          </h4>
          <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
            Active food tokens count
          </p>
        </div>
        <Link
          href="/dashboard/food"
          className="text-xs font-bold text-primary hover:text-primary-hover hover:underline transition-colors"
        >
          View Details →
        </Link>
      </div>

      {/* Meals rows listings */}
      <div className="flex-1 divide-y divide-border/60">
        {mealPeriods.map((period, idx) => {
          const Icon = period.icon;
          const { expected, claimed, missed, upcoming } = period.data;
          
          const progressPercent = expected > 0 ? (claimed / expected) * 100 : 0;

          return (
            <div key={idx} className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-4">
              
              {/* Left Side: circuited icon + Name */}
              <div className="flex items-center gap-3 shrink-0 w-28">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${period.color}`}>
                  <Icon size={16} className="stroke-[2.2]" />
                </div>
                <span className="text-xs font-bold text-textPrimary uppercase tracking-wide">
                  {period.label}
                </span>
              </div>

              {/* Center: mini progress indicator */}
              <div className="flex-1 max-w-[140px] hidden xs:block">
                {!upcoming && (
                  <div className="w-full h-1.5 bg-hoverBg rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-primary rounded-full transition-all duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                )}
              </div>

              {/* Right Side: statistics and badges */}
              <div className="text-right shrink-0">
                {upcoming ? (
                  <span className="inline-block bg-primary/8 text-primary text-[10px] font-bold uppercase tracking-wider py-1 px-2.5 rounded-full">
                    Upcoming
                  </span>
                ) : (
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-textPrimary">
                      {claimed}/{expected}
                    </div>
                    {missed > 0 && (
                      <span className="text-[10px] font-extrabold text-error uppercase tracking-wider block">
                        {missed} missed
                      </span>
                    )}
                  </div>
                )}
              </div>

            </div>
          );
        })}
      </div>

    </div>
  );
}
