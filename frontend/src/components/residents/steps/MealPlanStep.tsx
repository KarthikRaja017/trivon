import React from "react";
import { UseFormSetValue, UseFormWatch } from "react-hook-form";
import { Utensils, Check, HelpCircle, Calendar, Loader2 } from "lucide-react";
import { useGetMealPlan } from "../../../hooks/food/useMealPlan";
import { useGetFoodMenu } from "../../../hooks/food/useFoodMenu";

interface MealPlanStepProps {
  setValue: UseFormSetValue<any>;
  watch: UseFormWatch<any>;
}

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function MealPlanStep({ setValue, watch }: MealPlanStepProps) {
  const mealOpted = watch("meal_opted");
  const breakfastOpted = watch("breakfast_opted");
  const lunchOpted = watch("lunch_opted");
  const dinnerOpted = watch("dinner_opted");

  // Fetch dynamic prices from admin's Food Settings
  const { data: mealPlan, isLoading: isPlanLoading } = useGetMealPlan();

  // Fetch weekly food menu
  const { data: menuList, isLoading: isMenuLoading } = useGetFoodMenu();

  // Use admin-configured pricing, fallback to defaults
  const prices = {
    breakfast: Number(mealPlan?.monthly_breakfast_fee) || 1500,
    lunch: Number(mealPlan?.monthly_lunch_fee) || 2000,
    dinner: Number(mealPlan?.monthly_dinner_fee) || 2000,
  };
  const comboDiscount = Number(mealPlan?.monthly_meal_discount || mealPlan?.meal_combo_discount) || 1000;

  const handleMealToggle = (
    field: "breakfast_opted" | "lunch_opted" | "dinner_opted",
    currentVal: boolean
  ) => {
    const newVal = !currentVal;
    setValue(field, newVal);
    setTimeout(() => {
      const b = field === "breakfast_opted" ? newVal : breakfastOpted;
      const l = field === "lunch_opted" ? newVal : lunchOpted;
      const d = field === "dinner_opted" ? newVal : dinnerOpted;
      setValue("meal_opted", b || l || d);
    }, 0);
  };

  const handleMasterToggle = (val: boolean) => {
    setValue("meal_opted", val);
    setValue("breakfast_opted", val);
    setValue("lunch_opted", val);
    setValue("dinner_opted", val);
  };

  // Calculations
  let subtotal = 0;
  if (breakfastOpted) subtotal += prices.breakfast;
  if (lunchOpted) subtotal += prices.lunch;
  if (dinnerOpted) subtotal += prices.dinner;

  const isCombo = breakfastOpted && lunchOpted && dinnerOpted;
  const discount = isCombo ? comboDiscount : 0;
  const totalMealCost = subtotal - discount;

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-bold text-textPrimary">Meal Plan Subscription</h3>
        <p className="text-xs text-textSecondary">
          Configure the resident's daily mess/meals subscription.
        </p>
      </div>

      {/* Master Toggle Banner */}
      <div
        onClick={() => handleMasterToggle(!mealOpted)}
        className={`p-4 rounded-xl border border-dashed text-left cursor-pointer transition-all flex justify-between items-center select-none ${
          mealOpted
            ? "bg-[#F0F4FF] border-[#4F7CFF]/50 text-[#4F7CFF]"
            : "bg-[#F8F9FC] border-border text-textSecondary hover:bg-white hover:border-gray-400"
        }`}
      >
        <div className="flex items-center gap-3">
          <div className={`p-2.5 rounded-lg ${mealOpted ? "bg-[#4F7CFF]/15 text-[#4F7CFF]" : "bg-gray-100 text-gray-500"}`}>
            <Utensils size={18} />
          </div>
          <div>
            <h4 className="font-bold text-sm text-textPrimary">Subscribe to PG Meals</h4>
            <p className="text-xs text-textSecondary">
              Enable breakfast, lunch, and dinner services for this resident.
            </p>
          </div>
        </div>
        <div
          className={`w-10 h-6 flex items-center rounded-full p-1 cursor-pointer transition-all duration-300 ${
            mealOpted ? "bg-[#4F7CFF]" : "bg-gray-200"
          }`}
        >
          <div
            className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-all duration-300 ${
              mealOpted ? "translate-x-4" : "translate-x-0"
            }`}
          />
        </div>
      </div>

      {/* Individual Meal Choices */}
      {mealOpted && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 animate-fadeIn">
          {/* Breakfast */}
          <div
            onClick={() => handleMealToggle("breakfast_opted", breakfastOpted)}
            className={`p-4 rounded-xl border-1.5 cursor-pointer text-left transition-all relative select-none ${
              breakfastOpted
                ? "bg-[#EDFDF3]/30 border-success/40"
                : "bg-white border-border opacity-70 hover:opacity-100"
            }`}
          >
            {breakfastOpted && (
              <div className="absolute top-3 right-3 bg-success text-white p-0.5 rounded-full">
                <Check size={10} className="stroke-[3]" />
              </div>
            )}
            <h5 className="font-bold text-sm text-textPrimary">Breakfast</h5>
            <p className="text-[11px] text-textSecondary mt-1 leading-relaxed">
              {mealPlan?.breakfast_time
                ? `Serving: ${mealPlan.breakfast_time.substring(0, 5)}`
                : "Serving: 7:30 AM - 9:30 AM"}
              <br />
              Healthy morning starters.
            </p>
            <div className="mt-4 pt-2 border-t border-border flex justify-between items-center text-xs">
              <span className="font-semibold text-textSecondary">Cost</span>
              {isPlanLoading ? (
                <Loader2 size={12} className="animate-spin text-textMuted" />
              ) : (
                <span className="font-bold text-textPrimary">
                  ₹{prices.breakfast.toLocaleString("en-IN")} / mo
                </span>
              )}
            </div>
          </div>

          {/* Lunch */}
          <div
            onClick={() => handleMealToggle("lunch_opted", lunchOpted)}
            className={`p-4 rounded-xl border-1.5 cursor-pointer text-left transition-all relative select-none ${
              lunchOpted
                ? "bg-[#EDFDF3]/30 border-success/40"
                : "bg-white border-border opacity-70 hover:opacity-100"
            }`}
          >
            {lunchOpted && (
              <div className="absolute top-3 right-3 bg-success text-white p-0.5 rounded-full">
                <Check size={10} className="stroke-[3]" />
              </div>
            )}
            <h5 className="font-bold text-sm text-textPrimary">Lunch</h5>
            <p className="text-[11px] text-textSecondary mt-1 leading-relaxed">
              {mealPlan?.lunch_time
                ? `Serving: ${mealPlan.lunch_time.substring(0, 5)}`
                : "Serving: 12:30 PM - 2:30 PM"}
              <br />
              Full meals & curated sides.
            </p>
            <div className="mt-4 pt-2 border-t border-border flex justify-between items-center text-xs">
              <span className="font-semibold text-textSecondary">Cost</span>
              {isPlanLoading ? (
                <Loader2 size={12} className="animate-spin text-textMuted" />
              ) : (
                <span className="font-bold text-textPrimary">
                  ₹{prices.lunch.toLocaleString("en-IN")} / mo
                </span>
              )}
            </div>
          </div>

          {/* Dinner */}
          <div
            onClick={() => handleMealToggle("dinner_opted", dinnerOpted)}
            className={`p-4 rounded-xl border-1.5 cursor-pointer text-left transition-all relative select-none ${
              dinnerOpted
                ? "bg-[#EDFDF3]/30 border-success/40"
                : "bg-white border-border opacity-70 hover:opacity-100"
            }`}
          >
            {dinnerOpted && (
              <div className="absolute top-3 right-3 bg-success text-white p-0.5 rounded-full">
                <Check size={10} className="stroke-[3]" />
              </div>
            )}
            <h5 className="font-bold text-sm text-textPrimary">Dinner</h5>
            <p className="text-[11px] text-textSecondary mt-1 leading-relaxed">
              {mealPlan?.dinner_time
                ? `Serving: ${mealPlan.dinner_time.substring(0, 5)}`
                : "Serving: 7:30 PM - 9:30 PM"}
              <br />
              Balanced evening dining.
            </p>
            <div className="mt-4 pt-2 border-t border-border flex justify-between items-center text-xs">
              <span className="font-semibold text-textSecondary">Cost</span>
              {isPlanLoading ? (
                <Loader2 size={12} className="animate-spin text-textMuted" />
              ) : (
                <span className="font-bold text-textPrimary">
                  ₹{prices.dinner.toLocaleString("en-IN")} / mo
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Cost Breakdown */}
      {mealOpted && (breakfastOpted || lunchOpted || dinnerOpted) && (
        <div className="p-5 rounded-2xl bg-[#F8F9FC] border border-border text-left space-y-3.5 animate-fadeIn">
          <h4 className="text-xs font-bold text-textPrimary uppercase tracking-wider">
            Monthly Cost Breakdown
          </h4>

          <div className="space-y-2 text-xs text-textSecondary">
            {breakfastOpted && (
              <div className="flex justify-between">
                <span>Breakfast Plan</span>
                <span className="font-medium text-textPrimary">₹{prices.breakfast.toLocaleString("en-IN")}</span>
              </div>
            )}
            {lunchOpted && (
              <div className="flex justify-between">
                <span>Lunch Plan</span>
                <span className="font-medium text-textPrimary">₹{prices.lunch.toLocaleString("en-IN")}</span>
              </div>
            )}
            {dinnerOpted && (
              <div className="flex justify-between">
                <span>Dinner Plan</span>
                <span className="font-medium text-textPrimary">₹{prices.dinner.toLocaleString("en-IN")}</span>
              </div>
            )}
            {isCombo && (
              <div className="flex justify-between text-success font-semibold">
                <span>Full Meal Board Discount (All Meals)</span>
                <span>- ₹{comboDiscount.toLocaleString("en-IN")}</span>
              </div>
            )}
          </div>

          <div className="border-t border-border pt-3.5 flex justify-between items-center">
            <span className="text-sm font-bold text-textPrimary">Total Monthly Mess Bill</span>
            <span className="text-base font-extrabold text-[#4F7CFF]">
              {new Intl.NumberFormat("en-IN", {
                style: "currency",
                currency: "INR",
                maximumFractionDigits: 0,
              }).format(totalMealCost)}
            </span>
          </div>

          {isCombo && (
            <div className="bg-[#EDFDF3] text-success rounded-xl p-3 border border-success/20 text-xs font-semibold flex items-center gap-2">
              <HelpCircle size={14} className="shrink-0" />
              <span>Awesome! You saved ₹{comboDiscount.toLocaleString("en-IN")} on the Full Board Meal Combo!</span>
            </div>
          )}
        </div>
      )}

      {/* Weekly Menu Timetable */}
      <div className="rounded-2xl border border-border overflow-hidden">
        <div className="bg-[#F0F4FF] px-5 py-3 flex items-center gap-2 border-b border-border">
          <Calendar size={15} className="text-primary" />
          <h4 className="text-xs font-extrabold text-textPrimary uppercase tracking-wider">
            This Week's Food Menu
          </h4>
          <span className="ml-auto text-[10px] font-bold text-textMuted uppercase tracking-wider">
            Preview what you'll eat
          </span>
        </div>

        {isMenuLoading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 size={22} className="animate-spin text-primary" />
          </div>
        ) : !menuList || menuList.length === 0 ? (
          <div className="py-8 text-center">
            <Utensils size={28} className="text-textMuted mx-auto stroke-[1.5]" />
            <p className="text-[11px] text-textMuted font-medium mt-2">
              No menu has been configured yet.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[500px]">
              <thead>
                <tr className="bg-[#F8F9FC] border-b border-border/80">
                  <th className="p-3 text-[10px] font-extrabold text-textSecondary uppercase tracking-widest w-16">Day</th>
                  <th className="p-3 text-[10px] font-extrabold text-textSecondary uppercase tracking-widest">
                    🌅 Breakfast
                  </th>
                  <th className="p-3 text-[10px] font-extrabold text-textSecondary uppercase tracking-widest">
                    ☀️ Lunch
                  </th>
                  <th className="p-3 text-[10px] font-extrabold text-textSecondary uppercase tracking-widest">
                    🌙 Dinner
                  </th>
                </tr>
              </thead>
              <tbody>
                {DAY_LABELS.map((dayLabel, idx) => {
                  const dayMenu = menuList.find((m) => m.day_of_week === idx);
                  return (
                    <tr
                      key={idx}
                      className="border-b border-border/40 hover:bg-slate-50/50 transition-colors"
                    >
                      <td className="p-3">
                        <span className="inline-flex items-center justify-center bg-primary/10 text-primary text-[10px] font-extrabold rounded-lg px-2.5 py-1 uppercase tracking-wider">
                          {dayLabel}
                        </span>
                      </td>
                      <td className="p-3 text-xs text-textSecondary">
                        {dayMenu?.breakfast_items || (
                          <span className="text-textMuted italic text-[11px]">Not set</span>
                        )}
                      </td>
                      <td className="p-3 text-xs text-textSecondary">
                        {dayMenu?.lunch_items || (
                          <span className="text-textMuted italic text-[11px]">Not set</span>
                        )}
                      </td>
                      <td className="p-3 text-xs text-textSecondary">
                        {dayMenu?.dinner_items || (
                          <span className="text-textMuted italic text-[11px]">Not set</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
