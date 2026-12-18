import React, { useEffect } from "react";
import Portal from "../ui/Portal";
import { useForm } from "react-hook-form";
import { X, ShoppingCart, IndianRupee, AlertCircle, MessageSquare } from "lucide-react";
import { InventoryItem } from "../../types/inventory";

interface ProcureStockModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedItem: InventoryItem | null;
  items: InventoryItem[];
  onProcure: (payload: {
    inventory_item_id: string;
    quantity: number;
    unit_price: number;
    notes?: string;
  }) => void;
}

export default function ProcureStockModal({
  isOpen,
  onClose,
  selectedItem,
  items,
  onProcure,
}: ProcureStockModalProps) {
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
      quantity: 10,
      unit_price: 0,
      notes: "",
    },
  });

  const watchedItemId = watch("inventory_item_id");
  const watchedQuantity = Number(watch("quantity") || 0);
  const watchedUnitPrice = Number(watch("unit_price") || 0);

  // Prefill unit price when item changes
  useEffect(() => {
    const item = items.find((i) => i.id === watchedItemId);
    if (item) {
      setValue("unit_price", item.unit_price);
    }
  }, [watchedItemId, items, setValue]);

  useEffect(() => {
    if (isOpen) {
      const itemId = selectedItem?.id || (items.length > 0 ? items[0].id : "");
      const item = items.find((i) => i.id === itemId);
      reset({
        inventory_item_id: itemId,
        quantity: item ? Math.max(10, item.min_threshold * 2) : 10,
        unit_price: item ? item.unit_price : 0,
        notes: "",
      });
    }
  }, [isOpen, selectedItem, items, reset]);

  if (!isOpen) return null;

  const onSubmit = (data: any) => {
    onProcure({
      inventory_item_id: data.inventory_item_id,
      quantity: Number(data.quantity),
      unit_price: Number(data.unit_price),
      notes: data.notes || undefined,
    });
    onClose();
  };

  const totalPrice = watchedQuantity * watchedUnitPrice;

  return (
    <Portal>
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-md select-none">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl overflow-hidden border border-[#F0E2D6] animate-scaleIn mx-4">
        
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#FFF6E0] border-b border-[#FFE9B3] flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-[#FFE9B3] text-[#D97706] rounded-lg">
              <ShoppingCart size={18} />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#1F2430]">
                Create Procurement Request
              </h2>
              <p className="text-[10px] text-[#5B6472] font-semibold">
                Generate a new vendor purchase order to replenish property stock
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-[#FFE9B3] text-[#D97706] rounded-lg transition-colors outline-none"
          >
            <X size={16} />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4 text-xs">
          
          {/* Select Inventory Item */}
          <div className="space-y-1">
            <label className="font-extrabold text-[#1F2430]">Select Asset to Replenish *</label>
            {selectedItem ? (
              <div className="w-full bg-[#FBF1E8] border border-[#F0E2D6] rounded-xl py-2.5 px-4 font-bold text-[#1F2430] flex justify-between items-center">
                <span>{selectedItem.name}</span>
                <span className="text-[10px] text-[#5B6472]">(Threshold: {selectedItem.min_threshold}, Avail: {selectedItem.available_quantity})</span>
              </div>
            ) : (
              <select
                {...register("inventory_item_id", { required: "Please select an asset" })}
                className="w-full bg-[#FFFDFB] border border-[#F0E2D6] rounded-xl py-2.5 px-4 font-bold text-[#1F2430] outline-none focus:bg-white focus:border-[#FF6B00] transition-all"
              >
                <option value="">-- Choose Asset --</option>
                {items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} (Storage: {item.available_quantity} / Threshold: {item.min_threshold})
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

          {/* Quantity & Unit Price */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="font-extrabold text-[#1F2430]">Reorder Quantity *</label>
              <input
                type="number"
                min="1"
                placeholder="e.g. 20"
                {...register("quantity", {
                  required: "Reorder quantity is required",
                  min: { value: 1, message: "Must be at least 1" },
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
                <IndianRupee size={12} className="text-[#5B6472]" /> Unit Price (₹) *
              </label>
              <input
                type="number"
                min="0"
                placeholder="e.g. 150"
                {...register("unit_price", {
                  required: "Unit price is required",
                  min: { value: 0, message: "Cannot be negative" },
                })}
                className="w-full bg-[#FFFDFB] border border-[#F0E2D6] rounded-xl py-2.5 px-4 font-bold text-[#1F2430] outline-none focus:bg-white focus:border-[#FF6B00] transition-all"
              />
              {errors.unit_price && (
                <p className="text-[10px] font-bold text-[#DC2626] flex items-center gap-1 mt-0.5">
                  <AlertCircle size={10} />
                  {errors.unit_price.message as string}
                </p>
              )}
            </div>
          </div>

          {/* Dynamic Valuation Display */}
          <div className="p-3 bg-[#FFF6E0] rounded-xl border border-[#FFE9B3] flex justify-between items-center">
            <span className="font-extrabold text-[#B45309]">Estimated Total Expense:</span>
            <span className="text-sm font-extrabold text-[#FF8433] flex items-center">
              ₹ {totalPrice.toLocaleString("en-IN")}
            </span>
          </div>

          {/* Notes & Supplier details */}
          <div className="space-y-1">
            <label className="font-extrabold text-[#1F2430] flex items-center gap-1">
              <MessageSquare size={12} className="text-[#5B6472]" /> Procurement Notes / Vendor Details
            </label>
            <textarea
              placeholder="e.g. Vendor: Apex Furniture Inc, Contact: 9876543210, estimated delivery 3-5 days. Ordered due to low-stock threshold alert."
              rows={3}
              {...register("notes")}
              className="w-full bg-[#FFFDFB] border border-[#F0E2D6] rounded-xl py-2.5 px-4 font-semibold text-[#1F2430] outline-none focus:bg-white focus:border-[#FF6B00] transition-all resize-none"
            />
          </div>

          <p className="text-[9px] font-semibold text-[#5B6472] leading-normal bg-[#FBF1E8] p-2.5 rounded-lg border border-[#F0E2D6]">
            💡 **Stock Automation Tip**: Once the vendor delivers the order, mark this request's status as **"completed"** from the procurement tracker. The system will automatically add these items to your storage stockpile.
          </p>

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
              className="px-5 py-2.5 bg-[#FF8433] hover:bg-[#FF8433]/90 text-white rounded-xl font-extrabold shadow-sm transition-colors outline-none"
            >
              Raise Purchase Order
            </button>
          </div>

        </form>
      </div>
    </div>
    </Portal>
  );
}
