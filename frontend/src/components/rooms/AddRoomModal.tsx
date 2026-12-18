"use client";

import React, { useEffect } from "react";
import Portal from "../ui/Portal";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Room } from "../../types";
import InputField from "../ui/InputField";
import LoadingButton from "../ui/LoadingButton";
import { X, Bed, Minus, Plus } from "lucide-react";
import { usePGStore } from "../../store/pgStore";

// Form validation schema
const roomFormSchema = z.object({
  room_number: z.string().min(1, "Room Number is required"),
  floor: z.number().min(0, "Floor must be 0 (Ground) or higher"),
  room_type: z.enum(["single", "double", "triple", "dormitory"]),
  total_beds: z.number().min(1, "Must have at least 1 bed"),
  monthly_rent: z.number().min(100, "Rent must be at least ₹100"),
  status: z.enum(["available", "maintenance", "reserved"]),
  amenities: z.array(z.string()).default([]),
});

type RoomFormValues = z.infer<typeof roomFormSchema>;

interface AddRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomToEdit?: Room | null;
  defaultFloor?: number;
  onSave: (payload: any) => void;
}

const AVAILABLE_AMENITIES = [
  "AC",
  "WiFi",
  "Attached Bathroom",
  "TV",
  "Geyser",
  "Study Table",
  "Wardrobe",
  "Balcony",
  "Window View",
];

export default function AddRoomModal({
  isOpen,
  onClose,
  roomToEdit,
  defaultFloor,
  onSave,
}: AddRoomModalProps) {
  const currentPG = usePGStore((state) => state.currentPG);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RoomFormValues>({
    resolver: zodResolver(roomFormSchema),
    defaultValues: {
      room_number: "",
      floor: defaultFloor ?? 1,
      room_type: "double",
      total_beds: 2,
      monthly_rent: 6500,
      status: "available",
      amenities: [],
    },
  });

  const selectedType = watch("room_type");
  const selectedAmenities = watch("amenities") || [];
  const totalBeds = watch("total_beds") || 1;

  // Update total beds automatically based on selected room type
  useEffect(() => {
    if (!roomToEdit) {
      if (selectedType === "single") setValue("total_beds", 1);
      else if (selectedType === "double") setValue("total_beds", 2);
      else if (selectedType === "triple") setValue("total_beds", 3);
      else if (selectedType === "dormitory") setValue("total_beds", 6);
    }
  }, [selectedType, setValue, roomToEdit]);

  // Pre-fill form when editing a room
  useEffect(() => {
    if (roomToEdit) {
      reset({
        room_number: roomToEdit.room_number,
        floor: roomToEdit.floor,
        room_type: roomToEdit.room_type,
        total_beds: roomToEdit.total_beds,
        monthly_rent: roomToEdit.monthly_rent,
        status: roomToEdit.status as any,
        amenities: roomToEdit.amenities,
      });
    } else {
      reset({
        room_number: "",
        floor: defaultFloor ?? 1,
        room_type: "double",
        total_beds: 2,
        monthly_rent: 6500,
        status: "available",
        amenities: [],
      });
    }
  }, [roomToEdit, reset, defaultFloor]);

  if (!isOpen) return null;

  const handleAmenityToggle = (amenity: string) => {
    if (selectedAmenities.includes(amenity)) {
      setValue(
        "amenities",
        selectedAmenities.filter((a) => a !== amenity)
      );
    } else {
      setValue("amenities", [...selectedAmenities, amenity]);
    }
  };

  const onSubmit = (data: RoomFormValues) => {
    onSave(data);
    onClose();
  };

  return (
    <Portal>
    <div className="fixed inset-0 bg-black/40 backdrop-blur-md flex items-center justify-center z-50 animate-fadeIn select-none p-4">
      <div className="bg-white rounded-3xl border border-border shadow-xl w-full max-w-lg flex flex-col max-h-[90vh] overflow-hidden transform transition-all text-left">
        
        {/* Header */}
        <div className="flex justify-between items-center px-6 py-5 border-b border-border bg-white shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Bed size={18} className="stroke-[2.5]" />
            </div>
            <div>
              <h2 className="font-extrabold text-base text-textPrimary tracking-tight">
                {roomToEdit ? "Modify Room Parameters" : "Onboard New PG Room"}
              </h2>
              <p className="text-[10px] text-textSecondary font-medium">
                {roomToEdit ? "Modify the active layout settings" : "Create a new inventory listing"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-textSecondary hover:text-textPrimary hover:bg-hoverBg rounded-xl transition-all outline-none"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit(onSubmit)} className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <InputField
              label="Room Number"
              name="room_number"
              placeholder="e.g. 104"
              error={errors.room_number?.message}
              register={register("room_number")}
            />

            <div className="space-y-1.5">
              <label htmlFor="floor" className="text-xs font-semibold text-textPrimary tracking-wide">
                Floor Level
              </label>
              <select
                id="floor"
                {...register("floor", { valueAsNumber: true })}
                className="w-full bg-inputBg border-1.5 border-border rounded-xl py-3 px-4 text-sm text-textPrimary outline-none focus:bg-white focus:border-primary focus:shadow-input transition-all"
              >
                {Array.from({ length: Math.max(currentPG?.total_floors || 10, 1) }).map((_, i) => (
                  <option key={i} value={i}>
                    {i === 0 ? "Ground Floor" : i === 1 ? "1st Floor" : i === 2 ? "2nd Floor" : i === 3 ? "3rd Floor" : `${i}th Floor`}
                  </option>
                ))}
              </select>
              {errors.floor && (
                <p className="text-[#FF3B30] text-[10px] font-bold mt-1">
                  {errors.floor.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="room_type" className="text-xs font-semibold text-textPrimary tracking-wide">
                Room Sharing Type
              </label>
              <select
                id="room_type"
                disabled={!!roomToEdit}
                {...register("room_type")}
                className="w-full bg-inputBg border-1.5 border-border rounded-xl py-3 px-4 text-sm text-textPrimary outline-none focus:bg-white focus:border-primary focus:shadow-input transition-all disabled:opacity-60"
              >
                <option value="single">Single Sharing</option>
                <option value="double">Double Sharing</option>
                <option value="triple">Triple Sharing</option>
                <option value="dormitory">Dormitory</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-textPrimary tracking-wide">
                Total Bed Capacity
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setValue("total_beds", Math.max(1, totalBeds - 1), { shouldValidate: true })}
                  className="w-11 h-11 rounded-xl border border-border bg-[#F8F9FC] text-textSecondary hover:border-primary/40 hover:text-primary flex items-center justify-center transition-all outline-none"
                >
                  <Minus size={16} strokeWidth={3} />
                </button>
                <div className="flex-1 h-11 rounded-xl border-1.5 border-border flex items-center justify-center font-black text-textPrimary text-lg">
                  {totalBeds}
                </div>
                <button
                  type="button"
                  onClick={() => setValue("total_beds", totalBeds + 1, { shouldValidate: true })}
                  className="w-11 h-11 rounded-xl border border-border bg-[#F8F9FC] text-textSecondary hover:border-primary/40 hover:text-primary flex items-center justify-center transition-all outline-none"
                >
                  <Plus size={16} strokeWidth={3} />
                </button>
              </div>
              {errors.total_beds && (
                <p className="text-[#FF3B30] text-[10px] font-bold mt-1">
                  {errors.total_beds.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <InputField
              label="Monthly Rent (₹)"
              name="monthly_rent"
              type="number"
              error={errors.monthly_rent?.message}
              register={register("monthly_rent", { valueAsNumber: true })}
            />

            <div className="space-y-1.5">
              <label htmlFor="status" className="text-xs font-semibold text-textPrimary tracking-wide">
                Initial/Current Status
              </label>
              <select
                id="status"
                {...register("status")}
                className="w-full bg-inputBg border-1.5 border-border rounded-xl py-3 px-4 text-sm text-textPrimary outline-none focus:bg-white focus:border-primary focus:shadow-input transition-all"
              >
                <option value="available">Available</option>
                <option value="maintenance">Under Maintenance</option>
                <option value="reserved">Reserved</option>
              </select>
            </div>
          </div>

          {/* Amenities Checklist */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-textPrimary tracking-wide block">
              Room Amenities & Extras
            </span>
            <div className="grid grid-cols-3 gap-2.5">
              {AVAILABLE_AMENITIES.map((amenity) => {
                const isSelected = selectedAmenities.includes(amenity);
                return (
                  <button
                    key={amenity}
                    type="button"
                    onClick={() => handleAmenityToggle(amenity)}
                    className={`py-2 px-3 rounded-xl border text-[11px] font-bold text-center transition-all ${
                      isSelected
                        ? "bg-primary/8 text-primary border-primary"
                        : "bg-white text-textSecondary border-border hover:bg-hoverBg hover:text-textPrimary"
                    }`}
                  >
                    {amenity}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Form Actions footer inside scroll */}
          <div className="pt-4 border-t border-border flex justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-white border border-border text-textPrimary rounded-xl font-bold text-xs hover:bg-hoverBg transition-colors"
            >
              Cancel
            </button>
            <LoadingButton
              type="submit"
              isLoading={isSubmitting}
              className="px-6 py-2.5 bg-[#FF8C42] hover:bg-[#FF8C42]/90 text-white rounded-xl text-xs font-bold shadow-sm"
            >
              {roomToEdit ? "Save Changes" : "Create Room Listing"}
            </LoadingButton>
          </div>
        </form>
      </div>
    </div>
    </Portal>
  );
}
