import { translations, Language } from '../i18n';
import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search, Archive, Plus, Edit2, Trash2, 
  AlertTriangle, Store, X, Package, LayoutGrid, Save, ArrowUpDown, Tag, DollarSign, Boxes, Download, Upload, Eye, History, CheckCircle
} from 'lucide-react';
import { formatNumber, cn } from '../utils';
import { storage, AppData } from '../storage';
import { toast } from 'react-hot-toast';
import * as XLSX from 'xlsx';

type SortKey = 'name' | 'price' | 'costPrice' | 'qty' | 'supplier';
type SortConfig = { key: SortKey; direction: 'asc' | 'desc' } | null;

export default function GamraStockView({ permissions, appData, setAppData, language, currentUser, initialFilter, onClearInitialFilter }: { permissions: any, appData: AppData, setAppData: any, language: string, currentUser?: any, initialFilter?: string, onClearInitialFilter?: () => void }) {
  const isRtlValue = language === 'ar';
  const t = (key: string) => (translations[language as Language] as any)?.[key] || key;

  const products = appData.products || [];
  const categories = appData.categories || [];
  const suppliers = appData.suppliers || [];
  const api = {
    addCategory: async (name: string) => { 
      setAppData((prev: AppData) => ({ ...prev, categories: [...(prev.categories || []), { id: Date.now().toString() + Math.random().toString(36).slice(2, 6), name }] }));
    },
    deleteCategory: async (id: string) => { 
      setAppData((prev: AppData) => ({ ...prev, categories: (prev.categories || []).filter((c: any) => c.id !== id) }));
    },
    addSupplier: async (name: string) => {
      setAppData((prev: AppData) => ({ 
        ...prev, 
        suppliers: [...(prev.suppliers || []), { 
          id: Date.now().toString(), 
          name, 
          debt: 0, 
          transactions: [], 
          phone: '', 
          company: '', 
          createdAt: new Date().toISOString() 
        }] 
      }));
    },
    addProduct: async (p: any) => { 
      const initialQty = Number(p.qty) || 0;
      const initialHistoryRecord = {
        id: Math.random().toString(36).substr(2, 9),
        date: new Date().toISOString(),
        qtyChange: initialQty,
        reason: 'restock' as const,
        employeeName: currentUser?.username || 'admin',
        note: isRtlValue ? 'الكمية الأولية' : 'Stock initial'
      };
      setAppData((prev: AppData) => {
        const products = [...(prev.products || []), { ...p, id: Date.now().toString(), history: [initialHistoryRecord] }];
        let suppliers = [...(prev.suppliers || [])];
        
        if (p.supplier && p.costPrice > 0 && initialQty > 0) {
          const suppIdx = suppliers.findIndex(s => s.name === p.supplier);
          if (suppIdx !== -1) {
            const supp = { ...suppliers[suppIdx] };
            const amount = p.costPrice * initialQty;
            supp.debt = (supp.debt || 0) + amount;
            supp.transactions = [
              {
                id: Math.random().toString(36).substr(2, 9),
                date: new Date().toISOString(),
                type: 'charge' as const,
                amount,
                description: isRtlValue ? `شراء سلعة: ${p.name}` : `Achat produit: ${p.name}`,
                note: isRtlValue ? `الكمية: ${initialQty} | ثمن الشراء: ${formatNumber(p.costPrice)} DH` : `Quantité: ${initialQty} | Prix d'achat: ${formatNumber(p.costPrice)} DH`
              },
              ...(supp.transactions || [])
            ];
            suppliers[suppIdx] = supp;
          }
        }
        
        storage.logActivity('PRODUCT', 'create', isRtlValue ? `تمت إضافة منتج: ${p.name} بكمية ${initialQty}` : `Added product: ${p.name} with qty ${initialQty}`, currentUser?.id, currentUser?.username);
        return { ...prev, products, suppliers };
      });
    },
    updateProduct: async (id: string, p: any) => { 
      setAppData((prev: AppData) => {
        storage.logActivity('PRODUCT', 'update', isRtlValue ? `تم تعديل منتج` : `Updated product`, currentUser?.id, currentUser?.username);
        
        let suppliers = [...(prev.suppliers || [])];
        const oldProduct = prev.products?.find((prod: any) => prod.id === id);
        
        if (oldProduct && oldProduct.supplier) {
          if (oldProduct.costPrice !== p.costPrice || oldProduct.supplier !== p.supplier || oldProduct.name !== p.name) {
             const oldSuppIdx = suppliers.findIndex(s => s.name === oldProduct.supplier);
             if (oldSuppIdx !== -1) {
               const oldSupp = { ...suppliers[oldSuppIdx] };
               let transactions = [...(oldSupp.transactions || [])];
               const txIdx = transactions.findIndex(tx => 
                 tx.type === 'charge' && 
                 (tx.description === `شراء سلعة: ${oldProduct.name}` || tx.description === `Achat produit: ${oldProduct.name}`)
               );
               
               if (txIdx !== -1) {
                 const tx = transactions[txIdx];
                 const restockRecord = (oldProduct.history || []).find((h: any) => h.reason === 'restock' && h.qtyChange > 0) || (oldProduct.history || [])[(oldProduct.history || []).length - 1];
                 const initialQty = restockRecord && restockRecord.qtyChange > 0 
                   ? restockRecord.qtyChange 
                   : ((oldProduct.costPrice || 0) > 0 ? Math.round(tx.amount / (oldProduct.costPrice || 1)) : (oldProduct.qty || 1));
                 
                 if (oldProduct.supplier === p.supplier) {
                    const newAmount = (p.costPrice || 0) * initialQty;
                    const diff = newAmount - tx.amount;
                    transactions[txIdx] = {
                      ...tx,
                      amount: newAmount,
                      description: isRtlValue ? `شراء سلعة: ${p.name}` : `Achat produit: ${p.name}`,
                      note: isRtlValue ? `الكمية: ${initialQty} | ثمن الشراء: ${formatNumber(p.costPrice || 0)} DH` : `Quantité: ${initialQty} | Prix d'achat: ${formatNumber(p.costPrice || 0)} DH`
                    };
                    oldSupp.transactions = transactions;
                    oldSupp.debt = (oldSupp.debt || 0) + diff;
                    suppliers[oldSuppIdx] = oldSupp;
                 } else {
                    oldSupp.debt = (oldSupp.debt || 0) - tx.amount;
                    transactions.splice(txIdx, 1);
                    oldSupp.transactions = transactions;
                    suppliers[oldSuppIdx] = oldSupp;
                    
                    if (p.supplier) {
                      const newSuppIdx = suppliers.findIndex(s => s.name === p.supplier);
                      if (newSuppIdx !== -1) {
                        const newSupp = { ...suppliers[newSuppIdx] };
                        const newAmount = (p.costPrice || 0) * initialQty;
                        newSupp.debt = (newSupp.debt || 0) + newAmount;
                        newSupp.transactions = [
                          {
                            id: tx.id,
                            date: tx.date,
                            type: 'charge' as const,
                            amount: newAmount,
                            description: isRtlValue ? `شراء سلعة: ${p.name}` : `Achat produit: ${p.name}`,
                            note: isRtlValue ? `الكمية: ${initialQty} | ثمن الشراء: ${formatNumber(p.costPrice || 0)} DH` : `Quantité: ${initialQty} | Prix d'achat: ${formatNumber(p.costPrice || 0)} DH`
                          },
                          ...(newSupp.transactions || [])
                        ];
                        suppliers[newSuppIdx] = newSupp;
                      }
                    }
                 }
               }
             }
          }
        }

        return { ...prev, suppliers, products: (prev.products || []).map((prod: any) => prod.id === id ? { ...prod, ...p } : prod) }
      });
    },
    deleteProduct: async (id: string) => { 
      setAppData((prev: AppData) => {
        storage.logActivity('PRODUCT', 'delete', isRtlValue ? `تم حذف منتج` : `Deleted product`, currentUser?.id, currentUser?.username);
        return { ...prev, products: (prev.products || []).filter((prod: any) => prod.id !== id) }
      });
    },
    adjustStock: async (id: string, adj: any) => { 
      setAppData((prev: AppData) => {
        const products = [...(prev.products || [])];
        const idx = products.findIndex(prod => prod.id === id);
        let updatedAdjustments = prev.stockAdjustments || [];
        let suppliers = [...(prev.suppliers || [])];
        
        if (idx !== -1) {
          const prod = { ...products[idx] };
          let qtyChange = 0;
          let recordReason: 'sale' | 'adjustment' | 'restock' | 'return' = 'adjustment';
          
          if (adj.type === 'in') {
            prod.qty += adj.quantity;
            qtyChange = adj.quantity;
            recordReason = 'restock';
            
            if (prod.supplier && prod.costPrice > 0 && adj.quantity > 0) {
              const suppIdx = suppliers.findIndex(s => s.name === prod.supplier);
              if (suppIdx !== -1) {
                const supp = { ...suppliers[suppIdx] };
                const amount = prod.costPrice * adj.quantity;
                supp.debt = (supp.debt || 0) + amount;
                supp.transactions = [
                  {
                    id: Math.random().toString(36).substr(2, 9),
                    date: new Date().toISOString(),
                    type: 'charge' as const,
                    amount,
                    description: isRtlValue ? `زيادة المخزون: ${prod.name}` : `Approvisionnement: ${prod.name}`,
                    note: `${adj.reason ? adj.reason + ' | ' : ''}${isRtlValue ? `الكمية المضافة: ${adj.quantity} | ثمن الشراء: ${formatNumber(prod.costPrice)} DH` : `Quantité ajoutée: ${adj.quantity} | Prix d'achat: ${formatNumber(prod.costPrice)} DH`}`
                  },
                  ...(supp.transactions || [])
                ];
                suppliers[suppIdx] = supp;
              }
            }
          } else if (adj.type === 'out') {
            prod.qty -= adj.quantity;
            qtyChange = -adj.quantity;
            recordReason = 'adjustment';
          } else if (adj.type === 'damaged' || adj.type === 'return') {
            prod.qty -= adj.quantity;
            qtyChange = -adj.quantity;
            recordReason = adj.type === 'return' ? 'return' : 'adjustment';
            updatedAdjustments = [...updatedAdjustments, {
              id: Date.now().toString(),
              productId: prod.id,
              productName: prod.name,
              qty: adj.quantity,
              costPrice: prod.costPrice,
              type: adj.type === 'damaged' ? 'damaged' : 'return_to_supplier',
              date: new Date().toISOString(),
              reason: adj.reason || ''
            }];
            
            if (adj.type === 'return' && prod.supplier && prod.costPrice > 0 && adj.quantity > 0) {
              const suppIdx = suppliers.findIndex(s => s.name === prod.supplier);
              if (suppIdx !== -1) {
                const supp = { ...suppliers[suppIdx] };
                const amount = prod.costPrice * adj.quantity;
                supp.debt = (supp.debt || 0) - amount;
                supp.transactions = [
                  {
                    id: Math.random().toString(36).substr(2, 9),
                    date: new Date().toISOString(),
                    type: 'payment' as const,
                    amount,
                    description: isRtlValue ? `إرجاع سلعة للمورد: ${prod.name}` : `Retour produit au fournisseur: ${prod.name}`,
                    note: `${adj.reason ? adj.reason + ' | ' : ''}${isRtlValue ? `الكمية المرجعة: ${adj.quantity} | ثمن الشراء: ${formatNumber(prod.costPrice)} DH` : `Quantité retournée: ${adj.quantity} | Prix d'achat: ${formatNumber(prod.costPrice)} DH`}`
                  },
                  ...(supp.transactions || [])
                ];
                suppliers[suppIdx] = supp;
              }
            }
          }
          
          const newHistoryRecord = {
            id: Math.random().toString(36).substr(2, 9),
            date: new Date().toISOString(),
            qtyChange,
            reason: recordReason,
            employeeName: currentUser?.username || 'admin',
            note: adj.reason || ''
          };
          
          prod.history = [newHistoryRecord, ...(prod.history || [])];
          products[idx] = prod;

          storage.logActivity('STOCK', 'update', isRtlValue ? `تعديل مخزون: ${prod.name} بـ ${qtyChange}` : `Stock adjusted: ${prod.name} by ${qtyChange}`, currentUser?.id, currentUser?.username);
        }
        return { ...prev, products, stockAdjustments: updatedAdjustments, suppliers };
      });
    }
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategoryId, setFilterCategoryId] = useState('');
  const [filterStockStatus, setFilterStockStatus] = useState<'all' | 'inStock' | 'lowStock' | 'outOfStock' | 'priceError'>((initialFilter as any) || 'all');

  useEffect(() => {
    if (initialFilter) {
      setFilterStockStatus(initialFilter as any);
    }
  }, [initialFilter]);
  
  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [adjustModal, setAdjustModal] = useState<any>(null);
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [productToDelete, setProductToDelete] = useState<string | null>(null);
  const [historyModalProduct, setHistoryModalProduct] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [sortConfig, setSortConfig] = useState<SortConfig>(null);

  // Form States
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [qty, setQty] = useState('');
  const [minQty, setMinQty] = useState('5');
  const [barcode, setBarcode] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [supplier, setSupplier] = useState('');
  const [companyName, setCompanyName] = useState('');
  
  const [newCategoryName, setNewCategoryName] = useState('');
  const [showAddSupplierInlineModal, setShowAddSupplierInlineModal] = useState(false);
  const [newSupplierName, setNewSupplierName] = useState('');
  
  // Stats
  const totalProducts = products.length;
  const totalValue = products.filter(p => (p.qty || 0) > 0).reduce((sum, p) => sum + ((p.costPrice || 0) * (p.qty || 0)), 0);
  const lowStockCount = products.filter(p => p.qty <= (p.minQty || 5) && p.qty > 0).length;
  const outOfStockCount = products.filter(p => p.qty <= 0).length;

  const handleSort = (key: SortKey) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc';
    setSortConfig({ key, direction });
  };

  const filteredProducts = useMemo(() => {
    let filtered = products.filter(p => {
      const matchSearch = p.name?.toLowerCase().includes(searchQuery.toLowerCase()) || p.barcode?.includes(searchQuery);
      const matchCategory = filterCategoryId ? (filterCategoryId === 'none' ? !p.category : p.category === filterCategoryId) : true;
      let matchStatus = true;
      if (filterStockStatus === 'inStock') matchStatus = p.qty > (p.minQty || 5);
      if (filterStockStatus === 'lowStock') matchStatus = p.qty <= (p.minQty || 5) && p.qty > 0;
      if (filterStockStatus === 'outOfStock') matchStatus = p.qty <= 0;
      if (filterStockStatus === 'priceError') {
        const c = Number(p.costPrice) || 0;
        const pr = Number(p.price) || 0;
        matchStatus = c <= 0 || pr <= 0 || c > pr;
      }
      return matchSearch && matchCategory && matchStatus;
    });

    if (sortConfig) {
      filtered.sort((a, b) => {
        let aVal = a[sortConfig.key] || '';
        let bVal = b[sortConfig.key] || '';
        if (typeof aVal === 'string' || typeof bVal === 'string') {
          return sortConfig.direction === 'asc' ? String(aVal).localeCompare(String(bVal)) : String(bVal).localeCompare(String(aVal));
        }
        return sortConfig.direction === 'asc' ? Number(aVal) - Number(bVal) : Number(bVal) - Number(aVal);
      });
    } else {
      // Default sort by quantity descending
      filtered.sort((a, b) => (b.qty || 0) - (a.qty || 0));
    }

    return filtered;
  }, [products, searchQuery, filterCategoryId, filterStockStatus, sortConfig]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        openAddModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const cancelEdit = () => {
    setEditingProduct(null);
    setName(''); setPrice(''); setCostPrice(''); setQty(''); setMinQty('5');
    setBarcode(''); setCategoryId(''); setSupplier(''); setCompanyName('');
  };

  const openAddModal = () => {
    cancelEdit();
    document.getElementById('product-form-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  const openEditModal = (p: any) => {
    setEditingProduct(p);
    setName(p.name || ''); setPrice(p.price || ''); setCostPrice(p.costPrice || ''); 
    setQty(p.qty || ''); setMinQty(p.minQty || '5'); setBarcode(p.barcode || ''); 
    setCategoryId(p.category || ''); setSupplier(p.supplier || ''); setCompanyName(p.companyName || '');
    setTimeout(() => {
      document.getElementById('product-form-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      document.getElementById('costPriceInput')?.focus();
    }, 50);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    if (!name || !price || (!qty && !editingProduct)) return toast.error(t('enter_basic_fields'));
    
    setIsSaving(true);
    const pData = {
      name, price: Number(price), costPrice: Number(costPrice) || 0,
      qty: Number(qty) || 0, minQty: Number(minQty) || 5, barcode,
      category: categoryId, supplier, companyName
    };

    try {
      if (editingProduct) {
        await api.updateProduct(editingProduct.id, { ...pData, qty: editingProduct.qty });
        toast.success(isRtlValue ? 'تم تعديل السلعة بنجاح' : 'Product updated successfully');
      } else {
        await api.addProduct(pData);
        toast.success(isRtlValue ? 'تمت إضافة السلعة بنجاح' : 'Product added successfully');
      }
      cancelEdit();
    } finally {
      setIsSaving(false);
    }
  };

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleImportExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws);
        
        let importedCount = 0;
        let skippedCount = 0;
        const currentProducts = products || [];

        for (const row of data as any[]) {
          const rowName = row['Name'] || row['اسم المنتج'] || row['name'] || row['Nom'] || row['nom'] || '';
          const rowBarcode = row['Barcode'] || row['الباركود'] || row['barcode'] || row['Code Barre'] || row['code'] || '';
          const rowQty = row['Qty'] || row['الكمية'] || row['qty'] || row['Quantité'] || row['quantite'] || 0;
          const rowPrice = row['Price'] || row['السعر'] || row['price'] || row['Prix'] || row['prix'] || 0;
          const rowCostPrice = row['Cost Price'] || row['سعر الشراء'] || row['costPrice'] || row['Prix d\'achat'] || row['cost'] || 0;

          if (!rowName) continue;

          const existing = currentProducts.find((p: any) => 
            p.name.toLowerCase() === String(rowName).toLowerCase() || 
            (rowBarcode && p.barcode === String(rowBarcode))
          );

          if (existing) {
            skippedCount++;
            continue; 
          }

            const pData = {
              name: String(rowName),
              barcode: String(rowBarcode),
              qty: Number(rowQty) || 0,
              price: Number(rowPrice) || 0,
              costPrice: Number(rowCostPrice) || 0,
              minQty: 5,
              category: '',
              supplier: '',
              companyName: ''
            };

          await api.addProduct(pData);
          importedCount++;
        }

        toast.success(isRtlValue ? `تم استيراد ${importedCount} منتج وتخطي ${skippedCount} مكرر` : `${importedCount} produits importés, ${skippedCount} ignorés`);
      } catch (error) {
        console.error('Excel import error:', error);
        toast.error(isRtlValue ? 'خطأ في قراءة الملف' : 'Erreur de lecture du fichier');
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsBinaryString(file);
  };

  const handleExportExcel = () => {
    const wsData = filteredProducts.map(p => {
      const cat = categories.find((c:any) => c.id === p.category);
      return {
        [isRtlValue ? 'اسم المنتج' : 'Product Name']: p.name,
        [isRtlValue ? 'الباركود' : 'Barcode']: p.barcode || '',
        [isRtlValue ? 'التصنيف' : 'Category']: cat ? cat.name : (isRtlValue ? 'بدون تصنيف' : 'Uncategorized'),
        [isRtlValue ? 'الشركة' : 'Company']: p.companyName || '',
        [isRtlValue ? 'المورد' : 'Supplier']: p.supplier || '',
        [isRtlValue ? 'الكمية' : 'Quantity']: p.qty,
        [isRtlValue ? 'الكمية التنبيهية' : 'Min Qty']: p.minQty,
        [isRtlValue ? 'سعر الشراء' : 'Cost Price']: p.costPrice,
        [isRtlValue ? 'سعر البيع' : 'Sale Price']: p.price,
      };
    });

    const ws = XLSX.utils.json_to_sheet(wsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Stock");
    XLSX.writeFile(wb, `Stock_Report_${new Date().toISOString().slice(0,10)}.xlsx`);
  };

  const handleDeleteProduct = (id: string) => {
    setProductToDelete(id);
  };

  const confirmDeleteProduct = async () => {
    if (!productToDelete) return;
    await api.deleteProduct(productToDelete);
    setProductToDelete(null);
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName) return;
    await api.addCategory(newCategoryName);
    toast.success(isRtlValue ? 'تمت إضافة التصنيف بنجاح' : 'Category added successfully');
    setNewCategoryName('');
  };

  const handleDeleteCategory = async (id: string) => {
    if (confirm(t('confirm_delete_category'))) {
      await api.deleteCategory(id);
    }
  };
  const handleSetupDefaults = async () => {
    const defaults = ["ALTERNATEUR", "POMPE IMMERGEE", "ACCESSORIES POMPE IMMERGEE", "BALLON", "Peinture (الصباغة)", "Visserie (الفيس و البراغي)", "Outillage (الأدوات)", "Électricité (الكهرباء)", "Plomberie (الترصيص / الما)", "Matériaux (مواد البناء)", "Quincaillerie (خردوات متنوعة)", "PVC", "ELCTRO POMPE"];
    setAppData((prev: AppData) => {
      const existingCats = prev.categories || [];
      const newCats = defaults.filter(name => !existingCats.find((c:any) => c.name === name)).map((name, i) => ({
        id: Date.now().toString() + i + Math.random().toString(36).slice(2, 6),
        name
      }));
      return { ...prev, categories: [...existingCats, ...newCats] };
    });
  };


  const StatCard = ({ icon: Icon, title, value, colorClass }: any) => (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center gap-4 shadow-sm hover:shadow-md transition-shadow">
      <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center", colorClass)}>
        <Icon className="w-6 h-6" />
      </div>
      <div>
        <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mb-1">{title}</p>
        <h3 className="text-2xl font-black text-slate-900">{value}</h3>
      </div>
    </div>
  );

  return (
    <div className="p-6 max-w-[1400px] mx-auto animate-fade-in space-y-6" dir={isRtlValue ? 'rtl' : 'ltr'}>
      
      {/* Header & Stats */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 flex items-center gap-2">
            <Package className="w-7 h-7 text-primary" />{t('products_and_inventory')}</h1>
          <p className="text-slate-500 text-sm mt-1">{t('products_management_desc')}</p>
        </div>
        <div className="flex items-center gap-3">
          <input type="file" ref={fileInputRef} onChange={handleImportExcel} accept=".xlsx, .xls, .csv" className="hidden" />
          <button 
            onClick={handleExportExcel} 
            className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 transition-all font-bold text-sm shadow-sm hover:shadow-md group"
          >
            <Download className="w-5 h-5 text-emerald-600 group-hover:scale-110 transition-transform" />{isRtlValue ? 'تصدير Excel' : 'Export Excel'}
          </button>
          <button 
            onClick={() => fileInputRef.current?.click()} 
            className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-white border border-slate-200 text-slate-900 hover:bg-slate-50 hover:border-slate-300 transition-all font-bold text-sm shadow-sm hover:shadow-md group"
          >
            <Upload className="w-5 h-5 text-slate-500 group-hover:scale-110 transition-transform" />{isRtlValue ? 'استيراد Excel' : 'Import Excel'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Boxes} title={t('total_products_label')} value={totalProducts} colorClass="bg-emerald-500/10 text-emerald-500" />
        <StatCard icon={DollarSign} title={t('stock_value_label')} value={<span dir="ltr">{formatNumber(totalValue)} {t('mad')}</span>} colorClass="bg-green-500/10 text-green-500" />
        <StatCard icon={AlertTriangle} title={t('products_low_stock')} value={lowStockCount} colorClass="bg-amber-500/10 text-amber-500" />
        <StatCard icon={X} title={t('products_out_of_stock')} value={outOfStockCount} colorClass="bg-red-500/10 text-red-500" />
      </div>

      {/* Price Errors Banner */}
      {(() => {
        const priceErrorsCount = products.filter(p => {
          const c = Number(p.costPrice) || 0;
          const pr = Number(p.price) || 0;
          return c <= 0 || pr <= 0 || c > pr;
        }).length;
        if (priceErrorsCount === 0 && filterStockStatus === 'priceError') {
          return (
            <div className="bg-emerald-50 border-2 border-emerald-400 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
                  <CheckCircle size={28} />
                </div>
                <div>
                  <h4 className="text-base font-black text-emerald-900">
                    {isRtlValue ? "ممتاز! تم تصحيح جميع أسعار المنتجات بنجاح، ولم يعد هناك أي منتج بسعر 0 أو سعر شراء أكبر من سعر البيع." : "Excellent ! Tous les prix ont été corrigés avec succès."}
                  </h4>
                  <p className="text-xs text-emerald-700 font-bold mt-0.5">
                    {isRtlValue ? "أصبحت الإحصائيات الآن دقيقة وخالية من الأخطاء أو الأرباح السلبية بسبب أسعار الشراء والبيع." : "Les statistiques sont désormais exactes et complètes."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { setFilterStockStatus('all'); if (onClearInitialFilter) onClearInitialFilter(); }}
                className="px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-black shadow hover:bg-emerald-700 transition-all shrink-0 cursor-pointer"
              >
                {isRtlValue ? "العودة לעرض جميع المخزون" : "Afficher tout le stock"}
              </button>
            </div>
          );
        }
        if (priceErrorsCount > 0) {
          return (
            <div className="bg-rose-50 border-2 border-rose-400 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4 animate-pulse mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500 text-white flex items-center justify-center shrink-0">
                  <AlertTriangle size={24} />
                </div>
                <div>
                  <h4 className="text-sm font-black text-rose-900">
                    {isRtlValue ? `تنبيه: يوجد (${priceErrorsCount}) منتجات بها سعر الشراء أكبر من سعر البيع أو أحد الأسعار يساوي 0!` : `Alerte: (${priceErrorsCount}) produits avec un prix d'achat supérieur au prix de vente ou égal à 0!`}
                  </h4>
                  <p className="text-xs text-rose-700 font-bold mt-0.5">
                    {isRtlValue ? "انقر على أي منتج من القائمة أدناه للتوجه مباشرة إلى خانة تعديل السعر وتصحيحه. عند الحفظ ينقص هذا العدد تلقائياً." : "Cliquez sur un produit pour corriger son prix d'achat ou de vente."}
                  </p>
                </div>
              </div>
              {filterStockStatus !== 'priceError' ? (
                <button
                  type="button"
                  onClick={() => setFilterStockStatus('priceError')}
                  className="px-4 py-2.5 bg-rose-600 text-white rounded-xl text-xs font-black shadow hover:bg-rose-700 transition-all shrink-0 cursor-pointer"
                >
                  {isRtlValue ? "عرض المنتجات التي بها خطأ فقط" : "Afficher seulement les erreurs"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => { setFilterStockStatus('all'); if (onClearInitialFilter) onClearInitialFilter(); }}
                  className="px-4 py-2 bg-white text-rose-600 border border-rose-300 rounded-xl text-xs font-black shadow hover:bg-rose-50 transition-all shrink-0 cursor-pointer"
                >
                  {isRtlValue ? "عرض كل المنتجات" : "Afficher tout"}
                </button>
              )}
            </div>
          );
        }
        return null;
      })()}

      {/* Unified Add/Edit Product & Category Panel */}
      <div id="product-form-section" className="w-full bg-white flex flex-col lg:flex-row overflow-hidden rounded-3xl shadow-sm border border-slate-200 mb-6" dir={isRtlValue ? 'rtl' : 'ltr'}>
        {/* LEFT SIDE: Add Product */}
        <div className="w-full lg:w-2/3 p-6 lg:p-8 border-b lg:border-b-0 lg:border-r border-slate-200">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-sm font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
              <Plus className="w-4 h-4 text-indigo-600" />
              {editingProduct ? t('edit_product_title') : t('add_product_title')}
            </h3>
            {editingProduct && (
              <button type="button" onClick={cancelEdit} className="px-3 py-1 bg-rose-50 text-rose-600 rounded-lg text-xs font-bold hover:bg-rose-100 transition-colors">
                {isRtlValue ? 'إلغاء التعديل' : 'Annuler'}
              </button>
            )}
          </div>
          
          <form onSubmit={handleSaveProduct} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('product_name_label')}</label>
                <input required type="text" placeholder={t('product_name_label').replace(' *','')} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white outline-none transition-all font-medium text-slate-700" value={name} onChange={e => setName(e.target.value)} />
              </div>
              
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('category')}</label>
                <select className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white outline-none transition-all cursor-pointer font-medium text-slate-700" value={categoryId} onChange={e => setCategoryId(e.target.value)}>
                  <option value="">{t('no_category')}</option>
                  {categories.map((c:any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              
              <div className="space-y-1.5 col-span-1 md:col-span-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{isRtlValue ? 'اسم الشركة (اختياري)' : 'Company (Optional)'}</label>
                <input type="text" placeholder={isRtlValue ? 'اسم الشركة' : 'Company Name'} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white outline-none transition-all font-medium text-slate-700" value={companyName} onChange={e => setCompanyName(e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 items-end">
              <div className="space-y-1.5 col-span-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('barcode_label')}</label>
                <input type="text" placeholder={t('barcode_label')} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white outline-none transition-all font-medium text-slate-700" value={barcode} onChange={e => setBarcode(e.target.value)} />
              </div>

              <div className="space-y-1.5 col-span-2 relative">
                <div className="flex items-center justify-between px-1 mb-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('supplier')}</label>
                  <button type="button" onClick={() => { setShowAddSupplierInlineModal(true); setNewSupplierName(''); }} className="text-indigo-600 px-1 rounded text-[10px] font-black uppercase tracking-widest hover:text-indigo-800 transition-colors">+ {t('new_btn')}</button>
                </div>
                <select className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white outline-none transition-all cursor-pointer font-medium text-slate-700" value={supplier} onChange={e => setSupplier(e.target.value)}>
                  <option value="">{t('supplier_select')}</option>
                  {suppliers.map((s:any) => <option key={s.id} value={s.name}>{s.name}</option>)}
                </select>
              </div>

              <div className="space-y-1.5 col-span-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('quantity_label')}</label>
                <input required type="number" step="any" min="0" placeholder={t('quantity')} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-2.5 text-sm focus:border-indigo-500 focus:bg-white outline-none transition-all font-medium text-slate-700 text-center" value={qty} onChange={e => setQty(e.target.value)} disabled={!!editingProduct} />
              </div>

              <div className="space-y-1.5 col-span-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('alert_label')}</label>
                <input required type="number" step="any" min="0" placeholder="5" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-2.5 text-sm focus:border-indigo-500 focus:bg-white outline-none transition-all font-medium text-slate-700 text-center" value={minQty} onChange={e => setMinQty(e.target.value)} />
              </div>

              <div className="space-y-1.5 col-span-3">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('purchase_price_label')}</label>
                <input id="costPriceInput" type="number" step="0.01" min="0" placeholder={t('purchase_price')} className={cn("w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white outline-none transition-all font-medium text-slate-700", (Number(costPrice) || 0) > (Number(price) || 0) && (Number(price) || 0) > 0 && "border-rose-400 bg-rose-50/60 text-rose-900 font-bold")} value={costPrice} onChange={e => setCostPrice(e.target.value)} />
              </div>

              <div className="space-y-1.5 col-span-3">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('sale_price_label')}</label>
                <input required type="number" step="0.01" min="0" placeholder={t('sale_price')} className={cn("w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white outline-none transition-all font-medium text-slate-700", (Number(costPrice) || 0) > (Number(price) || 0) && (Number(price) || 0) > 0 && "border-rose-400 bg-rose-50/60 text-rose-900 font-bold")} value={price} onChange={e => setPrice(e.target.value)} />
              </div>

              {(Number(costPrice) || 0) > (Number(price) || 0) && (Number(price) || 0) > 0 && (
                <div className="col-span-1 md:col-span-2 lg:col-span-6 bg-rose-50 border border-rose-300 rounded-xl p-3.5 flex items-center gap-2 text-rose-800 text-xs font-bold animate-pulse">
                  <AlertTriangle className="w-5 h-5 shrink-0 text-rose-600" />
                  <span>{isRtlValue ? 'تنبيه: سعر الشراء حالياً أكبر من سعر البيع! يرجى تصحيح السعر حتى لا تظهر أرباح سلبية في التقارير.' : 'Attention: Prix d\'achat supérieur au prix de vente! Veuillez corriger pour éviter un bénéfice négatif.'}</span>
                </div>
              )}
            </div>

            <div className="pt-4">
              <button disabled={isSaving} type="submit" className={`w-full py-3 rounded-xl font-bold text-xs uppercase tracking-widest transition-all text-white ${isSaving ? 'bg-slate-400 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700 shadow-sm shadow-indigo-600/20'}`}>
                {isSaving ? '...' : t('save_product')}
              </button>
            </div>
          </form>
        </div>

        {/* RIGHT SIDE: Add Category */}
        <div className="w-full lg:w-1/3 bg-slate-50/50 p-6 lg:p-8 flex flex-col">
          <h3 className="text-sm font-black text-slate-500 uppercase tracking-widest flex items-center gap-2 mb-6">
            <Package className="w-4 h-4 text-indigo-600" />
            {t('add_category_title')}
          </h3>
          
          <form onSubmit={handleAddCategory} className="space-y-4 flex-shrink-0">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('category_name_label')}</label>
              <input required type="text" placeholder={t('category_name_label').replace(' *','')} className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white outline-none transition-all font-medium text-slate-700 shadow-sm" value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)} />
            </div>
            
            <button type="submit" className="w-full py-3 bg-white border border-slate-200 text-slate-900 rounded-xl font-black uppercase text-xs tracking-widest hover:border-indigo-500 hover:text-indigo-600 transition-all shadow-sm">
              {t('save_category')}
            </button>
          </form>

          <div className="mt-8 flex-1 flex flex-col min-h-[150px]">
            <div className="flex items-center justify-between mb-4 shrink-0">
              <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('categories_title')}</h4>
              <button type="button" onClick={handleSetupDefaults} className="text-[10px] font-black text-indigo-600 uppercase tracking-widest flex items-center gap-1 hover:text-indigo-800 transition-colors">
                <Plus className="w-3 h-3" /> {t('setup_defaults')}
              </button>
            </div>
            
            <div className="flex flex-wrap gap-2 overflow-y-auto custom-scrollbar content-start">
              {categories.length === 0 ? (
                <p className="text-slate-400 text-sm font-medium w-full text-center py-4">{t('no_categories')}</p>
              ) : categories.map((c: any) => (
                <div key={c.id} className="group relative flex items-center justify-center px-3 py-1.5 bg-white border border-slate-200 rounded-xl hover:border-indigo-500 hover:shadow-sm transition-all cursor-default select-none">
                  <span className="text-[10px] font-black text-slate-700 uppercase tracking-wider">{c.name}</span>
                  <button onClick={(e) => { e.stopPropagation(); handleDeleteCategory(c.id); }} className="absolute -top-1.5 -right-1.5 p-0.5 bg-white border border-slate-200 text-red-500 hover:bg-red-50 hover:border-red-200 rounded-full opacity-0 group-hover:opacity-100 transition-all shadow-sm">
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Filters and Search */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row gap-4 items-center justify-between shadow-sm">
        <div className="relative w-full md:max-w-md">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
          <input 
            type="text" 
            placeholder={t('search_product')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-4 pr-12 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:border-primary outline-none font-medium"
          />
        </div>
        
        <div className="flex items-center gap-3 w-full md:w-auto">
          <select 
            value={filterCategoryId}
            onChange={(e) => setFilterCategoryId(e.target.value)}
            className="px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none cursor-pointer font-bold"
          >
            <option value="">{t('all_categories')}</option>
            <option value="none">{t('no_category')}</option>
            {categories.map((c: any) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          
          <select 
            value={filterStockStatus}
            onChange={(e) => setFilterStockStatus(e.target.value as any)}
            className="px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none cursor-pointer font-bold"
          >
            <option value="all">{t('all_statuses')}</option>
            <option value="inStock">{t('status_available')}</option>
            <option value="lowStock">{t('status_low_stock')}</option>
            <option value="outOfStock">{t('status_out_of_stock')}</option>
            <option value="priceError">{isRtlValue ? 'أخطاء الأسعار (الشراء > البيع أو = 0)' : 'Erreurs de prix (Achat > Vente ou = 0)'}</option>
          </select>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead className="bg-slate-50/50 border-b border-slate-200">
              <tr>
                <th onClick={() => handleSort('name')} className="p-4 text-xs font-black text-slate-500 uppercase tracking-widest cursor-pointer hover:text-slate-900 transition-colors select-none">
                  <div className="flex items-center gap-2">{t('product_label')} {sortConfig?.key === 'name' && <ArrowUpDown className="w-3 h-3" />}</div>
                </th>
                <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-widest">{t('category_supplier_label')}</th>
                <th onClick={() => handleSort('qty')} className="p-4 text-xs font-black text-slate-500 uppercase tracking-widest cursor-pointer hover:text-slate-900 transition-colors select-none">
                  <div className="flex items-center gap-2">{t('quantity')} {sortConfig?.key === 'qty' && <ArrowUpDown className="w-3 h-3" />}</div>
                </th>
                {true && (
                  <th onClick={() => handleSort('costPrice')} className="p-4 text-xs font-black text-slate-500 uppercase tracking-widest cursor-pointer hover:text-slate-900 transition-colors select-none">
                  <div className="flex items-center gap-2">{t('purchase_price')} {sortConfig?.key === 'costPrice' && <ArrowUpDown className="w-3 h-3" />}</div>
                </th>
              )}
                <th onClick={() => handleSort('price')} className="p-4 text-xs font-black text-slate-500 uppercase tracking-widest cursor-pointer hover:text-slate-900 transition-colors select-none">
                  <div className="flex items-center gap-2">{t('sale_price')} {sortConfig?.key === 'price' && <ArrowUpDown className="w-3 h-3" />}</div>
                </th>
                <th className="p-4 text-xs font-black text-slate-500 uppercase tracking-widest text-left">{t('actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">
                    <div className="flex flex-col items-center gap-3">
                      <Archive className="w-12 h-12 opacity-20" />
                      <p className="font-bold text-lg">{t('no_products_found').split('.')[0]}</p>
                      <p className="text-sm">{t('no_products_found')}</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredProducts.slice(0, 100).map((p: any) => {
                  const cat = categories.find((c:any) => c.id === p.category);
                  const isLow = p.qty <= (p.minQty || 5) && p.qty > 0;
                  const isOut = p.qty <= 0;
                  return (
                    <tr key={p.id} onClick={() => openEditModal(p)} className="hover:bg-indigo-50/50 transition-colors cursor-pointer group/row">
                      <td className="p-4">
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900">{p.name}</span>
                          {p.companyName && <span className="text-[10px] text-indigo-500 font-bold">{p.companyName}</span>}
                          {p.barcode && <span className="text-[10px] text-slate-500 font-mono tracking-wider">{p.barcode}</span>}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-col gap-1">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-slate-50 border border-slate-200 text-slate-500 w-fit">
                            {cat ? cat.name : t('no_category')}
                          </span>
                          {p.supplier && <span className="text-[10px] text-primary/80 font-medium">{p.supplier}</span>}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <span className={cn(
                            "inline-flex items-center justify-center min-w-[2.5rem] h-6 rounded-lg text-xs font-black shadow-sm border",
                            isOut ? "bg-red-500/10 text-red-500 border-red-500/20" : 
                            isLow ? "bg-amber-500/10 text-amber-500 border-amber-500/20" : 
                            "bg-green-500/10 text-green-500 border-green-500/20"
                          )}>
                            {p.qty}
                          </span>
                        </div>
                      </td>
                      {true && (
                        <td className="p-4 font-bold text-slate-500 text-sm">
                          <span className={cn((Number(p.costPrice) || 0) <= 0 || (Number(p.costPrice) || 0) > (Number(p.price) || 0) ? "text-rose-600 font-black bg-rose-50 px-2 py-1 rounded-lg border border-rose-200 inline-flex items-center gap-1" : "")} dir="ltr">
                            {((Number(p.costPrice) || 0) <= 0 || (Number(p.costPrice) || 0) > (Number(p.price) || 0)) && <AlertTriangle className="w-3.5 h-3.5 inline text-rose-500 shrink-0" />}
                            {formatNumber(p.costPrice || 0)} {t('mad')}
                          </span>
                        </td>
                      )}
                      <td className="p-4 font-black text-slate-900 text-sm">
                        <span className={cn((Number(p.price) || 0) <= 0 || (Number(p.costPrice) || 0) > (Number(p.price) || 0) ? "text-rose-600 font-black bg-rose-50 px-2 py-1 rounded-lg border border-rose-200 inline-flex items-center gap-1" : "")} dir="ltr">
                          {((Number(p.price) || 0) <= 0 || (Number(p.costPrice) || 0) > (Number(p.price) || 0)) && <AlertTriangle className="w-3.5 h-3.5 inline text-rose-500 shrink-0" />}
                          {formatNumber(p.price || 0)} {t('mad')}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center justify-end gap-2">
                          <button type="button" onClick={(e) => { e.stopPropagation(); setHistoryModalProduct(p); }} className="p-2 hover:bg-emerald-500/10 text-emerald-500 rounded-lg transition-colors group relative">
                            <History className="w-4 h-4" />
                            <span className="absolute -top-8 left-1/2 -translate-x-1/2 bg-text-main text-bg-base text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">{isRtlValue ? 'السجل' : 'Historique'}</span>
                          </button>
                          <button type="button" onClick={(e) => { e.stopPropagation(); setAdjustModal(p); }} className="p-2 hover:bg-emerald-500/10 text-emerald-500 rounded-lg transition-colors group relative">
                            <ArrowUpDown className="w-4 h-4" />
                            <span className="absolute -top-8 left-1/2 -translate-x-1/2 bg-text-main text-bg-base text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">{t('adjust_stock')}</span>
                          </button>
                          <button type="button" onClick={(e) => { e.stopPropagation(); openEditModal(p); }} className="p-2 hover:bg-primary/10 text-primary rounded-lg transition-colors">
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={(e) => { e.stopPropagation(); handleDeleteProduct(p.id); }} className="p-2 hover:bg-red-500/10 text-red-500 rounded-lg transition-colors">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>



        {/* Add Supplier Modal */}
        {showAddSupplierInlineModal && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              onClick={() => setShowAddSupplierInlineModal(false)} 
              className="absolute inset-0 bg-black/60 backdrop-blur-sm" 
            />
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }} 
              animate={{ scale: 1, opacity: 1, y: 0 }} 
              exit={{ scale: 0.95, opacity: 0, y: 20 }} 
              className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden p-6 border border-slate-200" 
              dir={isRtlValue ? 'rtl' : 'ltr'}
            >
              <h3 className="text-sm font-black text-slate-500 uppercase tracking-widest flex items-center gap-2 mb-6">
                <Store className="w-5 h-5 text-indigo-600" />
                {t('add_supplier_title')}
              </h3>
              
              <form onSubmit={async (e) => {
                e.preventDefault();
                if (newSupplierName && newSupplierName.trim()) {
                  await api.addSupplier(newSupplierName.trim());
                  setSupplier(newSupplierName.trim());
                  setShowAddSupplierInlineModal(false);
                  setNewSupplierName('');
                  toast.success(isRtlValue ? 'تمت إضافة المورد بنجاح' : 'Supplier added successfully');
                }
              }} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    {t('supplier_name_label').replace(' *','').replace(' *','')}
                  </label>
                  <input 
                    required 
                    type="text" 
                    placeholder={t('enter_supplier_name')} 
                    className="w-full bg-slate-50/50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:border-indigo-500 focus:bg-white outline-none transition-all font-medium text-slate-700" 
                    value={newSupplierName} 
                    onChange={e => setNewSupplierName(e.target.value)} 
                  />
                </div>
                
                <div className="flex gap-3 pt-2">
                  <button 
                    type="button" 
                    onClick={() => setShowAddSupplierInlineModal(false)} 
                    className="flex-1 py-3.5 bg-slate-50 border border-slate-200 text-slate-500 rounded-xl font-black uppercase tracking-widest hover:border-text-secondary/30 transition-all text-xs"
                  >
                    {t('cancel')}
                  </button>
                  <button 
                    type="submit" 
                    className="flex-1 py-3.5 bg-indigo-600 text-white rounded-xl font-black uppercase tracking-widest hover:bg-indigo-700 transition-all text-xs shadow-md shadow-indigo-200"
                  >
                    {t('save')}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* Stock Adjustment Modal */}
        {adjustModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setAdjustModal(null)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }} className="relative w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden" dir={isRtlValue ? 'rtl' : 'ltr'}>
              <div className="p-6 border-b border-slate-200 bg-slate-50/30">
                <h3 className="text-xl font-black text-slate-900">{t('adjust_stock_title')}</h3>
                <p className="text-sm text-slate-500 mt-1 font-medium">{adjustModal.name}</p>
              </div>
              <form onSubmit={async (e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const qty = Number(formData.get('qty'));
                const type = formData.get('type');
                const reason = formData.get('reason');
                if (qty > 0) {
                  await api.adjustStock(adjustModal.id, { type, quantity: qty, reason });
                  setAdjustModal(null);
                }
              }} className="p-6 space-y-5">
                <div className="flex flex-wrap gap-2 p-1 bg-slate-50 rounded-xl border border-slate-200">
                  <label className="flex-1 min-w-[45%] cursor-pointer">
                    <input type="radio" name="type" value="in" defaultChecked className="peer sr-only" />
                    <div className="py-2.5 text-center rounded-lg text-sm font-bold text-slate-500 peer-checked:bg-green-500 peer-checked:text-white transition-all peer-checked:shadow-md">
                      {t('add_quantity')}
                    </div>
                  </label>
                  <label className="flex-1 min-w-[45%] cursor-pointer">
                    <input type="radio" name="type" value="out" className="peer sr-only" />
                    <div className="py-2.5 text-center rounded-lg text-sm font-bold text-slate-500 peer-checked:bg-slate-800 peer-checked:text-white transition-all peer-checked:shadow-md">
                      {t('withdraw_quantity')}
                    </div>
                  </label>
                  <label className="flex-1 min-w-[45%] cursor-pointer">
                    <input type="radio" name="type" value="damaged" className="peer sr-only" />
                    <div className="py-2.5 text-center rounded-lg text-sm font-bold text-slate-500 peer-checked:bg-red-500 peer-checked:text-white transition-all peer-checked:shadow-md">
                      {isRtlValue ? 'تالف' : 'Endommagé'}
                    </div>
                  </label>
                  <label className="flex-1 min-w-[45%] cursor-pointer">
                    <input type="radio" name="type" value="return" className="peer sr-only" />
                    <div className="py-2.5 text-center rounded-lg text-sm font-bold text-slate-500 peer-checked:bg-amber-500 peer-checked:text-white transition-all peer-checked:shadow-md">
                      {isRtlValue ? 'إرجاع للمورد' : 'Retour Frs'}
                    </div>
                  </label>
                </div>
                
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block mb-2">{t('quantity')}</label>
                  <input name="qty" required type="number" step="any" min="0" placeholder="1" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xl font-black text-center focus:border-primary outline-none transition-all" />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block mb-2">{isRtlValue ? 'السبب (اختياري)' : 'Raison'}</label>
                  <input name="reason" type="text" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-medium focus:border-primary outline-none transition-all" />
                </div>

                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => setAdjustModal(null)} className="flex-1 py-3 bg-slate-50 border border-slate-200 text-slate-500 rounded-xl font-bold uppercase tracking-widest hover:bg-border-subtle transition-all">{t('cancel')}</button>
                  <button type="submit" className="flex-1 py-3 bg-primary text-white rounded-xl font-bold uppercase tracking-widest shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all">{t('confirm_btn')}</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
        {/* Product History Modal */}
        {historyModalProduct && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setHistoryModalProduct(null)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }} className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden" dir={isRtlValue ? 'rtl' : 'ltr'}>
              <div className="p-6 border-b border-slate-200 bg-slate-50/30 flex justify-between items-center">
                <div>
                  <h3 className="text-xl font-black text-slate-900">{isRtlValue ? 'سجل المنتوج' : 'Historique du produit'}</h3>
                  <p className="text-sm text-slate-500 mt-1 font-medium">{historyModalProduct.name}</p>
                </div>
                <button onClick={() => setHistoryModalProduct(null)} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-all">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6 max-h-[60vh] overflow-y-auto">
                {(!historyModalProduct.history || historyModalProduct.history.length === 0) ? (
                  <div className="text-center py-10 text-slate-500">
                    <History className="w-12 h-12 mx-auto opacity-20 mb-3" />
                    <p className="font-bold">{isRtlValue ? 'لا يوجد سجل لهذا المنتوج' : 'Aucun historique pour ce produit'}</p>
                  </div>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-3 px-4 text-start font-black">{isRtlValue ? 'التاريخ' : 'Date'}</th>
                        <th className="py-3 px-4 text-start font-black">{isRtlValue ? 'العملية' : 'Opération'}</th>
                        <th className="py-3 px-4 text-start font-black">{isRtlValue ? 'الكمية' : 'Quantité'}</th>
                        <th className="py-3 px-4 text-start font-black">{isRtlValue ? 'الموظف' : 'Employé'}</th>
                        <th className="py-3 px-4 text-start font-black">{isRtlValue ? 'الزبون' : 'Client'}</th>
                        <th className="py-3 px-4 text-start font-black">{isRtlValue ? 'رقم الفاتورة' : 'N° Facture'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {historyModalProduct.history.map((record: any, idx: number) => (
                        <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50">
                          <td className="py-3 px-4 font-medium text-slate-700">{new Date(record.date).toLocaleString(isRtlValue ? 'ar-MA' : 'fr-FR')}</td>
                          <td className="py-3 px-4 font-bold">
                            <div className="flex flex-col gap-1">
                              {record.reason === 'sale' ? (
                                <span className="text-emerald-500 bg-emerald-500/10 px-2 py-1 rounded w-fit">{isRtlValue ? 'مبيع' : 'Vente'}</span>
                              ) : record.reason === 'return' ? (
                                <span className="text-amber-500 bg-amber-500/10 px-2 py-1 rounded w-fit">{isRtlValue ? 'إرجاع' : 'Retour'}</span>
                              ) : record.reason === 'restock' ? (
                                <span className="text-green-500 bg-green-500/10 px-2 py-1 rounded w-fit">{isRtlValue ? 'إضافة' : 'Ajout'}</span>
                              ) : (
                                <span className="text-slate-500 bg-slate-500/10 px-2 py-1 rounded w-fit">{isRtlValue ? 'تعديل' : 'Ajustement'}</span>
                              )}
                              {record.note && (
                                <span className="text-xs text-slate-400 font-normal">{record.note}</span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-black">
                            <span className={record.qtyChange > 0 ? "text-green-500" : record.qtyChange < 0 ? "text-red-500" : "text-slate-500"}>
                              {record.qtyChange > 0 ? '+' : ''}{record.qtyChange}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-700">{record.employeeName || '-'}</td>
                          <td className="py-3 px-4 font-medium text-slate-700">{record.clientName || '-'}</td>
                          <td className="py-3 px-4 font-medium text-slate-700">
                            {record.saleId ? <span dir="ltr" className="inline-block px-3 py-1 bg-slate-100/80 text-slate-700 font-mono text-xs font-bold tracking-widest rounded-lg text-center border border-slate-200/50 shadow-sm">{record.saleId}</span> : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </motion.div>
          </div>
        )}
      <AnimatePresence>
        {/* Delete Confirmation Modal */}
        {productToDelete && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setProductToDelete(null)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }} className="relative w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden" dir={isRtlValue ? 'rtl' : 'ltr'}>
              <div className="p-6 text-center">
                <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
                  <Trash2 className="w-8 h-8 text-red-500" />
                </div>
                <h3 className="text-xl font-black text-slate-900 mb-2">{t('confirm_delete_product')}</h3>
                <p className="text-sm text-slate-500 font-medium mb-6">{isRtlValue ? 'هل أنت متأكد من حذف هذه السلعة؟ لا يمكن التراجع عن هذا الإجراء.' : 'Êtes-vous sûr de vouloir supprimer ce produit ?'}</p>
                <div className="flex gap-3">
                  <button onClick={() => setProductToDelete(null)} className="flex-1 py-3 bg-slate-50 border border-slate-200 text-slate-600 rounded-xl font-bold hover:bg-slate-100 transition-all">{t('cancel')}</button>
                  <button onClick={confirmDeleteProduct} className="flex-1 py-3 bg-red-500 text-white rounded-xl font-bold hover:bg-red-600 transition-all shadow-lg shadow-red-500/30">{isRtlValue ? 'حذف' : 'Supprimer'}</button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
