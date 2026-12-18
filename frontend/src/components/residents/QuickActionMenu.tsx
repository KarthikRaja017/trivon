import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { 
  MoreVertical, 
  Eye, 
  Edit, 
  UtensilsCrossed, 
  IndianRupee, 
  Bell, 
  LogOut,
  Trash2 
} from "lucide-react";
import { Resident } from "../../types";

interface QuickActionMenuProps {
  resident: Resident;
  onAction: (action: string, resident: Resident) => void;
}

export default function QuickActionMenu({ resident, onAction }: QuickActionMenuProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [isOpen]);

  const handleToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsOpen(!isOpen);
  };

  const handleItemClick = (e: React.MouseEvent, action: string) => {
    e.preventDefault();
    e.stopPropagation();
    setIsOpen(false);
    
    if (action === "view") {
      router.push(`/dashboard/residents/${resident.user.id}`);
    } else if (action === "edit") {
      router.push(`/dashboard/residents/${resident.user.id}/edit`);
    } else {
      onAction(action, resident);
    }
  };

  const status = resident.profile.status;

  return (
    <div className="relative inline-block text-left" ref={containerRef}>
      {/* Trigger Button */}
      <button
        onClick={handleToggle}
        className="p-1.5 hover:bg-[#FBF1E8] text-[#5B6472] hover:text-[#1F2430] rounded-full transition-colors outline-none focus:ring-2 focus:ring-[#FF6B00]/15"
      >
        <MoreVertical size={18} />
      </button>

      {/* Dropdown Menu Overlay */}
      {isOpen && (
        <div className="absolute right-0 mt-1.5 w-[200px] bg-white border border-[#F0E2D6] rounded-[12px] shadow-[0_10px_15px_-3px_rgba(0,0,0,0.1),0_4px_6px_-2px_rgba(0,0,0,0.05)] z-50 py-1.5 animate-fadeIn">
          {/* View Profile */}
          <button
            onClick={(e) => handleItemClick(e, "view")}
            className="flex items-center gap-2.5 w-full text-left px-4 py-2.5 text-[13px] text-[#1F2430] hover:bg-[#FFFDFB] transition-colors"
          >
            <Eye size={15} className="text-[#5B6472]" />
            <span>View Profile</span>
          </button>

          {/* Edit Details */}
          <button
            onClick={(e) => handleItemClick(e, "edit")}
            className="flex items-center gap-2.5 w-full text-left px-4 py-2.5 text-[13px] text-[#1F2430] hover:bg-[#FFFDFB] transition-colors"
          >
            <Edit size={15} className="text-[#5B6472]" />
            <span>Edit Details</span>
          </button>

          {/* Divider */}
          <div className="my-1 border-t border-[#F0E2D6]" />

          {/* Manage Meals */}
          <button
            onClick={(e) => handleItemClick(e, "meals")}
            className="flex items-center gap-2.5 w-full text-left px-4 py-2.5 text-[13px] text-[#1F2430] hover:bg-[#FFFDFB] transition-colors"
          >
            <UtensilsCrossed size={15} className="text-[#5B6472]" />
            <span>Manage Meals</span>
          </button>

          {/* Record Payment */}
          <button
            onClick={(e) => handleItemClick(e, "payment")}
            className="flex items-center gap-2.5 w-full text-left px-4 py-2.5 text-[13px] text-[#1F2430] hover:bg-[#FFFDFB] transition-colors"
          >
            <IndianRupee size={15} className="text-[#5B6472]" />
            <span>Record Payment</span>
          </button>

          {/* Divider */}
          {(status !== "notice_period" && status !== "checked_out") && (
            <div className="my-1 border-t border-[#F0E2D6]" />
          )}

          {/* Give Notice */}
          {status !== "notice_period" && (
            <button
              onClick={(e) => handleItemClick(e, "notice")}
              className="flex items-center gap-2.5 w-full text-left px-4 py-2.5 text-[13px] text-[#1F2430] hover:bg-[#FFFDFB] transition-colors"
            >
              <Bell size={15} className="text-[#5B6472]" />
              <span>Give Notice</span>
            </button>
          )}

          {/* Check Out */}
          {status !== "checked_out" && (
            <button
              onClick={(e) => handleItemClick(e, "checkout")}
              className="flex items-center gap-2.5 w-full text-left px-4 py-2.5 text-[13px] text-[#DC2626] hover:bg-[#FFEDEF] transition-colors font-medium"
            >
              <LogOut size={15} className="text-[#DC2626]" />
              <span>Check Out</span>
            </button>
          )}

          {/* Hard Delete */}
          <button
            onClick={(e) => handleItemClick(e, "delete")}
            className="flex items-center gap-2.5 w-full text-left px-4 py-2.5 text-[13px] text-[#DC2626] hover:bg-[#DC2626]/10 transition-colors font-bold border-t border-[#F0E2D6]/50"
          >
            <Trash2 size={15} className="text-[#DC2626]" />
            <span>Delete Permanently</span>
          </button>
        </div>
      )}
    </div>
  );
}
