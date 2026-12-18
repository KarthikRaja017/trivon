"use client";

import React from "react";
import Portal from "../ui/Portal";
import { Room, Resident } from "../../types";
import RoomStatusBadge from "./RoomStatusBadge";
import { X, Edit2, Trash2, ShieldAlert, Check, Plus, ExternalLink, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useInventoryStore } from "../../store/inventoryStore";

interface RoomDetailsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  room: Room | null;
  residents: Resident[];
  onEdit: () => void;
  onDelete: () => void;
  onStatusChange: (status: any) => void;
  onBedCountChange?: (newTotal: number) => void;
}

export default function RoomDetailsDrawer({
  isOpen,
  onClose,
  room,
  residents,
  onEdit,
  onDelete,
  onStatusChange,
  onBedCountChange,
}: RoomDetailsDrawerProps) {
  const { allocations, items } = useInventoryStore();

  if (!isOpen || !room) return null;

  // Filter occupants in this room
  const roomOccupants = residents.filter((res) => res.profile.room_id === room.id);
  const roomAllocations = allocations.filter((alloc) => alloc.room_id === room.id);

  // Generate bed slots (e.g. Bed A, Bed B, Bed C based on capacity)
  const bedLetters = ["A", "B", "C", "D", "E", "F", "G", "H"];
  const bedSlots = Array.from({ length: room.total_beds }, (_, idx) => {
    const letter = bedLetters[idx] || `${idx + 1}`;
    const occupant = roomOccupants.find((res) => res.profile.bed_number.toUpperCase() === letter);
    return {
      bedNumber: letter,
      occupant,
    };
  });

  return (
    <Portal>
    <div className="fixed inset-0 bg-black/40 backdrop-blur-md flex items-center justify-center z-50 animate-fadeIn select-none p-4 pointer-events-auto">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative bg-white rounded-3xl border border-border shadow-xl w-full max-w-lg flex flex-col max-h-[90vh] overflow-hidden transform transition-all text-left">
        
        {/* Header section */}
        <div className="px-6 py-5 border-b border-border flex justify-between items-center bg-[#FFFDFB]">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <h2 className="text-xl font-extrabold text-textPrimary tracking-tight">
                Room {room.room_number} Details
              </h2>
              <RoomStatusBadge status={room.status as any} />
            </div>
            <p className="text-[10px] text-textSecondary uppercase font-extrabold tracking-widest leading-none">
              Floor {room.floor} • {room.room_type} Sharing
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-textSecondary hover:text-textPrimary hover:bg-hoverBg rounded-xl transition-all outline-none"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content details body scrollable */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Key Quick stats */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-[#FFF9F3]/50 border border-border/80 rounded-2xl p-4 text-center">
              <span className="text-[10px] text-textSecondary uppercase font-bold tracking-widest block mb-1">
                Monthly Bed Rent
              </span>
              <span className="text-xl font-extrabold text-primary tracking-tight">
                ₹{room.monthly_rent.toLocaleString("en-IN")}
              </span>
            </div>

            <div className="bg-hoverBg/50 border border-border/80 rounded-2xl p-4 text-center">
              <span className="text-[10px] text-textSecondary uppercase font-bold tracking-widest block mb-1">
                Active Occupancy
              </span>
              <span className="text-xl font-extrabold text-textPrimary tracking-tight">
                {room.occupied_beds} / {room.total_beds} Beds
              </span>
            </div>
          </div>

          {/* Roster list of beds */}
          <div className="space-y-3.5 text-left">
            <div className="flex justify-between items-center border-b border-border pb-2">
              <h3 className="text-xs font-extrabold text-textPrimary uppercase tracking-widest">
                Bed Roster & Occupancy
              </h3>
              <div className="flex items-center gap-1.5">
                {onBedCountChange && room.total_beds > room.occupied_beds && (
                  <button
                    onClick={() => onBedCountChange(room.total_beds - 1)}
                    className="bg-[#FFEDEF] text-[#DC2626] hover:bg-[#DC2626]/20 px-2 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-colors outline-none"
                  >
                    Remove Empty
                  </button>
                )}
                {onBedCountChange && (
                  <button
                    onClick={() => onBedCountChange(room.total_beds + 1)}
                    className="bg-primary/10 text-primary hover:bg-primary/20 px-2 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1 transition-colors outline-none"
                  >
                    <Plus size={12} strokeWidth={3} />
                    Add Bed
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-3">
              {bedSlots.map((slot) => {
                const isOccupied = !!slot.occupant;
                return (
                  <div
                    key={slot.bedNumber}
                    className={`border rounded-2xl p-4 flex items-center justify-between transition-all select-none ${
                      isOccupied
                        ? "bg-white border-border"
                        : "bg-[#FAFAFB] border-dashed border-border"
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      {/* Bed Tag indicator */}
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-extrabold text-sm ${
                          isOccupied
                            ? "bg-primary/8 text-primary"
                            : "bg-textSecondary/8 text-textSecondary"
                        }`}
                      >
                        Bed {slot.bedNumber}
                      </div>

                      {isOccupied && slot.occupant ? (
                        <div className="space-y-0.5">
                          <span className="font-extrabold text-sm text-textPrimary block">
                            {slot.occupant.user.name}
                          </span>
                          <span className="text-[10px] text-textSecondary font-medium block">
                            {slot.occupant.profile.purpose_of_stay} • Checked in: {slot.occupant.profile.check_in_date}
                          </span>
                        </div>
                      ) : (
                        <div className="space-y-0.5">
                          <span className="font-extrabold text-xs text-textSecondary block">
                            Vacant Slot
                          </span>
                          <span className="text-[10px] text-textMuted font-medium block">
                            Available for onboarding
                          </span>
                        </div>
                      )}
                    </div>

                    {isOccupied && slot.occupant ? (
                      <Link
                        href={`/dashboard/residents/${slot.occupant.user.id || slot.occupant.profile.id}`}
                        className="py-1.5 px-3 bg-hoverBg hover:bg-primary/8 text-textSecondary hover:text-primary rounded-xl text-[11px] font-bold flex items-center gap-1.5 border border-border hover:border-primary/20 transition-all"
                      >
                        Profile <ExternalLink size={12} />
                      </Link>
                    ) : (
                      room.status === "available" && (
                        <Link
                          href={`/dashboard/residents/add?room_id=${room.id}&bed_number=${slot.bedNumber}`}
                          className="py-1.5 px-3 bg-white hover:bg-success/8 text-textSecondary hover:text-success rounded-xl text-[11px] font-bold flex items-center gap-1.5 border border-dashed border-border hover:border-success/30 hover:border-solid transition-all"
                        >
                          Onboard <Plus size={12} />
                        </Link>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Amenities grid */}
          <div className="space-y-2.5 text-left">
            <h3 className="text-xs font-extrabold text-textPrimary uppercase tracking-widest border-b border-border pb-2">
              Amenities Provided
            </h3>

            {room.amenities.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {room.amenities.map((amenity) => (
                  <span
                    key={amenity}
                    className="py-1.5 px-3 bg-[#F1EBFF] text-[#FF6B00] rounded-xl text-[10px] font-bold border border-[#FFE4CC] select-none"
                  >
                    {amenity}
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-[10px] text-textMuted font-bold">
                No extra amenities declared.
              </span>
            )}
          </div>

          {/* Allocated Inventory Assets */}
          <div className="space-y-2.5 text-left">
            <h3 className="text-xs font-extrabold text-textPrimary uppercase tracking-widest border-b border-border pb-2 flex justify-between items-center">
              <span>Allocated Assets & Inventory</span>
              <span className="text-[10px] bg-primary/10 text-primary px-2.5 py-0.5 rounded-full font-extrabold">
                {roomAllocations.reduce((sum, a) => sum + a.quantity, 0)} Units
              </span>
            </h3>
            {roomAllocations.length > 0 ? (
              <div className="space-y-2">
                {roomAllocations.map((alloc) => {
                  const item = items.find((i) => i.id === alloc.inventory_item_id);
                  return (
                    <div key={alloc.id} className="flex justify-between items-center bg-hoverBg/40 border border-border/60 rounded-xl p-2.5">
                      <div>
                        <span className="font-extrabold text-xs text-textPrimary block">
                          {item?.name || "Unknown Asset"}
                        </span>
                        <span className="text-[9px] text-textMuted uppercase font-extrabold tracking-wider">
                          {item?.category || "Other"}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="font-extrabold text-xs text-primary bg-primary/8 px-2 py-1 rounded-lg">
                          Qty: {alloc.quantity}
                        </span>
                        {alloc.notes && (
                          <span className="text-[9px] text-textSecondary block mt-0.5 font-medium italic">
                            {alloc.notes}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-[10px] text-textMuted font-bold italic">
                No inventory assets allocated to this room yet.
              </p>
            )}
          </div>
        </div>

        {/* Drawer footer options */}
        <div className="px-6 py-5 border-t border-border bg-white flex justify-between items-center shrink-0">
          <button
            onClick={() => {
              if (room.occupied_beds > 0) {
                if (confirm(`Warning: Room has ${room.occupied_beds} active occupant(s). Deleting the room is not allowed until they are reassigned. Would you like to view occupants?`)) {
                  // Keep drawer open
                }
                return;
              }
              onDelete();
            }}
            className="py-2.5 px-4 bg-white border border-[#DC2626]/30 hover:border-[#DC2626] text-[#DC2626] hover:bg-[#FFEDEF] rounded-xl font-bold text-xs flex items-center gap-2 transition-all shadow-sm"
          >
            <Trash2 size={14} /> Remove Room
          </button>

          <button
            onClick={onEdit}
            className="py-2.5 px-5 bg-white border border-border text-textPrimary hover:bg-hoverBg rounded-xl font-bold text-xs flex items-center gap-2 transition-all shadow-sm"
          >
            <Edit2 size={14} /> Edit Parameters
          </button>
        </div>

      </div>
    </div>
    </Portal>
  );
}
