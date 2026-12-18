'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Eye, EyeOff, Home, AlertCircle } from 'lucide-react';

import InputField from '../ui/InputField';
import LoadingButton from '../ui/LoadingButton';
import { useLogin } from '../../hooks/useAuth';
import { LoginCredentials } from '../../types';

// Explicit validation schemas using Zod
const loginSchema = z.object({
  email_or_phone: z.string().min(1, 'Email or phone number is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [successState, setSuccessState] = useState(false);

  const { mutate: loginMutate, isPending } = useLogin();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email_or_phone: '',
      password: '',
    },
  });

  const onSubmit = (data: LoginFormValues) => {
    setApiError(null);
    const credentials: LoginCredentials = {
      email_or_phone: data.email_or_phone,
      password: data.password,
    };

    loginMutate(credentials, {
      onSuccess: () => {
        setSuccessState(true);
      },
      onError: (err: Error) => {
        // Cast error dynamically to retrieve custom response codes safely without 'any'
        interface AxiosResponseError extends Error {
          response?: {
            data?: {
              message?: string;
              errors?: {
                email_or_phone?: string;
              };
            };
          };
        }

        const axiosErr = err as AxiosResponseError;
        const errorMsg =
          axiosErr.response?.data?.message ||
          axiosErr.response?.data?.errors?.email_or_phone ||
          'Unable to log in. Please check your credentials and try again.';
        setApiError(errorMsg);
      },
    });
  };

  return (
    <div className="bg-white p-8 md:p-10 rounded-card shadow-card border border-border flex flex-col relative w-full overflow-hidden">
      {/* Brand logo header (Mobile viewports only) */}
      <div className="flex md:hidden items-center justify-center gap-2 mb-6 select-none">
        <div className="w-8 h-8 bg-primary text-white flex items-center justify-center rounded-lg shadow-sm">
          <Home size={16} className="stroke-[2.5]" />
        </div>
        <span className="font-sans font-bold text-xl text-textPrimary tracking-tight">
          Trivon
        </span>
      </div>

      {/* Success notification banner */}
      {successState && (
        <div className="bg-success/10 border border-success/20 text-success text-sm font-semibold rounded-xl p-4 mb-4 text-center animate-fadeIn">
          Login verified! Redirecting to your dashboard...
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
        {/* Email or Phone field */}
        <InputField
          label="Email or Phone"
          name="email_or_phone"
          type="text"
          placeholder="Enter email or phone number"
          error={errors.email_or_phone?.message}
          register={register('email_or_phone')}
        />

        {/* Password field */}
        <InputField
          label="Password"
          name="password"
          type={showPassword ? 'text' : 'password'}
          placeholder="Enter password"
          error={errors.password?.message}
          register={register('password')}
          rightElement={
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="hover:text-primary transition-colors focus:outline-none">
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          }
          hint={
            <Link
              href="/forgot-password"
              className="text-xs font-semibold text-primary hover:text-primary-hover transition-colors">
              Forgot password?
            </Link>
          }
        />

        {/* Submit CTA button */}
        <LoadingButton
          type="submit"
          isLoading={isPending}
          className="w-full text-base font-semibold">
          Sign In
        </LoadingButton>
      </form>

      {/* Center Divider */}
      <div className="relative flex items-center justify-center my-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-border"></div>
        </div>
        <span className="relative px-3 bg-white text-xs text-textSecondary/60 font-semibold uppercase tracking-widest">
          or
        </span>
      </div>

      {/* Reroute to register page link */}
      <div className="text-center text-sm font-medium text-textSecondary">
        Don't have an account?{' '}
        <Link
          href="/contact-support"
          className="text-primary hover:text-primary-hover font-semibold transition-colors">
          Contact Support
        </Link>
      </div>
    </div>
  );
}
