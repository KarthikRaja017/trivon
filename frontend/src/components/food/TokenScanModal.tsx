"use client";
import React, { useState, useEffect } from "react";
import Portal from "../ui/Portal";
import { X, Hash, CheckCircle2, AlertCircle, Sparkles, ChevronRight, Loader2, Home, Utensils } from "lucide-react";
import api from "../../lib/axios";

interface ResidentLookup {
  resident_id: string;
  resident_name: string;
  room_number: string | null;
  meal_otp: string;
  breakfast_opted: boolean;
  lunch_opted: boolean;
  dinner_opted: boolean;
  tokens_today: Record<string, { status: string; token_id: string; token_code: string }>;
}

interface ClaimResult {
  resident_name: string;
  room_number: string | null;
  meal_type: string;
  meal_otp: string;
  claimed_at: string;
}

interface TokenScanModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessClaim?: () => void;
  initialMode?: "otp" | "pin" | "manual";
}

const MEAL_CONFIG = {
  breakfast: { icon: "🌅", label: "Breakfast", color: "#FF6B00", bg: "#FFF3E8", border: "#FF6B00" },
  lunch: { icon: "☀️", label: "Lunch", color: "#16A34A", bg: "#E6F7EC", border: "#16A34A" },
  dinner: { icon: "🌙", label: "Dinner", color: "#FF6B00", bg: "#F5F8FF", border: "#FF6B00" },
} as const;

export default function TokenScanModal({ isOpen, onClose, onSuccessClaim, initialMode = "otp" }: TokenScanModalProps) {
  const [mode, setMode] = useState<"otp" | "pin" | "manual">("otp");

  // Sync mode with initialMode whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
    }
  }, [isOpen, initialMode]);

  // Stage 1: OTP entry
  const [otp, setOtp] = useState("");
  const [looking, setLooking] = useState(false);
  const [lookupResult, setLookupResult] = useState<ResidentLookup | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  // Stage 2: Meal selection & claim
  const [claiming, setClaiming] = useState(false);
  const [claimResult, setClaimResult] = useState<ClaimResult | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);

  // Token PIN states
  const [pin, setPin] = useState("");
  const [verifyingPin, setVerifyingPin] = useState(false);
  const [pinSuccess, setPinSuccess] = useState<string | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);

  // Manual Issuance states (Outsider/Guest friendly, zero background loading!)
  const [manualMeal, setManualMeal] = useState<"breakfast" | "lunch" | "dinner">("breakfast");
  const [manualReason, setManualReason] = useState("");
  const [issuingToken, setIssuingToken] = useState(false);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [issuedForName, setIssuedForName] = useState<string | null>(null);
  const [issueError, setIssueError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleReset = () => {
    setOtp("");
    setLooking(false);
    setLookupResult(null);
    setLookupError(null);
    setClaiming(false);
    setClaimResult(null);
    setClaimError(null);
    setPin("");
    setVerifyingPin(false);
    setPinSuccess(null);
    setPinError(null);
    setManualMeal("breakfast");
    setManualReason("");
    setIssuingToken(false);
    setGeneratedCode(null);
    setIssuedForName(null);
    setIssueError(null);
  };

  const handleClose = () => {
    handleReset();
    onClose();
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length !== 4 || !/^\d{4}$/.test(otp)) {
      setLookupError("Please enter a valid 4-digit OTP");
      return;
    }
    setLooking(true);
    setLookupError(null);
    setLookupResult(null);
    try {
      const res = await api.post("/food/tokens/lookup-otp", { otp });
      setLookupResult(res.data?.data);
    } catch (err: any) {
      setLookupError(err?.response?.data?.message || "OTP not found. Please check the number.");
    } finally {
      setLooking(false);
    }
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length !== 4 || !/^\d{4}$/.test(pin)) {
      setPinError("Please enter a valid 4-digit PIN");
      return;
    }
    setVerifyingPin(true);
    setPinError(null);
    setPinSuccess(null);
    try {
      const res = await api.post("/food/tokens/claim", { token_code: pin.toUpperCase() });
      setPinSuccess(res.data?.message || "Token verified and claimed successfully!");
      if (onSuccessClaim) onSuccessClaim();
    } catch (err: any) {
      setPinError(err?.response?.data?.message || "Invalid or already claimed Token PIN.");
    } finally {
      setVerifyingPin(false);
    }
  };

  const handleIssueToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualReason.trim()) {
      setIssueError("Please provide a reason or guest details for manual issuance");
      return;
    }
    setIssuingToken(true);
    setIssueError(null);
    setGeneratedCode(null);
    setIssuedForName(null);
    try {
      const res = await api.post("/food/tokens/create-manual", {
        meal_type: manualMeal,
        notes: manualReason.trim()
      });
      const d = res.data?.data;
      setGeneratedCode(d.token_code);
      setIssuedForName(d.resident_name || "Guest/Outsider");
      if (onSuccessClaim) onSuccessClaim();
    } catch (err: any) {
      setIssueError(err?.response?.data?.message || "Failed to manually issue token.");
    } finally {
      setIssuingToken(false);
    }
  };

  const handleClaim = async (mealType: string) => {
    if (!lookupResult) return;
    setClaiming(true);
    setClaimError(null);
    try {
      const res = await api.post("/food/tokens/claim-by-otp", {
        otp: lookupResult.meal_otp,
        meal_type: mealType,
      });
      const d = res.data?.data;
      setClaimResult({
        resident_name: d.resident_name,
        room_number: d.room_number,
        meal_type: mealType,
        meal_otp: d.meal_otp,
        claimed_at: d.claimed_at,
      });
      if (onSuccessClaim) onSuccessClaim();
    } catch (err: any) {
      setClaimError(err?.response?.data?.message || "Claim failed. Please try again.");
    } finally {
      setClaiming(false);
    }
  };

  // Which meals are available to claim
  const claimableMeals = lookupResult
    ? (["breakfast", "lunch", "dinner"] as const).filter((m) => {
        const opted = lookupResult[`${m}_opted` as keyof ResidentLookup] as boolean;
        const tokenStatus = lookupResult.tokens_today[m]?.status;
        return opted && tokenStatus !== "claimed" && tokenStatus !== "cancelled";
      })
    : [];

  const getFlowRecommendation = () => {
    if (!lookupResult) return "";
    const opted: string[] = [];
    if (lookupResult.breakfast_opted) opted.push("breakfast");
    if (lookupResult.lunch_opted) opted.push("lunch");
    if (lookupResult.dinner_opted) opted.push("dinner");

    if (opted.length === 0) {
      return "This resident has not opted for any meals today.";
    }

    const pending = opted.filter(m => {
      const status = lookupResult.tokens_today[m]?.status;
      return status !== "claimed" && status !== "cancelled";
    });

    const claimed = opted.filter(m => lookupResult.tokens_today[m]?.status === "claimed");

    if (pending.length === 0) {
      return `All opted meals (${opted.join(" & ")}) are already claimed.`;
    }

    const optedStr = opted.map(m => m.charAt(0).toUpperCase() + m.slice(1)).join(" & ");
    const pendingStr = pending.map(m => m.charAt(0).toUpperCase() + m.slice(1)).join(" or ");

    if (claimed.length > 0) {
      const claimedStr = claimed.map(m => m.charAt(0).toUpperCase() + m.slice(1)).join(" & ");
      return `Resident has active ${optedStr}. ${claimedStr} is already claimed. Resident needs to claim ${pendingStr}.`;
    }

    return `Resident has active ${optedStr}. Resident needs to claim ${pendingStr}.`;
  };

  const isManualOnly = initialMode === "manual";

  return (
    <Portal>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-md p-4 select-none animate-fadeIn">
        <div className="bg-white w-full max-w-md rounded-[24px] shadow-2xl border border-border/80 relative overflow-hidden transform transition-all duration-300 scale-100">

          {/* Premium Custom Orange Gradient Header */}
          <div className="bg-gradient-to-r from-[#FF6B00] to-[#FF8433] px-6 py-5 flex items-center justify-between shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                <Utensils size={18} className="text-white stroke-[2.5]" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white uppercase tracking-wider">
                  {isManualOnly ? "Issue Manual Token" : "Food Verification Desk"}
                </h3>
                <p className="text-[10px] text-white/80 font-bold mt-0.5">
                  {isManualOnly ? "Generate guest/emergency meal tokens" : "Verify resident claims & token PINs"}
                </p>
              </div>
            </div>
            <button onClick={handleClose} className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors outline-none">
              <X size={16} />
            </button>
          </div>

          <div className="p-6">
            {/* === SUCCESS STATE: MANUAL ISSUE (TICKET PREVIEW AND CLAIM PIN TRANSITION) === */}
            {generatedCode ? (
              <div className="text-center py-4 space-y-5">
                <div className="w-16 h-16 bg-[#E6F7EC] text-[#16A34A] rounded-full flex items-center justify-center mx-auto border-2 border-[#16A34A]/20 shadow-sm animate-pulse">
                  <CheckCircle2 size={34} className="stroke-[2.5]" />
                </div>
                <div>
                  <h4 className="font-extrabold text-textPrimary text-lg">Token PIN Generated!</h4>
                  <p className="text-[10px] text-[#16A34A] font-extrabold uppercase tracking-widest mt-1">
                    Meal Session Active
                  </p>
                </div>
                
                {/* Beautiful Dashed Premium Ticket Pass for the Generated Token PIN */}
                <div className="relative bg-[#FFF3E8] rounded-2xl p-6 text-center border-2 border-dashed border-[#FF6B00]/40 overflow-hidden shadow-sm">
                  {/* Decorative Ticket Side Punch Cutouts */}
                  <div className="absolute top-1/2 -left-3 w-6 h-6 bg-white rounded-full border border-dashed border-[#FF6B00]/40 -translate-y-1/2"></div>
                  <div className="absolute top-1/2 -right-3 w-6 h-6 bg-white rounded-full border border-dashed border-[#FF6B00]/40 -translate-y-1/2"></div>
                  
                  <span className="block text-[8px] text-[#FF6B00]/70 font-extrabold uppercase tracking-widest leading-none mb-2">
                    Manual {manualMeal.toUpperCase()} Token PIN
                  </span>
                  
                  <span className="block text-4xl font-black font-mono tracking-[8px] text-[#FF6B00] leading-none select-all cursor-pointer hover:scale-105 transition-transform" title="Copy PIN Code">
                    {generatedCode}
                  </span>
                  
                  <span className="block text-[9px] text-textMuted font-bold uppercase tracking-wider mt-3">
                    Recipient: {issuedForName}
                  </span>
                </div>

                <p className="text-[10px] text-textSecondary font-semibold leading-relaxed px-4">
                  Token created in pending status. You can now use the button below to load and verify this PIN code.
                </p>

                <div className="grid grid-cols-2 gap-3.5 pt-2">
                  <button 
                    onClick={() => {
                      // Switch to PIN tab and populate the PIN digits
                      setPin(generatedCode);
                      setMode("pin");
                      // Clear the manual issue success state so it resets
                      setGeneratedCode(null);
                      setIssuedForName(null);
                    }}
                    className="py-3 bg-[#FF6B00] hover:bg-[#C24E00] text-white font-extrabold text-xs uppercase tracking-widest rounded-full transition-all outline-none shadow-[0_4px_12px_rgba(255,107,0,0.25)] flex items-center justify-center gap-1"
                  >
                    Go to PIN Tab & Claim
                  </button>
                  <button onClick={handleClose}
                    className="py-3 bg-[#FFF3E8] hover:bg-[#FF6B00] hover:text-white text-[#FF6B00] font-extrabold text-xs uppercase tracking-widest rounded-full transition-all outline-none border border-[#FF6B00]/15"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : pinSuccess ? (
              /* === SUCCESS STATE: TOKEN PIN === */
              <div className="text-center py-4 space-y-5">
                <div className="w-16 h-16 bg-[#E6F7EC] text-[#16A34A] rounded-full flex items-center justify-center mx-auto border-2 border-[#16A34A]/20 shadow-sm">
                  <CheckCircle2 size={34} className="stroke-[2.5]" />
                </div>
                <div>
                  <h4 className="font-extrabold text-textPrimary text-lg">Verified!</h4>
                  <p className="text-[10px] text-[#16A34A] font-extrabold uppercase tracking-widest mt-1">
                    Token Claim Successful
                  </p>
                </div>
                <div className="bg-[#FFF3E8] rounded-2xl p-4 text-xs font-bold text-[#FF6B00] text-center leading-relaxed border border-[#FF6B00]/10">
                  {pinSuccess}
                </div>
                <div className="grid grid-cols-2 gap-3.5">
                  <button onClick={() => handleReset()}
                    className="py-3 bg-[#FFF3E8] hover:bg-[#FF6B00] hover:text-white text-[#FF6B00] font-extrabold text-xs uppercase tracking-widest rounded-full transition-all outline-none border border-[#FF6B00]/15">
                    Next Token
                  </button>
                  <button onClick={handleClose}
                    className="py-3 bg-[#FF6B00] hover:bg-[#C24E00] text-white font-extrabold text-xs uppercase tracking-widest rounded-full transition-all outline-none shadow-[0_4px_12px_rgba(255,107,0,0.25)]">
                    Done
                  </button>
                </div>
              </div>
            ) : claimResult ? (
              /* === SUCCESS STATE: RESIDENT OTP === */
              <div className="text-center py-4 space-y-5">
                <div className="w-16 h-16 bg-[#E6F7EC] text-[#16A34A] rounded-full flex items-center justify-center mx-auto border-2 border-[#16A34A]/20 shadow-sm">
                  <CheckCircle2 size={34} className="stroke-[2.5]" />
                </div>
                <div>
                  <h4 className="font-extrabold text-textPrimary text-lg">Claimed!</h4>
                  <p className="text-[10px] text-[#16A34A] font-extrabold uppercase tracking-widest mt-1">
                    {MEAL_CONFIG[claimResult.meal_type as keyof typeof MEAL_CONFIG]?.icon} {claimResult.meal_type} verified
                  </p>
                </div>
                <div className="bg-[#FFF3E8] rounded-2xl p-4 text-left space-y-2 border border-[#FF6B00]/10">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#FF6B00]/70 font-extrabold uppercase tracking-widest text-[9px]">Resident</span>
                    <span className="font-extrabold text-textPrimary">{claimResult.resident_name}</span>
                  </div>
                  <div className="flex justify-between text-xs border-t border-[#FF6B00]/10 pt-2">
                    <span className="text-[#FF6B00]/70 font-extrabold uppercase tracking-widest text-[9px]">Room</span>
                    <span className="font-extrabold text-textPrimary">{claimResult.room_number || "—"}</span>
                  </div>
                  <div className="flex justify-between text-xs border-t border-[#FF6B00]/10 pt-2">
                    <span className="text-[#FF6B00]/70 font-extrabold uppercase tracking-widest text-[9px]">Meal OTP</span>
                    <span className="font-mono font-black text-[#FF6B00] tracking-[3px] text-sm">{claimResult.meal_otp}</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3.5">
                  <button onClick={() => { setClaimResult(null); setLookupResult(null); setOtp(""); }}
                    className="py-3 bg-[#FFF3E8] hover:bg-[#FF6B00] hover:text-white text-[#FF6B00] font-extrabold text-xs uppercase tracking-widest rounded-full transition-all outline-none border border-[#FF6B00]/15">
                    Next Resident
                  </button>
                  <button onClick={handleClose}
                    className="py-3 bg-[#FF6B00] hover:bg-[#C24E00] text-white font-extrabold text-xs uppercase tracking-widest rounded-full transition-all outline-none shadow-[0_4px_12px_rgba(255,107,0,0.25)]">
                    Done
                  </button>
                </div>
              </div>
            ) : lookupResult ? (
              /* === STAGE 2: RESIDENT FOUND — PICK MEAL === */
              <div className="space-y-5">
                {/* Resident info card */}
                <div className="bg-[#FFF3E8] rounded-2xl p-4 border border-[#FF6B00]/10">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-[#FF6B00] to-[#FF8433] rounded-xl flex items-center justify-center text-white font-black text-base shadow-sm">
                      {lookupResult.resident_name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-extrabold text-textPrimary text-sm">{lookupResult.resident_name}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="flex items-center gap-1 text-[9px] text-textMuted font-bold uppercase tracking-wider">
                          <Home size={9} /> {lookupResult.room_number || "No Room"}
                        </span>
                        <span className="text-[#FF6B00]/30">·</span>
                        <span className="flex items-center gap-1 text-[9px] font-black text-[#FF6B00] tracking-[2px]">
                          <Hash size={9} /> {lookupResult.meal_otp}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Opted meals */}
                  <div className="grid grid-cols-3 gap-2">
                    {(["breakfast", "lunch", "dinner"] as const).map((meal) => {
                      const opted = lookupResult[`${meal}_opted` as keyof ResidentLookup] as boolean;
                      const cfg = MEAL_CONFIG[meal];
                      const tokenStatus = lookupResult.tokens_today[meal]?.status;
                      return (
                        <div key={meal} className={`p-2 rounded-xl border text-center transition-all ${
                          !opted ? "opacity-35 bg-gray-50 border-gray-200" :
                          tokenStatus === "claimed" ? "bg-[#E6F7EC] border-[#16A34A]/20" :
                          "border-[#FF6B00]/10 bg-white"
                        }`}>
                          <div className="text-base mb-0.5">{cfg.icon}</div>
                          <p className="text-[9px] font-extrabold uppercase tracking-wider" style={{ color: opted ? cfg.color : "#999" }}>
                            {cfg.label}
                          </p>
                          {opted && (
                            <p className="text-[8px] font-bold mt-0.5" style={{ color: tokenStatus === "claimed" ? "#16A34A" : tokenStatus === "cancelled" ? "#DC2626" : "#999" }}>
                              {tokenStatus === "claimed" ? "✓ Claimed" : tokenStatus === "cancelled" ? "Cancelled" : opted ? "Opted In" : "Not Opted"}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Flow indicator recommendation message */}
                <div className="bg-[#FFF3E8] border border-[#FF6B00]/20 rounded-2xl p-3.5 flex items-start gap-2.5 text-[#FF6B00] text-[11px] font-bold leading-normal">
                  <Sparkles size={16} className="shrink-0 mt-0.5" />
                  <span>{getFlowRecommendation()}</span>
                </div>

                {/* Claim buttons */}
                <div>
                  <p className="text-[9px] font-extrabold text-[#FF6B00] uppercase tracking-widest mb-3">Select Meal to Claim</p>
                  {claimableMeals.length === 0 ? (
                    <div className="text-center py-4 text-xs font-bold text-textMuted bg-[#FFFDFB] rounded-2xl border border-border/80">
                      No claimable meals available for today
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {claimableMeals.map((meal) => {
                        const cfg = MEAL_CONFIG[meal];
                        return (
                          <button key={meal} onClick={() => handleClaim(meal)} disabled={claiming}
                            className="w-full flex items-center justify-between p-4 rounded-2xl border-2 hover:border-transparent hover:text-white font-bold text-sm transition-all outline-none disabled:opacity-50 group shadow-sm"
                            style={{ borderColor: cfg.color, color: cfg.color, backgroundColor: cfg.bg }}
                            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = cfg.color; (e.currentTarget as HTMLButtonElement).style.color = "white"; }}
                            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = cfg.bg; (e.currentTarget as HTMLButtonElement).style.color = cfg.color; }}
                          >
                            <span className="flex items-center gap-2">
                              <span className="text-lg">{cfg.icon}</span>
                              <span className="font-extrabold uppercase tracking-wider text-xs">Claim {cfg.label}</span>
                            </span>
                            {claiming ? <Loader2 size={16} className="animate-spin" /> : <ChevronRight size={16} />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {claimError && (
                  <div className="flex items-start gap-2 p-3 bg-[#FFEDEF] border border-[#DC2626]/15 text-[#DC2626] rounded-xl text-xs font-semibold">
                    <AlertCircle size={14} className="shrink-0 mt-0.5" />
                    <span>{claimError}</span>
                  </div>
                )}

                <button onClick={() => { setLookupResult(null); setOtp(""); setClaimError(null); }}
                  className="w-full text-[10px] font-bold text-textMuted uppercase tracking-widest hover:text-[#FF6B00] transition-colors outline-none text-center">
                  ← Try Different OTP
                </button>
              </div>
            ) : (
              /* === STAGE 1: SELECTION AND INPUT === */
              <div className="space-y-5">
                {/* Focused Tab Selector: Switcher is hidden if manual-only mode is active! */}
                {!isManualOnly && (
                  <div className="flex bg-[#FBF1E8] p-1 rounded-2xl border border-border/40 select-none animate-fadeIn">
                    <button type="button" onClick={() => { setMode("otp"); handleReset(); }}
                      className={`flex-1 py-2.5 rounded-xl text-[10px] font-extrabold uppercase tracking-widest transition-all outline-none ${
                        mode === "otp" ? "bg-white text-[#FF6B00] shadow-[0_2px_12px_rgba(255,107,0,0.12)] border border-[#FF6B00]/5" : "text-textSecondary hover:text-textPrimary"
                      }`}>
                      Resident OTP
                    </button>
                    <button type="button" onClick={() => { setMode("pin"); handleReset(); }}
                      className={`flex-1 py-2.5 rounded-xl text-[10px] font-extrabold uppercase tracking-widest transition-all outline-none ${
                        mode === "pin" ? "bg-white text-[#FF6B00] shadow-[0_2px_12px_rgba(255,107,0,0.12)] border border-[#FF6B00]/5" : "text-textSecondary hover:text-textPrimary"
                      }`}>
                      Token PIN
                    </button>
                  </div>
                )}

                {mode === "otp" && !isManualOnly ? (
                  /* === OTP ENTRY FORM === */
                  <form onSubmit={handleLookup} className="space-y-5">
                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-extrabold text-[#FF6B00] uppercase tracking-widest text-center">
                        Enter 4-Digit Resident OTP
                      </label>
                      {/* Large 4-digit OTP boxes */}
                      <div className="flex gap-3 justify-center">
                        {[0, 1, 2, 3].map((i) => (
                          <input
                            key={i}
                            id={`otp-digit-${i}`}
                            type="text"
                            inputMode="numeric"
                            maxLength={1}
                            value={otp[i] || ""}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, "");
                              const cleaned = otp.split("");
                              cleaned[i] = val.slice(-1);
                              setOtp(cleaned.join("").slice(0, 4));
                              setLookupError(null);
                              if (val && i < 3) {
                                document.getElementById(`otp-digit-${i + 1}`)?.focus();
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Backspace" && !otp[i] && i > 0) {
                                document.getElementById(`otp-digit-${i - 1}`)?.focus();
                              }
                            }}
                            autoFocus={i === 0}
                            className="w-14 h-16 text-center text-3xl font-black font-mono bg-[#FFFDFB] border-2 border-border/80 rounded-2xl text-textPrimary outline-none focus:border-[#FF6B00] focus:bg-[#FFF3E8] transition-all shadow-sm"
                          />
                        ))}
                      </div>
                      <p className="text-center text-[9px] text-textMuted font-semibold mt-1">
                        Resident's permanent food OTP — issued at check-in
                      </p>
                    </div>

                    {lookupError && (
                      <div className="flex items-start gap-2 p-3 bg-[#FFEDEF] border border-[#DC2626]/15 text-[#DC2626] rounded-xl text-xs font-semibold">
                        <AlertCircle size={14} className="shrink-0 mt-0.5" />
                        <span>{lookupError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={otp.replace(/\s/g, "").length < 4 || looking}
                      className="w-full py-3.5 bg-gradient-to-r from-[#FF6B00] to-[#FF8433] hover:opacity-95 disabled:opacity-40 text-white font-extrabold text-xs uppercase tracking-widest rounded-full transition-all outline-none flex items-center justify-center gap-2 shadow-[0_4px_14px_rgba(255,107,0,0.3)]"
                    >
                      {looking ? <><Loader2 size={15} className="animate-spin" /> Looking up...</> : <>Find Resident <ChevronRight size={15} /></>}
                    </button>
                  </form>
                ) : mode === "pin" && !isManualOnly ? (
                  /* === TOKEN PIN ENTRY FORM === */
                  <form onSubmit={handlePinSubmit} className="space-y-5">
                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-extrabold text-[#FF6B00] uppercase tracking-widest text-center">
                        Enter 4-Digit Token PIN
                      </label>
                      {/* Large 4-digit PIN boxes */}
                      <div className="flex gap-3 justify-center">
                        {[0, 1, 2, 3].map((i) => (
                          <input
                            key={i}
                            id={`pin-digit-${i}`}
                            type="text"
                            inputMode="numeric"
                            maxLength={1}
                            value={pin[i] || ""}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, "");
                              const cleaned = pin.split("");
                              cleaned[i] = val.slice(-1);
                              setPin(cleaned.join("").slice(0, 4));
                              setPinError(null);
                              if (val && i < 3) {
                                document.getElementById(`pin-digit-${i + 1}`)?.focus();
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Backspace" && !pin[i] && i > 0) {
                                document.getElementById(`pin-digit-${i - 1}`)?.focus();
                              }
                            }}
                            autoFocus={i === 0}
                            className="w-14 h-16 text-center text-3xl font-black font-mono bg-[#FFFDFB] border-2 border-border/80 rounded-2xl text-textPrimary outline-none focus:border-[#FF6B00] focus:bg-[#FFF3E8] transition-all shadow-sm"
                          />
                        ))}
                      </div>
                      <p className="text-center text-[9px] text-textMuted font-semibold mt-1">
                        Resident's active daily meal token code
                      </p>
                    </div>

                    {pinError && (
                      <div className="flex items-start gap-2 p-3 bg-[#FFEDEF] border border-[#DC2626]/15 text-[#DC2626] rounded-xl text-xs font-semibold">
                        <AlertCircle size={14} className="shrink-0 mt-0.5" />
                        <span>{pinError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={pin.replace(/\s/g, "").length < 4 || verifyingPin}
                      className="w-full py-3.5 bg-gradient-to-r from-[#FF6B00] to-[#FF8433] hover:opacity-95 disabled:opacity-40 text-white font-extrabold text-xs uppercase tracking-widest rounded-full transition-all outline-none flex items-center justify-center gap-2 shadow-[0_4px_14px_rgba(255,107,0,0.3)]"
                    >
                      {verifyingPin ? <><Loader2 size={15} className="animate-spin" /> Verifying...</> : <>Verify & Claim Token <ChevronRight size={15} /></>}
                    </button>
                  </form>
                ) : (
                  /* === ISSUE TOKEN FORM (SUPER LIGHTWEIGHT, NO LOADING, GUEST/OUTSIDER FRIENDLY) === */
                  <form onSubmit={handleIssueToken} className="space-y-4">
                    {/* Meal selector picker */}
                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-extrabold text-textSecondary uppercase tracking-widest">
                        Select Meal Session
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {(["breakfast", "lunch", "dinner"] as const).map((m) => {
                          const active = manualMeal === m;
                          const cfg = MEAL_CONFIG[m];
                          return (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setManualMeal(m)}
                              className={`py-2 px-3 rounded-xl border text-center font-bold text-[10px] uppercase tracking-wider transition-colors outline-none ${
                                active
                                  ? "border-[#FF6B00] bg-[#FFF3E8] text-[#FF6B00]"
                                  : "border-border/80 bg-[#FFFDFB] text-textSecondary hover:border-[#FF6B00]/40"
                              }`}
                            >
                              <div className="text-base mb-0.5">{cfg.icon}</div>
                              {cfg.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Reason input notes */}
                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-extrabold text-textSecondary uppercase tracking-widest">
                        Reason or Recipient Details (Required)
                      </label>
                      <input
                        type="text"
                        required
                        value={manualReason}
                        onChange={(e) => { setManualReason(e.target.value); setIssueError(null); }}
                        placeholder="e.g. Guest Breakfast, Outsider Lunch, override notes"
                        className="w-full bg-[#FFFDFB] border border-border/80 px-3.5 py-2.5 rounded-xl text-xs font-semibold outline-none focus:border-[#FF6B00] focus:bg-[#FFF3E8] transition-colors"
                      />
                    </div>

                    {issueError && (
                      <div className="flex items-start gap-2 p-3 bg-[#FFEDEF] border border-[#DC2626]/15 text-[#DC2626] rounded-xl text-xs font-semibold">
                        <AlertCircle size={14} className="shrink-0 mt-0.5" />
                        <span>{issueError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={!manualReason.trim() || issuingToken}
                      className="w-full py-3.5 bg-gradient-to-r from-[#FF6B00] to-[#FF8433] hover:opacity-95 disabled:opacity-40 text-white font-extrabold text-xs uppercase tracking-widest rounded-full transition-all outline-none flex items-center justify-center gap-2 shadow-[0_4px_14px_rgba(255,107,0,0.3)] animate-pulse-subtle"
                    >
                      {issuingToken ? <><Loader2 size={15} className="animate-spin" /> Generating...</> : <>Generate Token PIN <ChevronRight size={15} /></>}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </Portal>
  );
}
