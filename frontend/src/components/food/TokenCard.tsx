import React from "react";
import { Trash2, AlertCircle, CheckCircle2, XCircle, Clock } from "lucide-react";
import { MealToken } from "../../types/food";

interface TokenCardProps {
  token: MealToken;
  onCancel?: (tokenId: string) => void;
  isCancelling?: boolean;
  role?: string;
}

export default function TokenCard({ token, onCancel, isCancelling = false, role = "resident" }: TokenCardProps) {
  const isPending = token.status === "pending";
  const isClaimed = token.status === "claimed";
  const isMissed = token.status === "missed";
  const isCancelled = token.status === "cancelled";

  // State-specific styles
  let badgeBg = "bg-[#EEF3FF] text-[#4F7CFF] border-[#4F7CFF]/10";
  let badgeText = "Pending";
  let StatusIcon = Clock;
  let borderGlow = "hover:border-[#4F7CFF]/30 hover:shadow-[0_8px_30px_rgba(79,124,255,0.06)]";
  let pinAccent = "text-[#4F7CFF]";
  let passBg = "bg-[#FBFDFF]";

  if (isClaimed) {
    badgeBg = "bg-[#EDFDF3] text-[#34C759] border-[#34C759]/10";
    badgeText = "Claimed";
    StatusIcon = CheckCircle2;
    borderGlow = "hover:border-[#34C759]/30 hover:shadow-[0_8px_30px_rgba(52,199,89,0.06)]";
    pinAccent = "text-[#34C759]";
    passBg = "bg-[#F4FDF7]/40";
  } else if (isMissed) {
    badgeBg = "bg-gray-100 text-gray-500 border-gray-200";
    badgeText = "Missed";
    StatusIcon = AlertCircle;
    borderGlow = "hover:border-gray-300 hover:shadow-[0_8px_30px_rgba(0,0,0,0.03)]";
    pinAccent = "text-gray-400";
    passBg = "bg-gray-50/20";
  } else if (isCancelled) {
    badgeBg = "bg-[#FFF1F0] text-[#FF3B30] border-[#FF3B30]/10";
    badgeText = "Cancelled";
    StatusIcon = XCircle;
    borderGlow = "hover:border-[#FF3B30]/30 hover:shadow-[0_8px_30px_rgba(255,59,48,0.06)]";
    pinAccent = "text-[#FF3B30]";
    passBg = "bg-[#FFF1F0]/10";
  }

  const mealLabel = token.meal_type.charAt(0).toUpperCase() + token.meal_type.slice(1);

  const formattedDate = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(token.date));

  return (
    <div className={`bg-white rounded-[24px] p-5 border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex flex-col justify-between min-h-[190px] select-none transition-all duration-300 relative overflow-hidden ${borderGlow}`}>
      
      {/* Visual Ticket Semi-Circle Cutouts */}
      <div className="absolute top-1/2 -left-2.5 w-5 h-5 bg-[#F8F9FC] border border-border/70 rounded-full -translate-y-1/2 z-10"></div>
      <div className="absolute top-1/2 -right-2.5 w-5 h-5 bg-[#F8F9FC] border border-border/70 rounded-full -translate-y-1/2 z-10"></div>

      {/* Top Banner: Meal label & badge status */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <span className="block text-xs font-extrabold text-textPrimary uppercase tracking-widest flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${isClaimed ? "bg-[#34C759]" : isPending ? "bg-[#4F7CFF]" : "bg-gray-400"}`}></span>
            {mealLabel} Pass
          </span>
          <span className="block text-[9px] text-textMuted font-bold uppercase tracking-wider mt-0.5">
            {formattedDate}
          </span>
        </div>

        <span className={`flex items-center gap-1.5 text-[8px] font-extrabold uppercase tracking-widest py-1 px-3 rounded-full border ${badgeBg}`}>
          <StatusIcon size={10} className="stroke-[2.5]" />
          <span>{badgeText}</span>
        </span>
      </div>

      {/* Center Box: Monospace unique code as high-fidelity coupon block */}
      <div className={`my-4 text-center py-2.5 px-4 rounded-xl border border-dashed border-border/80 relative flex items-center justify-between gap-4 ${passBg}`}>
        <div className="text-left">
          <span className="block text-[8px] text-textMuted font-bold uppercase tracking-wider">
            Verification PIN
          </span>
          <span className={`block text-xl font-black tracking-[4px] font-mono mt-0.5 ${pinAccent}`}>
            {token.token_code}
          </span>
        </div>
        
        {/* Monospace scan line simulation */}
        <div className="h-6 flex gap-[2px] items-center opacity-25 select-none">
          <span className="w-1 h-full bg-textPrimary rounded-full"></span>
          <span className="w-[1.5px] h-full bg-textPrimary rounded-full"></span>
          <span className="w-0.5 h-full bg-textPrimary rounded-full"></span>
          <span className="w-2 h-full bg-textPrimary rounded-full"></span>
          <span className="w-[0.5px] h-full bg-textPrimary rounded-full"></span>
        </div>
      </div>

      {/* Bottom Footer: Resident and Room details / cancel options */}
      <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-3">
        <div className="min-w-0">
          <span className="block font-extrabold text-textPrimary text-[11px] truncate tracking-wide">
            {token.resident_name || "Guest Resident"}
          </span>
          <span className="block text-[9px] text-textMuted font-extrabold uppercase tracking-widest mt-0.5 leading-none">
            {token.room_number ? `Room ${token.room_number}` : "Unallocated Room"}
          </span>
        </div>

        {role === "resident" && isPending && onCancel && (
          <button
            onClick={() => onCancel(token.id)}
            disabled={isCancelling}
            className="flex items-center justify-center w-7 h-7 rounded-full bg-[#FFF1F0] hover:bg-[#FF3B30] text-[#FF3B30] hover:text-white transition-all outline-none border border-[#FF3B30]/10 shadow-sm"
            title="Cancel Token"
          >
            <Trash2 size={11} className={isCancelling ? "animate-pulse" : ""} />
          </button>
        )}
      </div>

    </div>
  );
}

