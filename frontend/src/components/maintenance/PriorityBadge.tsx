import React from "react";

interface PriorityBadgeProps {
  priority: "low" | "medium" | "high" | "urgent" | string;
}

export default function PriorityBadge({ priority }: PriorityBadgeProps) {
  let bg = "bg-gray-100 text-gray-700";
  let label = priority;

  switch (priority) {
    case "urgent":
      bg = "bg-[#FFEDEF] text-[#DC2626]";
      label = "Urgent";
      break;
    case "high":
      bg = "bg-orange-50 text-orange-600";
      label = "High";
      break;
    case "medium":
      bg = "bg-[#FFF6E0] text-[#D97706]";
      label = "Medium";
      break;
    case "low":
      bg = "bg-[#E6F7EC] text-[#16A34A]";
      label = "Low";
      break;
  }

  return (
    <span className={`inline-flex items-center justify-center text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full select-none ${bg}`}>
      {label}
    </span>
  );
}
