"use client";

import React, { useState, useRef } from "react";
import { Download, Upload, FileSpreadsheet, CheckCircle, AlertTriangle, X, Check, ArrowRight, CornerDownRight } from "lucide-react";
import * as ExcelJS from "exceljs";
import api from "../../lib/axios";
import { useRouter } from "next/navigation";

interface ResidentValidationResult {
  row: number;
  name: string;
  email: string;
  phone: string;
  room_number: string;
  bed_number: string;
  status: "valid" | "invalid";
  reason: string;
}

// Senior developer robust helper to handle all ExcelJS cell types (hyperlinks, formulas, objects, strings)
const extractCellString = (val: any): string => {
  if (val === null || val === undefined) return "";
  if (typeof val === "object") {
    if (val.text !== undefined) return String(val.text).trim();
    if (val.result !== undefined) return String(val.result).trim();
    if (val.richText !== undefined && Array.isArray(val.richText)) {
      return val.richText.map((rt: any) => rt.text || "").join("").trim();
    }
    return JSON.stringify(val);
  }
  return String(val).trim();
};

export default function BulkAddResident() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [rawRows, setRawRows] = useState<any[]>([]);
  const [validationList, setValidationList] = useState<ResidentValidationResult[]>([]);
  const [step, setStep] = useState<"upload" | "confirm" | "success">("upload");
  const [successStats, setSuccessStats] = useState<{ success: number; failures: any[] } | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const validationTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const downloadTemplate = async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Residents Template");

    sheet.columns = [
      { header: "Name (Required)", key: "name", width: 20 },
      { header: "Email (Required)", key: "email", width: 25 },
      { header: "Phone (Required)", key: "phone", width: 15 },
      { header: "Room Number (Required)", key: "room_number", width: 20 },
      { header: "Bed Number", key: "bed_number", width: 15 },
      { header: "Purpose of Stay", key: "purpose_of_stay", width: 20 },
      { header: "Company/College", key: "company_or_college", width: 20 },
      { header: "Origin City", key: "city_of_origin", width: 15 },
      { header: "Origin State", key: "state_of_origin", width: 15 },
      { header: "ID Proof Type", key: "id_proof_type", width: 15 },
      { header: "ID Proof Number", key: "id_proof_number", width: 20 },
      { header: "Check In Date (YYYY-MM-DD)", key: "check_in_date", width: 25 },
      { header: "Monthly Rent", key: "monthly_rent", width: 15 },
      { header: "Security Deposit", key: "security_deposit", width: 20 },
      { header: "Rent Due Date (1-31)", key: "rent_due_date", width: 20 },
      { header: "Emergency Contact Name", key: "emergency_contact_name", width: 25 },
      { header: "Emergency Contact Phone", key: "emergency_contact_phone", width: 20 },
    ];

    sheet.addRow({
      name: "John Doe",
      email: "john@example.com",
      phone: "9876543210",
      room_number: "101",
      bed_number: "A",
      purpose_of_stay: "working",
      company_or_college: "Tech Corp",
      city_of_origin: "Mumbai",
      state_of_origin: "Maharashtra",
      id_proof_type: "aadhar",
      id_proof_number: "123456789012",
      check_in_date: "2026-06-01",
      monthly_rent: 8000,
      security_deposit: 15000,
      rent_due_date: 5,
      emergency_contact_name: "Jane Doe",
      emergency_contact_phone: "9876543211",
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "Trivon_Bulk_Add_Residents_Template.xlsx";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleValidation = async () => {
    if (!file) return;
    setIsValidating(true);

    try {
      const workbook = new ExcelJS.Workbook();
      const arrayBuffer = await file.arrayBuffer();
      await workbook.xlsx.load(arrayBuffer);
      
      const sheet = workbook.worksheets[0];
      const parsedRows: any[] = [];
      
      sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return; // Skip header
        
        parsedRows.push({
          row: rowNumber,
          name: extractCellString(row.getCell(1).value),
          email: extractCellString(row.getCell(2).value),
          phone: extractCellString(row.getCell(3).value),
          room_number: extractCellString(row.getCell(4).value),
          bed_number: extractCellString(row.getCell(5).value) || "A",
          purpose_of_stay: extractCellString(row.getCell(6).value) || "student",
          company_or_college: extractCellString(row.getCell(7).value) || "",
          city_of_origin: extractCellString(row.getCell(8).value) || "",
          state_of_origin: extractCellString(row.getCell(9).value) || "",
          id_proof_type: extractCellString(row.getCell(10).value) || "aadhar",
          id_proof_number: extractCellString(row.getCell(11).value) || "",
          check_in_date: extractCellString(row.getCell(12).value) || "",
          monthly_rent: Number(row.getCell(13).value) || 0,
          security_deposit: Number(row.getCell(14).value) || 0,
          rent_due_date: Number(row.getCell(15).value) || 5,
          emergency_contact_name: extractCellString(row.getCell(16).value) || "",
          emergency_contact_phone: extractCellString(row.getCell(17).value) || "",
        });
      });

      // Filter completely empty rows
      const validPayload = parsedRows.filter(r => r.name || r.email || r.phone);

      if (validPayload.length === 0) {
        alert("The uploaded Excel file contains no resident data.");
        setIsValidating(false);
        return;
      }

      setRawRows(validPayload);

      // Perform validation request (dry-run)
      const res = await api.post("/residents/bulk/validate", { residents: validPayload });
      setValidationList(res.data.data.validation_results || []);
      setStep("confirm");
    } catch (error: any) {
      console.error(error);
      alert(error.response?.data?.message || "Failed to parse Excel file. Please ensure it follows the template format.");
    } finally {
      setIsValidating(false);
    }
  };

  // Debounced real-time validation triggered as the user edits columns inline
  const triggerDebouncedValidation = (updatedRows: any[]) => {
    if (validationTimeoutRef.current) {
      clearTimeout(validationTimeoutRef.current);
    }

    validationTimeoutRef.current = setTimeout(async () => {
      try {
        const res = await api.post("/residents/bulk/validate", { residents: updatedRows });
        setValidationList(res.data.data.validation_results || []);
      } catch (err) {
        console.error("Inline re-validation failed", err);
      }
    }, 400); // 400ms premium reactive experience
  };

  const handleRowChange = (rowNum: number, field: string, value: any) => {
    // 1. Update rawRows state
    const updatedRaw = rawRows.map(r => {
      if (r.row === rowNum) {
        return { ...r, [field]: value };
      }
      return r;
    });
    setRawRows(updatedRaw);

    // 2. Optimistically update local validation list to avoid interface stuttering
    const updatedValidation = validationList.map(v => {
      if (v.row === rowNum) {
        return { ...v, [field]: value };
      }
      return v;
    });
    setValidationList(updatedValidation);

    // 3. Trigger debounced re-validation
    triggerDebouncedValidation(updatedRaw);
  };

  const executeBulkImport = async () => {
    setIsProcessing(true);
    
    // Send matching raw row records for VALID validation rows
    const validRowsMap = new Map(
      validationList.filter(v => v.status === "valid").map(v => [v.row, true])
    );

    const residentsToImport = rawRows.filter(r => validRowsMap.has(r.row));

    if (residentsToImport.length === 0) {
      alert("No valid resident records found to import.");
      setIsProcessing(false);
      return;
    }

    try {
      const res = await api.post("/residents/bulk", { residents: residentsToImport });
      setSuccessStats({
        success: res.data.data.success_count,
        failures: res.data.data.failures || []
      });
      setStep("success");
    } catch (error: any) {
      console.error(error);
      alert(error.response?.data?.message || "Failed to onboard residents.");
    } finally {
      setIsProcessing(false);
    }
  };

  const totalRecords = validationList.length;
  const validRecords = validationList.filter(v => v.status === "valid").length;
  const invalidRecords = totalRecords - validRecords;

  return (
    <div className="bg-white rounded-[24px] border border-border p-6 shadow-sm font-sans select-none">
      
      {/* STEP 1: UPLOAD SCREEN */}
      {step === "upload" && (
        <div>
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
            <div>
              <h3 className="text-lg font-black text-textPrimary tracking-tight uppercase">Bulk Onboarding</h3>
              <p className="text-xs text-textSecondary font-medium">Onboard multiple residents in seconds using a preformatted Excel sheet.</p>
            </div>
            <button
              onClick={downloadTemplate}
              className="flex items-center gap-2 px-4 py-2 bg-primary/8 text-primary rounded-xl font-bold text-xs hover:bg-primary/12 transition-all active:scale-[0.98]"
            >
              <Download size={16} />
              Download Excel Template
            </button>
          </div>

          <div className="space-y-6">
            <div className="border-2 border-dashed border-border rounded-2xl p-10 text-center bg-[#FFFDFB] hover:bg-[#FFF9F3] border-spacing-2 transition-colors">
              <input
                type="file"
                accept=".xlsx"
                className="hidden"
                ref={fileInputRef}
                onChange={handleFileUpload}
              />
              <div className="w-16 h-16 bg-white shadow-sm rounded-2xl flex items-center justify-center mx-auto mb-4 text-primary">
                <FileSpreadsheet size={32} />
              </div>
              {file ? (
                <div className="space-y-2">
                  <p className="text-sm font-extrabold text-textPrimary">{file.name}</p>
                  <p className="text-xs text-textMuted font-bold">{(file.size / 1024).toFixed(1)} KB</p>
                  <button
                    onClick={() => setFile(null)}
                    className="text-xs text-danger font-extrabold hover:underline"
                  >
                    Change File
                  </button>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-bold text-textPrimary mb-1">
                    Drag & Drop your filled Excel sheet here
                  </p>
                  <p className="text-xs text-textMuted font-semibold mb-4">Support formats: .xlsx (Excel files)</p>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="px-6 py-2.5 bg-white border border-border text-textPrimary font-extrabold text-xs rounded-xl hover:bg-gray-50 shadow-sm transition-colors"
                  >
                    Browse Files
                  </button>
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                onClick={handleValidation}
                disabled={!file || isValidating}
                className="flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-xl font-extrabold text-xs hover:bg-primary/90 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isValidating ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Validating Sheets...
                  </>
                ) : (
                  <>
                    Continue to Mapping & Validation
                    <ArrowRight size={16} />
                  </>
                )}
              </button>
            </div>
            
            <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200">
              <div className="flex items-start gap-3 text-amber-800">
                <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                <div className="text-xs space-y-1 font-semibold leading-relaxed">
                  <p className="font-extrabold uppercase tracking-wider text-amber-900">Guidelines for Senior Bulk Importing:</p>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>Please match the column formats exactly. Don't delete columns or alter header layouts.</li>
                    <li><strong>Room Mapping:</strong> Enter the exact Room Number (e.g. 101, 204B). The system will search and confirm occupancy automatically.</li>
                    <li><strong>Mandatory Fields:</strong> Name, Email, and Phone are strictly required. Missing values will result in row rejection.</li>
                    <li><strong>IDs & Documents:</strong> Photos and physical document files will not be uploaded through this spreadsheet. You can capture or upload them directly from the resident profile dashboard at any time.</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: DYNAMIC VALIDATION & INLINE EDITING CONFIRMATION SCREEN */}
      {step === "confirm" && (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h3 className="text-lg font-black text-textPrimary tracking-tight uppercase">Confirm & Map Residents</h3>
              <p className="text-xs text-textSecondary font-medium">Verify columns and resolve conflict errors. **You can edit any cell directly inside the table** to instantly fix warnings!</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setStep("upload");
                  setFile(null);
                  setValidationList([]);
                }}
                className="px-4 py-2 border border-border text-textSecondary rounded-xl font-extrabold text-xs hover:bg-hoverBg transition-colors"
              >
                Cancel & Upload New
              </button>
              <button
                onClick={executeBulkImport}
                disabled={validRecords === 0 || isProcessing}
                className="flex items-center gap-2 px-6 py-2.5 bg-success text-white rounded-xl font-extrabold text-xs hover:bg-success/90 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
              >
                {isProcessing ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Onboarding Residents...
                  </>
                ) : (
                  <>
                    <Check size={16} />
                    Confirm & Onboard ({validRecords} Residents)
                  </>
                )}
              </button>
            </div>
          </div>

          {/* SUMMARY CARDS */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-[#FFFDFB] border border-border/80 rounded-2xl p-4 flex items-center gap-4 select-none">
              <div className="w-10 h-10 bg-primary/8 text-primary rounded-xl flex items-center justify-center shrink-0">
                <FileSpreadsheet size={18} className="stroke-[2.5]" />
              </div>
              <div>
                <p className="text-[10px] font-extrabold text-textMuted uppercase tracking-widest leading-none mb-1">Total Records Found</p>
                <p className="text-2xl font-black text-textPrimary tracking-tight">{totalRecords}</p>
              </div>
            </div>

            <div className="bg-[#E6F7EC] border border-success/20 rounded-2xl p-4 flex items-center gap-4 select-none">
              <div className="w-10 h-10 bg-success/8 text-success rounded-xl flex items-center justify-center shrink-0">
                <CheckCircle size={18} className="stroke-[2.5]" />
              </div>
              <div>
                <p className="text-[10px] font-extrabold text-success/80 uppercase tracking-widest leading-none mb-1">Ready to Import (Valid)</p>
                <p className="text-2xl font-black text-success tracking-tight">{validRecords}</p>
              </div>
            </div>

            <div className={`border rounded-2xl p-4 flex items-center gap-4 select-none ${invalidRecords > 0 ? "bg-[#FFEDEF] border-danger/20" : "bg-[#FFFDFB] border-border/80"}`}>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${invalidRecords > 0 ? "bg-danger/8 text-danger" : "bg-textMuted/10 text-textMuted"}`}>
                <AlertTriangle size={18} className="stroke-[2.5]" />
              </div>
              <div>
                <p className={`text-[10px] font-extrabold uppercase tracking-widest leading-none mb-1 ${invalidRecords > 0 ? "text-danger/85" : "text-textMuted"}`}>Errors Detected</p>
                <p className={`text-2xl font-black tracking-tight ${invalidRecords > 0 ? "text-danger" : "text-textPrimary"}`}>{invalidRecords}</p>
              </div>
            </div>
          </div>

          {/* DYNAMIC CONFIRMATION TABLE WITH INLINE INPUT EDITING */}
          <div className="border border-border rounded-[20px] overflow-hidden bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs font-semibold">
                <thead>
                  <tr className="bg-[#FFFDFB] border-b border-border text-[10px] font-extrabold uppercase tracking-wider text-textSecondary select-none">
                    <th className="py-3.5 px-4 text-center w-14">Row</th>
                    <th className="py-3.5 px-4 min-w-[200px]">Full Name</th>
                    <th className="py-3.5 px-4 min-w-[220px]">Email Address</th>
                    <th className="py-3.5 px-4 min-w-[150px]">Phone Number</th>
                    <th className="py-3.5 px-4 min-w-[120px]">Room Number</th>
                    <th className="py-3.5 px-4 min-w-[100px]">Bed</th>
                    <th className="py-3.5 px-4 min-w-[200px]">Status & Validation Response</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {validationList.map((row) => (
                    <tr key={row.row} className={`hover:bg-hoverBg/20 transition-colors ${row.status === "invalid" ? "bg-red-50/10" : ""}`}>
                      <td className="py-3 px-4 text-center font-bold text-textSecondary bg-[#FFFDFB]/40 w-14 select-none">#{row.row}</td>
                      
                      {/* Full Name Cell */}
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={row.name}
                          onChange={e => handleRowChange(row.row, "name", e.target.value)}
                          className="w-full bg-transparent hover:bg-hoverBg/40 focus:bg-white border border-transparent focus:border-primary/40 px-2 py-1.5 rounded-lg font-bold text-textPrimary outline-none transition-all"
                          placeholder="Name required"
                        />
                      </td>

                      {/* Email Cell */}
                      <td className="py-2 px-3">
                        <input
                          type="email"
                          value={row.email}
                          onChange={e => handleRowChange(row.row, "email", e.target.value)}
                          className="w-full bg-transparent hover:bg-hoverBg/40 focus:bg-white border border-transparent focus:border-primary/40 px-2 py-1.5 rounded-lg font-medium text-textSecondary outline-none transition-all font-mono"
                          placeholder="Email required"
                        />
                      </td>

                      {/* Phone Cell */}
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={row.phone}
                          onChange={e => handleRowChange(row.row, "phone", e.target.value)}
                          className="w-full bg-transparent hover:bg-hoverBg/40 focus:bg-white border border-transparent focus:border-primary/40 px-2 py-1.5 rounded-lg font-bold text-textSecondary outline-none transition-all font-mono"
                          placeholder="Phone required"
                        />
                      </td>

                      {/* Room Mapping Cell */}
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={row.room_number}
                          onChange={e => handleRowChange(row.row, "room_number", e.target.value)}
                          className={`w-full text-center px-2 py-1.5 rounded-lg font-extrabold outline-none transition-all uppercase border ${
                            row.status === "invalid" && row.reason.toLowerCase().includes("room")
                              ? "bg-red-50 border-red-200/60 hover:bg-red-100/50 focus:bg-white focus:border-primary/40 text-danger"
                              : "bg-transparent border-transparent hover:bg-hoverBg/40 focus:bg-white focus:border-primary/40 text-primary"
                          }`}
                          placeholder="Room #"
                        />
                      </td>

                      {/* Bed Cell */}
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={row.bed_number}
                          onChange={e => handleRowChange(row.row, "bed_number", e.target.value)}
                          className={`w-full text-center px-2 py-1.5 rounded-lg font-extrabold outline-none transition-all uppercase border ${
                            row.status === "invalid" && row.reason.toLowerCase().includes("bed")
                              ? "bg-red-55 border-red-200/60 hover:bg-red-100/50 focus:bg-white focus:border-primary/40 text-danger"
                              : "bg-transparent border-transparent hover:bg-hoverBg/40 focus:bg-white focus:border-primary/40 text-success"
                          }`}
                          placeholder="Bed"
                        />
                      </td>

                      {/* Status and Error Response Cell */}
                      <td className="py-3 px-4">
                        {row.status === "valid" ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-success select-none">
                            <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
                            ✓ Ready
                          </span>
                        ) : (
                          <div className="space-y-0.5 select-none">
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-danger">
                              <span className="w-1.5 h-1.5 rounded-full bg-danger" />
                              ⚠ Rejected
                            </span>
                            <p className="text-[10px] text-danger/80 font-bold flex items-center gap-1 leading-tight">
                              <CornerDownRight size={10} className="shrink-0" />
                              {row.reason}
                            </p>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: SUCCESS CELEBRATION & REDIRECT */}
      {step === "success" && successStats && (
        <div className="text-center py-12 space-y-6">
          <div className="w-20 h-20 bg-success/8 text-success flex items-center justify-center rounded-full mx-auto shadow-sm">
            <CheckCircle size={48} className="stroke-[2]" />
          </div>
          
          <div className="space-y-2">
            <h4 className="text-2xl font-black text-textPrimary tracking-tight uppercase">Onboarding Successfully Triggered!</h4>
            <p className="text-sm font-semibold text-textSecondary max-w-md mx-auto leading-relaxed">
              We successfully processed the batch import. <strong className="text-success text-base">{successStats.success}</strong> new residents have been fully mapped, allocated rooms/beds, registered, and added to the active lists.
            </p>
          </div>

          {successStats.failures.length > 0 && (
            <div className="max-w-md mx-auto border border-danger/20 rounded-2xl overflow-hidden shadow-sm bg-white">
              <div className="bg-danger/8 p-3 border-b border-danger/10 text-left">
                <h5 className="font-extrabold text-danger text-xs uppercase tracking-wider">Failed Imports ({successStats.failures.length})</h5>
              </div>
              <div className="max-h-48 overflow-y-auto p-4 space-y-2 text-left">
                {successStats.failures.map((f, i) => (
                  <div key={i} className="flex justify-between items-center text-xs p-2.5 bg-red-50/40 rounded-xl border border-red-100/50">
                    <span className="font-extrabold text-textPrimary">Row {f.row}: {f.name}</span>
                    <span className="text-danger font-bold">{f.reason}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-center gap-3 pt-4">
            <button
              onClick={() => {
                setStep("upload");
                setFile(null);
                setValidationList([]);
                setRawRows([]);
              }}
              className="px-6 py-3 border border-border text-textPrimary font-extrabold text-xs rounded-xl hover:bg-[#FFFDFB] transition-colors"
            >
              Upload Another Spreadsheet
            </button>
            <button
              onClick={() => {
                router.push("/dashboard/residents");
              }}
              className="px-6 py-3 bg-primary text-white font-extrabold text-xs rounded-xl hover:bg-primary/95 transition-all shadow-sm flex items-center gap-1.5 active:scale-[0.98]"
            >
              Go to Residents Directory
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
