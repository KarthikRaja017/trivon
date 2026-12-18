"use client";

import React, { useEffect, useState } from "react";
import api from "../../../../lib/axios";
import { Users, MoreVertical, ShieldCheck, Mail, Plus, Edit2, Trash2, Eye } from "lucide-react";
import AddOwnerModal from "../../../../components/superadmin/AddOwnerModal";
import EditOwnerModal from "../../../../components/superadmin/EditOwnerModal";
import ViewOwnerModal from "../../../../components/superadmin/ViewOwnerModal";
import { useQueryClient } from "@tanstack/react-query";
import { fetchOwners as fetchOwnerList, startViewAs, type OwnerSummary } from "../../../../lib/superadmin";
import { titleCase } from "../../../../lib/format";
import { Loader2 } from "lucide-react";

type Owner = OwnerSummary;

export default function OwnersAdminPage() {
  const [owners, setOwners] = useState<Owner[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [editingOwnerId, setEditingOwnerId] = useState<string | null>(null);
  const [viewingOwnerId, setViewingOwnerId] = useState<string | null>(null);
  const [deletingOwnerId, setDeletingOwnerId] = useState<string | null>(null);
  const [viewingAsId, setViewingAsId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const openOwnerScreens = async (owner: Owner) => {
    if (viewingAsId) return;
    setViewingAsId(owner.id);
    setLoadError(null);
    try {
      queryClient.clear();
      await startViewAs(owner); // lands on the owner's exact dashboard
    } catch {
      setViewingAsId(null);
      setLoadError(`Could not open ${owner.name}'s screens. Please retry.`);
    }
  };

  const fetchOwners = async () => {
    setLoadError(null);
    try {
      setOwners(await fetchOwnerList());
    } catch (err) {
      console.error(err);
      setLoadError("Owners could not be loaded. Please retry.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOwners();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse" aria-label="Loading">
        <div className="h-16 w-72 rounded-2xl bg-white border border-slate-200" />
        <div className="h-80 rounded-2xl bg-white border border-slate-200" />
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fadeIn select-none">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-black text-textPrimary tracking-tight mb-2">Platform Owners</h1>
          <p className="text-textSecondary font-medium">Manage PG owners and their subscription limits.</p>
        </div>
        <button 
          onClick={() => setIsAddModalOpen(true)}
          className="bg-primary hover:bg-primary/90 text-white px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none flex items-center gap-2 text-xs"
        >
          <Plus size={16} />
          Add Owner
        </button>
      </div>

      {loadError && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-red-50 border border-red-200 rounded-2xl">
          <p className="text-xs font-bold text-red-700">{loadError}</p>
          <button type="button" onClick={fetchOwners}
            className="shrink-0 bg-red-500 hover:bg-red-600 text-white font-bold text-xs uppercase tracking-wider px-4 py-2.5 rounded-xl">
            Retry
          </button>
        </div>
      )}

      <AddOwnerModal 
        isOpen={isAddModalOpen} 
        onClose={() => setIsAddModalOpen(false)} 
        onSuccess={() => fetchOwners()} 
      />

      <EditOwnerModal 
        ownerId={editingOwnerId}
        isOpen={!!editingOwnerId}
        onClose={() => setEditingOwnerId(null)}
        onSuccess={() => { setEditingOwnerId(null); fetchOwners(); }}
      />

      <ViewOwnerModal 
        ownerId={viewingOwnerId}
        isOpen={!!viewingOwnerId}
        onClose={() => setViewingOwnerId(null)}
      />

      {/* Delete Confirmation Modal */}
      {deletingOwnerId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={() => setDeletingOwnerId(null)} />
          <div className="relative bg-white w-full max-w-sm rounded-2xl p-6 shadow-2xl">
            <h3 className="text-lg font-black text-textPrimary mb-2">Delete Owner?</h3>
            <p className="text-textSecondary text-sm mb-6">Are you sure you want to delete this owner? This action will block their access and hide their associated properties.</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setDeletingOwnerId(null)} className="px-4 py-2 text-sm font-bold text-textSecondary hover:bg-hoverBg rounded-xl transition-colors">Cancel</button>
              <button 
                onClick={async () => {
                  try {
                    await api.delete(`/superadmin/owners/${deletingOwnerId}`);
                    setDeletingOwnerId(null);
                    fetchOwners();
                  } catch (e) {
                    console.error(e);
                  }
                }} 
                className="px-4 py-2 text-sm font-bold bg-error hover:bg-error/90 text-white rounded-xl transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white border border-border/80 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F8F9FC] text-textSecondary uppercase text-[10px] font-black tracking-widest border-b border-border/80">
              <tr>
                <th className="px-6 py-4">Owner Profile</th>
                <th className="px-6 py-4">Contact</th>
                <th className="px-6 py-4">Plan</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Properties</th>
                <th className="px-6 py-4">Residents</th>
                <th className="px-6 py-4">Joined On</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/80">
              {owners.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-textMuted font-medium">
                    No owners registered yet.
                  </td>
                </tr>
              ) : (
                owners.map((o) => (
                  <tr key={o.id} className="hover:bg-hoverBg transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold">
                          {o.name.charAt(0)}
                        </div>
                        <p className="font-bold text-textPrimary">{o.name}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1">
                        <span className="flex items-center gap-1.5 text-textSecondary"><Mail size={12}/> {o.email}</span>
                        {o.phone && <span className="text-textSecondary text-xs">{o.phone}</span>}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {o.plan ? <span className="badge-saffron">{titleCase(o.plan)}</span> : <span className="text-textMuted">—</span>}
                    </td>
                    <td className="px-6 py-4">
                      {(o.subscriptionStatus ?? "").toLowerCase() === "active" || o.isActive ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EDFDF3] text-[#34C759] text-[10px] font-black uppercase tracking-widest border border-[#34C759]/20">
                          <ShieldCheck size={12} /> {o.subscriptionStatus ? titleCase(o.subscriptionStatus) : "Active"}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FFF1F0] text-[#FF3B30] text-[10px] font-black uppercase tracking-widest border border-[#FF3B30]/20">
                          {o.subscriptionStatus ? titleCase(o.subscriptionStatus) : "Blocked"}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 font-bold text-textSecondary">{o.propertiesCount ?? "—"}</td>
                    <td className="px-6 py-4 font-bold text-textSecondary">{o.residentsCount ?? "—"}</td>
                    <td className="px-6 py-4 text-textSecondary">
                      {o.createdAt ? new Date(o.createdAt).toLocaleDateString("en-IN") : "—"}
                    </td>
                    <td className="px-6 py-4 text-right relative">
                      <button
                        type="button"
                        disabled={!!viewingAsId}
                        onClick={() => openOwnerScreens(o)}
                        title={`Open ${o.name}'s exact screens and data`}
                        className="btn-secondary btn-sm mr-1 align-middle"
                      >
                        {viewingAsId === o.id
                          ? <Loader2 size={13} className="animate-spin" aria-hidden />
                          : <Eye size={13} aria-hidden />}
                        View screens
                      </button>
                      <button 
                        onClick={() => setActiveDropdown(activeDropdown === o.id ? null : o.id)}
                        className="p-1.5 text-textSecondary hover:text-textPrimary hover:bg-hoverBg rounded-lg transition-colors outline-none"
                      >
                        <MoreVertical size={16} />
                      </button>

                      {activeDropdown === o.id && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={() => setActiveDropdown(null)} />
                          <div className="absolute right-8 top-8 z-20 w-40 bg-white border border-border shadow-lg rounded-xl overflow-hidden py-1 animate-fadeIn text-left">
                            <button
                              onClick={() => { setActiveDropdown(null); openOwnerScreens(o); }}
                              className="w-full px-4 py-2 text-xs font-bold text-violet2-600 hover:bg-violet2-50 transition-colors flex items-center gap-2"
                            >
                              <Eye size={14} /> View Screens
                            </button>
                            <button 
                              onClick={() => { setActiveDropdown(null); setViewingOwnerId(o.id); }}
                              className="w-full px-4 py-2 text-xs font-bold text-textSecondary hover:bg-hoverBg hover:text-primary transition-colors flex items-center gap-2"
                            >
                              <Eye size={14} /> View Profile
                            </button>
                            <button 
                              onClick={() => { setActiveDropdown(null); setEditingOwnerId(o.id); }}
                              className="w-full px-4 py-2 text-xs font-bold text-textSecondary hover:bg-hoverBg transition-colors flex items-center gap-2"
                            >
                              <Edit2 size={14} /> Edit Details
                            </button>
                            <div className="h-px bg-border my-1" />
                            <button 
                              onClick={() => { setActiveDropdown(null); setDeletingOwnerId(o.id); }}
                              className="w-full px-4 py-2 text-xs font-bold text-error hover:bg-error/10 transition-colors flex items-center gap-2"
                            >
                              <Trash2 size={14} /> Delete Owner
                            </button>
                          </div>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
