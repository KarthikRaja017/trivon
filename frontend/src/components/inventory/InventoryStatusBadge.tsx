import React from "react";

interface InventoryStatusBadgeProps {
  status: "in_stock" | "low_stock" | "out_of_stock";
}

export default function InventoryStatusBadge({ status }: InventoryStatusBadgeProps) {
  let bg = "bg-[#E6F7EC] border-[#C9EED6]";
  let text = "text-[#15803D]";
  let label = "In Stock";

  if (status === "low_stock") {
    bg = "bg-[#FFF6E0] border-[#FFE9B3]";
    text = "text-[#B45309]";
    label = "Low Stock";
  } else if (status === "out_of_stock") {
    bg = "bg-[#FFEDEF] border-[#FFD6DC]";
    text = "text-[#B91C1C]";
    label = "Out of Stock";
  }

  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wide border ${bg} ${text}`}
    >
      <span className="w-1 h-1 rounded-full bg-current mr-1.5 animate-pulse" />
      {label}
    </span>
  );
}
