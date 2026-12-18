"use client";

import React from "react";
import { ArrowLeft, Home } from "lucide-react";
import { useRouter } from "next/navigation";
import { Illustration } from "../illustrations/Illustrations";

export default function Forbidden() {
  const router = useRouter();
  return (
    <div className="flex min-h-[70vh] animate-fadeIn select-none flex-col items-center justify-center px-4 text-center">
      <Illustration name="security" className="w-56 max-w-full" />
      <span className="badge-rose mt-4">403 · Forbidden</span>
      <h2 className="mt-3 max-w-md font-display text-2xl font-bold tracking-tight text-textPrimary">
        This module is restricted for your role
      </h2>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-textSecondary">
        Your account role doesn&apos;t have access to this area. If you think
        this is a mistake, ask your PG owner to update your role.
      </p>
      <div className="mt-7 flex flex-col gap-3 sm:flex-row">
        <button onClick={() => router.back()} className="btn-secondary">
          <ArrowLeft size={15} aria-hidden /> Go back
        </button>
        <button onClick={() => router.push("/dashboard")} className="btn-primary">
          <Home size={15} aria-hidden /> Go to dashboard
        </button>
      </div>
    </div>
  );
}
