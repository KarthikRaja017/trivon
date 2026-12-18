'use client';

import React, { useState, useEffect } from 'react';
import { X, Edit2, ShieldCheck, ShieldAlert } from 'lucide-react';
import api from '../../lib/axios';

interface EditOwnerModalProps {
  ownerId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function EditOwnerModal({
  ownerId,
  isOpen,
  onClose,
  onSuccess,
}: EditOwnerModalProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (ownerId && isOpen) {
      setLoading(true);
      api
        .get(`/superadmin/owners/${ownerId}`)
        .then((res) => {
          if (res.data.success) {
            setName(res.data.data.name);
            setPhone(res.data.data.phone);
            setIsActive(res.data.data.is_active);
          }
        })
        .catch(() => setError('Failed to fetch owner details'))
        .finally(() => setLoading(false));
    }
  }, [ownerId, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await api.put(`/superadmin/owners/${ownerId}`, {
        name,
        phone,
        is_active: isActive,
      });
      if (res.data.success) {
        onSuccess();
      } else {
        setError(res.data.message || 'Failed to update owner.');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'An error occurred.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
      />
      <div className="relative bg-white w-full max-w-md rounded-2xl border border-border shadow-2xl p-6">
        <div className="flex items-center justify-between pb-4 border-b border-border/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center">
              <Edit2 size={20} className="stroke-[2.5]" />
            </div>
            <div>
              <h3 className="font-black text-textPrimary text-lg tracking-tight">
                Edit Owner
              </h3>
              <p className="text-xs font-bold text-textMuted uppercase tracking-wider mt-0.5">
                Update Details
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-hoverBg text-textSecondary rounded-xl transition-colors outline-none">
            <X size={20} />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 pt-4 font-sans text-xs">
          {error && (
            <div className="p-3 bg-error/10 border border-error/20 text-error rounded-xl font-bold flex items-center gap-2">
              <X size={16} /> {error}
            </div>
          )}

          <div>
            <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
              Full Name
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#F8F9FC] border border-border/80 px-4 py-3 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors focus:ring-4 focus:ring-primary/10"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
              Phone Number
            </label>
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full bg-[#F8F9FC] border border-border/80 px-4 py-3 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors focus:ring-4 focus:ring-primary/10"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
              Account Status
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIsActive(true)}
                className={`flex-1 py-3 rounded-xl border flex items-center justify-center gap-2 font-bold uppercase tracking-wider transition-colors outline-none ${
                  isActive
                    ? 'bg-[#EDFDF3] border-[#34C759]/20 text-[#34C759]'
                    : 'bg-[#F8F9FC] border-border text-textSecondary'
                }`}>
                <ShieldCheck size={16} /> Active
              </button>
              <button
                type="button"
                onClick={() => setIsActive(false)}
                className={`flex-1 py-3 rounded-xl border flex items-center justify-center gap-2 font-bold uppercase tracking-wider transition-colors outline-none ${
                  !isActive
                    ? 'bg-[#FFF1F0] border-[#FF3B30]/20 text-[#FF3B30]'
                    : 'bg-[#F8F9FC] border-border text-textSecondary'
                }`}>
                <ShieldAlert size={16} /> Blocked
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border/60 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-transparent hover:bg-hoverBg text-textSecondary rounded-xl font-bold uppercase tracking-wider transition-colors outline-none border border-border">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="bg-primary hover:bg-primary/90 text-white px-6 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none disabled:opacity-60 shadow-sm">
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
