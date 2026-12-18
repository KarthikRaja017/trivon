"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Eye, EyeOff, Home, AlertCircle, ArrowLeft } from "lucide-react";

import InputField from "../ui/InputField";
import LoadingButton from "../ui/LoadingButton";
import { useRegister } from "../../hooks/useAuth";
import { RegisterPayload } from "../../types";

// Explicit Multi-step Registration schema
const registerSchema = z
  .object({
    // Step 1: User details
    name: z.string().min(2, "Full Name must be at least 2 characters"),
    email: z.string().email("Invalid email address"),
    phone: z.string().regex(/^\d{10,15}$/, "Phone must contain 10 to 15 digits"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(8, "Confirm Password is required"),

    // Step 2: PG Details
    pg_name: z.string().min(2, "PG Property Name must be at least 2 characters"),
    pg_address: z.string().min(5, "Full PG Address must be at least 5 characters"),
    pg_city: z.string().min(2, "PG City is required"),
    pg_pincode: z.string().regex(/^\d{6}$/, "Pincode must be exactly 6 digits"),
    pg_total_rooms: z.coerce.number().min(0, "Rooms cannot be negative"),
    pg_total_beds: z.coerce.number().min(0, "Beds cannot be negative"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export default function RegisterForm() {
  const [step, setStep] = useState(1);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [successState, setSuccessState] = useState(false);

  const { mutate: registerMutate, isPending } = useRegister();

  const {
    register,
    handleSubmit,
    trigger,
    watch,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    mode: "onTouched",
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
      pg_name: "",
      pg_address: "",
      pg_city: "",
      pg_pincode: "",
      pg_total_rooms: 0,
      pg_total_beds: 0,
    },
  });

  const watchedPassword = watch("password");

  // Visual Strength Indicators
  interface StrengthRating {
    label: string;
    color: string;
    percent: string;
  }

  const getPasswordStrength = (password: string): StrengthRating => {
    if (!password) return { label: "", color: "bg-transparent", percent: "w-0" };
    if (password.length < 8) return { label: "Too Short", color: "bg-error", percent: "w-1/3" };
    
    const hasLetters = /[a-zA-Z]/.test(password);
    const hasNumbers = /[0-9]/.test(password);
    const hasSpecial = /[^a-zA-Z0-9]/.test(password);

    if (hasLetters && hasNumbers && hasSpecial && password.length >= 10) {
      return { label: "Strong", color: "bg-success", percent: "w-full" };
    } else if (hasLetters && hasNumbers) {
      return { label: "Medium", color: "bg-accent", percent: "w-2/3" };
    }
    return { label: "Weak", color: "bg-error", percent: "w-1/3" };
  };

  const strength = getPasswordStrength(watchedPassword);

  const handleNextStep = async () => {
    // Manually trigger validation for Step 1 fields before moving to Step 2
    const isStep1Valid = await trigger(["name", "email", "phone", "password", "confirmPassword"]);
    if (isStep1Valid) {
      setApiError(null);
      setStep(2);
    }
  };

  const onSubmit = (data: RegisterFormValues) => {
    setApiError(null);
    
    const submissionPayload: RegisterPayload = {
      name: data.name,
      email: data.email,
      phone: data.phone,
      password: data.password,
      role: "owner", // Registers as owner by default
      pg_name: data.pg_name,
      pg_address: data.pg_address,
      pg_city: data.pg_city,
      pg_pincode: data.pg_pincode,
      pg_total_rooms: data.pg_total_rooms,
      pg_total_beds: data.pg_total_beds,
      pg_amenities: ["Wi-Fi", "Daily Cleaning", "CCTV", "Power Backup", "Food"],
    };

    registerMutate(submissionPayload, {
      onSuccess: () => {
        setSuccessState(true);
      },
      onError: (err: Error) => {
        interface AxiosResponseError extends Error {
          response?: {
            data?: {
              message?: string;
            };
          };
        }
        
        const axiosErr = err as AxiosResponseError;
        const errorMsg =
          axiosErr.response?.data?.message || 
          "Registration failed. Please verify that your email and phone numbers are unique.";
        setApiError(errorMsg);
      },
    });
  };

  return (
    <div className="bg-white p-8 md:p-10 rounded-card shadow-card border border-border flex flex-col relative w-full overflow-hidden">
      
      {/* Progress metrics */}
      <div className="w-full space-y-2 mb-6">
        <div className="flex justify-between items-center text-xs font-bold text-primary uppercase tracking-wide">
          <span>{step === 1 ? "Step 1 of 2: Your Details" : "Step 2 of 2: PG Details"}</span>
          <span>{step === 1 ? "50%" : "100%"}</span>
        </div>
        <div className="w-full h-1.5 bg-border rounded-full overflow-hidden">
          <div 
            className="h-full bg-primary transition-all duration-300"
            style={{ width: step === 1 ? "50%" : "100%" }}
          />
        </div>
      </div>

      {/* Success notification banner */}
      {successState && (
        <div className="bg-success/10 border border-success/20 text-success text-sm font-semibold rounded-xl p-4 mb-4 text-center animate-fadeIn">
          Account created successfully! Redirecting to your dashboard...
        </div>
      )}

      {/* API Failure notification banner */}
      {apiError && (
        <div className="bg-error/10 border border-error/20 text-error text-xs font-semibold rounded-xl p-4 mb-4 flex items-start gap-2.5 animate-fadeIn">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span className="leading-relaxed">{apiError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        
        {/* STEP 1: Personal Profile Details */}
        {step === 1 && (
          <div className="space-y-4 animate-fadeIn">
            
            <InputField
              label="Full Name"
              name="name"
              type="text"
              placeholder="Enter your full name"
              error={errors.name?.message}
              register={register("name")}
            />

            <InputField
              label="Email Address"
              name="email"
              type="email"
              placeholder="Enter email address"
              error={errors.email?.message}
              register={register("email")}
            />

            <InputField
              label="Phone Number"
              name="phone"
              type="tel"
              placeholder="Enter 10-digit mobile number"
              error={errors.phone?.message}
              register={register("phone")}
              hint="Indian format (no country code)"
            />

            {/* Password input with live metrics */}
            <div className="space-y-2">
              <InputField
                label="Password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="Create secure password"
                error={errors.password?.message}
                register={register("password")}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="hover:text-primary transition-colors focus:outline-none"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                }
              />
              
              {watchedPassword && (
                <div className="space-y-1.5 animate-fadeIn">
                  <div className="flex justify-between items-center text-[10px] font-bold text-textSecondary uppercase tracking-wide">
                    <span>Strength:</span>
                    <span className={`font-extrabold ${
                      strength.label === "Strong" ? "text-success" : strength.label === "Medium" ? "text-accent" : "text-error"
                    }`}>
                      {strength.label}
                    </span>
                  </div>
                  <div className="w-full h-1 bg-border rounded-full overflow-hidden">
                    <div className={`h-full ${strength.color} ${strength.percent} transition-all duration-300`} />
                  </div>
                </div>
              )}
            </div>

            <InputField
              label="Confirm Password"
              name="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              placeholder="Confirm password"
              error={errors.confirmPassword?.message}
              register={register("confirmPassword")}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="hover:text-primary transition-colors focus:outline-none"
                >
                  {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              }
            />

            <LoadingButton
              type="button"
              onClick={handleNextStep}
              className="w-full text-base font-semibold"
            >
              Continue
            </LoadingButton>

          </div>
        )}

        {/* STEP 2: PG Property details */}
        {step === 2 && (
          <div className="space-y-4 animate-fadeIn">
            
            <InputField
              label="PG Property Name"
              name="pg_name"
              type="text"
              placeholder="Enter PG name (e.g. Trivon Luxury Stay)"
              error={errors.pg_name?.message}
              register={register("pg_name")}
            />

            <div className="space-y-1 text-left">
              <label htmlFor="pg_address" className="text-xs font-semibold text-textPrimary tracking-wide">
                PG Property Address
              </label>
              <textarea
                id="pg_address"
                placeholder="Enter complete PG address"
                rows={2}
                {...register("pg_address")}
                className={`w-full bg-inputBg border-1.5 border-border rounded-xl py-3 px-4 text-sm text-textPrimary placeholder:text-textSecondary/60 focus:bg-white focus:border-primary focus:shadow-input outline-none transition-all ${
                  errors.pg_address ? "border-error focus:border-error focus:shadow-none" : ""
                }`}
              />
              {errors.pg_address?.message && (
                <span className="text-xs font-medium text-error block animate-fadeIn">
                  {errors.pg_address.message}
                </span>
              )}
            </div>

            <InputField
              label="City"
              name="pg_city"
              type="text"
              placeholder="Enter city (e.g. Bangalore, Delhi)"
              error={errors.pg_city?.message}
              register={register("pg_city")}
            />

            <InputField
              label="Pincode"
              name="pg_pincode"
              type="text"
              maxLength={6}
              placeholder="Enter 6-digit pin"
              error={errors.pg_pincode?.message}
              register={register("pg_pincode")}
            />

            <div className="grid grid-cols-2 gap-4">
              <InputField
                label="Total Rooms"
                name="pg_total_rooms"
                type="number"
                placeholder="0"
                error={errors.pg_total_rooms?.message}
                register={register("pg_total_rooms")}
              />

              <InputField
                label="Total Beds"
                name="pg_total_beds"
                type="number"
                placeholder="0"
                error={errors.pg_total_beds?.message}
                register={register("pg_total_beds")}
              />
            </div>

            <div className="space-y-3 pt-2">
              <LoadingButton
                type="submit"
                isLoading={isPending}
                className="w-full text-base font-semibold"
              >
                Create Account
              </LoadingButton>

              {/* Step return button */}
              <button
                type="button"
                onClick={() => setStep(1)}
                className="flex items-center justify-center gap-2 text-xs font-bold text-textSecondary hover:text-textPrimary w-full py-2.5 transition-colors focus:outline-none"
              >
                <ArrowLeft size={14} />
                <span>Back to Step 1</span>
              </button>
            </div>

          </div>
        )}

      </form>

      {/* Return to sign in link */}
      {step === 1 && (
        <div className="text-center text-sm font-medium text-textSecondary mt-6">
          Already have an account?{" "}
          <Link 
            href="/login" 
            className="text-primary hover:text-primary-hover font-semibold transition-colors"
          >
            Sign In
          </Link>
        </div>
      )}

    </div>
  );
}
