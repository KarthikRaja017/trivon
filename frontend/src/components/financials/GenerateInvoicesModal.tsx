"use client";

import React, { useState } from "react";
import Portal from "../ui/Portal";
import { X, Sparkles, AlertCircle } from "lucide-react";
import LoadingButton from "../ui/LoadingButton";

interface GenerateInvoicesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGenerate: (
    month: number,
    year: number,
    dueDate: string,
    includeMeals: boolean,
    lateFee: number
  ) => { success: boolean; count: number };
}

export default function GenerateInvoicesModal({
  isOpen,
  onClose,
  onGenerate,
}: GenerateInvoicesModalProps) {
  const [month, setMonth] = useState<number>(new Date().getMonth() + 1);
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [dueDate, setDueDate] = useState<string>("");
  const [includeMeals, setIncludeMeals] = useState<boolean>(true);
  const [lateFee, setLateFee] = useState<number>(100);
  const [loading, setLoading] = useState(false);
  const [successCount, setSuccessCount] = useState<number | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dueDate) return;

    setLoading(true);
    setTimeout(() => {
      const res = onGenerate(month, year, dueDate, includeMeals, lateFee);
      setLoading(false);
      if (res.success) {
        setSuccessCount(res.count);
        setTimeout(() => {
          setSuccessCount(null);
          onClose();
        }, 1500);
      }
    }, 1200);
  };

  const months = [
    { value: 1, name: "January" },
    { value: 2, name: "February" },
    { value: 3, name: "March" },
    { value: 4, name: "April" },
    { value: 5, name: "May" },
    { value: 6, name: "June" },
    { value: 7, name: "July" },
    { value: 8, name: "August" },
    { value: 9, name: "September" },
    { value: 10, name: "October" },
    { value: 11, name: "November" },
    { value: 12, name: "December" },
  ];

  return (
    <Portal>
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none">
      {/* Backdrop overlay */}
      <div 
        onClick={onClose}
        className="absolute inset-0 bg-black/40 backdrop-blur-md transition-opacity" 
      />

      {/* Modal Dialog Content */}
      <div className="relative bg-white w-full max-w-md rounded-2xl border border-border shadow-2xl p-6 overflow-hidden animate-in fade-in zoom-in duration-200">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-border/80">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary/10 text-primary rounded-lg flex items-center justify-center">
              <Sparkles size={16} />
            </div>
            <div>
              <h3 className="font-bold text-textPrimary text-base uppercase tracking-wider">
                Generate Invoices
              </h3>
              <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
                Automated Bulk Rent Billing
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 hover:bg-hoverBg text-textSecondary hover:text-textPrimary rounded-xl transition-colors outline-none"
          >
            <X size={18} />
          </button>
        </div>

        {successCount !== null ? (
          <div className="py-12 text-center">
            <div className="w-12 h-12 bg-success/8 text-success flex items-center justify-center rounded-full mx-auto mb-4 animate-bounce">
              ✓
            </div>
            <h5 className="font-extrabold text-success text-sm uppercase tracking-widest">Invoices Created!</h5>
            <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-1.5">
              Successfully generated invoices for {successCount} active residents.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-4 font-sans text-xs">
            
            {/* Warning Callout Box */}
            <div className="bg-[#FFF6E0] border border-[#D97706]/25 rounded-xl p-3 flex gap-2.5">
              <AlertCircle className="text-[#D97706] shrink-0 stroke-[2]" size={16} />
              <p className="text-[10px] font-bold text-[#A87300] uppercase tracking-wider leading-relaxed">
                This will automatically generate draft monthly invoices for all active resident profiles in the PG matching the selections.
              </p>
            </div>

            {/* Billing Period Selector */}
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                  Billing Month
                </label>
                <select
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors"
                >
                  {months.map((m) => (
                    <option key={m.value} value={m.value}>{m.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                  Billing Year
                </label>
                <select
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors"
                >
                  <option value={2025}>2025</option>
                  <option value={2026}>2026</option>
                  <option value={2027}>2027</option>
                </select>
              </div>
            </div>

            {/* Include Meals Checkbox */}
            <div className="flex items-center justify-between bg-[#FFFDFB] border border-border/60 p-3.5 rounded-xl">
              <div>
                <span className="block font-bold text-textPrimary">Include Food Package</span>
                <span className="block text-[10px] text-textMuted uppercase tracking-wider mt-0.5">
                  Auto-append resident meal plan charges
                </span>
              </div>
              <input
                type="checkbox"
                checked={includeMeals}
                onChange={(e) => setIncludeMeals(e.target.checked)}
                className="w-4.5 h-4.5 border-border text-primary focus:ring-primary rounded-md cursor-pointer"
              />
            </div>

            {/* Due Date Input */}
            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                Due Date
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors"
              />
            </div>

            {/* Late Fee Input */}
            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                Late Fee Grace Amount (₹)
              </label>
              <input
                type="number"
                min={0}
                required
                value={lateFee}
                onChange={(e) => setLateFee(Number(e.target.value))}
                className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors font-mono"
              />
            </div>

            {/* Actions Footer */}
            <div className="flex justify-end gap-2.5 pt-3 border-t border-border/60">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 border border-border hover:bg-hoverBg text-textSecondary rounded-xl font-bold uppercase tracking-wider transition-colors outline-none"
              >
                Cancel
              </button>
              <LoadingButton
                type="submit"
                isLoading={loading}
                className="bg-primary hover:bg-primary/90 text-white px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none"
              >
                Generate Now
              </LoadingButton>
            </div>

          </form>
        )}

      </div>
    </div>
    </Portal>
  );
}
