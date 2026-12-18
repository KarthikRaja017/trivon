'use client';

import React from 'react';
import { Home, CheckCircle2 } from 'lucide-react';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-background font-sans">
      {/* LEFT PANEL: Marketing and Brand Info (Desktop viewports only) */}
      <div
        className="hidden md:flex md:w-[45%] flex-col justify-between p-12 text-white relative overflow-hidden select-none"
        style={{
          background: 'linear-gradient(135deg, #4F7CFF 0%, #6B96FF 100%)',
        }}>
        {/* Decorative dot matrix radial background pattern */}
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, white 1px, transparent 0)',
            backgroundSize: '24px 24px',
          }}
        />

        {/* Brand Logo header */}
        <div className="flex items-center gap-2 relative z-10">
          <img src="/head.png" alt="Trivon Logo" className="w-11 h-11" />
          <span className="font-sans font-bold text-2xl tracking-tight">
            Trivon
          </span>
        </div>

        {/* Feature listings */}
        <div className="space-y-8 relative z-10 my-auto">
          <div className="space-y-4">
            <h1 className="text-white text-4xl font-extrabold leading-tight tracking-tight max-w-sm">
              Manage your PG the smart way
            </h1>
            <p className="text-white/80 text-lg leading-relaxed max-w-md">
              From food tokens to rent collection — everything in one place.
            </p>
          </div>

          <div className="space-y-4 pt-4">
            <div className="flex items-center gap-3.5">
              <CheckCircle2
                size={22}
                className="text-white fill-white/10 stroke-[2]"
              />
              <span className="text-white/90 text-[15px] font-medium tracking-wide">
                Smart Food Token System
              </span>
            </div>
            <div className="flex items-center gap-3.5">
              <CheckCircle2
                size={22}
                className="text-white fill-white/10 stroke-[2]"
              />
              <span className="text-white/90 text-[15px] font-medium tracking-wide">
                Automated Rent Collection
              </span>
            </div>
            <div className="flex items-center gap-3.5">
              <CheckCircle2
                size={22}
                className="text-white fill-white/10 stroke-[2]"
              />
              <span className="text-white/90 text-[15px] font-medium tracking-wide">
                Real-time Analytics
              </span>
            </div>
          </div>
        </div>

        <div className="text-xs text-white/50 relative z-10">
          © {new Date().getFullYear()} Trivon. Co-living platform.
        </div>
      </div>

      {/* RIGHT PANEL: Form viewport (Centering children) */}
      <div className="w-full md:w-[55%] flex items-center justify-center p-6 bg-background">
        <div className="w-full max-w-[440px] flex flex-col items-center">
          {children}
        </div>
      </div>
    </div>
  );
}
