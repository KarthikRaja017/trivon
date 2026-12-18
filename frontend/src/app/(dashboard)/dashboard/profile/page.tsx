"use client";

import React, { useState, useRef } from "react";
import { useAuthStore } from "../../../../store/authStore";
import { useResidentById } from "../../../../hooks/residents/useResidentById";
import LoadingSpinner from "../../../../components/ui/LoadingSpinner";
import api from "../../../../lib/axios";
import {
  User,
  Mail,
  Phone,
  Building,
  ShieldCheck,
  Camera,
  Loader2,
} from "lucide-react";

export default function ProfilePage() {
  const { user, updateUser } = useAuthStore();
  const isResident = user?.role === "resident";
  
  const { data: residentData, isLoading: isResidentLoading } = useResidentById(
    isResident ? (user?.id || "") : ""
  );

  const [photoUrl, setPhotoUrl] = useState<string | null>(user?.profile_photo || null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // Create optimistic local preview
    const preview = URL.createObjectURL(file);
    setPhotoUrl(preview);
    setIsUploading(true);
    
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await api.post("/auth/me/photo", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const url = res.data?.data?.profile_photo;
      if (url) {
        setPhotoUrl(url);
        if (user) updateUser({ ...user, profile_photo: url });
      }
    } catch (err) {
      console.error("Photo upload failed", err);
      setPhotoUrl(user?.profile_photo || null);
      alert("Failed to upload profile picture.");
    } finally {
      setIsUploading(false);
    }
  };

  if (isResidentLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-2">
        <LoadingSpinner size="lg" />
        <span className="text-xs font-bold text-textSecondary uppercase tracking-widest animate-pulse">
          Loading Profile Details...
        </span>
      </div>
    );
  }

  if (!isResident) {
    return (
      <div className="space-y-6 select-none pb-8 text-left animate-fadeIn">
        <div>
          <h1 className="text-2xl font-black text-textPrimary tracking-tight flex items-center gap-2">
            <User size={22} className="text-primary stroke-[2.5]" />
            Profile Details
          </h1>
          <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-1">
            General account profile details
          </p>
        </div>

        <div className="bg-white rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)] p-6 max-w-md space-y-4">
          <div className="relative group shrink-0 w-20 h-20 mx-auto">
            <div className="w-20 h-20 rounded-full border border-primary/20 bg-primary/10 flex items-center justify-center overflow-hidden shadow-sm">
              {photoUrl ? (
                <img src={photoUrl} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <span className="text-2xl font-bold text-primary">
                  {(user?.name || "OW").substring(0, 2).toUpperCase()}
                </span>
              )}
              {isUploading && (
                <div className="absolute inset-0 bg-black/45 flex items-center justify-center rounded-full">
                  <Loader2 size={16} className="animate-spin text-white" />
                </div>
              )}
            </div>
            <label className="absolute inset-0 bg-black/45 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity rounded-full cursor-pointer">
              <Camera size={16} />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handlePhotoChange}
              />
            </label>
          </div>
          <div className="text-center">
            <h3 className="font-extrabold text-base text-textPrimary">{user?.name}</h3>
            <span className="inline-block text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-1 bg-purple-50 text-purple-600 rounded-full mt-1 border border-purple-100">
              {user?.role?.toUpperCase()} MEMBER
            </span>
          </div>
          
          <div className="pt-4 border-t border-border/60 space-y-3">
            <div className="flex items-center gap-2.5 text-xs font-semibold text-textSecondary">
              <Mail size={14} className="text-textMuted" />
              <span>{user?.email}</span>
            </div>
            <div className="flex items-center gap-2.5 text-xs font-semibold text-textSecondary">
              <Phone size={14} className="text-textMuted" />
              <span>{user?.phone}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const profile = residentData?.profile;
  const room = residentData?.room;

  return (
    <div className="space-y-6 select-none pb-8 text-left animate-fadeIn">
      <div>
        <h1 className="text-2xl font-black text-textPrimary tracking-tight flex items-center gap-2">
          <User size={22} className="text-primary stroke-[2.5]" />
          My Profile
        </h1>
        <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-1">
          Personal registration information and checked-in PG details
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Column 1: Basic Card Profile Info */}
        <div className="md:col-span-1 space-y-6">
          <div className="bg-white rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)] p-6 text-center space-y-4">
            {/* Interactive Photo Uploader */}
            <div className="relative group shrink-0 w-24 h-24 mx-auto">
              <div className="w-24 h-24 rounded-full border-2 border-border bg-[#EEF3FF] flex items-center justify-center overflow-hidden shadow-sm">
                {photoUrl ? (
                  <img src={photoUrl} alt="Resident Avatar" className="w-full h-full object-cover animate-fadeIn" />
                ) : (
                  <span className="text-3xl font-black text-primary">
                    {(user?.name || "R").substring(0, 2).toUpperCase()}
                  </span>
                )}
                {isUploading && (
                  <div className="absolute inset-0 bg-black/45 flex items-center justify-center rounded-full">
                    <Loader2 size={20} className="animate-spin text-white" />
                  </div>
                )}
              </div>
              <label className="absolute inset-0 bg-black/45 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity rounded-full cursor-pointer">
                <Camera size={20} />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePhotoChange}
                />
              </label>
            </div>
            
            <div>
              <h3 className="font-extrabold text-base text-textPrimary">{user?.name}</h3>
              <span className="inline-block text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-1 bg-[#EEF3FF] text-primary rounded-full mt-1 border border-primary/10">
                Resident Member
              </span>
            </div>
            
            <div className="pt-4 border-t border-border/60 text-left space-y-3.5">
              <div className="flex items-center gap-2.5 text-xs font-semibold text-textSecondary">
                <Mail size={14} className="text-textMuted" />
                <span>{user?.email}</span>
              </div>
              <div className="flex items-center gap-2.5 text-xs font-semibold text-textSecondary">
                <Phone size={14} className="text-textMuted" />
                <span>{user?.phone}</span>
              </div>
            </div>
          </div>

          {/* Check-in Details card */}
          <div className="bg-white rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)] p-5 space-y-3">
            <span className="block text-[10px] text-textMuted font-bold uppercase tracking-widest">
              Check-in Records
            </span>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between font-semibold">
                <span className="text-textMuted">Check-in Date</span>
                <span className="text-textPrimary">{profile?.check_in_date ? new Date(profile.check_in_date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—"}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span className="text-textMuted">Notice Period</span>
                <span className="text-textPrimary">{profile?.notice_period_days || 30} Days</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span className="text-textMuted">Purpose of Stay</span>
                <span className="text-textPrimary capitalize">{profile?.purpose_of_stay || "Student"}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span className="text-textMuted">Organisation</span>
                <span className="text-textPrimary truncate max-w-[120px]">{profile?.company_or_college || "—"}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Column 2: Detailed Tabs */}
        <div className="md:col-span-2 space-y-6">
          {/* Room & Room Type information */}
          <div className="bg-white rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)] p-6 space-y-4">
            <h4 className="font-extrabold text-sm text-textPrimary uppercase tracking-wider flex items-center gap-1.5">
              🏠 My Room Allocation
            </h4>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="p-3 bg-[#F8F9FC] rounded-xl border border-border/60">
                <span className="block text-[9px] text-textMuted font-bold uppercase tracking-widest">Room Number</span>
                <p className="font-bold text-textPrimary text-sm mt-0.5">Room {room?.room_number || "—"}</p>
              </div>
              <div className="p-3 bg-[#F8F9FC] rounded-xl border border-border/60">
                <span className="block text-[9px] text-textMuted font-bold uppercase tracking-widest">Floor Level</span>
                <p className="font-bold text-textPrimary text-sm mt-0.5">{room?.floor || 0}th Floor</p>
              </div>
              <div className="p-3 bg-[#F8F9FC] rounded-xl border border-border/60">
                <span className="block text-[9px] text-textMuted font-bold uppercase tracking-widest">Bed Allocation</span>
                <p className="font-bold text-textPrimary text-sm mt-0.5">Bed {profile?.bed_number || "—"}</p>
              </div>
              <div className="p-3 bg-[#F8F9FC] rounded-xl border border-border/60">
                <span className="block text-[9px] text-textMuted font-bold uppercase tracking-widest">Room Sharing</span>
                <p className="font-bold text-textPrimary text-sm mt-0.5 capitalize">{room?.room_type || "—"} Occupancy</p>
              </div>
            </div>
          </div>

          {/* Verification Documents & Address info */}
          <div className="bg-white rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)] p-6 space-y-4">
            <h4 className="font-extrabold text-sm text-textPrimary uppercase tracking-wider flex items-center gap-1.5">
              🪪 Identity Verification details
            </h4>

            <div className="space-y-4 text-xs font-semibold">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="block text-[9px] text-textMuted font-extrabold uppercase tracking-widest mb-1">ID Document Type</span>
                  <p className="text-textSecondary capitalize">{profile?.id_proof_type || "Aadhar Card"}</p>
                </div>
                <div>
                  <span className="block text-[9px] text-textMuted font-extrabold uppercase tracking-widest mb-1">Document Number</span>
                  <p className="text-textSecondary font-mono">{profile?.id_proof_number || "—"}</p>
                </div>
              </div>

              <div className="pt-2 border-t border-border/50">
                <span className="block text-[9px] text-textMuted font-extrabold uppercase tracking-widest mb-1">Permanent Address</span>
                <p className="text-textSecondary leading-relaxed">{profile?.permanent_address || "—"}</p>
                <p className="text-textSecondary mt-0.5">{profile?.city_of_origin}, {profile?.state_of_origin}</p>
              </div>
            </div>
          </div>

          {/* Emergency Contacts */}
          <div className="bg-white rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)] p-6 space-y-4">
            <h4 className="font-extrabold text-sm text-textPrimary uppercase tracking-wider flex items-center gap-1.5">
              🚨 Emergency Contact
            </h4>

            <div className="grid grid-cols-3 gap-4 text-xs font-semibold">
              <div>
                <span className="block text-[9px] text-textMuted font-extrabold uppercase tracking-widest mb-1">Contact Name</span>
                <p className="text-textSecondary">{profile?.emergency_contact_name || "—"}</p>
              </div>
              <div>
                <span className="block text-[9px] text-textMuted font-extrabold uppercase tracking-widest mb-1">Relationship</span>
                <p className="text-textSecondary capitalize">{profile?.emergency_contact_relation || "Parent"}</p>
              </div>
              <div>
                <span className="block text-[9px] text-textMuted font-extrabold uppercase tracking-widest mb-1">Phone Number</span>
                <p className="text-textSecondary font-mono">{profile?.emergency_contact_phone || "—"}</p>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
