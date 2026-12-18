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
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl overflow-hidden border border-[#E5E7EB] animate-scaleIn mx-4">
        
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#FFF8ED] border-b border-[#FEF3C7] flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-[#FEF3C7] text-[#FFB800] rounded-lg">
              <ShoppingCart size={18} />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#1A1D23]">
                Create Procurement Request
              </h2>
              <p className="text-[10px] text-[#6B7280] font-semibold">
                Generate a new vendor purchase order to replenish property stock
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-[#FEF3C7] text-[#FFB800] rounded-lg transition-colors outline-none"
          >
            <X size={16} />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4 text-xs">
          
          {/* Select Inventory Item */}
          <div className="space-y-1">
            <label className="font-extrabold text-[#1A1D23]">Select Asset to Replenish *</label>
            {selectedItem ? (
              <div className="w-full bg-[#F3F4F6] border border-[#E5E7EB] rounded-xl py-2.5 px-4 font-bold text-[#1A1D23] flex justify-between items-center">
                <span>{selectedItem.name}</span>
                <span className="text-[10px] text-[#6B7280]">(Threshold: {selectedItem.min_threshold}, Avail: {selectedItem.available_quantity})</span>
              </div>
            ) : (
              <select
                {...register("inventory_item_id", { required: "Please select an asset" })}
                className="w-full bg-[#F8F9FC] border border-[#E5E7EB] rounded-xl py-2.5 px-4 font-bold text-[#1A1D23] outline-none focus:bg-white focus:border-[#4F7CFF] transition-all"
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
              <p className="text-[10px] font-bold text-[#FF3B30] flex items-center gap-1 mt-0.5">
                <AlertCircle size={10} />
                {errors.inventory_item_id.message as string}
              </p>
            )}
          </div>

          {/* Quantity & Unit Price */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="font-extrabold text-[#1A1D23]">Reorder Quantity *</label>
              <input
                type="number"
                min="1"
                placeholder="e.g. 20"
                {...register("quantity", {
                  required: "Reorder quantity is required",
                  min: { value: 1, message: "Must be at least 1" },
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
                <IndianRupee size={12} className="text-[#6B7280]" /> Unit Price (₹) *
              </label>
              <input
                type="number"
                min="0"
                placeholder="e.g. 150"
                {...register("unit_price", {
                  required: "Unit price is required",
                  min: { value: 0, message: "Cannot be negative" },
                })}
                className="w-full bg-[#F8F9FC] border border-[#E5E7EB] rounded-xl py-2.5 px-4 font-bold text-[#1A1D23] outline-none focus:bg-white focus:border-[#4F7CFF] transition-all"
              />
              {errors.unit_price && (
                <p className="text-[10px] font-bold text-[#FF3B30] flex items-center gap-1 mt-0.5">
                  <AlertCircle size={10} />
                  {errors.unit_price.message as string}
                </p>
              )}
            </div>
          </div>

          {/* Dynamic Valuation Display */}
          <div className="p-3 bg-[#FFF8ED] rounded-xl border border-[#FEF3C7] flex justify-between items-center">
            <span className="font-extrabold text-[#B45309]">Estimated Total Expense:</span>
            <span className="text-sm font-extrabold text-[#FF8C42] flex items-center">
              ₹ {totalPrice.toLocaleString("en-IN")}
            </span>
          </div>

          {/* Notes & Supplier details */}
          <div className="space-y-1">
            <label className="font-extrabold text-[#1A1D23] flex items-center gap-1">
              <MessageSquare size={12} className="text-[#6B7280]" /> Procurement Notes / Vendor Details
            </label>
            <textarea
              placeholder="e.g. Vendor: Apex Furniture Inc, Contact: 9876543210, estimated delivery 3-5 days. Ordered due to low-stock threshold alert."
              rows={3}
              {...register("notes")}
              className="w-full bg-[#F8F9FC] border border-[#E5E7EB] rounded-xl py-2.5 px-4 font-semibold text-[#1A1D23] outline-none focus:bg-white focus:border-[#4F7CFF] transition-all resize-none"
            />
          </div>

          <p className="text-[9px] font-semibold text-[#6B7280] leading-normal bg-[#F3F4F6] p-2.5 rounded-lg border border-[#E5E7EB]">
            💡 **Stock Automation Tip**: Once the vendor delivers the order, mark this request's status as **"completed"** from the procurement tracker. The system will automatically add these items to your storage stockpile.
          </p>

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
              className="px-5 py-2.5 bg-[#FF8C42] hover:bg-[#FF8C42]/90 text-white rounded-xl font-extrabold shadow-sm transition-colors outline-none"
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
