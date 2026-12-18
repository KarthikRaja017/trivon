import React, { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { 
  MapPin, 
  Calendar, 
  IndianRupee, 
  ChevronDown,
  Eye,
  Edit,
  UtensilsCrossed,
  Bell,
  LogOut,
  Trash2
} from "lucide-react";
import { Resident } from "../../types";
import ResidentStatusBadge from "./ResidentStatusBadge";

interface ResidentCardProps {
  resident: Resident;
  onAction: (action: string, resident: Resident) => void;
}

export default function ResidentCard({ resident, onAction }: ResidentCardProps) {
  const router = useRouter();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu on click outside
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    if (isMenuOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [isMenuOpen]);

  // Date formatter: "15 Jan 2024"
  const formatDate = (dateStr: string) => {
    if (!dateStr) return "-";
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    const day = date.getDate();
    const months = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun", 
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    ];
    return `${day} ${months[date.getMonth()]} ${date.getFullYear()}`;
  };

  // Indian Rupee rent formatter
  const formatRent = (amount: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0
    }).format(amount);
  };

  // Duration in months
  const getDuration = (dateStr: string) => {
    if (!dateStr) return "";
    const checkIn = new Date(dateStr);
    const today = new Date("2026-05-20"); // Fixed mock time
    if (isNaN(checkIn.getTime())) return "";

    let months = (today.getFullYear() - checkIn.getFullYear()) * 12 + (today.getMonth() - checkIn.getMonth());
    if (today.getDate() < checkIn.getDate()) months--;
    
    if (months <= 0) {
      const days = Math.floor((today.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24));
      if (days <= 0) return "today";
      return `${days} ${days === 1 ? "day" : "days"}`;
    }
    return `${months} ${months === 1 ? "month" : "months"}`;
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .substring(0, 2)
      .toUpperCase();
  };

  const handleMenuClick = (e: React.MouseEvent, action: string) => {
    e.preventDefault();
    e.stopPropagation();
    setIsMenuOpen(false);

    if (action === "view") {
      router.push(`/dashboard/residents/${resident.user.id}`);
    } else if (action === "edit") {
      router.push(`/dashboard/residents/${resident.user.id}/edit`);
    } else {
      onAction(action, resident);
    }
  };

  const status = resident.profile.status;

  return (
    <div className="bg-white rounded-[16px] p-5 shadow-[0_1px_4px_rgba(0,0,0,0.07)] border border-[#E5E7EB]/40 flex flex-col justify-between hover:shadow-[0_4px_12px_rgba(0,0,0,0.08)] transition-all duration-200 select-none relative group">
      {/* TOP HEADER SECTION */}
      <div>
        <div className="flex justify-between items-start">
          {/* Avatar Circle */}
          <div className="w-16 h-16 rounded-full bg-[#EEF3FF] text-[#4F7CFF] border border-[#4F7CFF]/15 flex items-center justify-center font-bold text-[18px] shrink-0 overflow-hidden">
            {resident.user.profile_photo ? (
              <img src={resident.user.profile_photo} alt={resident.user.name} className="w-full h-full object-cover" />
            ) : (
              getInitials(resident.user.name)
            )}
          </div>
          {/* Status Badge */}
          <ResidentStatusBadge status={resident.profile.status} />
        </div>

        {/* Name & Occupation info */}
        <div className="mt-3.5">
          <h4 className="text-[15px] font-bold text-[#1A1D23] hover:text-[#4F7CFF] transition-colors truncate">
            {resident.user.name}
          </h4>
          <p className="text-[12px] text-[#6B7280] font-medium truncate mt-0.5">
            {resident.profile.purpose_of_stay}
            {resident.profile.company_or_college && ` · ${resident.profile.company_or_college}`}
          </p>
        </div>

        {/* MIDDLE SECTION - divider above */}
        <div className="border-t border-[#E5E7EB]/50 my-3.5 pt-3.5 space-y-2.5">
          {/* Room info */}
          <div className="flex items-center gap-2.5 text-[13px] text-[#6B7280] font-medium">
            <MapPin size={16} className="text-[#9CA3AF] shrink-0" />
            <span>
              Room {resident.room.room_number || "N/A"}, Floor {resident.room.floor || 1}
            </span>
          </div>

          {/* Stay Date & Length */}
          <div className="flex items-center gap-2.5 text-[13px] text-[#6B7280] font-medium">
            <Calendar size={16} className="text-[#9CA3AF] shrink-0" />
            <span>
              Since {formatDate(resident.profile.check_in_date)} ({getDuration(resident.profile.check_in_date)})
            </span>
          </div>

          {/* Monthly Rent */}
          <div className="flex items-center gap-2.5 text-[13px] text-[#6B7280] font-medium">
            <IndianRupee size={16} className="text-[#9CA3AF] shrink-0" />
            <span>{formatRent(resident.profile.monthly_rent)} / month</span>
          </div>
        </div>

        {/* MEALS CHIPS & OTP */}
        <div className="flex items-center justify-between pt-1 pb-4">
          <div className="flex items-center gap-1.5">
            {/* Breakfast chip */}
            <span 
              className={`px-2.5 py-1 rounded text-[11px] font-bold tracking-wider leading-none transition-colors border select-none ${
                resident.profile.breakfast_opted 
                  ? "bg-[#EDFDF3] text-[#34C759] border-[#34C759]/25" 
                  : "bg-[#F3F4F6] text-[#9CA3AF] border-transparent"
              }`}
              title="Breakfast"
            >
              B
            </span>
            {/* Lunch chip */}
            <span 
              className={`px-2.5 py-1 rounded text-[11px] font-bold tracking-wider leading-none transition-colors border select-none ${
                resident.profile.lunch_opted 
                  ? "bg-[#EDFDF3] text-[#34C759] border-[#34C759]/25" 
                  : "bg-[#F3F4F6] text-[#9CA3AF] border-transparent"
              }`}
              title="Lunch"
            >
              L
            </span>
            {/* Dinner chip */}
            <span 
              className={`px-2.5 py-1 rounded text-[11px] font-bold tracking-wider leading-none transition-colors border select-none ${
                resident.profile.dinner_opted 
                  ? "bg-[#EDFDF3] text-[#34C759] border-[#34C759]/25" 
                  : "bg-[#F3F4F6] text-[#9CA3AF] border-transparent"
              }`}
              title="Dinner"
            >
              D
            </span>
          </div>
          {resident.profile.meal_otp && (
            <span className="bg-[#FFF8ED] text-[#FF8C42] border border-[#FFB800]/20 px-2 py-1 rounded text-[9px] font-black font-mono tracking-wider leading-none shrink-0" title="Permanent Dining OTP">
              OTP: {resident.profile.meal_otp}
            </span>
          )}
        </div>
      </div>

      {/* BOTTOM BUTTONS SECTION - divider above */}
      <div className="border-t border-[#E5E7EB]/50 pt-3.5 flex items-center gap-2 relative" ref={menuRef}>
        {/* View Profile Button */}
        <button
          onClick={(e) => handleMenuClick(e, "view")}
          className="flex-1 border-2 border-[#4F7CFF] text-[#4F7CFF] hover:bg-[#4F7CFF]/5 rounded-xl py-2 px-3 text-[13px] font-bold transition-all text-center select-none active:scale-[0.98] outline-none"
        >
          View Profile
        </button>

        {/* Quick Action Button */}
        <button
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className="flex-1 bg-[#FF8C42] hover:bg-[#e67e3a] text-white rounded-xl py-2.5 px-3 text-[13px] font-bold transition-all flex items-center justify-center gap-1.5 select-none active:scale-[0.98] outline-none shadow-sm"
        >
          <span>Quick Action</span>
          <ChevronDown size={14} className={`transition-transform duration-200 ${isMenuOpen ? "rotate-180" : ""}`} />
        </button>

        {/* Quick Action Dropdown Overlay */}
        {isMenuOpen && (
          <div className="absolute right-0 bottom-full mb-2 w-full sm:w-[190px] bg-white border border-[#E5E7EB] rounded-xl shadow-lg z-50 py-1.5 animate-fadeIn">
            {/* Edit details */}
            <button
              onClick={(e) => handleMenuClick(e, "edit")}
              className="flex items-center gap-2.5 w-full text-left px-4 py-2 text-[13px] text-[#1A1D23] hover:bg-[#F8F9FC] transition-colors"
            >
              <Edit size={14} className="text-[#6B7280]" />
              <span>Edit Details</span>
            </button>
            {/* Manage meals */}
            <button
              onClick={(e) => handleMenuClick(e, "meals")}
              className="flex items-center gap-2.5 w-full text-left px-4 py-2 text-[13px] text-[#1A1D23] hover:bg-[#F8F9FC] transition-colors"
            >
              <UtensilsCrossed size={14} className="text-[#6B7280]" />
              <span>Manage Meals</span>
            </button>
            {/* Record payments */}
            <button
              onClick={(e) => handleMenuClick(e, "payment")}
              className="flex items-center gap-2.5 w-full text-left px-4 py-2 text-[13px] text-[#1A1D23] hover:bg-[#F8F9FC] transition-colors"
            >
              <IndianRupee size={14} className="text-[#6B7280]" />
              <span>Record Payment</span>
            </button>
            {/* Give Notice */}
            {status !== "notice_period" && (
              <button
                onClick={(e) => handleMenuClick(e, "notice")}
                className="flex items-center gap-2.5 w-full text-left px-4 py-2 text-[13px] text-[#1A1D23] hover:bg-[#F8F9FC] transition-colors"
              >
                <Bell size={14} className="text-[#6B7280]" />
                <span>Give Notice</span>
              </button>
            )}
            {/* Check Out */}
            {status !== "checked_out" && (
              <button
                onClick={(e) => handleMenuClick(e, "checkout")}
                className="flex items-center gap-2.5 w-full text-left px-4 py-2 text-[13px] text-[#FF3B30] hover:bg-[#FFF1F0] transition-colors font-medium border-t border-[#E5E7EB]/50"
              >
                <LogOut size={14} className="text-[#FF3B30]" />
                <span>Check Out</span>
              </button>
            )}
            {/* Hard Delete */}
            <button
              onClick={(e) => handleMenuClick(e, "delete")}
              className="flex items-center gap-2.5 w-full text-left px-4 py-2 text-[13px] text-[#FF3B30] hover:bg-[#FF3B30]/10 transition-colors font-bold border-t border-[#E5E7EB]/50"
            >
              <Trash2 size={14} className="text-[#FF3B30]" />
              <span>Delete Permanently</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
