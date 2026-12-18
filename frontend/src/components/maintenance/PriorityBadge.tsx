import React from "react";

interface PriorityBadgeProps {
  priority: "low" | "medium" | "high" | "urgent" | string;
}

export default function PriorityBadge({ priority }: PriorityBadgeProps) {
  let bg = "bg-gray-100 text-gray-700";
  let label = priority;

  switch (priority) {
    case "urgent":
      bg = "bg-[#FFF1F0] text-[#FF3B30]";
      label = "Urgent";
      break;
    case "high":
      bg = "bg-orange-50 text-orange-600";
      label = "High";
      break;
    case "medium":
      bg = "bg-[#FFF8ED] text-[#FFB800]";
      label = "Medium";
      break;
    case "low":
      bg = "bg-[#EDFDF3] text-[#34C759]";
      label = "Low";
      break;
  }

  return (
    <span className={`inline-flex items-center justify-center text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full select-none ${bg}`}>
      {label}
    </span>
  );
}
