"use client";

import React, { useState, useRef } from "react";
import { useGetFoodMenu, useSaveFoodMenu, WeeklyFoodMenu } from "../../hooks/food/useFoodMenu";
import { Save, CalendarDays, Loader2, IndianRupee, Download, Upload } from "lucide-react";
import LoadingSpinner from "../ui/LoadingSpinner";
import ExcelJS from "exceljs";

export default function FoodMenuPlanner() {
  const [selectedDayOfWeek, setSelectedDayOfWeek] = useState(0); // 0 = Monday, ..., 6 = Sunday
  
  const { data: menuList, isLoading, refetch } = useGetFoodMenu();
  const saveMenuMutation = useSaveFoodMenu();

  const [formData, setFormData] = useState<WeeklyFoodMenu>({
    day_of_week: 0,
    breakfast_items: "",
    lunch_items: "",
    dinner_items: "",
    breakfast_price: 0,
    lunch_price: 0,
    dinner_price: 0
  });

  // Sync form data when selected day or menu data changes
  React.useEffect(() => {
    if (menuList) {
      const found = menuList.find((m) => m.day_of_week === selectedDayOfWeek);
      if (found) {
        setFormData(found);
      } else {
        setFormData({
          day_of_week: selectedDayOfWeek,
          breakfast_items: "",
          lunch_items: "",
          dinner_items: "",
          breakfast_price: 0,
          lunch_price: 0,
          dinner_price: 0
        });
      }
    }
  }, [selectedDayOfWeek, menuList]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleSave = async () => {
    try {
      await saveMenuMutation.mutateAsync(formData);
      refetch();
      alert("Menu saved successfully!");
    } catch (err: any) {
      console.error(err);
      alert("Failed to save menu");
    }
  };

  if (isLoading) return <LoadingSpinner size="lg" />;

  // Generate a mini weekly calendar for quick selection
  const weekDays = [
    { label: "Mon", index: 0 },
    { label: "Tue", index: 1 },
    { label: "Wed", index: 2 },
    { label: "Thu", index: 3 },
    { label: "Fri", index: 4 },
    { label: "Sat", index: 5 },
    { label: "Sun", index: 6 },
  ];

  const handleDownloadTemplate = async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Weekly Menu");

    sheet.columns = [
      { header: "Day", key: "day", width: 15 },
      { header: "Breakfast", key: "breakfast", width: 40 },
      { header: "Lunch", key: "lunch", width: 40 },
      { header: "Dinner", key: "dinner", width: 40 },
    ];

    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
    headerRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF4F7CFF" }
    };
    headerRow.alignment = { vertical: "middle", horizontal: "center" };

    weekDays.forEach((d) => {
      const existing = menuList?.find((m) => m.day_of_week === d.index);
      sheet.addRow({
        day: d.label,
        breakfast: existing?.breakfast_items || "",
        lunch: existing?.lunch_items || "",
        dinner: existing?.dinner_items || "",
      });
    });

    sheet.eachRow((row, rowNumber) => {
      if (rowNumber > 1) {
        row.eachCell({ includeEmpty: true }, (cell) => {
          cell.alignment = { vertical: "top", horizontal: "left", wrapText: true };
        });
      }
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "FoodMenuTemplate.xlsx";
    link.click();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(arrayBuffer);
      
      const sheet = workbook.getWorksheet(1);
      if (!sheet) throw new Error("No worksheet found");

      const promises: Promise<any>[] = [];
      
      sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return; // skip header
        
        const dayStr = String(row.getCell(1).value || "").trim().substring(0, 3);
        const breakfast = String(row.getCell(2).value || "").trim();
        const lunch = String(row.getCell(3).value || "").trim();
        const dinner = String(row.getCell(4).value || "").trim();
        
        const dayIndex = weekDays.findIndex((d) => d.label.toLowerCase() === dayStr.toLowerCase());
        if (dayIndex === -1) return;
        
        promises.push(saveMenuMutation.mutateAsync({
          day_of_week: dayIndex,
          breakfast_items: breakfast !== "null" ? breakfast : "",
          lunch_items: lunch !== "null" ? lunch : "",
          dinner_items: dinner !== "null" ? dinner : "",
          breakfast_price: 0,
          lunch_price: 0,
          dinner_price: 0,
        }));
      });

      await Promise.all(promises);
      refetch();
      alert("Menu successfully updated from Excel!");
    } catch (err) {
      console.error(err);
      alert("Failed to parse Excel file.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="bg-white p-6 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center">
            <CalendarDays size={18} />
          </div>
          <div>
            <h3 className="font-black text-textPrimary text-base">Menu Planner</h3>
            <p className="text-[10px] text-textMuted font-bold uppercase tracking-widest mt-0.5">
              Configure daily meals using manual input or Excel upload
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input 
            type="file" 
            accept=".xlsx" 
            ref={fileInputRef} 
            onChange={handleFileUpload} 
            className="hidden" 
          />
          <button
            onClick={handleDownloadTemplate}
            className="flex items-center gap-2 bg-white border border-border hover:bg-hoverBg text-textSecondary px-3 py-2 rounded-xl font-bold text-[10px] uppercase tracking-wider transition-colors"
          >
            <Download size={14} />
            Download Excel
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="flex items-center gap-2 bg-white border border-border hover:bg-hoverBg text-textSecondary px-3 py-2 rounded-xl font-bold text-[10px] uppercase tracking-wider transition-colors disabled:opacity-50"
          >
            {isUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
            Upload Excel
          </button>
        </div>
      </div>

      {/* Info Banner */}
      <div className="mb-6 bg-[#EEF3FF] border border-[#4F7CFF]/20 p-4 rounded-2xl flex items-start gap-3">
        <div className="w-8 h-8 rounded-full bg-white text-[#4F7CFF] flex items-center justify-center shrink-0 shadow-sm mt-0.5">
          <CalendarDays size={16} />
        </div>
        <div>
          <h4 className="text-sm font-black text-textPrimary tracking-tight">Bulk Update via Spreadsheet</h4>
          <p className="text-xs text-textSecondary mt-1 leading-relaxed">
            Click <strong>Download Excel</strong> to get the beautifully formatted 7-day template. Open it in Microsoft Excel, easily update your weekly menu across all 7 days, and then <strong>Upload Excel</strong> to instantly publish the changes!
          </p>
        </div>
      </div>

      {/* Week Day Selector */}
      <div className="flex gap-2 mb-8 overflow-x-auto pb-2 scrollbar-none">
        {weekDays.map((d) => {
          const isSelected = d.index === selectedDayOfWeek;
          return (
            <button
              key={d.index}
              onClick={() => setSelectedDayOfWeek(d.index)}
              className={`flex-1 min-w-[70px] py-4 rounded-2xl border transition-all text-center ${
                isSelected 
                  ? "bg-primary border-primary text-white shadow-md shadow-primary/20" 
                  : "bg-gray-50 border-border/50 text-textSecondary hover:bg-gray-100"
              }`}
            >
              <div className={`text-sm font-black uppercase ${isSelected ? "text-white" : "text-textMuted"}`}>
                {d.label}
              </div>
            </button>
          );
        })}
      </div>

      {/* Forms Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Breakfast */}
        <div className="space-y-4">
          <h4 className="font-bold text-sm text-textPrimary">Breakfast</h4>
          <textarea
            value={formData.breakfast_items || ""}
            onChange={(e) => setFormData({...formData, breakfast_items: e.target.value})}
            placeholder="e.g., Idli, Vada, Sambar, Chutney, Coffee"
            className="w-full bg-[#F8F9FC] border border-border/80 px-4 py-3 rounded-2xl text-sm font-medium outline-none focus:border-primary transition-colors resize-none h-32"
          />
        </div>

        {/* Lunch */}
        <div className="space-y-4">
          <h4 className="font-bold text-sm text-textPrimary">Lunch</h4>
          <textarea
            value={formData.lunch_items || ""}
            onChange={(e) => setFormData({...formData, lunch_items: e.target.value})}
            placeholder="e.g., Rice, Dal, Chapati, Paneer Curry"
            className="w-full bg-[#F8F9FC] border border-border/80 px-4 py-3 rounded-2xl text-sm font-medium outline-none focus:border-primary transition-colors resize-none h-32"
          />
        </div>

        {/* Dinner */}
        <div className="space-y-4">
          <h4 className="font-bold text-sm text-textPrimary">Dinner</h4>
          <textarea
            value={formData.dinner_items || ""}
            onChange={(e) => setFormData({...formData, dinner_items: e.target.value})}
            placeholder="e.g., Fried Rice, Gobi Manchurian"
            className="w-full bg-[#F8F9FC] border border-border/80 px-4 py-3 rounded-2xl text-sm font-medium outline-none focus:border-primary transition-colors resize-none h-32"
          />
        </div>
      </div>

      <div className="mt-8 flex justify-end">
        <button
          onClick={handleSave}
          disabled={saveMenuMutation.isPending}
          className="flex items-center gap-2 px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-xl text-xs font-extrabold uppercase tracking-widest transition-all outline-none disabled:opacity-50"
        >
          {saveMenuMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          Save Menu
        </button>
      </div>
    </div>
  );
}
