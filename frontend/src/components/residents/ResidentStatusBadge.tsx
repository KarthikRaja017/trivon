import React from "react";

interface ResidentStatusBadgeProps {
  status: "active" | "checked_out" | "on_leave" | "notice_period";
}

export default function ResidentStatusBadge({ status }: ResidentStatusBadgeProps) {
  const configs = {
    active: {
      bg: "bg-[#E6F7EC]",
      text: "text-[#16A34A]",
      dot: "bg-[#16A34A]",
      label: "Active",
    },
    checked_out: {
      bg: "bg-[#FBF1E8]",
      text: "text-[#5B6472]",
      dot: "bg-[#5B6472]",
      label: "Checked Out",
    },
    on_leave: {
      bg: "bg-[#FFF3E8]",
      text: "text-[#FF6B00]",
      dot: "bg-[#FF6B00]",
      label: "On Leave",
    },
    notice_period: {
      bg: "bg-[#FFF6E0]",
      text: "text-[#D97706]",
      dot: "bg-[#D97706]",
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
