"use client";

import React from "react";
import { create } from "zustand";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

/** Generic toasts. Call `toast.success("Saved")` / `toast.error("...")`
 *  from anywhere; <ToastViewport/> is mounted once in the root layout.
 *  Only call after the underlying action actually succeeded/failed. */
type Kind = "success" | "error" | "info";
interface ToastItem { id: number; kind: Kind; title: string; message?: string }

const useToastStore = create<{ items: ToastItem[]; push: (t: Omit<ToastItem, "id">) => void; dismiss: (id: number) => void }>(
  (set) => ({
    items: [],
    push: (t) => {
      const id = Date.now() + Math.random();
      set((s) => ({ items: [...s.items.slice(-3), { ...t, id }] }));
      setTimeout(() => set((s) => ({ items: s.items.filter((i) => i.id !== id) })), 5000);
    },
    dismiss: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
  })
);

export const toast = {
  success: (title: string, message?: string) => useToastStore.getState().push({ kind: "success", title, message }),
  error: (title: string, message?: string) => useToastStore.getState().push({ kind: "error", title, message }),
  info: (title: string, message?: string) => useToastStore.getState().push({ kind: "info", title, message }),
};

const STYLE: Record<Kind, { icon: typeof Info; chip: string }> = {
  success: { icon: CheckCircle2, chip: "bg-green2-50 text-green2-600" },
  error: { icon: AlertCircle, chip: "bg-rose2-50 text-rose2-600" },
  info: { icon: Info, chip: "bg-blue2-50 text-blue2-600" },
};

export default function ToastViewport() {
  const { items, dismiss } = useToastStore();
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[9999] flex w-[min(92vw,360px)] flex-col gap-2.5" aria-live="polite">
      {items.map((t) => {
        const { icon: Icon, chip } = STYLE[t.kind];
        return (
          <div key={t.id} className="card pointer-events-auto flex items-start gap-3 p-4 shadow-pop animate-toastIn">
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${chip}`}>
              <Icon size={18} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-textPrimary">{t.title}</span>
              {t.message && <span className="mt-0.5 block text-xs leading-relaxed text-textSecondary">{t.message}</span>}
            </span>
            <button onClick={() => dismiss(t.id)} aria-label="Dismiss"
              className="rounded-lg p-1 text-textMuted hover:bg-hoverBg hover:text-textPrimary">
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
