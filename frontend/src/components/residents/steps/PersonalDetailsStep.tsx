import React from "react";
import { UseFormRegister, FieldErrors, UseFormWatch } from "react-hook-form";
import InputField from "../../ui/InputField";

interface PersonalDetailsStepProps {
  register: UseFormRegister<any>;
  errors: FieldErrors<any>;
  watch: UseFormWatch<any>;
}

export default function PersonalDetailsStep({
  register,
  errors,
  watch,
}: PersonalDetailsStepProps) {
  const purposeOfStay = watch("purpose_of_stay");

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-bold text-textPrimary">Personal Details</h3>
        <p className="text-xs text-textSecondary">
          Enter the resident's basic contact and verification information.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <InputField
          label="Full Name"
          name="name"
          placeholder="Enter resident's full name"
          error={errors.name?.message as string}
          register={register("name")}
        />

        <InputField
          label="Email Address"
          name="email"
          type="email"
          placeholder="Enter email address"
          error={errors.email?.message as string}
          register={register("email")}
        />

        <InputField
          label="Phone Number"
          name="phone"
          placeholder="Enter 10-digit mobile number"
          error={errors.phone?.message as string}
          register={register("phone")}
        />

        <div className="space-y-1.5 w-full text-left">
          <label htmlFor="purpose_of_stay" className="text-xs font-semibold text-textPrimary tracking-wide">
            Purpose of Stay
          </label>
          <select
            id="purpose_of_stay"
            {...register("purpose_of_stay")}
            className="w-full bg-[#FFFDFB] border border-[#F0E2D6] rounded-xl py-3 px-4 text-sm text-[#1F2430] focus:bg-white focus:border-[#FF6B00] outline-none transition-all"
          >
            <option value="Working Professional">Working Professional</option>
            <option value="Student">Student</option>
            <option value="Other">Other</option>
          </select>
          {errors.purpose_of_stay?.message && (
            <span className="text-xs font-medium text-error block mt-1">
              {errors.purpose_of_stay.message as string}
            </span>
          )}
        </div>

        {purposeOfStay === "Working Professional" && (
          <InputField
            label="Company Name"
            name="company_or_college"
            placeholder="Enter employer company name"
            error={errors.company_or_college?.message as string}
            register={register("company_or_college")}
          />
        )}

        {purposeOfStay === "Student" && (
          <InputField
            label="College Name"
            name="company_or_college"
            placeholder="Enter college/university name"
            error={errors.company_or_college?.message as string}
            register={register("company_or_college")}
          />
        )}

        {purposeOfStay === "Other" && (
          <InputField
            label="Remarks / Description"
            name="company_or_college"
            placeholder="E.g., job hunting, visiting family"
            error={errors.company_or_college?.message as string}
            register={register("company_or_college")}
          />
        )}
      </div>

      <div className="border-t border-border pt-6 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-textPrimary">Address & Origin</h3>
          <p className="text-xs text-textSecondary">
            Details of where the resident originally belongs.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <InputField
            label="City of Origin"
            name="city_of_origin"
            placeholder="E.g., Mumbai, Bangalore"
            error={errors.city_of_origin?.message as string}
            register={register("city_of_origin")}
          />

          <InputField
            label="State of Origin"
            name="state_of_origin"
            placeholder="E.g., Maharashtra, Karnataka"
            error={errors.state_of_origin?.message as string}
            register={register("state_of_origin")}
          />

          <div className="md:col-span-2">
            <InputField
              label="Permanent Address"
              name="permanent_address"
              placeholder="Enter complete permanent residential address"
              error={errors.permanent_address?.message as string}
              register={register("permanent_address")}
            />
          </div>
        </div>
      </div>

      <div className="border-t border-border pt-6 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-textPrimary">Identity Verification</h3>
          <p className="text-xs text-textSecondary">
            National identity proof details for verification.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5 w-full text-left">
            <label htmlFor="id_proof_type" className="text-xs font-semibold text-textPrimary tracking-wide">
              ID Proof Type
            </label>
            <select
              id="id_proof_type"
              {...register("id_proof_type")}
              className="w-full bg-[#FFFDFB] border border-[#F0E2D6] rounded-xl py-3 px-4 text-sm text-[#1F2430] focus:bg-white focus:border-[#FF6B00] outline-none transition-all"
            >
              <option value="aadhaar">Aadhaar Card</option>
              <option value="pan_card">PAN Card</option>
              <option value="driving_license">Driving License</option>
              <option value="passport">Passport</option>
              <option value="college_id">College ID</option>
            </select>
            {errors.id_proof_type?.message && (
              <span className="text-xs font-medium text-error block mt-1">
                {errors.id_proof_type.message as string}
              </span>
            )}
          </div>

          <InputField
            label="ID Proof Number"
            name="id_proof_number"
            placeholder="Enter ID proof details / number"
            error={errors.id_proof_number?.message as string}
            register={register("id_proof_number")}
          />
        </div>
      </div>

      <div className="border-t border-border pt-6 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-textPrimary">Emergency Contact</h3>
          <p className="text-xs text-textSecondary">
            Details of a family member/guardian to contact in case of emergencies.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <InputField
            label="Contact Name"
            name="emergency_contact_name"
            placeholder="Guardian's name"
            error={errors.emergency_contact_name?.message as string}
            register={register("emergency_contact_name")}
          />

          <InputField
            label="Relationship"
            name="emergency_contact_relation"
            placeholder="E.g., Father, Mother, Brother"
            error={errors.emergency_contact_relation?.message as string}
            register={register("emergency_contact_relation")}
          />

          <InputField
            label="Contact Phone"
            name="emergency_contact_phone"
            placeholder="10-digit mobile number"
            error={errors.emergency_contact_phone?.message as string}
            register={register("emergency_contact_phone")}
          />
        </div>
      </div>
    </div>
  );
}
