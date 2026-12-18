"use client";

import React, { useState, useRef, useCallback } from "react";
import {
  X,
  Download,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Loader2,
  FileX,
  TableProperties,
} from "lucide-react";
import api from "../../lib/axios";

interface BulkUploadError {
  row: number;
  room_number: string;
  errors: string[];
}

interface BulkUploadResult {
  imported: number;
  failed: number;
  total_rows_processed: number;
  errors: BulkUploadError[];
}

interface BulkUploadModalProps {
  isOpen: boolean;
  pgId: string;
  pgName: string;
  totalFloors: number;
  onClose: () => void;
  onSuccess: () => void;
}

export default function BulkUploadModal({
  isOpen,
  pgId,
  pgName,
  totalFloors,
  onClose,
  onSuccess,
}: BulkUploadModalProps) {
  const [roomsPerFloor, setRoomsPerFloor] = useState(5);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [result, setResult] = useState<BulkUploadResult | null>(null);
  const [expandedRows, setExpandedRows] = useState<Set<number>>(new Set());
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetState = () => {
    setSelectedFile(null);
    setResult(null);
    setExpandedRows(new Set());
    setRoomsPerFloor(5);
    setIsDragging(false);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      const res = await api.get(`/rooms/${pgId}/template`, {
        params: { rooms_per_floor: roomsPerFloor },
        responseType: "blob",
      });
      const blob = new Blob([res.data], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${pgName.replace(/\s+/g, "_")}_rooms_template.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to download template", err);
      alert("Failed to download template. Please try again.");
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleFileSelect = (file: File) => {
    if (!file.name.toLowerCase().endsWith(".csv")) {
      alert("Only .csv files are allowed.");
      return;
    }
    setSelectedFile(file);
    setResult(null);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileSelect(file);
  }, []);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  const handleUpload = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setResult(null);

    const formData = new FormData();
    formData.append("file", selectedFile);

    try {
      const res = await api.post(`/rooms/${pgId}/bulk`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const data: BulkUploadResult = res.data?.data;
      setResult(data);
      if (data.imported > 0) {
        onSuccess();
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        "Upload failed. Please check your CSV and try again.";
      alert(msg);
    } finally {
      setUploading(false);
    }
  };

  const toggleRowExpand = (row: number) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(row)) next.delete(row);
      else next.add(row);
      return next;
    });
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-[3px]"
        onClick={handleClose}
      />

      {/* Modal */}
      <div className="relative bg-white w-full max-w-xl rounded-2xl border border-border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Gradient header */}
        <div className="bg-gradient-to-r from-[#2563EB] to-[#FF6B00] px-6 py-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/15 rounded-xl flex items-center justify-center">
              <TableProperties size={20} className="text-white" />
            </div>
            <div>
              <h2 className="font-extrabold text-white text-base uppercase tracking-wider">
                Bulk Upload Rooms
              </h2>
              <p className="text-white/70 text-[11px] font-semibold mt-0.5">
                {pgName} &mdash; {totalFloors} floor{totalFloors !== 1 ? "s" : ""}
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-2 rounded-xl hover:bg-white/10 text-white/80 hover:text-white transition-colors outline-none"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto flex-1 p-6 space-y-5">

          {/* Step 1: Template Config */}
          <div className="bg-[#FFFDFB] border border-border/60 rounded-2xl p-4 space-y-3">
            <p className="text-[10px] font-extrabold text-textMuted uppercase tracking-widest">
              Step 1 — Download Template
            </p>
            <p className="text-xs text-textSecondary font-medium leading-relaxed">
              Configure how many rooms per floor you want pre-filled in the CSV template. The template will cover all{" "}
              <strong>{totalFloors + 1}</strong> floor(s) (G + {totalFloors} upper).
            </p>

            {/* Rooms per floor stepper */}
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-textSecondary whitespace-nowrap">Rooms per Floor:</span>
              <div className="flex items-center gap-1 bg-white border border-border rounded-xl overflow-hidden">
                <button
                  onClick={() => setRoomsPerFloor((v) => Math.max(1, v - 1))}
                  className="px-3 py-2 text-textSecondary hover:text-primary hover:bg-primary/5 transition-colors font-bold text-lg leading-none outline-none"
                >
                  −
                </button>
                <span className="w-10 text-center text-sm font-extrabold text-textPrimary">
                  {roomsPerFloor}
                </span>
                <button
                  onClick={() => setRoomsPerFloor((v) => Math.min(50, v + 1))}
                  className="px-3 py-2 text-textSecondary hover:text-primary hover:bg-primary/5 transition-colors font-bold text-lg leading-none outline-none"
                >
                  +
                </button>
              </div>
              <span className="text-[11px] text-textMuted font-semibold">
                = {(totalFloors + 1) * roomsPerFloor} total pre-filled rows
              </span>
            </div>

            <button
              onClick={handleDownloadTemplate}
              disabled={downloadingTemplate}
              className="flex items-center gap-2 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider px-4 py-2.5 rounded-xl transition-colors outline-none"
            >
              {downloadingTemplate ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Download size={14} />
              )}
              {downloadingTemplate ? "Generating..." : "Download CSV Template"}
            </button>
          </div>

          {/* Instruction Chips */}
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              { step: "1", text: "Download the template" },
              { step: "2", text: "Fill in room details" },
              { step: "3", text: "Upload completed file" },
            ].map((s) => (
              <div
                key={s.step}
                className="bg-primary/4 rounded-xl p-3 border border-primary/10"
              >
                <div className="w-5 h-5 bg-primary text-white text-[10px] font-black rounded-full flex items-center justify-center mx-auto mb-1">
                  {s.step}
                </div>
                <p className="text-[10px] font-bold text-primary leading-tight">{s.text}</p>
              </div>
            ))}
          </div>

          {/* Step 2: File Upload */}
          <div className="space-y-3">
            <p className="text-[10px] font-extrabold text-textMuted uppercase tracking-widest">
              Step 2 — Upload Completed CSV
            </p>

            {/* Drop Zone */}
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all ${
                isDragging
                  ? "border-primary bg-primary/5 scale-[1.01]"
                  : selectedFile
                  ? "border-success/60 bg-success/4"
                  : "border-border hover:border-primary/50 hover:bg-primary/3"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileSelect(f);
                }}
              />

              {selectedFile ? (
                <>
                  <div className="w-12 h-12 bg-success/10 rounded-2xl flex items-center justify-center">
                    <FileSpreadsheet size={24} className="text-success" />
                  </div>
                  <div className="text-center">
                    <p className="font-extrabold text-textPrimary text-sm">
                      {selectedFile.name}
                    </p>
                    <p className="text-[11px] text-textMuted font-semibold mt-0.5">
                      {formatFileSize(selectedFile.size)} &middot; Click to replace
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors ${isDragging ? "bg-primary/15" : "bg-[#FBF1E8]"}`}>
                    <Upload size={22} className={isDragging ? "text-primary" : "text-textMuted"} />
                  </div>
                  <div className="text-center">
                    <p className="font-extrabold text-textPrimary text-sm">
                      {isDragging ? "Drop your CSV here" : "Drag & drop or click to browse"}
                    </p>
                    <p className="text-[11px] text-textMuted font-semibold mt-0.5">
                      Only .csv files are supported
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Upload Result */}
          {result && (
            <div className="space-y-3">
              {/* Summary Chips */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-[#E6F7EC] rounded-xl p-3 text-center border border-success/20">
                  <p className="text-2xl font-black text-success">{result.imported}</p>
                  <p className="text-[10px] font-extrabold text-success/70 uppercase tracking-wider mt-0.5">Imported</p>
                </div>
                <div className={`rounded-xl p-3 text-center border ${result.failed > 0 ? "bg-[#FFEDEF] border-error/20" : "bg-[#FBF1E8] border-border/40"}`}>
                  <p className={`text-2xl font-black ${result.failed > 0 ? "text-error" : "text-textMuted"}`}>{result.failed}</p>
                  <p className={`text-[10px] font-extrabold uppercase tracking-wider mt-0.5 ${result.failed > 0 ? "text-error/70" : "text-textMuted"}`}>Failed</p>
                </div>
                <div className="bg-[#FBF1E8] rounded-xl p-3 text-center border border-border/40">
                  <p className="text-2xl font-black text-textPrimary">{result.total_rows_processed}</p>
                  <p className="text-[10px] font-extrabold text-textMuted uppercase tracking-wider mt-0.5">Total Rows</p>
                </div>
              </div>

              {/* Success banner */}
              {result.imported > 0 && result.failed === 0 && (
                <div className="flex items-center gap-3 bg-success/8 border border-success/20 rounded-xl p-3">
                  <CheckCircle2 size={18} className="text-success shrink-0" />
                  <p className="text-xs font-bold text-success">
                    All {result.imported} room{result.imported !== 1 ? "s" : ""} imported successfully!
                  </p>
                </div>
              )}

              {result.imported > 0 && result.failed > 0 && (
                <div className="flex items-center gap-3 bg-[#FFF6E0] border border-[#D97706]/30 rounded-xl p-3">
                  <AlertTriangle size={18} className="text-[#D97706] shrink-0" />
                  <p className="text-xs font-bold text-amber-800">
                    {result.imported} room{result.imported !== 1 ? "s" : ""} imported. {result.failed} row{result.failed !== 1 ? "s" : ""} had errors.
                  </p>
                </div>
              )}

              {/* Error rows */}
              {result.errors.length > 0 && (
                <div className="border border-error/20 rounded-xl overflow-hidden">
                  <div className="bg-[#FFEDEF] px-4 py-2.5 flex items-center gap-2">
                    <FileX size={14} className="text-error" />
                    <p className="text-[10px] font-extrabold text-error uppercase tracking-wider">
                      Validation Errors — {result.errors.length} row{result.errors.length !== 1 ? "s" : ""}
                    </p>
                  </div>
                  <div className="divide-y divide-border/60 max-h-48 overflow-y-auto">
                    {result.errors.map((err) => (
                      <div key={err.row} className="bg-white">
                        <button
                          onClick={() => toggleRowExpand(err.row)}
                          className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-[#FFEDEF] transition-colors outline-none"
                        >
                          <div className="flex items-center gap-2 text-left">
                            <span className="text-[10px] font-extrabold text-error/60 bg-error/8 px-1.5 py-0.5 rounded-md">
                              Row {err.row}
                            </span>
                            <span className="text-xs font-bold text-textPrimary">
                              {err.room_number}
                            </span>
                            <span className="text-[10px] text-error font-semibold">
                              {err.errors.length} error{err.errors.length !== 1 ? "s" : ""}
                            </span>
                          </div>
                          {expandedRows.has(err.row) ? (
                            <ChevronUp size={14} className="text-textMuted shrink-0" />
                          ) : (
                            <ChevronDown size={14} className="text-textMuted shrink-0" />
                          )}
                        </button>
                        {expandedRows.has(err.row) && (
                          <div className="px-4 pb-3 space-y-1">
                            {err.errors.map((e, i) => (
                              <div key={i} className="flex items-start gap-1.5">
                                <span className="text-error mt-0.5 shrink-0">•</span>
                                <p className="text-[11px] text-error font-medium">{e}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="px-6 py-4 border-t border-border/80 flex items-center justify-between gap-3 shrink-0 bg-white">
          {result ? (
            <>
              <button
                onClick={resetState}
                className="px-4 py-2.5 border border-border rounded-xl text-xs font-bold uppercase tracking-wider text-textSecondary hover:bg-hoverBg transition-colors outline-none"
              >
                Upload Another
              </button>
              <button
                onClick={handleClose}
                className="px-5 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold uppercase tracking-wider rounded-xl transition-colors outline-none"
              >
                Done
              </button>
            </>
          ) : (
            <>
              <button
                onClick={handleClose}
                className="px-4 py-2.5 border border-border rounded-xl text-xs font-bold uppercase tracking-wider text-textSecondary hover:bg-hoverBg transition-colors outline-none"
              >
                Cancel
              </button>
              <button
                onClick={handleUpload}
                disabled={!selectedFile || uploading}
                className="flex items-center gap-2 px-5 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider rounded-xl transition-colors outline-none"
              >
                {uploading ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    Importing Rooms...
                  </>
                ) : (
                  <>
                    <Upload size={14} />
                    Import Rooms
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
