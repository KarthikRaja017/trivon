import React, { useEffect } from "react";
import Portal from "../ui/Portal";
import { useForm } from "react-hook-form";
import { X, Package, Layers, MapPin, DollarSign, AlertCircle } from "lucide-react";
import { InventoryItem } from "../../types/inventory";

interface AddInventoryItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  itemToEdit: InventoryItem | null;
  onSave: (data: any) => void;
}

export default function AddInventoryItemModal({
  isOpen,
  onClose,
  itemToEdit,
  onSave,
}: AddInventoryItemModalProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm();

  // Load editing item data into fields
  useEffect(() => {
    if (itemToEdit) {
      reset({
        name: itemToEdit.name,
        category: itemToEdit.category,
        total_quantity: itemToEdit.total_quantity,
        location: itemToEdit.location || "",
        unit_price: itemToEdit.unit_price,
        min_threshold: itemToEdit.min_threshold,
      });
    } else {
      reset({
        name: "",
        category: "Furniture",
        total_quantity: 0,
        location: "",
        unit_price: 0,
        min_threshold: 5,
      });
    }
  }, [itemToEdit, reset, isOpen]);

  if (!isOpen) return null;

  const onSubmit = (data: any) => {
    onSave(data);
    onClose();
  };

  const categories = [
    "Furniture",
    "Appliances",
    "Electronics",
    "Electricals",
    "Linen",
    "Plumbing",
    "Kitchen & Dining",
    "Utility",
    "Other",
  ];

  return (
    <Portal>
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-md select-none">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl overflow-hidden border border-[#E5E7EB] animate-scaleIn mx-4">
        
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#F8F9FC] border-b border-[#E5E7EB] flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-[#EEF2FF] text-[#4F7CFF] rounded-lg">
              <Package size={18} />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#1A1D23]">
                {itemToEdit ? "Modify Asset Specifications" : "Onboard New Property Asset"}
              </h2>
              <p className="text-[10px] text-[#6B7280] font-semibold">
                {itemToEdit ? "Update inventory tags, locations, and thresholds" : "Introduce hardware, tools, or amenities into catalog"}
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
          
          {/* Asset Name */}
          <div className="space-y-1">
            <label className="font-extrabold text-[#1A1D23]">Asset Item Name *</label>
            <input
              type="text"
              placeholder="e.g. Split AC Remote Controller, Wooden Chair"
              {...register("name", { required: "Item name is required" })}
              className="w-full bg-[#F8F9FC] border-1.5 border-[#E5E7EB] rounded-xl py-2.5 px-4 font-semibold text-[#1A1D23] outline-none focus:bg-white focus:border-[#4F7CFF] transition-all"
            />
            {errors.name && (
              <p className="text-[10px] font-bold text-[#FF3B30] flex items-center gap-1 mt-0.5">
                <AlertCircle size={10} />
                {errors.name.message as string}
              </p>
            )}
          </div>

          {/* Category & Location */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="font-extrabold text-[#1A1D23]">Category *</label>
              <select
                {...register("category", { required: true })}
                className="w-full bg-[#F8F9FC] border-1.5 border-[#E5E7EB] rounded-xl py-2.5 px-4 font-bold text-[#1A1D23] outline-none focus:bg-white focus:border-[#4F7CFF] transition-all"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-extrabold text-[#1A1D23] flex items-center gap-1">
                <MapPin size={12} className="text-[#6B7280]" /> Storage Location
              </label>
              <input
                type="text"
                placeholder="e.g. Store Room 1"
                {...register("location")}
                className="w-full bg-[#F8F9FC] border-1.5 border-[#E5E7EB] rounded-xl py-2.5 px-4 font-semibold text-[#1A1D23] outline-none focus:bg-white focus:border-[#4F7CFF] transition-all"
              />
            </div>
          </div>

          {/* Quantity & Unit Cost */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="font-extrabold text-[#1A1D23]">Initial Total Quantity *</label>
              <input
                type="number"
                min="0"
                placeholder="e.g. 50"
                {...register("total_quantity", { 
                  required: "Quantity is required", 
                  min: { value: 0, message: "Cannot be negative" } 
                })}
                className="w-full bg-[#F8F9FC] border-1.5 border-[#E5E7EB] rounded-xl py-2.5 px-4 font-bold text-[#1A1D23] outline-none focus:bg-white focus:border-[#4F7CFF] transition-all"
              />
              {errors.total_quantity && (
                <p className="text-[10px] font-bold text-[#FF3B30] flex items-center gap-1 mt-0.5">
                  <AlertCircle size={10} />
                  {errors.total_quantity.message as string}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label className="font-extrabold text-[#1A1D23] flex items-center gap-1">
                <DollarSign size={12} className="text-[#6B7280]" /> Unit Price (₹)
              </label>
              <input
                type="number"
                min="0"
                placeholder="e.g. 120"
                {...register("unit_price", { 
                  required: "Unit price is required",
                  min: { value: 0, message: "Cannot be negative" }
                })}
                className="w-full bg-[#F8F9FC] border-1.5 border-[#E5E7EB] rounded-xl py-2.5 px-4 font-bold text-[#1A1D23] outline-none focus:bg-white focus:border-[#4F7CFF] transition-all"
              />
              {errors.unit_price && (
                <p className="text-[10px] font-bold text-[#FF3B30] flex items-center gap-1 mt-0.5">
                  <AlertCircle size={10} />
                  {errors.unit_price.message as string}
                </p>
              )}
            </div>
          </div>

          {/* Reorder Stock Threshold */}
          <div className="space-y-1">
            <label className="font-extrabold text-[#1A1D23] flex items-center gap-1">
              <Layers size={12} className="text-[#6B7280]" /> Stock Reorder Threshold *
            </label>
            <input
              type="number"
              min="1"
              placeholder="e.g. 5"
              {...register("min_threshold", { 
                required: "Reorder limit is required",
                min: { value: 1, message: "Must be at least 1" }
              })}
              className="w-full bg-[#F8F9FC] border-1.5 border-[#E5E7EB] rounded-xl py-2.5 px-4 font-bold text-[#1A1D23] outline-none focus:bg-white focus:border-[#4F7CFF] transition-all"
            />
            <p className="text-[9px] font-semibold text-[#6B7280] mt-0.5">
              Highlights item as "Low Stock" when available warehouse quantity drops below this level.
            </p>
            {errors.min_threshold && (
              <p className="text-[10px] font-bold text-[#FF3B30] flex items-center gap-1 mt-0.5">
                <AlertCircle size={10} />
                {errors.min_threshold.message as string}
              </p>
            )}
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
              className="px-5 py-2.5 bg-[#FF8C42] hover:bg-[#FF8C42]/90 text-white rounded-xl font-extrabold shadow-sm transition-colors outline-none"
            >
              {itemToEdit ? "Save Parameters" : "Onboard Asset"}
            </button>
          </div>

        </form>
      </div>
    </div>
    </Portal>
  );
}
