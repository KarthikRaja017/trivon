"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useResidentById } from "../../../../../hooks/residents/useResidentById";
import ResidentProfileCard from "../../../../../components/residents/ResidentProfileCard";
import EmergencyContactCard from "../../../../../components/residents/EmergencyContactCard";
import ResidentDocumentsTab from "../../../../../components/residents/ResidentDocumentsTab";
import ResidentPaymentTab from "../../../../../components/residents/ResidentPaymentTab";
import ResidentActivityTab from "../../../../../components/residents/ResidentActivityTab";
import api from "../../../../../lib/axios";
import { useResidentStore } from "../../../../../store/residentStore";
import { ArrowLeft, User, FileText, IndianRupee, Clock, ChevronRight, Edit2, Calendar, ClipboardCheck, AlertTriangle, Trash2 } from "lucide-react";

export default function ResidentProfilePage() {
  const router = useRouter();
  const { id } = useParams() as { id: string };
  const { data: resident, isLoading, giveNotice, checkout, refetch } = useResidentById(id);

  const [activeTab, setActiveTab] = useState<"overview" | "documents" | "payments" | "activity">("overview");
  const [showNoticeModal, setShowNoticeModal] = useState(false);
  const [noticeDate, setNoticeDate] = useState(new Date().toISOString().split("T")[0]);

  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl border border-border p-12 text-center text-textSecondary font-bold animate-pulse">
        Loading profile details...
      </div>
    );
  }

  if (!resident) {
    return (
      <div className="space-y-4 text-center py-12">
        <h2 className="text-xl font-bold text-textPrimary">Resident Not Found</h2>
        <p className="text-xs text-textSecondary">
          The resident ID you requested does not exist or has been removed.
        </p>
        <Link
          href="/dashboard/residents"
          className="inline-flex items-center gap-1 bg-[#4F7CFF] text-white px-4 py-2 rounded-xl text-xs font-bold shadow-sm"
        >
          Back to Residents
        </Link>
      </div>
    );
  }

  const { user, profile } = resident;

  const handleGiveNotice = (e: React.FormEvent) => {
    e.preventDefault();
    giveNotice(noticeDate);
    setShowNoticeModal(false);
  };

  const handleCheckout = () => {
    if (confirm(`Are you sure you want to check out ${user.name}? This will mark their profile as checked out and free up Bed ${profile.bed_number} in Room ${resident.room.room_number}.`)) {
      checkout();
      router.push("/dashboard/residents");
    }
  };

  return (
    <div className="space-y-6 text-left relative">
      {/* Header and Back Link */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="space-y-1">
          <Link
            href="/dashboard/residents"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4F7CFF] hover:underline"
          >
            <ArrowLeft size={14} /> Back to Residents
          </Link>
          <h1 className="text-2xl font-extrabold text-textPrimary tracking-tight">Resident Profile</h1>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            href={`/dashboard/residents/${id}/edit`}
            className="py-2 px-4 bg-white border border-border text-textPrimary hover:bg-hoverBg rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all"
          >
            <Edit2 size={13} /> Edit Profile
          </Link>

          {profile.status !== "notice_period" && profile.status !== "checked_out" && (
            <button
              onClick={() => setShowNoticeModal(true)}
              className="py-2 px-4 bg-white border border-[#FFB800]/40 text-[#B38000] hover:bg-[#FFFDF5] rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all"
            >
              <Calendar size={13} /> Give Notice
            </button>
          )}

          {profile.status !== "checked_out" && (
            <button
              onClick={handleCheckout}
              className="py-2 px-4 bg-[#FF3B30] hover:bg-[#FF3B30]/90 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all"
            >
              <ClipboardCheck size={13} /> Checkout
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 mt-3">
          <button
            onClick={() => {
              if (confirm(`Are you sure you want to permanently delete ${resident.user.name}? This action cannot be undone and deletes all documents and history.`)) {
                api.delete(`/residents/${resident.profile.id}/hard`)
                  .then(() => {
                    useResidentStore.getState().deleteResident(resident.profile.id);
                    alert("Resident permanently deleted.");
                    router.push("/dashboard/residents");
                  })
                  .catch((err) => {
                    console.error(err);
                    alert("Failed to delete resident.");
                  });
              }
            }}
            className="w-full py-2 px-4 bg-[#FFF1F0] border border-[#FF3B30]/30 hover:bg-[#FF3B30]/10 text-[#FF3B30] rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
          >
            <Trash2 size={13} /> Delete Permanently
          </button>
        </div>
      </div>

      {/* Profile summary card */}
      <ResidentProfileCard resident={resident} />

      {/* Tabs and Grid Details */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* Navigation Tabs (Vertical on larger viewports) */}
        <div className="bg-white rounded-2xl border border-border p-3 shadow-sm space-y-1 select-none lg:col-span-1 text-left">
          <button
            onClick={() => setActiveTab("overview")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all relative ${
              activeTab === "overview"
                ? "bg-[#F0F4FF] text-[#4F7CFF]"
                : "text-textSecondary hover:bg-hoverBg hover:text-textPrimary"
            }`}
          >
            {activeTab === "overview" && <span className="absolute left-0 top-[15%] bottom-[15%] w-[3px] bg-[#4F7CFF] rounded-full" />}
            <User size={16} /> Overview
          </button>

          <button
            onClick={() => setActiveTab("documents")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all relative ${
              activeTab === "documents"
                ? "bg-[#F0F4FF] text-[#4F7CFF]"
                : "text-textSecondary hover:bg-hoverBg hover:text-textPrimary"
            }`}
          >
            {activeTab === "documents" && <span className="absolute left-0 top-[15%] bottom-[15%] w-[3px] bg-[#4F7CFF] rounded-full" />}
            <FileText size={16} /> Documents
          </button>

          <button
            onClick={() => setActiveTab("payments")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all relative ${
              activeTab === "payments"
                ? "bg-[#F0F4FF] text-[#4F7CFF]"
                : "text-textSecondary hover:bg-hoverBg hover:text-textPrimary"
            }`}
          >
            {activeTab === "payments" && <span className="absolute left-0 top-[15%] bottom-[15%] w-[3px] bg-[#4F7CFF] rounded-full" />}
            <IndianRupee size={16} /> Payments Ledger
          </button>

          <button
            onClick={() => setActiveTab("activity")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all relative ${
              activeTab === "activity"
                ? "bg-[#F0F4FF] text-[#4F7CFF]"
                : "text-textSecondary hover:bg-hoverBg hover:text-textPrimary"
            }`}
          >
            {activeTab === "activity" && <span className="absolute left-0 top-[15%] bottom-[15%] w-[3px] bg-[#4F7CFF] rounded-full" />}
            <Clock size={16} /> Activity History
          </button>
        </div>

        {/* Tab Panel Renderings */}
        <div className="lg:col-span-3 space-y-6 text-left">
          {activeTab === "overview" && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Profile Details Block */}
              <div className="bg-white rounded-2xl border border-border p-6 shadow-sm md:col-span-2 space-y-5 text-left">
                <h3 className="text-sm font-extrabold text-textPrimary uppercase tracking-wider border-b border-border pb-3">
                  Origin & Identity Details
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-textSecondary block font-bold">Purpose of Stay</span>
                    <span className="text-textPrimary font-semibold text-sm">
                      {profile.purpose_of_stay} {profile.company_or_college ? `(${profile.company_or_college})` : ""}
                    </span>
                  </div>

                  <div>
                    <span className="text-textSecondary block font-bold">Origin Location</span>
                    <span className="text-textPrimary font-semibold text-sm">
                      {profile.city_of_origin}, {profile.state_of_origin}
                    </span>
                  </div>

                  <div>
                    <span className="text-textSecondary block font-bold">Identity Verification Type</span>
                    <span className="text-textPrimary font-semibold text-sm uppercase">
                      {profile.id_proof_type.replace("_", " ")}
                    </span>
                  </div>

                  <div>
                    <span className="text-textSecondary block font-bold">Identity Doc Number</span>
                    <span className="text-textPrimary font-semibold text-sm uppercase">
                      {profile.id_proof_number}
                    </span>
                  </div>

                  <div className="sm:col-span-2 border-t border-border pt-4">
                    <span className="text-textSecondary block font-bold">Permanent Home Address</span>
                    <p className="text-textPrimary font-semibold mt-1 leading-relaxed text-sm">
                      {profile.permanent_address}
                    </p>
                  </div>
                </div>

                {/* Financial Agreement Summary */}
                <h3 className="text-sm font-extrabold text-textPrimary uppercase tracking-wider border-b border-border pb-3 mt-6">
                  Financial Agreement Summary
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <span className="text-textSecondary block font-bold">Monthly Rent</span>
                    <span className="text-textPrimary font-semibold text-sm">
                      ₹{profile.monthly_rent?.toLocaleString() || "0"}
                    </span>
                  </div>
                  <div>
                    <span className="text-textSecondary block font-bold">Security Deposit</span>
                    <span className="text-textPrimary font-semibold text-sm">
                      ₹{profile.security_deposit?.toLocaleString() || "0"}
                    </span>
                  </div>
                  <div>
                    <span className="text-textSecondary block font-bold">Rent Due Date</span>
                    <span className="text-textPrimary font-semibold text-sm">
                      {profile.rent_due_date ? `${profile.rent_due_date}th of month` : "N/A"}
                    </span>
                  </div>
                </div>

                {/* Meal Plan Config */}
                <h3 className="text-sm font-extrabold text-textPrimary uppercase tracking-wider border-b border-border pb-3 mt-6">
                  Meal Plan Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-textSecondary block font-bold">Mess Subscription</span>
                    <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold mt-1 ${profile.meal_opted ? 'bg-[#EDFDF3] text-[#34C759]' : 'bg-gray-100 text-gray-500'}`}>
                      {profile.meal_opted ? "Subscribed" : "Not Subscribed"}
                    </span>
                  </div>
                  {profile.meal_opted && (
                    <div>
                      <span className="text-textSecondary block font-bold">Opted Meals</span>
                      <span className="text-textPrimary font-semibold text-sm mt-1 block">
                        {[
                          profile.breakfast_opted && "Breakfast",
                          profile.lunch_opted && "Lunch",
                          profile.dinner_opted && "Dinner"
                        ].filter(Boolean).join(", ") || "None"}
                      </span>
                    </div>
                  )}
                  {profile.notes && (
                    <div className="sm:col-span-2 border-t border-border pt-3 mt-1">
                      <span className="text-textSecondary block font-bold">Staff Notes / Diet</span>
                      <p className="text-textPrimary font-semibold mt-1 text-sm">
                        {profile.notes}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Emergency Contact Card */}
              <div className="md:col-span-1">
                <EmergencyContactCard resident={resident} />
              </div>
            </div>
          )}

          {activeTab === "documents" && (
            <ResidentDocumentsTab resident={resident} refetch={refetch} />
          )}

          {activeTab === "payments" && (
            <ResidentPaymentTab resident={resident} />
          )}

          {activeTab === "activity" && (
            <ResidentActivityTab resident={resident} />
          )}
        </div>
      </div>

      {/* GIVE NOTICE MODAL DIALOG */}
      {showNoticeModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-md flex items-center justify-center z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl border border-border shadow-lg p-6 max-w-md w-full mx-4 text-left space-y-4">
            <div className="flex justify-between items-center border-b border-border pb-3">
              <h4 className="font-extrabold text-base text-textPrimary tracking-tight">Record Notice Intent</h4>
              <button
                onClick={() => setShowNoticeModal(false)}
                className="text-textSecondary hover:text-textPrimary font-bold text-xs"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleGiveNotice} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-bold text-textPrimary block">Notice Start Date</label>
                <input
                  type="date"
                  value={noticeDate}
                  onChange={(e) => setNoticeDate(e.target.value)}
                  className="w-full bg-[#F8F9FC] border border-border rounded-xl py-3 px-4 outline-none text-textPrimary text-sm focus:bg-white focus:border-[#4F7CFF] transition-all"
                  required
                />
              </div>

              <div className="p-3 bg-[#FFF8E6] text-warning border border-warning/20 rounded-xl font-medium text-xs flex items-start gap-2 leading-relaxed">
                <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                <span>
                  Recording notice will update the resident status to <strong>Notice Period</strong>. The resident will have exactly 30 days of stay remaining from the logged start date.
                </span>
              </div>

              <div className="pt-4 border-t border-border flex justify-end gap-3.5">
                <button
                  type="button"
                  onClick={() => setShowNoticeModal(false)}
                  className="px-4 py-2 bg-white border border-border text-textPrimary rounded-xl font-bold hover:bg-hoverBg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#FFB800] hover:bg-[#FFB800]/90 text-white font-bold rounded-xl shadow-sm transition-all"
                >
                  Confirm Notice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
