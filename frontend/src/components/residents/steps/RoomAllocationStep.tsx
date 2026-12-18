import React, { useState, useEffect } from "react";
import { UseFormRegister, FieldErrors, UseFormSetValue, UseFormWatch } from "react-hook-form";
import { useResidentStore } from "../../../store/residentStore";
import { usePGStore } from "../../../store/pgStore";
import api from "../../../lib/axios";
import { Home, Users, Check, Gift } from "lucide-react";
import InputField from "../../ui/InputField";

interface RoomAllocationStepProps {
  register: UseFormRegister<any>;
  errors: FieldErrors<any>;
  setValue: UseFormSetValue<any>;
  watch: UseFormWatch<any>;
}

export default function RoomAllocationStep({
  register,
  errors,
  setValue,
  watch,
}: RoomAllocationStepProps) {
  const selectedRoomId = watch("room_id");
  const selectedBedNumber = watch("bed_number");
  const monthlyRent = watch("monthly_rent");

  const [activeFloor, setActiveFloor] = useState<string>("all");

  const [realRooms, setRealRooms] = useState<any[]>([]);
  const currentPG = usePGStore((state) => state.currentPG);

  const residents = useResidentStore((state) => state.residents);

  // Fetch real rooms from backend
  useEffect(() => {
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

  const selectedRoom = realRooms.find((r) => r.id === selectedRoomId);

  // Set default check-in date to today if empty
  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];
    setValue("check_in_date", today);
    setValue("rent_due_date", 5);
  }, [setValue]);

  // Handle room selection
  const handleRoomSelect = (room: any) => {
    setValue("room_id", room.id);
    setValue("room_number", room.room_number);
    setValue("floor", room.floor);
    setValue("room_type", room.room_type);
    setValue("monthly_rent", room.monthly_rent);
    // Suggest double the rent as security deposit
    setValue("security_deposit", room.monthly_rent * 2);
    // Reset bed selection when changing room
    setValue("bed_number", "");
  };

  // Extract unique floors
  const floors = Array.from(new Set(realRooms.map((r) => r.floor.toString()))).sort();

  // Filter rooms
  const filteredRooms = realRooms.filter((room) => {
    if (activeFloor === "all") return true;
    return room.floor.toString() === activeFloor;
  });

  // Calculate beds dynamically based on room capacity and actual residents
  const getAvailableBeds = (room: any) => {
    const beds = [];
    const capacity = room.total_beds;
    
    // Find active residents currently in this room
    const roomResidents = residents.filter(
      (r) => r.profile.room_id === room.id && r.profile.status === "active"
    );
    
    // Generates A, B, C, D beds
    for (let i = 0; i < capacity; i++) {
      const letter = String.fromCharCode(65 + i); // 65 is 'A'
      const isTaken = roomResidents.some((r) => r.profile.bed_number === letter);
      beds.push({ id: letter, name: `Bed ${letter}`, isTaken });
    }
    return beds;
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-bold text-textPrimary">Room & Bed Allocation</h3>
        <p className="text-xs text-textSecondary">
          Select an available room, allocate a bed, and enter financial details.
        </p>
      </div>

      {/* Floor Filter Tabs */}
      <div className="flex flex-wrap gap-2 pb-1 border-b border-border">
        <button
          type="button"
          onClick={() => setActiveFloor("all")}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
            activeFloor === "all"
              ? "bg-[#4F7CFF] text-white shadow-sm"
              : "bg-white text-textSecondary border border-border hover:bg-[#F8F9FC]"
          }`}
        >
          All Floors
        </button>
        {floors.map((floor) => (
          <button
            key={floor}
            type="button"
            onClick={() => setActiveFloor(floor)}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
              activeFloor === floor
                ? "bg-[#4F7CFF] text-white shadow-sm"
                : "bg-white text-textSecondary border border-border hover:bg-[#F8F9FC]"
            }`}
          >
            Floor {floor}
          </button>
        ))}
      </div>

      {/* Room Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[300px] overflow-y-auto pr-1">
        {filteredRooms.map((room) => {
          const isSelected = selectedRoomId === room.id;
          const isFull = room.status === "fully_occupied";

          return (
            <div
              key={room.id}
              onClick={() => !isFull && handleRoomSelect(room)}
              className={`p-4 rounded-xl border-1.5 transition-all duration-200 text-left select-none relative ${
                isFull
                  ? "opacity-60 bg-gray-50 border-border cursor-not-allowed"
                  : "cursor-pointer hover:shadow-md"
              } ${
                isSelected
                  ? "bg-[#F0F4FF] border-[#4F7CFF] ring-1 ring-[#4F7CFF]/50"
                  : "bg-white border-border"
              }`}
            >
              {isSelected && (
                <div className="absolute top-3 right-3 bg-[#4F7CFF] text-white p-1 rounded-full">
                  <Check size={12} className="stroke-[3]" />
                </div>
              )}

              <div className="flex items-start gap-3">
                <div className={`p-2.5 rounded-lg ${isSelected ? "bg-[#4F7CFF]/15 text-[#4F7CFF]" : "bg-gray-100 text-gray-500"}`}>
                  <Home size={18} />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-textPrimary">Room {room.room_number}</h4>
                  <p className="text-xs text-textSecondary capitalize">
                    Floor {room.floor} • {room.room_type} Room
                  </p>
                  
                  <div className="flex items-center gap-1.5 mt-2 text-xs text-textSecondary font-medium">
                    <Users size={12} />
                    <span>
                      {residents.filter(r => r.profile.room_id === room.id && r.profile.status === "active").length}/{room.total_beds} Beds occupied
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1 mt-2.5">
                    {room.amenities.map((amenity, i) => (
                      <span
                        key={i}
                        className="text-[10px] bg-inputBg text-textSecondary px-2 py-0.5 rounded-full border border-border"
                      >
                        {amenity}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-border flex justify-between items-center">
                <span className="text-xs font-semibold text-textSecondary">Monthly Rent</span>
                <span className="text-sm font-bold text-[#4F7CFF]">
                  {new Intl.NumberFormat("en-IN", {
                    style: "currency",
                    currency: "INR",
                    maximumFractionDigits: 0,
                  }).format(room.monthly_rent)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      {errors.room_id?.message && (
        <span className="text-xs font-medium text-error block animate-fadeIn">
          {errors.room_id.message as string}
        </span>
      )}

      {/* Bed Selection */}
      {selectedRoom && (
        <div className="border-t border-border pt-6 space-y-3 animate-fadeIn">
          <div>
            <h4 className="text-sm font-bold text-textPrimary">Allocate Bed</h4>
            <p className="text-xs text-textSecondary">
              Select one of the vacant bed spaces available in Room {selectedRoom.room_number}.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {getAvailableBeds(selectedRoom).map((bed) => (
              <button
                key={bed.id}
                type="button"
                disabled={bed.isTaken}
                onClick={() => setValue("bed_number", bed.id)}
                className={`py-3 px-4 rounded-xl border-1.5 font-semibold text-xs tracking-wide transition-all ${
                  bed.isTaken
                    ? "bg-gray-50 border-border text-textMuted cursor-not-allowed opacity-50"
                    : selectedBedNumber === bed.id
                    ? "bg-[#4F7CFF] border-[#4F7CFF] text-white shadow-sm"
                    : "bg-white border-border text-textPrimary hover:bg-hoverBg"
                }`}
              >
                {bed.name} {bed.isTaken && "(Occupied)"}
              </button>
            ))}
          </div>
          {errors.bed_number?.message && (
            <span className="text-xs font-medium text-error block animate-fadeIn">
              {errors.bed_number.message as string}
            </span>
          )}
        </div>
      )}

      {/* Dates and Deposit Inputs */}
      <div className="border-t border-border pt-6 space-y-4">
        <div>
          <h4 className="text-sm font-bold text-textPrimary">Dates & Financial Config</h4>
          <p className="text-xs text-textSecondary">
            Set rent details and security deposit collections.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <InputField
            label="Check-In Date"
            name="check_in_date"
            type="date"
            error={errors.check_in_date?.message as string}
            register={register("check_in_date")}
          />

          <InputField
            label="Security Deposit (₹)"
            name="security_deposit"
            type="number"
            placeholder="E.g., 17000"
            error={errors.security_deposit?.message as string}
            register={register("security_deposit", { valueAsNumber: true })}
            hint={
              monthlyRent ? (
                <span className="text-[10px] text-[#4F7CFF] font-medium">
                  Suggested: 2x Rent (₹{monthlyRent * 2})
                </span>
              ) : null
            }
          />

          <InputField
            label="Rent Due Date (Day of Month)"
            name="rent_due_date"
            type="number"
            min="1"
            max="31"
            placeholder="5"
            error={errors.rent_due_date?.message as string}
            register={register("rent_due_date", { valueAsNumber: true })}
          />
        </div>
      </div>
    </div>
  );
}
