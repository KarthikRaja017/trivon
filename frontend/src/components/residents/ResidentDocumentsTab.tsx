import React, { useState } from "react";
import { Resident, ResidentDocument } from "../../types";
import { useUpdateResident } from "../../hooks/residents/useUpdateResident";
import api from "../../lib/axios";
import { FileText, CheckCircle, AlertTriangle, Trash2, Upload, ExternalLink } from "lucide-react";

interface ResidentDocumentsTabProps {
  resident: Resident;
  refetch?: () => void;
}

export default function ResidentDocumentsTab({ resident, refetch }: ResidentDocumentsTabProps) {
  const { documents, profile } = resident;
  const updateResidentMutation = useUpdateResident();
  const [uploadingType, setUploadingType] = useState<string | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: string) => {
    if (!e.target.files || !e.target.files[0]) return;
    const file = e.target.files[0];

    setUploadingType(type);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("document_type", type);

      const res = await api.post(`/residents/${profile.id}/documents`, formData);
      const newDoc = res.data?.data;
      
      if (newDoc) {
        const updatedDocs = [...documents, newDoc];
        updateResidentMutation.mutate(
          { id: profile.id, payload: { documents: updatedDocs } },
          { 
            onSuccess: () => { 
              alert("Document uploaded successfully!");
              if (refetch) refetch(); 
            } 
          }
        );
      } else {
        alert("Document uploaded successfully!");
        if (refetch) refetch();
      }
    } catch (err) {
      console.error(err);
      alert("Failed to upload document");
    } finally {
      setUploadingType(null);
    }
  };

  const handleVerify = async (docId: string) => {
    try {
      await api.put(`/residents/${profile.id}/documents/${docId}/verify`);
      
      const updatedDocs = documents.map((doc) => {
        if (doc.id === docId) {
          return {
            ...doc,
            is_verified: true,
            verified_by: "Owner",
            verified_at: new Date().toISOString(),
          };
        }
        return doc;
      });

      updateResidentMutation.mutate(
        { id: profile.id, payload: { documents: updatedDocs } },
        { 
          onSuccess: () => { 
            alert("Document verified successfully!");
            if (refetch) refetch(); 
          } 
        }
      );
    } catch (err) {
      console.error("Failed to verify document:", err);
      alert("Failed to verify document");
    }
  };

  const handleDelete = async (docId: string) => {
    if (!confirm("Are you sure you want to delete this document?")) return;
    try {
      await api.delete(`/residents/${profile.id}/documents/${docId}`);
      
      const updatedDocs = documents.filter((doc) => doc.id !== docId);
      updateResidentMutation.mutate(
        { id: profile.id, payload: { documents: updatedDocs } },
        { onSuccess: () => { if (refetch) refetch(); } }
      );
    } catch (err) {
      console.error("Failed to delete document:", err);
      alert("Failed to delete document");
    }
  };

  const idProof = documents.find((d) => d.document_type === "id_proof");
  const addressProof = documents.find((d) => d.document_type === "address_proof");

  return (
    <div className="space-y-6 text-left">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-base font-bold text-textPrimary">Identity & Documents</h3>
          <p className="text-xs text-textSecondary">
            Manage and verify this resident's identity scans and files.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Document 1: ID Proof */}
        <div className="bg-white p-5 rounded-2xl border border-border flex flex-col justify-between shadow-sm min-h-[170px]">
          <div>
            <div className="flex justify-between items-start">
              <span className="text-xs font-bold text-textSecondary uppercase tracking-wider">
                National ID Proof
              </span>
              {idProof ? (
                idProof.is_verified ? (
                  <span className="bg-[#E6F7EC] text-success border border-success/20 px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1">
                    <CheckCircle size={10} /> Verified
                  </span>
                ) : (
                  <span className="bg-[#FFF6E0] text-warning border border-warning/20 px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1">
                    <AlertTriangle size={10} /> Review Needed
                  </span>
                )
              ) : (
                <span className="bg-gray-100 text-textMuted border border-border px-2.5 py-0.5 rounded-full text-[10px] font-bold">
                  Missing
                </span>
              )}
            </div>

            {idProof ? (
              <div className="flex items-center gap-3 mt-4">
                <div className="p-3 bg-[#FFF9F3] text-[#FF6B00] rounded-xl shrink-0">
                  <FileText size={20} />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-sm text-textPrimary truncate">{idProof.file_name}</h4>
                  <p className="text-[10px] text-textSecondary mt-0.5">
                    {(idProof.file_size / 1024 / 1024).toFixed(2)} MB • Uploaded: {new Date(idProof.uploaded_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-textSecondary mt-4">
                National ID proof (Aadhaar, Passport, driving license) has not been uploaded yet.
              </p>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-border flex gap-2">
            {idProof ? (
              <>
                {!idProof.is_verified && (
                  <button
                    onClick={() => handleVerify(idProof.id)}
                    className="flex-1 py-2.5 px-3 bg-[#16A34A] hover:bg-[#16A34A]/90 text-white rounded-lg font-bold text-xs transition-colors"
                  >
                    Verify Scan
                  </button>
                )}
                <a
                  href={idProof.file_path}
                  target="_blank"
                  rel="noreferrer"
                  className={`py-2.5 px-4 bg-[#FFFDFB] border border-border text-textPrimary hover:bg-hoverBg rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${idProof.is_verified ? 'flex-1' : ''}`}
                  title="Preview"
                >
                  <ExternalLink size={14} /> Preview
                </a>
                <button
                  onClick={() => handleDelete(idProof.id)}
                  className="p-2.5 border border-[#DC2626]/30 text-[#DC2626] hover:bg-[#DC2626]/5 rounded-lg transition-colors cursor-pointer"
                  title="Delete"
                >
                  <Trash2 size={16} />
                </button>
              </>
            ) : (
              <label
                className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer ${
                  uploadingType === "id_proof"
                    ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                    : "bg-[#FF6B00] hover:bg-[#FF6B00]/90 text-white"
                }`}
              >
                {uploadingType === "id_proof" ? "Uploading..." : <><Upload size={14} /> Upload ID Proof</>}
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => handleFileUpload(e, "id_proof")}
                  disabled={uploadingType === "id_proof"}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>

        {/* Document 2: Address Proof */}
        <div className="bg-white p-5 rounded-2xl border border-border flex flex-col justify-between shadow-sm min-h-[170px]">
          <div>
            <div className="flex justify-between items-start">
              <span className="text-xs font-bold text-textSecondary uppercase tracking-wider">
                Address Proof
              </span>
              {addressProof ? (
                addressProof.is_verified ? (
                  <span className="bg-[#E6F7EC] text-success border border-success/20 px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1">
                    <CheckCircle size={10} /> Verified
                  </span>
                ) : (
                  <span className="bg-[#FFF6E0] text-warning border border-warning/20 px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1">
                    <AlertTriangle size={10} /> Review Needed
                  </span>
                )
              ) : (
                <span className="bg-gray-100 text-textMuted border border-border px-2.5 py-0.5 rounded-full text-[10px] font-bold">
                  Optional
                </span>
              )}
            </div>

            {addressProof ? (
              <div className="flex items-center gap-3 mt-4">
                <div className="p-3 bg-[#FFF9F3] text-[#FF6B00] rounded-xl shrink-0">
                  <FileText size={20} />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-sm text-textPrimary truncate">{addressProof.file_name}</h4>
                  <p className="text-[10px] text-textSecondary mt-0.5">
                    {(addressProof.file_size / 1024 / 1024).toFixed(2)} MB • Uploaded: {new Date(addressProof.uploaded_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-textSecondary mt-4">
                Local address proof (electricity bill, rent agreement) has not been uploaded yet.
              </p>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-border flex gap-2">
            {addressProof ? (
              <>
                {!addressProof.is_verified && (
                  <button
                    onClick={() => handleVerify(addressProof.id)}
                    className="flex-1 py-2.5 px-3 bg-[#16A34A] hover:bg-[#16A34A]/90 text-white rounded-lg font-bold text-xs transition-colors"
                  >
                    Verify Scan
                  </button>
                )}
                <a
                  href={addressProof.file_path}
                  target="_blank"
                  rel="noreferrer"
                  className={`py-2.5 px-4 bg-[#FFFDFB] border border-border text-textPrimary hover:bg-hoverBg rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${addressProof.is_verified ? 'flex-1' : ''}`}
                  title="Preview"
                >
                  <ExternalLink size={14} /> Preview
                </a>
                <button
                  onClick={() => handleDelete(addressProof.id)}
                  className="p-2.5 border border-[#DC2626]/30 text-[#DC2626] hover:bg-[#DC2626]/5 rounded-lg transition-colors cursor-pointer"
                  title="Delete"
                >
                  <Trash2 size={16} />
                </button>
              </>
            ) : (
              <label
                className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer ${
                  uploadingType === "address_proof"
                    ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                    : "bg-[#FF6B00] hover:bg-[#FF6B00]/90 text-white"
                }`}
              >
                {uploadingType === "address_proof" ? "Uploading..." : <><Upload size={14} /> Upload Address Proof</>}
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => handleFileUpload(e, "address_proof")}
                  disabled={uploadingType === "address_proof"}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
