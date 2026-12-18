"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import AddResidentForm from "../../../../../components/residents/AddResidentForm";

export default function AddResidentPage() {
  return (
    <div className="space-y-6 text-left">
      {/* Header with Back button */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="space-y-1">
          <Link
            href="/dashboard/residents"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 hover:underline"
          >
            <ArrowLeft size={14} /> Back to Residents
          </Link>
          <h1 className="text-2xl font-extrabold text-textPrimary tracking-tight">Onboard New Resident</h1>
          <p className="text-xs text-textSecondary">
            Fill out the 5-step registration form to onboard a new resident.
          </p>
        </div>

      </div>

      {/* Main Content */}
      <AddResidentForm />
    </div>
  );
}
