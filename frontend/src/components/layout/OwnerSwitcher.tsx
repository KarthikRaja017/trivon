"use client";

/**
 * Header owner switcher (superadmin only). Searchable list of owners;
 * picking one starts support mode and lands on that owner's exact
 * dashboard/screens with their data (see lib/superadmin.startViewAs).
 * Picking a different owner while already viewing-as switches
 * immediately. Rendered in both the superadmin header and the owner
 * dashboard header.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Check, ChevronDown, Eye, Loader2, Search, Users } from "lucide-react";
import { fetchOwners, startViewAs, type OwnerSummary } from "../../lib/superadmin";
import { useViewAs } from "../../lib/viewAs";
import { titleCase } from "../../lib/format";

export default function OwnerSwitcher({ compact = false }: { compact?: boolean }) {
  const viewAs = useViewAs();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const ownersQuery = useQuery({
    queryKey: ["superadmin-owners"],
    queryFn: fetchOwners,
    enabled: open,
    staleTime: 30 * 1000,
  });

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setQuery("");
      setError(null);
      // Focus search once the dropdown has painted.
      requestAnimationFrame(() => searchRef.current?.focus());
    }
  }, [open]);

  const owners = useMemo(() => {
    const all = ownersQuery.data ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter((o) =>
      [o.name, o.email, o.plan ?? ""].some((v) => v.toLowerCase().includes(q))
    );
  }, [ownersQuery.data, query]);

  const pick = async (owner: OwnerSummary) => {
    if (switchingId) return;
    if (viewAs?.id === owner.id) { setOpen(false); return; }
    setSwitchingId(owner.id);
    setError(null);
    try {
      // Drop every cached owner-scoped response before navigating so
      // nothing from the previous owner can flash on screen.
      queryClient.clear();
      await startViewAs(owner); // hard-navigates to /dashboard
    } catch {
      setSwitchingId(null);
      setError("Could not switch to this owner. Please retry.");
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={viewAs ? `Viewing as ${viewAs.name} — switch owner` : "View an owner's screens"}
        className={`flex items-center gap-2 rounded-xl border py-1.5 pl-3 pr-2.5 text-left transition-all hover:-translate-y-px focus:outline-none focus:ring-4 focus:ring-violet2-500/15 ${
          viewAs
            ? "border-violet2-500/30 bg-violet2-50 text-violet2-700"
            : "border-border bg-inputBg hover:bg-hoverBg text-textPrimary"
        }`}
      >
        <Eye size={16} className={viewAs ? "text-violet2-600" : "text-primary"} aria-hidden />
        <span className="min-w-0">
          <span className="block text-[9px] font-black uppercase tracking-widest leading-none text-textMuted">
            {viewAs ? "Viewing as" : "View owner"}
          </span>
          <span className={`block truncate text-[13px] font-bold leading-tight ${compact ? "max-w-[90px] sm:max-w-[140px]" : "max-w-[120px] sm:max-w-[170px]"}`}>
            {viewAs ? viewAs.name : "Select owner"}
          </span>
        </span>
        <ChevronDown size={14} className={`shrink-0 text-textMuted transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Owners"
          className="absolute right-0 z-50 mt-2.5 w-[340px] max-w-[92vw] origin-top-right animate-popIn overflow-hidden rounded-2xl border border-border bg-white shadow-pop"
        >
          <div className="border-b border-border/80 p-3">
            <p className="mb-2 px-1 text-[10px] font-extrabold uppercase tracking-widest text-textMuted">
              Open an owner&apos;s screens
            </p>
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" aria-hidden />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, email or plan…"
                className="input w-full py-2 pl-9 pr-3 text-[13px]"
                aria-label="Search owners"
              />
            </div>
            {error && <p className="mt-2 px-1 text-xs font-bold text-error" role="alert">{error}</p>}
          </div>

          <div className="max-h-[340px] overflow-y-auto py-1.5">
            {ownersQuery.isLoading ? (
              <p className="flex items-center justify-center gap-2 px-4 py-8 text-xs font-bold text-textMuted">
                <Loader2 size={15} className="animate-spin" aria-hidden /> Loading owners…
              </p>
            ) : ownersQuery.isError ? (
              <div className="px-4 py-6 text-center">
                <p className="text-xs font-bold text-error">Owners could not be loaded.</p>
                <button type="button" onClick={() => ownersQuery.refetch()} className="btn-secondary btn-sm mt-3">
                  Retry
                </button>
              </div>
            ) : owners.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs font-semibold text-textMuted">
                {(ownersQuery.data?.length ?? 0) === 0
                  ? "No owners registered yet."
                  : `No owners match “${query}”.`}
              </p>
            ) : (
              owners.map((o) => {
                const isCurrent = viewAs?.id === o.id;
                const switching = switchingId === o.id;
                return (
                  <button
                    key={o.id}
                    type="button"
                    role="option"
                    aria-selected={isCurrent}
                    disabled={!!switchingId}
                    onClick={() => pick(o)}
                    className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-hoverBg disabled:opacity-60 ${
                      isCurrent ? "bg-violet2-50/70" : ""
                    }`}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet2-500 to-primary font-display text-xs font-bold text-white">
                      {o.name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[13px] font-bold text-textPrimary">{o.name}</span>
                        {o.plan && <span className="badge-saffron shrink-0">{titleCase(o.plan)}</span>}
                      </span>
                      <span className="block truncate text-[11px] font-medium text-textMuted">{o.email || "—"}</span>
                      <span className="mt-0.5 flex items-center gap-3 text-[10.5px] font-bold text-textSecondary">
                        <span className="inline-flex items-center gap-1">
                          <Building2 size={11} aria-hidden />
                          {o.propertiesCount ?? "—"} {o.propertiesCount === 1 ? "property" : "properties"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users size={11} aria-hidden />
                          {o.residentsCount ?? "—"} residents
                        </span>
                        {o.subscriptionStatus && (
                          <span className={o.subscriptionStatus.toLowerCase() === "active" ? "text-green2-600" : "text-textMuted"}>
                            {titleCase(o.subscriptionStatus)}
                          </span>
                        )}
                      </span>
                    </span>
                    {switching ? (
                      <Loader2 size={16} className="shrink-0 animate-spin text-violet2-600" aria-hidden />
                    ) : isCurrent ? (
                      <Check size={16} className="shrink-0 text-violet2-600" aria-hidden />
                    ) : (
                      <Eye size={15} className="shrink-0 text-textMuted" aria-hidden />
                    )}
                  </button>
                );
              })
            )}
          </div>
          <p className="border-t border-border/80 bg-[#FFF9F3] px-4 py-2.5 text-[10.5px] font-semibold leading-relaxed text-textSecondary">
            Support mode: you see the owner&apos;s exact screens and data. Use Exit in the banner to return.
          </p>
        </div>
      )}
    </div>
  );
}
