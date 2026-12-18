"use client";

import React from "react";
import { Home, Users } from "lucide-react";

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
      className="rounded-3xl p-6 md:p-8 text-white relative overflow-hidden select-none"
      style={{
        background: "linear-gradient(135deg, #4F7CFF 0%, #7B9FFF 100%)",
      }}
    >
      {/* Decorative dot matrix background pattern */}
      <div 
        className="absolute inset-0 opacity-10 pointer-events-none"
        style={{
          backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)",
          backgroundSize: "20px 20px"
        }}
      />

      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 relative z-10">
        
        {/* LEFT SECTION: Greeting text and details */}
        <div className="space-y-2">
          <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight leading-tight">
            Good morning, {ownerName.split(" ")[0]}! 👋
          </h2>
          <p className="text-white/80 text-sm md:text-base font-medium max-w-lg">
            Here's what's happening at {pgName} today.
          </p>
          
          <div className="text-white/60 text-xs font-bold uppercase tracking-wider pt-1">
            {date}
          </div>

          {/* Metric chips */}
          <div className="flex flex-wrap items-center gap-3 pt-4">
            <div className="flex items-center gap-2 bg-white/12 border border-white/8 rounded-xl py-2 px-3 text-xs font-bold backdrop-blur-sm select-none">
              <Home size={14} className="stroke-[2.5]" />
              <span>40 Beds Total</span>
            </div>
            <div className="flex items-center gap-2 bg-white/12 border border-white/8 rounded-xl py-2 px-3 text-xs font-bold backdrop-blur-sm select-none">
              <Users size={14} className="stroke-[2.5]" />
              <span>34 Occupied</span>
            </div>
          </div>
        </div>

        {/* RIGHT SECTION: SVG occupancy radial circle (Desktop viewports only) */}
        <div className="hidden md:flex flex-col items-center shrink-0 pr-4">
          <div className="relative w-[100px] h-[100px] flex items-center justify-center">
            <svg className="w-full h-full transform -rotate-90">
              {/* Background ring */}
              <circle
                cx="50"
                cy="50"
                r={radius}
                className="stroke-white/20 fill-transparent"
                strokeWidth="7"
              />
              {/* Progress ring */}
              <circle
                cx="50"
                cy="50"
                r={radius}
                className="stroke-white fill-transparent transition-all duration-500 ease-out"
                strokeWidth="7"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
              />
            </svg>

            {/* Inner text values */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-lg font-black tracking-tight leading-none">
                {occupancyRate}%
              </span>
              <span className="text-[9px] text-white/70 uppercase tracking-widest font-extrabold mt-0.5">
                Occupied
              </span>
            </div>
          </div>
          <span className="text-white/70 text-[11px] font-bold uppercase tracking-widest mt-2">
            Occupancy Rate
          </span>
        </div>

      </div>

    </div>
  );
}
