"use client";

import React, { useState, useEffect } from "react";
import Portal from "../ui/Portal";
import { X, UserPlus, Edit2 } from "lucide-react";

interface AddVendorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (data: { name: string; phone: string; specialty: string; address: string; notes: string }) => void;
  initialData?: any | null;
}

export default function AddVendorModal({ isOpen, onClose, onAdd, initialData = null }: AddVendorModalProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [specialty, setSpecialty] = useState("plumbing");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setName(initialData.name || "");
        setPhone(initialData.phone || "");
        setSpecialty(initialData.specialty || "plumbing");
        setAddress(initialData.address || "");
        setNotes(initialData.notes || "");
      } else {
        setName("");
        setPhone("");
        setSpecialty("plumbing");
        setAddress("");
        setNotes("");
      }
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => {
      onAdd({ name, phone, specialty, address, notes });
      setLoading(false);
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setName(""); setPhone(""); setAddress(""); setNotes("");
        onClose();
      }, 1200);
    }, 800);
  };

  const specialties = ["plumbing", "electrical", "carpentry", "cleaning", "appliance", "pest_control", "internet", "security", "laundry", "other"];

  return (
    <Portal>
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none">
      <div onClick={onClose} className="absolute inset-0 bg-black/40 backdrop-blur-md" />
      <div className="relative bg-white w-full max-w-md rounded-2xl border border-border shadow-2xl p-6">
        <div className="flex items-center justify-between pb-4 border-b border-border/80">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary/10 text-primary rounded-lg flex items-center justify-center">
              {initialData ? <Edit2 size={16} /> : <UserPlus size={16} />}
            </div>
            <div>
              <h3 className="font-bold text-textPrimary text-base uppercase tracking-wider">
                {initialData ? "Edit Vendor" : "Add Vendor"}
              </h3>
              <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">Contractor Directory</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-hoverBg text-textSecondary rounded-xl transition-colors outline-none">
            <X size={18} />
          </button>
        </div>
        {success ? (
          <div className="py-12 text-center">
            <div className="w-12 h-12 bg-success/8 text-success flex items-center justify-center rounded-full mx-auto mb-4 text-xl font-bold">✓</div>
            <h5 className="font-extrabold text-success text-sm uppercase tracking-widest">
              {initialData ? "Vendor Updated!" : "Vendor Added!"}
            </h5>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-4 font-sans text-xs">
            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Vendor Name</label>
              <input required value={name} onChange={e => setName(e.target.value)}
                placeholder="e.g. Rajan Plumbing Works"
                className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Phone Number</label>
                <input required value={phone} onChange={e => setPhone(e.target.value)}
                   placeholder="9876543210"
                  className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Specialty</label>
                <select value={specialty} onChange={e => setSpecialty(e.target.value)}
                  className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors">
                  {specialties.map(s => <option key={s} value={s}>{s.replace("_", " ").toUpperCase()}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Address</label>
              <input value={address} onChange={e => setAddress(e.target.value)}
                placeholder="Street, Area, City"
                className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Notes</label>
              <textarea value={notes} onChange={e => setNotes(e.target.value)}
                rows={2} placeholder="e.g. Available 8AM-6PM, GST registered"
                className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors resize-none" />
            </div>
            <div className="flex justify-end gap-2.5 pt-2 border-t border-border/60">
              <button type="button" onClick={onClose}
                className="px-4 py-2.5 border border-border hover:bg-hoverBg text-textSecondary rounded-xl font-bold uppercase tracking-wider transition-colors outline-none">
                Cancel
              </button>
              <button type="submit" disabled={loading}
                className="bg-primary hover:bg-primary/90 text-white px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none disabled:opacity-60">
                {loading ? "Saving..." : initialData ? "Save Changes" : "Add Vendor"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
    </Portal>
  );
}
