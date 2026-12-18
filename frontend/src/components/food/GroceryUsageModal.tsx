import React, { useState } from "react";
import { X, Minus, Loader2 } from "lucide-react";
import { GroceryItem } from "../../types/food";
import { useLogUsage } from "../../hooks/food/useGrocery";

interface GroceryUsageModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: GroceryItem[];
}

export default function GroceryUsageModal({ isOpen, onClose, items }: GroceryUsageModalProps) {
  const [selectedItemId, setSelectedItemId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [notes, setNotes] = useState("");
  
  const logUsageMutation = useLogUsage();

  if (!isOpen) return null;

  const selectedItem = items.find((i) => i.id === selectedItemId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItemId || !quantity) return;

    try {
      await logUsageMutation.mutateAsync({
        item_id: selectedItemId,
        quantity_used: parseFloat(quantity),
        date: new Date().toISOString().split("T")[0],
        notes,
      });
      alert("Usage logged successfully!");
      onClose();
      // Reset form
      setSelectedItemId("");
      setQuantity("");
      setNotes("");
    } catch (err: any) {
      alert(err?.response?.data?.message || "Failed to log usage.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white w-full max-w-md rounded-2xl p-6 shadow-xl animate-scaleUp">
        
        <div className="flex justify-between items-center mb-5">
          <div className="flex items-center gap-3">
            <div className="bg-[#FFF8ED] text-[#FFB800] p-2 rounded-lg">
              <Minus size={18} className="stroke-[2.5]" />
            </div>
            <div>
              <h3 className="font-bold text-textPrimary text-base">Log Stock Usage</h3>
              <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">Deduct items from inventory</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-hoverBg rounded-full transition-colors text-textSecondary outline-none">
            <X size={16} className="stroke-[2.5]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Select Grocery Item</label>
            <select
              required
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
              className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors text-sm"
            >
              <option value="" disabled>-- Select an item --</option>
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.current_stock} {item.unit} available)
                </option>
              ))}
            </select>
          </div>

          {selectedItem && (
            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Quantity Used ({selectedItem.unit})</label>
              <input
                type="number"
                required
                step="0.01"
                min="0.01"
                max={selectedItem.current_stock}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder={`Max: ${selectedItem.current_stock}`}
                className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors"
              />
            </div>
          )}

          <div>
            <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Notes (e.g., For Breakfast)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Rice used for Idli"
              className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={logUsageMutation.isPending || !selectedItemId}
            className="w-full bg-[#FFB800] hover:bg-[#FFB800]/90 text-white font-extrabold text-[11px] uppercase tracking-widest py-3 rounded-xl transition-colors outline-none flex items-center justify-center gap-2 mt-2 shadow-sm disabled:opacity-50"
          >
            {logUsageMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Minus size={16} />}
            Deduct Stock
          </button>
        </form>
      </div>
    </div>
  );
}
