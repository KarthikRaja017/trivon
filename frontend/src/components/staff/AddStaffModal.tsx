"use client";

import React, { useState } from "react";
import Portal from "../ui/Portal";
import { X, UserPlus, Info, CreditCard } from "lucide-react";

interface AddStaffModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (data: any) => Promise<any>;
}

export default function AddStaffModal({ isOpen, onClose, onAdd }: AddStaffModalProps) {
  const [activeTab, setActiveTab] = useState<"personal" | "bank">("personal");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [roleTitle, setRoleTitle] = useState("housekeeping");
  const [salary, setSalary] = useState<number>(12000);
  const [joiningDate, setJoiningDate] = useState(new Date().toISOString().split("T")[0]);
  const [createUserAccount, setCreateUserAccount] = useState(false);

  // Financial details
  const [panNumber, setPanNumber] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [ifscCode, setIfscCode] = useState("");

  // ID proof details
  const [idProofType, setIdProofType] = useState("aadhaar");
  const [idProofNumber, setIdProofNumber] = useState("");

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !phone || !roleTitle || !salary || !joiningDate) {
      setFormError("Please fill out all required fields.");
      setActiveTab("personal");
      return;
    }

    setLoading(true);
    setFormError(null);

    const payload = {
      name,
      email: email || null,
      phone,
      role_title: roleTitle,
      salary: Number(salary),
      joining_date: joiningDate,
      create_user_account: createUserAccount,
      pan_number: panNumber || null,
      bank_name: bankName || null,
      account_number: accountNumber || null,
      ifsc_code: ifscCode || null,
      id_proof_type: idProofType || null,
      id_proof_number: idProofNumber || null,
    };

    const res = await onAdd(payload);
    setLoading(false);
    if (res) {
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        // Reset states
        setName("");
        setEmail("");
        setPhone("");
        setRoleTitle("housekeeping");
        setSalary(12000);
        setJoiningDate(new Date().toISOString().split("T")[0]);
        setCreateUserAccount(false);
        setPanNumber("");
        setBankName("");
        setAccountNumber("");
        setIfscCode("");
        setIdProofNumber("");
        setActiveTab("personal");
        onClose();
      }, 1200);
    } else {
      setFormError("Failed to add employee. Make sure phone number or email is unique.");
    }
  };

  const rolesList = [
    { value: "housekeeping", label: "Housekeeping", emoji: "🧹" },
    { value: "chef", label: "Chef / Cook", emoji: "👨‍🍳" },
    { value: "security", label: "Security Guard", emoji: "👮" },
    { value: "manager", label: "Property Manager", emoji: "💼" },
    { value: "maintenance", label: "Electrician / Plumber", emoji: "🔧" },
    { value: "other", label: "Other Assistant", emoji: "📋" },
  ];

  return (
    <Portal>
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none">
      <div onClick={onClose} className="absolute inset-0 bg-black/40 backdrop-blur-md" />
      <div className="relative bg-white w-full max-w-lg rounded-2xl border border-border shadow-2xl p-6 overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-border/85">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary/10 text-primary rounded-lg flex items-center justify-center">
              <UserPlus size={16} />
            </div>
            <div>
              <h3 className="font-bold text-textPrimary text-base uppercase tracking-wider">Add Staff Member</h3>
              <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">Onboard PG Employee & Roster</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-hoverBg text-textSecondary rounded-xl transition-colors outline-none">
            <X size={18} />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-border/60 mt-3.5 text-xs font-bold uppercase tracking-wider">
          <button
            type="button"
            onClick={() => setActiveTab("personal")}
            className={`flex items-center gap-1.5 px-4 py-2 border-b-2 transition-colors outline-none ${
              activeTab === "personal" ? "border-primary text-primary" : "border-transparent text-textSecondary hover:text-textPrimary"
            }`}
          >
            <Info size={14} /> Personal Info
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("bank")}
            className={`flex items-center gap-1.5 px-4 py-2 border-b-2 transition-colors outline-none ${
              activeTab === "bank" ? "border-primary text-primary" : "border-transparent text-textSecondary hover:text-textPrimary"
            }`}
          >
            <CreditCard size={14} /> Financial & Bank
          </button>
        </div>

        {success ? (
          <div className="py-12 text-center">
            <div className="w-12 h-12 bg-success/8 text-success flex items-center justify-center rounded-full mx-auto mb-4 text-xl font-bold">✓</div>
            <h5 className="font-extrabold text-success text-sm uppercase tracking-widest">Employee Registered!</h5>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-4 font-sans text-xs">
            {formError && (
              <div className="bg-danger/10 text-danger border border-danger/25 p-3 rounded-xl font-semibold">
                {formError}
              </div>
            )}

            {activeTab === "personal" ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Full Name *</label>
                    <input required value={name} onChange={e => setName(e.target.value)}
                      placeholder="e.g. Ramesh Prasad"
                      className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Phone Number *</label>
                    <input required value={phone} onChange={e => setPhone(e.target.value)}
                      placeholder="10-digit mobile"
                      className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Email Address</label>
                    <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                      placeholder="e.g. ramesh@gmail.com"
                      className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Joining Date *</label>
                    <input type="date" required value={joiningDate} onChange={e => setJoiningDate(e.target.value)}
                      className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Employee Role *</label>
                  <div className="grid grid-cols-3 gap-2">
                    {rolesList.map(r => (
                      <button key={r.value} type="button" onClick={() => setRoleTitle(r.value)}
                        className={`p-2.5 rounded-xl border text-left text-[10px] font-bold uppercase tracking-wider transition-colors outline-none ${
                          roleTitle === r.value ? "border-primary bg-primary/8 text-primary" : "border-border bg-[#FFFDFB] text-textSecondary hover:border-primary/45"
                        }`}>
                        <div className="text-sm mb-0.5">{r.emoji}</div>
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Monthly Salary (₹) *</label>
                    <input type="number" required min={0} value={salary} onChange={e => setSalary(Number(e.target.value))}
                      placeholder="e.g. 15000"
                      className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-bold outline-none focus:border-primary transition-colors" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">ID Proof Type</label>
                    <select value={idProofType} onChange={e => setIdProofType(e.target.value)}
                      className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors">
                      <option value="aadhaar">Aadhaar Card</option>
                      <option value="pan">PAN Card</option>
                      <option value="voter">Voter ID Card</option>
                      <option value="driving_license">Driving License</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">ID Proof Number</label>
                    <input value={idProofNumber} onChange={e => setIdProofNumber(e.target.value)}
                      placeholder="e.g. 12-digit Aadhaar Number"
                      className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
                  </div>
                  <div className="flex items-center pt-5">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input type="checkbox" checked={createUserAccount} onChange={e => setCreateUserAccount(e.target.checked)}
                        className="rounded text-primary focus:ring-primary w-4 h-4 border-border cursor-pointer" />
                      <span className="text-[10px] font-bold text-textPrimary uppercase tracking-wider">Create Portal Login</span>
                    </label>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">PAN Card Number</label>
                    <input value={panNumber} onChange={e => setPanNumber(e.target.value)}
                      placeholder="e.g. ABCDE1234F"
                      className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors uppercase" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Bank Name</label>
                    <input value={bankName} onChange={e => setBankName(e.target.value)}
                      placeholder="e.g. State Bank of India"
                      className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Bank Account Number</label>
                    <input value={accountNumber} onChange={e => setAccountNumber(e.target.value)}
                      placeholder="e.g. 1002345678"
                      className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">IFSC Code</label>
                    <input value={ifscCode} onChange={e => setIfscCode(e.target.value)}
                      placeholder="e.g. SBIN0001234"
                      className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors uppercase" />
                  </div>
                </div>

                <div className="bg-primary/5 rounded-xl p-3.5 border border-primary/10">
                  <p className="font-extrabold text-[10px] text-primary uppercase tracking-widest leading-none mb-1">Payroll Direct Deposit Setup</p>
                  <p className="text-[10px] text-textSecondary leading-normal">
                    Setting bank details enables automated salary slips and payment receipt logging. These details will print automatically on generated payroll receipts.
                  </p>
                </div>
              </div>
            )}

            <div className="flex justify-between items-center pt-3 border-t border-border/60">
              <span className="text-[9px] font-bold text-textMuted uppercase tracking-wider">
                {activeTab === "personal" ? "Step 1 of 2: Profile" : "Step 2 of 2: Finances"}
              </span>
              <div className="flex gap-2">
                <button type="button" onClick={onClose}
                  className="px-4 py-2.5 border border-border hover:bg-hoverBg text-textSecondary rounded-xl font-bold uppercase tracking-wider transition-colors outline-none">
                  Cancel
                </button>
                <button type="submit" disabled={loading}
                  className="bg-primary hover:bg-primary/95 text-white px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none disabled:opacity-60">
                  {loading ? "Submitting..." : "Save Member"}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
    </Portal>
  );
}
