"use client";

import React from "react";
import { Building2 } from "lucide-react";
import { Illustration } from "../illustrations/Illustrations";

interface WelcomeBannerProps {
  ownerName: string;
  pgName: string;
  occupancyRate: number;
  date: string;
}

export default function WelcomeBanner({
  ownerName,
  pgName,
  occupancyRate,
  date,
}: WelcomeBannerProps) {
  // SVG circular calculations
  const radius = 36;
  const circumference = 2 * Math.PI * radius; // ~226.19
  const strokeDashoffset = circumference - (occupancyRate / 100) * circumference;

  return (
    <div
      className="card relative select-none overflow-hidden bg-[linear-gradient(120deg,#FFFFFF_0%,#FFF3E8_55%,#E6F7F7_125%)] p-6 md:p-8"
    >
      {/* Decorative dot matrix background pattern */}
      <div 
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage: "radial-gradient(circle at 1px 1px, #FFC794 1px, transparent 0)",
          backgroundSize: "20px 20px"
        }}
      />

      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 relative z-10">
        
        {/* LEFT SECTION: Greeting text and details */}
        <div className="space-y-2">
          <h2 className="font-display text-2xl font-bold leading-tight tracking-tight text-textPrimary md:text-3xl">
            {new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 17 ? "Good afternoon" : "Good evening"}, {ownerName.split(" ")[0]}
          </h2>
          <p className="max-w-lg text-sm font-medium text-textSecondary md:text-base">
            Here's what's happening at {pgName} today.
          </p>
          
          <div className="pt-1 text-xs font-bold uppercase tracking-wider text-textMuted">
            {date}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-3">
            <span className="badge-saffron !px-3 !py-1.5 !text-xs">
              <Building2 size={14} aria-hidden /> {pgName}
            </span>
            <span className="badge-teal !px-3 !py-1.5 !text-xs">{occupancyRate}% occupied</span>
          </div>
        </div>

        {/* RIGHT SECTION: SVG occupancy radial circle (Desktop viewports only) */}
        <Illustration name="rooms" className="hidden w-44 shrink-0 xl:block" />
        <div className="hidden md:flex flex-col items-center shrink-0 pr-4">
          <div className="relative w-[100px] h-[100px] flex items-center justify-center">
            <svg className="w-full h-full transform -rotate-90">
              {/* Background ring */}
              <circle
                cx="50"
                cy="50"
                r={radius}
                className="fill-transparent stroke-primary-100"
                strokeWidth="7"
              />
              {/* Progress ring */}
              <circle
                cx="50"
                cy="50"
                r={radius}
                className="fill-transparent stroke-primary transition-all duration-700 ease-out"
                strokeWidth="7"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
              />
            </svg>

            {/* Inner text values */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-display text-lg font-bold leading-none tracking-tight text-textPrimary">
                {occupancyRate}%
              </span>
              <span className="mt-0.5 text-[9px] font-bold uppercase tracking-widest text-textMuted">
                Occupied
              </span>
            </div>
          </div>
          <span className="mt-2 text-[11px] font-bold uppercase tracking-widest text-textMuted">
            Occupancy Rate
          </span>
        </div>

      </div>

    </div>
  );
}
