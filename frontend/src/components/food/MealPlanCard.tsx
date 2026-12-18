import React, { useState, useEffect } from "react";
import { Save, Loader2, Clock, ShieldCheck, Utensils, Bell } from "lucide-react";
import { MealPlan } from "../../types/food";

interface MealPlanCardProps {
  mealPlan: MealPlan;
  onSave: (data: Partial<MealPlan>) => Promise<void>;
  isSaving?: boolean;
  isAdmin?: boolean;
}

function formatTime(timeStr: string) {
  if (!timeStr) return "";
  try {
    const parts = timeStr.split(":");
    const hours = parseInt(parts[0], 10);
    const minutes = parts[1];
    const ampm = hours >= 12 ? "PM" : "AM";
    const displayHours = hours % 12 || 12;
    return `${displayHours}:${minutes} ${ampm}`;
  } catch {
    return timeStr;
  }
}

/**
 * Compute a live countdown/urgency message for a meal based on its start time.
 * The serving window is defined as start_time to start_time+2h.
 * Returns null if not within window.
 */
function useMealCountdown(timeStr: string | undefined) {
  const [message, setMessage] = useState<string | null>(null);
  const [isUrgent, setIsUrgent] = useState(false);

  useEffect(() => {
    if (!timeStr) return;

    const update = () => {
      const now = new Date();
      const parts = timeStr.split(":");
      const mealStart = new Date();
      mealStart.setHours(parseInt(parts[0], 10), parseInt(parts[1], 10), 0, 0);
      const mealEnd = new Date(mealStart.getTime() + 2 * 60 * 60 * 1000);

      const msToStart = mealStart.getTime() - now.getTime();
      const msToEnd = mealEnd.getTime() - now.getTime();

      if (msToEnd <= 0) {
        setMessage("Meal service has ended for today");
        setIsUrgent(false);
      } else if (msToStart > 0 && msToStart <= 30 * 60 * 1000) {
        // Within 30 min before start
        const mins = Math.ceil(msToStart / 60000);
        setMessage(`Serving starts in ${mins} min — get ready!`);
        setIsUrgent(false);
      } else if (msToStart <= 0 && msToEnd > 0) {
        // Currently serving
        const minsLeft = Math.floor(msToEnd / 60000);
        if (minsLeft <= 30) {
          setMessage(`⚡ Ends in ${minsLeft} min — claim your token now!`);
          setIsUrgent(true);
        } else {
          const h = Math.floor(minsLeft / 60);
          const m = minsLeft % 60;
          setMessage(`Now serving — ${h > 0 ? `${h}h ` : ""}${m}m left`);
          setIsUrgent(false);
        }
      } else {
        setMessage(null);
        setIsUrgent(false);
      }
    };

    update();
    const interval = setInterval(update, 30000); // refresh every 30s
    return () => clearInterval(interval);
  }, [timeStr]);

  return { message, isUrgent };
}

function ResidentMealRow({
  emoji, label, time, enabled
}: { emoji: string; label: string; time: string | undefined; enabled: boolean }) {
  const { message, isUrgent } = useMealCountdown(time);
  if (!enabled) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between p-3 bg-[#F8F9FC] rounded-xl border border-border/60">
        <div className="flex items-center gap-2">
          <span className="text-base">{emoji}</span>
          <span className="text-xs font-bold text-textPrimary">{label}</span>
        </div>
        <span className="text-[10px] font-extrabold text-textSecondary bg-white border border-border/80 px-2.5 py-1 rounded-lg">
          {time ? formatTime(time) : "—"}
        </span>
      </div>
      {message && (
        <div className={`flex items-center gap-2 px-3 py-2 rounded-xl text-[10px] font-bold ${
          isUrgent
            ? "bg-[#FFF1F0] text-[#FF3B30] border border-[#FF3B30]/15"
            : "bg-[#FFF8ED] text-[#FF8C42] border border-[#FFB800]/20"
        }`}>
          <Bell size={10} className="shrink-0" />
          {message}
        </div>
      )}
    </div>
  );
}

export default function MealPlanCard({ mealPlan, onSave, isSaving = false, isAdmin = true }: MealPlanCardProps) {
  const [formData, setFormData] = useState<Partial<MealPlan>>({});

  useEffect(() => {
    if (mealPlan) {
      setFormData({
        breakfast_enabled: mealPlan.breakfast_enabled,
        lunch_enabled: mealPlan.lunch_enabled,
        dinner_enabled: mealPlan.dinner_enabled,
        breakfast_time: mealPlan.breakfast_time ? mealPlan.breakfast_time.substring(0, 5) : "08:00",
        lunch_time: mealPlan.lunch_time ? mealPlan.lunch_time.substring(0, 5) : "13:00",
        dinner_time: mealPlan.dinner_time ? mealPlan.dinner_time.substring(0, 5) : "20:00",
        monthly_meal_cost: Number(mealPlan.monthly_meal_cost),
        per_meal_cost: Number(mealPlan.per_meal_cost),
        token_system_enabled: mealPlan.token_system_enabled,
      });
    }
  }, [mealPlan]);

  const handleSave = async () => { await onSave(formData); };
  const set = (key: keyof MealPlan, value: any) => setFormData((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="bg-white p-6 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)] select-none">
      {/* Header */}
      <div className="flex items-center gap-2 mb-6">
        <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center">
          <Utensils size={18} />
        </div>
        <div>
          <h3 className="font-black text-textPrimary text-base">PG Meal Schedule</h3>
          <p className="text-[10px] text-textMuted font-bold uppercase tracking-widest mt-0.5">
            {isAdmin ? "Configure timings & verification" : "Today's serving times"}
          </p>
        </div>
      </div>

      {/* ADMIN EDIT VIEW */}
      {isAdmin ? (
        <div className="space-y-5">
          <h4 className="font-bold text-sm text-textPrimary border-b border-border/60 pb-2 flex items-center gap-2">
            <Clock size={14} className="text-primary" /> Meal Timings
          </h4>

          <div className="space-y-4">
            {/* Breakfast */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-bold text-textSecondary uppercase tracking-wider flex items-center gap-1.5">
                  🌅 Breakfast
                </label>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" checked={!!formData.breakfast_enabled}
                    onChange={(e) => set("breakfast_enabled", e.target.checked)} className="sr-only peer" />
                  <div className="w-9 h-5 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary" />
                </label>
              </div>
              {formData.breakfast_enabled && (
                <div className="relative">
                  <Clock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" />
                  <input type="time" value={formData.breakfast_time || ""}
                    onChange={(e) => set("breakfast_time", e.target.value)}
                    className="w-full bg-[#F8F9FC] border border-border/80 pl-10 pr-4 py-2.5 rounded-xl text-xs font-semibold outline-none focus:border-primary transition-colors" />
                </div>
              )}
            </div>

            {/* Lunch */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-bold text-textSecondary uppercase tracking-wider flex items-center gap-1.5">
                  ☀️ Lunch
                </label>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" checked={!!formData.lunch_enabled}
                    onChange={(e) => set("lunch_enabled", e.target.checked)} className="sr-only peer" />
                  <div className="w-9 h-5 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary" />
                </label>
              </div>
              {formData.lunch_enabled && (
                <div className="relative">
                  <Clock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" />
                  <input type="time" value={formData.lunch_time || ""}
                    onChange={(e) => set("lunch_time", e.target.value)}
                    className="w-full bg-[#F8F9FC] border border-border/80 pl-10 pr-4 py-2.5 rounded-xl text-xs font-semibold outline-none focus:border-primary transition-colors" />
                </div>
              )}
            </div>

            {/* Dinner */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-bold text-textSecondary uppercase tracking-wider flex items-center gap-1.5">
                  🌙 Dinner
                </label>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" checked={!!formData.dinner_enabled}
                    onChange={(e) => set("dinner_enabled", e.target.checked)} className="sr-only peer" />
                  <div className="w-9 h-5 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary" />
                </label>
              </div>
              {formData.dinner_enabled && (
                <div className="relative">
                  <Clock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" />
                  <input type="time" value={formData.dinner_time || ""}
                    onChange={(e) => set("dinner_time", e.target.value)}
                    className="w-full bg-[#F8F9FC] border border-border/80 pl-10 pr-4 py-2.5 rounded-xl text-xs font-semibold outline-none focus:border-primary transition-colors" />
                </div>
              )}
            </div>

            {/* Token System */}
            <label className="flex items-start gap-3 cursor-pointer p-3 rounded-xl border border-border/50 hover:bg-[#F8F9FC] transition-colors">
              <input type="checkbox" checked={!!formData.token_system_enabled}
                onChange={(e) => set("token_system_enabled", e.target.checked)}
                className="mt-1 accent-primary w-4 h-4" />
              <div>
                <span className="flex items-center gap-1.5 text-xs font-bold text-textPrimary">
                  <ShieldCheck size={13} className="text-primary" /> 4-Digit Token Verification
                </span>
                <span className="block text-[10px] font-semibold text-textMuted mt-0.5">
                  Residents use their permanent 4-digit OTP to claim meals at the dining counter.
                </span>
              </div>
            </label>
          </div>

          {/* Save Button */}
          <div className="pt-4 border-t border-border/60 flex justify-end">
            <button onClick={handleSave} disabled={isSaving}
              className="flex items-center gap-2 px-6 py-3 bg-accent hover:bg-accent/90 text-white rounded-xl text-xs font-extrabold uppercase tracking-widest transition-all outline-none disabled:opacity-50 shadow-[0_4px_15px_rgba(255,140,66,0.2)]">
              {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              Save Configuration
            </button>
          </div>
        </div>
      ) : (
        /* RESIDENT READ-ONLY VIEW WITH LIVE COUNTDOWN */
        <div className="space-y-3">
          <ResidentMealRow emoji="🌅" label="Breakfast" time={formData.breakfast_time} enabled={!!formData.breakfast_enabled} />
          <ResidentMealRow emoji="☀️" label="Lunch" time={formData.lunch_time} enabled={!!formData.lunch_enabled} />
          <ResidentMealRow emoji="🌙" label="Dinner" time={formData.dinner_time} enabled={!!formData.dinner_enabled} />
          {!formData.breakfast_enabled && !formData.lunch_enabled && !formData.dinner_enabled && (
            <p className="text-center text-xs text-textMuted font-semibold py-4">No meals scheduled</p>
          )}
        </div>
      )}
    </div>
  );
}
