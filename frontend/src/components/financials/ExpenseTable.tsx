"use client";

import React from "react";
import { ExpenseRecord } from "../../types/financials";
import { formatIndianCurrency } from "../dashboard/RentSummaryWidget";
import { CreditCard, Tag } from "lucide-react";

interface ExpenseTableProps {
  expenses: ExpenseRecord[];
  loading: boolean;
  onDelete?: (id: string) => void;
  userRole?: string;
}

export default function ExpenseTable({
  expenses,
  loading,
  onDelete,
  userRole = "owner",
}: ExpenseTableProps) {
  if (loading) {
    return (
      <div className="w-full bg-white rounded-2xl border border-border/80 p-8 flex items-center justify-center min-h-[300px]">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary" />
      </div>
    );
  }

  if (expenses.length === 0) {
    return (
      <div className="w-full bg-white rounded-2xl border border-border/80 p-12 text-center select-none">
        <div className="w-12 h-12 bg-primary/8 text-primary flex items-center justify-center rounded-full mx-auto mb-4">
          <Tag size={22} className="stroke-[2]" />
        </div>
        <h5 className="font-bold text-textPrimary text-sm uppercase tracking-wider">No Expenses Recorded</h5>
        <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-1">
          Add operational expenses like groceries, salaries, and repairs.
        </p>
      </div>
    );
  }

  const formatCategory = (cat: string) => {
    return cat.replace("_", " ").toUpperCase();
  };

  const getCategoryColor = (cat: string) => {
    switch (cat) {
      case "grocery": return "bg-emerald-50 text-emerald-600";
      case "electricity":
      case "water": return "bg-sky-50 text-sky-600";
      case "staff_salary": return "bg-purple-50 text-purple-600";
      case "maintenance":
      case "repairs": return "bg-amber-50 text-amber-600";
      case "rent": return "bg-rose-50 text-rose-600";
      default: return "bg-gray-100 text-gray-700";
    }
  };

  return (
    <div className="w-full bg-white rounded-2xl border border-border/80 shadow-sm overflow-hidden select-none">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border/60 bg-hoverBg/40 text-[10px] font-extrabold text-textMuted uppercase tracking-wider">
              <th className="py-4 px-5">Expense Date</th>
              <th className="py-4 px-4">Category</th>
              <th className="py-4 px-4">Description</th>
              <th className="py-4 px-4 text-right">Amount</th>
              <th className="py-4 px-4">Paid By / Method</th>
              <th className="py-4 px-5">Vendor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60 text-xs font-semibold text-textSecondary">
            {expenses.map((exp) => (
              <tr key={exp.id} className="hover:bg-hoverBg/20 transition-colors">
                {/* Date */}
                <td className="py-3.5 px-5 font-medium text-textPrimary">
                  {new Date(exp.expense_date).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </td>
                
                {/* Category Chip */}
                <td className="py-3.5 px-4">
                  <span className={`inline-flex items-center justify-center text-[9px] font-extrabold px-2.5 py-1 rounded-full ${getCategoryColor(exp.category)}`}>
                    {formatCategory(exp.category)}
                  </span>
                </td>
                
                {/* Description */}
                <td className="py-3.5 px-4 text-textPrimary max-w-[200px] truncate">
                  {exp.description}
                </td>
                
                {/* Amount */}
                <td className="py-3.5 px-4 text-right font-mono font-bold text-danger text-sm">
                  {formatIndianCurrency(exp.amount)}
                </td>
                
                {/* Method / Paid By */}
                <td className="py-3.5 px-4">
                  <span className="block font-bold text-textPrimary">
                    {exp.payment_method === "cash" ? "Cash" : (exp.paid_by || "Admin")}
                  </span>
                  <span className="block text-[10px] text-textMuted uppercase tracking-wider leading-none mt-0.5">
                    via {exp.payment_method.toUpperCase()}
                  </span>
                </td>
                
                {/* Vendor */}
                <td className="py-3.5 px-5 font-mono text-textMuted text-[11px]">
                  {exp.vendor_name || "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
