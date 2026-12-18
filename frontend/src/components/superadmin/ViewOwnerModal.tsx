'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Eye,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import api from '../../lib/axios';

interface ViewOwnerModalProps {
  ownerId: string | null;
  isOpen: boolean;
  onClose: () => void;
}

export default function ViewOwnerModal({
  ownerId,
  isOpen,
  onClose,
}: ViewOwnerModalProps) {
  const [owner, setOwner] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (ownerId && isOpen) {
      setLoading(true);
      api
        .get(`/superadmin/owners/${ownerId}`)
        .then((res) => {
          if (res.data.success) {
            setOwner(res.data.data);
          }
        })
        .catch(() => setError('Failed to fetch owner details'))
        .finally(() => setLoading(false));
    }
  }, [ownerId, isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
      />
      <div className="relative bg-white w-full max-w-lg rounded-2xl border border-border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between p-6 pb-4 border-b border-border/80 bg-white z-10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center">
              <Eye size={20} className="stroke-[2.5]" />
            </div>
            <div>
              <h3 className="font-black text-textPrimary text-lg tracking-tight">
                Owner Profile
              </h3>
              <p className="text-xs font-bold text-textMuted uppercase tracking-wider mt-0.5">
                Details & Compliance
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-hoverBg text-textSecondary rounded-xl transition-colors outline-none">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto font-sans">
          {loading ? (
            <div className="py-12 flex justify-center">
              <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
            </div>
          ) : error ? (
            <div className="p-4 bg-error/10 text-error rounded-xl font-bold flex items-center gap-2">
              <XCircle size={16} /> {error}
            </div>
          ) : owner ? (
            <div className="space-y-6">
              {/* Account Overview */}
              <div>
                <h4 className="font-black text-textPrimary text-xs uppercase tracking-wider mb-3 pb-2 border-b border-border/60">
                  Account Overview
                </h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-[10px] font-bold text-textSecondary uppercase tracking-widest mb-1">
                      Full Name
                    </p>
                    <p className="font-bold text-textPrimary">{owner.name}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-textSecondary uppercase tracking-widest mb-1">
                      Status
                    </p>
                    {owner.is_active ? (
                      <span className="inline-flex items-center gap-1.5 text-[#16A34A] text-[10px] font-black uppercase tracking-widest">
                        <ShieldCheck size={14} /> Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[#DC2626] text-[10px] font-black uppercase tracking-widest">
                        <ShieldAlert size={14} /> Blocked
                      </span>
                    )}
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-textSecondary uppercase tracking-widest mb-1">
                      Email
                    </p>
                    <p className="font-medium text-textSecondary">
                      {owner.email}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-textSecondary uppercase tracking-widest mb-1">
                      Phone
                    </p>
                    <p className="font-medium text-textSecondary">
                      {owner.phone}
                    </p>
                  </div>
                </div>
              </div>

              {/* KYC Profile */}
              {owner.profile && (
                <>
                  <div>
                    <h4 className="font-black text-textPrimary text-xs uppercase tracking-wider mb-3 pb-2 border-b border-border/60">
                      Identity & Business (KYC)
                    </h4>
                    <div className="grid grid-cols-2 gap-4 text-sm bg-[#FFFDFB] p-4 rounded-xl border border-border/80">
                      <div>
                        <p className="text-[10px] font-bold text-textSecondary uppercase tracking-widest mb-1">
                          Aadhaar Number
                        </p>
                        <p className="font-mono text-textPrimary font-bold tracking-widest">
                          {owner.profile.aadhaar_number || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-textSecondary uppercase tracking-widest mb-1">
                          PAN Number
                        </p>
                        <p className="font-mono text-textPrimary font-bold tracking-widest uppercase">
                          {owner.profile.pan_number || 'N/A'}
                        </p>
                      </div>
                      <div className="col-span-2">
                        <p className="text-[10px] font-bold text-textSecondary uppercase tracking-widest mb-1">
                          Business Name
                        </p>
                        <p className="font-bold text-textPrimary">
                          {owner.profile.business_name || 'Individual / N/A'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-textSecondary uppercase tracking-widest mb-1">
                          GSTIN
                        </p>
                        <p className="font-mono text-textPrimary font-bold tracking-widest">
                          {owner.profile.gstin || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-textSecondary uppercase tracking-widest mb-1">
                          Trade License
                        </p>
                        <p className="font-mono text-textPrimary font-bold tracking-widest">
                          {owner.profile.trade_license_number || 'N/A'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-black text-textPrimary text-xs uppercase tracking-wider mb-3 pb-2 border-b border-border/60">
                      Clearances
                    </h4>
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between p-3 border border-border/80 rounded-xl bg-white">
                        <p className="text-xs font-bold text-textPrimary">
                          Fire Safety Certificate
                        </p>
                        {owner.profile.has_fire_safety ? (
                          <CheckCircle2 size={18} className="text-success" />
                        ) : (
                          <XCircle size={18} className="text-error" />
                        )}
                      </div>
                      <div className="flex items-center justify-between p-3 border border-border/80 rounded-xl bg-white">
                        <p className="text-xs font-bold text-textPrimary">
                          Society/Police NOC
                        </p>
                        {owner.profile.has_noc ? (
                          <CheckCircle2 size={18} className="text-success" />
                        ) : (
                          <XCircle size={18} className="text-error" />
                        )}
                      </div>
                      <div className="flex items-center justify-between p-3 border border-border/80 rounded-xl bg-white">
                        <p className="text-xs font-bold text-textPrimary">
                          Shop & Establishment
                        </p>
                        {owner.profile.has_shop_act ? (
                          <CheckCircle2 size={18} className="text-success" />
                        ) : (
                          <XCircle size={18} className="text-error" />
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
