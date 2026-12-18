import React from "react";
import { Resident } from "../../types";
import ResidentStatusBadge from "./ResidentStatusBadge";
import { Mail, Phone, Calendar, Shield, IndianRupee, MapPin } from "lucide-react";

interface ResidentProfileCardProps {
  resident: Resident;
}

export default function ResidentProfileCard({ resident }: ResidentProfileCardProps) {
  const { user, profile, room } = resident;

  // Initials
  const initials = user.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase();

  // Stay duration calculation
  const getStayDuration = (startDateStr: string) => {
    const start = new Date(startDateStr);
    const end = new Date("2026-05-20"); // mock current date
    const months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
    return `${months} mos`;
  };

  return (
    <div className="bg-white rounded-2xl border border-border p-6 shadow-sm flex flex-col md:flex-row gap-6 items-start md:items-center justify-between text-left">
      <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center">
        {/* Profile Photo or Initials Avatar */}
        {user.profile_photo ? (
          <img 
            src={user.profile_photo} 
            alt={user.name}
            className="w-20 h-20 rounded-2xl object-cover shrink-0 border border-border shadow-sm"
          />
        ) : (
          <div className="w-20 h-20 rounded-2xl bg-[#FFF9F3] text-[#FF6B00] font-extrabold text-2xl flex items-center justify-center border border-[#FF6B00]/10 shrink-0">
            {initials}
          </div>
        )}

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-extrabold text-textPrimary tracking-tight">{user.name}</h2>
            <ResidentStatusBadge status={profile.status} />
          </div>
          
          <p className="text-xs text-textSecondary font-semibold tracking-wide flex items-center gap-1.5">
            <span className="bg-[#FFF9F3] text-[#FF6B00] px-2.5 py-0.5 rounded-full text-[10px]">
              Room {room.room_number} • Bed {profile.bed_number}
            </span>
            <span className="text-textMuted">•</span>
            <span className="capitalize">{room.room_type} Room</span>
          </p>

          <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1.5 text-xs text-textSecondary">
            <a href={`mailto:${user.email}`} className="flex items-center gap-1.5 hover:text-[#FF6B00] transition-colors">
              <Mail size={14} className="text-textMuted" />
              <span>{user.email}</span>
            </a>
            <a href={`tel:${user.phone}`} className="flex items-center gap-1.5 hover:text-[#FF6B00] transition-colors">
              <Phone size={14} className="text-textMuted" />
              <span>{user.phone}</span>
            </a>
          </div>
        </div>
      </div>

      {/* Stats Quick Badges */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 w-full md:w-auto border-t md:border-t-0 border-border pt-4 md:pt-0 shrink-0">
        <div className="bg-[#FFFDFB] border border-border p-3.5 rounded-xl text-center md:text-left min-w-[120px]">
          <span className="text-[10px] text-textSecondary uppercase font-bold tracking-wider block mb-1">
            Stay Duration
          </span>
          <span className="text-sm font-extrabold text-textPrimary flex items-center justify-center md:justify-start gap-1">
            <Calendar size={14} className="text-[#FF6B00]" />
            {getStayDuration(profile.check_in_date)}
          </span>
        </div>

        <div className="bg-[#FFFDFB] border border-border p-3.5 rounded-xl text-center md:text-left min-w-[120px]">
          <span className="text-[10px] text-textSecondary uppercase font-bold tracking-wider block mb-1">
            Monthly Rent
          </span>
          <span className="text-sm font-extrabold text-textPrimary flex items-center justify-center md:justify-start gap-0.5">
            <IndianRupee size={14} className="text-[#16A34A]" />
            {profile.monthly_rent.toLocaleString("en-IN")}
          </span>
        </div>

        <div className="bg-[#FFF6E0] border border-[#D97706]/25 p-3.5 rounded-xl text-center md:text-left min-w-[120px] col-span-2 sm:col-span-1">
          <span className="text-[10px] text-[#FF8433] uppercase font-bold tracking-wider block mb-1">
            Permanent Food OTP
          </span>
          <span className="text-sm font-black text-[#FF8433] flex items-center justify-center md:justify-start gap-1 font-mono tracking-[4px]">
            {profile.meal_otp || "—"}
          </span>
        </div>
      </div>
    </div>
  );
}
