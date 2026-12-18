"use client";

import React from "react";

interface RoomStatusBadgeProps {
  status: "available" | "fully_occupied" | "maintenance" | "reserved";
}

export default function RoomStatusBadge({ status }: RoomStatusBadgeProps) {
  const configs = {
    available: {
      label: "Available",
      classes: "bg-[#EBFDF0] text-[#15803D] border-[#DCFCE7]",
      dotClass: "bg-[#22C55E]",
    },
    fully_occupied: {
      label: "Fully Occupied",
      classes: "bg-[#EEF2FF] text-[#4338CA] border-[#E0E7FF]",
      dotClass: "bg-[#6366F1]",
    },
    maintenance: {
      label: "Maintenance",
      classes: "bg-[#FEF2F2] text-[#B91C1C] border-[#FEE2E2]",
      dotClass: "bg-[#EF4444]",
    },
    reserved: {
      label: "Reserved",
      classes: "bg-[#FFFBEB] text-[#B45309] border-[#FEF3C7]",
      dotClass: "bg-[#F59E0B]",
    },
  };

  const config = configs[status] || configs.available;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold rounded-full border shadow-2xs select-none tracking-wide ${config.classes}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${config.dotClass}`} />
      {config.label}
    </span>
  );
}
