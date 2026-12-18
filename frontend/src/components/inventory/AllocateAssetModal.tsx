import React, { useEffect } from "react";
import Portal from "../ui/Portal";
import { useForm } from "react-hook-form";
import { X, Layers, Bed, HelpCircle, AlertCircle, Bookmark } from "lucide-react";
import { InventoryItem } from "../../types/inventory";
import { useResidentStore } from "../../store/residentStore";

interface AllocateAssetModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedItem: InventoryItem | null;
  items: InventoryItem[];
  onAllocate: (payload: {
    inventory_item_id: string;
    room_id: string | null;
    room_number?: string;
    floor?: number | null;
    quantity: number;
    notes?: string;
  }) => Promise<boolean> | boolean;
}

export default function AllocateAssetModal({
  isOpen,
  onClose,
  selectedItem,
  items,
  onAllocate,
}: AllocateAssetModalProps) {
  const { rooms } = useResidentStore();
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
      room_selection: "", // empty by default to enforce choice
      quantity: 1,
      notes: "",
    },
  });

  // Watch selected values for validation and real-time helpers
  const watchedItemId = watch("inventory_item_id");
  const watchedQuantity = Number(watch("quantity") || 0);
  const watchedRoomSelection = watch("room_selection");

  // Fetch the selected item's current stock levels
  const currentItem = items.find((i) => i.id === watchedItemId) || selectedItem;
  const availableStock = currentItem ? currentItem.available_quantity : 0;

  useEffect(() => {
    if (isOpen) {
      reset({
        inventory_item_id: selectedItem?.id || (items.length > 0 ? items[0].id : ""),
        room_selection: "",
        quantity: 1,
        notes: "",
      });
    }
  }, [isOpen, selectedItem, items, reset]);

  if (!isOpen) return null;

  const onSubmit = async (data: any) => {
    let roomId: string = "";
    let roomNum = "";
    let flNum: number | null = null;

    const selectedRoom = rooms.find((r) => r.id === data.room_selection);
    if (selectedRoom) {
      roomId = selectedRoom.id;
      roomNum = selectedRoom.room_number;
      flNum = selectedRoom.floor;
    } else {
      return; // Validation safety
    }

    const success = await onAllocate({
      inventory_item_id: data.inventory_item_id,
      room_id: roomId,
      room_number: roomNum,
      floor: flNum,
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
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl overflow-hidden border border-[#E5E7EB] animate-scaleIn mx-4">
        
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#F8F9FC] border-b border-[#E5E7EB] flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-[#EEF2FF] text-[#4F7CFF] rounded-lg">
              <Layers size={18} />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#1A1D23]">
                Allocate Physical Asset
              </h2>
              <p className="text-[10px] text-[#6B7280] font-semibold">
                Assign available items from storage to specific rooms or shared amenities
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-[#E5E7EB] text-[#6B7280] rounded-lg transition-colors outline-none"
          >
            <X size={16} />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4 text-xs">
          
          {/* Select Inventory Item */}
          <div className="space-y-1">
            <label className="font-extrabold text-[#1A1D23]">Select Asset Item *</label>
            {selectedItem ? (
              <div className="w-full bg-[#F3F4F6] border border-[#E5E7EB] rounded-xl py-2.5 px-4 font-bold text-[#1A1D23] flex justify-between items-center">
                <span>{selectedItem.name}</span>
                <span className="text-[10px] text-[#6B7280]">({selectedItem.category})</span>
              </div>
            ) : (
              <select
                {...register("inventory_item_id", { required: "Please select an asset" })}
                className="w-full bg-[#F8F9FC] border border-[#E5E7EB] rounded-xl py-2.5 px-4 font-bold text-[#1A1D23] outline-none focus:bg-white focus:border-[#4F7CFF] transition-all"
              >
                <option value="">-- Choose Asset --</option>
                {items
                  .filter((item) => item.available_quantity > 0)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} (Avail: {item.available_quantity})
                    </option>
                  ))}
              </select>
            )}
            {errors.inventory_item_id && (
              <p className="text-[10px] font-bold text-[#FF3B30] flex items-center gap-1 mt-0.5">
                <AlertCircle size={10} />
                {errors.inventory_item_id.message as string}
              </p>
            )}
          </div>

          {/* Allocation Location Dropdown */}
          <div className="space-y-1">
            <label className="font-extrabold text-[#1A1D23] flex items-center gap-1">
              <Bed size={12} className="text-[#6B7280]" /> Assignment Location *
            </label>
            <select
              {...register("room_selection", { required: "Please select a target room for allocation" })}
              className="w-full bg-[#F8F9FC] border border-[#E5E7EB] rounded-xl py-2.5 px-4 font-bold text-[#1A1D23] outline-none focus:bg-white focus:border-[#4F7CFF] transition-all"
            >
              <option value="">-- Choose Allocation Room --</option>
              {rooms
                .slice()
                .sort((a, b) => a.room_number.localeCompare(b.room_number))
                .map((room) => (
                  <option key={room.id} value={room.id}>
                    Room {room.room_number} (Floor {room.floor} - {room.room_type})
                  </option>
                ))}
            </select>
            {errors.room_selection && (
              <p className="text-[10px] font-bold text-[#FF3B30] flex items-center gap-1 mt-0.5">
                <AlertCircle size={10} />
                {errors.room_selection.message as string}
              </p>
            )}
          </div>

          {/* Available Quantity Info Callout */}
          {currentItem && (
            <div className="p-3 bg-[#EEF2FF] rounded-xl border border-[#DDE4FF] flex items-start gap-2.5">
              <HelpCircle size={14} className="text-[#4F7CFF] shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold text-[#1A1D23] text-[11px]">
                  Warehouse Stock Safety Summary
                </p>
                <div className="grid grid-cols-3 gap-2 mt-1 text-[10px] font-semibold text-[#6B7280]">
                  <div>Total Stock: <span className="font-bold text-[#1A1D23]">{currentItem.total_quantity}</span></div>
                  <div>In Use: <span className="font-bold text-[#1A1D23]">{currentItem.in_use_quantity}</span></div>
                  <div>Available: <span className="font-bold text-[#4F7CFF]">{availableStock} units</span></div>
                </div>
              </div>
            </div>
          )}

          {/* Quantity & Notes */}
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="font-extrabold text-[#1A1D23]">Quantity to Allocate *</label>
              <input
                type="number"
                min="1"
                max={availableStock}
                placeholder="e.g. 2"
                {...register("quantity", {
                  required: "Allocation quantity is required",
                  min: { value: 1, message: "Quantity must be at least 1" },
                  validate: (val) =>
                    Number(val) <= availableStock ||
                    `Allocation quantity cannot exceed available stock (${availableStock} units)`,
                })}
                className="w-full bg-[#F8F9FC] border border-[#E5E7EB] rounded-xl py-2.5 px-4 font-bold text-[#1A1D23] outline-none focus:bg-white focus:border-[#4F7CFF] transition-all"
              />
              {errors.quantity && (
                <p className="text-[10px] font-bold text-[#FF3B30] flex items-center gap-1 mt-0.5">
                  <AlertCircle size={10} />
                  {errors.quantity.message as string}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label className="font-extrabold text-[#1A1D23] flex items-center gap-1">
                <Bookmark size={12} className="text-[#6B7280]" /> Allocation Remarks / Notes
              </label>
              <textarea
                placeholder="e.g. Assigned to bed A near window, extra backup remote placed inside study drawer..."
                rows={2}
                {...register("notes")}
                className="w-full bg-[#F8F9FC] border border-[#E5E7EB] rounded-xl py-2.5 px-4 font-semibold text-[#1A1D23] outline-none focus:bg-white focus:border-[#4F7CFF] transition-all resize-none"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-3 pt-4 border-t border-[#E5E7EB] mt-6">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 bg-white border border-[#E5E7EB] hover:bg-[#F8F9FC] text-[#6B7280] rounded-xl font-extrabold transition-colors outline-none"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={availableStock === 0}
              className={`px-5 py-2.5 text-white rounded-xl font-extrabold shadow-sm transition-colors outline-none ${
                availableStock === 0
                  ? "bg-[#FF8C42]/50 cursor-not-allowed"
                  : "bg-[#FF8C42] hover:bg-[#FF8C42]/90"
              }`}
            >
              Confirm Allocation
            </button>
          </div>

        </form>
      </div>
    </div>
    </Portal>
  );
}
