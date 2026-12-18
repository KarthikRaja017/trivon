import React, { useState, useEffect } from "react";
import Portal from "../ui/Portal";
import { X, Check, FileSpreadsheet, Loader2, Trash2 } from "lucide-react";

export interface ParsedGroceryRow {
  id: string; // temp id for UI
  name: string;
  category: string;
  unit: "kg" | "litre" | "piece" | "packet";
  current_stock: number;
  minimum_stock_alert: number;
  cost_per_unit: number;
  possibleDuplicateOf?: string; // name of the existing item it matched
}

interface GroceryExcelConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData: ParsedGroceryRow[];
  onConfirm: (data: ParsedGroceryRow[]) => Promise<void>;
  isSaving: boolean;
}

export default function GroceryExcelConfirmModal({
  isOpen,
  onClose,
  initialData,
  onConfirm,
  isSaving,
}: GroceryExcelConfirmModalProps) {
  const [rows, setRows] = useState<ParsedGroceryRow[]>([]);

  useEffect(() => {
    if (isOpen) {
      setRows(initialData);
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleRowChange = (index: number, field: keyof ParsedGroceryRow, value: any) => {
    const updated = [...rows];
    updated[index] = { ...updated[index], [field]: value };
    setRows(updated);
  };

  const handleRemoveRow = (index: number) => {
    setRows(rows.filter((_, i) => i !== index));
  };

  const units = ["kg", "litre", "piece", "packet"];

  return (
    <Portal>
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
        <div className="bg-white w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl shadow-2xl overflow-hidden animate-scaleUp">
          
          <div className="flex justify-between items-center p-6 border-b border-border/80 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-accent/10 rounded-xl flex items-center justify-center text-accent">
                <FileSpreadsheet size={20} className="stroke-[2.5]" />
              </div>
              <div>
                <h3 className="font-black text-textPrimary text-lg">Review & Edit Upload</h3>
                <p className="text-[11px] text-textMuted font-bold uppercase tracking-wider mt-0.5">
                  Confirm the extracted data before saving to the database
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              disabled={isSaving}
              className="p-2 hover:bg-hoverBg rounded-full transition-colors text-textSecondary disabled:opacity-50"
            >
              <X size={20} className="stroke-[2.5]" />
            </button>
          </div>

          <div className="flex-1 overflow-auto p-6 bg-slate-50">
            {rows.length === 0 ? (
              <div className="text-center py-10 text-textMuted font-medium text-sm">
                No valid data found in the Excel file or all rows removed.
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-border overflow-x-auto shadow-sm">
                <table className="w-full text-left border-collapse min-w-[800px]">
                  <thead>
                    <tr className="bg-[#FFFDFB] border-b border-border/80">
                      <th className="p-3 text-[10px] font-extrabold text-textSecondary uppercase tracking-widest">Name</th>
                      <th className="p-3 text-[10px] font-extrabold text-textSecondary uppercase tracking-widest w-40">Category</th>
                      <th className="p-3 text-[10px] font-extrabold text-textSecondary uppercase tracking-widest w-32">Unit</th>
                      <th className="p-3 text-[10px] font-extrabold text-textSecondary uppercase tracking-widest w-32">Stock</th>
                      <th className="p-3 text-[10px] font-extrabold text-textSecondary uppercase tracking-widest w-32">Min Alert</th>
                      <th className="p-3 text-[10px] font-extrabold text-textSecondary uppercase tracking-widest w-32">Unit Cost</th>
                      <th className="p-3 text-[10px] font-extrabold text-textSecondary uppercase tracking-widest w-12 text-center"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, idx) => (
                      <tr key={row.id} className={`border-b border-border/40 hover:bg-slate-50/50 transition-colors ${row.possibleDuplicateOf ? 'bg-yellow-50/80 hover:bg-yellow-100/70' : ''}`}>
                        <td className="p-2">
                          <input
                            type="text"
                            value={row.name}
                            onChange={(e) => handleRowChange(idx, "name", e.target.value)}
                            className="w-full px-2 py-1.5 text-xs font-semibold text-textPrimary bg-transparent border border-transparent hover:border-border/80 focus:border-primary focus:bg-white rounded outline-none transition-all"
                          />
                          {row.possibleDuplicateOf && (
                            <p className="text-[9px] text-[#D97706] font-bold uppercase tracking-wider px-2 mt-0.5">
                              Matches existing: {row.possibleDuplicateOf}
                            </p>
                          )}
                        </td>
                        <td className="p-2">
                          <input
                            type="text"
                            value={row.category}
                            onChange={(e) => handleRowChange(idx, "category", e.target.value)}
                            className="w-full px-2 py-1.5 text-xs font-semibold text-textPrimary bg-transparent border border-transparent hover:border-border/80 focus:border-primary focus:bg-white rounded outline-none transition-all"
                          />
                        </td>
                        <td className="p-2">
                          <select
                            value={row.unit}
                            onChange={(e) => handleRowChange(idx, "unit", e.target.value)}
                            className="w-full px-2 py-1.5 text-xs font-semibold text-textPrimary bg-transparent border border-transparent hover:border-border/80 focus:border-primary focus:bg-white rounded outline-none transition-all appearance-none cursor-pointer"
                          >
                            {units.map((u) => <option key={u} value={u}>{u}</option>)}
                          </select>
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            step="0.01"
                            value={row.current_stock}
                            onChange={(e) => handleRowChange(idx, "current_stock", Number(e.target.value))}
                            className="w-full px-2 py-1.5 text-xs font-semibold text-textPrimary bg-transparent border border-transparent hover:border-border/80 focus:border-primary focus:bg-white rounded outline-none transition-all"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            step="0.01"
                            value={row.minimum_stock_alert}
                            onChange={(e) => handleRowChange(idx, "minimum_stock_alert", Number(e.target.value))}
                            className="w-full px-2 py-1.5 text-xs font-semibold text-textPrimary bg-transparent border border-transparent hover:border-border/80 focus:border-primary focus:bg-white rounded outline-none transition-all"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            step="0.01"
                            value={row.cost_per_unit}
                            onChange={(e) => handleRowChange(idx, "cost_per_unit", Number(e.target.value))}
                            className="w-full px-2 py-1.5 text-xs font-semibold text-textPrimary bg-transparent border border-transparent hover:border-border/80 focus:border-primary focus:bg-white rounded outline-none transition-all"
                          />
                        </td>
                        <td className="p-2 text-center">
                          <button
                            onClick={() => { handleRemoveRow(idx); }}
                            className="p-1.5 text-textMuted hover:text-[#DC2626] hover:bg-[#FFEDEF] rounded-md transition-colors outline-none"
                            title="Remove Row"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="p-5 border-t border-border/80 bg-white flex items-center justify-between shrink-0">
            <span className="text-[11px] font-bold text-textMuted uppercase tracking-wider">
              {rows.length} items to update
            </span>
            <div className="flex gap-3">
              <button
                onClick={onClose}
                disabled={isSaving}
                className="px-6 py-2.5 rounded-xl border border-border hover:bg-hoverBg text-textSecondary font-bold text-xs uppercase tracking-wider transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={() => onConfirm(rows)}
                disabled={isSaving || rows.length === 0}
                className="px-6 py-2.5 rounded-xl bg-accent hover:bg-accent/90 text-white font-extrabold text-xs uppercase tracking-wider transition-colors flex items-center gap-2 disabled:opacity-50 shadow-md"
              >
                {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} className="stroke-[3]" />}
                Confirm & Save
              </button>
            </div>
          </div>
          
        </div>
      </div>
    </Portal>
  );
}
