"use client";

import React, { useState } from "react";
import Portal from "../ui/Portal";
import { X, Receipt } from "lucide-react";

interface AddExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (data: { category: string; description: string; amount: number; expense_date: string; payment_method: string; vendor_name: string; notes: string }) => void;
}

export default function AddExpenseModal({ isOpen, onClose, onAdd }: AddExpenseModalProps) {
  const [category, setCategory] = useState("grocery");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState<number>(0);
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().split("T")[0]);
  const [paymentMethod, setPaymentMethod] = useState("upi");
  const [vendorName, setVendorName] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => {
      onAdd({ category, description, amount, expense_date: expenseDate, payment_method: paymentMethod, vendor_name: vendorName, notes });
      setLoading(false);
      setSuccess(true);
      setTimeout(() => { setSuccess(false); setDescription(""); setAmount(0); setVendorName(""); setNotes(""); onClose(); }, 1200);
    }, 800);
  };

  const categories = [
    { value: "grocery", label: "Grocery", emoji: "🛒" },
    { value: "electricity", label: "Electricity", emoji: "⚡" },
    { value: "water", label: "Water", emoji: "💧" },
    { value: "staff_salary", label: "Staff Salary", emoji: "👷" },
    { value: "maintenance", label: "Maintenance", emoji: "🔧" },
    { value: "repairs", label: "Repairs", emoji: "🪛" },
    { value: "internet", label: "Internet", emoji: "📶" },
    { value: "miscellaneous", label: "Other", emoji: "📦" },
  ];

  const methods = ["upi", "cash", "bank_transfer", "cheque"];

  return (
    <Portal>
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none">
      <div onClick={onClose} className="absolute inset-0 bg-black/40 backdrop-blur-md" />
      <div className="relative bg-white w-full max-w-md rounded-2xl border border-border shadow-2xl p-6 overflow-y-auto max-h-[90vh]">
        <div className="flex items-center justify-between pb-4 border-b border-border/80">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-danger/10 text-danger rounded-lg flex items-center justify-center">
              <Receipt size={16} />
            </div>
            <div>
              <h3 className="font-bold text-textPrimary text-base uppercase tracking-wider">Add Expense</h3>
              <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">Record PG Operational Cost</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-hoverBg text-textSecondary rounded-xl transition-colors outline-none"><X size={18} /></button>
        </div>
        {success ? (
          <div className="py-12 text-center">
            <div className="w-12 h-12 bg-success/8 text-success flex items-center justify-center rounded-full mx-auto mb-4 text-xl">✓</div>
            <h5 className="font-extrabold text-success text-sm uppercase tracking-widest">Expense Recorded!</h5>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-4 font-sans text-xs">
            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Expense Category</label>
              <div className="grid grid-cols-4 gap-2">
                {categories.map(c => (
                  <button key={c.value} type="button" onClick={() => setCategory(c.value)}
                    className={`p-2 rounded-xl border text-center text-[9px] font-bold uppercase tracking-wider transition-colors outline-none ${
                      category === c.value ? "border-primary bg-primary/8 text-primary" : "border-border bg-[#F8F9FC] text-textSecondary hover:border-primary/40"
                    }`}>
                    <div className="text-base mb-0.5">{c.emoji}</div>{c.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Description</label>
              <input required value={description} onChange={e => setDescription(e.target.value)}
                placeholder="e.g. Monthly groceries — May"
                className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Amount (₹)</label>
                <input type="number" required min={1} value={amount} onChange={e => setAmount(Number(e.target.value))}
                  className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-bold outline-none focus:border-primary transition-colors font-mono" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Date</label>
                <input type="date" required value={expenseDate} onChange={e => setExpenseDate(e.target.value)}
                  className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Payment Method</label>
              <div className="grid grid-cols-4 gap-2">
                {methods.map(m => (
                  <button key={m} type="button" onClick={() => setPaymentMethod(m)}
                    className={`py-2 rounded-xl border text-[9px] font-bold uppercase tracking-wider transition-colors outline-none ${
                      paymentMethod === m ? "border-primary bg-primary text-white" : "border-border bg-[#F8F9FC] text-textSecondary"
                    }`}>{m.replace("_", " ")}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Vendor Name (Optional)</label>
              <input value={vendorName} onChange={e => setVendorName(e.target.value)}
                placeholder="e.g. Fresh Mart"
                className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
            </div>
            <div className="flex justify-end gap-2.5 pt-2 border-t border-border/60">
              <button type="button" onClick={onClose}
                className="px-4 py-2.5 border border-border hover:bg-hoverBg text-textSecondary rounded-xl font-bold uppercase tracking-wider transition-colors outline-none">Cancel</button>
              <button type="submit" disabled={loading}
                className="bg-danger hover:bg-danger/90 text-white px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none disabled:opacity-60">
                {loading ? "Recording..." : "Record Expense"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
    </Portal>
  );
}
