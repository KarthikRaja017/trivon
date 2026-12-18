import React, { useEffect } from "react";
import Portal from "../ui/Portal";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as zod from "zod";
import { X, ShoppingBag, Info, IndianRupee, FileText } from "lucide-react";
import { GroceryItem } from "../../types/food";
import LoadingButton from "../ui/LoadingButton";

const purchaseSchema = zod.object({
  item_id: zod.string().min(1, "Please select an item"),
  quantity: zod.number().min(0.01, "Quantity must be greater than zero"),
  cost_per_unit: zod.number().min(0.01, "Unit cost must be greater than zero"),
  notes: zod.string().optional(),
  invoice_photo: zod.string().optional(),
});

type PurchaseFormValues = zod.infer<typeof purchaseSchema>;

interface GroceryPurchaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: GroceryItem[];
  onSave: (data: {
    item_id: string;
    quantity: number;
    cost_per_unit: number;
    notes?: string;
    invoice_photo?: string;
  }) => Promise<void>;
  isSaving?: boolean;
  initialItemId?: string;
}

export default function GroceryPurchaseModal({
  isOpen,
  onClose,
  items,
  onSave,
  isSaving = false,
  initialItemId,
}: GroceryPurchaseModalProps) {
  
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<PurchaseFormValues>({
    resolver: zodResolver(purchaseSchema),
    defaultValues: {
      item_id: initialItemId || "",
      quantity: 1,
      cost_per_unit: 0,
      notes: "",
      invoice_photo: "",
    },
  });

  const watchItem = watch("item_id");
  const watchQty = watch("quantity") || 0;
  const watchCost = watch("cost_per_unit") || 0;

  // Real-time cost auto-calculation
  const calculatedTotal = watchQty * watchCost;

  // Auto-populate default cost per unit when item changes
  useEffect(() => {
    if (watchItem) {
      const selected = items.find(i => i.id === watchItem);
      if (selected) {
        setValue("cost_per_unit", Number(selected.cost_per_unit));
      }
    }
  }, [watchItem, items, setValue]);

  // Clean form values on open/close
  useEffect(() => {
    if (isOpen) {
      reset({
        item_id: initialItemId || "",
        quantity: 1,
        cost_per_unit: 0,
        notes: "",
        invoice_photo: "",
      });
    }
  }, [isOpen, reset, initialItemId]);

  if (!isOpen) return null;

  const onSubmit = async (values: PurchaseFormValues) => {
    await onSave({
      item_id: values.item_id,
      quantity: values.quantity,
      cost_per_unit: values.cost_per_unit,
      notes: values.notes,
      invoice_photo: values.invoice_photo
    });
    onClose();
  };

  return (
    <Portal>
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-md p-4 select-none animate-fadeIn">
      
      <div className="bg-white w-full max-w-md rounded-card shadow-2xl border border-border/80 relative overflow-hidden">
        
        {/* Header Title */}
        <div className="flex items-center justify-between p-5 border-b border-border/60">
          <div>
            <h3 className="text-sm font-bold text-textPrimary uppercase tracking-wider flex items-center gap-1.5">
              <ShoppingBag size={14} className="text-accent shrink-0" />
              Log Grocery Purchase
            </h3>
            <p className="text-[10px] text-textMuted font-bold uppercase tracking-wider mt-0.5">
              Log grocery invoices and auto-restock inventory
            </p>
          </div>

          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full hover:bg-gray-100 flex items-center justify-center text-textMuted hover:text-textPrimary transition-colors outline-none"
          >
            <X size={16} />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-5">
          {/* Select Product Item */}
          <div className="space-y-1">
            <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-widest">
              Select Inventory Item
            </label>
            <select
              {...register("item_id")}
              className="w-full bg-[#FFFDFB] font-bold text-xs py-2.5 px-3 rounded-xl border border-border/80 text-textPrimary outline-none focus:border-primary transition-all appearance-none cursor-pointer"
            >
              <option value="">-- Choose Grocery Item --</option>
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.unit})
                </option>
              ))}
            </select>
            {errors.item_id && (
              <p className="text-[9px] text-danger font-bold uppercase tracking-wider mt-1">{errors.item_id.message}</p>
            )}
          </div>

          {/* Quantity & Unit Cost Double Inputs */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-widest">
                Quantity Bought
              </label>
              <input
                type="number"
                step="0.01"
                {...register("quantity", { valueAsNumber: true })}
                className="w-full bg-[#FFFDFB] font-bold text-xs py-2.5 px-3 rounded-xl border border-border/80 text-textPrimary outline-none focus:border-primary transition-all"
              />
              {errors.quantity && (
                <p className="text-[9px] text-danger font-bold uppercase tracking-wider mt-1">{errors.quantity.message}</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-widest">
                Cost Per Unit (₹)
              </label>
              <input
                type="number"
                step="0.01"
                {...register("cost_per_unit", { valueAsNumber: true })}
                className="w-full bg-[#FFFDFB] font-bold text-xs py-2.5 px-3 rounded-xl border border-border/80 text-textPrimary outline-none focus:border-primary transition-all"
              />
              {errors.cost_per_unit && (
                <p className="text-[9px] text-danger font-bold uppercase tracking-wider mt-1">{errors.cost_per_unit.message}</p>
              )}
            </div>
          </div>

          {/* Auto-calculated Total Pricing Section */}
          <div className="bg-[#FFFDFB] p-4 rounded-xl border border-border/60 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-textSecondary uppercase tracking-wider">
              <Info size={12} className="text-primary shrink-0" />
              <span>Auto Total Bill</span>
            </div>
            <div className="text-right">
              <span className="block text-[10px] text-textMuted font-bold uppercase tracking-widest leading-none">Total cost</span>
              <span className="block font-black text-primary text-base mt-1">
                ₹{new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2 }).format(calculatedTotal)}
              </span>
            </div>
          </div>

          {/* Notes field */}
          <div className="space-y-1">
            <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-widest">
              Purchase Description / Notes
            </label>
            <div className="relative">
              <textarea
                rows={2}
                {...register("notes")}
                placeholder="Log vendor name, receipt number, or special comments..."
                className="w-full bg-[#FFFDFB] font-bold text-xs py-2.5 px-3 rounded-xl border border-border/80 text-textPrimary outline-none focus:border-primary transition-all placeholder:font-medium placeholder:text-textMuted/60 resize-none"
              />
            </div>
          </div>

          {/* Primary CTA */}
          <div className="pt-2">
            <LoadingButton
              type="submit"
              isLoading={isSaving}
              className="w-full py-3 bg-[#FF8433] hover:bg-[#FF8433]/90 text-white font-extrabold text-xs uppercase tracking-widest rounded-full transition-all outline-none flex items-center justify-center gap-2"
            >
              Log Invoice & Restock
            </LoadingButton>
          </div>
        </form>

      </div>

    </div>
    </Portal>
  );
}
