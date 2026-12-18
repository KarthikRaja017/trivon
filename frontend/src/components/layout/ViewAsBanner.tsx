"use client";

/**
 * Persistent support-mode banner, shown on every screen (owner
 * dashboard shell and superadmin shell) while a superadmin is
 * viewing as an owner. Exit ends view-as and returns to /superadmin.
 */
import React, { useState } from "react";
import { Eye, Loader2, LogOut } from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { useViewAs } from "../../lib/viewAs";
import { stopViewAs } from "../../lib/superadmin";

export default function ViewAsBanner() {
  const user = useAuthStore((s) => s.user);
  const viewAs = useViewAs();
  const [exiting, setExiting] = useState(false);

  if (user?.role !== "superadmin" || !viewAs) return null;

  return (
    <div
      role="status"
      className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-violet2-500/25 bg-gradient-to-r from-violet2-50 via-white to-primary-50 px-4 py-3 shadow-card animate-fadeIn"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet2-500 text-white shadow-pop">
        <Eye size={17} aria-hidden />
      </span>
      <p className="min-w-0 flex-1 text-sm text-textPrimary">
        <span className="font-display font-bold">
          Viewing as {viewAs.name}
        </span>{" "}
        <span className="badge-violet align-middle">Support mode</span>
        <span className="mt-0.5 block text-xs font-medium text-textSecondary sm:mt-0 sm:inline">
          {" "}— these are {viewAs.name.split(" ")[0]}&apos;s exact screens and data.
          Switch owner anytime from the header.
        </span>
      </p>
      <button
        type="button"
        disabled={exiting}
        onClick={async () => {
          setExiting(true);
          await stopViewAs(); // hard-navigates back to /superadmin
        }}
        className="btn-primary btn-sm shrink-0"
      >
        {exiting ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <LogOut size={14} aria-hidden />}
        {exiting ? "Exiting…" : "Exit"}
      </button>
    </div>
  );
}
