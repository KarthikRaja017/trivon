import React from "react";
import { Resident } from "../../types";
import { Shield, Phone, UserCheck } from "lucide-react";

interface EmergencyContactCardProps {
  resident: Resident;
}

export default function EmergencyContactCard({ resident }: EmergencyContactCardProps) {
  const { profile } = resident;

  return (
    <div className="bg-white rounded-2xl border border-border p-5 shadow-sm text-left flex flex-col justify-between h-full">
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-error font-extrabold text-sm uppercase tracking-wider">
          <Shield size={16} />
          <span>Emergency Contact</span>
        </div>

        <div className="space-y-3 pt-2">
          <div>
            <span className="text-[10px] text-textSecondary font-bold uppercase tracking-wider block">
              Contact Person
            </span>
            <span className="text-sm font-extrabold text-textPrimary">
              {profile.emergency_contact_name}
            </span>
          </div>

          <div>
            <span className="text-[10px] text-textSecondary font-bold uppercase tracking-wider block">
              Relationship
            </span>
            <span className="text-xs font-semibold bg-[#FFF2F2] text-[#DC2626] px-2.5 py-0.5 rounded-full inline-block mt-0.5">
              {profile.emergency_contact_relation}
            </span>
          </div>

          <div>
            <span className="text-[10px] text-textSecondary font-bold uppercase tracking-wider block">
              Phone Number
            </span>
            <span className="text-sm font-bold text-textPrimary">
              {profile.emergency_contact_phone}
            </span>
          </div>
        </div>
      </div>

      <div className="pt-5 border-t border-border mt-5">
        <a
          href={`tel:${profile.emergency_contact_phone}`}
          className="w-full py-2.5 px-4 bg-[#DC2626] hover:bg-[#DC2626]/90 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-all"
        >
          <Phone size={14} /> Call Contact
        </a>
      </div>
    </div>
  );
}
