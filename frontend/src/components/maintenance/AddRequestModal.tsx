"use client";

import React, { useState, useEffect, useMemo } from "react";
import Portal from "../ui/Portal";
import { X, Plus } from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { usePGStore } from "../../store/pgStore";
import { useResidentById } from "../../hooks/residents/useResidentById";
import api from "../../lib/axios";

interface AddRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (data: {
    title: string;
    description: string;
    category: string;
    priority: string;
    room: string;
    room_id?: string;
  }) => void;
}

export default function AddRequestModal({ isOpen, onClose, onAdd }: AddRequestModalProps) {
  const { user } = useAuthStore();
  const isResident = user?.role === "resident";

  // Use the useResidentById hook to robustly fetch/retrieve the resident details when logged in as Resident
  const { data: residentData } = useResidentById(isResident ? (user?.id || "") : "");
  const currentPG = usePGStore((state) => state.currentPG);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("plumbing");
  const [priority, setPriority] = useState("medium");
  const [room, setRoom] = useState("");
  const [realRooms, setRealRooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  // Fetch the logged-in resident's allocated room number automatically
  const residentRoom = residentData?.room?.room_number || "";

  useEffect(() => {
    if (isOpen && isResident) {
      setRoom(residentRoom);
    }
  }, [isOpen, isResident, residentRoom]);

  // Fetch real rooms dynamically from backend for Admin/Staff select dropdown
  useEffect(() => {
    if (isOpen && !isResident && currentPG?.id) {
      api.get(`/rooms/${currentPG.id}`)
        .then((res) => {
          if (res.data?.data) {
            setRealRooms(res.data.data);
          } else if (Array.isArray(res.data)) {
            setRealRooms(res.data);
          }
        })
        .catch((err) => console.error("Failed to fetch rooms:", err));
    }
  }, [isOpen, isResident, currentPG?.id]);

  // Compute room numbers dynamically grouped by their floor
  const roomsGroupedByFloor = useMemo(() => {
    const floorsMap: { [key: number]: any[] } = {};
    realRooms.forEach((r) => {
      const f = r.floor;
      if (!floorsMap[f]) {
        floorsMap[f] = [];
      }
      floorsMap[f].push(r);
    });

    return Object.keys(floorsMap)
      .map(Number)
      .sort((a, b) => a - b)
      .map((floor) => ({
        floor,
        rooms: floorsMap[floor].sort((a, b) => {
          const roomA = a.room_number || "";
          const roomB = b.room_number || "";
          return roomA.localeCompare(roomB);
        }),
      }));
  }, [realRooms]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => {
      const selectedRoomObj = realRooms.find(r => r.room_number === room);
      onAdd({
        title,
        description,
        category,
        priority,
        room,
        room_id: selectedRoomObj ? selectedRoomObj.id : undefined
      });
      setLoading(false);
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setTitle(""); setDescription(""); setRoom("");
        onClose();
      }, 1200);
    }, 800);
  };

  const categories = [
    { value: "plumbing", label: "Plumbing", emoji: "🔧" },
    { value: "electrical", label: "Electrical", emoji: "⚡" },
    { value: "carpentry", label: "Carpentry", emoji: "🪚" },
    { value: "cleaning", label: "Cleaning", emoji: "🧹" },
    { value: "appliance", label: "Appliance", emoji: "📟" },
    { value: "pest_control", label: "Pest Control", emoji: "🐛" },
    { value: "internet", label: "Internet", emoji: "📶" },
    { value: "other", label: "Other", emoji: "📋" },
  ];

  const priorities = [
    { value: "low", label: "Low", color: "#16A34A" },
    { value: "medium", label: "Medium", color: "#D97706" },
    { value: "high", label: "High", color: "#FF8433" },
    { value: "urgent", label: "Urgent", color: "#DC2626" },
  ];

  return (
    <Portal>
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none">
      <div onClick={onClose} className="absolute inset-0 bg-black/40 backdrop-blur-md" />
      <div className="relative bg-white w-full max-w-md rounded-2xl border border-border shadow-2xl p-6">
        <div className="flex items-center justify-between pb-4 border-b border-border/80">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-accent/10 text-accent rounded-lg flex items-center justify-center">
              <Plus size={16} />
            </div>
            <div>
              <h3 className="font-bold text-textPrimary text-base uppercase tracking-wider">New Request</h3>
              <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">Log Maintenance Complaint</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-hoverBg text-textSecondary rounded-xl transition-colors outline-none">
            <X size={18} />
          </button>
        </div>

        {success ? (
          <div className="py-12 text-center">
            <div className="w-12 h-12 bg-success/8 text-success flex items-center justify-center rounded-full mx-auto mb-4 text-xl font-bold">✓</div>
            <h5 className="font-extrabold text-success text-sm uppercase tracking-widest">Request Created!</h5>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-4 font-sans text-xs">
            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Title / Issue Name</label>
              <input required value={title} onChange={e => setTitle(e.target.value)}
                placeholder="e.g. Water leakage in bathroom"
                className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Room Number</label>
              {isResident ? (
                <input disabled required value={room}
                  placeholder="e.g. 204"
                  className="w-full bg-[#FBF1E8] border border-border/80 px-3 py-2.5 rounded-xl text-textMuted font-semibold cursor-not-allowed outline-none" />
              ) : (
                <select required value={room} onChange={e => setRoom(e.target.value)}
                  className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors cursor-pointer"
                >
                  <option value="">-- Select Room Number --</option>
                  {roomsGroupedByFloor.map((group) => (
                    <optgroup key={group.floor} label={`Floor ${group.floor}`}>
                      {group.rooms.map((r) => (
                        <option key={r.id} value={r.room_number}>
                          Room {r.room_number} ({r.room_type.toUpperCase()})
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Category</label>
              <div className="grid grid-cols-4 gap-2">
                {categories.map(c => (
                  <button key={c.value} type="button" onClick={() => setCategory(c.value)}
                    className={`p-2 rounded-xl border text-center text-[10px] font-bold uppercase tracking-wider transition-colors outline-none ${
                      category === c.value ? "border-primary bg-primary/8 text-primary" : "border-border bg-[#FFFDFB] text-textSecondary hover:border-primary/40"
                    }`}>
                    <div className="text-base mb-0.5">{c.emoji}</div>
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Priority</label>
              <div className="grid grid-cols-4 gap-2">
                {priorities.map(p => (
                  <button key={p.value} type="button" onClick={() => setPriority(p.value)}
                    className={`py-2 rounded-xl border text-[10px] font-bold uppercase tracking-wider transition-colors outline-none ${
                      priority === p.value ? "border-transparent text-white" : "border-border bg-[#FFFDFB] text-textSecondary"
                    }`}
                    style={priority === p.value ? { backgroundColor: p.color } : {}}>
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Description</label>
              <textarea required value={description} onChange={e => setDescription(e.target.value)}
                rows={3} placeholder="Describe the issue in detail..."
                className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors resize-none" />
            </div>
            <div className="flex justify-end gap-2.5 pt-2 border-t border-border/60">
              <button type="button" onClick={onClose}
                className="px-4 py-2.5 border border-border hover:bg-hoverBg text-textSecondary rounded-xl font-bold uppercase tracking-wider transition-colors outline-none">
                Cancel
              </button>
              <button type="submit" disabled={loading}
                className="bg-accent hover:bg-accent/90 text-white px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none disabled:opacity-60">
                {loading ? "Submitting..." : "Submit Request"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
    </Portal>
  );
}
