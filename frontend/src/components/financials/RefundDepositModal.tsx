"use client";

import React, { useState, useEffect } from "react";
import Portal from "../ui/Portal";
import { X, ShieldAlert, Coins } from "lucide-react";
import { SecurityDeposit } from "../../types/financials";
import { formatIndianCurrency } from "./RecordPaymentModal";

interface RefundDepositModalProps {
  isOpen: boolean;
  onClose: () => void;
  deposit: SecurityDeposit | null;
  onRefund: (depositId: string, refundAmount: number, deductions: string, date: string) => void;
}

export default function RefundDepositModal({ isOpen, onClose, deposit, onRefund }: RefundDepositModalProps) {
  const [refundAmount, setRefundAmount] = useState<number>(0);
  const [deductions, setDeductions] = useState("");
  const [refundDate, setRefundDate] = useState(new Date().toISOString().split("T")[0]);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (deposit) {
      setRefundAmount(deposit.amount);
      setDeductions("");
    }
  }, [deposit]);

  if (!isOpen || !deposit) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (refundAmount > deposit.amount) {
      alert("Refund amount cannot exceed the original security deposit amount.");
      return;
    }
    setLoading(true);
    setTimeout(() => {
      onRefund(deposit.id, refundAmount, deductions, refundDate);
      setLoading(false);
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        onClose();
      }, 1200);
    }, 850);
  };

  const calculatedDeductions = Math.max(0, deposit.amount - refundAmount);

  return (
    <Portal>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none">
        <div onClick={onClose} className="absolute inset-0 bg-black/35 backdrop-blur-[2px]" />
        
        <div className="relative bg-white w-full max-w-md rounded-2xl border border-border shadow-2xl p-6">
          <div className="flex items-center justify-between pb-4 border-b border-border/80">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-success/10 text-success rounded-lg flex items-center justify-center">
                <Coins size={16} />
              </div>
              <div>
                <h3 className="font-bold text-textPrimary text-base uppercase tracking-wider">Process Refund</h3>
                <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
                  {deposit.resident_name} · Room {deposit.room}
                </p>
              </div>
            </div>
            <button onClick={onClose} className="p-1.5 hover:bg-hoverBg text-textSecondary rounded-xl transition-colors outline-none">
              <X size={18} />
            </button>
          </div>

          {success ? (
            <div className="py-12 text-center">
              <div className="w-12 h-12 bg-success/8 text-success flex items-center justify-center rounded-full mx-auto mb-4 text-xl">✓</div>
              <h5 className="font-extrabold text-success text-sm uppercase tracking-widest">Refund Processed!</h5>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 pt-4 font-sans text-xs">
              <div className="bg-[#FFFDFB] border border-border/60 rounded-xl p-3.5 flex justify-between items-center">
                <div>
                  <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider">Deposit Held</p>
                  <p className="text-lg font-black text-textPrimary mt-0.5">{formatIndianCurrency(deposit.amount)}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider">Paid Date</p>
                  <p className="font-bold text-textSecondary mt-0.5">
                    {new Date(deposit.paid_date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Refund Amount (₹)</label>
                <input 
                  type="number" 
                  required 
                  min={0}
                  max={deposit.amount} 
                  value={refundAmount}
                  onChange={e => setRefundAmount(Number(e.target.value))}
                  className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-bold text-base outline-none focus:border-primary transition-colors font-mono" 
                />
              </div>

              {calculatedDeductions > 0 && (
                <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3 flex items-start gap-2.5 animate-fadeIn">
                  <ShieldAlert size={16} className="text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-extrabold uppercase tracking-wider text-[10px] text-amber-900">Deduction applied</p>
                    <p className="text-[10px] font-medium leading-normal mt-0.5">
                      Deducting **{formatIndianCurrency(calculatedDeductions)}** from the original security deposit. Please provide a reason below.
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                  Deduction Reasons / Remarks {calculatedDeductions > 0 && <span className="text-danger">*</span>}
                </label>
                <textarea 
                  required={calculatedDeductions > 0}
                  value={deductions} 
                  onChange={e => setDeductions(e.target.value)}
                  rows={3} 
                  placeholder="e.g. Unpaid electricity dues (₹1,500), damage to walls (₹2,000)..."
                  className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors resize-none" 
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Refund Date</label>
                <input 
                  type="date"
                  required
                  value={refundDate}
                  onChange={e => setRefundDate(e.target.value)}
                  className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" 
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-border/60">
                <button 
                  type="button" 
                  onClick={onClose}
                  className="px-4 py-2.5 border border-border hover:bg-hoverBg text-textSecondary rounded-xl font-bold uppercase tracking-wider transition-colors outline-none"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={loading}
                  className="bg-success hover:bg-success/90 text-white px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none disabled:opacity-60"
                >
                  {loading ? "Refunding..." : "Confirm Refund"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </Portal>
  );
}
