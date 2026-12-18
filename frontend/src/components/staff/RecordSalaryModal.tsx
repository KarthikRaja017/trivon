"use client";

import React, { useState, useEffect } from "react";
import Portal from "../ui/Portal";
import { X, Receipt } from "lucide-react";
import { StaffProfile } from "../../types";

interface RecordSalaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  staffList: StaffProfile[];
  preSelectedStaff?: StaffProfile | null;
  onRecord: (staffId: string, data: any) => Promise<any>;
}

export default function RecordSalaryModal({
  isOpen,
  onClose,
  staffList,
  preSelectedStaff,
  onRecord,
}: RecordSalaryModalProps) {
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [amount, setAmount] = useState<number>(0);
  const [month, setMonth] = useState<number>(new Date().getMonth() + 1); // 1-12
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split("T")[0]);
  const [paymentMethod, setPaymentMethod] = useState("upi");
  const [transactionReference, setTransactionReference] = useState("");
  const [notes, setNotes] = useState("");

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync selected staff or defaults
  useEffect(() => {
    if (preSelectedStaff) {
      setSelectedStaffId(preSelectedStaff.id);
      setAmount(preSelectedStaff.salary);
    } else if (staffList.length > 0) {
      setSelectedStaffId(staffList[0].id);
      setAmount(staffList[0].salary);
    }
  }, [preSelectedStaff, staffList, isOpen]);

  // Adjust amount when selected staff changes
  const handleStaffChange = (staffId: string) => {
    setSelectedStaffId(staffId);
    const staff = staffList.find((s) => s.id === staffId);
    if (staff) {
      setAmount(staff.salary);
    }
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaffId || !amount || !month || !year || !paymentDate || !paymentMethod) {
      setError("Please fill out all required fields.");
      return;
    }

    setLoading(true);
    setError(null);

    const payload = {
      month: Number(month),
      year: Number(year),
      amount: Number(amount),
      payment_date: paymentDate,
      payment_method: paymentMethod,
      transaction_reference: transactionReference || null,
      notes: notes || null,
    };

    const res = await onRecord(selectedStaffId, payload);
    setLoading(false);
    if (res) {
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setTransactionReference("");
        setNotes("");
        onClose();
      }, 1200);
    } else {
      setError("Failed to record salary payout. Verify that a salary payment for this month and year is not already recorded for this employee.");
    }
  };

  const methods = [
    { value: "upi", label: "UPI" },
    { value: "bank_transfer", label: "Bank Transfer" },
    { value: "cash", label: "Cash" },
    { value: "cheque", label: "Cheque" },
  ];

  const months = [
    { value: 1, label: "January" },
    { value: 2, label: "February" },
    { value: 3, label: "March" },
    { value: 4, label: "April" },
    { value: 5, label: "May" },
    { value: 6, label: "June" },
    { value: 7, label: "July" },
    { value: 8, label: "August" },
    { value: 9, label: "September" },
    { value: 10, label: "October" },
    { value: 11, label: "November" },
    { value: 12, label: "December" },
  ];

  return (
    <Portal>
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none">
      <div onClick={onClose} className="absolute inset-0 bg-black/40 backdrop-blur-md" />
      <div className="relative bg-white w-full max-w-md rounded-2xl border border-border shadow-2xl p-6">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-border/80">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-accent/10 text-accent rounded-lg flex items-center justify-center">
              <Receipt size={16} />
            </div>
            <div>
              <h3 className="font-bold text-textPrimary text-base uppercase tracking-wider">Record Salary Payout</h3>
              <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">Payroll disbursement ledger</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-hoverBg text-textSecondary rounded-xl transition-colors outline-none">
            <X size={18} />
          </button>
        </div>

        {success ? (
          <div className="py-12 text-center">
            <div className="w-12 h-12 bg-success/8 text-success flex items-center justify-center rounded-full mx-auto mb-4 text-xl font-bold font-mono">✓</div>
            <h5 className="font-extrabold text-success text-sm uppercase tracking-widest">Salary Recorded!</h5>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-4 font-sans text-xs">
            {error && (
              <div className="bg-danger/10 text-danger border border-danger/25 p-3 rounded-xl font-semibold">
                {error}
              </div>
            )}

            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Staff Member *</label>
              {preSelectedStaff ? (
                <div className="w-full bg-hoverBg border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-extrabold">
                  {preSelectedStaff.name} ({preSelectedStaff.role_title.toUpperCase()})
                </div>
              ) : (
                <select
                  value={selectedStaffId}
                  onChange={(e) => handleStaffChange(e.target.value)}
                  className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors"
                >
                  <option value="" disabled>Select employee...</option>
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.role_title.toUpperCase()}) — ₹{s.salary}/mo
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Payroll Month *</label>
                <select
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors"
                >
                  {months.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Payroll Year *</label>
                <select
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors"
                >
                  <option value={new Date().getFullYear()}>{new Date().getFullYear()}</option>
                  <option value={new Date().getFullYear() - 1}>{new Date().getFullYear() - 1}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Amount Disbursed (₹) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-bold text-sm outline-none focus:border-primary transition-colors font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Disbursement Date *</label>
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Payment Method *</label>
              <div className="grid grid-cols-4 gap-2">
                {methods.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setPaymentMethod(m.value)}
                    className={`py-2.5 rounded-xl border text-[9px] font-bold uppercase tracking-wider transition-colors outline-none ${
                      paymentMethod === m.value
                        ? "border-primary bg-primary/8 text-primary"
                        : "border-border bg-[#FFFDFB] text-textSecondary hover:border-primary/45"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Transaction Reference (Optional)</label>
              <input
                value={transactionReference}
                onChange={(e) => setTransactionReference(e.target.value)}
                placeholder="e.g. Txn ID, UTR code, Cheque No."
                className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Notes</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                placeholder="Any payroll remarks..."
                className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors resize-none"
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
                className="bg-accent hover:bg-accent/90 text-white px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none disabled:opacity-60"
              >
                {loading ? "Recording..." : "Disburse"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
    </Portal>
  );
}
