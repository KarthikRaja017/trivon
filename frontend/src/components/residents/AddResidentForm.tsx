'use client';

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useRouter } from 'next/navigation';
import {
  User,
  Home,
  FileText,
  Utensils,
  Award,
  ArrowLeft,
  ArrowRight,
  Save,
} from 'lucide-react';

import PersonalDetailsStep from './steps/PersonalDetailsStep';
import RoomAllocationStep from './steps/RoomAllocationStep';
import DocumentsStep from './steps/DocumentsStep';
import MealPlanStep from './steps/MealPlanStep';
import ReviewStep from './steps/ReviewStep';
import { useAddResident } from '../../hooks/residents/useAddResident';

// Zod Schema covering all 5 steps
const residentFormSchema = z.object({
  name: z.string().min(2, 'Full Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  phone: z
    .string()
    .regex(/^[0-9]{10}$/, 'Phone must be a valid 10-digit number'),
  purpose_of_stay: z.string().min(1, 'Purpose of stay is required'),
  company_or_college: z.string().optional().nullable(),
  city_of_origin: z.string().min(1, 'City of origin is required'),
  state_of_origin: z.string().min(1, 'State of origin is required'),
  permanent_address: z
    .string()
    .min(5, 'Permanent address must be at least 5 characters'),
  id_proof_type: z.string().min(1, 'ID proof type is required'),
  id_proof_number: z.string().min(2, 'ID proof number is required'),
  emergency_contact_name: z
    .string()
    .min(2, 'Emergency contact name is required'),
  emergency_contact_phone: z
    .string()
    .regex(/^[0-9]{10}$/, 'Emergency contact phone must be 10 digits'),
  emergency_contact_relation: z.string().min(1, 'Relationship is required'),

  room_id: z.string().min(1, 'Please select a room'),
  room_number: z.string().optional(),
  floor: z.number().optional(),
  room_type: z.string().optional(),
  bed_number: z.string().min(1, 'Please select a bed space'),
  check_in_date: z.string().min(1, 'Check-in date is required'),
  security_deposit: z
    .number({ invalid_type_error: 'Must be a number' })
    .positive('Must be greater than 0'),
  rent_due_date: z
    .number()
    .min(1)
    .max(31, 'Must be a valid day of month (1-31)'),
  monthly_rent: z.number().positive(),

  documents: z.array(z.any()).default([]),
  profile_photo: z.string().nullable().default(null),
  profile_photo_file: z.any().optional(),
  meal_opted: z.boolean().default(false),
  breakfast_opted: z.boolean().default(false),
  lunch_opted: z.boolean().default(false),
  dinner_opted: z.boolean().default(false),
});

type ResidentFormValues = z.infer<typeof residentFormSchema>;

export default function AddResidentForm() {
  const router = useRouter();
  const [activeStep, setActiveStep] = useState(1);
  const addResidentMutation = useAddResident();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    trigger,
    formState: { errors },
  } = useForm<ResidentFormValues>({
    resolver: zodResolver(residentFormSchema),
    mode: 'onChange',
    defaultValues: {
      purpose_of_stay: 'Working Professional',
      id_proof_type: 'aadhaar',
      documents: [],
      profile_photo: null,
      meal_opted: false,
      breakfast_opted: false,
      lunch_opted: false,
      dinner_opted: false,
      rent_due_date: 5,
    },
  });

  const steps = [
    { num: 1, label: 'Personal Details', icon: User },
    { num: 2, label: 'Room Allocation', icon: Home },
    { num: 3, label: 'Documents', icon: FileText },
    { num: 4, label: 'Meal Plan', icon: Utensils },
    { num: 5, label: 'Review', icon: Award },
  ];

  // Dynamic step validator
  const [canSubmit, setCanSubmit] = useState(false);

  useEffect(() => {
    if (activeStep === 5) {
      setCanSubmit(false);
      const timer = setTimeout(() => setCanSubmit(true), 800);
      return () => clearTimeout(timer);
    }
  }, [activeStep]);

  const handleNext = async () => {
    let isValid = false;

    if (activeStep === 1) {
      isValid = await trigger([
        'name',
        'email',
        'phone',
        'purpose_of_stay',
        'company_or_college',
        'city_of_origin',
        'state_of_origin',
        'permanent_address',
        'id_proof_type',
        'id_proof_number',
        'emergency_contact_name',
        'emergency_contact_phone',
        'emergency_contact_relation',
      ]);
    } else if (activeStep === 2) {
      isValid = await trigger([
        'room_id',
        'bed_number',
        'check_in_date',
        'security_deposit',
        'rent_due_date',
        'monthly_rent',
      ]);
    } else if (activeStep === 3) {
      // Validate that at least ID proof is uploaded
      const documentsList = watch('documents') || [];
      const hasIdProof = documentsList.some(
        (d) => d.document_type === 'id_proof',
      );
      if (!hasIdProof) {
        alert('Please upload ID Proof before proceeding.');
        return;
      }
      isValid = true;
    } else if (activeStep === 4) {
      isValid = true;
    }

    if (isValid) {
      setActiveStep((prev) => Math.min(prev + 1, steps.length));
    }
  };

  const handleBack = () => {
    setActiveStep((prev) => Math.max(prev - 1, 1));
  };

  const [createdCredentials, setCreatedCredentials] = useState<{ email: string; pass: string } | null>(null);

  const onSubmit = (data: ResidentFormValues) => {
    // PREVENT accidental early submission (e.g. by hitting Enter on an earlier step)
    if (activeStep !== 5) {
      handleNext();
      return;
    }

    const payload = {
      ...data,
      documents_files: data.documents.map((d) => ({
        file: d.file,
        type: d.document_type,
      })),
      // Clean up the documents array to not send Files in the raw JSON payload
      documents: data.documents.map((d) => ({
        document_type: d.document_type,
        file_name: d.file_name,
      })),
    };

    addResidentMutation.mutate(payload, {
      onSuccess: () => {
        setCreatedCredentials({
          email: data.email,
          pass: "TrivonResident2026!",
        });
      },
      onError: (err) => {
        console.error('Failed to onboard resident', err);
        alert(err.message || 'Failed to onboard resident');
      },
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Horizontal Stepper Progress Indicator */}
      <div className="bg-white p-5 rounded-2xl border border-border shadow-sm">
        <div className="hidden sm:flex justify-between items-center relative">
          {/* Connector Line */}
          <div className="absolute top-1/2 left-6 right-6 h-0.5 bg-gray-100 -translate-y-1/2 -z-10" />
          <div
            className="absolute top-1/2 left-6 h-0.5 bg-[#FF6B00] -translate-y-1/2 transition-all duration-300 -z-10"
            style={{
              width: `${((activeStep - 1) / (steps.length - 1)) * 95}%`,
            }}
          />

          {steps.map((step) => {
            const Icon = step.icon;
            const isCompleted = activeStep > step.num;
            const isActive = activeStep === step.num;

            return (
              <div
                key={step.num}
                className="flex flex-col items-center gap-1.5 shrink-0 bg-white px-2">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold text-xs tracking-wide transition-all ${
                    isCompleted
                      ? 'bg-[#16A34A] text-white'
                      : isActive
                        ? 'bg-[#FF6B00] text-white shadow-sm ring-4 ring-[#FF6B00]/15'
                        : 'bg-[#FFFDFB] border border-border text-textSecondary'
                  }`}>
                  {isCompleted ? '✓' : step.num}
                </div>
                <span
                  className={`text-[11px] font-bold ${
                    isActive
                      ? 'text-[#FF6B00]'
                      : isCompleted
                        ? 'text-textPrimary'
                        : 'text-textSecondary'
                  }`}>
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Mobile Header (Step description banner) */}
        <div className="sm:hidden flex items-center justify-between text-left">
          <div>
            <span className="text-[10px] uppercase font-bold tracking-widest text-textSecondary">
              Step {activeStep} of {steps.length}
            </span>
            <h2 className="font-extrabold text-base text-textPrimary tracking-tight">
              {steps[activeStep - 1].label}
            </h2>
          </div>
          <div className="w-8 h-8 rounded-full bg-[#FF6B00]/10 text-[#FF6B00] font-bold text-xs flex items-center justify-center">
            {activeStep}
          </div>
        </div>
      </div>

      {/* Dynamic Form Step Card */}
      <form
        onSubmit={handleSubmit(onSubmit)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (activeStep !== 5) handleNext();
          }
        }}
        className="bg-white p-6 sm:p-8 rounded-2xl border border-border shadow-sm">
        <div className="min-h-[350px]">
          {activeStep === 1 && (
            <PersonalDetailsStep
              register={register}
              errors={errors}
              watch={watch}
            />
          )}
          {activeStep === 2 && (
            <RoomAllocationStep
              register={register}
              errors={errors}
              setValue={setValue}
              watch={watch}
            />
          )}
          {activeStep === 3 && (
            <DocumentsStep setValue={setValue} watch={watch} errors={errors} />
          )}
          {activeStep === 4 && (
            <MealPlanStep setValue={setValue} watch={watch} />
          )}
          {activeStep === 5 && (
            <ReviewStep watch={watch} onEdit={setActiveStep} />
          )}
        </div>

        {/* Form Control Buttons */}
        <div className="mt-8 pt-6 border-t border-border flex justify-between items-center">
          <button
            type="button"
            onClick={handleBack}
            disabled={activeStep === 1}
            className={`px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
              activeStep === 1
                ? 'text-textMuted bg-gray-50 border border-gray-100 cursor-not-allowed'
                : 'text-textPrimary border border-border bg-white hover:bg-hoverBg'
            }`}>
            <ArrowLeft size={14} /> Back
          </button>

          {activeStep < steps.length ? (
            <button
              type="button"
              onClick={handleNext}
              className="px-6 py-2.5 bg-[#FF6B00] hover:bg-[#FF6B00]/90 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-sm transition-all">
              Continue <ArrowRight size={14} />
            </button>
          ) : (
            <button
              type="submit"
              disabled={addResidentMutation.isPending || !canSubmit}
              className={`px-6 py-2.5 bg-[#FF8433] hover:bg-[#FF8433]/90 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-sm transition-all ${!canSubmit ? 'opacity-50 cursor-not-allowed' : 'animate-pulse'}`}>
              {addResidentMutation.isPending
                ? 'Onboarding...'
                : 'Confirm & Save'}{' '}
              <Save size={14} />
            </button>
          )}
        </div>
      </form>

      {/* SUCCESS CREDENTIALS POPUP DIALOG */}
      {createdCredentials && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-md flex items-center justify-center z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl border border-border shadow-lg p-6 max-w-md w-full mx-4 text-center space-y-4">
            <div className="w-12 h-12 bg-success/15 text-success rounded-full flex items-center justify-center mx-auto text-xl font-bold">
              ✓
            </div>
            <div>
              <h3 className="font-extrabold text-lg text-textPrimary tracking-tight">Onboarding Complete!</h3>
              <p className="text-xs text-textSecondary mt-1">Here are the login credentials for the resident. Share these details so they can access their Resident Portal.</p>
            </div>

            <div className="bg-[#FFFDFB] border border-border rounded-xl p-4 text-left space-y-2.5 font-mono text-[11px] select-all">
              <div>
                <span className="block text-[9px] font-bold text-textMuted uppercase tracking-wider font-sans">Login Identifier (Email / Phone)</span>
                <span className="text-textPrimary font-bold">{createdCredentials.email}</span>
              </div>
              <div className="border-t border-border/60 pt-2.5">
                <span className="block text-[9px] font-bold text-textMuted uppercase tracking-wider font-sans">Temporary Password</span>
                <span className="text-textPrimary font-bold">{createdCredentials.pass}</span>
              </div>
            </div>

            <div className="pt-2">
              <button
                onClick={() => {
                  setCreatedCredentials(null);
                  router.push('/dashboard/residents');
                }}
                className="w-full py-3 bg-[#FF6B00] hover:bg-[#FF6B00]/90 text-white rounded-xl font-bold text-xs uppercase tracking-wider shadow-sm transition-all"
              >
                Close & Continue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
