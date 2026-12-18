"use client";

import React from "react";
import { RentPayment } from "../../types/financials";
import { formatIndianCurrency } from "../dashboard/RentSummaryWidget";
import { Coins, FileSpreadsheet } from "lucide-react";

interface PaymentTableProps {
  payments: RentPayment[];
  loading: boolean;
}

export default function PaymentTable({ payments, loading }: PaymentTableProps) {
  if (loading) {
    return (
      <div className="w-full bg-white rounded-2xl border border-border/80 p-8 flex items-center justify-center min-h-[300px]">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary" />
      </div>
    );
  }

  if (payments.length === 0) {
    return (
      <div className="w-full bg-white rounded-2xl border border-border/80 p-12 text-center select-none">
        <div className="w-12 h-12 bg-primary/8 text-primary flex items-center justify-center rounded-full mx-auto mb-4">
          <Coins size={22} className="stroke-[2]" />
        </div>
        <h5 className="font-bold text-textPrimary text-sm uppercase tracking-wider">No Payments Recorded</h5>
        <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-1">
          Collect or record payments on outstanding invoices to populate logs.
        </p>
      </div>
    );
  }

  const formatMethod = (method: string) => {
    switch (method) {
      case "upi": return "UPI";
      case "cash": return "Cash";
      case "bank_transfer": return "Bank Transfer";
      case "cheque": return "Cheque";
      case "online": return "Online Gate";
      default: return method.toUpperCase();
    }
  };

  return (
    <div className="w-full bg-white rounded-2xl border border-border/80 shadow-sm overflow-hidden select-none">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border/60 bg-hoverBg/40 text-[10px] font-extrabold text-textMuted uppercase tracking-wider">
              <th className="py-4 px-5">Receipt #</th>
              <th className="py-4 px-4">Resident Name</th>
              <th className="py-4 px-4">Invoice #</th>
              <th className="py-4 px-4 text-right">Amount Paid</th>
              <th className="py-4 px-4">Payment Date</th>
              <th className="py-4 px-4">Method</th>
              <th className="py-4 px-5">Transaction Ref</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60 text-xs font-semibold text-textSecondary">
            {payments.map((pay) => (
              <tr key={pay.id} className="hover:bg-hoverBg/20 transition-colors">
                {/* Receipt # */}
                <td className="py-3.5 px-5 font-mono text-textPrimary font-bold">
                  {pay.receipt_number}
                </td>
                
                {/* Resident */}
                <td className="py-3.5 px-4 font-bold text-textPrimary">
                  {pay.resident_name || "Resident"}
                </td>
                
                {/* Invoice # */}
                <td className="py-3.5 px-4 font-mono text-textMuted">
                  {pay.invoice_number}
                </td>
                
                {/* Amount Paid */}
                <td className="py-3.5 px-4 text-right font-mono font-bold text-success text-sm">
                  {formatIndianCurrency(pay.amount_paid)}
                </td>
                
                {/* Date */}
                <td className="py-3.5 px-4 font-medium text-textSecondary">
                  {new Date(pay.payment_date).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </td>
                
                {/* Method */}
                <td className="py-3.5 px-4">
                  <span className={`inline-flex items-center justify-center text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full ${
                    pay.payment_method === "cash" 
                      ? "bg-purple-50 text-purple-600" 
                      : pay.payment_method === "upi" 
                      ? "bg-sky-50 text-sky-600"
                      : "bg-gray-100 text-gray-700"
                  }`}>
                    {formatMethod(pay.payment_method)}
                  </span>
                </td>
                
                {/* Transaction Ref */}
                <td className="py-3.5 px-5 font-mono text-textMuted text-[11px]">
                  {pay.transaction_reference || "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
