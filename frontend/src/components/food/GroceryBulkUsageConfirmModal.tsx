import React, { useState, useEffect } from "react";
import Portal from "../ui/Portal";
import { X, Check, FileSpreadsheet, Loader2, Trash2 } from "lucide-react";

export interface ParsedUsageRow {
  id: string; // temp id
  name: string;
  matched_item_id?: string;
  quantity_used: number;
  notes: string;
}

interface GroceryBulkUsageConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData: ParsedUsageRow[];
  onConfirm: (data: ParsedUsageRow[]) => Promise<void>;
  isSaving: boolean;
}

export default function GroceryBulkUsageConfirmModal({
  isOpen,
  onClose,
  initialData,
  onConfirm,
  isSaving,
}: GroceryBulkUsageConfirmModalProps) {
  const [rows, setRows] = useState<ParsedUsageRow[]>([]);

  useEffect(() => {
    if (isOpen) {
      setRows(initialData);
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleRowChange = (index: number, field: keyof ParsedUsageRow, value: any) => {
    const updated = [...rows];
    updated[index] = { ...updated[index], [field]: value };
    setRows(updated);
  };

  const handleRemoveRow = (index: number) => {
    setRows(rows.filter((_, i) => i !== index));
  };

  // Only allow saving if all items are matched with the database
  const invalidRowsCount = rows.filter(r => !r.matched_item_id).length;

  return (
    <Portal>
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
        <div className="bg-white w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl shadow-2xl overflow-hidden animate-scaleUp">
          
          <div className="flex justify-between items-center p-6 border-b border-border/80 shrink-0 bg-[#FFF8ED]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-[#FFB800]/10 rounded-xl flex items-center justify-center text-[#FFB800]">
                <FileSpreadsheet size={20} className="stroke-[2.5]" />
              </div>
              <div>
                <h3 className="font-black text-textPrimary text-lg">Review Bulk Usage Log</h3>
                <p className="text-[11px] text-textMuted font-bold uppercase tracking-wider mt-0.5">
                  Confirm stock deductions before saving
                </p>
              </div>
            </div>
            <button onClick={onClose} disabled={isSaving} className="p-2 hover:bg-hoverBg rounded-full transition-colors text-textSecondary disabled:opacity-50">
              <X size={20} className="stroke-[2.5]" />
            </button>
          </div>

          <div className="flex-1 overflow-auto p-6 bg-slate-50">
            {invalidRowsCount > 0 && (
              <div className="mb-4 p-4 bg-[#FFF1F0] text-[#FF3B30] border border-[#FF3B30]/30 rounded-xl text-xs font-bold uppercase tracking-wider">
                {invalidRowsCount} items could not be matched with the inventory. Please remove them or fix their names.
              </div>
            )}

            {rows.length === 0 ? (
              <div className="text-center py-10 text-textMuted font-medium text-sm">
                No valid data found in the Excel file.
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-border overflow-x-auto shadow-sm">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="bg-[#F8F9FC] border-b border-border/80">
                      <th className="p-3 text-[10px] font-extrabold text-textSecondary uppercase tracking-widest w-1/3">Item Name</th>
                      <th className="p-3 text-[10px] font-extrabold text-textSecondary uppercase tracking-widest w-1/4">Quantity Used</th>
                      <th className="p-3 text-[10px] font-extrabold text-textSecondary uppercase tracking-widest">Notes</th>
                      <th className="p-3 text-[10px] font-extrabold text-textSecondary uppercase tracking-widest w-12 text-center"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, idx) => {
                      const isUnmatched = !row.matched_item_id;
                      return (
                        <tr key={row.id} className={`border-b border-border/40 hover:bg-slate-50/50 transition-colors ${isUnmatched ? 'bg-[#FFF1F0]' : ''}`}>
                          <td className="p-2">
                            <input
                              type="text"
                              value={row.name}
                              onChange={(e) => handleRowChange(idx, "name", e.target.value)}
                              className="w-full px-2 py-1.5 text-xs font-semibold text-textPrimary bg-transparent border border-transparent hover:border-border/80 focus:border-primary focus:bg-white rounded outline-none transition-all"
                            />
                            {isUnmatched && (
                              <p className="text-[9px] text-[#FF3B30] font-bold uppercase tracking-wider px-2 mt-0.5">Item Not Found in Inventory</p>
                            )}
                          </td>
                          <td className="p-2">
                            <input
                              type="number"
                              step="0.01"
                              value={row.quantity_used}
                              onChange={(e) => handleRowChange(idx, "quantity_used", Number(e.target.value))}
                              className="w-full px-2 py-1.5 text-xs font-semibold text-textPrimary bg-transparent border border-transparent hover:border-border/80 focus:border-primary focus:bg-white rounded outline-none transition-all"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={row.notes}
                              onChange={(e) => handleRowChange(idx, "notes", e.target.value)}
                              className="w-full px-2 py-1.5 text-xs font-semibold text-textPrimary bg-transparent border border-transparent hover:border-border/80 focus:border-primary focus:bg-white rounded outline-none transition-all"
                            />
                          </td>
                          <td className="p-2 text-center">
                            <button
                              onClick={() => handleRemoveRow(idx)}
                              className="p-1.5 text-textMuted hover:text-[#FF3B30] hover:bg-[#FFF1F0] rounded-md transition-colors outline-none"
                              title="Remove Row"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="p-5 border-t border-border/80 bg-white flex items-center justify-between shrink-0">
            <span className="text-[11px] font-bold text-textMuted uppercase tracking-wider">
              {rows.length} items to deduct
            </span>
            <div className="flex gap-3">
              <button onClick={onClose} disabled={isSaving} className="px-6 py-2.5 rounded-xl border border-border hover:bg-hoverBg text-textSecondary font-bold text-xs uppercase tracking-wider transition-colors disabled:opacity-50">
                Cancel
              </button>
              <button
                onClick={() => onConfirm(rows)}
                disabled={isSaving || rows.length === 0 || invalidRowsCount > 0}
                className="px-6 py-2.5 rounded-xl bg-[#FFB800] hover:bg-[#FFB800]/90 text-white font-extrabold text-xs uppercase tracking-wider transition-colors flex items-center gap-2 disabled:opacity-50 shadow-md"
              >
                {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} className="stroke-[3]" />}
                Confirm & Deduct
              </button>
            </div>
          </div>
          
        </div>
      </div>
    </Portal>
  );
}
