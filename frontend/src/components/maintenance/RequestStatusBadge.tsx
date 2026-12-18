import React from "react";

interface RequestStatusBadgeProps {
  status: "open" | "assigned" | "in_progress" | "on_hold" | "resolved" | "closed" | "cancelled" | string;
}

export default function RequestStatusBadge({ status }: RequestStatusBadgeProps) {
  let bg = "bg-gray-100 text-gray-700";
  let label = status;

  switch (status) {
    case "open":
      bg = "bg-[#FFF1F0] text-[#FF3B30]";
      label = "Open";
      break;
    case "assigned":
      bg = "bg-sky-50 text-sky-600";
      label = "Assigned";
      break;
    case "in_progress":
      bg = "bg-primary/8 text-primary";
      label = "In Progress";
      break;
    case "on_hold":
      bg = "bg-[#FFF8ED] text-[#FFB800]";
      label = "On Hold";
      break;
    case "resolved":
      bg = "bg-[#EDFDF3] text-[#34C759]";
      label = "Resolved";
      break;
    case "closed":
      bg = "bg-gray-200 text-gray-500";
      label = "Closed";
      break;
    case "cancelled":
      bg = "bg-gray-100 text-gray-400";
      label = "Cancelled";
      break;
  }

  return (
    <span className={`inline-flex items-center justify-center text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full select-none ${bg}`}>
      {label}
    </span>
  );
}
