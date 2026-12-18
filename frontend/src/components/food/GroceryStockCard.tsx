import React from "react";
import { AlertCircle, PlusCircle, CheckCircle2, ChevronRight } from "lucide-react";
import { GroceryItem } from "../../types/food";

interface GroceryStockCardProps {
  item: GroceryItem;
  onRestock?: (item: GroceryItem) => void;
  role?: string;
}

export default function GroceryStockCard({ item, onRestock, role = "staff" }: GroceryStockCardProps) {
  const { name, unit, current_stock, minimum_stock_alert, cost_per_unit } = item;

  // Stock status logic matching implementation spec:
  // - Critical: Current <= 50% of Min Alert
  // - Low: 50% < Current <= Min Alert
  // - Adequate: Current > Min Alert
  const isCritical = current_stock <= minimum_stock_alert * 0.5;
  const isLow = current_stock <= minimum_stock_alert && current_stock > minimum_stock_alert * 0.5;

  let statusText = "Adequate";
  let statusColor = "bg-[#E6F7EC] text-[#16A34A]";
  let progressBarColor = "bg-primary";
  let AlertIcon = CheckCircle2;

  if (isCritical) {
    statusText = "Critical";
    statusColor = "bg-[#FFEDEF] text-[#DC2626]";
    progressBarColor = "bg-[#DC2626]";
    AlertIcon = AlertCircle;
  } else if (isLow) {
    statusText = "Low Stock";
    statusColor = "bg-[#FFF6E0] text-[#D97706]";
    progressBarColor = "bg-[#D97706]";
    AlertIcon = AlertCircle;
  }

  // Calculate stock progress fill percentage relative to min stock alert * 2 (representing a safe ceiling)
  const safeCeiling = minimum_stock_alert * 2 || 10;
  const stockPercentage = Math.min((current_stock / safeCeiling) * 100, 100);

  return (
    <div className="bg-white p-5 rounded-card border border-border/80 shadow-[0_1px_3px_rgba(0,0,0,0.08)] select-none flex flex-col justify-between min-h-[170px] hover:shadow-md transition-all">
      
      {/* Header: Item details + Badge alert */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="font-bold text-textPrimary text-xs uppercase tracking-wider truncate">
            {name}
          </h4>
          <span className="block text-[9px] text-textMuted font-extrabold uppercase tracking-wider mt-0.5">
            Unit: {unit} • Cost: ₹{cost_per_unit}/{unit}
          </span>
        </div>

        <span className={`flex items-center gap-1 text-[8px] font-extrabold uppercase tracking-widest py-0.5 px-2 rounded-full shrink-0 ${statusColor}`}>
          <AlertIcon size={8} className="stroke-[2.5]" />
          <span>{statusText}</span>
        </span>
      </div>

      {/* Progress Bar indicator */}
      <div className="my-4 space-y-1.5">
        <div className="flex items-center justify-between text-[10px] font-bold text-textSecondary uppercase tracking-wider">
          <span>Stock Level</span>
          <span className="text-textPrimary font-extrabold">{current_stock} / {minimum_stock_alert} {unit} Min</span>
        </div>
        <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden border border-border/10">
          <div 
            className={`h-full rounded-full transition-all duration-500 ${progressBarColor}`}
            style={{ width: `${stockPercentage}%` }}
          />
        </div>
      </div>

      {/* Restock trigger action */}
      <div className="border-t border-border/60 pt-3 flex items-center justify-between">
        <span className="text-[10px] text-textMuted font-bold uppercase tracking-wider">
          Last Restocked: {new Date(item.last_restocked_at).toLocaleDateString("en-IN", { day: '2-digit', month: 'short' })}
        </span>

        {onRestock && (role === "owner" || role === "staff") && (
          <button
            onClick={() => onRestock(item)}
            className="flex items-center gap-1 text-[9px] font-extrabold text-[#FF8433] hover:text-[#FF8433]/80 uppercase tracking-widest transition-colors outline-none"
          >
            <span>Restock</span>
            <ChevronRight size={10} className="stroke-[2.5]" />
          </button>
        )}
      </div>

    </div>
  );
}
