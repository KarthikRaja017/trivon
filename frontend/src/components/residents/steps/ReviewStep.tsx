import React, { useState } from "react";
import { UseFormWatch } from "react-hook-form";
import { ChevronDown, ChevronUp, User, Home, FileText, Utensils, AlertTriangle, CheckCircle } from "lucide-react";
import { usePGStore } from "../../../store/pgStore";
import api from "../../../lib/axios";
import { useGetMealPlan } from "../../../hooks/food/useMealPlan";

interface ReviewStepProps {
  watch: UseFormWatch<any>;
  onEdit: (step: number) => void;
}

export default function ReviewStep({ watch, onEdit }: ReviewStepProps) {
  const values = watch();
  const [expandedSection, setExpandedSection] = useState<string>("personal");
  const [realRooms, setRealRooms] = useState<any[]>([]);
  const currentPG = usePGStore((state) => state.currentPG);

  React.useEffect(() => {
    if (currentPG?.id) {
      api.get(`/rooms/${currentPG.id}`).then(res => {
        if (res.data?.data) {
          setRealRooms(res.data.data);
        } else if (Array.isArray(res.data)) {
          setRealRooms(res.data);
        }
      }).catch(err => console.error("Failed to fetch rooms:", err));
    }
  }, [currentPG?.id]);

  const toggleSection = (section: string) => {
    setExpandedSection(expandedSection === section ? "" : section);
  };

  const selectedRoom = realRooms.find((r) => r.id === values.room_id);

  const { data: mealPlan } = useGetMealPlan();

  // Meal Prices & Combo Logic
  const mealPrices = { 
    breakfast: Number(mealPlan?.monthly_breakfast_fee) || 1500, 
    lunch: Number(mealPlan?.monthly_lunch_fee) || 2000, 
    dinner: Number(mealPlan?.monthly_dinner_fee) || 2000 
  };
  const comboDiscount = Number(mealPlan?.meal_combo_discount) || 1000;

  let mealBill = 0;
  if (values.meal_opted) {
    if (values.breakfast_opted) mealBill += mealPrices.breakfast;
    if (values.lunch_opted) mealBill += mealPrices.lunch;
    if (values.dinner_opted) mealBill += mealPrices.dinner;
    if (values.breakfast_opted && values.lunch_opted && values.dinner_opted) {
      mealBill -= comboDiscount; // combo discount
    }
  }

  const roomRent = selectedRoom ? selectedRoom.monthly_rent : 0;
  const deposit = Number(values.security_deposit) || 0;
  const totalMonthlyPayable = roomRent + mealBill;
  const totalDueAtCheckIn = roomRent + mealBill + deposit;

  // Format currency
  const fmt = (val: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val);

  return (
    <div className="space-y-6 text-left">
      <div>
        <h3 className="text-lg font-bold text-textPrimary">Review & Confirm</h3>
        <p className="text-xs text-textSecondary">
          Review all details before finalizing the resident onboarding.
        </p>
      </div>

      <div className="space-y-3">
        {/* SECTION 1: Personal Details */}
        <div className="border border-border rounded-2xl overflow-hidden bg-white">
          <div className="w-full flex justify-between items-center p-4 bg-[#F8F9FC] border-b border-border hover:bg-gray-50 transition-colors">
            <button
              type="button"
              onClick={() => toggleSection("personal")}
              className="flex items-center gap-2.5 font-bold text-sm text-textPrimary flex-1 text-left"
            >
              <User size={16} className="text-[#4F7CFF]" />
              <span>Personal & Contact Information</span>
              {expandedSection === "personal" ? <ChevronUp size={16} className="ml-2" /> : <ChevronDown size={16} className="ml-2" />}
            </button>
            <button type="button" onClick={() => onEdit(1)} className="text-[#4F7CFF] text-xs font-bold hover:underline px-2 py-1 bg-[#F0F4FF] rounded-lg">Edit</button>
          </div>

          {expandedSection === "personal" && (
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5 text-xs">
              <div>
                <span className="text-textSecondary block font-medium">Full Name</span>
                <span className="text-textPrimary font-semibold text-sm">{values.name || "—"}</span>
              </div>
              <div>
                <span className="text-textSecondary block font-medium">Email Address</span>
                <span className="text-textPrimary font-semibold">{values.email || "—"}</span>
              </div>
              <div>
                <span className="text-textSecondary block font-medium">Phone Number</span>
                <span className="text-textPrimary font-semibold">{values.phone || "—"}</span>
              </div>
              <div>
                <span className="text-textSecondary block font-medium">Purpose of Stay</span>
                <span className="text-textPrimary font-semibold">
                  {values.purpose_of_stay || "—"} {values.company_or_college ? `(${values.company_or_college})` : ""}
                </span>
              </div>
              <div>
                <span className="text-textSecondary block font-medium">Origin Location</span>
                <span className="text-textPrimary font-semibold">
                  {values.city_of_origin ? `${values.city_of_origin}, ${values.state_of_origin}` : "—"}
                </span>
              </div>
              <div>
                <span className="text-textSecondary block font-medium">Identity Verification</span>
                <span className="text-textPrimary font-semibold uppercase">
                  {values.id_proof_type ? `${values.id_proof_type.replace("_", " ")}: ${values.id_proof_number}` : "—"}
                </span>
              </div>
              <div className="sm:col-span-2 border-t border-border pt-3">
                <span className="text-textSecondary block font-medium">Permanent Address</span>
                <span className="text-textPrimary font-semibold">{values.permanent_address || "—"}</span>
              </div>
              <div className="sm:col-span-2 border-t border-border pt-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <span className="text-textSecondary block font-medium">Emergency Name</span>
                  <span className="text-textPrimary font-semibold">{values.emergency_contact_name || "—"}</span>
                </div>
                <div>
                  <span className="text-textSecondary block font-medium">Relationship</span>
                  <span className="text-textPrimary font-semibold">{values.emergency_contact_relation || "—"}</span>
                </div>
                <div>
                  <span className="text-textSecondary block font-medium">Emergency Phone</span>
                  <span className="text-textPrimary font-semibold">{values.emergency_contact_phone || "—"}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* SECTION 2: Room & Allocation */}
        <div className="border border-border rounded-2xl overflow-hidden bg-white">
          <div className="w-full flex justify-between items-center p-4 bg-[#F8F9FC] border-b border-border hover:bg-gray-50 transition-colors">
            <button
              type="button"
              onClick={() => toggleSection("room")}
              className="flex items-center gap-2.5 font-bold text-sm text-textPrimary flex-1 text-left"
            >
              <Home size={16} className="text-[#4F7CFF]" />
              <span>Room Allocation Details</span>
              {expandedSection === "room" ? <ChevronUp size={16} className="ml-2" /> : <ChevronDown size={16} className="ml-2" />}
            </button>
            <button type="button" onClick={() => onEdit(2)} className="text-[#4F7CFF] text-xs font-bold hover:underline px-2 py-1 bg-[#F0F4FF] rounded-lg">Edit</button>
          </div>

          {expandedSection === "room" && (
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5 text-xs">
              <div>
                <span className="text-textSecondary block font-medium">Selected Room</span>
                <span className="text-textPrimary font-semibold text-sm">
                  {selectedRoom ? `Room ${selectedRoom.room_number} (Floor ${selectedRoom.floor})` : "No Room Selected"}
                </span>
              </div>
              <div>
                <span className="text-textSecondary block font-medium">Allocated Bed</span>
                <span className="text-textPrimary font-semibold text-sm">
                  {values.bed_number ? `Bed ${values.bed_number}` : "No Bed Allocated"}
                </span>
              </div>
              <div>
                <span className="text-textSecondary block font-medium">Check-In Date</span>
                <span className="text-textPrimary font-semibold">
                  {values.check_in_date || "—"}
                </span>
              </div>
              <div>
                <span className="text-textSecondary block font-medium">Rent Due Date</span>
                <span className="text-textPrimary font-semibold">
                  Every {values.rent_due_date || "5"}th of the Month
                </span>
              </div>
            </div>
          )}
        </div>

        {/* SECTION 3: Documents Uploaded */}
        <div className="border border-border rounded-2xl overflow-hidden bg-white">
          <div className="w-full flex justify-between items-center p-4 bg-[#F8F9FC] border-b border-border hover:bg-gray-50 transition-colors">
            <button
              type="button"
              onClick={() => toggleSection("documents")}
              className="flex items-center gap-2.5 font-bold text-sm text-textPrimary flex-1 text-left"
            >
              <FileText size={16} className="text-[#4F7CFF]" />
              <span>Verification Documents</span>
              {expandedSection === "documents" ? <ChevronUp size={16} className="ml-2" /> : <ChevronDown size={16} className="ml-2" />}
            </button>
            <button type="button" onClick={() => onEdit(3)} className="text-[#4F7CFF] text-xs font-bold hover:underline px-2 py-1 bg-[#F0F4FF] rounded-lg">Edit</button>
          </div>

          {expandedSection === "documents" && (
            <div className="p-4 space-y-2 text-xs">
              <div className="flex justify-between items-center py-1.5 border-b border-border">
                <span className="text-textSecondary font-medium">Profile Photo</span>
                {values.profile_photo ? (
                  <span className="text-success font-semibold flex items-center gap-1">
                    <CheckCircle size={14} /> Uploaded
                  </span>
                ) : (
                  <span className="text-amber-500 font-semibold flex items-center gap-1">
                    <AlertTriangle size={14} /> Missing Photo
                  </span>
                )}
              </div>
              
              <div className="flex justify-between items-center py-1.5 border-b border-border">
                <span className="text-textSecondary font-medium">National ID Scan</span>
                {values.documents?.some((d: any) => d.document_type === "id_proof") ? (
                  <span className="text-success font-semibold flex items-center gap-1">
                    <CheckCircle size={14} /> Uploaded
                  </span>
                ) : (
                  <span className="text-amber-500 font-semibold flex items-center gap-1">
                    <AlertTriangle size={14} /> Required File Missing
                  </span>
                )}
              </div>

              <div className="flex justify-between items-center py-1.5">
                <span className="text-textSecondary font-medium">Address Proof Scan</span>
                {values.documents?.some((d: any) => d.document_type === "address_proof") ? (
                  <span className="text-success font-semibold flex items-center gap-1">
                    <CheckCircle size={14} /> Uploaded
                  </span>
                ) : (
                  <span className="text-textMuted flex items-center gap-1">
                    Not Uploaded (Optional)
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* SECTION 4: Meal Plan */}
        <div className="border border-border rounded-2xl overflow-hidden bg-white">
          <div className="w-full flex justify-between items-center p-4 bg-[#F8F9FC] border-b border-border hover:bg-gray-50 transition-colors">
            <button
              type="button"
              onClick={() => toggleSection("meals")}
              className="flex items-center gap-2.5 font-bold text-sm text-textPrimary flex-1 text-left"
            >
              <Utensils size={16} className="text-[#4F7CFF]" />
              <span>Mess Subscription Plan</span>
              {expandedSection === "meals" ? <ChevronUp size={16} className="ml-2" /> : <ChevronDown size={16} className="ml-2" />}
            </button>
            <button type="button" onClick={() => onEdit(4)} className="text-[#4F7CFF] text-xs font-bold hover:underline px-2 py-1 bg-[#F0F4FF] rounded-lg">Edit</button>
          </div>

          {expandedSection === "meals" && (
            <div className="p-4 space-y-3.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-textSecondary font-medium">Subscription Status</span>
                <span className={`px-3 py-1 font-bold rounded-full ${
                  values.meal_opted ? "bg-[#EDFDF3] text-success" : "bg-gray-100 text-textSecondary"
                }`}>
                  {values.meal_opted ? "Subscribed" : "Not Subscribed"}
                </span>
              </div>

              {values.meal_opted && (
                <div className="grid grid-cols-3 gap-2">
                  <div className={`p-2.5 rounded-xl border text-center ${values.breakfast_opted ? "border-success/30 bg-[#EDFDF3]/40" : "border-border"}`}>
                    <span className="block font-bold text-textPrimary">Breakfast</span>
                    <span className="text-[10px] text-textSecondary">{values.breakfast_opted ? "Opted In" : "Opted Out"}</span>
                  </div>
                  <div className={`p-2.5 rounded-xl border text-center ${values.lunch_opted ? "border-success/30 bg-[#EDFDF3]/40" : "border-border"}`}>
                    <span className="block font-bold text-textPrimary">Lunch</span>
                    <span className="text-[10px] text-textSecondary">{values.lunch_opted ? "Opted In" : "Opted Out"}</span>
                  </div>
                  <div className={`p-2.5 rounded-xl border text-center ${values.dinner_opted ? "border-success/30 bg-[#EDFDF3]/40" : "border-border"}`}>
                    <span className="block font-bold text-textPrimary">Dinner</span>
                    <span className="text-[10px] text-textSecondary">{values.dinner_opted ? "Opted In" : "Opted Out"}</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* RENT AND CHARGES GLOWING SUMMARY CARD */}
      <div className="p-6 rounded-2xl bg-gradient-to-br from-[#4F7CFF]/5 to-[#4F7CFF]/15 border border-[#4F7CFF]/20 text-left relative overflow-hidden shadow-sm">
        {/* Subtle glow layer */}
        <div className="absolute -right-16 -top-16 w-36 h-36 bg-[#4F7CFF]/10 rounded-full blur-2xl" />
        
        <h4 className="text-xs font-bold text-[#4F7CFF] uppercase tracking-wider mb-4">
          Financial Agreement Summary
        </h4>

        <div className="space-y-3.5 text-sm">
          <div className="flex justify-between items-center text-textSecondary">
            <span className="font-medium">Monthly Room Rent</span>
            <span className="font-semibold text-textPrimary">{fmt(roomRent)}</span>
          </div>

          {values.meal_opted && mealBill > 0 && (
            <div className="flex justify-between items-center text-textSecondary">
              <span className="font-medium">Mess/Meals Monthly Bill</span>
              <span className="font-semibold text-textPrimary">{fmt(mealBill)}</span>
            </div>
          )}

          <div className="flex justify-between items-center text-[#4F7CFF] font-bold border-b border-[#4F7CFF]/20 pb-3">
            <span>Recurring Monthly Payable</span>
            <span className="text-lg">{fmt(totalMonthlyPayable)}</span>
          </div>

          <div className="flex justify-between items-center text-textSecondary pt-1">
            <span className="font-medium">Security Deposit (One-time Refundable)</span>
            <span className="font-semibold text-textPrimary">{fmt(deposit)}</span>
          </div>

          <div className="flex justify-between items-center text-textPrimary font-extrabold text-base pt-1">
            <span>Total Collectible at Check-in</span>
            <span className="text-xl text-[#FF8C42]">{fmt(totalDueAtCheckIn)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
