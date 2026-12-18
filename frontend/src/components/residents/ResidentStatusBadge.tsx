import React from "react";

interface ResidentStatusBadgeProps {
  status: "active" | "checked_out" | "on_leave" | "notice_period";
}

export default function ResidentStatusBadge({ status }: ResidentStatusBadgeProps) {
  const configs = {
    active: {
      bg: "bg-[#EDFDF3]",
      text: "text-[#34C759]",
      dot: "bg-[#34C759]",
      label: "Active",
    },
    checked_out: {
      bg: "bg-[#F3F4F6]",
      text: "text-[#6B7280]",
      dot: "bg-[#6B7280]",
      label: "Checked Out",
    },
    on_leave: {
      bg: "bg-[#EEF3FF]",
      text: "text-[#4F7CFF]",
      dot: "bg-[#4F7CFF]",
      label: "On Leave",
    },
    notice_period: {
      bg: "bg-[#FFF8ED]",
      text: "text-[#FFB800]",
      dot: "bg-[#FFB800]",
      label: "Notice Period",
    },
  };

  const config = configs[status] || configs.active;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold select-none ${config.bg} ${config.text}`}
      style={{ borderRadius: "50px" }}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${config.dot}`} />
      <span className="text-[12px] font-medium leading-none">{config.label}</span>
    </span>
  );
}
