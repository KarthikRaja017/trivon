// File: d:/orynez/frontend/src/components/food/FoodPricingTab.tsx
"use client";

import React, { useState, useEffect } from "react";
import { Loader2, Save, CheckCircle2, Utensils } from "lucide-react";
import api from "../../lib/axios";
import { useAuthStore } from "../../store/authStore";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

/**
 * FoodPricingTab – a dedicated tab for managing per‑person monthly mess fees.
 */
export default function FoodPricingTab() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  // Fetch existing pricing
  const { data: mealPlan, isLoading } = useQuery({
    queryKey: ["mealPlan"],
    queryFn: async () => {
      const res = await api.get("/food/meal-plan");
      return res.data?.data;
    },
  });

  const [pricing, setPricing] = useState({
    breakfast_price: "",
    lunch_price: "",
    dinner_price: "",
    combo_discount: "",
  });

  // Populate fields once data loads
  useEffect(() => {
    if (mealPlan) {
      setPricing({
        breakfast_price: mealPlan.monthly_breakfast_fee?.toString() ?? "",
        lunch_price: mealPlan.monthly_lunch_fee?.toString() ?? "",
        dinner_price: mealPlan.monthly_dinner_fee?.toString() ?? "",
        combo_discount: mealPlan.meal_combo_discount?.toString() ?? "",
      });
    }
  }, [mealPlan]);

  const saveMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.put("/food/meal-plan", payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mealPlan"] });
    },
  });

  const handleChange = (field: keyof typeof pricing, value: string) => {
    setPricing((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    const { id, pg_id, updated_at, ...rest } = mealPlan || {};
    const payload = {
      ...rest,
      monthly_breakfast_fee: Number(pricing.breakfast_price),
      monthly_lunch_fee: Number(pricing.lunch_price),
      monthly_dinner_fee: Number(pricing.dinner_price),
      meal_combo_discount: Number(pricing.combo_discount),
    };
    saveMutation.mutate(payload);
  };

  return (
    <div className="bg-white p-6 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)]">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center">
          <Utensils size={18} />
        </div>
        <div>
          <h3 className="font-black text-textPrimary text-base">Monthly Mess Pricing</h3>
          <p className="text-[10px] text-textMuted font-bold uppercase tracking-widest mt-0.5">
            Define per‑person fees for this PG’s mess service.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 size={24} className="animate-spin text-primary" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Breakfast */}
          <div className="space-y-2">
            <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider">Breakfast Fee (₹/month)</label>
            <input
              type="number"
              min={0}
              value={pricing.breakfast_price}
              onChange={(e) => handleChange("breakfast_price", e.target.value)}
              className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-xs text-textPrimary outline-none focus:border-primary transition-colors"
            />
          </div>
          {/* Lunch */}
          <div className="space-y-2">
            <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider">Lunch Fee (₹/month)</label>
            <input
              type="number"
              min={0}
              value={pricing.lunch_price}
              onChange={(e) => handleChange("lunch_price", e.target.value)}
              className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-xs text-textPrimary outline-none focus:border-primary transition-colors"
            />
          </div>
          {/* Dinner */}
          <div className="space-y-2">
            <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider">Dinner Fee (₹/month)</label>
            <input
              type="number"
              min={0}
              value={pricing.dinner_price}
              onChange={(e) => handleChange("dinner_price", e.target.value)}
              className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-xs text-textPrimary outline-none focus:border-primary transition-colors"
            />
          </div>
          {/* Combo Discount */}
          <div className="space-y-2">
            <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider">Full‑Board Discount (₹)</label>
            <input
              type="number"
              min={0}
              value={pricing.combo_discount}
              onChange={(e) => handleChange("combo_discount", e.target.value)}
              className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-xs text-textPrimary outline-none focus:border-primary transition-colors"
            />
            <p className="text-[10px] text-textMuted font-medium">
              Discount applied when a resident selects all three meals.
            </p>
          </div>
        </div>
      )}

      <div className="mt-8 pt-6 border-t border-border/60 flex justify-end">
        <button
          onClick={handleSave}
          disabled={saveMutation.isPending}
          className="flex items-center gap-2 px-6 py-3 bg-accent hover:bg-accent/90 text-white rounded-xl text-xs font-extrabold uppercase tracking-widest transition-all outline-none disabled:opacity-50 shadow-[0_4px_15px_rgba(255,140,66,0.2)]"
        >
          {saveMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : saveMutation.isSuccess ? <CheckCircle2 size={16} /> : <Save size={16} />}
          {saveMutation.isPending ? "Saving..." : saveMutation.isSuccess ? "Saved!" : "Save Pricing"}
        </button>
      </div>
    </div>
  );
}
