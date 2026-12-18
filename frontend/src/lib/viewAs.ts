"use client";

/**
 * Superadmin "view as owner" (support mode) state.
 *
 * The selected owner is persisted in localStorage so it survives the
 * full-page navigation into the owner's dashboard and page reloads.
 * The axios interceptor (lib/axios.ts) reads it on every request and
 * sends `X-View-As-Owner: <owner_id>` — but only for a superadmin
 * session and never on /superadmin/* endpoints, so platform screens
 * always show platform-wide data.
 */
import { useEffect, useState } from "react";

export interface ViewAsOwner {
  id: string;
  name: string;
  email?: string;
  plan?: string | null;
}

export const VIEW_AS_STORAGE_KEY = "trivon_view_as_owner";
const VIEW_AS_EVENT = "trivon-view-as-changed";

export function getViewAs(): ViewAsOwner | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(VIEW_AS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.id) return null;
    return {
      id: String(parsed.id),
      name: String(parsed.name || "Owner"),
      email: parsed.email ? String(parsed.email) : undefined,
      plan: parsed.plan ?? null,
    };
  } catch {
    return null;
  }
}

export function setViewAs(owner: ViewAsOwner | null) {
  if (typeof window === "undefined") return;
  try {
    if (owner) localStorage.setItem(VIEW_AS_STORAGE_KEY, JSON.stringify(owner));
    else localStorage.removeItem(VIEW_AS_STORAGE_KEY);
  } catch { /* storage unavailable — header simply won't be sent */ }
  window.dispatchEvent(new CustomEvent(VIEW_AS_EVENT, { detail: owner }));
}

export function clearViewAs() {
  setViewAs(null);
}

/** Reactive view-as state for banners / switchers / nav role resolution. */
export function useViewAs(): ViewAsOwner | null {
  const [viewAs, setState] = useState<ViewAsOwner | null>(null);
  useEffect(() => {
    setState(getViewAs());
    const onChange = () => setState(getViewAs());
    window.addEventListener(VIEW_AS_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(VIEW_AS_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);
  return viewAs;
}
