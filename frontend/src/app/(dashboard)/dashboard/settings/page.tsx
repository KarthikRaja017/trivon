"use client";

import React, { useState, useRef } from "react";
import { useAuthStore } from "../../../../store/authStore";
import { usePGStore } from "../../../../store/pgStore";
import api from "../../../../lib/axios";
import {
  User,
  Building2,
  Shield,
  KeyRound,
  Save,
  Loader2,
  Phone,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  Bell,
  Camera,
  ImagePlus,
  CheckCircle2,
} from "lucide-react";
import { useResidentById } from "../../../../hooks/residents/useResidentById";
import LoadingSpinner from "../../../../components/ui/LoadingSpinner";
export default function SettingsPage() {
  const { user, updateUser } = useAuthStore();
  const { currentPG, setPG } = usePGStore();

  const isResident = user?.role === "resident";
  const { data: residentData, isLoading: isResidentLoading } = useResidentById(isResident ? (user?.id || "") : "");

  if (isResident) {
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

    const profile = residentData?.profile;
    const room = residentData?.room;

    return (
      <div className="space-y-6 select-none pb-8 text-left">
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
              <div className="w-24 h-24 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold text-3xl mx-auto shadow-sm select-none">
                {(user?.name || "R").substring(0, 2).toUpperCase()}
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

  // ─── Profile Photo ───────────────────────────────────────────────
  const [ownerPhoto, setOwnerPhoto] = useState<string | null>(user?.profile_photo || null);
  const [isUploadingOwnerPhoto, setIsUploadingOwnerPhoto] = useState(false);
  const ownerPhotoRef = useRef<HTMLInputElement>(null);

  const handleOwnerPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Optimistic preview
    const preview = URL.createObjectURL(file);
    setOwnerPhoto(preview);
    setIsUploadingOwnerPhoto(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await api.post("/auth/me/photo", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const url = res.data?.data?.profile_photo;
      if (url) {
        setOwnerPhoto(url);
        if (user) updateUser({ ...user, profile_photo: url });
      }
    } catch {
      setOwnerPhoto(user?.profile_photo || null);
    } finally {
      setIsUploadingOwnerPhoto(false);
    }
  };

  // ─── PG Cover Photo ───────────────────────────────────────────────
  const [pgPhoto, setPgPhoto] = useState<string | null>(null);
  const [isUploadingPgPhoto, setIsUploadingPgPhoto] = useState(false);
  const pgPhotoRef = useRef<HTMLInputElement>(null);

  const handlePgPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const preview = URL.createObjectURL(file);
    setPgPhoto(preview);
    setIsUploadingPgPhoto(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      await api.post("/auth/pg/photo", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
    } catch {
      setPgPhoto(null);
    } finally {
      setIsUploadingPgPhoto(false);
    }
  };

  // ─── Profile Form ───────────────────────────────────────────────
  const [profileForm, setProfileForm] = useState({ name: user?.name || "", phone: user?.phone || "" });
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const handleSaveProfile = async () => {
    setIsSavingProfile(true);
    setProfileError(null);
    try {
      const res = await api.patch("/auth/me", profileForm);
      const updated = res.data?.data?.user;
      if (updated && user) updateUser({ ...user, ...updated });
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2500);
    } catch (e: any) {
      setProfileError(e?.response?.data?.message || "Failed to save profile.");
    } finally {
      setIsSavingProfile(false);
    }
  };

  // ─── PG Settings ────────────────────────────────────────────────
  const [pgForm, setPgForm] = useState({ name: currentPG?.name || "" });
  const [ownerUpiId, setOwnerUpiId] = useState("");
  const [ownerUpiName, setOwnerUpiName] = useState("");
  const [isSavingPG, setIsSavingPG] = useState(false);
  const [pgSaved, setPgSaved] = useState(false);

  React.useEffect(() => {
    const fetchUpiSettings = async () => {
      try {
        const res = await api.get("/financials/settings");
        if (res.data?.data) {
          setOwnerUpiId(res.data.data.owner_upi_id || "");
          setOwnerUpiName(res.data.data.owner_upi_name || "");
        }
      } catch (err) {
        console.error("Failed to load UPI settings", err);
      }
    };
    fetchUpiSettings();
  }, []);

  const handleSavePG = async () => {
    setIsSavingPG(true);
    try {
      // Save UPI details to financials settings
      await api.put("/financials/settings", {
        owner_upi_id: ownerUpiId,
        owner_upi_name: ownerUpiName
      });
      setPgSaved(true);
      setTimeout(() => setPgSaved(false), 2500);
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to save PG settings");
    } finally {
      setIsSavingPG(false);
    }
  };

  // ─── Password ────────────────────────────────────────────────────
  const [passwordForm, setPasswordForm] = useState({ current: "", newPass: "", confirm: "" });
  const [showPasswords, setShowPasswords] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);

  const handleSavePassword = async () => {
    if (passwordForm.newPass !== passwordForm.confirm) {
      setPasswordNotice("New password and confirm password do not match.");
      return;
    }
    // No change-password endpoint is wired yet; never fake a success here.
    setPasswordNotice(
      "Password change is not live yet. Use 'Forgot password' on the sign-in page to reset your password."
    );
  };

  // ─── Security Prefs ──────────────────────────────────────────────

  const initials = (user?.name || "OW").split(" ").map((n) => n[0]).join("").toUpperCase().substring(0, 2);

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Page Header */}
      <div className="space-y-1">
        <span className="text-[10px] font-bold text-accent uppercase tracking-widest">Configurations</span>
        <h1 className="font-black text-3xl text-textPrimary tracking-tight">Property & User Settings</h1>
        <p className="text-sm text-textSecondary max-w-xl">
          Manage your profile photo, PG property cover, personal details, and security preferences.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ─── LEFT COLUMN ─── */}
        <div className="lg:col-span-2 space-y-6">

          {/* Owner Profile Card */}
          <div className="bg-white p-6 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)]">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center">
                <User size={18} />
              </div>
              <div>
                <h3 className="font-black text-textPrimary text-base">Owner Profile</h3>
                <p className="text-[10px] text-textMuted font-bold uppercase tracking-widest mt-0.5">
                  Your personal account information & photo
                </p>
              </div>
            </div>

            {/* Photo Upload Area */}
            <div className="flex items-start gap-6 mb-8 p-5 rounded-2xl bg-[#F8F9FC] border border-border/60">
              {/* Avatar */}
              <div className="relative group shrink-0">
                <div className="w-24 h-24 rounded-2xl border-2 border-border bg-[#EEF3FF] flex items-center justify-center overflow-hidden">
                  {ownerPhoto ? (
                    <img src={ownerPhoto} alt="Owner" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-2xl font-black text-primary">{initials}</span>
                  )}
                  {isUploadingOwnerPhoto && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center rounded-2xl">
                      <Loader2 size={20} className="animate-spin text-white" />
                    </div>
                  )}
                </div>
                <label className="absolute inset-0 bg-black/45 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity rounded-2xl cursor-pointer">
                  <Camera size={20} />
                  <input
                    ref={ownerPhotoRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleOwnerPhotoChange}
                  />
                </label>
              </div>

              {/* Upload Instructions */}
              <div className="flex-1 space-y-3">
                <div>
                  <p className="text-sm font-bold text-textPrimary">{user?.name || "Your Name"}</p>
                  <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">{user?.role?.toUpperCase()} · {user?.email}</p>
                </div>
                <p className="text-[11px] text-textSecondary font-medium leading-relaxed">
                  Hover over your avatar and click to upload a new profile photo. Recommended: square image, at least 200×200 px. JPG, PNG, or WebP.
                </p>
                <button
                  onClick={() => ownerPhotoRef.current?.click()}
                  disabled={isUploadingOwnerPhoto}
                  className="flex items-center gap-2 px-4 py-2 bg-primary/10 hover:bg-primary/20 text-primary rounded-xl text-[10px] font-extrabold uppercase tracking-wider transition-all outline-none disabled:opacity-50"
                >
                  {isUploadingOwnerPhoto ? <Loader2 size={13} className="animate-spin" /> : <Camera size={13} />}
                  {isUploadingOwnerPhoto ? "Uploading..." : "Change Photo"}
                </button>
              </div>
            </div>

            {/* Profile Form */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <h4 className="font-bold text-sm text-textPrimary border-b border-border/60 pb-2">Basic Details</h4>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-textSecondary uppercase tracking-wider">Full Name</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <User size={14} className="text-textMuted" />
                    </div>
                    <input
                      type="text"
                      value={profileForm.name}
                      onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                      className="w-full bg-[#F8F9FC] border border-border/80 pl-10 pr-4 py-2.5 rounded-xl text-xs font-semibold outline-none focus:border-primary transition-colors"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-textSecondary uppercase tracking-wider">Phone Number</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Phone size={14} className="text-textMuted" />
                    </div>
                    <input
                      type="text"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                      className="w-full bg-[#F8F9FC] border border-border/80 pl-10 pr-4 py-2.5 rounded-xl text-xs font-semibold outline-none focus:border-primary transition-colors"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="font-bold text-sm text-textPrimary border-b border-border/60 pb-2">Account Info</h4>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-textSecondary uppercase tracking-wider">Email Address</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Mail size={14} className="text-textMuted" />
                    </div>
                    <input
                      type="email"
                      value={user?.email || ""}
                      disabled
                      className="w-full bg-gray-50 border border-border/40 pl-10 pr-4 py-2.5 rounded-xl text-xs font-semibold text-textMuted cursor-not-allowed"
                    />
                  </div>
                  <p className="text-[10px] text-textMuted font-medium">Email cannot be changed. Contact support if needed.</p>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-textSecondary uppercase tracking-wider">Access Role</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <ShieldCheck size={14} className="text-textMuted" />
                    </div>
                    <input
                      type="text"
                      value={user?.role?.toUpperCase() || "OWNER"}
                      disabled
                      className="w-full bg-gray-50 border border-border/40 pl-10 pr-4 py-2.5 rounded-xl text-xs font-semibold text-textMuted cursor-not-allowed"
                    />
                  </div>
                </div>
              </div>
            </div>

            {profileError && (
              <p className="mt-4 text-xs text-danger font-bold">{profileError}</p>
            )}
            <div className="mt-8 pt-6 border-t border-border/60 flex justify-end">
              <button
                onClick={handleSaveProfile}
                disabled={isSavingProfile}
                className="flex items-center gap-2 px-6 py-3 bg-accent hover:bg-accent/90 text-white rounded-xl text-xs font-extrabold uppercase tracking-widest transition-all outline-none disabled:opacity-50 shadow-[0_4px_15px_rgba(255,140,66,0.2)]"
              >
                {isSavingProfile ? <Loader2 size={16} className="animate-spin" /> : profileSaved ? <CheckCircle2 size={16} /> : <Save size={16} />}
                {profileSaved ? "Saved!" : "Save Profile"}
              </button>
            </div>
          </div>

          {/* PG Property Card */}
          <div className="bg-white p-6 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)]">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-10 h-10 bg-[#EDFDF3] text-[#34C759] rounded-xl flex items-center justify-center">
                <Building2 size={18} />
              </div>
              <div>
                <h3 className="font-black text-textPrimary text-base">PG Property Configuration</h3>
                <p className="text-[10px] text-textMuted font-bold uppercase tracking-widest mt-0.5">
                  Property details, payment identifiers, and cover photo
                </p>
              </div>
            </div>

            {/* PG Cover Photo Upload */}
            <div className="mb-8">
              <p className="text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-3">PG Cover Photo</p>
              <div
                onClick={() => pgPhotoRef.current?.click()}
                className="group relative w-full h-36 rounded-2xl border-2 border-dashed border-border/60 bg-[#F8F9FC] hover:border-primary/40 hover:bg-[#EEF3FF]/30 transition-all cursor-pointer overflow-hidden flex items-center justify-center"
              >
                {pgPhoto ? (
                  <>
                    <img src={pgPhoto} alt="PG Cover" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <div className="flex items-center gap-2 text-white text-xs font-bold">
                        <Camera size={18} /> Change Photo
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center space-y-2">
                    <div className="w-12 h-12 bg-primary/10 text-primary rounded-2xl flex items-center justify-center mx-auto">
                      {isUploadingPgPhoto ? <Loader2 size={22} className="animate-spin" /> : <ImagePlus size={22} />}
                    </div>
                    <p className="text-xs font-bold text-textSecondary">
                      {isUploadingPgPhoto ? "Uploading cover photo..." : "Click to upload PG cover photo"}
                    </p>
                    <p className="text-[10px] text-textMuted font-medium">Recommended: 1200×400 px, JPG or PNG</p>
                  </div>
                )}
                <input
                  ref={pgPhotoRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePgPhotoChange}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <h4 className="font-bold text-sm text-textPrimary border-b border-border/60 pb-2">Property Info</h4>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-textSecondary uppercase tracking-wider">PG Property Name</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Building2 size={14} className="text-textMuted" />
                    </div>
                    <input
                      type="text"
                      value={pgForm.name}
                      onChange={(e) => setPgForm({ ...pgForm, name: e.target.value })}
                      className="w-full bg-[#F8F9FC] border border-border/80 pl-10 pr-4 py-2.5 rounded-xl text-xs font-semibold outline-none focus:border-primary transition-colors"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="font-bold text-sm text-textPrimary border-b border-border/60 pb-2">Payment Settings</h4>
                
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-textSecondary uppercase tracking-wider">UPI / VPA ID</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <KeyRound size={14} className="text-textMuted" />
                    </div>
                    <input
                      type="text"
                      placeholder="e.g. owner@okaxis"
                      value={ownerUpiId}
                      onChange={(e) => setOwnerUpiId(e.target.value)}
                      className="w-full bg-[#F8F9FC] border border-border/80 pl-10 pr-4 py-2.5 rounded-xl text-xs font-semibold outline-none focus:border-primary transition-colors"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 mt-2">
                  <label className="text-[10px] font-bold text-textSecondary uppercase tracking-wider">Payee Merchant Name</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <User size={14} className="text-textMuted" />
                    </div>
                    <input
                      type="text"
                      placeholder="e.g. Iyer Premium PG"
                      value={ownerUpiName}
                      onChange={(e) => setOwnerUpiName(e.target.value)}
                      className="w-full bg-[#F8F9FC] border border-border/80 pl-10 pr-4 py-2.5 rounded-xl text-xs font-semibold outline-none focus:border-primary transition-colors"
                    />
                  </div>
                  <p className="text-[10px] text-textMuted font-medium">Both fields are required to automatically generate PhonePe, GPay & Paytm QR Codes for rent payments.</p>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-border/60 flex justify-end">
              <button
                onClick={handleSavePG}
                disabled={isSavingPG}
                className="flex items-center gap-2 px-6 py-3 bg-accent hover:bg-accent/90 text-white rounded-xl text-xs font-extrabold uppercase tracking-widest transition-all outline-none disabled:opacity-50 shadow-[0_4px_15px_rgba(255,140,66,0.2)]"
              >
                {isSavingPG ? <Loader2 size={16} className="animate-spin" /> : pgSaved ? <CheckCircle2 size={16} /> : <Save size={16} />}
                {pgSaved ? "Saved!" : "Save PG Settings"}
              </button>
            </div>
          </div>

          {/* Change Password */}
          <div className="bg-white p-6 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)]">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-10 h-10 bg-[#FFF1F0] text-[#FF3B30] rounded-xl flex items-center justify-center">
                <Lock size={18} />
              </div>
              <div>
                <h3 className="font-black text-textPrimary text-base">Change Password</h3>
                <p className="text-[10px] text-textMuted font-bold uppercase tracking-widest mt-0.5">
                  Update your account login password
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { label: "Current Password", key: "current", placeholder: "Enter current password" },
                { label: "New Password", key: "newPass", placeholder: "Enter new password" },
                { label: "Confirm New Password", key: "confirm", placeholder: "Repeat new password" },
              ].map(({ label, key, placeholder }) => (
                <div key={key} className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-textSecondary uppercase tracking-wider">{label}</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Lock size={14} className="text-textMuted" />
                    </div>
                    <input
                      type={showPasswords ? "text" : "password"}
                      placeholder={placeholder}
                      value={(passwordForm as any)[key]}
                      onChange={(e) => setPasswordForm({ ...passwordForm, [key]: e.target.value })}
                      className="w-full bg-[#F8F9FC] border border-border/80 pl-10 pr-10 py-2.5 rounded-xl text-xs font-semibold outline-none focus:border-primary transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasswords(!showPasswords)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-textMuted hover:text-textSecondary"
                    >
                      {showPasswords ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {passwordNotice && (
              <div className="mt-6 p-3.5 bg-orange-50 border border-orange-200 rounded-xl text-xs font-semibold text-orange-900">
                {passwordNotice}
              </div>
            )}
            <div className="mt-8 pt-6 border-t border-border/60 flex justify-end">
              <button
                onClick={handleSavePassword}
                disabled={isSavingPassword || !passwordForm.current || !passwordForm.newPass}
                className="flex items-center gap-2 px-6 py-3 bg-[#FF3B30] hover:bg-[#FF3B30]/90 text-white rounded-xl text-xs font-extrabold uppercase tracking-widest transition-all outline-none disabled:opacity-40 shadow-[0_4px_15px_rgba(255,59,48,0.2)]"
              >
                {isSavingPassword ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />}
                Update Password
              </button>
            </div>
          </div>
        </div>

        {/* ─── RIGHT COLUMN ─── */}
        <div className="space-y-6">
          {/* Security Preferences */}
          <div className="bg-white p-6 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)]">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-[#EEF3FF] text-primary rounded-xl flex items-center justify-center">
                <Shield size={18} />
              </div>
              <div>
                <h3 className="font-black text-textPrimary text-sm">Security</h3>
                <p className="text-[10px] text-textMuted font-bold uppercase tracking-widest mt-0.5">Preferences & access control</p>
              </div>
            </div>
            <div className="space-y-3">
              <label className="flex items-start gap-3 p-3 rounded-xl border border-dashed border-slate-300 opacity-70">
                <input type="checkbox" checked={false} disabled className="mt-1 w-4 h-4" />
                <div>
                  <span className="block text-xs font-bold text-textPrimary">Force 2FA Verification <span className="text-[9px] uppercase tracking-widest text-slate-400">(not live yet)</span></span>
                  <span className="block text-[10px] font-semibold text-textMuted mt-0.5">OTP on every login turns on once an OTP provider is connected.</span>
                </div>
              </label>
              <label className="flex items-start gap-3 p-3 rounded-xl border border-dashed border-slate-300 opacity-70">
                <input type="checkbox" checked={false} disabled className="mt-1 w-4 h-4" />
                <div>
                  <span className="block text-xs font-bold text-textPrimary">Email Security Alerts <span className="text-[9px] uppercase tracking-widest text-slate-400">(not live yet)</span></span>
                  <span className="block text-[10px] font-semibold text-textMuted mt-0.5">Login/password email alerts turn on once email sending is connected.</span>
                </div>
              </label>
            </div>
          </div>

          {/* Account Summary */}
          <div className="bg-white p-6 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)]">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-[#FFF8ED] text-[#FFB800] rounded-xl flex items-center justify-center">
                <ShieldCheck size={18} />
              </div>
              <div>
                <h3 className="font-black text-textPrimary text-sm">Account Summary</h3>
                <p className="text-[10px] text-textMuted font-bold uppercase tracking-widest mt-0.5">Current session details</p>
              </div>
            </div>
            <div className="space-y-3">
              {[
                { label: "Name", value: user?.name || "—" },
                { label: "Email", value: user?.email || "—" },
                { label: "Role", value: user?.role?.toUpperCase() || "—" },
                { label: "PG Property", value: currentPG?.name || "—" },
              ].map(({ label, value }) => (
                <div key={label} className="flex justify-between items-center py-2 border-b border-border/40 last:border-0">
                  <span className="text-[10px] font-bold text-textMuted uppercase tracking-wider">{label}</span>
                  <span className="text-xs font-bold text-textPrimary max-w-[55%] text-right truncate">{value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Notifications */}
          <div className="bg-white p-6 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)]">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-[#EDFDF3] text-[#34C759] rounded-xl flex items-center justify-center">
                <Bell size={18} />
              </div>
              <div>
                <h3 className="font-black text-textPrimary text-sm">Notifications</h3>
                <p className="text-[10px] text-textMuted font-bold uppercase tracking-widest mt-0.5">Alert preferences</p>
              </div>
            </div>
            <div className="space-y-3 text-xs text-textSecondary">
              {["Rent due reminders", "New resident check-ins", "Low stock grocery alerts", "Maintenance request updates"].map((item) => (
                <label key={item} className="flex items-center gap-3 cursor-pointer p-2.5 rounded-lg hover:bg-[#F8F9FC] transition-colors">
                  <input type="checkbox" defaultChecked className="accent-primary w-4 h-4" />
                  <span className="font-semibold">{item}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
