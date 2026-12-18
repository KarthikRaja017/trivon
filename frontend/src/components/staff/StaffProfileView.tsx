"use client";

import React, { useState, useEffect } from "react";
import {
  ArrowLeft,
  User,
  Mail,
  Phone,
  Calendar,
  Briefcase,
  Upload,
  Trash2,
  ExternalLink,
  Plus,
  Edit2,
  Check,
  CreditCard,
  FileText,
  DollarSign
} from "lucide-react";
import { StaffDetail, StaffProfile, StaffDocument, StaffSalaryPayment } from "../../types";

const formatIndianCurrency = (amount: number): string =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);

const formatSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
};

const monthsList = [
  "", "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

interface StaffProfileViewProps {
  staffDetail: StaffDetail;
  onBack: () => void;
  onUpdate: (data: any) => Promise<any>;
  onUploadDoc: (file: File, docType: string, notes?: string) => Promise<any>;
  onDeleteDoc: (docId: string) => Promise<boolean>;
  onRecordSalary: (data: any) => Promise<any>;
  onDeleteSalary: (paymentId: string) => Promise<boolean>;
}

export default function StaffProfileView({
  staffDetail,
  onBack,
  onUpdate,
  onUploadDoc,
  onDeleteDoc,
  onRecordSalary,
  onDeleteSalary
}: StaffProfileViewProps) {
  const { profile, documents, salary_history } = staffDetail;
  const [activeTab, setActiveTab] = useState<"details" | "documents" | "salary">("details");
  const [editMode, setEditMode] = useState(false);

  // Edit form states
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [email, setEmail] = useState(profile.email || "");
  const [roleTitle, setRoleTitle] = useState(profile.role_title);
  const [salary, setSalary] = useState(profile.salary);
  const [status, setStatus] = useState(profile.status);
  const [panNumber, setPanNumber] = useState(profile.pan_number || "");
  const [bankName, setBankName] = useState(profile.bank_name || "");
  const [accountNumber, setAccountNumber] = useState(profile.account_number || "");
  const [ifscCode, setIfscCode] = useState(profile.ifsc_code || "");
  const [idProofType, setIdProofType] = useState(profile.id_proof_type || "aadhaar");
  const [idProofNumber, setIdProofNumber] = useState(profile.id_proof_number || "");

  // Document upload state
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docType, setDocType] = useState("id_proof");
  const [docNotes, setDocNotes] = useState("");
  const [uploading, setUploading] = useState(false);

  // Salary Record state
  const [showSalaryForm, setShowSalaryForm] = useState(false);
  const [salMonth, setSalMonth] = useState(new Date().getMonth() + 1);
  const [salYear, setSalYear] = useState(new Date().getFullYear());
  const [salAmount, setSalAmount] = useState(profile.salary);
  const [salDate, setSalDate] = useState(new Date().toISOString().split("T")[0]);
  const [salMethod, setSalMethod] = useState("upi");
  const [salRef, setSalRef] = useState("");
  const [recordingSalary, setRecordingSalary] = useState(false);

  const [savingDetails, setSavingDetails] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Reset fields when profile changes
  useEffect(() => {
    setName(profile.name);
    setPhone(profile.phone);
    setEmail(profile.email || "");
    setRoleTitle(profile.role_title);
    setSalary(profile.salary);
    setStatus(profile.status);
    setPanNumber(profile.pan_number || "");
    setBankName(profile.bank_name || "");
    setAccountNumber(profile.account_number || "");
    setIfscCode(profile.ifsc_code || "");
    setIdProofType(profile.id_proof_type || "aadhaar");
    setIdProofNumber(profile.id_proof_number || "");
  }, [profile]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDetails(true);
    setErrorMsg(null);
    const updated = await onUpdate({
      name,
      phone,
      email: email || null,
      role_title: roleTitle,
      salary: Number(salary),
      status,
      pan_number: panNumber || null,
      bank_name: bankName || null,
      account_number: accountNumber || null,
      ifsc_code: ifscCode || null,
      id_proof_type: idProofType || null,
      id_proof_number: idProofNumber || null,
    });
    setSavingDetails(false);
    if (updated) {
      setEditMode(false);
    } else {
      setErrorMsg("Failed to update profile. Make sure phone number/email are correct.");
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    await onUploadDoc(file, "profile_photo");
  };

  const handleDocUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docFile) return;
    setUploading(true);
    const res = await onUploadDoc(docFile, docType, docNotes);
    setUploading(false);
    if (res) {
      setDocFile(null);
      setDocNotes("");
    }
  };

  const handleRecordSalarySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecordingSalary(true);
    const payload = {
      month: salMonth,
      year: salYear,
      amount: Number(salAmount),
      payment_date: salDate,
      payment_method: salMethod,
      transaction_reference: salRef || null,
    };
    const res = await onRecordSalary(payload);
    setRecordingSalary(false);
    if (res) {
      setShowSalaryForm(false);
      setSalRef("");
    }
  };

  return (
    <div className="space-y-6 select-none font-sans text-xs">
      
      {/* Back Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={onBack}
          className="p-2 bg-white rounded-xl border border-border/80 hover:bg-hoverBg text-textSecondary transition-colors"
        >
          <ArrowLeft size={16} />
        </button>
        <div>
          <h2 className="text-lg font-black text-textPrimary uppercase tracking-wider">Employee Profile</h2>
          <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
            {profile.name} · {profile.role_title.toUpperCase()}
          </p>
        </div>
      </div>

      {/* Main Profile Header Card */}
      <div className="bg-white rounded-2xl border border-border shadow-sm p-6 flex flex-col md:flex-row gap-6 items-center md:items-start">
        
        {/* Avatar Area */}
        <div className="relative group shrink-0">
          <div className="w-24 h-24 rounded-2xl bg-[#FFF9F3] border border-border flex items-center justify-center overflow-hidden">
            {profile.profile_photo ? (
              <img
                src={`${process.env.NEXT_PUBLIC_API_URL?.replace("/api", "") || "http://localhost:5001"}${profile.profile_photo}`}
                alt={profile.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <User size={40} className="text-primary/40 stroke-[2]" />
            )}
          </div>
          <label className="absolute inset-0 bg-black/45 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity rounded-2xl cursor-pointer">
            <Upload size={18} />
            <input type="file" onChange={handlePhotoUpload} className="hidden" accept="image/*" />
          </label>
        </div>

        {/* Basic Metadata */}
        <div className="flex-1 text-center md:text-left min-w-0 space-y-2">
          <div className="flex flex-col md:flex-row md:items-center gap-2">
            <h3 className="text-xl font-black text-textPrimary tracking-tight">{profile.name}</h3>
            <span
              className={`inline-flex self-center px-2.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-widest ${
                profile.status === "active" ? "bg-[#E6F7EC] text-[#16A34A]" : "bg-gray-100 text-gray-500"
              }`}
            >
              {profile.status}
            </span>
            <span
              className={`inline-flex self-center px-2.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-widest ${
                profile.shift_status === "Present" ? "bg-[#E6F4FF] text-primary" : "bg-[#FFEDEF] text-[#DC2626]"
              }`}
            >
              {profile.shift_status}
            </span>
          </div>

          <p className="text-[10px] font-extrabold text-primary uppercase tracking-widest leading-none">
            {profile.role_title}
          </p>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2">
            <div className="flex items-center gap-2 text-textSecondary font-semibold">
              <Phone size={14} className="text-textMuted shrink-0" />
              <span>{profile.phone}</span>
            </div>
            <div className="flex items-center gap-2 text-textSecondary font-semibold min-w-0">
              <Mail size={14} className="text-textMuted shrink-0" />
              <span className="truncate">{profile.email || "No email registered"}</span>
            </div>
            <div className="flex items-center gap-2 text-textSecondary font-semibold">
              <Calendar size={14} className="text-textMuted shrink-0" />
              <span>Joined {new Date(profile.joining_date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</span>
            </div>
            <div className="flex items-center gap-2 text-textSecondary font-semibold">
              <Briefcase size={14} className="text-textMuted shrink-0" />
              <span>Salary: {formatIndianCurrency(profile.salary)}/mo</span>
            </div>
          </div>
        </div>

        {/* Quick CTA to Edit or Back */}
        <div className="shrink-0 flex gap-2">
          <button
            onClick={() => setEditMode(!editMode)}
            className={`flex items-center gap-1.5 px-3.5 py-2 border rounded-xl font-bold uppercase tracking-wider transition-colors outline-none ${
              editMode
                ? "border-danger bg-danger/5 text-danger hover:bg-danger/10"
                : "border-border hover:bg-hoverBg text-textSecondary"
            }`}
          >
            {editMode ? "Cancel" : <><Edit2 size={12} /> Edit Details</>}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border/80 text-xs font-bold uppercase tracking-wider">
        <button
          onClick={() => { setActiveTab("details"); setEditMode(false); }}
          className={`flex items-center gap-2 px-5 py-3 border-b-2 transition-colors outline-none ${
            activeTab === "details" ? "border-primary text-primary" : "border-transparent text-textSecondary hover:text-textPrimary"
          }`}
        >
          <User size={14} /> Profile & Banking
        </button>
        <button
          onClick={() => setActiveTab("documents")}
          className={`flex items-center gap-2 px-5 py-3 border-b-2 transition-colors outline-none ${
            activeTab === "documents" ? "border-primary text-primary" : "border-transparent text-textSecondary hover:text-textPrimary"
          }`}
        >
          <FileText size={14} /> Documents ({documents.length})
        </button>
        <button
          onClick={() => setActiveTab("salary")}
          className={`flex items-center gap-2 px-5 py-3 border-b-2 transition-colors outline-none ${
            activeTab === "salary" ? "border-primary text-primary" : "border-transparent text-textSecondary hover:text-textPrimary"
          }`}
        >
          <DollarSign size={14} /> Salary History ({salary_history.length})
        </button>
      </div>

      {/* Tab Panel contents */}
      <div className="min-h-[250px]">
        {errorMsg && (
          <div className="bg-danger/10 text-danger border border-danger/25 p-3 rounded-xl font-semibold mb-4">
            {errorMsg}
          </div>
        )}

        {/* 1. DETAILS TAB */}
        {activeTab === "details" && (
          editMode ? (
            <form onSubmit={handleUpdateProfile} className="bg-white rounded-2xl border border-border shadow-sm p-6 space-y-4">
              <h4 className="font-extrabold text-[10px] text-textMuted uppercase tracking-widest border-b border-border/60 pb-2 mb-4">
                Update Information
              </h4>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Full Name *</label>
                  <input required value={name} onChange={e => setName(e.target.value)}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Phone *</label>
                  <input required value={phone} onChange={e => setPhone(e.target.value)}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Email</label>
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Role Title *</label>
                  <input required value={roleTitle} onChange={e => setRoleTitle(e.target.value)}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Salary (₹) *</label>
                  <input type="number" required value={salary} onChange={e => setSalary(Number(e.target.value))}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Roster Status *</label>
                  <select value={status} onChange={e => setStatus(e.target.value)}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors">
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <h4 className="font-extrabold text-[10px] text-textMuted uppercase tracking-widest border-b border-border/60 pb-2 pt-2 mb-2">
                Bank & Identity details
              </h4>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Identity Proof Type</label>
                  <select value={idProofType} onChange={e => setIdProofType(e.target.value)}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors">
                    <option value="aadhaar">Aadhaar Card</option>
                    <option value="pan">PAN Card</option>
                    <option value="voter">Voter ID</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">ID Proof Number</label>
                  <input value={idProofNumber} onChange={e => setIdProofNumber(e.target.value)}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">PAN Card Number</label>
                  <input value={panNumber} onChange={e => setPanNumber(e.target.value)}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors uppercase" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Bank Name</label>
                  <input value={bankName} onChange={e => setBankName(e.target.value)}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Account Number</label>
                  <input value={accountNumber} onChange={e => setAccountNumber(e.target.value)}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">IFSC Code</label>
                  <input value={ifscCode} onChange={e => setIfscCode(e.target.value)}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors uppercase" />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-border/60">
                <button
                  type="button"
                  onClick={() => setEditMode(false)}
                  className="px-4 py-2.5 border border-border hover:bg-hoverBg text-textSecondary rounded-xl font-bold uppercase tracking-wider outline-none"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingDetails}
                  className="bg-primary hover:bg-primary/95 text-white px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider outline-none flex items-center gap-2"
                >
                  {savingDetails ? "Saving..." : <><Check size={14} /> Save Changes</>}
                </button>
              </div>
            </form>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              {/* Profile Card Summary */}
              <div className="bg-white rounded-2xl border border-border shadow-sm p-5 space-y-4">
                <h4 className="font-extrabold text-[10px] text-textMuted uppercase tracking-widest border-b border-border/60 pb-2">
                  Identity Details
                </h4>
                <div className="space-y-3 font-semibold text-textSecondary">
                  <div>
                    <span className="block text-[9px] font-extrabold text-textMuted uppercase tracking-widest">ID Type</span>
                    <span className="text-textPrimary text-xs uppercase">{profile.id_proof_type || "Aadhaar Card"}</span>
                  </div>
                  <div>
                    <span className="block text-[9px] font-extrabold text-textMuted uppercase tracking-widest">ID Number</span>
                    <span className="text-textPrimary text-xs">{profile.id_proof_number || "—"}</span>
                  </div>
                  <div>
                    <span className="block text-[9px] font-extrabold text-textMuted uppercase tracking-widest">Linked User Login</span>
                    <span className="text-textPrimary text-xs">
                      {profile.user_id ? "Active Staff Account" : "None (Profile Only)"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Financial Banking Card */}
              <div className="bg-white rounded-2xl border border-border shadow-sm p-5 md:col-span-2 space-y-4">
                <div className="flex justify-between items-center border-b border-border/60 pb-2">
                  <h4 className="font-extrabold text-[10px] text-textMuted uppercase tracking-widest">
                    Bank Account Info
                  </h4>
                  <CreditCard size={14} className="text-primary/70" />
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <div>
                    <span className="block text-[9px] font-extrabold text-textMuted uppercase tracking-widest">Bank Name</span>
                    <p className="text-textPrimary font-extrabold text-xs mt-1">{profile.bank_name || "—"}</p>
                  </div>
                  <div>
                    <span className="block text-[9px] font-extrabold text-textMuted uppercase tracking-widest">Account Number</span>
                    <p className="text-textPrimary font-extrabold text-xs mt-1">{profile.account_number || "—"}</p>
                  </div>
                  <div>
                    <span className="block text-[9px] font-extrabold text-textMuted uppercase tracking-widest">IFSC Code</span>
                    <p className="text-textPrimary font-extrabold text-xs mt-1 uppercase mt-1">{profile.ifsc_code || "—"}</p>
                  </div>
                  <div>
                    <span className="block text-[9px] font-extrabold text-textMuted uppercase tracking-widest">PAN Card</span>
                    <p className="text-textPrimary font-extrabold text-xs mt-1 uppercase mt-1">{profile.pan_number || "—"}</p>
                  </div>
                </div>
              </div>
            </div>
          )
        )}

        {/* 2. DOCUMENTS TAB */}
        {activeTab === "documents" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Upload Document Form */}
            <div className="bg-white rounded-2xl border border-border shadow-sm p-5 space-y-4 self-start">
              <h4 className="font-extrabold text-[10px] text-textMuted uppercase tracking-widest border-b border-border/60 pb-2">
                Add Document
              </h4>
              <form onSubmit={handleDocUploadSubmit} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Document Type</label>
                  <select value={docType} onChange={e => setDocType(e.target.value)}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors">
                    <option value="id_proof">Identity Document</option>
                    <option value="contract">Employment Contract</option>
                    <option value="certificate">Certification / Experience</option>
                    <option value="other">Other file</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Choose File</label>
                  <input type="file" required onChange={e => setDocFile(e.target.files?.[0] || null)}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2 rounded-xl text-textSecondary font-semibold outline-none" />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Notes (Optional)</label>
                  <input value={docNotes} onChange={e => setDocNotes(e.target.value)}
                    placeholder="e.g. Aadhaar Back side"
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors" />
                </div>

                <button type="submit" disabled={uploading || !docFile}
                  className="w-full bg-primary hover:bg-primary/95 text-white py-2 rounded-xl font-bold uppercase tracking-wider transition-colors disabled:opacity-60 flex items-center justify-center gap-1.5">
                  {uploading ? "Uploading..." : <><Upload size={14} /> Upload File</>}
                </button>
              </form>
            </div>

            {/* Documents List */}
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
                {documents.length === 0 ? (
                  <div className="py-12 text-center text-textMuted font-semibold">
                    No documents uploaded yet. Upload ID proof or contracts.
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#FFFDFB] border-b border-border/70 text-[9px] font-extrabold uppercase text-textMuted tracking-widest">
                        <th className="py-3 px-4">Document Details</th>
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4">Uploaded</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {documents.map((doc) => (
                        <tr key={doc.id} className="hover:bg-[#FFFDFB]/60 transition-colors font-semibold text-textSecondary">
                          <td className="py-3.5 px-4 min-w-0">
                            <p className="text-textPrimary font-extrabold truncate max-w-[200px]">{doc.file_name}</p>
                            <p className="text-[9px] text-textMuted mt-0.5">{formatSize(doc.file_size)}</p>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="inline-flex px-2 py-0.5 rounded bg-hoverBg text-textSecondary uppercase text-[8px] font-extrabold tracking-wider">
                              {doc.document_type}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-[10px] text-textMuted">
                            {new Date(doc.uploaded_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" })}
                          </td>
                          <td className="py-3.5 px-4 text-right shrink-0">
                            <div className="flex justify-end gap-1.5">
                              <a
                                href={`${process.env.NEXT_PUBLIC_API_URL?.replace("/api", "") || "http://localhost:5001"}${doc.file_path}`}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1.5 hover:bg-hoverBg text-primary rounded-lg transition-colors border border-border"
                              >
                                <ExternalLink size={13} />
                              </a>
                              <button
                                onClick={async () => {
                                  if (confirm("Are you sure you want to delete this document?")) {
                                    await onDeleteDoc(doc.id);
                                  }
                                }}
                                className="p-1.5 hover:bg-[#FFEDEF] text-danger hover:border-danger/30 rounded-lg transition-colors border border-border"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 3. SALARY HISTORY TAB */}
        {activeTab === "salary" && (
          <div className="space-y-4">
            
            {/* Record Salary Button and Form trigger */}
            <div className="flex justify-between items-center">
              <h4 className="font-extrabold text-[10px] text-textMuted uppercase tracking-widest">
                Payroll Disbursements
              </h4>
              <button
                onClick={() => setShowSalaryForm(!showSalaryForm)}
                className="flex items-center gap-1.5 bg-accent hover:bg-accent/90 text-white px-3.5 py-2 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none"
              >
                <Plus size={14} /> {showSalaryForm ? "Hide Form" : "Record Payout"}
              </button>
            </div>

            {/* Quick Record Salary Form */}
            {showSalaryForm && (
              <form onSubmit={handleRecordSalarySubmit} className="bg-white rounded-2xl border border-border shadow-sm p-5 grid grid-cols-2 md:grid-cols-4 gap-4 items-end">
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Month</label>
                  <select value={salMonth} onChange={e => setSalMonth(Number(e.target.value))}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2 rounded-xl text-textPrimary font-semibold outline-none">
                    {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                      <option key={m} value={m}>{monthsList[m]}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Year</label>
                  <select value={salYear} onChange={e => setSalYear(Number(e.target.value))}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2 rounded-xl text-textPrimary font-semibold outline-none">
                    <option value={new Date().getFullYear()}>{new Date().getFullYear()}</option>
                    <option value={new Date().getFullYear() - 1}>{new Date().getFullYear() - 1}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Amount Disbursed (₹)</label>
                  <input type="number" required value={salAmount} onChange={e => setSalAmount(Number(e.target.value))}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2 rounded-xl text-textPrimary font-bold" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Date Paid</label>
                  <input type="date" required value={salDate} onChange={e => setSalDate(e.target.value)}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2 rounded-xl text-textPrimary font-semibold" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Method</label>
                  <select value={salMethod} onChange={e => setSalMethod(e.target.value)}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2 rounded-xl text-textPrimary font-semibold">
                    <option value="upi">UPI</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cash">Cash</option>
                    <option value="cheque">Cheque</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Reference UTR / Transaction ID</label>
                  <input value={salRef} onChange={e => setSalRef(e.target.value)} placeholder="e.g. UTR1234567890"
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2 rounded-xl text-textPrimary font-semibold" />
                </div>
                <button type="submit" disabled={recordingSalary}
                  className="bg-accent hover:bg-accent/90 text-white py-2 rounded-xl font-bold uppercase tracking-wider disabled:opacity-60">
                  {recordingSalary ? "Recording..." : "Record Payout"}
                </button>
              </form>
            )}

            {/* Salary History Table */}
            <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
              {salary_history.length === 0 ? (
                <div className="py-12 text-center text-textMuted font-semibold">
                  No salary payout logs found for this staff member.
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FFFDFB] border-b border-border/70 text-[9px] font-extrabold uppercase text-textMuted tracking-widest">
                      <th className="py-3 px-4">Payroll Cycle</th>
                      <th className="py-3 px-4">Disbursement Date</th>
                      <th className="py-3 px-4">Amount Payout</th>
                      <th className="py-3 px-4">Method & Ref</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {salary_history.map((sal) => (
                      <tr key={sal.id} className="hover:bg-[#FFFDFB]/60 transition-colors font-semibold text-textSecondary">
                        <td className="py-3.5 px-4 font-extrabold text-textPrimary">
                          {monthsList[sal.month]} {sal.year}
                        </td>
                        <td className="py-3.5 px-4 text-[10px] text-textMuted">
                          {new Date(sal.payment_date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                        </td>
                        <td className="py-3.5 px-4 font-black text-textPrimary">
                          {formatIndianCurrency(sal.amount)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex px-2 py-0.5 rounded bg-primary/8 text-primary uppercase text-[8px] font-extrabold tracking-wider mr-1.5">
                            {sal.payment_method}
                          </span>
                          <span className="text-[10px] text-textMuted font-mono">{sal.transaction_reference || "—"}</span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            onClick={async () => {
                              if (confirm("Are you sure you want to delete this payroll transaction? This will also remove the logged cost from financials.")) {
                                await onDeleteSalary(sal.id);
                              }
                            }}
                            className="p-1.5 hover:bg-[#FFEDEF] text-danger hover:border-danger/30 rounded-lg transition-colors border border-border"
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
