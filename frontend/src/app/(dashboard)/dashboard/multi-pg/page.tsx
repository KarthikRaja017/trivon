"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Plus,
  CheckCircle2,
  MapPin,
  BedDouble,
  Home,
  ChevronRight,
  X,
  Wifi,
  UtensilsCrossed,
  AirVent,
  Shield,
  Zap,
  Car,
  Loader2,
  RefreshCw,
  Trash2,
  Edit2,
  MoreVertical,
  PowerOff,
  Settings,
} from "lucide-react";
import { usePG } from "../../../../hooks/usePG";
import { PGProperty } from "../../../../types";
import Portal from "../../../../components/ui/Portal";

// ─── Amenity configuration ─────────────────────────────────────────────────────
const AMENITY_OPTIONS = [
  { value: "wifi", label: "WiFi", icon: Wifi },
  { value: "food", label: "Meals", icon: UtensilsCrossed },
  { value: "ac", label: "AC", icon: AirVent },
  { value: "security", label: "Security", icon: Shield },
  { value: "power_backup", label: "Power Backup", icon: Zap },
  { value: "parking", label: "Parking", icon: Car },
];

// ─── Add Property Modal ────────────────────────────────────────────────────────
interface AddPropertyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (data: Partial<PGProperty>) => Promise<unknown>;
  isCreating: boolean;
  propertyToEdit?: PGProperty | null;
  onUpdate?: (id: string, data: Partial<PGProperty>) => Promise<unknown>;
  isUpdating?: boolean;
}

function AddPropertyModal({ isOpen, onClose, onCreate, isCreating, propertyToEdit, onUpdate, isUpdating }: AddPropertyModalProps) {
  const [form, setForm] = useState({
    name: "",
    address: "",
    city: "",
    pincode: "",
    total_floors: "1",
  });
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (propertyToEdit && isOpen) {
      setForm({
        name: propertyToEdit.name || "",
        address: propertyToEdit.address || "",
        city: propertyToEdit.city || "",
        pincode: propertyToEdit.pincode || "",
        total_floors: String(propertyToEdit.total_floors || 1),
      });
      setSelectedAmenities(propertyToEdit.amenities || []);
    } else if (isOpen) {
      setForm({ name: "", address: "", city: "", pincode: "", total_floors: "1" });
      setSelectedAmenities([]);
    }
  }, [propertyToEdit, isOpen]);

  if (!isOpen) return null;

  const toggle = (val: string) =>
    setSelectedAmenities((prev) =>
      prev.includes(val) ? prev.filter((a) => a !== val) : [...prev, val]
    );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const payload = {
        name: form.name.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        pincode: form.pincode.trim(),
        total_floors: parseInt(form.total_floors) || 1,
        amenities: selectedAmenities,
      };

      if (propertyToEdit && onUpdate) {
        await onUpdate(propertyToEdit.id, payload);
      } else {
        await onCreate({
          ...payload,
          total_rooms: 0,
          total_beds: 0,
        });
      }
      
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setError(null);
        setForm({ name: "", address: "", city: "", pincode: "", total_floors: "1" });
        setSelectedAmenities([]);
        onClose();
      }, 1200);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to save property. Please check your connection and try again.";
      setError(msg);
    }
  };

  return (
    <Portal>
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div onClick={onClose} className="absolute inset-0 bg-black/40 backdrop-blur-md" />
      <div className="relative bg-white w-full max-w-lg rounded-2xl border border-border shadow-2xl p-6 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-border/80">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary/10 text-primary rounded-lg flex items-center justify-center">
              <Plus size={16} />
            </div>
            <div>
              <h3 className="font-bold text-textPrimary text-base uppercase tracking-wider">
                {propertyToEdit ? "Edit Property" : "Add Property"}
              </h3>
              <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
                {propertyToEdit ? "Update PG Details" : "Register a New PG"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-hoverBg text-textSecondary rounded-xl transition-colors outline-none"
          >
            <X size={18} />
          </button>
        </div>

        {success ? (
          <div className="py-14 text-center">
            <div className="w-14 h-14 bg-success/10 text-success flex items-center justify-center rounded-full mx-auto mb-4 text-2xl font-black">
              ✓
            </div>
            <h5 className="font-extrabold text-success text-sm uppercase tracking-widest mb-1">
              {propertyToEdit ? "Property Updated!" : "Property Created!"}
            </h5>
            {!propertyToEdit && (
              <p className="text-xs text-textSecondary font-semibold">Sent to Super Admin for approval.</p>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-4 text-xs">
            {/* Error Banner */}
            {error && (
              <div className="bg-[#FFF1F0] border border-[#FF3B30]/20 rounded-xl p-3 flex items-start gap-2">
                <span className="text-[#FF3B30] text-sm font-bold shrink-0">⚠</span>
                <p className="text-[11px] font-bold text-[#FF3B30] leading-relaxed">{error}</p>
              </div>
            )}
            {/* Name */}
            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                Property Name *
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Trivon Premium Hostel"
                className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors"
              />
            </div>

            {/* Address */}
            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                Full Address *
              </label>
              <textarea
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                rows={2}
                placeholder="e.g. 45, 2nd Main, Koramangala 5th Block"
                className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors resize-none"
              />
            </div>

            {/* City + Pincode */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                  City *
                </label>
                <input
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Bengaluru"
                  className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                  Pincode *
                </label>
                <input
                  required
                  value={form.pincode}
                  onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                  placeholder="560034"
                  className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors"
                />
              </div>
            </div>

            {/* Floors */}
            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                Total Floors
              </label>
              <input
                type="number"
                min={1}
                required
                value={form.total_floors}
                onChange={(e) => setForm({ ...form, total_floors: e.target.value })}
                placeholder="1"
                className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors"
              />
            </div>

            {/* Amenities */}
            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-2">
                Amenities
              </label>
              <div className="grid grid-cols-3 gap-2">
                {AMENITY_OPTIONS.map(({ value, label, icon: Icon }) => {
                  const active = selectedAmenities.includes(value);
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => toggle(value)}
                      className={`flex flex-col items-center gap-1 py-2.5 rounded-xl border text-[10px] font-bold uppercase tracking-wider transition-all outline-none ${
                        active
                          ? "border-primary bg-primary/8 text-primary"
                          : "border-border bg-[#F8F9FC] text-textSecondary hover:border-primary/40"
                      }`}
                    >
                      <Icon size={14} />
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-2.5 pt-2 border-t border-border/60">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 border border-border hover:bg-hoverBg text-textSecondary rounded-xl font-bold uppercase tracking-wider transition-colors outline-none"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreating || isUpdating}
                className="bg-primary hover:bg-primary/90 text-white px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none disabled:opacity-60 flex items-center gap-2"
              >
                {(isCreating || isUpdating) && <Loader2 size={14} className="animate-spin" />}
                {(isCreating || isUpdating) ? "Saving..." : propertyToEdit ? "Save Changes" : "Create Property"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
    </Portal>
  );
}

// ─── Property Card ──────────────────────────────────────────────────────────────
interface PropertyCardProps {
  property: PGProperty;
  isActive: boolean;
  onSelect: () => void;
  isSelecting: boolean;
  onDelete: () => void;
  isDeleting: boolean;
  onEdit: () => void;
}

function PropertyCard({ property, isActive, onSelect, isSelecting, onDelete, isDeleting, onEdit }: PropertyCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const amenityMap: Record<string, { label: string; icon: React.ElementType }> = {
    wifi: { label: "WiFi", icon: Wifi },
    food: { label: "Meals", icon: UtensilsCrossed },
    ac: { label: "AC", icon: AirVent },
    security: { label: "Security", icon: Shield },
    power_backup: { label: "Power", icon: Zap },
    parking: { label: "Parking", icon: Car },
  };

  return (
    <div
      className={`bg-white rounded-2xl border transition-all duration-200 shadow-sm flex flex-col overflow-hidden ${
        isActive
          ? "border-primary ring-2 ring-primary/15 shadow-primary/10"
          : "border-border hover:border-primary/30 hover:shadow-md"
      }`}
    >
      {/* Active ribbon */}
      {isActive && (
        <div className="bg-primary px-4 py-1.5 flex items-center gap-1.5">
          <CheckCircle2 size={12} className="text-white" />
          <span className="text-white text-[10px] font-extrabold uppercase tracking-widest">
            Active Property
          </span>
        </div>
      )}

      <div className="p-5 flex flex-col gap-4 flex-1">
        {/* Title row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <h3 className="font-extrabold text-textPrimary text-base leading-tight truncate">
              {property.name}
            </h3>
            <div className="flex items-center gap-1 mt-1 text-textMuted">
              <MapPin size={11} />
              <span className="text-[11px] font-semibold truncate">
                {property.city}, {property.pincode}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 relative" ref={menuRef}>
            <div className="w-10 h-10 bg-primary/10 text-primary flex items-center justify-center rounded-xl">
              <Building2 size={18} />
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen(!menuOpen);
              }}
              className="w-8 h-8 flex items-center justify-center text-textSecondary hover:bg-hoverBg rounded-xl transition-all"
            >
              <MoreVertical size={18} />
            </button>

            {menuOpen && (
              <div className="absolute top-10 right-0 w-44 bg-white border border-border rounded-xl shadow-lg z-20 py-1.5 overflow-hidden animate-fadeIn text-left">
                <button
                  onClick={(e) => { e.stopPropagation(); setMenuOpen(false); onEdit(); }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-textPrimary hover:bg-hoverBg flex items-center gap-2.5 transition-colors"
                >
                  <Edit2 size={14} className="text-textSecondary" /> Edit Property
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); setMenuOpen(false); alert("Disabling properties is coming soon!"); }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-textPrimary hover:bg-hoverBg flex items-center gap-2.5 transition-colors"
                >
                  <PowerOff size={14} className="text-[#FF8C42]" /> Make Inactive
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); setMenuOpen(false); alert("Advanced settings coming soon!"); }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-textPrimary hover:bg-hoverBg flex items-center gap-2.5 transition-colors"
                >
                  <Settings size={14} className="text-textSecondary" /> Other Options
                </button>
                <div className="h-px bg-border/50 my-1" />
                <button
                  onClick={(e) => { e.stopPropagation(); setMenuOpen(false); onDelete(); }}
                  disabled={isDeleting}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-[#FF3B30] hover:bg-[#FF3B30]/10 flex items-center gap-2.5 transition-colors disabled:opacity-50"
                >
                  {isDeleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />} 
                  {isDeleting ? "Deleting..." : "Delete Property"}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-[#F8F9FC] rounded-xl px-3 py-2.5">
            <div className="flex items-center gap-1 mb-0.5">
              <Home size={11} className="text-textMuted" />
              <span className="text-[9px] font-extrabold text-textMuted uppercase tracking-widest">
                Rooms
              </span>
            </div>
            <span className="text-xl font-black text-textPrimary">{property.total_rooms}</span>
          </div>
          <div className="bg-[#F8F9FC] rounded-xl px-3 py-2.5">
            <div className="flex items-center gap-1 mb-0.5">
              <BedDouble size={11} className="text-textMuted" />
              <span className="text-[9px] font-extrabold text-textMuted uppercase tracking-widest">
                Beds
              </span>
            </div>
            <span className="text-xl font-black text-textPrimary">{property.total_beds}</span>
          </div>
        </div>

        {/* Amenities */}
        {property.amenities && property.amenities.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {property.amenities.map((a) => {
              const config = amenityMap[a];
              if (!config) return null;
              const Icon = config.icon;
              return (
                <span
                  key={a}
                  className="inline-flex items-center gap-1 bg-primary/6 text-primary text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full"
                >
                  <Icon size={10} />
                  {config.label}
                </span>
              );
            })}
          </div>
        )}

        {/* Address preview */}
        <p className="text-[11px] text-textMuted font-medium leading-snug line-clamp-2 flex-1">
          {property.address}
        </p>

        {/* Action */}
        <div className="pt-3 border-t border-border/70 flex flex-col gap-2">
          {isActive ? (
            <div className="flex items-center justify-center gap-1.5 text-primary text-xs font-extrabold uppercase tracking-widest py-2.5">
              <CheckCircle2 size={14} />
              Currently Active
            </div>
          ) : (
            <button
              onClick={onSelect}
              disabled={isSelecting}
              className="w-full flex items-center justify-center gap-1.5 bg-primary/8 hover:bg-primary text-primary hover:text-white py-2.5 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all duration-200 outline-none disabled:opacity-60"
            >
              {isSelecting ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <ChevronRight size={13} />
              )}
              {isSelecting ? "Switching..." : "Switch to This PG"}
            </button>
          )}

          <Link
            href={`/dashboard/multi-pg/${property.id}`}
            className="w-full flex items-center justify-center gap-1.5 bg-[#F8F9FC] border border-border hover:border-primary/40 text-textSecondary hover:text-primary py-2.5 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all duration-200 outline-none"
          >
            <Building2 size={13} />
            Manage Layout (Floors & Rooms)
          </Link>
        </div>
      </div>
    </div>
  );
}

// ─── Empty State ────────────────────────────────────────────────────────────────
function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
      <div className="w-20 h-20 bg-primary/8 text-primary flex items-center justify-center rounded-2xl mb-5">
        <Building2 size={36} />
      </div>
      <h3 className="font-extrabold text-textPrimary text-xl mb-2 tracking-tight">
        No Properties Yet
      </h3>
      <p className="text-textSecondary text-sm max-w-sm leading-relaxed mb-6">
        Add your first PG property to get started. Once created, you can manage staff, residents, and finances for each property.
      </p>
      <button
        onClick={onAdd}
        className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-white px-6 py-3 rounded-xl font-bold uppercase tracking-wider transition-colors"
      >
        <Plus size={16} />
        Add Your First Property
      </button>
    </div>
  );
}

// ─── Summary Bar ────────────────────────────────────────────────────────────────
function SummaryBar({ properties }: { properties: PGProperty[] }) {
  const totalRooms = properties.reduce((s, p) => s + (p.total_rooms || 0), 0);
  const totalBeds = properties.reduce((s, p) => s + (p.total_beds || 0), 0);

  return (
    <div className="grid grid-cols-3 gap-4">
      {[
        { label: "Properties", value: properties.length, color: "text-primary", bg: "#EEF3FF" },
        { label: "Total Rooms", value: totalRooms, color: "text-[#FF8C42]", bg: "#FFF4EC" },
        { label: "Total Beds", value: totalBeds, color: "text-[#34C759]", bg: "#EDFDF3" },
      ].map(({ label, value, color, bg }) => (
        <div
          key={label}
          className="bg-white rounded-2xl border border-border/80 shadow-sm p-4 text-center select-none"
          style={{ borderTop: `3px solid ${bg === "#EEF3FF" ? "#4F7CFF" : bg === "#FFF4EC" ? "#FF8C42" : "#34C759"}` }}
        >
          <p className="text-[10px] font-extrabold text-textMuted uppercase tracking-widest mb-1">
            {label}
          </p>
          <p className={`text-3xl font-black ${color} tracking-tight`}>{value}</p>
        </div>
      ))}
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
export default function MultiPGPage() {
  const router = useRouter();
  const { properties, isLoading, isError, refetch, currentPG, createProperty, isCreating, selectProperty, isSelecting, deleteProperty, updateProperty, isUpdating } = usePG();
  const [addOpen, setAddOpen] = useState(false);
  const [selectingId, setSelectingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [propertyToEdit, setPropertyToEdit] = useState<PGProperty | null>(null);

  const handleCreateProperty = async (data: Partial<PGProperty>) => {
    const newPg = await createProperty(data);
    if (newPg && newPg.id) {
      router.push(`/dashboard/multi-pg/${newPg.id}`);
    }
    return newPg;
  };

  const handleEditProperty = async (id: string, data: Partial<PGProperty>) => {
    return await updateProperty({ id, data });
  };

  const handleSelect = async (pgId: string) => {
    setSelectingId(pgId);
    try {
      await selectProperty(pgId);
    } finally {
      setSelectingId(null);
    }
  };

  const handleDelete = async (pgId: string, pgName: string) => {
    if (confirm(`Are you sure you want to delete ${pgName}? This action cannot be undone.`)) {
      setDeletingId(pgId);
      try {
        await deleteProperty(pgId);
      } finally {
        setDeletingId(null);
      }
    }
  };

  return (
    <>
      <div className="space-y-8 animate-fadeIn">
        {/* Page Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <span className="text-[10px] font-extrabold text-accent uppercase tracking-widest">
            Multi-PG Management
          </span>
          <h1 className="font-extrabold text-3xl text-textPrimary tracking-tight mt-1">
            Portfolio Manager
          </h1>
          <p className="text-textSecondary text-sm max-w-xl mt-1">
            Manage all your PG properties from one place. Add properties, switch your active PG, and track consolidated stats.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => refetch()}
            className="p-2.5 border border-border bg-white hover:bg-hoverBg text-textSecondary rounded-xl transition-colors outline-none"
            title="Refresh"
          >
            <RefreshCw size={16} />
          </button>
          <button
            onClick={() => setAddOpen(true)}
            className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-white px-4 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors shadow-sm text-xs"
          >
            <Plus size={15} />
            Add Property
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      {properties.length > 0 && <SummaryBar properties={properties} />}

      {/* Content */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <Loader2 size={32} className="animate-spin text-primary" />
          <p className="text-textMuted text-sm font-semibold">Loading your properties...</p>
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="w-16 h-16 bg-danger/10 text-danger flex items-center justify-center rounded-2xl text-2xl">⚠</div>
          <p className="text-textPrimary font-bold">Failed to load properties</p>
          <button
            onClick={() => refetch()}
            className="text-primary text-sm font-bold hover:underline underline-offset-4"
          >
            Try again
          </button>
        </div>
      ) : properties.length === 0 ? (
        <div className="bg-white rounded-2xl border border-border shadow-sm">
          <EmptyState onAdd={() => setAddOpen(true)} />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {properties.map((p) => (
            <PropertyCard
              key={p.id}
              property={p}
              isActive={currentPG?.id === p.id}
              onSelect={() => handleSelect(p.id)}
              isSelecting={isSelecting && selectingId === p.id}
              onDelete={() => handleDelete(p.id, p.name)}
              isDeleting={deletingId === p.id}
              onEdit={() => {
                setPropertyToEdit(p);
                setAddOpen(true);
              }}
            />
          ))}

          {/* Add new card */}
          <button
            onClick={() => setAddOpen(true)}
            className="bg-white rounded-2xl border border-dashed border-primary/30 hover:border-primary hover:bg-primary/4 transition-all flex flex-col items-center justify-center gap-3 py-12 text-textSecondary hover:text-primary outline-none group"
          >
            <div className="w-12 h-12 rounded-xl border-2 border-dashed border-current flex items-center justify-center group-hover:scale-105 transition-transform">
              <Plus size={20} />
            </div>
            <span className="text-xs font-extrabold uppercase tracking-wider">Add Property</span>
          </button>
        </div>
      )}
      </div>

      {/* Add Property Modal */}
      <AddPropertyModal
        isOpen={addOpen}
        onClose={() => {
          setAddOpen(false);
          setPropertyToEdit(null);
        }}
        onCreate={handleCreateProperty}
        isCreating={isCreating}
        propertyToEdit={propertyToEdit}
        onUpdate={handleEditProperty}
        isUpdating={isUpdating}
      />
    </>
  );
}
