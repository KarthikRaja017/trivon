"use client";

import React, { useState, useEffect } from "react";
import { Coins, HelpCircle, Save, Percent, LayoutGrid, List, X, History, Info } from "lucide-react";
import api from "../../lib/axios";

export default function ElectricityBillManager() {
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;

  const [month, setMonth] = useState<number>(currentMonth);
  const [year, setYear] = useState<number>(currentYear);
  const [commonBill, setCommonBill] = useState<string>("");
  const [rooms, setRooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  // Layout states
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [selectedRoom, setSelectedRoom] = useState<any | null>(null);
  const [activeModalTab, setActiveModalTab] = useState<"edit" | "history">("edit");
  const [roomHistory, setRoomHistory] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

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

  const years = Array.from({ length: 5 }, (_, i) => currentYear - 2 + i);

  const fetchElectricityBills = async () => {
    setLoading(true);
    try {
      const res = await api.get("/maintenance/electricity", {
        params: { month, year },
      });
      if (res.data?.data) {
        setRooms(res.data.data.rooms || []);
        if (res.data.data.common_space_bill > 0) {
          setCommonBill(res.data.data.common_space_bill.toString());
        } else {
          setCommonBill("");
        }
      }
    } catch (err) {
      console.error("Failed to load electricity bills:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchRoomHistory = async (roomId: string) => {
    setHistoryLoading(true);
    try {
      const res = await api.get(`/maintenance/electricity/history/${roomId}`);
      setRoomHistory(res.data?.data || []);
    } catch (err) {
      console.error("Failed to load room electricity history:", err);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    fetchElectricityBills();
  }, [month, year]);

  useEffect(() => {
    if (selectedRoom?.room_id) {
      fetchRoomHistory(selectedRoom.room_id);
    }
  }, [selectedRoom?.room_id]);

  const handleInputChange = (roomIndex: number, field: string, value: number) => {
    const updated = [...rooms];
    const room = { ...updated[roomIndex] };

    room[field] = value;

    // Calculate room amount dynamically if reading fields change
    if (field === "current_reading" || field === "previous_reading" || field === "rate_per_unit") {
      const consumed = Math.max(0, room.current_reading - room.previous_reading);
      room.room_amount = parseFloat((consumed * room.rate_per_unit).toFixed(2));
    }

    room.total_amount = parseFloat((room.room_amount + room.common_amount).toFixed(2));
    updated[roomIndex] = room;
    setRooms(updated);
  };

  const handleModalInputChange = (field: string, value: number) => {
    if (!selectedRoom) return;
    const updatedRoom = { ...selectedRoom };
    updatedRoom[field] = value;

    if (field === "current_reading" || field === "previous_reading" || field === "rate_per_unit") {
      const consumed = Math.max(0, updatedRoom.current_reading - updatedRoom.previous_reading);
      updatedRoom.room_amount = parseFloat((consumed * updatedRoom.rate_per_unit).toFixed(2));
    }

    updatedRoom.total_amount = parseFloat((updatedRoom.room_amount + updatedRoom.common_amount).toFixed(2));
    setSelectedRoom(updatedRoom);

    // Sync back to main list
    const roomIndex = rooms.findIndex((r) => r.room_id === selectedRoom.room_id);
    if (roomIndex !== -1) {
      const updatedRooms = [...rooms];
      updatedRooms[roomIndex] = updatedRoom;
      setRooms(updatedRooms);
    }
  };

  const handleSplitCommonArea = () => {
    const commonAmount = parseFloat(commonBill) || 0;
    if (commonAmount <= 0 || rooms.length === 0) return;

    const sharePerRoom = parseFloat((commonAmount / rooms.length).toFixed(2));

    const updated = rooms.map((r) => {
      const roomAmt = r.room_amount || 0;
      return {
        ...r,
        common_amount: sharePerRoom,
        total_amount: parseFloat((roomAmt + sharePerRoom).toFixed(2)),
      };
    });

    setRooms(updated);
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      await api.post("/maintenance/electricity", {
        month,
        year,
        rooms,
      });
      setSuccess(true);
      setTimeout(() => setSuccess(false), 2000);
      fetchElectricityBills();
    } catch (err) {
      console.error("Failed to save bills:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSingleBill = async () => {
    if (!selectedRoom) return;
    setSaving(true);
    try {
      await api.post("/maintenance/electricity", {
        month,
        year,
        rooms: [selectedRoom],
      });
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
      }, 1500);
      await fetchElectricityBills();
      // Re-fetch room history
      await fetchRoomHistory(selectedRoom.room_id);
    } catch (err) {
      console.error("Failed to save room bill:", err);
    } finally {
      setSaving(false);
    }
  };

  // Group rooms by floor dynamically
  const floors = rooms.reduce((acc: Record<number, any[]>, room) => {
    if (!acc[room.floor]) {
      acc[room.floor] = [];
    }
    acc[room.floor].push(room);
    return acc;
  }, {});

  const floorKeys = Object.keys(floors)
    .map(Number)
    .sort((a, b) => a - b);

  return (
    <div className="space-y-6 font-sans text-xs select-none">
      {/* Upper Controls Card */}
      <div className="bg-white rounded-2xl border border-border/80 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-textPrimary text-sm uppercase tracking-wider">
              Electricity Bill Manager
            </h3>
            <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
              Input and split monthly electrical utilities
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Toggle */}
            <div className="bg-[#F8F9FC] border border-border/60 rounded-xl p-1 flex items-center">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all ${
                  viewMode === "grid"
                    ? "bg-white text-primary shadow-sm"
                    : "text-textMuted hover:text-textSecondary"
                }`}
              >
                <LayoutGrid size={12} />
                Room Layout
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all ${
                  viewMode === "table"
                    ? "bg-white text-primary shadow-sm"
                    : "text-textMuted hover:text-textSecondary"
                }`}
              >
                <List size={12} />
                Spreadsheet
              </button>
            </div>

            {/* Month/Year selectors */}
            <div className="flex gap-2">
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="bg-[#F8F9FC] border border-border/80 px-3.5 py-2.5 rounded-xl font-bold text-textSecondary uppercase tracking-wider outline-none focus:border-primary transition-colors cursor-pointer"
              >
                {months.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>

              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="bg-[#F8F9FC] border border-border/80 px-3.5 py-2.5 rounded-xl font-bold text-textSecondary uppercase tracking-wider outline-none focus:border-primary transition-colors cursor-pointer"
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Common space configuration row */}
        <div className="grid grid-cols-1 md:grid-cols-3 items-end gap-4 pt-3 border-t border-border/60">
          <div>
            <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
              Common Space Electricity Bill (₹)
            </label>
            <input
              type="number"
              placeholder="e.g. 5000"
              value={commonBill}
              onChange={(e) => setCommonBill(e.target.value)}
              className="w-full bg-[#F8F9FC] border border-border/80 px-3.5 py-2.5 rounded-xl text-textPrimary font-bold text-xs outline-none focus:border-primary transition-colors font-mono"
            />
          </div>

          <button
            type="button"
            onClick={handleSplitCommonArea}
            disabled={!commonBill}
            className="flex items-center justify-center gap-2 bg-primary/8 hover:bg-primary/15 text-primary disabled:opacity-40 px-5 py-3 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none h-11"
          >
            <Percent size={14} />
            Equally Split Bill
          </button>

          <button
            type="button"
            onClick={handleSaveAll}
            disabled={saving || rooms.length === 0}
            className="flex items-center justify-center gap-2 bg-success hover:bg-success/90 text-white disabled:opacity-50 px-5 py-3 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none h-11 shadow-sm"
          >
            {saving ? (
              "Saving..."
            ) : success ? (
              "Saved Successfully! ✓"
            ) : (
              <>
                <Save size={14} />
                Save & Apply Bills
              </>
            )}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 bg-white rounded-2xl border border-border/80 shadow-sm">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary" />
        </div>
      ) : rooms.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-border/80 shadow-sm">
          <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider">
            No rooms configured in this property.
          </p>
        </div>
      ) : viewMode === "grid" ? (
        /* ── GRID MAP VIEW (ROOM PRE-LAYOUT) ── */
        <div className="space-y-6">
          {floorKeys.map((floor) => (
            <div key={floor} className="bg-white rounded-2xl border border-border/80 shadow-sm p-5 space-y-4">
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full bg-primary/10 text-primary">
                  Floor {floor}
                </span>
                <span className="text-textMuted text-[10px]">·</span>
                <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider">
                  {floors[floor].length} room{floors[floor].length !== 1 ? "s" : ""}
                </p>
              </div>

              {/* Grid of rooms */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                {floors[floor].map((room) => {
                  return (
                    <div
                      key={room.room_id}
                      onClick={() => setSelectedRoom(room)}
                      className={`relative rounded-xl border p-4 text-center cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                        room.has_bill
                          ? "bg-[#EDFDF3]/40 border-[#34C759]/30 hover:border-[#34C759]/60 shadow-sm"
                          : "bg-white border-border/80 hover:border-primary/50"
                      }`}
                    >
                      <h4 className="font-extrabold text-textPrimary text-sm">
                        Room {room.room_number}
                      </h4>
                      <p className="text-[9px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
                        {room.room_type}
                      </p>

                      <div className="mt-3.5 space-y-1">
                        {room.has_bill ? (
                          <>
                            <div className="text-[10px] font-black text-success font-mono">
                              ₹{room.total_amount.toLocaleString("en-IN")}
                            </div>
                            <span className="inline-flex items-center gap-0.5 text-[8px] font-extrabold uppercase tracking-widest px-1.5 py-0.5 rounded-full bg-[#EDFDF3] text-[#34C759]">
                              Saved
                            </span>
                          </>
                        ) : (
                          <>
                            <div className="text-[10px] font-bold text-textMuted font-mono">
                              — Pending
                            </div>
                            <span className="inline-flex items-center gap-0.5 text-[8px] font-extrabold uppercase tracking-widest px-1.5 py-0.5 rounded-full bg-[#FFF8ED] text-[#FFB800]">
                              No Bill
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* ── TABLE SPREADSHEET VIEW ── */
        <div className="bg-white rounded-2xl border border-border/80 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8F9FC] border-b border-border/80 text-[10px] font-black text-textMuted uppercase tracking-widest">
                  <th className="py-4 px-5">Room Number</th>
                  <th className="py-4 px-4 text-center">Floor</th>
                  <th className="py-4 px-4 text-center">Type</th>
                  <th className="py-4 px-4 text-center">Prev. Reading</th>
                  <th className="py-4 px-4 text-center">Curr. Reading</th>
                  <th className="py-4 px-4 text-center">Consumed Units</th>
                  <th className="py-4 px-4 text-center">Rate / Unit</th>
                  <th className="py-4 px-4 text-right">Room Cost (₹)</th>
                  <th className="py-4 px-4 text-right">Common Share (₹)</th>
                  <th className="py-4 px-5 text-right">Total Bill (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {rooms.map((room, idx) => {
                  const consumed = Math.max(0, room.current_reading - room.previous_reading);

                  return (
                    <tr key={room.room_id} className="hover:bg-hoverBg/15 font-medium transition-colors">
                      <td className="py-4 px-5">
                        <span className="font-extrabold text-textPrimary text-sm">
                          Room {room.room_number}
                        </span>
                        {room.has_bill && (
                          <span className="ml-2.5 inline-flex items-center justify-center text-[8px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-full bg-[#EDFDF3] text-[#34C759]">
                            Saved
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-center text-textSecondary uppercase font-semibold">
                        Floor {room.floor}
                      </td>
                      <td className="py-4 px-4 text-center text-textSecondary uppercase font-semibold">
                        {room.room_type}
                      </td>
                      <td className="py-4 px-4">
                        <input
                          type="number"
                          step="any"
                          value={room.previous_reading}
                          onChange={(e) =>
                            handleInputChange(idx, "previous_reading", parseFloat(e.target.value) || 0)
                          }
                          className="w-20 mx-auto block bg-[#F8F9FC] border border-border/80 px-2 py-1.5 rounded-lg text-center font-bold font-mono outline-none focus:border-primary transition-colors text-xs"
                        />
                      </td>
                      <td className="py-4 px-4">
                        <input
                          type="number"
                          step="any"
                          value={room.current_reading}
                          onChange={(e) =>
                            handleInputChange(idx, "current_reading", parseFloat(e.target.value) || 0)
                          }
                          className="w-20 mx-auto block bg-[#F8F9FC] border border-border/80 px-2 py-1.5 rounded-lg text-center font-bold font-mono outline-none focus:border-primary transition-colors text-xs"
                        />
                      </td>
                      <td className="py-4 px-4 text-center text-textPrimary font-extrabold font-mono">
                        {consumed.toFixed(1)}
                      </td>
                      <td className="py-4 px-4">
                        <input
                          type="number"
                          step="any"
                          value={room.rate_per_unit}
                          onChange={(e) =>
                            handleInputChange(idx, "rate_per_unit", parseFloat(e.target.value) || 0)
                          }
                          className="w-16 mx-auto block bg-[#F8F9FC] border border-border/80 px-2 py-1.5 rounded-lg text-center font-bold font-mono outline-none focus:border-primary transition-colors text-xs"
                        />
                      </td>
                      <td className="py-4 px-4 text-right">
                        <div className="flex items-center justify-end gap-1 font-mono font-bold text-textPrimary">
                          <span className="text-[10px] text-textMuted">₹</span>
                          <input
                            type="number"
                            step="any"
                            value={room.room_amount}
                            onChange={(e) =>
                              handleInputChange(idx, "room_amount", parseFloat(e.target.value) || 0)
                            }
                            className="w-24 bg-[#F8F9FC] border border-border/80 px-2 py-1.5 rounded-lg text-right font-bold font-mono outline-none focus:border-primary transition-colors text-xs"
                          />
                        </div>
                      </td>
                      <td className="py-4 px-4 text-right">
                        <div className="flex items-center justify-end gap-1 font-mono font-bold text-textSecondary">
                          <span className="text-[10px] text-textMuted">₹</span>
                          <input
                            type="number"
                            step="any"
                            value={room.common_amount}
                            onChange={(e) =>
                              handleInputChange(idx, "common_amount", parseFloat(e.target.value) || 0)
                            }
                            className="w-24 bg-[#F8F9FC] border border-border/80 px-2 py-1.5 rounded-lg text-right font-bold font-mono outline-none focus:border-primary transition-colors text-xs"
                          />
                        </div>
                      </td>
                      <td className="py-4 px-5 text-right font-black text-[#4F7CFF] font-mono text-sm">
                        ₹{room.total_amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── ROOM DETAIL MODAL / PANEL ── */}
      {selectedRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setSelectedRoom(null)} className="absolute inset-0 bg-black/35 backdrop-blur-[2px]" />
          <div className="relative bg-white w-full max-w-lg rounded-2xl border border-border shadow-2xl p-6 overflow-hidden flex flex-col max-h-[85vh]">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-border/80">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-primary/10 text-primary rounded-lg flex items-center justify-center font-extrabold text-sm">
                  {selectedRoom.room_number}
                </div>
                <div>
                  <h3 className="font-bold text-textPrimary text-base uppercase tracking-wider">
                    Room {selectedRoom.room_number} Utility Desk
                  </h3>
                  <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
                    {months.find(m => m.value === month)?.label} {year} · {selectedRoom.room_type.toUpperCase()}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRoom(null)}
                className="p-1.5 hover:bg-hoverBg text-textSecondary rounded-xl transition-colors outline-none"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Navigation Tabs */}
            <div className="flex border-b border-border/60 bg-hoverBg/10 p-1 rounded-xl mt-4">
              <button
                type="button"
                onClick={() => setActiveModalTab("edit")}
                className={`flex-1 py-2 text-center text-[10px] font-black uppercase tracking-wider rounded-lg transition-all outline-none ${
                  activeModalTab === "edit"
                    ? "bg-white text-primary shadow-sm"
                    : "text-textMuted hover:text-textSecondary"
                }`}
              >
                Update Month Bill
              </button>
              <button
                type="button"
                onClick={() => setActiveModalTab("history")}
                className={`flex-1 py-2 text-center text-[10px] font-black uppercase tracking-wider rounded-lg transition-all outline-none ${
                  activeModalTab === "history"
                    ? "bg-white text-primary shadow-sm"
                    : "text-textMuted hover:text-textSecondary"
                }`}
              >
                Billing History
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto pt-4 pb-2 space-y-4">
              {activeModalTab === "edit" ? (
                /* Update Month Bill Tab Form */
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSaveSingleBill();
                  }}
                  className="space-y-4 text-xs font-sans"
                >
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                        Previous Reading
                      </label>
                      <input
                        type="number"
                        step="any"
                        required
                        value={selectedRoom.previous_reading}
                        onChange={(e) => handleModalInputChange("previous_reading", parseFloat(e.target.value) || 0)}
                        className="w-full bg-[#F8F9FC] border border-border/80 px-3.5 py-2.5 rounded-xl text-textPrimary font-bold font-mono outline-none focus:border-primary transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                        Current Reading
                      </label>
                      <input
                        type="number"
                        step="any"
                        required
                        value={selectedRoom.current_reading}
                        onChange={(e) => handleModalInputChange("current_reading", parseFloat(e.target.value) || 0)}
                        className="w-full bg-[#F8F9FC] border border-border/80 px-3.5 py-2.5 rounded-xl text-textPrimary font-bold font-mono outline-none focus:border-primary transition-colors"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                        Rate Per Unit (₹)
                      </label>
                      <input
                        type="number"
                        step="any"
                        required
                        value={selectedRoom.rate_per_unit}
                        onChange={(e) => handleModalInputChange("rate_per_unit", parseFloat(e.target.value) || 0)}
                        className="w-full bg-[#F8F9FC] border border-border/80 px-3.5 py-2.5 rounded-xl text-textPrimary font-bold font-mono outline-none focus:border-primary transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                        Consumed Units
                      </label>
                      <div className="w-full bg-[#F8F9FC] border border-border/60 px-3.5 py-2.5 rounded-xl text-textSecondary font-black font-mono h-10 flex items-center">
                        {Math.max(0, selectedRoom.current_reading - selectedRoom.previous_reading).toFixed(1)} units
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border/50">
                    <div>
                      <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                        Room Cost (₹)
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={selectedRoom.room_amount}
                        onChange={(e) => handleModalInputChange("room_amount", parseFloat(e.target.value) || 0)}
                        className="w-full bg-[#F8F9FC] border border-border/80 px-3.5 py-2.5 rounded-xl text-textPrimary font-bold font-mono outline-none focus:border-primary transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                        Common Share (₹)
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={selectedRoom.common_amount}
                        onChange={(e) => handleModalInputChange("common_amount", parseFloat(e.target.value) || 0)}
                        className="w-full bg-[#F8F9FC] border border-border/80 px-3.5 py-2.5 rounded-xl text-textPrimary font-bold font-mono outline-none focus:border-primary transition-colors"
                      />
                    </div>
                  </div>

                  <div className="bg-[#4F7CFF]/5 border border-[#4F7CFF]/20 rounded-2xl p-4 flex justify-between items-center">
                    <div>
                      <p className="text-[10px] font-extrabold text-[#4F7CFF] uppercase tracking-widest">
                        Total Electric Bill
                      </p>
                      <p className="text-2xl font-black text-[#4F7CFF] font-mono mt-1">
                        ₹{selectedRoom.total_amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className={`inline-flex items-center justify-center text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full ${
                        selectedRoom.is_paid ? "bg-[#EDFDF3] text-[#34C759]" : "bg-red-50 text-red-500"
                      }`}>
                        {selectedRoom.is_paid ? "Paid" : "Unpaid"}
                      </span>
                    </div>
                  </div>

                  {/* Modal Save Button */}
                  <div className="flex justify-end gap-2 pt-4 border-t border-border/60">
                    <button
                      type="button"
                      onClick={() => setSelectedRoom(null)}
                      className="px-4 py-2.5 border border-border hover:bg-hoverBg text-textSecondary rounded-xl font-bold uppercase tracking-wider transition-colors outline-none"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="bg-success hover:bg-success/90 text-white px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none disabled:opacity-60"
                    >
                      {saving ? "Saving..." : success ? "Saved Successfully! ✓" : "Save Room Bill"}
                    </button>
                  </div>
                </form>
              ) : (
                /* Billing History Tab */
                <div className="space-y-3">
                  {historyLoading ? (
                    <div className="flex items-center justify-center py-12">
                      <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-primary" />
                    </div>
                  ) : roomHistory.length === 0 ? (
                    <div className="text-center py-12 bg-hoverBg/10 border border-border/60 rounded-xl">
                      <History size={20} className="text-textMuted mx-auto mb-2" />
                      <p className="text-[10px] font-extrabold text-textMuted uppercase tracking-wider">
                        No billing history found for this room.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[45vh] overflow-y-auto pr-1">
                      {roomHistory.map((item) => {
                        const histMonth = months.find((m) => m.value === item.billing_month)?.label || item.billing_month;
                        const consumed = Math.max(0, item.current_reading - item.previous_reading);

                        return (
                          <div
                            key={item.id}
                            className="bg-[#F8F9FC] border border-border/60 rounded-xl p-3.5 flex justify-between items-center transition-all hover:border-primary/30"
                          >
                            <div className="space-y-1">
                              <p className="font-extrabold text-textPrimary text-xs">
                                {histMonth} {item.billing_year}
                              </p>
                              <div className="flex items-center gap-1.5 text-[9px] font-bold text-textMuted uppercase tracking-wider">
                                <span>{consumed.toFixed(1)} units</span>
                                <span>·</span>
                                <span>₹{item.rate_per_unit}/unit</span>
                              </div>
                            </div>

                            <div className="text-right space-y-1">
                              <p className="font-black text-textPrimary font-mono text-xs">
                                ₹{item.total_amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                              </p>
                              <span className={`inline-flex items-center justify-center text-[7px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full ${
                                item.is_paid ? "bg-[#EDFDF3] text-[#34C759]" : "bg-red-50 text-red-500"
                              }`}>
                                {item.is_paid ? "Paid" : "Unpaid"}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
