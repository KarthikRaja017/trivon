'use client';

import React, { useState } from 'react';
import {
  X,
  UserPlus,
  Copy,
  Check,
  ChevronRight,
  ChevronLeft,
  ShieldCheck,
  Building,
  FileText,
  Mail,
} from 'lucide-react';
import api from '../../lib/axios';

interface AddOwnerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function AddOwnerModal({
  isOpen,
  onClose,
  onSuccess,
}: AddOwnerModalProps) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Step 1: Basic Info
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  // Step 2: Email OTP
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  // Step 3: KYC
  const [aadhaarNumber, setAadhaarNumber] = useState('');
  const [panNumber, setPanNumber] = useState('');

  // Step 4: Business & Tax
  const [businessName, setBusinessName] = useState('');
  const [tradeLicense, setTradeLicense] = useState('');
  const [gstin, setGstin] = useState('');

  // Step 5: Compliance
  const [hasFireSafety, setHasFireSafety] = useState(false);
  const [hasNoc, setHasNoc] = useState(false);
  const [hasShopAct, setHasShopAct] = useState(false);

  const [credentials, setCredentials] = useState<{
    email: string;
    pass: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleSendOTP = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/superadmin/owners/send-otp', { email });
      if (res.data.success) {
        setOtpSent(true);
        setStep(2);
      } else {
        setError(res.data.message || 'Failed to send OTP.');
      }
    } catch (err: any) {
      setError(
        err.response?.data?.message || 'An error occurred while sending OTP.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/superadmin/owners/verify-otp', {
        email,
        otp,
      });
      if (res.data.success) {
        setStep(3);
      } else {
        setError(res.data.message || 'Failed to verify OTP.');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Invalid or expired OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      await handleSendOTP();
      return;
    }
    if (step === 2) {
      await handleVerifyOTP();
      return;
    }
    if (step < 5) {
      setStep(step + 1);
      return;
    }

    setError('');
    setLoading(true);

    try {
      const res = await api.post('/superadmin/owners', {
        name,
        email,
        phone,
        aadhaar_number: aadhaarNumber,
        pan_number: panNumber,
        business_name: businessName,
        trade_license_number: tradeLicense,
        gstin,
        has_fire_safety: hasFireSafety,
        has_noc: hasNoc,
        has_shop_act: hasShopAct,
      });

      if (res.data.success) {
        setCredentials({
          email: res.data.data.email,
          pass: res.data.data.generated_password,
        });
        onSuccess();
      } else {
        setError(res.data.message || 'Failed to create owner.');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'An error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (credentials) {
      navigator.clipboard.writeText(
        `Email: ${credentials.email}\nPassword: ${credentials.pass}`,
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const resetAndClose = () => {
    setStep(1);
    setName('');
    setEmail('');
    setPhone('');
    setOtp('');
    setOtpSent(false);
    setAadhaarNumber('');
    setPanNumber('');
    setBusinessName('');
    setTradeLicense('');
    setGstin('');
    setHasFireSafety(false);
    setHasNoc(false);
    setHasShopAct(false);
    setCredentials(null);
    setError('');
    onClose();
  };

  const steps = [
    { num: 1, title: 'Basic Info', icon: UserPlus },
    { num: 2, title: 'Verify', icon: Mail },
    { num: 3, title: 'KYC', icon: FileText },
    { num: 4, title: 'Business', icon: Building },
    { num: 5, title: 'Clearances', icon: ShieldCheck },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none">
      <div
        onClick={credentials ? undefined : resetAndClose}
        className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
      />
      <div className="relative bg-white w-full max-w-lg rounded-2xl border border-border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between p-6 pb-4 border-b border-border/80 bg-white z-10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center">
              {credentials ? (
                <Check size={20} className="stroke-[2.5]" />
              ) : (
                <UserPlus size={20} className="stroke-[2.5]" />
              )}
            </div>
            <div>
              <h3 className="font-black text-textPrimary text-lg tracking-tight">
                Onboard PG Owner
              </h3>
              <p className="text-xs font-bold text-textMuted uppercase tracking-wider mt-0.5">
                Partner Registration
              </p>
            </div>
          </div>
          {!credentials && (
            <button
              type="button"
              onClick={resetAndClose}
              className="p-2 hover:bg-hoverBg text-textSecondary rounded-xl transition-colors outline-none">
              <X size={20} />
            </button>
          )}
        </div>

        {/* Wizard Progress Bar */}
        {!credentials && (
          <div className="px-6 py-4 bg-[#F8F9FC] border-b border-border/80 shrink-0">
            <div className="flex items-center justify-between gap-1">
              {steps.map((s, i) => {
                const Icon = s.icon;
                const isActive = step === s.num;
                const isPassed = step > s.num;
                return (
                  <div
                    key={s.num}
                    className="flex flex-col items-center gap-1.5 flex-1 relative z-10">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black transition-colors ${
                        isActive
                          ? 'bg-primary text-white shadow-sm ring-4 ring-primary/10'
                          : isPassed
                            ? 'bg-success text-white'
                            : 'bg-white text-textMuted border border-border'
                      }`}>
                      {isPassed ? (
                        <Check size={14} className="stroke-[3]" />
                      ) : (
                        <Icon size={14} className="stroke-[2.5]" />
                      )}
                    </div>
                    <span
                      className={`text-[9px] font-black uppercase tracking-widest ${isActive ? 'text-primary' : isPassed ? 'text-success' : 'text-textMuted'}`}>
                      {s.title}
                    </span>
                    {/* Connecting Line */}
                    {i !== steps.length - 1 && (
                      <div
                        className={`absolute top-4 left-1/2 w-full h-0.5 -z-10 ${isPassed ? 'bg-success' : 'bg-border'}`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Content */}
        <div className="p-6 overflow-y-auto">
          {credentials ? (
            <div className="animate-fadeIn">
              <div className="bg-success/10 border border-success/20 rounded-xl p-5 text-center mb-6">
                <div className="w-14 h-14 bg-success text-white rounded-full flex items-center justify-center mx-auto mb-3 shadow-sm ring-4 ring-success/10">
                  <Check size={28} className="stroke-[3]" />
                </div>
                <h4 className="text-success font-black text-lg tracking-tight mb-1">
                  Owner Created Successfully
                </h4>
                <p className="text-success/80 text-xs font-semibold">
                  Credentials have been automatically emailed to the owner!
                </p>
              </div>

              <div className="bg-[#F8F9FC] border border-border rounded-xl p-5 mb-8">
                <div className="flex items-center justify-between mb-3 pb-3 border-b border-border/60">
                  <p className="text-[10px] font-black text-textMuted uppercase tracking-widest">
                    Email Address
                  </p>
                  <p className="font-bold text-textPrimary text-sm">
                    {credentials.email}
                  </p>
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-black text-textMuted uppercase tracking-widest">
                    Generated Password
                  </p>
                  <p className="font-mono font-bold text-primary text-base tracking-widest bg-primary/10 px-2 py-0.5 rounded">
                    {credentials.pass}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={resetAndClose}
                  className="flex-1 flex items-center justify-center gap-2 bg-transparent hover:bg-hoverBg text-textSecondary px-5 py-3 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none border border-border">
                  Close
                </button>
                <button
                  onClick={handleCopy}
                  className="flex-[2] flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-white px-5 py-3 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none shadow-sm">
                  {copied ? (
                    <Check size={18} className="stroke-[2.5]" />
                  ) : (
                    <Copy size={18} className="stroke-[2.5]" />
                  )}
                  {copied ? 'Copied to Clipboard' : 'Copy Credentials'}
                </button>
              </div>
            </div>
          ) : (
            <form
              id="owner-form"
              onSubmit={handleSubmit}
              className="font-sans text-xs flex flex-col min-h-[280px]">
              {error && (
                <div className="mb-4 p-3 bg-error/10 border border-error/20 text-error rounded-xl font-bold flex items-center gap-2">
                  <X size={16} /> {error}
                </div>
              )}

              <div className="flex-1 animate-fadeIn">
                {step === 1 && (
                  <div className="space-y-4">
                    <h4 className="font-black text-textPrimary text-sm uppercase tracking-wider mb-4 border-b border-border/60 pb-2">
                      1. Personal Information
                    </h4>
                    <div>
                      <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                        Full Name <span className="text-error">*</span>
                      </label>
                      <input
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. John Doe"
                        className="w-full bg-[#F8F9FC] border border-border/80 px-4 py-3 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors focus:ring-4 focus:ring-primary/10"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                        Email Address <span className="text-error">*</span>
                      </label>
                      <input
                        required
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="e.g. owner@example.com"
                        className="w-full bg-[#F8F9FC] border border-border/80 px-4 py-3 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors focus:ring-4 focus:ring-primary/10"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                        Phone Number <span className="text-error">*</span>
                      </label>
                      <input
                        required
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="e.g. 9876543210"
                        className="w-full bg-[#F8F9FC] border border-border/80 px-4 py-3 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors focus:ring-4 focus:ring-primary/10"
                      />
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-4">
                    <h4 className="font-black text-textPrimary text-sm uppercase tracking-wider mb-4 border-b border-border/60 pb-2">
                      2. Verify Email Address
                    </h4>
                    <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-xl mb-4">
                      <p className="text-[10px] font-medium text-blue-700 leading-relaxed">
                        We have sent a 6-digit OTP to <strong>{email}</strong>.
                        Please enter it below to verify the email address before
                        proceeding.
                      </p>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                        Enter OTP <span className="text-error">*</span>
                      </label>
                      <input
                        required
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        placeholder="123456"
                        maxLength={6}
                        className="w-full text-center tracking-[0.5em] text-lg bg-[#F8F9FC] border border-border/80 px-4 py-3 rounded-xl text-textPrimary font-black outline-none focus:border-primary transition-colors focus:ring-4 focus:ring-primary/10"
                      />
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-4">
                    <h4 className="font-black text-textPrimary text-sm uppercase tracking-wider mb-4 border-b border-border/60 pb-2">
                      3. Identity Verification (KYC)
                    </h4>
                    <div>
                      <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                        Aadhaar Number <span className="text-error">*</span>
                      </label>
                      <input
                        required
                        value={aadhaarNumber}
                        onChange={(e) => setAadhaarNumber(e.target.value)}
                        placeholder="12-digit Aadhaar Number"
                        maxLength={12}
                        className="w-full bg-[#F8F9FC] border border-border/80 px-4 py-3 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors focus:ring-4 focus:ring-primary/10"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                        PAN Number <span className="text-error">*</span>
                      </label>
                      <input
                        required
                        value={panNumber}
                        onChange={(e) =>
                          setPanNumber(e.target.value.toUpperCase())
                        }
                        placeholder="10-character PAN"
                        maxLength={10}
                        className="w-full bg-[#F8F9FC] border border-border/80 px-4 py-3 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors focus:ring-4 focus:ring-primary/10 uppercase"
                      />
                    </div>
                  </div>
                )}

                {step === 4 && (
                  <div className="space-y-4">
                    <h4 className="font-black text-textPrimary text-sm uppercase tracking-wider mb-4 border-b border-border/60 pb-2">
                      4. Business & Tax
                    </h4>
                    <div>
                      <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                        Business / Enterprise Name (Optional)
                      </label>
                      <input
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        placeholder="e.g. Royal Stays Private Limited"
                        className="w-full bg-[#F8F9FC] border border-border/80 px-4 py-3 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors focus:ring-4 focus:ring-primary/10"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                        GSTIN (Optional)
                      </label>
                      <input
                        value={gstin}
                        onChange={(e) => setGstin(e.target.value.toUpperCase())}
                        placeholder="15-digit GSTIN"
                        maxLength={15}
                        className="w-full bg-[#F8F9FC] border border-border/80 px-4 py-3 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors focus:ring-4 focus:ring-primary/10 uppercase"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                        Trade / Guest House License Number{' '}
                        <span className="text-error">*</span>
                      </label>
                      <input
                        required
                        value={tradeLicense}
                        onChange={(e) => setTradeLicense(e.target.value)}
                        placeholder="e.g. TRD/2026/09912"
                        className="w-full bg-[#F8F9FC] border border-border/80 px-4 py-3 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors focus:ring-4 focus:ring-primary/10"
                      />
                    </div>
                  </div>
                )}

                {step === 5 && (
                  <div className="space-y-4">
                    <h4 className="font-black text-textPrimary text-sm uppercase tracking-wider mb-4 border-b border-border/60 pb-2">
                      5. Legal & Safety Clearances
                    </h4>
                    <p className="text-[10px] text-textSecondary mb-4">
                      Confirm the owner possesses the following mandatory
                      clearances.
                    </p>

                    <label className="flex items-start gap-3 p-4 border border-border/80 rounded-xl hover:bg-[#F8F9FC] transition-colors cursor-pointer group">
                      <div className="pt-0.5">
                        <input
                          type="checkbox"
                          required
                          checked={hasFireSafety}
                          onChange={(e) => setHasFireSafety(e.target.checked)}
                          className="w-4 h-4 text-primary rounded focus:ring-primary/20 accent-primary"
                        />
                      </div>
                      <div>
                        <p className="font-bold text-textPrimary text-sm group-hover:text-primary transition-colors">
                          Fire Safety Certificate{' '}
                          <span className="text-error">*</span>
                        </p>
                        <p className="text-[10px] text-textSecondary mt-1">
                          NOC from local fire department indicating adherence to
                          building fire safety norms.
                        </p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 p-4 border border-border/80 rounded-xl hover:bg-[#F8F9FC] transition-colors cursor-pointer group">
                      <div className="pt-0.5">
                        <input
                          type="checkbox"
                          required
                          checked={hasNoc}
                          onChange={(e) => setHasNoc(e.target.checked)}
                          className="w-4 h-4 text-primary rounded focus:ring-primary/20 accent-primary"
                        />
                      </div>
                      <div>
                        <p className="font-bold text-textPrimary text-sm group-hover:text-primary transition-colors">
                          Housing Society / Police NOC{' '}
                          <span className="text-error">*</span>
                        </p>
                        <p className="text-[10px] text-textSecondary mt-1">
                          Formal commercial-use consent from local society and
                          police verification clearance.
                        </p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 p-4 border border-border/80 rounded-xl hover:bg-[#F8F9FC] transition-colors cursor-pointer group">
                      <div className="pt-0.5">
                        <input
                          type="checkbox"
                          required
                          checked={hasShopAct}
                          onChange={(e) => setHasShopAct(e.target.checked)}
                          className="w-4 h-4 text-primary rounded focus:ring-primary/20 accent-primary"
                        />
                      </div>
                      <div>
                        <p className="font-bold text-textPrimary text-sm group-hover:text-primary transition-colors">
                          Shop & Establishment License{' '}
                          <span className="text-error">*</span>
                        </p>
                        <p className="text-[10px] text-textSecondary mt-1">
                          Registration under local Shops and Establishments Act.
                        </p>
                      </div>
                    </label>
                  </div>
                )}
              </div>
            </form>
          )}
        </div>

        {/* Footer Actions */}
        {!credentials && (
          <div className="p-6 bg-white border-t border-border/80 shrink-0 flex items-center justify-between">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                className="flex items-center gap-1.5 px-4 py-2.5 text-textSecondary hover:text-textPrimary hover:bg-hoverBg rounded-xl font-bold uppercase tracking-wider transition-colors outline-none">
                <ChevronLeft size={16} /> Back
              </button>
            ) : (
              <div />
            )}

            <button
              type="submit"
              form="owner-form"
              disabled={loading}
              className="bg-primary hover:bg-primary/90 text-white px-6 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none disabled:opacity-60 flex items-center gap-2 shadow-sm">
              {loading && (
                <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
              )}
              {step === 1
                ? loading
                  ? 'Sending...'
                  : 'Send OTP'
                : step === 2
                  ? loading
                    ? 'Verifying...'
                    : 'Verify'
                  : step === 5
                    ? loading
                      ? 'Creating...'
                      : 'Generate Credentials'
                    : 'Continue'}
              {step !== 5 && !loading && <ChevronRight size={16} />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
