"use client";

import React from "react";
import { ShieldAlert, ArrowLeft, Home } from "lucide-react";
import { useRouter } from "next/navigation";

export default function Forbidden() {
  const router = useRouter();

  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] px-4 text-center select-none animate-fadeIn">
      {/* Decorative background gradients */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 bg-[#FF3B30]/5 blur-3xl rounded-full pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/3 w-64 h-64 bg-[#4F7CFF]/5 blur-3xl rounded-full pointer-events-none" />

      {/* Main Locked Shield Visual */}
      <div className="relative mb-6 group">
        <div className="absolute inset-0 bg-[#FF3B30]/10 rounded-3xl blur-xl group-hover:scale-110 transition-all duration-300" />
        <div className="relative w-20 h-20 bg-white border border-[#FF3B30]/15 rounded-3xl flex items-center justify-center text-[#FF3B30] shadow-sm transition-transform duration-300 hover:rotate-6">
          <ShieldAlert size={40} className="stroke-[1.75] animate-pulse" />
        </div>
      </div>

      {/* Header labels */}
      <span className="text-[10px] font-extrabold text-[#FF3B30] bg-[#FFF1F0] border border-[#FEE2E2] px-2.5 py-0.5 rounded-md uppercase tracking-wider mb-3">
        403 Forbidden
      </span>
      
      <h2 className="font-heading font-extrabold text-2xl text-[#1A1D23] tracking-tight max-w-md">
        Restricted Operational Module
      </h2>
      
      <p className="text-[#6B7280] text-xs font-semibold max-w-sm mt-2 leading-relaxed">
        Your active user profile role does not hold the required security clearances to view or execute operations in this department.
      </p>

      {/* Reroute triggers */}
      <div className="flex flex-col sm:flex-row gap-3 mt-8">
        <button
          onClick={() => router.back()}
          className="bg-white border border-[#E5E7EB] hover:bg-[#F8F9FC] text-[#1A1D23] font-bold text-xs px-5 py-3 rounded-2xl flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5 shadow-2xs outline-none"
        >
          <ArrowLeft size={14} className="text-[#6B7280]" />
          Return back
        </button>
        <button
          onClick={() => router.push("/dashboard")}
          className="bg-[#4F7CFF] hover:bg-[#4F7CFF]/90 text-white font-extrabold text-xs px-5 py-3 rounded-2xl flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5 shadow-xs outline-none"
        >
          <Home size={14} />
          Go to Dashboard
        </button>
      </div>
    </div>
  );
}
