"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { BedDouble, Building2, Info, Plus, Search, Users, Wrench, X } from "lucide-react";
import { useRooms } from "../../../../hooks/rooms/useRooms";
import RoomFloorGrid from "../../../../components/rooms/RoomFloorGrid";
import { useAuthStore } from "../../../../store/authStore";
import type { Room } from "../../../../types";

/**
 * Rooms & Beds — linked from the sidebar/mobile nav. Room data currently
 * comes from the resident store, which is seeded with demo rooms until the
 * rooms API is wired; the page says so instead of presenting seed data as
 * live inventory.
 */
export default function RoomsPage() {
  const { user } = useAuthStore();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [form, setForm] = useState({ room_number: "", floor: 1, total_beds: 2, monthly_rent: 6500 });

  const { rooms, stats, residents, addRoom } = useRooms({ search, status });
  const canManage = user?.role === "owner" || user?.role === "staff";
  const totalFloors = useMemo(
    () => Math.max(1, ...rooms.map((r) => (r.floor ?? 0) + 1)),
    [rooms]
  );

  const handleAddRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.room_number.trim()) return;
    addRoom({ ...form, room_number: form.room_number.trim() });
    setForm({ room_number: "", floor: 1, total_beds: 2, monthly_rent: 6500 });
    setShowAddForm(false);
  };

  const inputCls =
    "w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900 outline-none focus:bg-white focus:border-orange-400";

  return (
    <div className="space-y-6 animate-fadeIn max-w-7xl mx-auto pb-12">
      <nav aria-label="Breadcrumb" className="text-xs font-semibold text-slate-500">
        <Link href="/dashboard" className="hover:text-orange-600">Dashboard</Link>
        <span className="mx-1.5">/</span>
        <span className="text-slate-800">Rooms &amp; Beds</span>
      </nav>

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-extrabold text-3xl text-slate-900 tracking-tight flex items-center gap-2">
            <BedDouble size={26} className="text-orange-500" /> Rooms &amp; Beds
          </h1>
          <p className="text-slate-600 text-sm">
            Floor-wise room layout, bed occupancy and availability.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs uppercase tracking-wider px-5 py-3 rounded-xl shadow-sm shrink-0"
          >
            {showAddForm ? <X size={14} /> : <Plus size={14} />}
            {showAddForm ? "Close Form" : "Add Room"}
          </button>
        )}
      </div>

      <div className="flex gap-3 p-4 bg-teal-50 border border-teal-200 rounded-2xl text-teal-900">
        <Info size={18} className="shrink-0 mt-0.5" />
        <p className="text-xs font-semibold leading-relaxed">
          Rooms are currently seeded with demo data in this browser until the
          rooms API is connected. For live property setup, use{" "}
          <Link href="/dashboard/multi-pg" className="underline font-bold">Multi-PG portfolio</Link>.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Rooms", value: stats.totalRooms, icon: Building2, cls: "bg-orange-50 text-orange-600" },
          { label: "Occupied Beds", value: `${stats.occupiedBeds}/${stats.totalBeds}`, icon: Users, cls: "bg-teal-50 text-teal-600" },
          { label: "Available Beds", value: stats.availableBeds, icon: BedDouble, cls: "bg-violet-50 text-violet-600" },
          { label: "Under Maintenance", value: stats.maintenanceRooms, icon: Wrench, cls: "bg-red-50 text-red-600" },
        ].map((card) => (
          <div key={card.label} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex items-center gap-3">
            <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.cls}`}>
              <card.icon size={18} />
            </span>
            <div className="min-w-0">
              <p className="text-lg font-black text-slate-900 leading-none">{card.value}</p>
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500 mt-1">{card.label}</p>
            </div>
          </div>
        ))}
      </div>

      {showAddForm && canManage && (
        <form onSubmit={handleAddRoom} className="bg-white rounded-2xl border border-orange-200 shadow-sm p-5 space-y-4">
          <h2 className="font-bold text-base text-slate-900">Add a Room</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700" htmlFor="room_number">Room Number</label>
              <input id="room_number" required value={form.room_number}
                onChange={(e) => setForm({ ...form, room_number: e.target.value })}
                placeholder="101" className={inputCls} />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700" htmlFor="room_floor">Floor (0 = Ground)</label>
              <input id="room_floor" type="number" min={0} value={form.floor}
                onChange={(e) => setForm({ ...form, floor: Number(e.target.value) })} className={inputCls} />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700" htmlFor="room_beds">Total Beds</label>
              <input id="room_beds" type="number" min={1} value={form.total_beds}
                onChange={(e) => setForm({ ...form, total_beds: Number(e.target.value) })} className={inputCls} />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700" htmlFor="room_rent">Monthly Rent (₹)</label>
              <input id="room_rent" type="number" min={0} value={form.monthly_rent}
                onChange={(e) => setForm({ ...form, monthly_rent: Number(e.target.value) })} className={inputCls} />
            </div>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs uppercase tracking-wider px-5 py-2.5 rounded-xl">
              Save Room
            </button>
            <button type="button" onClick={() => setShowAddForm(false)}
              className="bg-white border border-slate-200 text-slate-600 font-bold text-xs uppercase tracking-wider px-5 py-2.5 rounded-xl">
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search room number..."
            aria-label="Search room number"
            className="w-full bg-white border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 text-sm font-semibold text-slate-900 outline-none focus:border-orange-400"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Filter by room status"
          className="bg-white border border-slate-200 rounded-xl py-2.5 px-4 text-sm font-semibold text-slate-900 outline-none focus:border-orange-400"
        >
          <option value="all">All statuses</option>
          <option value="available">Available</option>
          <option value="occupied">Occupied</option>
          <option value="maintenance">Maintenance</option>
        </select>
      </div>

      {selectedRoom && (
        <div className="bg-gradient-to-r from-orange-50 via-white to-teal-50 border border-orange-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-slate-900">Room {selectedRoom.room_number}</h2>
            <p className="text-xs font-semibold text-slate-600 mt-1">
              Floor {selectedRoom.floor} • {selectedRoom.occupied_beds}/{selectedRoom.total_beds} beds occupied • Status: {selectedRoom.status}
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            <Link href="/dashboard/residents" className="bg-white border border-slate-200 text-slate-700 font-bold text-xs px-4 py-2.5 rounded-xl">
              View Residents
            </Link>
            <button type="button" onClick={() => setSelectedRoom(null)}
              className="bg-slate-900 text-white font-bold text-xs px-4 py-2.5 rounded-xl">
              Close
            </button>
          </div>
        </div>
      )}

      {rooms.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center space-y-2">
          <BedDouble size={32} className="mx-auto text-slate-300" />
          <p className="font-bold text-slate-900">No rooms match your filters</p>
          <p className="text-sm text-slate-500">Try a different search, or add a room above.</p>
        </div>
      ) : (
        <RoomFloorGrid
          rooms={rooms}
          residents={residents}
          totalFloors={totalFloors}
          onRoomClick={setSelectedRoom}
          onAddRoom={(floor) => {
            setForm((f) => ({ ...f, floor }));
            setShowAddForm(true);
          }}
        />
      )}
    </div>
  );
}
