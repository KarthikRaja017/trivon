import React, { useState } from "react";
import Portal from "../ui/Portal";
import { useInventoryStore } from "../../store/inventoryStore";
import {
  X,
  Package,
  MapPin,
  Tag,
  DollarSign,
  AlertTriangle,
  ChevronRight,
  TrendingUp,
  Bed,
  Settings,
  Trash2,
  Wrench,
  Trash,
  CheckCircle,
  Plus,
  Minus,
  RefreshCw,
  FileText
} from "lucide-react";
import { InventoryItem, InventoryAllocation } from "../../types/inventory";
import InventoryStatusBadge from "./InventoryStatusBadge";

interface InventoryDetailsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  item: InventoryItem | null;
  allocations: InventoryAllocation[];
  onEditClick: (item: InventoryItem) => void;
  onDeleteClick: (id: string) => Promise<boolean> | boolean;
  onDeallocate: (payload: { inventory_item_id: string; room_id: string | null; quantity: number }) => Promise<boolean> | boolean;
  onRepair: (itemId: string, quantity: number) => Promise<boolean> | boolean;
  onScrap: (itemId: string, quantity: number) => Promise<boolean> | boolean;
  onOpenAllocate: () => void;
  onOpenDamage: () => void;
  onOpenProcure: () => void;
}

export default function InventoryDetailsDrawer({
  isOpen,
  onClose,
  item,
  allocations,
  onEditClick,
  onDeleteClick,
  onDeallocate,
  onRepair,
  onScrap,
  onOpenAllocate,
  onOpenDamage,
  onOpenProcure
}: InventoryDetailsDrawerProps) {
  const { uploadDocument, deleteDocument } = useInventoryStore();

  const [repairQty, setRepairQty] = useState<number>(1);
  const [scrapQty, setScrapQty] = useState<number>(1);
  const [activeActionTab, setActiveActionTab] = useState<"info" | "allocations" | "maintenance">("info");

  if (!item || !isOpen) return null;

  // Filter allocations specific to this item
  const itemAllocations = allocations.filter((a) => a.inventory_item_id === item.id);

  // Total valuation
  const assetValuation = item.total_quantity * item.unit_price;

  const handleDelete = async () => {
    if (window.confirm(`Are you sure you want to completely remove ${item.name} from the catalog?`)) {
      const success = await onDeleteClick(item.id);
      if (success) {
        onClose();
      } else {
        alert("Cannot delete this asset. Ensure all items are deallocated from rooms and repaired/scrapped from maintenance first.");
      }
    }
  };

  const handleDeallocateAction = async (alloc: InventoryAllocation, qty: number) => {
    if (qty > alloc.quantity) return;
    const confirmMsg = `Return ${qty} unit(s) of ${item.name} from ${
      alloc.room_number ? `Room ${alloc.room_number}` : "Common Area"
    } back to warehouse storage?`;
    if (window.confirm(confirmMsg)) {
      await onDeallocate({
        inventory_item_id: item.id,
        room_id: alloc.room_id,
        quantity: qty
      });
    }
  };

  const handleRepairAction = async () => {
    if (repairQty > item.maintenance_quantity) return;
    const success = await onRepair(item.id, repairQty);
    if (success) {
      setRepairQty(1);
    }
  };

  const handleScrapAction = async () => {
    if (scrapQty > item.maintenance_quantity) return;
    if (window.confirm(`Are you absolutely sure you want to discard/scrap ${scrapQty} broken unit(s) of ${item.name}? This will permanently reduce your total asset count by ${scrapQty}.`)) {
      const success = await onScrap(item.id, scrapQty);
      if (success) {
        setScrapQty(1);
      }
    }
  };

  return (
    <Portal>
    <div className="fixed inset-0 z-50 flex justify-end select-none">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-md transition-opacity"
        onClick={onClose}
      />

      {/* Sliding Drawer Container */}
      <div className="relative w-full max-w-md bg-[#F0F4FF] h-full shadow-2xl flex flex-col z-10 animate-slideOver">
        
        {/* Drawer Header */}
        <div className="px-6 py-5 bg-white border-b border-[#E5E7EB] flex justify-between items-center shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-[#EEF2FF] text-[#4F7CFF] rounded-2xl border border-[#DDE4FF]">
              <Package size={20} />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#1A1D23] max-w-[220px] truncate">
                {item.name}
              </h2>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[10px] bg-[#F3F4F6] text-[#6B7280] font-bold px-2 py-0.5 rounded-md border border-[#E5E7EB]">
                  {item.category}
                </span>
                <InventoryStatusBadge status={item.status} />
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-[#F3F4F6] text-[#6B7280] rounded-xl transition-colors outline-none border border-transparent hover:border-[#E5E7EB]"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Selection */}
        <div className="bg-white px-6 border-b border-[#E5E7EB] flex gap-4 shrink-0 text-xs font-extrabold">
          <button
            onClick={() => setActiveActionTab("info")}
            className={`py-3 border-b-2 transition-all ${
              activeActionTab === "info"
                ? "border-[#4F7CFF] text-[#4F7CFF]"
                : "border-transparent text-[#6B7280] hover:text-[#1A1D23]"
            }`}
          >
            Asset Details
          </button>
          <button
            onClick={() => setActiveActionTab("allocations")}
            className={`py-3 border-b-2 transition-all flex items-center gap-1.5 ${
              activeActionTab === "allocations"
                ? "border-[#4F7CFF] text-[#4F7CFF]"
                : "border-transparent text-[#6B7280] hover:text-[#1A1D23]"
            }`}
          >
            Room Assigns ({itemAllocations.length})
          </button>
          <button
            onClick={() => setActiveActionTab("maintenance")}
            className={`py-3 border-b-2 transition-all flex items-center gap-1.5 ${
              activeActionTab === "maintenance"
                ? "border-[#4F7CFF] text-[#4F7CFF]"
                : "border-transparent text-[#6B7280] hover:text-[#1A1D23]"
            }`}
          >
            Maintenance {item.maintenance_quantity > 0 && (
              <span className="bg-[#FF3B30] text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center font-extrabold animate-pulse">
                {item.maintenance_quantity}
              </span>
            )}
          </button>
        </div>

        {/* Scrollable Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
          
          {/* TAB 1: Asset Details */}
          {activeActionTab === "info" && (
            <div className="space-y-6 animate-fadeIn">
              
              {/* Asset Metrics Grid */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-[#E5E7EB] shadow-sm flex flex-col justify-between">
                  <span className="text-[#6B7280] font-bold text-[10px] uppercase tracking-wider">Total Inventory</span>
                  <span className="text-xl font-extrabold text-[#1A1D23] mt-1">{item.total_quantity}</span>
                  <span className="text-[9px] font-semibold text-[#9CA3AF] mt-2">Overall property assets</span>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-[#E5E7EB] shadow-sm flex flex-col justify-between">
                  <span className="text-[#15803D] font-bold text-[10px] uppercase tracking-wider">Storage Depot</span>
                  <span className="text-xl font-extrabold text-[#15803D] mt-1">{item.available_quantity}</span>
                  <span className="text-[9px] font-semibold text-[#9CA3AF] mt-2">Ready to allocate</span>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-[#E5E7EB] shadow-sm flex flex-col justify-between">
                  <span className="text-[#4F7CFF] font-bold text-[10px] uppercase tracking-wider">Active In Rooms</span>
                  <span className="text-xl font-extrabold text-[#4F7CFF] mt-1">{item.in_use_quantity}</span>
                  <span className="text-[9px] font-semibold text-[#9CA3AF] mt-2">Assigned to tenants</span>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-[#E5E7EB] shadow-sm flex flex-col justify-between">
                  <span className="text-[#FF3B30] font-bold text-[10px] uppercase tracking-wider">In Maintenance</span>
                  <span className="text-xl font-extrabold text-[#FF3B30] mt-1">{item.maintenance_quantity}</span>
                  <span className="text-[9px] font-semibold text-[#9CA3AF] mt-2">Damaged / In repair</span>
                </div>
              </div>

              {/* Valuation Banner */}
              <div className="bg-[#FFF8ED] border border-[#FEF3C7] rounded-2xl p-4 flex justify-between items-center shadow-sm">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-[#FEF3C7] text-[#FF8C42] rounded-xl">
                    <TrendingUp size={16} />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-[#1A1D23] text-[11px]">Asset Net Value</h3>
                    <p className="text-[10px] font-semibold text-[#6B7280]">Unit Price × Total Quantity</p>
                  </div>
                </div>
                <span className="text-sm font-extrabold text-[#FF8C42]">
                  ₹ {assetValuation.toLocaleString("en-IN")}
                </span>
              </div>

              {/* Specifications Card */}
              <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 space-y-4 shadow-sm">
                <h3 className="font-extrabold text-[#1A1D23] text-[11px] pb-2 border-b border-[#E5E7EB] flex items-center gap-1.5">
                  <Tag size={13} className="text-[#6B7280]" /> Technical Specifications
                </h3>
                
                <div className="grid grid-cols-2 gap-y-4 text-xs font-semibold">
                  <div>
                    <span className="text-[#6B7280] block text-[10px] font-bold uppercase tracking-wider">Unit Value (₹)</span>
                    <span className="text-[#1A1D23] font-bold flex items-center gap-0.5 mt-0.5"><DollarSign size={12} className="text-[#6B7280]" /> {item.unit_price}</span>
                  </div>
                  <div>
                    <span className="text-[#6B7280] block text-[10px] font-bold uppercase tracking-wider">Storage Depot</span>
                    <span className="text-[#1A1D23] font-bold flex items-center gap-0.5 mt-0.5"><MapPin size={12} className="text-[#6B7280]" /> {item.location || "Unspecified"}</span>
                  </div>
                  <div>
                    <span className="text-[#6B7280] block text-[10px] font-bold uppercase tracking-wider">Safety Threshold</span>
                    <span className="text-[#1A1D23] font-bold mt-0.5 block">{item.min_threshold} units</span>
                  </div>
                  <div>
                    <span className="text-[#6B7280] block text-[10px] font-bold uppercase tracking-wider">Current Stock Alert</span>
                    <span className="mt-0.5 block">
                      {item.status === "in_stock" && <span className="text-[#15803D] font-extrabold">Adequate Stock</span>}
                      {item.status === "low_stock" && <span className="text-[#B45309] font-extrabold">Reorder Urgently</span>}
                      {item.status === "out_of_stock" && <span className="text-[#B91C1C] font-extrabold">Out of Stock</span>}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons Row */}
              <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 flex gap-3 shadow-sm justify-between">
                <button
                  onClick={() => onEditClick(item)}
                  className="flex-1 py-2.5 px-4 bg-white border border-[#E5E7EB] hover:bg-[#F8F9FC] text-[#1A1D23] rounded-xl font-extrabold flex items-center justify-center gap-1.5 transition-colors outline-none"
                >
                  <Settings size={14} />
                  Edit Specs
                </button>
                <button
                  onClick={handleDelete}
                  disabled={item.in_use_quantity > 0 || item.maintenance_quantity > 0}
                  className={`flex-1 py-2.5 px-4 rounded-xl font-extrabold flex items-center justify-center gap-1.5 transition-colors outline-none border ${
                    item.in_use_quantity > 0 || item.maintenance_quantity > 0
                      ? "bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed"
                      : "bg-[#FF3B30]/5 border-[#FF3B30]/20 hover:bg-[#FF3B30] hover:text-white text-[#FF3B30]"
                  }`}
                  title={item.in_use_quantity > 0 || item.maintenance_quantity > 0 ? "Cannot delete while assets are in rooms or maintenance" : ""}
                >
                  <Trash2 size={14} />
                  Delete Asset
                </button>
              </div>

              {/* Quick Operation Triggers */}
              <div className="space-y-2">
                <h4 className="font-extrabold text-[#6B7280] text-[10px] uppercase tracking-wider">Quick Actions</h4>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={onOpenAllocate}
                    disabled={item.available_quantity === 0}
                    className={`p-3 rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition-all text-[10px] font-bold ${
                      item.available_quantity === 0
                        ? "bg-white/50 border-[#E5E7EB] text-[#9CA3AF] cursor-not-allowed"
                        : "bg-white hover:bg-[#4F7CFF]/5 border-[#E5E7EB] hover:border-[#4F7CFF] text-[#1A1D23] hover:text-[#4F7CFF]"
                    }`}
                  >
                    <Bed size={16} />
                    Allocate Room
                  </button>
                  <button
                    onClick={onOpenDamage}
                    className="bg-white hover:bg-[#FF3B30]/5 border border-[#E5E7EB] hover:border-[#FF3B30] p-3 rounded-2xl flex flex-col items-center justify-center gap-1.5 transition-all text-[10px] font-bold text-[#1A1D23] hover:text-[#FF3B30]"
                  >
                    <AlertTriangle size={16} />
                    Report Damage
                  </button>
                  <button
                    onClick={onOpenProcure}
                    className="bg-white hover:bg-[#FF8C42]/5 border border-[#E5E7EB] hover:border-[#FF8C42] p-3 rounded-2xl flex flex-col items-center justify-center gap-1.5 transition-all text-[10px] font-bold text-[#1A1D23] hover:text-[#FF8C42]"
                  >
                    <Plus size={16} />
                    Reorder Stock
                  </button>
                </div>
              </div>

              {/* Product Documents & Warranties */}
              <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 space-y-4 shadow-sm">
                <h3 className="font-extrabold text-[#1A1D23] text-[11px] pb-2 border-b border-[#E5E7EB] flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <FileText size={13} className="text-[#6B7280]" /> Product Attachments
                  </span>
                  <span className="text-[9px] text-[#6B7280] font-semibold">({item.documents?.length || 0} Files)</span>
                </h3>

                {/* Document List */}
                {item.documents && item.documents.length > 0 ? (
                  <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
                    {item.documents.map((doc) => (
                      <div key={doc.id} className="flex justify-between items-center bg-[#F8F9FC] border border-[#E5E7EB] rounded-xl p-2.5 hover:border-[#4F7CFF] transition-all">
                        <div className="min-w-0 flex-1 pr-2">
                          <a
                            href={doc.file_path}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-bold text-[#1A1D23] hover:text-[#4F7CFF] truncate block hover:underline"
                            title="Open document in a new tab"
                          >
                            {doc.file_name}
                          </a>
                          <div className="flex items-center gap-1.5 mt-0.5 text-[9px] text-[#6B7280] font-bold uppercase tracking-wider">
                            <span className="bg-[#EEF2FF] text-[#4F7CFF] px-1.5 py-0.2 rounded">{doc.document_type}</span>
                            <span>•</span>
                            <span>{(doc.file_size / 1024).toFixed(1)} KB</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            if (window.confirm(`Delete ${doc.file_name} permanently?`)) {
                              await deleteDocument(item.id, doc.id);
                            }
                          }}
                          className="p-1 text-[#FF3B30] hover:bg-[#FFF1F0] rounded-lg transition-colors outline-none shrink-0"
                          title="Delete attachment"
                        >
                          <Trash size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[10px] text-[#6B7280] italic font-semibold">No documents uploaded yet.</p>
                )}

                {/* Upload Form */}
                <div className="bg-[#F8F9FC] p-3 rounded-xl border border-[#E5E7EB] border-dashed space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <select
                      id="doc-type-select"
                      className="bg-white border border-[#E5E7EB] rounded-lg px-2 py-1 font-bold text-[10px] text-[#1A1D23] outline-none"
                      defaultValue="invoice"
                    >
                      <option value="invoice">Invoice / Receipt</option>
                      <option value="warranty">Warranty Card</option>
                      <option value="manual">User Manual</option>
                      <option value="other">Other Doc</option>
                    </select>

                    <label className="bg-[#4F7CFF] hover:bg-[#4F7CFF]/90 text-white font-extrabold text-[10px] px-3 py-1.5 rounded-lg cursor-pointer flex items-center gap-1 shadow-xs transition-colors shrink-0">
                      <Plus size={10} strokeWidth={3} />
                      Upload File
                      <input
                        type="file"
                        className="hidden"
                        accept="image/*,application/pdf"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const typeSelect = document.getElementById("doc-type-select") as HTMLSelectElement;
                            const type = typeSelect ? typeSelect.value : "invoice";
                            const success = await uploadDocument(item.id, file, type);
                            if (success) {
                              e.target.value = ""; // Reset
                            }
                          }
                        }}
                      />
                    </label>
                  </div>
                  <p className="text-[9px] text-[#9CA3AF] font-medium leading-none">Supports PDF, PNG, JPG (Max 5MB)</p>
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: Room Allocations */}
          {activeActionTab === "allocations" && (
            <div className="space-y-4 animate-fadeIn">
              
              {/* Allocation Summary Callout */}
              <div className="bg-[#EEF2FF] border border-[#DDE4FF] rounded-2xl p-4 flex justify-between items-center">
                <span className="font-extrabold text-[#4F7CFF]">Currently Assigned Stock:</span>
                <span className="text-sm font-extrabold text-[#1A1D23]">{item.in_use_quantity} Units</span>
              </div>

              {/* Allocations Roster List */}
              {itemAllocations.length === 0 ? (
                <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center space-y-2">
                  <div className="w-10 h-10 bg-[#F3F4F6] text-[#6B7280] rounded-full flex items-center justify-center mx-auto mb-2">
                    <Bed size={18} />
                  </div>
                  <h4 className="font-extrabold text-[#1A1D23]">No Active Assignments</h4>
                  <p className="text-[10px] text-[#6B7280] font-semibold max-w-[220px] mx-auto leading-normal">
                    This physical asset has not been assigned to any rooms or properties yet.
                  </p>
                  <button
                    onClick={onOpenAllocate}
                    disabled={item.available_quantity === 0}
                    className="px-4 py-2 bg-[#FF8C42] hover:bg-[#FF8C42]/90 disabled:bg-orange-300 disabled:cursor-not-allowed text-white rounded-xl text-[10px] font-extrabold mt-3 inline-flex items-center gap-1 shadow-sm transition-colors"
                  >
                    <Plus size={11} /> Allocate First Asset
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {itemAllocations.map((alloc) => (
                    <div
                      key={alloc.id}
                      className="bg-white border border-[#E5E7EB] rounded-2xl p-4 shadow-sm hover:border-[#4F7CFF] transition-all space-y-3"
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex items-center gap-2">
                          <div className="p-1.5 bg-[#EEF2FF] text-[#4F7CFF] rounded-lg">
                            <Bed size={14} />
                          </div>
                          <div>
                            <h4 className="font-extrabold text-[#1A1D23]">
                              {alloc.room_number ? `Room ${alloc.room_number}` : "Common Area"}
                            </h4>
                            <p className="text-[9px] text-[#6B7280] font-semibold">
                              {alloc.floor !== null ? `Floor ${alloc.floor}` : "Property Shared Space"}
                            </p>
                          </div>
                        </div>
                        <span className="bg-[#EEF2FF] text-[#4F7CFF] border border-[#DDE4FF] text-[10px] font-extrabold px-2.5 py-1 rounded-lg">
                          Qty: {alloc.quantity}
                        </span>
                      </div>

                      {alloc.notes && (
                        <p className="text-[10px] font-semibold text-[#6B7280] bg-[#F8F9FC] p-2.5 rounded-xl border border-[#E5E7EB] flex items-start gap-1">
                          <FileText size={11} className="shrink-0 mt-0.5 text-[#9CA3AF]" />
                          <span>{alloc.notes}</span>
                        </p>
                      )}

                      {/* Deallocation Panel */}
                      <div className="flex items-center gap-2 pt-2 border-t border-[#F3F4F6] justify-between">
                        <span className="text-[9px] text-[#6B7280] font-semibold">Return units to storage?</span>
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => handleDeallocateAction(alloc, 1)}
                            className="bg-[#FFF1F0] hover:bg-[#FF3B30] hover:text-white text-[#FF3B30] border border-[#FEE2E2] px-2 py-1 rounded-lg text-[9px] font-extrabold transition-all"
                          >
                            Return 1
                          </button>
                          {alloc.quantity > 1 && (
                            <button
                              onClick={() => handleDeallocateAction(alloc, alloc.quantity)}
                              className="bg-[#FFF1F0] hover:bg-[#FF3B30] hover:text-white text-[#FF3B30] border border-[#FEE2E2] px-2 py-1 rounded-lg text-[9px] font-extrabold transition-all"
                            >
                              Return All ({alloc.quantity})
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

            </div>
          )}

          {/* TAB 3: Maintenance Operations */}
          {activeActionTab === "maintenance" && (
            <div className="space-y-5 animate-fadeIn">
              
              {/* Maintenance summary block */}
              <div className="bg-[#FFF1F0] border border-[#FEE2E2] rounded-2xl p-4 flex justify-between items-center shadow-sm">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-[#FEE2E2] text-[#FF3B30] rounded-xl">
                    <Wrench size={16} />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-[#1A1D23] text-[11px]">Maintenance Pool</h3>
                    <p className="text-[10px] font-semibold text-[#6B7280]">Total damaged assets requiring action</p>
                  </div>
                </div>
                <span className="text-sm font-extrabold text-[#FF3B30]">
                  {item.maintenance_quantity} Units
                </span>
              </div>

              {/* Maintenance operations panel */}
              {item.maintenance_quantity === 0 ? (
                <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center space-y-2">
                  <div className="w-10 h-10 bg-[#EDFDF3] text-[#15803D] rounded-full flex items-center justify-center mx-auto mb-2 border border-[#D1FAE5]">
                    <CheckCircle size={18} />
                  </div>
                  <h4 className="font-extrabold text-[#1A1D23]">All Assets Operational!</h4>
                  <p className="text-[10px] text-[#6B7280] font-semibold max-w-[220px] mx-auto leading-normal">
                    Outstanding! All stock units of {item.name} are currently accounted for, active, or safely stored.
                  </p>
                  <button
                    onClick={onOpenDamage}
                    className="px-4 py-2 bg-[#FF3B30] hover:bg-[#FF3B30]/90 text-white rounded-xl text-[10px] font-extrabold mt-3 inline-flex items-center gap-1 shadow-sm transition-colors"
                  >
                    <AlertTriangle size={11} /> Log Damage Event
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  
                  {/* Option 1: Repair Center */}
                  <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-sm space-y-4">
                    <h3 className="font-extrabold text-[#15803D] text-[11px] flex items-center gap-1.5">
                      <CheckCircle size={13} /> Complete Repair Operation
                    </h3>
                    <p className="text-[10px] text-[#6B7280] leading-normal font-semibold">
                      Mark broken items as successfully repaired. Repaired units will automatically rejoin the warehouse **"Available Storage"** count.
                    </p>

                    <div className="flex items-center justify-between bg-[#F8F9FC] border border-[#E5E7EB] p-2.5 rounded-xl">
                      <span className="font-bold text-[#1A1D23]">Qty to restore:</span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setRepairQty(Math.max(1, repairQty - 1))}
                          className="p-1 bg-white border border-[#E5E7EB] text-[#6B7280] rounded-md outline-none hover:bg-gray-100"
                        >
                          <Minus size={11} />
                        </button>
                        <span className="font-extrabold text-sm w-4 text-center">{repairQty}</span>
                        <button
                          type="button"
                          onClick={() => setRepairQty(Math.min(item.maintenance_quantity, repairQty + 1))}
                          className="p-1 bg-white border border-[#E5E7EB] text-[#6B7280] rounded-md outline-none hover:bg-gray-100"
                        >
                          <Plus size={11} />
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleRepairAction}
                      className="w-full py-2.5 bg-[#34C759] hover:bg-[#34C759]/90 text-white rounded-xl font-extrabold flex items-center justify-center gap-1.5 shadow-sm transition-colors outline-none"
                    >
                      <RefreshCw size={13} className="animate-spin-slow" />
                      Restore {repairQty} Unit(s) to Storage
                    </button>
                  </div>

                  {/* Option 2: Scrap Center */}
                  <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-sm space-y-4">
                    <h3 className="font-extrabold text-[#FF3B30] text-[11px] flex items-center gap-1.5">
                      <Trash size={13} /> Discard & Scrap Assets
                    </h3>
                    <p className="text-[10px] text-[#6B7280] leading-normal font-semibold">
                      Permanently write off unrepairable items. This **decrements both total stock and maintenance stock** counts from your system catalog.
                    </p>

                    <div className="flex items-center justify-between bg-[#F8F9FC] border border-[#E5E7EB] p-2.5 rounded-xl">
                      <span className="font-bold text-[#1A1D23]">Qty to scrap:</span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setScrapQty(Math.max(1, scrapQty - 1))}
                          className="p-1 bg-white border border-[#E5E7EB] text-[#6B7280] rounded-md outline-none hover:bg-gray-100"
                        >
                          <Minus size={11} />
                        </button>
                        <span className="font-extrabold text-sm w-4 text-center">{scrapQty}</span>
                        <button
                          type="button"
                          onClick={() => setScrapQty(Math.min(item.maintenance_quantity, scrapQty + 1))}
                          className="p-1 bg-white border border-[#E5E7EB] text-[#6B7280] rounded-md outline-none hover:bg-gray-100"
                        >
                          <Plus size={11} />
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleScrapAction}
                      className="w-full py-2.5 bg-[#FF3B30]/10 hover:bg-[#FF3B30] hover:text-white border border-[#FF3B30]/20 text-[#FF3B30] rounded-xl font-extrabold flex items-center justify-center gap-1.5 transition-colors outline-none"
                    >
                      <Trash2 size={13} />
                      Scrap {scrapQty} Unit(s) Permanently
                    </button>
                  </div>

                </div>
              )}

            </div>
          )}

        </div>

      </div>
    </div>
    </Portal>
  );
}
