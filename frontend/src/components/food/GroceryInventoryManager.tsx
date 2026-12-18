import React, { useRef, useState, useEffect } from 'react';
import {
  Download,
  Upload,
  Loader2,
  Plus,
  Minus,
  History,
  ShoppingBag,
  Trash2,
  LayoutGrid,
  List,
  MoreVertical,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  X,
} from 'lucide-react';
import ExcelJS from 'exceljs';
import { useQueryClient } from '@tanstack/react-query';
import {
  useGroceryItems,
  useAddGroceryItem,
  useGroceryUsages,
  useLogPurchase,
  useDeleteAllGroceryItems,
  useLogUsage,
} from '../../hooks/food/useGrocery';
import GroceryStockCard from './GroceryStockCard';
import GroceryUsageModal from './GroceryUsageModal';
import GroceryPurchaseModal from './GroceryPurchaseModal';
import GroceryExcelConfirmModal, {
  ParsedGroceryRow,
} from './GroceryExcelConfirmModal';
import GroceryBulkUsageConfirmModal, {
  ParsedUsageRow,
} from './GroceryBulkUsageConfirmModal';

export default function GroceryInventoryManager() {
  const { data: groceryItems, isLoading, refetch } = useGroceryItems();
  const { data: usages } = useGroceryUsages();
  const addGroceryMutation = useAddGroceryItem();
  const logPurchaseMutation = useLogPurchase();
  const deleteAllMutation = useDeleteAllGroceryItems();
  const logUsageMutation = useLogUsage();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const usageFileInputRef = useRef<HTMLInputElement>(null);

  const [isUploading, setIsUploading] = useState(false);
  const [pendingUploadData, setPendingUploadData] = useState<
    ParsedGroceryRow[] | null
  >(null);
  const [pendingUsageData, setPendingUsageData] = useState<
    ParsedUsageRow[] | null
  >(null);

  const [isUsageModalOpen, setIsUsageModalOpen] = useState(false);
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [selectedRestockItem, setSelectedRestockItem] = useState<any>(null);

  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const queryClient = useQueryClient();

  const normalizeItemName = (name: string) =>
    name.trim().toLowerCase().replace(/s$/, '');

  function levenshteinDistance(a: string, b: string): number {
    if (a.length === 0) return b.length;
    if (b.length === 0) return a.length;
    const matrix = [];
    for (let i = 0; i <= b.length; i++) {
      matrix[i] = [i];
    }
    for (let j = 0; j <= a.length; j++) {
      matrix[0][j] = j;
    }
    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        if (b.charAt(i - 1) === a.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            Math.min(matrix[i][j - 1] + 1, matrix[i - 1][j] + 1),
          );
        }
      }
    }
    return matrix[b.length][a.length];
  }

  const handleDownloadTemplate = async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Master Grocery List');

    sheet.columns = [
      { header: 'Name', key: 'name', width: 25 },
      { header: 'Category', key: 'category', width: 20 },
      { header: 'Unit', key: 'unit', width: 15 },
      { header: 'Current Stock', key: 'current_stock', width: 20 },
      { header: 'Min Alert', key: 'min_alert', width: 15 },
      { header: 'Cost per Unit', key: 'cost', width: 15 },
    ];

    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF4F7CFF' },
    };
    headerRow.alignment = { vertical: 'middle', horizontal: 'center' };

    if (groceryItems && groceryItems.length > 0) {
      groceryItems.forEach((item) => {
        sheet.addRow({
          name: item.name,
          category: item.category,
          unit: item.unit,
          current_stock: item.current_stock,
          min_alert: item.minimum_stock_alert,
          cost: item.cost_per_unit,
        });
      });
    } else {
      sheet.addRow({
        name: 'Sona Masoori Rice',
        category: 'Weekly',
        unit: 'kg',
        current_stock: 50,
        min_alert: 10,
        cost: 65,
      });
    }

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'GroceryInventory.xlsx';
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
      if (!sheet) throw new Error('No worksheet found');

      const extracted: ParsedGroceryRow[] = [];

      sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return; // skip header

        const name = String(row.getCell(1).value || '').trim();
        const category = String(row.getCell(2).value || 'Weekly').trim();
        let unitRaw = String(row.getCell(3).value || 'kg')
          .trim()
          .toLowerCase();
        if (!['kg', 'litre', 'piece', 'packet'].includes(unitRaw)) {
          unitRaw = 'kg';
        }

        const current_stock = Number(row.getCell(4).value) || 0;
        const min_alert = Number(row.getCell(5).value) || 0;
        const cost = Number(row.getCell(6).value) || 0;

        if (!name) return;

        let possibleDuplicateOf: string | undefined = undefined;
        let finalName = name;

        if (groceryItems) {
          const normInput = normalizeItemName(name);
          // 1. Exact or singular/plural match
          const exactMatch = groceryItems.find(
            (i) => normalizeItemName(i.name) === normInput,
          );
          if (exactMatch) {
            finalName = exactMatch.name; // map automatically without warning
          } else {
            // 2. Fuzzy match (typos)
            for (const item of groceryItems) {
              const normExisting = normalizeItemName(item.name);
              const dist = levenshteinDistance(normInput, normExisting);
              if (dist <= 2 && normInput.length > 3) {
                possibleDuplicateOf = item.name;
                finalName = item.name; // auto-suggest the match
                break;
              }
            }
          }
        }

        extracted.push({
          id: `temp_${rowNumber}_${Date.now()}`,
          name: finalName,
          category,
          unit: unitRaw as any,
          current_stock,
          minimum_stock_alert: min_alert,
          cost_per_unit: cost,
          possibleDuplicateOf,
        });
      });

      if (extracted.length > 0) {
        setPendingUploadData(extracted);
      } else {
        alert('No valid data found in the uploaded file.');
      }
    } catch (err) {
      console.error(err);
      alert('Failed to parse Excel file.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDownloadUsageTemplate = async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Bulk Usage Log');
    sheet.columns = [
      { header: 'Item Name', key: 'name', width: 30 },
      { header: 'Current Stock', key: 'current_stock', width: 15 },
      { header: 'Quantity Used', key: 'quantity_used', width: 20 },
      { header: 'Notes', key: 'notes', width: 40 },
    ];
    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFFFB800' },
    };
    headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
    if (groceryItems && groceryItems.length > 0) {
      groceryItems.forEach((item) => {
        sheet.addRow({ 
          name: item.name, 
          current_stock: item.current_stock, 
          quantity_used: 0, 
          notes: '' 
        });
      });
    } else {
      sheet.addRow({
        name: 'Sona Masoori Rice',
        current_stock: 50,
        quantity_used: 5,
        notes: 'For Breakfast',
      });
    }

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'GroceryBulkUsage.xlsx';
    link.click();
  };

  const handleUsageFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(arrayBuffer);
      const sheet = workbook.getWorksheet(1);
      if (!sheet) throw new Error('No worksheet found');

      const extracted: ParsedUsageRow[] = [];
      sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const name = String(row.getCell(1).value || '').trim();
        // Skip column 2 (Current Stock)
        const quantity_used = Number(row.getCell(3).value) || 0;
        const notes = String(row.getCell(4).value || '').trim();
        if (!name || quantity_used <= 0) return;

        let matched_item_id: string | undefined = undefined;
        if (groceryItems) {
          const normInput = normalizeItemName(name);
          const exactMatch = groceryItems.find(
            (i) => normalizeItemName(i.name) === normInput,
          );
          if (exactMatch) {
            matched_item_id = exactMatch.id;
          } else {
            for (const item of groceryItems) {
              if (
                levenshteinDistance(normInput, normalizeItemName(item.name)) <=
                2
              ) {
                matched_item_id = item.id;
                break;
              }
            }
          }
        }
        extracted.push({
          id: `temp_${rowNumber}_${Date.now()}`,
          name,
          matched_item_id,
          quantity_used,
          notes,
        });
      });

      if (extracted.length > 0) setPendingUsageData(extracted);
      else alert('No valid usage data found.');
    } catch (err) {
      console.error(err);
      alert('Failed to parse Excel file.');
    } finally {
      setIsUploading(false);
      if (usageFileInputRef.current) usageFileInputRef.current.value = '';
    }
  };

  const handleConfirmUpload = async (editedRows: ParsedGroceryRow[]) => {
    setIsUploading(true);
    try {
      const promises = editedRows.map((row) =>
        addGroceryMutation.mutateAsync({
          name: row.name,
          category: row.category,
          unit: row.unit,
          current_stock: row.current_stock,
          minimum_stock_alert: row.minimum_stock_alert,
          cost_per_unit: row.cost_per_unit,
        }),
      );
      await Promise.all(promises);
      await queryClient.invalidateQueries({ queryKey: ['food-grocery-items'] });
      refetch();
      setPendingUploadData(null);
      alert('Inventory successfully updated from Excel!');
    } catch (err) {
      console.error(err);
      alert('Failed to upload inventory items.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleConfirmBulkUsage = async (editedRows: ParsedUsageRow[]) => {
    setIsUploading(true);
    try {
      const promises = editedRows
        .filter((r) => r.matched_item_id)
        .map((row) =>
          logUsageMutation.mutateAsync({
            item_id: row.matched_item_id!,
            quantity_used: row.quantity_used,
            date: new Date().toISOString().split('T')[0],
            notes: row.notes,
          }),
        );
      await Promise.all(promises);
      await queryClient.invalidateQueries({ queryKey: ['food-grocery-items'] });
      await queryClient.invalidateQueries({
        queryKey: ['food-grocery-usages'],
      });
      refetch();
      setPendingUsageData(null);
      alert('Bulk usage logged successfully!');
    } catch (err) {
      console.error(err);
      alert('Failed to log bulk usage.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteAll = async () => {
    if (
      window.confirm(
        'Are you ABSOLUTELY sure you want to clear ALL inventory items? This action cannot be undone and will erase all current stock levels.',
      )
    ) {
      try {
        await deleteAllMutation.mutateAsync();
        alert('Inventory successfully cleared.');
        refetch();
      } catch (err) {
        console.error(err);
        alert('Failed to clear inventory.');
      }
    }
  };

  if (isLoading)
    return (
      <div className="text-center p-10">
        <Loader2 className="animate-spin mx-auto text-primary" />
      </div>
    );

  // Group items by category
  const categorizedItems: Record<string, typeof groceryItems> = {};
  groceryItems?.forEach((item) => {
    const cat = item.category || 'Uncategorized';
    if (!categorizedItems[cat]) categorizedItems[cat] = [];
    categorizedItems[cat].push(item);
  });

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-card border border-border/80 shadow-[0_1px_3px_rgba(0,0,0,0.08)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="font-black text-textPrimary text-base">
              Grocery & Inventory Master
            </h3>
            <p className="text-[10px] text-textMuted font-bold uppercase tracking-widest mt-0.5">
              Manage all food ingredients, stock levels, and daily usage
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-gray-100 p-1 rounded-xl mr-2">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg transition-colors ${viewMode === 'grid' ? 'bg-white text-primary shadow-sm' : 'text-textMuted hover:text-textSecondary'}`}>
                <LayoutGrid size={16} />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg transition-colors ${viewMode === 'table' ? 'bg-white text-primary shadow-sm' : 'text-textMuted hover:text-textSecondary'}`}>
                <List size={16} />
              </button>
            </div>

            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="flex items-center justify-center p-2 rounded-xl border border-border/80 hover:bg-hoverBg text-textSecondary transition-colors">
                <MoreVertical size={20} />
              </button>

              {isMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-56 bg-white border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.1)] rounded-xl py-2 z-[60] flex flex-col animate-scaleUp origin-top-right">
                  <button
                    onClick={() => {
                      setIsUsageModalOpen(true);
                      setIsMenuOpen(false);
                    }}
                    className="flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-textSecondary hover:bg-[#FFB800]/10 hover:text-[#FFB800] transition-colors text-left">
                    <Minus size={16} className="stroke-[2.5]" />
                    Log Single Usage
                  </button>
                  <button
                    onClick={() => {
                      setSelectedRestockItem(null);
                      setIsPurchaseModalOpen(true);
                      setIsMenuOpen(false);
                    }}
                    className="flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-textSecondary hover:bg-[#FF8C42]/10 hover:text-[#FF8C42] transition-colors text-left">
                    <Plus size={16} className="stroke-[2.5]" />
                    Log Single Purchase
                  </button>

                  <div className="h-px bg-border/60 my-1"></div>

                  <button
                    onClick={() => {
                      setIsBulkOpen(!isBulkOpen);
                      setIsMenuOpen(false);
                    }}
                    className="flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-textSecondary hover:bg-primary/10 hover:text-primary transition-colors text-left">
                    <FileSpreadsheet size={16} className="stroke-[2.5]" />
                    Bulk Excel Operations
                  </button>

                  <div className="h-px bg-border/60 my-1"></div>

                  <button
                    onClick={() => {
                      handleDeleteAll();
                      setIsMenuOpen(false);
                    }}
                    disabled={
                      deleteAllMutation.isPending ||
                      !groceryItems ||
                      groceryItems.length === 0
                    }
                    className="flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-[#FF3B30] hover:bg-[#FFF1F0] transition-colors text-left disabled:opacity-50">
                    {deleteAllMutation.isPending ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Trash2 size={16} className="stroke-[2.5]" />
                    )}
                    Clear All Inventory
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {isBulkOpen && (
        <div className="relative space-y-4 animate-fadeIn bg-white p-4 pt-10 rounded-card border border-border shadow-sm">
          <button 
            onClick={() => setIsBulkOpen(false)}
            className="absolute top-3 right-3 p-1.5 bg-gray-100 hover:bg-[#FFF1F0] hover:text-[#FF3B30] text-textSecondary rounded-full transition-colors outline-none"
            title="Close Bulk Operations"
          >
            <X size={16} className="stroke-[2.5]" />
          </button>
          
          <div className="bg-[#EEF3FF] p-5 rounded-xl border border-primary/20 flex flex-col md:flex-row items-center justify-between gap-4 select-none">
            <div>
              <h4 className="text-sm font-black text-textPrimary tracking-tight flex items-center gap-2">
                <Upload size={16} className="text-primary" />
                Bulk Manage Inventory
              </h4>
              <p className="text-[11px] text-textSecondary mt-1 leading-relaxed">
                Download the <strong>Master Stock Excel</strong> template, add
                new items or update stock across your inventory, and upload it
                back to seamlessly synchronize everything into the database.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <input
                type="file"
                accept=".xlsx"
                ref={fileInputRef}
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                onClick={handleDownloadTemplate}
                className="flex items-center gap-2 bg-white border border-border hover:bg-hoverBg text-textSecondary px-4 py-2.5 rounded-xl font-bold text-[10px] uppercase tracking-wider transition-colors shadow-sm">
                <Download size={14} /> Master Stock Template
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="flex items-center gap-2 bg-white border border-border hover:bg-hoverBg text-textSecondary px-4 py-2.5 rounded-xl font-bold text-[10px] uppercase tracking-wider transition-colors disabled:opacity-50 shadow-sm">
                {isUploading ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Upload size={14} />
                )}{' '}
                Upload Master Stock
              </button>
            </div>
          </div>

          <div className="bg-[#FFF8ED] p-5 rounded-card border border-[#FFB800]/20 flex flex-col md:flex-row items-center justify-between gap-4 select-none">
            <div>
              <h4 className="text-sm font-black text-textPrimary tracking-tight flex items-center gap-2">
                <Minus size={16} className="text-[#FFB800] stroke-[2.5]" />
                Bulk Log Daily Usage
              </h4>
              <p className="text-[11px] text-textSecondary mt-1 leading-relaxed">
                Instead of logging items one by one, download the{' '}
                <strong>Daily Usage Template</strong>. Fill out everything that
                was consumed today and upload it back to instantly deduct them
                all.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <input
                type="file"
                accept=".xlsx"
                ref={usageFileInputRef}
                onChange={handleUsageFileUpload}
                className="hidden"
              />
              <button
                onClick={handleDownloadUsageTemplate}
                className="flex items-center gap-2 bg-white border border-border hover:bg-hoverBg text-textSecondary px-4 py-2.5 rounded-xl font-bold text-[10px] uppercase tracking-wider transition-colors shadow-sm">
                <Download size={14} /> Usage Template
              </button>
              <button
                onClick={() => usageFileInputRef.current?.click()}
                disabled={isUploading}
                className="flex items-center gap-2 bg-[#FFB800] hover:bg-[#FFB800]/90 text-white px-4 py-2.5 rounded-xl font-bold text-[10px] uppercase tracking-wider transition-colors disabled:opacity-50 shadow-sm">
                {isUploading ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Upload size={14} />
                )}{' '}
                Upload Usage
              </button>
            </div>
          </div>
        </div>
      )}

      {groceryItems && groceryItems.length === 0 ? (
        <div className="bg-white py-14 px-6 rounded-card border border-border/80 shadow-[0_1px_3px_rgba(0,0,0,0.08)] text-center max-w-xl mx-auto">
          <ShoppingBag
            size={36}
            className="text-textMuted mx-auto stroke-[1.5]"
          />
          <h4 className="font-bold text-textSecondary uppercase tracking-wider text-xs mt-3">
            Inventory Empty
          </h4>
          <p className="text-[10px] text-textMuted mt-1 leading-relaxed">
            Download the Excel template, add your grocery items, and upload it
            to start tracking inventory!
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="space-y-8">
          {Object.entries(categorizedItems).map(([category, items]) => (
            <div key={category}>
              <h4 className="text-xs font-bold text-textPrimary uppercase tracking-wider mb-4 border-b border-border/60 pb-2">
                {category}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {items.map((item) => (
                  <GroceryStockCard
                    key={item.id}
                    item={item}
                    role="owner"
                    onRestock={() => {
                      setSelectedRestockItem(item);
                      setIsPurchaseModalOpen(true);
                    }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-card border border-border/80 shadow-[0_1px_3px_rgba(0,0,0,0.08)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead>
                <tr className="bg-[#F8F9FC] border-b border-border/80">
                  <th className="p-4 text-[10px] font-extrabold text-textSecondary uppercase tracking-widest">
                    Item Name
                  </th>
                  <th className="p-4 text-[10px] font-extrabold text-textSecondary uppercase tracking-widest">
                    Category
                  </th>
                  <th className="p-4 text-[10px] font-extrabold text-textSecondary uppercase tracking-widest">
                    Current Stock
                  </th>
                  <th className="p-4 text-[10px] font-extrabold text-textSecondary uppercase tracking-widest">
                    Min Alert
                  </th>
                  <th className="p-4 text-[10px] font-extrabold text-textSecondary uppercase tracking-widest">
                    Cost / Unit
                  </th>
                  <th className="p-4 text-[10px] font-extrabold text-textSecondary uppercase tracking-widest text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {groceryItems
                  ?.slice(
                    (currentPage - 1) * ITEMS_PER_PAGE,
                    currentPage * ITEMS_PER_PAGE,
                  )
                  .map((item) => {
                    const isLowStock =
                      item.current_stock <= item.minimum_stock_alert;
                    return (
                      <tr
                        key={item.id}
                        className="border-b border-border/40 hover:bg-slate-50/50 transition-colors">
                        <td className="p-4">
                          <div className="font-bold text-textPrimary text-xs">
                            {item.name}
                          </div>
                        </td>
                        <td className="p-4">
                          <span className="inline-flex items-center justify-center bg-gray-100 text-textSecondary px-2.5 py-1 rounded-full text-[9px] font-extrabold uppercase tracking-widest">
                            {item.category || 'Uncategorized'}
                          </span>
                        </td>
                        <td className="p-4">
                          <div
                            className={`font-black text-sm flex items-center gap-1.5 ${isLowStock ? 'text-[#FF3B30]' : 'text-textPrimary'}`}>
                            {item.current_stock}{' '}
                            <span className="text-[10px] font-bold uppercase tracking-wider text-textMuted">
                              {item.unit}
                            </span>
                            {isLowStock && (
                              <span className="w-2 h-2 rounded-full bg-[#FF3B30] shadow-[0_0_8px_rgba(255,59,48,0.6)] animate-pulse" />
                            )}
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="text-xs font-semibold text-textSecondary">
                            {item.minimum_stock_alert}{' '}
                            <span className="text-[10px]">{item.unit}</span>
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="text-xs font-semibold text-textSecondary">
                            ₹{item.cost_per_unit}
                          </div>
                        </td>
                        <td className="p-4 text-right">
                          <button
                            onClick={() => {
                              setSelectedRestockItem(item);
                              setIsPurchaseModalOpen(true);
                            }}
                            className="bg-accent/10 hover:bg-accent/20 text-accent px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors outline-none">
                            Restock
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>

          {groceryItems && groceryItems.length > ITEMS_PER_PAGE && (
            <div className="p-4 border-t border-border/80 flex items-center justify-between bg-slate-50">
              <span className="text-[10px] font-bold text-textSecondary uppercase tracking-wider">
                Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1} to{' '}
                {Math.min(currentPage * ITEMS_PER_PAGE, groceryItems.length)} of{' '}
                {groceryItems.length} entries
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 bg-white border border-border/80 rounded-lg text-xs font-bold text-textSecondary hover:bg-hoverBg disabled:opacity-50 transition-colors">
                  Previous
                </button>
                <button
                  onClick={() =>
                    setCurrentPage((p) =>
                      Math.min(
                        Math.ceil(groceryItems.length / ITEMS_PER_PAGE),
                        p + 1,
                      ),
                    )
                  }
                  disabled={
                    currentPage ===
                    Math.ceil(groceryItems.length / ITEMS_PER_PAGE)
                  }
                  className="px-3 py-1.5 bg-white border border-border/80 rounded-lg text-xs font-bold text-textSecondary hover:bg-hoverBg disabled:opacity-50 transition-colors">
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Usage Logs Display */}
      {usages && usages.length > 0 && (
        <div className="bg-white p-6 rounded-card border border-border/80 shadow-[0_1px_3px_rgba(0,0,0,0.08)] mt-8">
          <div className="flex items-center gap-2 mb-4">
            <History size={16} className="text-textMuted" />
            <h4 className="text-xs font-bold text-textPrimary uppercase tracking-wider">
              Recent Stock Deductions
            </h4>
          </div>
          <div className="space-y-3">
            {usages.map((u) => (
              <div
                key={u.id}
                className="flex justify-between items-center p-3 bg-gray-50 rounded-xl border border-border/40">
                <div>
                  <p className="text-xs font-bold text-textPrimary">
                    {u.item_name}
                  </p>
                  <p className="text-[10px] text-textMuted font-medium mt-0.5">
                    {u.notes || 'No notes'} • Logged by {u.logged_by_name}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-black text-[#FF3B30]">
                    - {u.quantity_used} {u.item_unit}
                  </p>
                  <p className="text-[9px] font-bold text-textMuted uppercase tracking-widest">
                    {new Date(u.date).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <GroceryUsageModal
        isOpen={isUsageModalOpen}
        onClose={() => setIsUsageModalOpen(false)}
        items={groceryItems || []}
      />

      <GroceryPurchaseModal
        isOpen={isPurchaseModalOpen}
        onClose={() => setIsPurchaseModalOpen(false)}
        items={groceryItems || []}
        onSave={async (data) => {
          await logPurchaseMutation.mutateAsync({
            item_id: data.item_id,
            quantity: data.quantity,
            cost_per_unit: data.cost_per_unit,
            notes: data.notes,
            invoice_photo: data.invoice_photo,
          });
        }}
        isSaving={logPurchaseMutation.isPending}
        initialItemId={selectedRestockItem?.id}
      />

      <GroceryExcelConfirmModal
        isOpen={!!pendingUploadData}
        onClose={() => setPendingUploadData(null)}
        initialData={pendingUploadData || []}
        onConfirm={handleConfirmUpload}
        isSaving={isUploading}
      />
      <GroceryBulkUsageConfirmModal
        isOpen={!!pendingUsageData}
        onClose={() => setPendingUsageData(null)}
        initialData={pendingUsageData || []}
        onConfirm={handleConfirmBulkUsage}
        isSaving={isUploading}
      />
    </div>
  );
}
