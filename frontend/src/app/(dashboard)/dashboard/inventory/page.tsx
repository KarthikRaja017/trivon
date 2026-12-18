"use client";

import React, { useState, useMemo } from "react";
import {
  Package,
  Plus,
  Search,
  Wrench,
  TrendingUp,
  ShoppingCart,
  AlertCircle,
  Bed,
  IndianRupee,
  SlidersHorizontal,
  Layers,
  ArrowUpRight,
  MapPin,
  CheckCircle2,
  XCircle,
  HelpCircle,
  FileSpreadsheet,
  Calendar,
  AlertTriangle
} from "lucide-react";

import { useInventoryStore } from "../../../../store/inventoryStore";
import { useResidentStore } from "../../../../store/residentStore";
import { InventoryItem } from "../../../../types/inventory";

// Import custom components
import InventoryStatusBadge from "../../../../components/inventory/InventoryStatusBadge";
import AddInventoryItemModal from "../../../../components/inventory/AddInventoryItemModal";
import AllocateAssetModal from "../../../../components/inventory/AllocateAssetModal";
import LogDamageModal from "../../../../components/inventory/LogDamageModal";
import ProcureStockModal from "../../../../components/inventory/ProcureStockModal";
import InventoryDetailsDrawer from "../../../../components/inventory/InventoryDetailsDrawer";

export default function InventoryPage() {
  // 1. Fetch store state and actions
  const {
    items,
    allocations,
    procurements,
    loading: inventoryLoading,
    error: inventoryError,
    loadAllData,
    addItem,
    updateItem,
    deleteItem,
    allocateAsset,
    deallocateAsset,
    logDamage,
    repairAsset,
    scrapAsset,
    addProcurement,
    updateProcurementStatus
  } = useInventoryStore();

  const { rooms } = useResidentStore();

  React.useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // 2. Local State Management
  const [activeTab, setActiveTab] = useState<"catalog" | "allocations" | "procurement">("catalog");
  
  // Search & Filters state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedStatus, setSelectedStatus] = useState("All");
  const [selectedLocation, setSelectedLocation] = useState("All");

  // Modals & Drawer state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isAllocateModalOpen, setIsAllocateModalOpen] = useState(false);
  const [isDamageModalOpen, setIsDamageModalOpen] = useState(false);
  const [isProcureModalOpen, setIsProcureModalOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  
  // Selected items for context-dependent modals/drawers
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [itemToEdit, setItemToEdit] = useState<InventoryItem | null>(null);

  // 3. Categories list
  const categories = [
    "All",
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

  // 4. Extract unique locations for the filter dropdown
  const uniqueLocations = useMemo(() => {
    const locSet = new Set<string>();
    items.forEach((item) => {
      if (item.location) locSet.add(item.location);
    });
    return ["All", ...Array.from(locSet)];
  }, [items]);

  // 5. Dynamic Calculations for Analytics Cards
  const stats = useMemo(() => {
    // Consolidated valuation (unit cost * total qty)
    const totalValue = items.reduce((acc, curr) => acc + (curr.total_quantity * curr.unit_price), 0);
    
    // Items below threshold (excluding totally out of stock)
    const lowStockCount = items.filter((i) => i.status === "low_stock").length;
    
    // Out of stock items
    const outOfStockCount = items.filter((i) => i.status === "out_of_stock").length;
    
    // Items in maintenance pool
    const maintenanceCount = items.reduce((acc, curr) => acc + curr.maintenance_quantity, 0);

    return {
      totalValue,
      lowStockCount,
      outOfStockCount,
      maintenanceCount,
      totalItems: items.length
    };
  }, [items]);

  // 6. Filtered Asset Catalog List
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            item.category.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = selectedCategory === "All" || item.category === selectedCategory;
      const matchesStatus = selectedStatus === "All" || item.status === selectedStatus;
      const matchesLocation = selectedLocation === "All" || item.location === selectedLocation;

      return matchesSearch && matchesCategory && matchesStatus && matchesLocation;
    });
  }, [items, searchQuery, selectedCategory, selectedStatus, selectedLocation]);

  // 7. Group Allocations by Room or Area
  const allocationsGrouped = useMemo(() => {
    const groups: { [key: string]: { roomNumber: string; roomId: string | null; floor: number | null; itemsList: typeof allocations } } = {};
    
    allocations.forEach((alloc) => {
      const key = alloc.room_id || "common-area";
      if (!groups[key]) {
        groups[key] = {
          roomNumber: alloc.room_number || "Common Area",
          roomId: alloc.room_id,
          floor: alloc.floor !== undefined ? alloc.floor : null,
          itemsList: []
        };
      }
      groups[key].itemsList.push(alloc);
    });

    return Object.values(groups).sort((a, b) => {
      if (a.roomId === null) return 1; // Common area always at the bottom
      if (b.roomId === null) return -1;
      return a.roomNumber.localeCompare(b.roomNumber);
    });
  }, [allocations]);

  // 8. Handle Drawer Open for specific asset
  const handleOpenDrawer = (item: InventoryItem) => {
    setSelectedItem(item);
    setIsDrawerOpen(true);
  };

  // 9. Handle Edit Specifications
  const handleEditClick = (item: InventoryItem) => {
    setItemToEdit(item);
    setIsAddModalOpen(true);
  };

  // 10. Handle Add/Save Item spec triggers
  const handleSaveItem = (data: any) => {
    if (itemToEdit) {
      updateItem(itemToEdit.id, data);
      
      // Update drawer if active
      if (selectedItem?.id === itemToEdit.id) {
        setSelectedItem((prev) => prev ? { ...prev, ...data } : null);
      }
      setItemToEdit(null);
    } else {
      addItem(data);
    }
  };

  return (
    <div className="space-y-6 text-[#1A1D23] select-none">
      
      {/* Header Info Block */}
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-extrabold text-[#4F7CFF] bg-[#EEF2FF] border border-[#DDE4FF] px-2 py-0.5 rounded-md uppercase tracking-wider">
              Trivon Operations
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#E5E7EB]" />
            <span className="text-[10px] font-extrabold text-[#6B7280]">
              Core Module
            </span>
          </div>
          <h1 className="font-heading font-extrabold text-2xl text-[#1A1D23] tracking-tight">
            Inventory & Asset Management
          </h1>
          <p className="text-[#6B7280] text-xs font-semibold max-w-xl">
            Track hardware valuations, dispatch furniture to rooms, log damaged materials, and automate vendor procurement pipelines.
          </p>
        </div>

        {/* Global Action Trigger */}
        <button
          onClick={() => {
            setItemToEdit(null);
            setIsAddModalOpen(true);
          }}
          className="bg-[#4F7CFF] hover:bg-[#4F7CFF]/90 text-white font-extrabold text-xs px-5 py-3 rounded-2xl flex items-center justify-center gap-2 shadow-sm transition-all hover:-translate-y-0.5 outline-none self-start md:self-auto"
        >
          <Plus size={16} />
          Onboard New Asset
        </button>
      </div>

      {inventoryError && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-red-50 border border-red-200 rounded-2xl">
          <p className="text-xs font-bold text-red-700">
            Inventory could not be loaded: {inventoryError}
          </p>
          <button type="button" onClick={() => loadAllData()}
            className="shrink-0 bg-red-500 hover:bg-red-600 text-white font-bold text-xs uppercase tracking-wider px-4 py-2.5 rounded-xl">
            Retry
          </button>
        </div>
      )}
      {inventoryLoading && items.length === 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse" aria-label="Loading inventory">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-white border border-slate-200" />
          ))}
        </div>
      )}

      {/* Analytics KPI Section */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Total Assets Value */}
        <div className="bg-white p-5 rounded-2xl border border-[#E5E7EB] shadow-xs flex items-center gap-4 transition-all hover:shadow-md">
          <div className="p-3 bg-[#EEF2FF] text-[#4F7CFF] rounded-2xl border border-[#DDE4FF]">
            <IndianRupee size={20} />
          </div>
          <div>
            <span className="text-[10px] text-[#6B7280] font-bold uppercase tracking-wider block">Portfolio Valuation</span>
            <h3 className="text-lg font-black text-[#1A1D23] mt-0.5">₹ {stats.totalValue.toLocaleString("en-IN")}</h3>
            <p className="text-[9px] text-[#6B7280] font-semibold mt-0.5">Consolidated capital assets</p>
          </div>
        </div>

        {/* Low Stock count */}
        <div className="bg-white p-5 rounded-2xl border border-[#E5E7EB] shadow-xs flex items-center gap-4 transition-all hover:shadow-md">
          <div className="p-3 bg-[#FFF8ED] text-[#FFB800] rounded-2xl border border-[#FEF3C7]">
            <AlertCircle size={20} />
          </div>
          <div>
            <span className="text-[10px] text-[#6B7280] font-bold uppercase tracking-wider block">Low Stock Items</span>
            <h3 className="text-lg font-black text-[#B45309] mt-0.5">
              {stats.lowStockCount} {stats.lowStockCount === 1 ? "Asset" : "Assets"}
            </h3>
            <p className="text-[9px] text-[#6B7280] font-semibold mt-0.5">Approaching threshold levels</p>
          </div>
        </div>

        {/* Out of Stock count */}
        <div className="bg-white p-5 rounded-2xl border border-[#E5E7EB] shadow-xs flex items-center gap-4 transition-all hover:shadow-md">
          <div className="p-3 bg-[#FFF1F0] text-[#FF3B30] rounded-2xl border border-[#FEE2E2]">
            <AlertTriangle size={20} />
          </div>
          <div>
            <span className="text-[10px] text-[#6B7280] font-bold uppercase tracking-wider block">Out of Stock</span>
            <h3 className="text-lg font-black text-[#B91C1C] mt-0.5">
              {stats.outOfStockCount} {stats.outOfStockCount === 1 ? "Asset" : "Assets"}
            </h3>
            <p className="text-[9px] text-[#6B7280] font-semibold mt-0.5">Depot fully exhausted</p>
          </div>
        </div>

        {/* Maintenance Pool */}
        <div className="bg-white p-5 rounded-2xl border border-[#E5E7EB] shadow-xs flex items-center gap-4 transition-all hover:shadow-md">
          <div className="p-3 bg-[#FFF1F0] text-[#FF3B30] rounded-2xl border border-[#FEE2E2]">
            <Wrench size={20} />
          </div>
          <div>
            <span className="text-[10px] text-[#6B7280] font-bold uppercase tracking-wider block">Maintenance Pool</span>
            <h3 className="text-lg font-black text-[#1A1D23] mt-0.5">{stats.maintenanceCount} Units</h3>
            <p className="text-[9px] text-[#6B7280] font-semibold mt-0.5">Awaiting repair / scrap logs</p>
          </div>
        </div>

      </div>

      {/* Main Layout Tabs */}
      <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-xs overflow-hidden">
        
        {/* Navigation & Search Filters Bar */}
        <div className="p-5 border-b border-[#E5E7EB] space-y-4">
          <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4">
            
            {/* Tabs Trigger */}
            <div className="flex bg-[#F0F4FF] p-1 rounded-xl border border-[#DDE4FF] self-start text-xs font-extrabold text-[#6B7280]">
              <button
                onClick={() => setActiveTab("catalog")}
                className={`px-4 py-2 rounded-lg flex items-center gap-1.5 transition-all outline-none ${
                  activeTab === "catalog"
                    ? "bg-white text-[#4F7CFF] shadow-xs"
                    : "hover:text-[#1A1D23]"
                }`}
              >
                <Package size={14} />
                Asset Catalog ({filteredItems.length})
              </button>
              <button
                onClick={() => setActiveTab("allocations")}
                className={`px-4 py-2 rounded-lg flex items-center gap-1.5 transition-all outline-none ${
                  activeTab === "allocations"
                    ? "bg-white text-[#4F7CFF] shadow-xs"
                    : "hover:text-[#1A1D23]"
                }`}
              >
                <Bed size={14} />
                Room Assignments ({allocationsGrouped.length})
              </button>
              <button
                onClick={() => setActiveTab("procurement")}
                className={`px-4 py-2 rounded-lg flex items-center gap-1.5 transition-all outline-none ${
                  activeTab === "procurement"
                    ? "bg-white text-[#4F7CFF] shadow-xs"
                    : "hover:text-[#1A1D23]"
                }`}
              >
                <ShoppingCart size={14} />
                Procurements ({procurements.length})
              </button>
            </div>

            {/* Quick Actions Row */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  setSelectedItem(null);
                  setIsAllocateModalOpen(true);
                }}
                className="bg-white border border-[#E5E7EB] hover:bg-[#F8F9FC] text-[#1A1D23] font-bold text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 transition-all outline-none"
              >
                <Bed size={13} className="text-[#6B7280]" />
                Allocate Room
              </button>
              <button
                onClick={() => {
                  setSelectedItem(null);
                  setIsDamageModalOpen(true);
                }}
                className="bg-white border border-[#E5E7EB] hover:bg-[#FFF1F0] text-[#FF3B30] font-bold text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 transition-all outline-none"
              >
                <AlertTriangle size={13} className="text-[#FF3B30]" />
                Log Damage
              </button>
              <button
                onClick={() => {
                  setSelectedItem(null);
                  setIsProcureModalOpen(true);
                }}
                className="bg-[#FF8C42] hover:bg-[#FF8C42]/90 text-white font-bold text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 shadow-xs transition-all outline-none"
              >
                <ShoppingCart size={13} />
                Procure Stock
              </button>
            </div>

          </div>

          {/* Catalog Tab Specific Filters */}
          {activeTab === "catalog" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 text-xs">
              
              {/* Search Bar */}
              <div className="relative">
                <Search size={14} className="absolute left-3.5 top-3 text-[#9CA3AF]" />
                <input
                  type="text"
                  placeholder="Search assets (e.g. bed, AC)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-[#F8F9FC] border border-[#E5E7EB] rounded-xl pl-9 pr-4 py-2.5 font-semibold text-[#1A1D23] outline-none focus:bg-white focus:border-[#4F7CFF] transition-all"
                />
              </div>

              {/* Status Select */}
              <div className="flex items-center bg-[#F8F9FC] border border-[#E5E7EB] rounded-xl px-3 py-1">
                <span className="text-[10px] font-bold text-[#6B7280] uppercase tracking-wider select-none pr-2 shrink-0">Status:</span>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="w-full bg-transparent font-bold text-[#1A1D23] outline-none cursor-pointer py-1.5"
                >
                  <option value="All">All Statuses</option>
                  <option value="in_stock">In Stock</option>
                  <option value="low_stock">Low Stock</option>
                  <option value="out_of_stock">Out of Stock</option>
                </select>
              </div>

              {/* Location Select */}
              <div className="flex items-center bg-[#F8F9FC] border border-[#E5E7EB] rounded-xl px-3 py-1">
                <span className="text-[10px] font-bold text-[#6B7280] uppercase tracking-wider select-none pr-2 shrink-0">Depot:</span>
                <select
                  value={selectedLocation}
                  onChange={(e) => setSelectedLocation(e.target.value)}
                  className="w-full bg-transparent font-bold text-[#1A1D23] outline-none cursor-pointer py-1.5"
                >
                  {uniqueLocations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc === "All" ? "All Storage Locations" : loc}
                    </option>
                  ))}
                </select>
              </div>

              {/* Reset Filters button */}
              {(searchQuery || selectedCategory !== "All" || selectedStatus !== "All" || selectedLocation !== "All") && (
                <button
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedCategory("All");
                    setSelectedStatus("All");
                    setSelectedLocation("All");
                  }}
                  className="bg-[#EEF2FF] hover:bg-[#4F7CFF] hover:text-white text-[#4F7CFF] border border-[#DDE4FF] rounded-xl py-2.5 font-bold text-center transition-all outline-none"
                >
                  Clear Filters
                </button>
              )}

            </div>
          )}

          {/* Category Chips Scroll Row */}
          {activeTab === "catalog" && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 select-none scrollbar-thin">
              <span className="text-[9px] font-bold text-[#6B7280] uppercase tracking-wider shrink-0 mr-1.5 flex items-center gap-1">
                <SlidersHorizontal size={11} /> Filters:
              </span>
              {categories.map((cat) => {
                const isActive = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3.5 py-1.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide border transition-all shrink-0 outline-none ${
                      isActive
                        ? "bg-[#4F7CFF] border-[#4F7CFF] text-white shadow-xs"
                        : "bg-white border-[#E5E7EB] hover:border-[#4F7CFF] text-[#6B7280] hover:text-[#4F7CFF]"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}

        </div>

        {/* Tab Body Contents */}
        <div className="p-6">
          
          {/* TAB 1: Asset Catalog Grid */}
          {activeTab === "catalog" && (
            <div className="animate-fadeIn">
              {filteredItems.length === 0 ? (
                <div className="p-12 text-center space-y-3 bg-[#F8F9FC] rounded-2xl border border-[#E5E7EB]">
                  <div className="w-12 h-12 bg-white text-[#6B7280] rounded-full border border-[#E5E7EB] flex items-center justify-center mx-auto mb-2 shadow-xs">
                    <Package size={22} />
                  </div>
                  <h3 className="font-extrabold text-[#1A1D23]">No Assets Discovered</h3>
                  <p className="text-xs text-[#6B7280] font-semibold max-w-sm mx-auto leading-normal">
                    We couldn't locate any catalog assets matching your active filters. Try modifying your search parameters.
                  </p>
                  <button
                    onClick={() => {
                      setSearchQuery("");
                      setSelectedCategory("All");
                      setSelectedStatus("All");
                      setSelectedLocation("All");
                    }}
                    className="text-xs font-bold text-[#4F7CFF] hover:underline"
                  >
                    Reset all filters
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#E5E7EB] bg-white">
                  <table className="w-full text-left text-xs font-semibold text-[#6B7280]">
                    <thead>
                      <tr className="border-b border-[#E5E7EB] bg-[#F8F9FC] text-[#1A1D23] font-bold text-[10px] uppercase tracking-wider">
                        <th className="py-4 px-5">Asset Details</th>
                        <th className="py-4 px-4">Category</th>
                        <th className="py-4 px-4 text-center">Available Stock</th>
                        <th className="py-4 px-4 text-center">In Rooms</th>
                        <th className="py-4 px-4 text-center">Broken</th>
                        <th className="py-4 px-4 text-center">Total Stock</th>
                        <th className="py-4 px-4">Storage Depot</th>
                        <th className="py-4 px-4">Status</th>
                        <th className="py-4 px-5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {filteredItems.map((item) => (
                        <tr
                          key={item.id}
                          className="hover:bg-[#F8F9FC] transition-colors cursor-pointer group"
                        >
                          {/* Asset Name + Click-through */}
                          <td
                            className="py-4 px-5 font-bold text-[#1A1D23] group-hover:text-[#4F7CFF] transition-all"
                            onClick={() => handleOpenDrawer(item)}
                          >
                            <div>
                              <p className="text-sm font-extrabold leading-tight">{item.name}</p>
                              <p className="text-[9px] text-[#9CA3AF] font-bold uppercase tracking-wider mt-0.5 flex items-center gap-1">
                                <span>ID: {item.id}</span>
                                <span>•</span>
                                <span>₹ {item.unit_price} / unit</span>
                              </p>
                            </div>
                          </td>

                          {/* Category */}
                          <td className="py-4 px-4" onClick={() => handleOpenDrawer(item)}>
                            <span className="bg-gray-100 text-[#1A1D23] text-[9px] font-bold px-2 py-0.5 rounded border border-gray-200 uppercase">
                              {item.category}
                            </span>
                          </td>

                          {/* Available (Storage) */}
                          <td
                            className="py-4 px-4 text-center font-extrabold text-[#15803D] text-sm"
                            onClick={() => handleOpenDrawer(item)}
                          >
                            {item.available_quantity}
                          </td>

                          {/* In-Use */}
                          <td
                            className="py-4 px-4 text-center font-bold text-[#4F7CFF] text-sm"
                            onClick={() => handleOpenDrawer(item)}
                          >
                            {item.in_use_quantity}
                          </td>

                          {/* Broken */}
                          <td
                            className="py-4 px-4 text-center font-bold text-[#FF3B30] text-sm"
                            onClick={() => handleOpenDrawer(item)}
                          >
                            {item.maintenance_quantity}
                          </td>

                          {/* Total */}
                          <td
                            className="py-4 px-4 text-center font-black text-[#1A1D23] text-sm"
                            onClick={() => handleOpenDrawer(item)}
                          >
                            {item.total_quantity}
                          </td>

                          {/* Location */}
                          <td
                            className="py-4 px-4 font-semibold text-[#1A1D23] flex items-center gap-1.5 mt-2"
                            onClick={() => handleOpenDrawer(item)}
                          >
                            <MapPin size={11} className="text-[#9CA3AF]" />
                            <span>{item.location || "—"}</span>
                          </td>

                          {/* Status Badge */}
                          <td className="py-4 px-4" onClick={() => handleOpenDrawer(item)}>
                            <InventoryStatusBadge status={item.status} />
                          </td>

                          {/* Row Actions */}
                          <td className="py-4 px-5 text-right">
                            <div className="flex gap-2 justify-end opacity-85 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={() => {
                                  setSelectedItem(item);
                                  setIsAllocateModalOpen(true);
                                }}
                                disabled={item.available_quantity === 0}
                                className="bg-[#4F7CFF]/5 hover:bg-[#4F7CFF] hover:text-white border border-[#4F7CFF]/15 text-[#4F7CFF] p-2 rounded-xl text-[10px] font-extrabold transition-all"
                                title="Allocate asset to a room"
                              >
                                Allocate
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedItem(item);
                                  setIsDamageModalOpen(true);
                                }}
                                className="bg-[#FF3B30]/5 hover:bg-[#FF3B30] hover:text-white border border-[#FF3B30]/15 text-[#FF3B30] p-2 rounded-xl text-[10px] font-extrabold transition-all"
                                title="Report item damaged"
                              >
                                Damage
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Room Assignments list */}
          {activeTab === "allocations" && (
            <div className="space-y-6 animate-fadeIn">
              
              {allocationsGrouped.length === 0 ? (
                <div className="p-12 text-center space-y-3 bg-[#F8F9FC] rounded-2xl border border-[#E5E7EB]">
                  <div className="w-12 h-12 bg-white text-[#6B7280] rounded-full border border-[#E5E7EB] flex items-center justify-center mx-auto mb-2 shadow-xs">
                    <Bed size={22} />
                  </div>
                  <h3 className="font-extrabold text-[#1A1D23]">No Active Assignments</h3>
                  <p className="text-xs text-[#6B7280] font-semibold max-w-sm mx-auto leading-normal">
                    There are currently zero physical assets allocated to PG rooms or common facilities.
                  </p>
                  <button
                    onClick={() => setIsAllocateModalOpen(true)}
                    className="bg-[#4F7CFF] hover:bg-[#4F7CFF]/90 text-white text-xs px-4 py-2.5 rounded-xl font-extrabold shadow-sm transition-colors mt-3"
                  >
                    Allocate First Asset
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {allocationsGrouped.map((roomGroup) => (
                    <div
                      key={roomGroup.roomId || "common"}
                      className="bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-xs hover:shadow-md transition-all space-y-4 relative overflow-hidden"
                    >
                      {/* Top border decor */}
                      <div className="absolute top-0 left-0 w-full h-[3px] bg-[#4F7CFF]" />

                      {/* Header */}
                      <div className="flex justify-between items-start">
                        <div className="flex items-center gap-2.5">
                          <div className="p-2 bg-[#EEF2FF] text-[#4F7CFF] rounded-xl border border-[#DDE4FF]">
                            <Bed size={16} />
                          </div>
                          <div>
                            <h3 className="font-extrabold text-sm text-[#1A1D23]">
                              {roomGroup.roomNumber}
                            </h3>
                            <p className="text-[9px] text-[#6B7280] font-extrabold uppercase tracking-wider">
                              {roomGroup.floor !== null ? `Floor ${roomGroup.floor}` : "Property Common Space"}
                            </p>
                          </div>
                        </div>
                        <span className="bg-[#EEF2FF] text-[#4F7CFF] border border-[#DDE4FF] text-[10px] font-extrabold px-2.5 py-1 rounded-lg">
                          {roomGroup.itemsList.reduce((acc, curr) => acc + curr.quantity, 0)} Items
                        </span>
                      </div>

                      {/* Items assigned roster */}
                      <div className="space-y-3 pt-2">
                        {roomGroup.itemsList.map((alloc) => {
                          const itemSpec = items.find((i) => i.id === alloc.inventory_item_id);
                          return (
                            <div
                              key={alloc.id}
                              className="bg-[#F8F9FC] border border-[#E5E7EB] rounded-xl p-3.5 space-y-2 hover:border-[#4F7CFF]/30 transition-all text-xs font-semibold text-[#1A1D23]"
                            >
                              <div className="flex justify-between items-start">
                                <div>
                                  <span className="font-extrabold leading-tight block text-[11px]">
                                    {itemSpec ? itemSpec.name : "Unknown Asset"}
                                  </span>
                                  <span className="text-[9px] text-[#6B7280]">
                                    {itemSpec ? itemSpec.category : "—"}
                                  </span>
                                </div>
                                <span className="bg-white border border-[#E5E7EB] px-2 py-0.5 rounded-md text-[10px] font-black">
                                  Qty: {alloc.quantity}
                                </span>
                              </div>

                              {alloc.notes && (
                                <p className="text-[9px] text-[#6B7280] leading-relaxed bg-white border border-[#E5E7EB] p-2 rounded-lg flex items-start gap-1">
                                  <FileSpreadsheet size={10} className="shrink-0 mt-0.5 text-[#9CA3AF]" />
                                  <span>{alloc.notes}</span>
                                </p>
                              )}

                              {/* Action tools */}
                              <div className="flex items-center gap-1.5 pt-2 border-t border-gray-100 justify-end">
                                <button
                                  onClick={() => {
                                    if (window.confirm(`Deallocate 1 unit of ${itemSpec?.name || "asset"} from ${roomGroup.roomNumber}?`)) {
                                      deallocateAsset({
                                        inventory_item_id: alloc.inventory_item_id,
                                        room_id: alloc.room_id,
                                        quantity: 1
                                      });
                                    }
                                  }}
                                  className="bg-white hover:bg-red-50 text-[#FF3B30] border border-[#E5E7EB] hover:border-red-200 px-2 py-1 rounded-lg text-[9px] font-extrabold transition-all"
                                >
                                  Return 1
                                </button>
                                <button
                                  onClick={() => {
                                    setSelectedItem(itemSpec || null);
                                    setIsDamageModalOpen(true);
                                  }}
                                  className="bg-white hover:bg-orange-50 text-[#FF8C42] border border-[#E5E7EB] hover:border-orange-200 px-2 py-1 rounded-lg text-[9px] font-extrabold transition-all"
                                >
                                  Damage
                                </button>
                              </div>

                            </div>
                          );
                        })}
                      </div>

                    </div>
                  ))}
                </div>
              )}

            </div>
          )}

          {/* TAB 3: Procurement Timeline Log */}
          {activeTab === "procurement" && (
            <div className="space-y-6 animate-fadeIn">
              
              {procurements.length === 0 ? (
                <div className="p-12 text-center space-y-3 bg-[#F8F9FC] rounded-2xl border border-[#E5E7EB]">
                  <div className="w-12 h-12 bg-white text-[#6B7280] rounded-full border border-[#E5E7EB] flex items-center justify-center mx-auto mb-2 shadow-xs">
                    <ShoppingCart size={22} />
                  </div>
                  <h3 className="font-extrabold text-[#1A1D23]">No Purchase Reorders</h3>
                  <p className="text-xs text-[#6B7280] font-semibold max-w-sm mx-auto leading-normal">
                    There are currently no active or historical procurement purchase orders raised for the property.
                  </p>
                  <button
                    onClick={() => setIsProcureModalOpen(true)}
                    className="bg-[#4F7CFF] hover:bg-[#4F7CFF]/90 text-white text-xs px-4 py-2.5 rounded-xl font-extrabold shadow-sm transition-colors mt-3"
                  >
                    Raise First Reorder
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#E5E7EB] bg-white">
                  <table className="w-full text-left text-xs font-semibold text-[#6B7280]">
                    <thead>
                      <tr className="border-b border-[#E5E7EB] bg-[#F8F9FC] text-[#1A1D23] font-bold text-[10px] uppercase tracking-wider">
                        <th className="py-4 px-5">Reorder ID</th>
                        <th className="py-4 px-4">Asset Requested</th>
                        <th className="py-4 px-4 text-center">Quantity</th>
                        <th className="py-4 px-4">Unit Price</th>
                        <th className="py-4 px-4">Total Expense</th>
                        <th className="py-4 px-4">Timeline / Date</th>
                        <th className="py-4 px-4">Status</th>
                        <th className="py-4 px-5 text-right">Workflow Transition</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {procurements.map((req) => (
                        <tr key={req.id} className="hover:bg-[#F8F9FC] transition-colors">
                          
                          {/* Req ID */}
                          <td className="py-4 px-5 font-extrabold text-[#1A1D23] uppercase">
                            {req.id}
                          </td>

                          {/* Asset Name */}
                          <td className="py-4 px-4">
                            <div>
                              <p className="text-sm font-extrabold text-[#1A1D23]">{req.item_name || "Unknown Item"}</p>
                              {req.notes && (
                                <p className="text-[10px] text-[#6B7280] font-semibold max-w-[200px] truncate mt-0.5" title={req.notes}>
                                  {req.notes}
                                </p>
                              )}
                            </div>
                          </td>

                          {/* Quantity */}
                          <td className="py-4 px-4 text-center font-black text-sm text-[#1A1D23]">
                            {req.quantity}
                          </td>

                          {/* Unit Cost */}
                          <td className="py-4 px-4 font-bold text-[#1A1D23]">
                            ₹ {req.unit_price}
                          </td>

                          {/* Total Cost */}
                          <td className="py-4 px-4 font-black text-[#FF8C42] text-sm">
                            ₹ {req.total_price.toLocaleString("en-IN")}
                          </td>

                          {/* Date Raised */}
                          <td className="py-4 px-4 font-semibold text-[#6B7280]">
                            <div className="flex items-center gap-1.5">
                              <Calendar size={12} className="text-[#9CA3AF]" />
                              <span>
                                {new Date(req.created_at).toLocaleDateString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric"
                                })}
                              </span>
                            </div>
                          </td>

                          {/* Status Pill */}
                          <td className="py-4 px-4">
                            {req.status === "pending" && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-[#FFF8ED] border border-[#FEF3C7] text-[#B45309]">
                                <span className="w-1 h-1 rounded-full bg-current mr-1.5 animate-pulse" />
                                Pending
                              </span>
                            )}
                            {req.status === "approved" && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-[#EDFDF3] border border-[#D1FAE5] text-[#15803D]">
                                <span className="w-1 h-1 rounded-full bg-current mr-1.5 animate-pulse" />
                                Approved
                              </span>
                            )}
                            {req.status === "completed" && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-[#EEF2FF] border border-[#DDE4FF] text-[#4F7CFF]">
                                <span className="w-1 h-1 rounded-full bg-current mr-1.5" />
                                Completed
                              </span>
                            )}
                            {req.status === "cancelled" && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-[#FFF1F0] border border-[#FEE2E2] text-[#B91C1C]">
                                <span className="w-1 h-1 rounded-full bg-current mr-1.5" />
                                Cancelled
                              </span>
                            )}
                          </td>

                          {/* Workflow transitions */}
                          <td className="py-4 px-5 text-right">
                            {req.status === "pending" && (
                              <div className="flex gap-2 justify-end">
                                <button
                                  onClick={() => updateProcurementStatus(req.id, "approved")}
                                  className="bg-[#EDFDF3] hover:bg-[#34C759] hover:text-white border border-[#D1FAE5] text-[#15803D] px-2.5 py-1 rounded-lg text-[9px] font-extrabold flex items-center gap-1 transition-all outline-none"
                                >
                                  <CheckCircle2 size={11} /> Approve
                                </button>
                                <button
                                  onClick={() => updateProcurementStatus(req.id, "cancelled")}
                                  className="bg-[#FFF1F0] hover:bg-[#FF3B30] hover:text-white border border-[#FEE2E2] text-[#B91C1C] px-2.5 py-1 rounded-lg text-[9px] font-extrabold flex items-center gap-1 transition-all outline-none"
                                >
                                  <XCircle size={11} /> Cancel
                                </button>
                              </div>
                            )}

                            {req.status === "approved" && (
                              <div className="flex gap-2 justify-end">
                                <button
                                  onClick={() => {
                                    if (window.confirm("Complete vendor delivery? This will automatically increment your warehouse available stockpile by " + req.quantity + " units.")) {
                                      updateProcurementStatus(req.id, "completed");
                                    }
                                  }}
                                  className="bg-[#EEF2FF] hover:bg-[#4F7CFF] hover:text-white border border-[#DDE4FF] text-[#4F7CFF] px-2.5 py-1 rounded-lg text-[9px] font-extrabold flex items-center gap-1 transition-all outline-none"
                                >
                                  <ShoppingCart size={11} /> Complete Delivery
                                </button>
                                <button
                                  onClick={() => updateProcurementStatus(req.id, "cancelled")}
                                  className="bg-[#FFF1F0] hover:bg-[#FF3B30] hover:text-white border border-[#FEE2E2] text-[#B91C1C] px-2.5 py-1 rounded-lg text-[9px] font-extrabold flex items-center gap-1 transition-all outline-none"
                                >
                                  <XCircle size={11} /> Cancel
                                </button>
                              </div>
                            )}

                            {req.status === "completed" && (
                              <span className="text-[10px] text-[#34C759] font-bold flex items-center gap-1 justify-end">
                                <CheckCircle2 size={12} /> Stock replenished successfully
                              </span>
                            )}

                            {req.status === "cancelled" && (
                              <span className="text-[10px] text-[#FF3B30] font-bold flex items-center gap-1 justify-end">
                                <XCircle size={12} /> Order rejected
                              </span>
                            )}
                          </td>

                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

            </div>
          )}

        </div>

      </div>

      {/* 11. MODALS & DRAWER RENDER INJECTORS */}
      
      {/* Drawer Panel */}
      <InventoryDetailsDrawer
        isOpen={isDrawerOpen}
        onClose={() => {
          setIsDrawerOpen(false);
          setSelectedItem(null);
        }}
        item={selectedItem}
        allocations={allocations}
        onEditClick={handleEditClick}
        onDeleteClick={deleteItem}
        onDeallocate={deallocateAsset}
        onRepair={repairAsset}
        onScrap={scrapAsset}
        onOpenAllocate={() => setIsAllocateModalOpen(true)}
        onOpenDamage={() => setIsDamageModalOpen(true)}
        onOpenProcure={() => setIsProcureModalOpen(true)}
      />

      {/* Add / Edit Specifications Modal */}
      <AddInventoryItemModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setItemToEdit(null);
        }}
        itemToEdit={itemToEdit}
        onSave={handleSaveItem}
      />

      {/* Allocate Asset to Room Modal */}
      <AllocateAssetModal
        isOpen={isAllocateModalOpen}
        onClose={() => setIsAllocateModalOpen(false)}
        selectedItem={selectedItem}
        items={items}
        onAllocate={allocateAsset}
      />

      {/* Log Damage Modal */}
      <LogDamageModal
        isOpen={isDamageModalOpen}
        onClose={() => setIsDamageModalOpen(false)}
        selectedItem={selectedItem}
        items={items}
        allocations={allocations}
        onLogDamage={logDamage}
      />

      {/* Procure Stock / Raise purchase request Modal */}
      <ProcureStockModal
        isOpen={isProcureModalOpen}
        onClose={() => setIsProcureModalOpen(false)}
        selectedItem={selectedItem}
        items={items}
        onProcure={addProcurement}
      />

    </div>
  );
}
