"use client";

import React, { useState } from "react";
import {
  Wrench,
  Plus,
  Search,
  Phone,
  MapPin,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Star,
  Users,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  MoreVertical,
  Droplets,
  Zap,
  Hammer,
  Wifi,
  Bug,
  Package,
  Shield,
  LayoutGrid,
  Edit2,
  Trash2,
  Coins,
  Calendar,
} from "lucide-react";

import { useMaintenanceRequests } from "../../../../hooks/maintenance/useMaintenanceRequests";
import { useVendors } from "../../../../hooks/maintenance/useVendors";
import { useMaintenanceStats } from "../../../../hooks/maintenance/useMaintenanceStats";
import { useAuthStore } from "../../../../store/authStore";
import { useResidentById } from "../../../../hooks/residents/useResidentById";

import MaintenanceStatCards from "../../../../components/maintenance/MaintenanceStatCards";
import PriorityBadge from "../../../../components/maintenance/PriorityBadge";
import RequestStatusBadge from "../../../../components/maintenance/RequestStatusBadge";
import AddRequestModal from "../../../../components/maintenance/AddRequestModal";
import AddVendorModal from "../../../../components/maintenance/AddVendorModal";
import ElectricityBillManager from "../../../../components/maintenance/ElectricityBillManager";
import CleaningScheduleManager from "../../../../components/maintenance/CleaningScheduleManager";

import { MaintenanceRequest, VendorContact } from "../../../../types/maintenance";

// ---------- Category Icon Map ----------
const CategoryIcon: Record<string, React.ElementType> = {
  plumbing: Droplets,
  electrical: Zap,
  carpentry: Hammer,
  internet: Wifi,
  pest_control: Bug,
  appliance: Package,
  security: Shield,
  other: LayoutGrid,
  cleaning: Package,
};

const categoryLabel: Record<string, string> = {
  plumbing: "Plumbing",
  electrical: "Electrical",
  carpentry: "Carpentry",
  internet: "Internet",
  pest_control: "Pest Control",
  appliance: "Appliance",
  security: "Security",
  cleaning: "Cleaning",
  other: "Other",
};

const categoryColors: Record<string, { bg: string; color: string }> = {
  plumbing: { bg: "#EEF3FF", color: "#4F7CFF" },
  electrical: { bg: "#FFF8ED", color: "#FFB800" },
  carpentry: { bg: "#FFF1F0", color: "#FF8C42" },
  internet: { bg: "#F0FFF4", color: "#34C759" },
  pest_control: { bg: "#FFF1F0", color: "#FF3B30" },
  appliance: { bg: "#F5F3FF", color: "#8B5CF6" },
  security: { bg: "#EEF3FF", color: "#4F7CFF" },
  cleaning: { bg: "#ECFEFF", color: "#06B6D4" },
  other: { bg: "#F3F4F6", color: "#6B7280" },
};

// ---------- Update Status Modal ----------
interface UpdateStatusModalProps {
  request: MaintenanceRequest;
  isOpen: boolean;
  onClose: () => void;
  onUpdate: (id: string, status: string, note?: string, actualCost?: number) => void;
}

function UpdateStatusModal({ request, isOpen, onClose, onUpdate }: UpdateStatusModalProps) {
  const [status, setStatus] = useState(request.status);
  const [note, setNote] = useState("");
  const [actualCost, setActualCost] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const validStatuses = ["assigned", "in_progress", "on_hold", "resolved", "closed", "cancelled"];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => {
      onUpdate(request.id, status, note, actualCost);
      setLoading(false);
      setSuccess(true);
      setTimeout(() => { setSuccess(false); setNote(""); onClose(); }, 1000);
    }, 700);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none">
      <div onClick={onClose} className="absolute inset-0 bg-black/40 backdrop-blur-md" />
      <div className="relative bg-white w-full max-w-md rounded-2xl border border-border shadow-2xl p-6">
        <div className="flex items-center justify-between pb-4 border-b border-border/80 mb-4">
          <div>
            <h3 className="font-bold text-textPrimary text-sm uppercase tracking-wider">Update Status</h3>
            <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5 truncate max-w-[280px]">{request.title}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-hoverBg text-textSecondary rounded-xl transition-colors outline-none">✕</button>
        </div>
        {success ? (
          <div className="py-10 text-center">
            <div className="w-12 h-12 bg-success/8 text-success flex items-center justify-center rounded-full mx-auto mb-3 text-xl">✓</div>
            <p className="font-extrabold text-success text-xs uppercase tracking-widest">Status Updated!</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 text-xs font-sans">
            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">New Status</label>
              <div className="grid grid-cols-3 gap-2">
                {validStatuses.map(s => (
                  <button key={s} type="button" onClick={() => setStatus(s as MaintenanceRequest["status"])}
                    className={`py-2 rounded-xl border text-[9px] font-bold uppercase tracking-wider transition-colors outline-none ${
                      status === s ? "border-primary bg-primary text-white" : "border-border bg-[#F8F9FC] text-textSecondary"
                    }`}>
                    {s.replace("_", " ")}
                  </button>
                ))}
              </div>
            </div>
            {(status === "resolved" || status === "closed") && (
              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Actual Cost (₹)</label>
                <input type="number" min={0} value={actualCost || ""} onChange={e => setActualCost(Number(e.target.value))}
                  placeholder="Final repair/service cost"
                  className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors font-mono" />
              </div>
            )}
            <div>
              <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Resolution Note</label>
              <textarea value={note} onChange={e => setNote(e.target.value)} rows={3}
                placeholder="Describe what was done or why it's on hold..."
                className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors resize-none" />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-border/60">
              <button type="button" onClick={onClose}
                className="px-4 py-2.5 border border-border hover:bg-hoverBg text-textSecondary rounded-xl font-bold uppercase tracking-wider transition-colors outline-none">Cancel</button>
              <button type="submit" disabled={loading}
                className="bg-primary hover:bg-primary/90 text-white px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none disabled:opacity-60">
                {loading ? "Updating..." : "Update Status"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// ---------- Request Card ----------
function RequestCard({
  request,
  onUpdateStatus,
  isAdmin = true,
}: {
  request: MaintenanceRequest;
  onUpdateStatus: (req: MaintenanceRequest) => void;
  isAdmin?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const CatIcon = CategoryIcon[request.category] || Package;
  const catColors = categoryColors[request.category] || categoryColors.other;
  const timeAgo = request.created_at
    ? new Date(request.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    : "—";

  return (
    <div className="bg-white rounded-2xl border border-border/80 shadow-sm overflow-hidden transition-all">
      <div className="p-4 flex gap-4">
        {/* Category Icon */}
        <div
          className="w-10 h-10 flex items-center justify-center rounded-xl shrink-0"
          style={{ backgroundColor: catColors.bg }}
        >
          <CatIcon size={18} style={{ color: catColors.color }} className="stroke-[2.3]" />
        </div>

        {/* Main Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-bold text-textPrimary text-sm leading-tight truncate">
                {request.title}
              </h3>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <span className="text-[10px] font-bold text-textMuted uppercase tracking-wider">
                  Room {request.room}
                </span>
                <span className="text-textMuted text-[10px]">·</span>
                <span className="text-[10px] font-bold text-textMuted uppercase tracking-wider">
                  {request.resident_name}
                </span>
                <span className="text-textMuted text-[10px]">·</span>
                <span className="text-[10px] font-bold text-textMuted uppercase tracking-wider">
                  {timeAgo}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <PriorityBadge priority={request.priority} />
              <RequestStatusBadge status={request.status} />
            </div>
          </div>

          {/* Description preview */}
          <p className="text-xs text-textSecondary mt-2 leading-relaxed line-clamp-2">
            {request.description}
          </p>

          {/* Footer Actions */}
          <div className="flex items-center justify-between mt-3">
            <div className="flex items-center gap-3 text-[10px] font-bold text-textMuted uppercase tracking-wider">
              {request.assigned_to && (
                <span className="flex items-center gap-1">
                  <Users size={10} className="stroke-[2.5]" />
                  {request.assigned_to}
                </span>
              )}
              {request.estimated_cost && (
                <span className="flex items-center gap-1">
                  Est: ₹{request.estimated_cost.toLocaleString("en-IN")}
                </span>
              )}
              {request.actual_cost && (
                <span className="flex items-center gap-1 text-success">
                  Actual: ₹{request.actual_cost.toLocaleString("en-IN")}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {isAdmin && request.status !== "resolved" && request.status !== "closed" && request.status !== "cancelled" && (
                <button
                  onClick={() => onUpdateStatus(request)}
                  className="flex items-center gap-1 px-3 py-1.5 bg-primary/8 hover:bg-primary/15 text-primary rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors outline-none"
                >
                  <Wrench size={11} /> Update
                </button>
              )}
              {request.resident_rating && (
                <div className="flex items-center gap-0.5 px-2 py-1.5 bg-warning/8 text-warning rounded-lg text-[10px] font-bold">
                  <Star size={11} className="fill-current" /> {request.resident_rating}
                </div>
              )}
              <button
                onClick={() => setExpanded(!expanded)}
                className="p-1.5 hover:bg-hoverBg text-textMuted rounded-lg transition-colors outline-none"
              >
                {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Expanded Detail Panel */}
      {expanded && (
        <div className="border-t border-border/60 bg-hoverBg/20 px-4 py-3 space-y-2">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <p className="text-[9px] font-extrabold text-textMuted uppercase tracking-widest mb-0.5">Category</p>
              <p className="font-bold text-textSecondary">{categoryLabel[request.category] || request.category}</p>
            </div>
            <div>
              <p className="text-[9px] font-extrabold text-textMuted uppercase tracking-widest mb-0.5">Due Date</p>
              <p className="font-bold text-textSecondary">{request.due_date || "—"}</p>
            </div>
            <div>
              <p className="text-[9px] font-extrabold text-textMuted uppercase tracking-widest mb-0.5">Vendor</p>
              <p className="font-bold text-textSecondary">{request.vendor_name || "—"}</p>
            </div>
            <div>
              <p className="text-[9px] font-extrabold text-textMuted uppercase tracking-widest mb-0.5">Resolved</p>
              <p className="font-bold text-textSecondary">{request.resolved_at ? new Date(request.resolved_at).toLocaleDateString("en-IN") : "—"}</p>
            </div>
          </div>
          {request.resolution_notes && (
            <div className="mt-2 bg-white rounded-xl border border-border/50 p-3 text-xs text-textSecondary leading-relaxed">
              <span className="text-[9px] font-extrabold text-textMuted uppercase tracking-widest block mb-1">Resolution Notes</span>
              {request.resolution_notes}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------- Vendor Card ----------
function VendorCard({
  vendor,
  onEdit,
  onDelete,
}: {
  vendor: VendorContact;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const CatIcon = CategoryIcon[vendor.specialty] || Package;
  const catColors = categoryColors[vendor.specialty] || categoryColors.other;

  return (
    <div className="bg-white rounded-2xl border border-border/80 shadow-sm p-4 flex flex-col justify-between select-none">
      <div className="flex gap-4">
        <div
          className="w-10 h-10 flex items-center justify-center rounded-xl shrink-0"
          style={{ backgroundColor: catColors.bg }}
        >
          <CatIcon size={18} style={{ color: catColors.color }} className="stroke-[2.3]" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-bold text-textPrimary text-sm truncate">{vendor.name}</h3>
              <span className="text-[9px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-full mt-1 inline-block"
                style={{ backgroundColor: catColors.bg, color: catColors.color }}>
                {categoryLabel[vendor.specialty] || vendor.specialty}
              </span>
            </div>
            <span className={`text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full shrink-0 ${
              vendor.is_active ? "bg-[#EDFDF3] text-[#34C759]" : "bg-gray-100 text-gray-500"
            }`}>
              {vendor.is_active ? "Active" : "Inactive"}
            </span>
          </div>
          <div className="mt-2 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-textSecondary">
              <Phone size={11} className="shrink-0 text-textMuted" />
              {vendor.phone}
            </div>
            {vendor.address && (
              <div className="flex items-center gap-1.5 text-xs font-semibold text-textSecondary">
                <MapPin size={11} className="shrink-0 text-textMuted" />
                <span className="truncate">{vendor.address}</span>
              </div>
            )}
          </div>
          {vendor.notes && (
            <p className="text-[10px] text-textMuted mt-2 leading-relaxed line-clamp-2">{vendor.notes}</p>
          )}
        </div>
      </div>
      
      {/* Edit/Delete Actions */}
      <div className="flex items-center justify-end gap-2 mt-4 pt-3 border-t border-border/60">
        <button
          onClick={onEdit}
          className="flex items-center gap-1 px-3 py-1.5 bg-primary/8 hover:bg-primary/15 text-primary rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-colors outline-none"
        >
          <Edit2 size={11} className="stroke-[2.5]" />
          Edit
        </button>
        <button
          onClick={onDelete}
          className="flex items-center gap-1 px-3 py-1.5 bg-danger/8 hover:bg-danger/15 text-danger rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-colors outline-none"
        >
          <Trash2 size={11} className="stroke-[2.5]" />
          Delete
        </button>
      </div>
    </div>
  );
}

// ---------- MAIN PAGE COMPONENT ----------
type Tab = "requests" | "vendors" | "electricity" | "cleaning";

export default function MaintenancePage() {
  const [activeTab, setActiveTab] = useState<Tab>("requests");
  const [showAddRequest, setShowAddRequest] = useState(false);
  const [showAddVendor, setShowAddVendor] = useState(false);
  const [editVendorTarget, setEditVendorTarget] = useState<VendorContact | null>(null);
  const [updateTarget, setUpdateTarget] = useState<MaintenanceRequest | null>(null);

  const { user } = useAuthStore();
  const isResident = user?.role === "resident";
  const { data: residentData } = useResidentById(isResident ? (user?.id || "") : "");

  const [filters, setFilters] = useState({
    status: "all",
    priority: "all",
    category: "all",
    search: "",
  });

  const [vendorSearch, setVendorSearch] = useState("");

  const { requests, loading, addRequest, updateStatus } = useMaintenanceRequests({
    status: filters.status,
    priority: filters.priority,
    category: filters.category,
    search: filters.search,
  });

  const { vendors, addVendor, updateVendor, deleteVendor } = useVendors();
  const { stats } = useMaintenanceStats();

  const filteredRequests = isResident
    ? requests.filter(r => r.resident_id === user?.id || r.room === residentData?.room?.room_number)
    : requests;

  const filteredVendors = vendorSearch
    ? vendors.filter(
        (v) =>
          v.name.toLowerCase().includes(vendorSearch.toLowerCase()) ||
          v.specialty.toLowerCase().includes(vendorSearch.toLowerCase())
      )
    : vendors;

  const handleAddRequest = (data: {
    title: string;
    description: string;
    category: string;
    priority: string;
    room: string;
    room_id?: string;
  }) => {
    addRequest({
      title: data.title,
      description: data.description,
      category: data.category as MaintenanceRequest["category"],
      priority: data.priority as MaintenanceRequest["priority"],
      room: isResident ? (residentData?.room?.room_number || "") : data.room,
      room_id: isResident ? (residentData?.profile?.room_id || "") : data.room_id,
      resident_name: isResident ? (user?.name || "") : undefined,
    });
  };

  const handleAddVendor = (data: { name: string; phone: string; specialty: string; address: string; notes: string }) => {
    if (editVendorTarget) {
      updateVendor(editVendorTarget.id, data);
      setEditVendorTarget(null);
    } else {
      addVendor({
        name: data.name,
        phone: data.phone,
        specialty: data.specialty,
        address: data.address,
        notes: data.notes,
        is_active: true,
      });
    }
  };

  return (
    <div className="space-y-6 select-none pb-8">
      {/* ── Page Header ─────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-textPrimary tracking-tight flex items-center gap-2">
            <Wrench size={22} className="text-accent stroke-[2.5]" />
            Maintenance
          </h1>
          <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-1">
            Requests, Tickets, Vendor Contacts & Operations
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowAddRequest(true)}
            className="flex items-center gap-2 bg-accent hover:bg-accent/90 text-white px-4 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-colors shadow-sm"
          >
            <Plus size={14} />
            New Request
          </button>
          {activeTab === "vendors" && (
            <button
              onClick={() => setShowAddVendor(true)}
              className="flex items-center gap-2 bg-white border border-border hover:bg-hoverBg text-textSecondary px-4 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-colors"
            >
              <Plus size={14} />
              Add Vendor
            </button>
          )}
        </div>
      </div>

      {/* ── Stat Cards ─────────────────────────────────────── */}
      {!isResident && stats && <MaintenanceStatCards stats={stats} />}

      {/* ── Tabs ───────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-border/80 shadow-sm overflow-hidden">
        {!isResident && (
          <div className="flex border-b border-border/60 overflow-x-auto scrollbar-none">
            {([
              { key: "requests", label: "Requests Queue", icon: Wrench },
              { key: "vendors", label: "Vendor Directory", icon: Users },
              { key: "electricity", label: "Electricity Bills", icon: Coins },
              { key: "cleaning", label: "Cleaning Schedule", icon: Calendar },
            ] as const).map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex items-center gap-2 px-6 py-4 text-xs font-bold uppercase tracking-wider transition-all outline-none relative shrink-0 ${
                    isActive ? "text-primary" : "text-textMuted hover:text-textSecondary hover:bg-hoverBg/30"
                  }`}
                >
                  <tab.icon size={14} className={isActive ? "text-primary" : "text-textMuted"} />
                  {tab.label}
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-primary rounded-t-full" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="p-5">
          {/* ── REQUESTS TAB ── */}
          {activeTab === "requests" && (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" />
                  <input
                    type="text"
                    placeholder="Search requests..."
                    value={filters.search}
                    onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                    className="w-full pl-9 pr-4 py-2.5 bg-[#F8F9FC] border border-border/80 rounded-xl text-xs font-semibold text-textPrimary outline-none focus:border-primary transition-colors"
                  />
                </div>
                <select
                  value={filters.status}
                  onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
                  className="bg-[#F8F9FC] border border-border/80 px-3.5 py-2.5 rounded-xl text-xs font-bold text-textSecondary uppercase tracking-wider outline-none focus:border-primary transition-colors"
                >
                  <option value="all">All Status</option>
                  <option value="open">Open</option>
                  <option value="assigned">Assigned</option>
                  <option value="in_progress">In Progress</option>
                  <option value="on_hold">On Hold</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>
                <select
                  value={filters.priority}
                  onChange={(e) => setFilters((f) => ({ ...f, priority: e.target.value }))}
                  className="bg-[#F8F9FC] border border-border/80 px-3.5 py-2.5 rounded-xl text-xs font-bold text-textSecondary uppercase tracking-wider outline-none focus:border-primary transition-colors"
                >
                  <option value="all">All Priority</option>
                  <option value="urgent">Urgent</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
                <select
                  value={filters.category}
                  onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
                  className="bg-[#F8F9FC] border border-border/80 px-3.5 py-2.5 rounded-xl text-xs font-bold text-textSecondary uppercase tracking-wider outline-none focus:border-primary transition-colors"
                >
                  <option value="all">All Categories</option>
                  <option value="plumbing">Plumbing</option>
                  <option value="electrical">Electrical</option>
                  <option value="carpentry">Carpentry</option>
                  <option value="internet">Internet</option>
                  <option value="appliance">Appliance</option>
                  <option value="pest_control">Pest Control</option>
                  <option value="cleaning">Cleaning</option>
                  <option value="other">Other</option>
                </select>
              </div>

              {/* Results Count */}
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider">
                  {loading ? "Loading..." : `${filteredRequests.length} request${filteredRequests.length !== 1 ? "s" : ""} found`}
                </p>
              </div>

              {/* Request Cards */}
              {loading ? (
                <div className="flex items-center justify-center py-16">
                  <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary" />
                </div>
              ) : filteredRequests.length === 0 ? (
                <div className="text-center py-16">
                  <div className="w-12 h-12 bg-success/8 text-success flex items-center justify-center rounded-full mx-auto mb-4">
                    <CheckCircle2 size={22} />
                  </div>
                  <h5 className="font-bold text-textPrimary text-sm uppercase tracking-wider">All Clear!</h5>
                  <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-1">
                    No requests match current filters.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredRequests.map((req) => (
                    <RequestCard
                      key={req.id}
                      request={req}
                      onUpdateStatus={(r) => setUpdateTarget(r)}
                      isAdmin={!isResident}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── VENDORS TAB ── */}
          {activeTab === "vendors" && (
            <div className="space-y-4">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" />
                <input
                  type="text"
                  placeholder="Search vendors by name or specialty..."
                  value={vendorSearch}
                  onChange={(e) => setVendorSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 bg-[#F8F9FC] border border-border/80 rounded-xl text-xs font-semibold text-textPrimary outline-none focus:border-primary transition-colors max-w-[400px]"
                />
              </div>

              {filteredVendors.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider">No vendors found.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredVendors.map((vendor) => (
                    <VendorCard
                      key={vendor.id}
                      vendor={vendor}
                      onEdit={() => {
                        setEditVendorTarget(vendor);
                        setShowAddVendor(true);
                      }}
                      onDelete={() => {
                        if (confirm(`Are you sure you want to delete ${vendor.name}?`)) {
                          deleteVendor(vendor.id);
                        }
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── ELECTRICITY BILLS TAB ── */}
          {activeTab === "electricity" && (
            <ElectricityBillManager />
          )}

          {/* ── CLEANING SCHEDULE TAB ── */}
          {activeTab === "cleaning" && (
            <CleaningScheduleManager />
          )}
        </div>
      </div>

      {/* ── Modals ─────────────────────────────────────────── */}
      <AddRequestModal
        isOpen={showAddRequest}
        onClose={() => setShowAddRequest(false)}
        onAdd={handleAddRequest}
      />
      <AddVendorModal
        isOpen={showAddVendor}
        onClose={() => {
          setShowAddVendor(false);
          setEditVendorTarget(null);
        }}
        onAdd={handleAddVendor}
        initialData={editVendorTarget}
      />
      {updateTarget && (
        <UpdateStatusModal
          request={updateTarget}
          isOpen={!!updateTarget}
          onClose={() => setUpdateTarget(null)}
          onUpdate={(id, status, note, cost) => {
            updateStatus(id, status, note, cost);
            setUpdateTarget(null);
          }}
        />
      )}
    </div>
  );
}
