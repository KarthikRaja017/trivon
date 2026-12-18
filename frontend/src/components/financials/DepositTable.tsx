"use client";

import React from "react";
import { SecurityDeposit } from "../../types/financials";
import { formatIndianCurrency } from "../dashboard/RentSummaryWidget";
import { ShieldCheck, Undo2 } from "lucide-react";

interface DepositTableProps {
  deposits: SecurityDeposit[];
  loading: boolean;
  onRefundClick?: (deposit: SecurityDeposit) => void;
  userRole?: string;
}

export default function DepositTable({
  deposits,
  loading,
  onRefundClick,
  userRole = "owner",
}: DepositTableProps) {
  if (loading) {
    return (
      <div className="w-full bg-white rounded-2xl border border-border/80 p-8 flex items-center justify-center min-h-[300px]">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary" />
      </div>
    );
  }

  if (deposits.length === 0) {
    return (
      <div className="w-full bg-white rounded-2xl border border-border/80 p-12 text-center select-none">
        <div className="w-12 h-12 bg-primary/8 text-primary flex items-center justify-center rounded-full mx-auto mb-4">
          <ShieldCheck size={22} className="stroke-[2]" />
        </div>
        <h5 className="font-bold text-textPrimary text-sm uppercase tracking-wider">No Security Deposits</h5>
        <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-1">
          No security deposit accounts have been initialized yet.
        </p>
      </div>
    );
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "held":
        return <span className="inline-flex items-center justify-center text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full bg-primary/8 text-primary select-none">Active Held</span>;
      case "fully_refunded":
        return <span className="inline-flex items-center justify-center text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full bg-[#EDFDF3] text-[#34C759] select-none">Refunded</span>;
      case "partially_refunded":
        return <span className="inline-flex items-center justify-center text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full bg-[#FFF8ED] text-[#FFB800] select-none">Partial</span>;
      default:
        return <span className="inline-flex items-center justify-center text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full bg-gray-100 text-gray-600 select-none">{status}</span>;
    }
  };

  const isStaffOrOwner = userRole === "owner" || userRole === "staff";

  return (
    <div className="w-full bg-white rounded-2xl border border-border/80 shadow-sm overflow-hidden select-none">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border/60 bg-hoverBg/40 text-[10px] font-extrabold text-textMuted uppercase tracking-wider">
              <th className="py-4 px-5">Resident</th>
              <th className="py-4 px-4 text-center">Room</th>
              <th className="py-4 px-4 text-right">Deposit Held</th>
              <th className="py-4 px-4">Paid Date</th>
              <th className="py-4 px-4 text-center">Status</th>
              <th className="py-4 px-4 text-right">Refunded Amt</th>
              <th className="py-4 px-4">Refund Date</th>
              <th className="py-4 px-5 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60 text-xs font-semibold text-textSecondary">
            {deposits.map((dep) => (
              <tr key={dep.id} className="hover:bg-hoverBg/20 transition-colors">
                {/* Resident */}
                <td className="py-3.5 px-5 font-bold text-textPrimary">
                  {dep.resident_name || "Resident"}
                </td>
                
                {/* Room */}
                <td className="py-3.5 px-4 text-center font-bold text-textPrimary">
                  Room {dep.room || "—"}
                </td>
                
                {/* Amount Held */}
                <td className="py-3.5 px-4 text-right font-mono font-bold text-textPrimary text-sm">
                  {formatIndianCurrency(dep.amount)}
                </td>
                
                {/* Paid Date */}
                <td className="py-3.5 px-4 font-medium text-textSecondary">
                  {new Date(dep.paid_date).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </td>
                
                {/* Status */}
                <td className="py-3.5 px-4 text-center">
                  {getStatusBadge(dep.status)}
                </td>
                
                {/* Refunded Amount */}
                <td className="py-3.5 px-4 text-right font-mono font-bold text-success text-sm">
                  {dep.refund_amount > 0 ? formatIndianCurrency(dep.refund_amount) : "—"}
                </td>
                
                {/* Refund Date */}
                <td className="py-3.5 px-4 font-medium text-textSecondary">
                  {dep.refund_date ? new Date(dep.refund_date).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  }) : "—"}
                </td>
                
                {/* Actions */}
                <td className="py-3.5 px-5 text-center">
                  {isStaffOrOwner && dep.status === "held" && onRefundClick ? (
                    <button
                      onClick={() => onRefundClick(dep)}
                      className="p-1.5 hover:bg-success/8 text-success rounded-lg transition-colors inline-flex items-center gap-1 font-bold text-[10px] uppercase tracking-wider"
                      title="Issue Refund"
                    >
                      <Undo2 size={13} />
                      Refund
                    </button>
                  ) : (
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-textMuted select-none">
                      Complete
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
