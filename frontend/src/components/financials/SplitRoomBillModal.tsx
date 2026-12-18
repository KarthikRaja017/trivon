"use client";

import React, { useState, useEffect } from "react";
import Portal from "../ui/Portal";
import { X, Split, Users, Loader2 } from "lucide-react";
import api from "../../lib/axios";

interface Room {
  id: string;
  room_number: string;
  occupied_beds: number;
  total_beds: number;
}

interface ResidentInfo {
  id: string;
  name: string;
  bed_number: string;
}

interface SplitRoomBillModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function SplitRoomBillModal({ isOpen, onClose, onSuccess }: SplitRoomBillModalProps) {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [chargeType, setChargeType] = useState("electricity");
  const [totalAmount, setTotalAmount] = useState<number>(0);
  const [description, setDescription] = useState("");
  const [chargeDate, setChargeDate] = useState(new Date().toISOString().split("T")[0]);

  const [activeResidents, setActiveResidents] = useState<ResidentInfo[]>([]);
  const [loadingResidents, setLoadingResidents] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Load rooms when modal opens
  useEffect(() => {
    if (isOpen) {
      const fetchRooms = async () => {
        try {
          const pgStr = localStorage.getItem("trivon_current_pg");
          let pgId = "";
          if (pgStr) {
            try {
              pgId = JSON.parse(pgStr)?.id || "";
            } catch (e) {}
          }

          if (!pgId) {
            const userRes = await api.get("/auth/me");
            pgId = userRes.data?.data?.pg_id;
          }

          if (pgId) {
            const roomsRes = await api.get(`/rooms/${pgId}`);
            const sortedRooms = (roomsRes.data?.data || []).sort((a: any, b: any) => 
              a.room_number.localeCompare(b.room_number, undefined, { numeric: true })
            );
            setRooms(sortedRooms);
          }
        } catch (err) {
          console.error("Failed to load rooms:", err);
        }
      };
      fetchRooms();
      // Reset form
      setSelectedRoomId("");
      setTotalAmount(0);
      setDescription("");
      setActiveResidents([]);
      setErrorMsg("");
      setSuccess(false);
    }
  }, [isOpen]);

  // Load residents when room changes
  useEffect(() => {
    if (selectedRoomId) {
      const fetchResidents = async () => {
        setLoadingResidents(true);
        setErrorMsg("");
        try {
          const res = await api.get(`/financials/charges/room/${selectedRoomId}/residents`);
          setActiveResidents(res.data?.data?.residents || []);
        } catch (err: any) {
          setErrorMsg(err.response?.data?.message || "Failed to load active residents.");
          setActiveResidents([]);
        } finally {
          setLoadingResidents(false);
        }
      };
      fetchResidents();
    } else {
      setActiveResidents([]);
    }
  }, [selectedRoomId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoomId) return;
    if (totalAmount <= 0) {
      setErrorMsg("Amount must be greater than zero.");
      return;
    }
    if (activeResidents.length === 0) {
      setErrorMsg("No active residents in this room to charge.");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");
    try {
      await api.post("/financials/charges/split-room-bill", {
        room_id: selectedRoomId,
        charge_type: chargeType,
        total_amount: totalAmount,
        description: description,
        charge_date: chargeDate,
      });
      setSuccess(true);
      onSuccess();
      setTimeout(() => {
        setSuccess(false);
        onClose();
      }, 1200);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || "Failed to split bill.");
    } finally {
      setSubmitting(false);
    }
  };

  const splitAmount = activeResidents.length > 0 ? (totalAmount / activeResidents.length).toFixed(2) : "0.00";

  return (
    <Portal>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none">
        <div onClick={onClose} className="absolute inset-0 bg-black/40 backdrop-blur-md" />
        <div className="relative bg-white w-full max-w-md rounded-2xl border border-border shadow-2xl p-6 overflow-y-auto max-h-[90vh]">
          
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-border/80">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-primary/10 text-primary rounded-lg flex items-center justify-center">
                <Split size={16} />
              </div>
              <div>
                <h3 className="font-bold text-textPrimary text-base uppercase tracking-wider">Split Room Bill</h3>
                <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">Divide utility costs among roommates</p>
              </div>
            </div>
            <button onClick={onClose} className="p-1.5 hover:bg-hoverBg text-textSecondary rounded-xl transition-colors outline-none">
              <X size={18} />
            </button>
          </div>

          {success ? (
            <div className="py-12 text-center">
              <div className="w-12 h-12 bg-success/8 text-success flex items-center justify-center rounded-full mx-auto mb-4 text-xl">✓</div>
              <h5 className="font-extrabold text-success text-sm uppercase tracking-widest">Bill Split & charged!</h5>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 pt-4 font-sans text-xs">
              
              {errorMsg && (
                <div className="p-3 bg-[#FFEDEF] text-[#DC2626] rounded-xl font-bold uppercase tracking-wider text-[10px]">
                  {errorMsg}
                </div>
              )}

              {/* Room Selection */}
              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Select Room</label>
                <select
                  required
                  value={selectedRoomId}
                  onChange={(e) => setSelectedRoomId(e.target.value)}
                  className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors"
                >
                  <option value="">Select a room...</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      Room {r.room_number} ({r.occupied_beds}/{r.total_beds} beds occupied)
                    </option>
                  ))}
                </select>
              </div>

              {/* Active Residents Preview */}
              {selectedRoomId && (
                <div className="bg-[#FFFDFB] border border-border/60 rounded-xl p-3.5 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold text-textMuted uppercase tracking-wider flex items-center gap-1">
                      <Users size={12} /> Active Roommates
                    </span>
                    <span className="font-bold text-textPrimary">{activeResidents.length} found</span>
                  </div>
                  {loadingResidents ? (
                    <div className="flex items-center gap-1.5 text-textMuted py-1">
                      <Loader2 size={12} className="animate-spin" /> Loading roommates...
                    </div>
                  ) : activeResidents.length === 0 ? (
                    <p className="text-textSecondary italic text-[11px]">No active roommates in this room to split bills with.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 max-h-[80px] overflow-y-auto">
                      {activeResidents.map((res) => (
                        <span key={res.id} className="bg-white border border-border px-2 py-0.5 rounded text-[10px] font-semibold text-textSecondary">
                          {res.name} (Bed {res.bed_number})
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                {/* Charge Type */}
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Bill Type</label>
                  <select
                    value={chargeType}
                    onChange={(e) => setChargeType(e.target.value)}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors"
                  >
                    <option value="electricity">Electricity</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="water">Water</option>
                    <option value="other">Other Charge</option>
                  </select>
                </div>

                {/* Total Bill Amount */}
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Total Amount (₹)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={totalAmount || ""}
                    onChange={(e) => setTotalAmount(Number(e.target.value))}
                    placeholder="e.g. 1500"
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-bold outline-none focus:border-primary transition-colors font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Bill Date */}
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Bill Date</label>
                  <input
                    type="date"
                    required
                    value={chargeDate}
                    onChange={(e) => setChargeDate(e.target.value)}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors"
                  />
                </div>

                {/* Live split preview */}
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Split Amount</label>
                  <div className="w-full bg-[#FFF3E8] border border-[#FF6B00]/20 px-3 py-2.5 rounded-xl text-[#FF6B00] font-black text-sm font-mono">
                    ₹{splitAmount} <span className="text-[9px] font-bold uppercase text-textMuted">/ member</span>
                  </div>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Bill Description</label>
                <input
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Electricity reading for May 2026"
                  className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors"
                />
              </div>

              {/* Actions */}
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
                  disabled={submitting || !selectedRoomId || activeResidents.length === 0}
                  className="bg-primary hover:bg-primary/90 text-white px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none disabled:opacity-60 flex items-center gap-1.5"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={13} className="animate-spin" /> Splitting...
                    </>
                  ) : (
                    "Split & Charge"
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </Portal>
  );
}
