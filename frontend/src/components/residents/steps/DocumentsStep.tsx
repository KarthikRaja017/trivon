import React, { useState } from "react";
import { UseFormSetValue, UseFormWatch, FieldErrors } from "react-hook-form";
import { Upload, X, CheckCircle, FileText, Image as ImageIcon } from "lucide-react";

interface DocumentsStepProps {
  setValue: UseFormSetValue<any>;
  watch: UseFormWatch<any>;
  errors: FieldErrors<any>;
}

interface UploadingState {
  progress: number;
  name: string;
  isCompleted: boolean;
}

export default function DocumentsStep({
  setValue,
  watch,
  errors,
}: DocumentsStepProps) {
  const documents = watch("documents") || [];
  const profilePhoto = watch("profile_photo");

  const [uploads, setUploads] = useState<Record<string, UploadingState>>({});

  const handleSimulateUpload = (type: string, file: File) => {
    // Show immediate progress
    setUploads((prev) => ({
      ...prev,
      [type]: { progress: 100, name: file.name, isCompleted: true },
    }));

    if (type === "profile_photo") {
      // Create local preview URL
      setValue("profile_photo", URL.createObjectURL(file));
      setValue("profile_photo_file", file);
    } else {
      // Append document to documents state
      const newDoc = {
        id: `doc_${Math.random().toString(36).substr(2, 9)}`,
        document_type: type,
        file_name: file.name,
        file_size: file.size,
        mime_type: file.type || "application/octet-stream",
        is_verified: false,
        uploaded_at: new Date().toISOString(),
        file: file // Keep the actual File object
      };
      setValue("documents", [...documents, newDoc]);
    }
  };

  const handleRemoveDoc = (id: string, type: string) => {
    const updated = documents.filter((doc: any) => doc.id !== id);
    setValue("documents", updated);
    setUploads((prev) => {
      const copy = { ...prev };
      delete copy[type];
      return copy;
    });
  };

  const handleRemoveProfilePhoto = () => {
    setValue("profile_photo", null);
    setValue("profile_photo_file", null);
    setUploads((prev) => {
      const copy = { ...prev };
      delete copy["profile_photo"];
      return copy;
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, type: string) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      handleSimulateUpload(type, file);
    }
  };

  const idProofDoc = documents.find((doc: any) => doc.document_type === "id_proof");
  const addressProofDoc = documents.find((doc: any) => doc.document_type === "address_proof");

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-bold text-textPrimary">Documents Upload</h3>
        <p className="text-xs text-textSecondary">
          Upload and verify the resident's required document scans and profile photo.
        </p>
      </div>

      <div className="space-y-5">
        {/* Profile Photo Upload */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-textPrimary tracking-wide">
            Profile Photo
          </label>
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-[#FFFDFB] border border-[#F0E2D6] rounded-full flex items-center justify-center overflow-hidden shrink-0">
              {profilePhoto ? (
                <img src={profilePhoto} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <ImageIcon className="text-textMuted" size={24} />
              )}
            </div>

            <div className="flex-1 text-left">
              {uploads["profile_photo"] ? (
                <div className="space-y-1.5 max-w-xs">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-textPrimary truncate max-w-[200px]">
                      {uploads["profile_photo"].name}
                    </span>
                    <span className="text-[#FF6B00] font-bold">{uploads["profile_photo"].progress}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#FF6B00] transition-all duration-150"
                      style={{ width: `${uploads["profile_photo"].progress}%` }}
                    />
                  </div>
                  {uploads["profile_photo"].isCompleted && (
                    <button
                      type="button"
                      onClick={handleRemoveProfilePhoto}
                      className="text-[11px] font-bold text-error flex items-center gap-1 mt-1 hover:underline"
                    >
                      <X size={10} /> Remove Photo
                    </button>
                  )}
                </div>
              ) : (
                <div>
                  <label className="inline-block px-4 py-2.5 bg-white border border-border hover:bg-[#FFFDFB] text-textPrimary rounded-xl text-xs font-bold cursor-pointer transition-all shadow-sm">
                    Choose Photo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFileChange(e, "profile_photo")}
                      className="hidden"
                    />
                  </label>
                  <p className="text-[10px] text-textMuted mt-1.5">
                    Supports JPG, PNG up to 2MB. Recommended 1:1 square ratio.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        <hr className="border-border" />

        {/* ID Proof Document Dropzone */}
        <div className="space-y-2 text-left">
          <label className="text-xs font-semibold text-textPrimary tracking-wide">
            National ID Proof Scan
          </label>

          {idProofDoc ? (
            <div className="p-4 rounded-xl border border-success/30 bg-[#E6F7EC]/50 flex items-center justify-between animate-fadeIn">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-success/10 text-success rounded-lg">
                  <FileText size={18} />
                </div>
                <div>
                  <h5 className="text-xs font-bold text-textPrimary truncate max-w-[220px]">
                    {idProofDoc.file_name}
                  </h5>
                  <p className="text-[10px] text-textSecondary mt-0.5">
                    {(idProofDoc.file_size / 1024 / 1024).toFixed(2)} MB • Verification Pending
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleRemoveDoc(idProofDoc.id, "id_proof")}
                className="p-1.5 hover:bg-gray-100 text-textSecondary hover:text-error rounded-lg transition-colors"
              >
                <X size={16} />
              </button>
            </div>
          ) : uploads["id_proof"] ? (
            <div className="p-4 rounded-xl border border-border bg-[#FFFDFB] space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-textPrimary truncate max-w-[250px]">
                  {uploads["id_proof"].name}
                </span>
                <span className="text-[#FF6B00] font-bold">{uploads["id_proof"].progress}%</span>
              </div>
              <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#FF6B00] transition-all duration-150"
                  style={{ width: `${uploads["id_proof"].progress}%` }}
                />
              </div>
            </div>
          ) : (
            <label className="flex flex-col items-center justify-center py-6 px-4 rounded-xl border-2 border-dashed border-[#F0E2D6] bg-[#FFFDFB] hover:bg-white hover:border-[#FF6B00] cursor-pointer transition-all">
              <Upload className="text-textSecondary mb-2" size={24} />
              <span className="text-xs font-bold text-textPrimary">Click to upload ID Proof</span>
              <span className="text-[10px] text-textMuted mt-1">
                Aadhaar, PAN, Passport, or License. PDF or Images up to 5MB.
              </span>
              <input
                type="file"
                accept="application/pdf,image/*"
                onChange={(e) => handleFileChange(e, "id_proof")}
                className="hidden"
              />
            </label>
          )}
        </div>

        {/* Address Proof Document Dropzone */}
        <div className="space-y-2 text-left">
          <label className="text-xs font-semibold text-textPrimary tracking-wide">
            Address Proof Scan (Optional)
          </label>

          {addressProofDoc ? (
            <div className="p-4 rounded-xl border border-success/30 bg-[#E6F7EC]/50 flex items-center justify-between animate-fadeIn">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-success/10 text-success rounded-lg">
                  <FileText size={18} />
                </div>
                <div>
                  <h5 className="text-xs font-bold text-textPrimary truncate max-w-[220px]">
                    {addressProofDoc.file_name}
                  </h5>
                  <p className="text-[10px] text-textSecondary mt-0.5">
                    {(addressProofDoc.file_size / 1024 / 1024).toFixed(2)} MB • Verification Pending
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleRemoveDoc(addressProofDoc.id, "address_proof")}
                className="p-1.5 hover:bg-gray-100 text-textSecondary hover:text-error rounded-lg transition-colors"
              >
                <X size={16} />
              </button>
            </div>
          ) : uploads["address_proof"] ? (
            <div className="p-4 rounded-xl border border-border bg-[#FFFDFB] space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-textPrimary truncate max-w-[250px]">
                  {uploads["address_proof"].name}
                </span>
                <span className="text-[#FF6B00] font-bold">{uploads["address_proof"].progress}%</span>
              </div>
              <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#FF6B00] transition-all duration-150"
                  style={{ width: `${uploads["address_proof"].progress}%` }}
                />
              </div>
            </div>
          ) : (
            <label className="flex flex-col items-center justify-center py-6 px-4 rounded-xl border-2 border-dashed border-[#F0E2D6] bg-[#FFFDFB] hover:bg-white hover:border-[#FF6B00] cursor-pointer transition-all">
              <Upload className="text-textSecondary mb-2" size={24} />
              <span className="text-xs font-bold text-textPrimary">Click to upload Address Proof</span>
              <span className="text-[10px] text-textMuted mt-1">
                Electricity bill, Rent agreement, or Parent ID. PDF or Images up to 5MB.
              </span>
              <input
                type="file"
                accept="application/pdf,image/*"
                onChange={(e) => handleFileChange(e, "address_proof")}
                className="hidden"
              />
            </label>
          )}
        </div>
      </div>
    </div>
  );
}
