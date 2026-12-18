"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, UserPlus, FileSpreadsheet } from "lucide-react";
import AddResidentForm from "../../../../../components/residents/AddResidentForm";
import BulkAddResident from "../../../../../components/residents/BulkAddResident";

export default function AddResidentPage() {
  const [activeTab, setActiveTab] = useState<"single" | "bulk">("single");

  return (
    <div className="space-y-6 text-left">
      {/* Header with Back button */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="space-y-1">
          <Link
            href="/dashboard/residents"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4F7CFF] hover:underline"
          >
            <ArrowLeft size={14} /> Back to Residents
          </Link>
          <h1 className="text-2xl font-extrabold text-textPrimary tracking-tight">Onboard New Resident</h1>
          <p className="text-xs text-textSecondary">
            Fill out the 5-step registration form to onboard a new resident.
          </p>
        </div>

        {/* Tab Switcher hidden as requested */}
        {/*
        <div className="flex bg-[#F8F9FC] p-1 rounded-xl border border-border">
          <button
            onClick={() => setActiveTab("single")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
              activeTab === "single"
                ? "bg-white text-primary shadow-sm border border-border/50"
                : "text-textSecondary hover:text-textPrimary"
            }`}
          >
            <UserPlus size={16} />
            Single Add
          </button>
          <button
            onClick={() => setActiveTab("bulk")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
              activeTab === "bulk"
                ? "bg-white text-primary shadow-sm border border-border/50"
                : "text-textSecondary hover:text-textPrimary"
            }`}
          >
            <FileSpreadsheet size={16} />
            Bulk Import
          </button>
        </div>
        */}
      </div>

      {/* Main Content */}
      <AddResidentForm />
    </div>
  );
}
