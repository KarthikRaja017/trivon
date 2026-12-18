import React, { useState } from "react";
import { 
  Users, 
  ChevronUp, 
  ChevronDown, 
  UserPlus, 
  Check, 
  Trash2, 
  Download, 
  Bell, 
  IndianRupee 
} from "lucide-react";
import { Resident } from "../../types";
import ResidentStatusBadge from "./ResidentStatusBadge";
import QuickActionMenu from "./QuickActionMenu";

interface ResidentTableProps {
  residents: Resident[];
  isLoading: boolean;
  onAction: (action: string, resident: Resident) => void;
  onSort?: (field: string) => void;
  sortField?: string;
  sortOrder?: "asc" | "desc";
}

export default function ResidentTable({
  residents,
  isLoading,
  onAction,
  onSort,
  sortField = "name",
  sortOrder = "asc",
}: ResidentTableProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Format date helper: "15 Jan 2024"
  const formatDate = (dateStr: string) => {
    if (!dateStr) return "-";
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    const day = date.getDate();
    const months = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun", 
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    ];
    const month = months[date.getMonth()];
    const year = date.getFullYear();
    return `${day} ${month} ${year}`;
  };

  // Duration calculator: "16 months"
  const getDuration = (dateStr: string) => {
    if (!dateStr) return "";
    const checkIn = new Date(dateStr);
    const today = new Date("2026-05-20"); // Fixed current mock time
    if (isNaN(checkIn.getTime())) return "";

    let months = (today.getFullYear() - checkIn.getFullYear()) * 12 + (today.getMonth() - checkIn.getMonth());
    if (today.getDate() < checkIn.getDate()) months--;
    
    if (months <= 0) {
      const days = Math.floor((today.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24));
      if (days <= 0) return "Today";
      return `${days} ${days === 1 ? "day" : "days"}`;
    }
    
    const years = Math.floor(months / 12);
    const remainingMonths = months % 12;
    
    if (years > 0) {
      return `${years} ${years === 1 ? "yr" : "yrs"} ${remainingMonths} ${remainingMonths === 1 ? "mo" : "mos"}`;
    }
    return `${months} ${months === 1 ? "month" : "months"}`;
  };

  // Indian Rupee currency formatter
  const formatRent = (amount: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0
    }).format(amount);
  };

  // Get name initials helper
  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .substring(0, 2)
      .toUpperCase();
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(residents.map((r) => r.user.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectRow = (e: React.ChangeEvent<HTMLInputElement>, id: string) => {
    if (e.target.checked) {
      setSelectedIds([...selectedIds, id]);
    } else {
      setSelectedIds(selectedIds.filter((rowId) => rowId !== id));
    }
  };

  const handleSortClick = (field: string) => {
    if (onSort) onSort(field);
  };

  const renderSortIcon = (field: string) => {
    if (sortField !== field) {
      return (
        <span className="opacity-0 group-hover:opacity-100 transition-opacity ml-1.5 inline-block">
          <ChevronUp size={14} className="text-[#9CA3AF]" />
        </span>
      );
    }
    return sortOrder === "asc" ? (
      <ChevronUp size={14} className="text-[#4F7CFF] ml-1.5 inline-block shrink-0" />
    ) : (
      <ChevronDown size={14} className="text-[#4F7CFF] ml-1.5 inline-block shrink-0" />
    );
  };

  return (
    <div className="w-full bg-white rounded-[16px] shadow-[0_1px_4px_rgba(0,0,0,0.07)] overflow-hidden flex flex-col relative select-none">
      {/* Scrollable table container */}
      <div className="overflow-x-auto min-h-[300px]">
        <table className="w-full border-collapse text-left">
          {/* STICKY HEADER */}
          <thead>
            <tr className="bg-[#F8F9FC] border-b-2 border-[#E5E7EB] h-12">
              <th className="w-10 px-4 text-center">
                <input
                  type="checkbox"
                  checked={residents.length > 0 && selectedIds.length === residents.length}
                  onChange={handleSelectAll}
                  className="w-4 h-4 rounded border-[#E5E7EB] text-[#4F7CFF] focus:ring-[#4F7CFF] cursor-pointer"
                />
              </th>
              
              {/* Resident Column */}
              <th 
                onClick={() => handleSortClick("name")}
                className="px-6 text-[12px] text-[#6B7280] font-bold uppercase tracking-wider group cursor-pointer"
              >
                <div className="flex items-center">
                  <span>Resident</span>
                  {renderSortIcon("name")}
                </div>
              </th>

              {/* Room Column */}
              <th 
                onClick={() => handleSortClick("room")}
                className="px-4 w-[120px] text-[12px] text-[#6B7280] font-bold uppercase tracking-wider group cursor-pointer"
              >
                <div className="flex items-center">
                  <span>Room</span>
                  {renderSortIcon("room")}
                </div>
              </th>

              {/* Check-in Column */}
              <th 
                onClick={() => handleSortClick("check_in")}
                className="px-4 w-[140px] text-[12px] text-[#6B7280] font-bold uppercase tracking-wider group cursor-pointer"
              >
                <div className="flex items-center">
                  <span>Check-in</span>
                  {renderSortIcon("check_in")}
                </div>
              </th>

              {/* Rent Column */}
              <th 
                onClick={() => handleSortClick("rent")}
                className="px-4 w-[140px] text-[12px] text-[#6B7280] font-bold uppercase tracking-wider group cursor-pointer"
              >
                <div className="flex items-center">
                  <span>Rent</span>
                  {renderSortIcon("rent")}
                </div>
              </th>

              {/* Meals Column */}
              <th className="px-4 w-[120px] text-[12px] text-[#6B7280] font-bold uppercase tracking-wider">
                Meals
              </th>

              {/* Status Column */}
              <th className="px-4 w-[140px] text-[12px] text-[#6B7280] font-bold uppercase tracking-wider">
                Status
              </th>

              {/* Documents Column */}
              <th className="px-4 w-[120px] text-[12px] text-[#6B7280] font-bold uppercase tracking-wider">
                Documents
              </th>

              {/* Actions Column */}
              <th className="px-4 w-[60px] text-center text-[12px] text-[#6B7280] font-bold uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>

          {/* TABLE BODY */}
          <tbody className="divide-y divide-[#E5E7EB]">
            {/* LOADING STATE */}
            {isLoading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx} className="h-16 odd:bg-white even:bg-[#F8F9FC] animate-pulse">
                  <td className="px-4 text-center">
                    <div className="w-4 h-4 bg-gray-200 rounded mx-auto" />
                  </td>
                  <td className="px-6 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-gray-200 rounded-full shrink-0" />
                      <div className="space-y-1.5 w-full">
                        <div className="h-3.5 bg-gray-200 rounded w-1/3" />
                        <div className="h-2.5 bg-gray-200 rounded w-1/2" />
                      </div>
                    </div>
                  </td>
                  <td className="px-4"><div className="h-4 bg-gray-200 rounded w-16" /></td>
                  <td className="px-4"><div className="h-4 bg-gray-200 rounded w-20" /></td>
                  <td className="px-4"><div className="h-4 bg-gray-200 rounded w-16" /></td>
                  <td className="px-4"><div className="h-4 bg-gray-200 rounded w-12" /></td>
                  <td className="px-4"><div className="h-6 bg-gray-200 rounded-[50px] w-20" /></td>
                  <td className="px-4"><div className="h-4 bg-gray-200 rounded w-16" /></td>
                  <td className="px-4"><div className="w-6 h-6 bg-gray-200 rounded-full mx-auto" /></td>
                </tr>
              ))
            ) : residents.length === 0 ? (
              /* EMPTY STATE */
              <tr>
                <td colSpan={9} className="text-center py-20 px-6">
                  <div className="flex flex-col items-center justify-center space-y-3">
                    <Users size={48} className="text-[#E5E7EB]" />
                    <h3 className="text-base font-bold text-[#1A1D23]">No residents found</h3>
                    <p className="text-[13px] text-[#9CA3AF] max-w-[320px]">
                      Try adjusting your search or filter values to locate active profiles.
                    </p>
                    <button
                      onClick={() => onAction("add_first", {} as Resident)}
                      className="mt-2 bg-[#FF8C42] hover:bg-[#e67e3a] text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-sm hover:translate-y-[-1px] transition-all"
                    >
                      Add First Resident
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              /* DATA ROWS */
              residents.map((resident, idx) => {
                const isSelected = selectedIds.includes(resident.user.id);
                const initials = getInitials(resident.user.name);
                const optedMeals = [];
                if (resident.profile.breakfast_opted) optedMeals.push("Breakfast");
                if (resident.profile.lunch_opted) optedMeals.push("Lunch");
                if (resident.profile.dinner_opted) optedMeals.push("Dinner");
                
                // Simulated documents verification tracking
                const docCount = 3; 
                const unverifiedCount = idx % 2 === 0 ? 1 : 0; // Simulated pending doc count

                return (
                  <tr 
                    key={resident.user.id}
                    className={`h-16 transition-colors duration-100 border-b border-[#E5E7EB]/60 ${
                      isSelected 
                        ? "bg-[#EEF3FF]" 
                        : idx % 2 === 0 
                          ? "bg-white hover:bg-[#EEF3FF]/30" 
                          : "bg-[#F8F9FC] hover:bg-[#EEF3FF]/30"
                    }`}
                  >
                    {/* Checkbox */}
                    <td className="px-4 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={(e) => handleSelectRow(e, resident.user.id)}
                        className="w-4 h-4 rounded border-[#E5E7EB] text-[#4F7CFF] focus:ring-[#4F7CFF] cursor-pointer"
                      />
                    </td>

                    {/* Resident */}
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3">
                        {/* Avatar */}
                        <div className="w-11 h-11 rounded-full bg-[#EEF3FF] text-[#4F7CFF] border border-[#4F7CFF]/15 flex items-center justify-center font-bold text-[14px] shrink-0 overflow-hidden shadow-sm">
                          {resident.user.profile_photo ? (
                            <img src={resident.user.profile_photo} alt={resident.user.name} className="w-full h-full object-cover" />
                          ) : (
                            initials
                          )}
                        </div>
                        {/* Details */}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="block text-[13px] font-bold text-[#1A1D23] hover:text-[#4F7CFF] transition-colors truncate">
                              {resident.user.name}
                            </span>
                            {resident.profile.meal_otp && (
                              <span className="bg-[#FFF8ED] text-[#FF8C42] border border-[#FFB800]/20 px-1.5 py-0.5 rounded text-[8px] font-bold font-mono tracking-wider leading-none shrink-0" title="Permanent Dining OTP">
                                OTP: {resident.profile.meal_otp}
                              </span>
                            )}
                          </div>
                          <span className="block text-[11px] text-[#9CA3AF] truncate mt-0.5">
                            {resident.user.email || resident.user.phone}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Room */}
                    <td className="px-4">
                      <div>
                        <span 
                          className="inline-block bg-[#F8F9FC] border border-[#E5E7EB] rounded-lg px-2 py-0.5 text-xs font-semibold text-[#1A1D23]"
                        >
                          Rm {resident.room.room_number || "N/A"}
                        </span>
                        <span className="block text-[10px] text-[#9CA3AF] mt-0.5">
                          Floor {resident.room.floor || 1}
                        </span>
                      </div>
                    </td>

                    {/* Check-in */}
                    <td className="px-4">
                      <div>
                        <span className="block text-[13px] text-[#1A1D23] font-medium">
                          {formatDate(resident.profile.check_in_date)}
                        </span>
                        <span className="block text-[10px] text-[#9CA3AF] mt-0.5">
                          {getDuration(resident.profile.check_in_date)}
                        </span>
                      </div>
                    </td>

                    {/* Rent */}
                    <td className="px-4">
                      <div>
                        <span className="block text-[13px] font-bold text-[#1A1D23]">
                          {formatRent(resident.profile.monthly_rent)}
                        </span>
                        <span className="block text-[10px] text-[#9CA3AF] mt-0.5">
                          Due: {resident.profile.rent_due_date || 5}th
                        </span>
                      </div>
                    </td>

                    {/* Meals */}
                    <td className="px-4">
                      <div className="flex items-center gap-1">
                        {/* Breakfast Dot */}
                        <span 
                          className={`w-2 h-2 rounded-full relative group shrink-0 ${
                            resident.profile.breakfast_opted ? "bg-[#34C759]" : "bg-[#D1D5DB]"
                          }`}
                          title={`Breakfast: ${resident.profile.breakfast_opted ? "Opted" : "Not Opted"}`}
                        />
                        {/* Lunch Dot */}
                        <span 
                          className={`w-2 h-2 rounded-full relative group shrink-0 ${
                            resident.profile.lunch_opted ? "bg-[#34C759]" : "bg-[#D1D5DB]"
                          }`}
                          title={`Lunch: ${resident.profile.lunch_opted ? "Opted" : "Not Opted"}`}
                        />
                        {/* Dinner Dot */}
                        <span 
                          className={`w-2 h-2 rounded-full relative group shrink-0 ${
                            resident.profile.dinner_opted ? "bg-[#34C759]" : "bg-[#D1D5DB]"
                          }`}
                          title={`Dinner: ${resident.profile.dinner_opted ? "Opted" : "Not Opted"}`}
                        />
                      </div>
                    </td>

                    {/* Status */}
                    <td className="px-4">
                      <ResidentStatusBadge status={resident.profile.status} />
                    </td>

                    {/* Documents */}
                    <td className="px-4">
                      <div>
                        <span className="inline-block bg-[#EEF3FF] text-[#4F7CFF] px-2 py-0.5 rounded text-[11px] font-semibold leading-none">
                          {docCount} docs
                        </span>
                        {unverifiedCount > 0 && (
                          <span className="block text-[10px] font-semibold text-[#FFB800] mt-0.5 leading-none">
                            {unverifiedCount} pending
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Actions dropdown */}
                    <td className="px-4 text-center">
                      <QuickActionMenu resident={resident} onAction={onAction} />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* BULK ACTIONS BAR */}
      {selectedIds.length > 0 && (
        <div 
          className="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-white border border-[#E5E7EB] rounded-[50px] shadow-[0_10px_25px_rgba(0,0,0,0.15)] flex items-center gap-6 px-6 py-3.5 z-40 select-none animate-slideUp font-medium text-xs"
        >
          <span className="text-[13px] font-bold text-[#1A1D23]">
            {selectedIds.length} {selectedIds.length === 1 ? "resident" : "residents"} selected
          </span>
          
          <div className="flex items-center gap-2">
            <button 
              onClick={() => onAction("bulk_reminder", selectedIds as any)}
              className="flex items-center gap-1.5 bg-[#EEF3FF] hover:bg-[#4F7CFF]/15 text-[#4F7CFF] px-3.5 py-2 rounded-full font-semibold transition-all shrink-0 active:scale-[0.98]"
            >
              <Bell size={14} />
              <span>Send Reminder</span>
            </button>
            <button 
              onClick={() => onAction("bulk_export", selectedIds as any)}
              className="flex items-center gap-1.5 bg-[#F3F4F6] hover:bg-gray-200 text-[#6B7280] px-3.5 py-2 rounded-full font-semibold transition-all shrink-0 active:scale-[0.98]"
            >
              <Download size={14} />
              <span>Export</span>
            </button>
            <button 
              onClick={() => onAction("bulk_delete", selectedIds as any)}
              className="flex items-center gap-1.5 bg-[#FFF1F0] hover:bg-[#FF3B30]/15 text-[#FF3B30] px-3.5 py-2 rounded-full font-semibold transition-all shrink-0 active:scale-[0.98]"
            >
              <Trash2 size={14} />
              <span>Delete</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
