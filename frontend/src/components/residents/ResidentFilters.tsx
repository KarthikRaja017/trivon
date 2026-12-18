import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { 
  Search, 
  X, 
  List, 
  LayoutGrid, 
  UserPlus, 
  ChevronDown 
} from "lucide-react";
import { ResidentFilters as FiltersType } from "../../types";

interface ResidentFiltersProps {
  filters: FiltersType;
  onFilterChange: (filters: FiltersType) => void;
  onSearch: (search: string) => void;
  totalCount: number;
  viewMode: "table" | "grid";
  onViewModeChange: (mode: "table" | "grid") => void;
  isPastResidents?: boolean;
}

export default function ResidentFilters({
  filters,
  onFilterChange,
  onSearch,
  totalCount,
  viewMode,
  onViewModeChange,
  isPastResidents = false,
}: ResidentFiltersProps) {
  const [searchTerm, setSearchTerm] = useState(filters.search);

  // Debounced search logic
  useEffect(() => {
    const handler = setTimeout(() => {
      onSearch(searchTerm);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchTerm, onSearch]);

  const handleClearSearch = () => {
    setSearchTerm("");
    onSearch("");
  };

  // State to manage open dropdown menus
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);

  const toggleDropdown = (name: string) => {
    setActiveDropdown(activeDropdown === name ? null : name);
  };

  const handleOptionSelect = (key: keyof FiltersType, value: string) => {
    onFilterChange({
      ...filters,
      [key]: value,
    });
    setActiveDropdown(null);
  };

  const handleClearAllFilters = () => {
    setSearchTerm("");
    onFilterChange({
      search: "",
      status: "all_active",
      floor: "all",
      purpose_of_stay: "all",
      sort_by: "name",
      sort_order: "asc",
    });
  };

  // Check if any filter is active
  const hasActiveFilters = 
    filters.status !== "all_active" || 
    filters.floor !== "all" || 
    filters.purpose_of_stay !== "all" ||
    filters.search !== "";

  // Dropdown options
  const statusOptions = [
    { value: "all_active", label: "All Status" },
    { value: "active", label: "Active", dotColor: "bg-[#34C759]" },
    { value: "notice_period", label: "Notice Period", dotColor: "bg-[#FFB800]" },
    { value: "on_leave", label: "On Leave", dotColor: "bg-[#4F7CFF]" },
  ];

  const floorOptions = [
    { value: "all", label: "All Floors" },
    { value: "1", label: "Floor 1" },
    { value: "2", label: "Floor 2" },
    { value: "3", label: "Floor 3" },
    { value: "4", label: "Floor 4" },
  ];

  const purposeOptions = [
    { value: "all", label: "All Purposes" },
    { value: "Working Professional", label: "Working Professional" },
    { value: "Student", label: "Student" },
    { value: "Other", label: "Other" },
  ];

  const sortOptions = [
    { value: "name_asc", label: "Name A-Z", sortBy: "name", sortOrder: "asc" as const },
    { value: "name_desc", label: "Name Z-A", sortBy: "name", sortOrder: "desc" as const },
    { value: "check_in_desc", label: "Recent Check-in", sortBy: "check_in", sortOrder: "desc" as const },
    { value: "check_in_asc", label: "Oldest Check-in", sortBy: "check_in", sortOrder: "asc" as const },
    { value: "rent_desc", label: "Rent High-Low", sortBy: "rent", sortOrder: "desc" as const },
    { value: "rent_asc", label: "Rent Low-High", sortBy: "rent", sortOrder: "asc" as const },
  ];

  // Helper to close dropdowns when clicking outside
  useEffect(() => {
    const handleOutsideClick = () => {
      setActiveDropdown(null);
    };
    window.addEventListener("click", handleOutsideClick);
    return () => window.removeEventListener("click", handleOutsideClick);
  }, []);

  return (
    <div className="bg-white p-5 rounded-[16px] shadow-[0_1px_4px_rgba(0,0,0,0.07)] space-y-4 select-none">
      {/* ROW 1: Search + Toggle Views & Add Button */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Search Field */}
        <div className="relative w-full md:w-[320px] flex items-center">
          <Search size={18} className="absolute left-4 text-[#9CA3AF]" />
          <input
            type="text"
            placeholder="Search by name, room, phone, email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[#F8F9FC] border border-[#E5E7EB] rounded-[50px] py-2.5 pl-11 pr-10 text-[13px] text-[#1A1D23] placeholder:text-[#9CA3AF] focus:bg-white focus:border-[#4F7CFF] focus:ring-2 focus:ring-[#4F7CFF]/10 outline-none transition-all"
          />
          {searchTerm && (
            <button
              onClick={handleClearSearch}
              className="absolute right-4 p-1 hover:bg-[#F3F4F6] rounded-full text-[#6B7280] transition-colors"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3 justify-between md:justify-end shrink-0">
          {/* View Toggles */}
          <div className="flex items-center bg-[#F8F9FC] p-1 rounded-xl border border-[#E5E7EB]">
            <button
              onClick={() => onViewModeChange("table")}
              className={`p-2 rounded-[8px] transition-all ${
                viewMode === "table"
                  ? "bg-[#EEF3FF] text-[#4F7CFF] shadow-[0_1px_2px_rgba(79,124,255,0.15)]"
                  : "text-[#9CA3AF] hover:text-[#6B7280]"
              }`}
              title="Table View"
            >
              <List size={18} />
            </button>
            <button
              onClick={() => onViewModeChange("grid")}
              className={`p-2 rounded-[8px] transition-all ${
                viewMode === "grid"
                  ? "bg-[#EEF3FF] text-[#4F7CFF] shadow-[0_1px_2px_rgba(79,124,255,0.15)]"
                  : "text-[#9CA3AF] hover:text-[#6B7280]"
              }`}
              title="Grid View"
            >
              <LayoutGrid size={18} />
            </button>
          </div>

          {/* Add Resident CTA Button */}
          <Link
            href="/dashboard/residents/add"
            className="flex items-center gap-2 bg-[#FF8C42] hover:bg-[#e67e3a] text-white px-5 py-2.5 rounded-full text-xs font-semibold shadow-sm hover:translate-y-[-1px] transition-all"
          >
            <UserPlus size={16} />
            <span>Add Resident</span>
          </Link>
        </div>
      </div>

      {/* ROW 2: Filter Chips */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1 border-t border-[#F8F9FC]">
        {/* Left Options Dropdowns */}
        <div className="flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
          {/* Status Dropdown */}
          {!isPastResidents && (
            <div className="relative">
              <button
                onClick={() => toggleDropdown("status")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[13px] font-medium transition-all ${
                  filters.status !== "all_active"
                    ? "border-[#4F7CFF] bg-[#EEF3FF] text-[#4F7CFF]"
                    : "border-[#E5E7EB] bg-white text-[#6B7280] hover:border-[#9CA3AF]"
                }`}
              >
                <span>
                  {filters.status === "all_active"
                    ? "Status"
                    : statusOptions.find((o) => o.value === filters.status)?.label}
                </span>
                <ChevronDown size={14} className="opacity-70" />
              </button>
            {activeDropdown === "status" && (
              <div className="absolute left-0 mt-1.5 w-48 bg-white border border-[#E5E7EB] rounded-xl shadow-lg z-50 py-1.5">
                {statusOptions.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => handleOptionSelect("status", opt.value)}
                    className="flex items-center gap-2.5 w-full text-left px-4 py-2 text-[13px] text-[#1A1D23] hover:bg-[#F8F9FC] transition-colors"
                  >
                    {opt.dotColor && <span className={`w-1.5 h-1.5 rounded-full ${opt.dotColor}`} />}
                    <span className={opt.value === filters.status ? "font-semibold text-[#4F7CFF]" : ""}>
                      {opt.label}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
          )}

          {/* Floor Dropdown */}
          <div className="relative">
            <button
              onClick={() => toggleDropdown("floor")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[13px] font-medium transition-all ${
                filters.floor !== "all"
                  ? "border-[#4F7CFF] bg-[#EEF3FF] text-[#4F7CFF]"
                  : "border-[#E5E7EB] bg-white text-[#6B7280] hover:border-[#9CA3AF]"
              }`}
            >
              <span>
                {filters.floor === "all"
                  ? "Floor"
                  : `Floor ${filters.floor}`}
              </span>
              <ChevronDown size={14} className="opacity-70" />
            </button>
            {activeDropdown === "floor" && (
              <div className="absolute left-0 mt-1.5 w-40 bg-white border border-[#E5E7EB] rounded-xl shadow-lg z-50 py-1.5">
                {floorOptions.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => handleOptionSelect("floor", opt.value)}
                    className="flex items-center w-full text-left px-4 py-2 text-[13px] text-[#1A1D23] hover:bg-[#F8F9FC] transition-colors"
                  >
                    <span className={opt.value === filters.floor ? "font-semibold text-[#4F7CFF]" : ""}>
                      {opt.label}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Purpose Dropdown */}
          <div className="relative">
            <button
              onClick={() => toggleDropdown("purpose")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[13px] font-medium transition-all ${
                filters.purpose_of_stay !== "all"
                  ? "border-[#4F7CFF] bg-[#EEF3FF] text-[#4F7CFF]"
                  : "border-[#E5E7EB] bg-white text-[#6B7280] hover:border-[#9CA3AF]"
              }`}
            >
              <span>
                {filters.purpose_of_stay === "all"
                  ? "Purpose"
                  : filters.purpose_of_stay}
              </span>
              <ChevronDown size={14} className="opacity-70" />
            </button>
            {activeDropdown === "purpose" && (
              <div className="absolute left-0 mt-1.5 w-52 bg-white border border-[#E5E7EB] rounded-xl shadow-lg z-50 py-1.5">
                {purposeOptions.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => handleOptionSelect("purpose_of_stay", opt.value)}
                    className="flex items-center w-full text-left px-4 py-2 text-[13px] text-[#1A1D23] hover:bg-[#F8F9FC] transition-colors"
                  >
                    <span className={opt.value === filters.purpose_of_stay ? "font-semibold text-[#4F7CFF]" : ""}>
                      {opt.label}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Sort Dropdown */}
          <div className="relative">
            <button
              onClick={() => toggleDropdown("sort")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#E5E7EB] bg-white text-[#6B7280] hover:border-[#9CA3AF] text-[13px] font-medium transition-all"
            >
              <span>
                {`Sort: ${
                  sortOptions.find(
                    (o) => o.sortBy === filters.sort_by && o.sortOrder === filters.sort_order
                  )?.label || "Name A-Z"
                }`}
              </span>
              <ChevronDown size={14} className="opacity-70" />
            </button>
            {activeDropdown === "sort" && (
              <div className="absolute left-0 mt-1.5 w-48 bg-white border border-[#E5E7EB] rounded-xl shadow-lg z-50 py-1.5">
                {sortOptions.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => {
                      onFilterChange({
                        ...filters,
                        sort_by: opt.sortBy,
                        sort_order: opt.sortOrder,
                      });
                      setActiveDropdown(null);
                    }}
                    className="flex items-center w-full text-left px-4 py-2 text-[13px] text-[#1A1D23] hover:bg-[#F8F9FC] transition-colors"
                  >
                    <span className={opt.sortBy === filters.sort_by && opt.sortOrder === filters.sort_order ? "font-semibold text-[#4F7CFF]" : ""}>
                      {opt.label}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Count + Clear Link */}
        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          <span className="text-[13px] font-medium text-[#6B7280]">
            {totalCount} {totalCount === 1 ? "resident" : "residents"}
          </span>

          {hasActiveFilters && (
            <button
              onClick={handleClearAllFilters}
              className="text-[13px] font-bold text-[#4F7CFF] hover:underline cursor-pointer"
            >
              + Clear filters
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
