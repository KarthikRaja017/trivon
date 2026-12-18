import React, { useEffect, useState } from "react";
import Portal from "../ui/Portal";
import { useForm } from "react-hook-form";
import { X, Wrench, AlertTriangle, MessageSquare, ShieldAlert, AlertCircle } from "lucide-react";
import { InventoryItem, InventoryAllocation } from "../../types/inventory";

interface LogDamageModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedItem: InventoryItem | null;
  items: InventoryItem[];
  allocations: InventoryAllocation[];
  onLogDamage: (payload: {
    inventory_item_id: string;
    room_id: string | null;
    quantity: number;
    notes?: string;
  }) => Promise<boolean> | boolean;
}

export default function LogDamageModal({
  isOpen,
  onClose,
  selectedItem,
  items,
  allocations,
  onLogDamage,
}: LogDamageModalProps) {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      inventory_item_id: "",
      source_type: "storage", // "storage" or "room"
      room_allocation_id: "", // allocation ID if source_type === "room"
      quantity: 1,
      notes: "",
    },
  });

  const watchedItemId = watch("inventory_item_id");
  const watchedSourceType = watch("source_type");
  const watchedRoomAllocationId = watch("room_allocation_id");

  const currentItem = items.find((i) => i.id === watchedItemId) || selectedItem;

  // Filter allocations belonging to the selected inventory item
  const itemAllocations = allocations.filter(
    (a) => a.inventory_item_id === (currentItem?.id || "")
  );

  // Calculate maximum allowed quantity to damage
  let maxQuantity = 0;
  if (currentItem) {
    if (watchedSourceType === "storage") {
      maxQuantity = currentItem.available_quantity;
    } else {
      const selectedAlloc = itemAllocations.find((a) => a.id === watchedRoomAllocationId);
      maxQuantity = selectedAlloc ? selectedAlloc.quantity : 0;
    }
  }

  useEffect(() => {
    if (isOpen) {
      const itemId = selectedItem?.id || (items.length > 0 ? items[0].id : "");
      const initialAlloc = allocations.find((a) => a.inventory_item_id === itemId);
      reset({
        inventory_item_id: itemId,
        source_type: initialAlloc ? "room" : "storage",
        room_allocation_id: initialAlloc?.id || "",
        quantity: 1,
        notes: "",
      });
    }
  }, [isOpen, selectedItem, items, reset, allocations]);

  if (!isOpen) return null;

  const onSubmit = async (data: any) => {
    let roomId: string | null = null;

    if (data.source_type === "room") {
      const selectedAlloc = itemAllocations.find((a) => a.id === data.room_allocation_id);
      if (selectedAlloc) {
        roomId = selectedAlloc.room_id;
      }
    }

    const success = await onLogDamage({
      inventory_item_id: data.inventory_item_id,
      room_id: roomId,
      quantity: Number(data.quantity),
      notes: data.notes || undefined,
    });

    if (success) {
      onClose();
    }
  };

  return (
    <Portal>
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-md select-none">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl overflow-hidden border border-[#F0E2D6] animate-scaleIn mx-4">
        
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#FFEDEF] border-b border-[#FFD6DC] flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-[#FFD6DC] text-[#DC2626] rounded-lg">
              <ShieldAlert size={18} />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#1F2430]">
                Report Damaged Asset
              </h2>
              <p className="text-[10px] text-[#5B6472] font-semibold">
                Move broken or malfunctioning items to maintenance logs for repair
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-[#FFD6DC] text-[#DC2626] rounded-lg transition-colors outline-none"
          >
            <X size={16} />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4 text-xs">
          
          {/* Select Inventory Item */}
          <div className="space-y-1">
            <label className="font-extrabold text-[#1F2430]">Select Asset Item *</label>
            {selectedItem ? (
              <div className="w-full bg-[#FBF1E8] border border-[#F0E2D6] rounded-xl py-2.5 px-4 font-bold text-[#1F2430] flex justify-between items-center">
                <span>{selectedItem.name}</span>
                <span className="text-[10px] text-[#5B6472]">({selectedItem.category})</span>
              </div>
            ) : (
              <select
                {...register("inventory_item_id", { required: "Please select an asset" })}
                className="w-full bg-[#FFFDFB] border border-[#F0E2D6] rounded-xl py-2.5 px-4 font-bold text-[#1F2430] outline-none focus:bg-white focus:border-[#FF6B00] transition-all"
              >
                <option value="">-- Choose Asset --</option>
                {items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} (Total: {item.total_quantity}, Storage: {item.available_quantity})
                  </option>
                ))}
              </select>
            )}
            {errors.inventory_item_id && (
              <p className="text-[10px] font-bold text-[#DC2626] flex items-center gap-1 mt-0.5">
                <AlertCircle size={10} />
                {errors.inventory_item_id.message as string}
              </p>
            )}
          </div>

          {/* Source Selector */}
          <div className="space-y-1">
            <label className="font-extrabold text-[#1F2430]">Damage Source *</label>
            <div className="grid grid-cols-2 gap-3 mt-1">
              <label
                className={`flex items-center justify-center gap-2 py-2.5 px-4 border rounded-xl font-bold cursor-pointer transition-all ${
                  watchedSourceType === "storage"
                    ? "bg-[#FFEDEF] border-[#DC2626] text-[#DC2626]"
                    : "bg-[#FFFDFB] border-[#F0E2D6] text-[#5B6472] hover:bg-[#FBF1E8]"
                }`}
              >
                <input
                  type="radio"
                  value="storage"
                  {...register("source_type")}
                  className="hidden"
                />
                From Storage / Depot
              </label>

              <label
                className={`flex items-center justify-center gap-2 py-2.5 px-4 border rounded-xl font-bold cursor-pointer transition-all ${
                  watchedSourceType === "room"
                    ? "bg-[#FFEDEF] border-[#DC2626] text-[#DC2626]"
                    : "bg-[#FFFDFB] border-[#F0E2D6] text-[#5B6472] hover:bg-[#FBF1E8]"
                }`}
              >
                <input
                  type="radio"
                  value="room"
                  {...register("source_type")}
                  className="hidden"
                  disabled={itemAllocations.length === 0}
                />
                From Room Allocation
              </label>
            </div>
            {watchedSourceType === "room" && itemAllocations.length === 0 && (
              <p className="text-[9px] font-bold text-[#D97706] mt-1 flex items-center gap-1">
                <AlertTriangle size={10} />
                This item has not been allocated to any rooms yet.
              </p>
            )}
          </div>

          {/* Allocation Selector */}
          {watchedSourceType === "room" && itemAllocations.length > 0 && (
            <div className="space-y-1 animate-fadeIn">
              <label className="font-extrabold text-[#1F2430]">Select Allocated Location *</label>
              <select
                {...register("room_allocation_id", {
                  required: watchedSourceType === "room" ? "Please select a room allocation source" : false,
                })}
                className="w-full bg-[#FFFDFB] border border-[#F0E2D6] rounded-xl py-2.5 px-4 font-bold text-[#1F2430] outline-none focus:bg-white focus:border-[#FF6B00] transition-all"
              >
                <option value="">-- Choose Room Allocation --</option>
                {itemAllocations.map((alloc) => (
                  <option key={alloc.id} value={alloc.id}>
                    {alloc.room_number ? `Room ${alloc.room_number}` : "Common Area"} ({alloc.quantity} units allocated)
                  </option>
                ))}
              </select>
              {errors.room_allocation_id && (
                <p className="text-[10px] font-bold text-[#DC2626] flex items-center gap-1 mt-0.5">
                  <AlertCircle size={10} />
                  {errors.room_allocation_id.message as string}
                </p>
              )}
            </div>
          )}

          {/* Quantity & Notes */}
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="font-extrabold text-[#1F2430]">
                Damaged Quantity * (Max: {maxQuantity})
              </label>
              <input
                type="number"
                min="1"
                max={maxQuantity}
                placeholder="e.g. 1"
                {...register("quantity", {
                  required: "Quantity is required",
                  min: { value: 1, message: "Must be at least 1" },
                  validate: (val) =>
                    Number(val) <= maxQuantity ||
                    `Quantity cannot exceed source limit (${maxQuantity} units)`,
                })}
                className="w-full bg-[#FFFDFB] border border-[#F0E2D6] rounded-xl py-2.5 px-4 font-bold text-[#1F2430] outline-none focus:bg-white focus:border-[#FF6B00] transition-all"
              />
              {errors.quantity && (
                <p className="text-[10px] font-bold text-[#DC2626] flex items-center gap-1 mt-0.5">
                  <AlertCircle size={10} />
                  {errors.quantity.message as string}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label className="font-extrabold text-[#1F2430] flex items-center gap-1">
                <MessageSquare size={12} className="text-[#5B6472]" /> Damage Description / Repair Remarks *
              </label>
              <textarea
                placeholder="Describe the issue (e.g. bed frame cracked, remote screen broken, washing machine water pipe leaking)..."
                rows={2}
                {...register("notes", { required: "Please describe the damage" })}
                className="w-full bg-[#FFFDFB] border border-[#F0E2D6] rounded-xl py-2.5 px-4 font-semibold text-[#1F2430] outline-none focus:bg-white focus:border-[#FF6B00] transition-all resize-none"
              />
              {errors.notes && (
                <p className="text-[10px] font-bold text-[#DC2626] flex items-center gap-1 mt-0.5">
                  <AlertCircle size={10} />
                  {errors.notes.message as string}
                </p>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-3 pt-4 border-t border-[#F0E2D6] mt-6">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 bg-white border border-[#F0E2D6] hover:bg-[#FFFDFB] text-[#5B6472] rounded-xl font-extrabold transition-colors outline-none"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={maxQuantity === 0}
              className={`px-5 py-2.5 text-white rounded-xl font-extrabold shadow-sm transition-colors outline-none ${
                maxQuantity === 0
                  ? "bg-[#DC2626]/50 cursor-not-allowed"
                  : "bg-[#DC2626] hover:bg-[#DC2626]/90"
              }`}
            >
              Log Damage
            </button>
          </div>

        </form>
      </div>
    </div>
    </Portal>
  );
}
