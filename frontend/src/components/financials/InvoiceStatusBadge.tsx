import React from "react";

interface InvoiceStatusBadgeProps {
  status: "draft" | "sent" | "paid" | "partially_paid" | "overdue" | "cancelled" | "waived" | string;
}

export default function InvoiceStatusBadge({ status }: InvoiceStatusBadgeProps) {
  let bg = "bg-gray-100 text-gray-700";
  let label = status;

  switch (status) {
    case "paid":
      bg = "bg-[#EDFDF3] text-[#34C759]";
      label = "Paid";
      break;
    case "partially_paid":
      bg = "bg-primary/8 text-primary";
      label = "Partial";
      break;
    case "pending":
    case "sent":
      bg = "bg-[#FFF8ED] text-[#FFB800]";
      label = "Sent";
      break;
    case "overdue":
      bg = "bg-[#FFF1F0] text-[#FF3B30]";
      label = "Overdue";
      break;
    case "draft":
      bg = "bg-gray-100 text-[#6B7280]";
      label = "Draft";
      break;
    case "cancelled":
      bg = "bg-gray-100 text-gray-400 line-through";
      label = "Cancelled";
      break;
    case "waived":
      bg = "bg-purple-50 text-purple-600";
      label = "Waived";
      break;
  }

  return (
    <span className={`inline-flex items-center justify-center text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full select-none ${bg}`}>
      {label}
    </span>
  );
}
