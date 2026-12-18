"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useResidentById } from "../../../../../../hooks/residents/useResidentById";
import { useUpdateResident } from "../../../../../../hooks/residents/useUpdateResident";
import { ArrowLeft, Save } from "lucide-react";
import InputField from "../../../../../../components/ui/InputField";
import LoadingButton from "../../../../../../components/ui/LoadingButton";

// Schema for updating details
const editResidentSchema = z.object({
  name: z.string().min(2, "Full Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  phone: z.string().regex(/^[0-9]{10}$/, "Phone must be a valid 10-digit number"),
  purpose_of_stay: z.string().min(1, "Purpose of stay is required"),
  company_or_college: z.string().optional().nullable(),
  city_of_origin: z.string().min(1, "City of origin is required"),
  state_of_origin: z.string().min(1, "State of origin is required"),
  permanent_address: z.string().min(5, "Permanent address must be at least 5 characters"),
  id_proof_type: z.string().min(1, "ID proof type is required"),
  id_proof_number: z.string().min(2, "ID proof number is required"),
  emergency_contact_name: z.string().min(2, "Emergency contact name is required"),
  emergency_contact_phone: z.string().regex(/^[0-9]{10}$/, "Emergency contact phone must be 10 digits"),
  emergency_contact_relation: z.string().min(1, "Relationship is required"),
  
  room_id: z.string().min(1, "Room is required"),
  bed_number: z.string().min(1, "Bed is required"),
  security_deposit: z.number().positive(),
  rent_due_date: z.number().min(1).max(31),
  monthly_rent: z.number().positive(),

  meal_opted: z.boolean(),
  breakfast_opted: z.boolean(),
  lunch_opted: z.boolean(),
  dinner_opted: z.boolean(),
  notes: z.string().optional().nullable(),
});

type EditFormValues = z.infer<typeof editResidentSchema>;

export default function EditResidentPage() {
  const router = useRouter();
  const { id } = useParams() as { id: string };
  const { data: resident, isLoading } = useResidentById(id);
  const updateResidentMutation = useUpdateResident();

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    watch,
    formState: { errors },
  } = useForm<EditFormValues>({
    resolver: zodResolver(editResidentSchema),
  });

  const mealOpted = watch("meal_opted");

  // Pre-fill form when resident loads
  useEffect(() => {
    if (resident) {
      const { user, profile } = resident;
      reset({
        name: user.name,
        email: user.email,
        phone: user.phone,
        purpose_of_stay: profile.purpose_of_stay,
        company_or_college: profile.company_or_college,
        city_of_origin: profile.city_of_origin,
        state_of_origin: profile.state_of_origin,
        permanent_address: profile.permanent_address,
        id_proof_type: profile.id_proof_type,
        id_proof_number: profile.id_proof_number,
        emergency_contact_name: profile.emergency_contact_name,
        emergency_contact_phone: profile.emergency_contact_phone,
        emergency_contact_relation: profile.emergency_contact_relation,
        room_id: profile.room_id,
        bed_number: profile.bed_number,
        security_deposit: profile.security_deposit,
        rent_due_date: profile.rent_due_date,
        monthly_rent: profile.monthly_rent,
        meal_opted: profile.meal_opted,
        breakfast_opted: profile.breakfast_opted,
        lunch_opted: profile.lunch_opted,
        dinner_opted: profile.dinner_opted,
        notes: profile.notes,
      });
    }
  }, [resident, reset]);

  const handleMealMasterToggle = (val: boolean) => {
    setValue("meal_opted", val);
    setValue("breakfast_opted", val);
    setValue("lunch_opted", val);
    setValue("dinner_opted", val);
  };

  const onSubmit = (data: EditFormValues) => {
    updateResidentMutation.mutate(
      { id, payload: data },
      {
        onSuccess: () => {
          router.push(`/dashboard/residents/${id}`);
        },
      }
    );
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl border border-border p-12 text-center text-textSecondary font-bold animate-pulse">
        Loading form...
      </div>
    );
  }

  if (!resident) {
    return (
      <div className="text-center py-12 space-y-4">
        <h2 className="text-xl font-bold text-textPrimary">Resident Not Found</h2>
        <Link href="/dashboard/residents" className="px-4 py-2 bg-[#4F7CFF] text-white rounded-xl text-xs font-bold">
          Back to Residents
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-left">
      {/* Header and Back navigation */}
      <div className="space-y-1">
        <Link
          href={`/dashboard/residents/${id}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4F7CFF] hover:underline"
        >
          <ArrowLeft size={14} /> Back to Profile
        </Link>
        <h1 className="text-2xl font-extrabold text-textPrimary tracking-tight">Edit Resident Profile</h1>
        <p className="text-xs text-textSecondary">
          Modify the contact details, room parameters, and food subscriptions for {resident.user.name}.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Section 1: Contact Details */}
        <div className="bg-white p-6 rounded-2xl border border-border shadow-sm space-y-4">
          <h3 className="text-sm font-extrabold text-textPrimary uppercase tracking-wider border-b border-border pb-3">
            1. Personal & Contact Details
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <InputField
              label="Full Name"
              name="name"
              error={errors.name?.message}
              register={register("name")}
            />
            <InputField
              label="Email Address"
              name="email"
              type="email"
              error={errors.email?.message}
              register={register("email")}
            />
            <InputField
              label="Phone Number"
              name="phone"
              error={errors.phone?.message}
              register={register("phone")}
            />
            <InputField
              label="Purpose of Stay"
              name="purpose_of_stay"
              error={errors.purpose_of_stay?.message}
              register={register("purpose_of_stay")}
            />
            <InputField
              label="Company or College"
              name="company_or_college"
              error={errors.company_or_college?.message}
              register={register("company_or_college")}
            />
            <InputField
              label="City of Origin"
              name="city_of_origin"
              error={errors.city_of_origin?.message}
              register={register("city_of_origin")}
            />
            <InputField
              label="State of Origin"
              name="state_of_origin"
              error={errors.state_of_origin?.message}
              register={register("state_of_origin")}
            />
            <div className="md:col-span-2">
              <InputField
                label="Permanent Address"
                name="permanent_address"
                error={errors.permanent_address?.message}
                register={register("permanent_address")}
              />
            </div>
          </div>
        </div>

        {/* Section 2: ID & Emergency */}
        <div className="bg-white p-6 rounded-2xl border border-border shadow-sm space-y-4">
          <h3 className="text-sm font-extrabold text-textPrimary uppercase tracking-wider border-b border-border pb-3">
            2. Identity Verification & Emergency Contacts
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <InputField
              label="ID Proof Type"
              name="id_proof_type"
              error={errors.id_proof_type?.message}
              register={register("id_proof_type")}
            />
            <InputField
              label="ID Proof Number"
              name="id_proof_number"
              error={errors.id_proof_number?.message}
              register={register("id_proof_number")}
            />
            <InputField
              label="Emergency Contact Name"
              name="emergency_contact_name"
              error={errors.emergency_contact_name?.message}
              register={register("emergency_contact_name")}
            />
            <InputField
              label="Emergency Contact Phone"
              name="emergency_contact_phone"
              error={errors.emergency_contact_phone?.message}
              register={register("emergency_contact_phone")}
            />
            <InputField
              label="Relationship"
              name="emergency_contact_relation"
              error={errors.emergency_contact_relation?.message}
              register={register("emergency_contact_relation")}
            />
          </div>
        </div>

        {/* Section 3: Room & Finance */}
        <div className="bg-white p-6 rounded-2xl border border-border shadow-sm space-y-4">
          <h3 className="text-sm font-extrabold text-textPrimary uppercase tracking-wider border-b border-border pb-3">
            3. Room & Financial Pricing
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <InputField
              label="Monthly Rent (₹)"
              name="monthly_rent"
              type="number"
              error={errors.monthly_rent?.message}
              register={register("monthly_rent", { valueAsNumber: true })}
            />
            <InputField
              label="Security Deposit (₹)"
              name="security_deposit"
              type="number"
              error={errors.security_deposit?.message}
              register={register("security_deposit", { valueAsNumber: true })}
            />
            <InputField
              label="Rent Due Date"
              name="rent_due_date"
              type="number"
              error={errors.rent_due_date?.message}
              register={register("rent_due_date", { valueAsNumber: true })}
            />
          </div>
        </div>

        {/* Section 4: Mess Plan */}
        <div className="bg-white p-6 rounded-2xl border border-border shadow-sm space-y-4">
          <h3 className="text-sm font-extrabold text-textPrimary uppercase tracking-wider border-b border-border pb-3">
            4. Mess Plan Configuration
          </h3>

          <div className="flex items-center gap-3 py-2">
            <input
              type="checkbox"
              id="meal_opted"
              {...register("meal_opted")}
              onChange={(e) => handleMealMasterToggle(e.target.checked)}
              className="w-4 h-4 rounded text-[#4F7CFF]"
            />
            <label htmlFor="meal_opted" className="text-xs font-bold text-textPrimary cursor-pointer select-none">
              Subscribe to PG Meals
            </label>
          </div>

          {mealOpted && (
            <div className="grid grid-cols-3 gap-4 animate-fadeIn">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="breakfast_opted"
                  {...register("breakfast_opted")}
                  className="w-4 h-4 rounded text-[#4F7CFF]"
                />
                <label htmlFor="breakfast_opted" className="text-xs font-bold text-textSecondary cursor-pointer select-none">
                  Breakfast
                </label>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="lunch_opted"
                  {...register("lunch_opted")}
                  className="w-4 h-4 rounded text-[#4F7CFF]"
                />
                <label htmlFor="lunch_opted" className="text-xs font-bold text-textSecondary cursor-pointer select-none">
                  Lunch
                </label>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="dinner_opted"
                  {...register("dinner_opted")}
                  className="w-4 h-4 rounded text-[#4F7CFF]"
                />
                <label htmlFor="dinner_opted" className="text-xs font-bold text-textSecondary cursor-pointer select-none">
                  Dinner
                </label>
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-border">
            <InputField
              label="Staff Notes"
              name="notes"
              placeholder="E.g., Vegetarian food preference, medical conditions, allergies"
              error={errors.notes?.message}
              register={register("notes")}
            />
          </div>
        </div>

        {/* Submit Actions */}
        <div className="flex justify-end gap-3 pt-4">
          <Link
            href={`/dashboard/residents/${id}`}
            className="px-5 py-2.5 bg-white border border-border text-textPrimary rounded-xl font-bold text-xs hover:bg-hoverBg transition-colors"
          >
            Cancel
          </Link>
          <LoadingButton
            type="submit"
            isLoading={updateResidentMutation.isPending}
            className="px-6 py-2.5 bg-[#FF8C42] hover:bg-[#FF8C42]/90 text-white rounded-xl text-xs font-bold shadow-sm"
          >
            <span className="flex items-center gap-1.5"><Save size={14} /> Save Changes</span>
          </LoadingButton>
        </div>
      </form>
    </div>
  );
}
