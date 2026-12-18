"use client";

import React, { useState } from "react";
import { RentInvoice } from "../../types/financials";
import { formatIndianCurrency } from "../dashboard/RentSummaryWidget";
import InvoiceStatusBadge from "./InvoiceStatusBadge";
import { 
  Send, 
  XSquare, 
  Trash2, 
  Coins, 
  Eye,
  Calendar,
  CreditCard,
  MoreVertical
} from "lucide-react";

interface InvoiceTableProps {
  invoices: RentInvoice[];
  loading: boolean;
  onView: (id: string) => void;
  onSend?: (id: string) => void;
  onCancel?: (id: string) => void;
  onWaive?: (id: string) => void;
  onRecordPayment?: (invoice: RentInvoice) => void;
  userRole?: string;
}

export default function InvoiceTable({
  invoices,
  loading,
  onView,
  onSend,
  onCancel,
  onWaive,
  onRecordPayment,
  userRole = "owner",
}: InvoiceTableProps) {
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  
  if (loading) {
    return (
      <div className="w-full bg-white rounded-2xl border border-border/80 p-8 flex items-center justify-center min-h-[300px]">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary" />
      </div>
    );
  }

  if (invoices.length === 0) {
    return (
      <div className="w-full bg-white rounded-2xl border border-border/80 p-12 text-center select-none">
        <div className="w-12 h-12 bg-primary/8 text-primary flex items-center justify-center rounded-full mx-auto mb-4">
          <Calendar size={22} className="stroke-[2]" />
        </div>
        <h5 className="font-bold text-textPrimary text-sm uppercase tracking-wider">No Invoices Found</h5>
        <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-1">
          Adjust filters or generate new invoices to get started.
        </p>
      </div>
    );
  }

  const getMonthName = (monthNum: number) => {
    return new Date(2026, monthNum - 1).toLocaleString("en-IN", { month: "short" });
  };

  const isStaffOrOwner = userRole === "owner" || userRole === "staff";

  return (
    <div className="w-full bg-white rounded-2xl border border-border/80 shadow-sm overflow-hidden select-none">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border/60 bg-hoverBg/40 text-[10px] font-extrabold text-textMuted uppercase tracking-wider">
              <th className="py-4 px-5">Invoice #</th>
              <th className="py-4 px-4">Resident</th>
              <th className="py-4 px-4 text-center">Room</th>
              <th className="py-4 px-4 text-center">Month</th>
              <th className="py-4 px-4 text-right">Base Rent</th>
              <th className="py-4 px-4 text-right">Meals</th>
              <th className="py-4 px-4 text-right">Other/Fees</th>
              <th className="py-4 px-4 text-right">Total</th>
              <th className="py-4 px-4">Due Date</th>
              <th className="py-4 px-4 text-center">Status</th>
              <th className="py-4 px-5 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60 text-xs font-semibold text-textSecondary">
            {invoices.map((inv) => {
              const otherAndFees = (inv.other_charges || 0) + (inv.late_fee || 0) - (inv.discount || 0);
              
              return (
                <tr 
                  key={inv.id} 
                  className="hover:bg-hoverBg/20 transition-colors"
                >
                  {/* Invoice # */}
                  <td className="py-3.5 px-5 font-mono text-textPrimary font-bold">
                    {inv.invoice_number}
                  </td>
                  
                  {/* Resident Info */}
                  <td className="py-3.5 px-4">
                    <span className="block font-bold text-textPrimary text-sm">
                      {inv.resident_name || "Resident"}
                    </span>
                  </td>
                  
                  {/* Room */}
                  <td className="py-3.5 px-4 text-center font-bold text-textPrimary">
                    Room {inv.room || "—"}
                  </td>
                  
                  {/* Billing Period */}
                  <td className="py-3.5 px-4 text-center text-[11px] font-bold text-textMuted uppercase tracking-wider">
                    {getMonthName(inv.billing_month)} {inv.billing_year}
                  </td>
                  
                  {/* Rent */}
                  <td className="py-3.5 px-4 text-right font-mono font-bold text-textSecondary">
                    {formatIndianCurrency(inv.rent_amount)}
                  </td>
                  
                  {/* Meals */}
                  <td className="py-3.5 px-4 text-right font-mono font-bold text-textSecondary">
                    {inv.meal_amount > 0 ? formatIndianCurrency(inv.meal_amount) : "—"}
                  </td>
                  
                  {/* Other Fees */}
                  <td className="py-3.5 px-4 text-right font-mono font-bold text-textSecondary">
                    {otherAndFees !== 0 ? (
                      <span className={otherAndFees < 0 ? "text-success" : "text-textSecondary"}>
                        {otherAndFees < 0 ? "-" : ""}{formatIndianCurrency(Math.abs(otherAndFees))}
                      </span>
                    ) : "—"}
                  </td>
                  
                  {/* Total Amount */}
                  <td className="py-3.5 px-4 text-right font-mono font-bold text-textPrimary text-sm">
                    {formatIndianCurrency(inv.total_amount)}
                  </td>
                  
                  {/* Due Date */}
                  <td className="py-3.5 px-4 font-medium text-textSecondary">
                    {new Date(inv.due_date).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                  
                  {/* Status */}
                  <td className="py-3.5 px-4 text-center">
                    <InvoiceStatusBadge status={inv.status} />
                  </td>
                  
                  {/* Actions column */}
                  <td className="py-3.5 px-5 text-center relative">
                    <button
                      onClick={() => setActiveDropdown(activeDropdown === inv.id ? null : inv.id)}
                      className="p-1.5 hover:bg-hoverBg text-textSecondary rounded-lg transition-colors outline-none focus:ring-1 focus:ring-primary/20"
                      title="More Options"
                    >
                      <MoreVertical size={16} />
                    </button>
                    {activeDropdown === inv.id && (
                      <>
                        {/* Invisible overlay to close dropdown on outside clicks */}
                        <div 
                          onClick={() => setActiveDropdown(null)} 
                          className="fixed inset-0 z-10" 
                        />
                        <div className="absolute right-6 top-10 w-44 bg-white border border-border/80 shadow-2xl rounded-xl p-1.5 z-20 flex flex-col text-left text-xs font-bold animate-fadeIn">
                          
                          <button
                            onClick={() => { onView(inv.id); setActiveDropdown(null); }}
                            className="flex items-center gap-2 px-3 py-2 text-textSecondary hover:bg-hoverBg rounded-lg transition-colors w-full text-left"
                          >
                            <Eye size={14} className="text-textMuted" />
                            {inv.status === "paid" ? "View & Verify" : "View Invoice"}
                          </button>

                          {isStaffOrOwner && inv.status === "draft" && onSend && (
                            <button
                              onClick={() => { onSend(inv.id); setActiveDropdown(null); }}
                              className="flex items-center gap-2 px-3 py-2 text-textSecondary hover:bg-[#FFF8ED] rounded-lg transition-colors w-full text-left"
                            >
                              <Send size={14} className="text-[#FFB800]" />
                              Mark Sent
                            </button>
                          )}

                          {isStaffOrOwner && (inv.status === "draft" || inv.status === "sent" || inv.status === "overdue" || inv.status === "partially_paid") && onRecordPayment && (
                            <button
                              onClick={() => { onRecordPayment(inv); setActiveDropdown(null); }}
                              className="flex items-center gap-2 px-3 py-2 text-success hover:bg-success/8 rounded-lg transition-colors w-full text-left"
                            >
                              <Coins size={14} />
                              Record Payment
                            </button>
                          )}

                          {isStaffOrOwner && (inv.status === "draft" || inv.status === "sent" || inv.status === "overdue") && onCancel && (
                            <button
                              onClick={() => { onCancel(inv.id); setActiveDropdown(null); }}
                              className="flex items-center gap-2 px-3 py-2 text-danger hover:bg-danger/8 rounded-lg transition-colors w-full text-left border-t border-border/40 mt-1"
                            >
                              <XSquare size={14} />
                              Cancel Invoice
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
