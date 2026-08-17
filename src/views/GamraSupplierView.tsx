import { translations, Language } from '../i18n';
import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search, Archive, Plus, Edit2, Trash2, 
  Truck, X, DollarSign, Eye, ArrowUpDown, Printer, Receipt
} from 'lucide-react';
import { formatNumber, cn } from '../utils';
import { storage, AppData, TransactionRecord, Cheque } from '../storage';
import { toast } from 'react-hot-toast';



export default function GamraSupplierView({ permissions, appData, setAppData, language }: { permissions: any, appData: AppData, setAppData: any, language: string }) {
  const isRtlValue = language === 'ar';
  const t = (key: string) => (translations[language as Language] as any)?.[key] || key;

  const suppliers = appData.suppliers || [];
  const onRefresh = () => setAppData({ ...storage.getData() });

  const [searchQuery, setSearchQuery] = useState('');
  const [showAddSupplierModal, setShowAddSupplierModal] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<any>(null);
  const [supplierDetails, setSupplierDetails] = useState<any>(null);
  const [adjustDebtModal, setAdjustDebtModal] = useState<any>(null);
  const [deletingSupplierId, setDeletingSupplierId] = useState<string | null>(null);

  // Form States
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  
  // Stats
  const totalSuppliers = suppliers.length;
  const totalSupplierDebt = suppliers.reduce((sum, s) => sum + (s.debt || 0), 0);

  const supplierStatsMap = useMemo(() => {
    const map: Record<string, { enStockValue: number; venduValue: number }> = {};
    suppliers.forEach((s: any) => map[s.name] = { enStockValue: 0, venduValue: 0 });

    const productMap = new Map();
    (appData.products || []).forEach((p: any) => {
      productMap.set(p.id, p);
      if (p.supplier && map[p.supplier] && (p.qty || 0) > 0) {
        map[p.supplier].enStockValue += (p.costPrice || 0) * (p.qty || 0);
      }
    });

    (appData.sales || []).forEach((sale: any) => {
      const isReturn = sale.type === 'return';
      (sale.items || []).forEach((item: any) => {
        const product = productMap.get(item.productId);
        if (product && product.supplier && map[product.supplier]) {
          const itemValue = (item.costPrice || 0) * (item.qty || 0);
          map[product.supplier].venduValue += isReturn ? -itemValue : itemValue;
        }
      });
    });
    return map;
  }, [appData.products, appData.sales, suppliers]);
  const filteredSuppliers = useMemo(() => {
    return suppliers.filter(s => 
      s.name?.toLowerCase().includes(searchQuery.toLowerCase()) || 
      s.phone?.includes(searchQuery)
    );
  }, [suppliers, searchQuery]);

  const openAddModal = () => {
    setEditingSupplier(null);
    setName(''); setPhone(''); setEmail(''); setAddress(''); setNotes('');
    setShowAddSupplierModal(true);
  };

  const openEditModal = (s: any) => {
    setEditingSupplier(s);
    setName(s.name || ''); setPhone(s.phone || ''); setEmail(s.email || ''); 
    setAddress(s.address || ''); setNotes(s.notes || '');
    setShowAddSupplierModal(true);
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return toast.error(t('enter_supplier_name'));
    
    const sData = { name, phone, email, address, notes };
    const data = storage.getData();
    
    if (editingSupplier) {
      data.suppliers = data.suppliers.map((sup: any) => sup.id === editingSupplier.id ? { ...sup, ...sData } : sup);
    } else {
      data.suppliers = [...data.suppliers, { ...sData, id: Date.now().toString(), debt: 0, transactions: [], createdAt: new Date().toISOString() }];
    }
    storage.saveData(data);
    setShowAddSupplierModal(false);
    onRefresh();
  };

  const handleDeleteSupplier = async (id: string) => {
    setDeletingSupplierId(id);
  };

  const confirmDeleteSupplier = () => {
    if (!deletingSupplierId) return;
    const data = storage.getData();
    data.suppliers = data.suppliers.filter((s: any) => s.id !== deletingSupplierId);
    storage.saveData(data);
    setDeletingSupplierId(null);
    onRefresh();
  };

  const handleAdjustDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget as HTMLFormElement);
    const amount = Number(formData.get('amount'));
    const type = formData.get('type') as 'add' | 'pay';
    const note = formData.get('note') as string;
    const paymentMethod = formData.get('paymentMethod') as string || 'cash';
    const checkNumber = formData.get('checkNumber') as string;
    const checkOwner = formData.get('checkOwner') as string;
    const checkDueDate = formData.get('checkDueDate') as string;
    const checkBank = formData.get('checkBank') as string;

    if (!amount || amount <= 0) return;

    const data = storage.getData();
    const supplierIndex = data.suppliers.findIndex((s:any) => s.id === adjustDebtModal.id);
    if (supplierIndex === -1) return;

    const transaction: TransactionRecord = {
      id: Date.now().toString(),
      date: new Date().toISOString(),
      type: type === 'add' ? 'charge' : 'payment',
      amount,
      description: note,
      note,
      paymentMethod,
      checkNumber
    };

    if (type === 'add') {
      data.suppliers[supplierIndex].debt = Math.round(((Number(data.suppliers[supplierIndex].debt) || 0) + amount) * 100) / 100;
    } else {
      data.suppliers[supplierIndex].debt = Math.round(((Number(data.suppliers[supplierIndex].debt) || 0) - amount) * 100) / 100;
    }

    if (!data.suppliers[supplierIndex].transactions) {
      data.suppliers[supplierIndex].transactions = [];
    }
    data.suppliers[supplierIndex].transactions.unshift(transaction);

    if (paymentMethod === 'check' && type === 'pay') {
      const supplierName = data.suppliers[supplierIndex]?.name || "";
      if (!data.cheques) {
        data.cheques = [];
      }
      const chequeRecord: Cheque = {
        id: Math.random().toString(36).substr(2, 9),
        chequeNumber: checkNumber || "",
        amount: amount || 0,
        bankName: checkBank || "",
        dueDate: checkDueDate || new Date().toISOString().split("T")[0],
        status: "pending",
        createdAt: new Date().toISOString(),
        type: "outgoing",
        partyName: checkOwner || supplierName,
        clientName: supplierName
      };
      data.cheques.unshift(chequeRecord);
    }

    storage.saveData(data);
    setAdjustDebtModal(null);
    if (supplierDetails) {
        setSupplierDetails(data.suppliers[supplierIndex]);
    }
    onRefresh();
  };

  const handlePrintSupplierStatement = (supplier: any, formatType: 'a4' | 'ticket' = 'a4') => {
    if (!supplier) return;

    let html = '';
    const shopName = appData?.settings?.shopName || appData?.settings?.invoiceName || 'GAMRA Vétérinaire';

    if (formatType === 'ticket') {
      const txRowsTicket = (supplier.transactions || []).map((tx: any) => {
        const typeLabel = tx.type === 'charge'
          ? (isRtlValue ? 'إضافة دين' : 'Nouvelle Dette')
          : (isRtlValue ? 'دفع للمورد' : 'Paiement');
        const sign = tx.type === 'charge' ? '+' : '-';
        const dateShort = new Date(tx.date).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' });
        const amountStr = `<span dir="ltr">${sign}<span dir="ltr">${formatNumber(tx.amount)} DH</span></span>`;

        return `
          <tr style="border-bottom: 1px dotted #ccc;">
            <td style="padding: 5px 2px; font-size: 11px;">${dateShort}</td>
            <td style="padding: 5px 2px; font-size: 11px;">${typeLabel}${tx.note ? `<br/><small style="color:#64748b; font-size:9px;">${tx.note}</small>` : ''}</td>
            <td style="padding: 5px 2px; font-size: 11px; font-weight: bold; text-align: ${isRtlValue ? 'left' : 'right'};">${amountStr}</td>
          </tr>
        `;
      }).join('');

      html = `
        <html dir="${isRtlValue ? 'rtl' : 'ltr'}">
          <head>
            <title>${isRtlValue ? 'كشف حساب مورد (حراري)' : 'Relevé Ticket'} - ${supplier.name}</title>
            <style>
              @page { size: 80mm auto; margin: 0; }
              * { box-sizing: border-box; margin: 0; padding: 0; }
              body { font-family: monospace, 'Segoe UI', Tahoma, sans-serif; width: 68mm; max-width: 68mm; margin: 0 auto; padding: 10px 14px; color: #000; font-size: 11.5px; direction: ${isRtlValue ? 'rtl' : 'ltr'}; }
              .center { text-align: center; }
              .bold { font-weight: bold; }
              .divider { border-bottom: 1px dashed #000; margin: 8px 0; }
              table { width: 100%; border-collapse: collapse; margin-top: 8px; }
              th { border-bottom: 1px dashed #000; padding: 5px 4px; font-size: 11px; text-align: ${isRtlValue ? 'right' : 'left'}; }
            </style>
          </head>
          <body>
            <div class="center">
              <h2 style="margin: 0 0 4px 0; font-size: 16px; font-weight: 900;">${shopName}</h2>
              <div style="font-size: 12px; font-weight: bold; margin-bottom: 2px;">${isRtlValue ? 'كشف حساب المورد' : 'RELEVÉ FOURNISSEUR'}</div>
              <div style="font-size: 10px; color: #475569;">${new Date().toLocaleString('fr-FR')}</div>
            </div>
            <div class="divider"></div>
            <div style="font-size: 12px; line-height: 1.5;">
              <div>${isRtlValue ? 'المورد:' : 'Fournisseur:'} <span class="bold">${supplier.name}</span></div>
              ${supplier.phone ? `<div>${isRtlValue ? 'الهاتف:' : 'Tél:'} <span dir="ltr">${supplier.phone}</span></div>` : ''}
            </div>
            <div class="divider"></div>
            <div style="font-size: 13px; line-height: 1.6;">
              <div style="display: flex; justify-content: space-between; font-weight: 900; border-top: 1px solid #000; padding: 4px 4px 0 4px; margin-top: 4px;">
                <span>${isRtlValue ? 'الرصيد الحالي:' : 'Solde Actuel:'}</span>
                <span dir="ltr" style="padding-left: 10px;">${formatNumber(supplier.debt || 0)} DH</span>
              </div>
            </div>
            <div class="divider"></div>
            <div style="font-weight: bold; font-size: 11px; margin-bottom: 4px;">${isRtlValue ? 'سجل المعاملات:' : 'Détail Transactions:'}</div>
            <table>
              <thead>
                <tr>
                  <th style="width: 25%; font-size: 11px;">${isRtlValue ? 'التاريخ' : 'Date'}</th>
                  <th style="width: 43%; font-size: 11px;">${isRtlValue ? 'البيان' : 'Type'}</th>
                  <th style="width: 32%; font-size: 11px; text-align: ${isRtlValue ? 'left' : 'right'}; padding-left: 12px;">${isRtlValue ? 'المبلغ' : 'Montant'}</th>
                </tr>
              </thead>
              <tbody>
                ${txRowsTicket || `<tr><td colspan="3" class="center" style="padding: 12px;">${isRtlValue ? 'لا توجد معاملات' : 'Aucune transaction'}</td></tr>`}
              </tbody>
            </table>
            <div class="divider"></div>
            <div class="center" style="font-size: 10px; margin-top: 12px; color: #475569;">
              ${isRtlValue ? 'شكراً لتعاملكم معنا' : 'Merci de votre confiance'}
            </div>
          </body>
        </html>
      `;
    } else {
      const txRows = (supplier.transactions || []).map((tx: any) => {
        const typeLabel = tx.type === 'charge'
          ? (isRtlValue ? 'إضافة دين' : 'Nouvelle Dette')
          : (isRtlValue ? 'دفع للمورد' : 'Paiement');
        
        const amountStr = `<span dir="ltr">${tx.type === 'charge' ? '+' : '-'}<span dir="ltr">${formatNumber(tx.amount)} DH</span></span>`;
        const colorVal = tx.type === 'charge' ? '#ef4444' : '#22c55e';
        
        return `
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="padding: 10px; font-size: 12px; font-family: monospace;">${new Date(tx.date).toLocaleString('fr-FR')}</td>
            <td style="padding: 10px; font-size: 12px;">${typeLabel}</td>
            <td style="padding: 10px; font-size: 12px; font-weight: bold; color: ${colorVal};">${amountStr}</td>
            <td style="padding: 10px; font-size: 12px; color: #64748b;">${tx.description || tx.note || '—'} ${tx.paymentMethod === 'check' ? `(Chèque: ${tx.checkNumber || ''})` : ''}</td>
          </tr>
        `;
      }).join('');

      html = `
        <html dir="${isRtlValue ? 'rtl' : 'ltr'}">
          <head>
            <title>${isRtlValue ? 'كشف حساب المورد' : 'Relevé Fournisseur'} - ${supplier.name}</title>
            <style>
              @page { size: A4; margin: 12mm; }
              body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 40px; color: #1e293b; }
              .header { display: flex; justify-content: space-between; border-bottom: 2px solid #3b82f6; padding-bottom: 20px; margin-bottom: 30px; }
              .title { font-size: 24px; font-weight: 800; color: #1e3a8a; margin: 0; }
              .tx-table { width: 100%; border-collapse: collapse; margin-top: 20px; }
              .tx-table th { background: #1e3a8a; color: white; padding: 10px; text-align: ${isRtlValue ? 'right' : 'left'}; font-size: 12px; }
            </style>
          </head>
          <body>
            <div class="header">
              <div>
                <h1 class="title">${isRtlValue ? 'كشف حساب المورد' : 'RELEVÉ FOURNISSEUR'}</h1>
                <p>${isRtlValue ? 'المورد:' : 'Fournisseur:'} <strong>${supplier.name}</strong></p>
                <p>${isRtlValue ? 'الرصيد الحالي:' : 'Solde Actuel:'} <strong><span dir="ltr">${formatNumber(supplier.debt || 0)} DH</span></strong></p>
              </div>
              <div style="text-align: right;">
                <h2 style="margin: 0; font-size: 18px; color: #1e3a8a;">\ SYSTEM</h2>
                <div style="font-size: 11px; color: #64748b;">${new Date().toLocaleString('fr-FR')}</div>
              </div>
            </div>
            <table class="tx-table">
              <thead>
                <tr>
                  <th>${isRtlValue ? 'التاريخ والوقت' : 'Date & Heure'}</th>
                  <th>${isRtlValue ? 'نوع العملية' : 'Type'}</th>
                  <th>${isRtlValue ? 'المبلغ' : 'Montant'}</th>
                  <th>${isRtlValue ? 'ملاحظات' : 'Notes'}</th>
                </tr>
              </thead>
              <tbody>
                ${txRows || `<tr><td colspan="4" style="text-align:center; padding: 20px;">Aucune transaction</td></tr>`}
              </tbody>
            </table>
          </body>
        </html>
      `;
    }

    const win: any = window;
    if (win.electron && win.electron.printHtmlToPdf && formatType === 'a4') {
      const filename = `Fournisseur-${supplier.name.replace(/\s+/g, '_')}.pdf`;
      win.electron.printHtmlToPdf(html, filename).then((success: boolean) => {
        if (success) toast.success(isRtlValue ? 'تم حفظ الملف بنجاح!' : 'Fichier enregistré avec succès!');
      });
    } else {
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(html + '<script>window.onload=function(){window.print();setTimeout(function(){window.close();},500);}</script>');
        printWindow.document.close();
      }
    }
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
            <Truck className="w-7 h-7 text-primary" />{t('suppliers_management')}</h1>
          <p className="text-slate-500 text-sm mt-1">{t('suppliers_management_desc')}</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={openAddModal} className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary text-white hover:bg-primary/90 transition-all font-bold shadow-lg shadow-primary/20">
            <Plus className="w-4 h-4" />{t('add_supplier')}</button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <StatCard icon={Truck} title={t('total_suppliers_label')} value={totalSuppliers} colorClass="bg-emerald-500/10 text-emerald-500" />
        <StatCard icon={DollarSign} title={t('total_suppliers_debt_label')} value={true ? <span dir="ltr">{formatNumber(totalSupplierDebt)} {t('mad')}</span> : '***'} colorClass="bg-red-500/10 text-red-500" />
      </div>

      {/* Filters and Search */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row gap-4 items-center justify-between shadow-sm">
        <div className="relative w-full md:max-w-md">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
          <input 
            type="text" 
            placeholder={t('search_supplier')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-4 pr-12 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:border-primary outline-none font-medium"
          />
        </div>
      </div>

      {/* Suppliers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {filteredSuppliers.length === 0 ? (
          <div className="col-span-full bg-white border border-slate-200 rounded-2xl p-12 text-center flex flex-col items-center gap-3">
            <Archive className="w-16 h-16 opacity-20 text-slate-500" />
            <p className="font-bold text-xl text-slate-700">{t('no_suppliers_found').split('.')[0]}</p>
            <p className="text-slate-500">{t('no_suppliers_found')}</p>
          </div>
        ) : (
          filteredSuppliers.map((s: any) => {
            const stats = supplierStatsMap[s.name] || { enStockValue: 0, venduValue: 0 };
            return (
              <div key={s.id} className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm hover:shadow-xl hover:shadow-primary/5 transition-all flex flex-col h-full relative group">
                {/* Delete button (top right, visible on hover) */}
                <button onClick={() => handleDeleteSupplier(s.id)} className="absolute top-4 right-4 p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl opacity-0 group-hover:opacity-100 transition-all z-10">
                  <Trash2 className="w-4 h-4" />
                </button>

                {/* Edit button (top right, visible on hover) */}
                <button onClick={() => openEditModal(s)} className="absolute top-4 right-12 p-2 text-slate-300 hover:text-emerald-500 hover:bg-emerald-50 rounded-xl opacity-0 group-hover:opacity-100 transition-all z-10">
                  <Edit2 className="w-4 h-4" />
                </button>

                {/* Header: Name and Debt Pill */}
                <div className="flex items-start justify-between mb-2 pr-16">
                  <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight truncate">{s.name}</h3>
                  <span className={cn("px-3 py-1 rounded-lg text-sm font-black whitespace-nowrap", (s.debt || 0) > 0 ? "bg-red-50 text-red-500" : (s.debt || 0) < 0 ? "bg-green-50 text-green-500" : "bg-slate-50 text-slate-500")}>
                    <span dir="ltr">{formatNumber(Math.abs(s.debt || 0))} DH</span>
                  </span>
                </div>

                {/* Phone */}
                {s.phone && (
                  <div className="flex items-center gap-2 text-slate-500 text-sm font-medium mb-6">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
                    <span dir="ltr">{s.phone}</span>
                  </div>
                )}
                {!s.phone && <div className="mb-6 h-5"></div>}

                {/* Stats Blocks (Vendu & En Stock) */}
                <div className="grid grid-cols-2 gap-3 mb-6">
                  <div className="bg-[#f0fdf4] rounded-2xl p-4">
                    <p className="text-[10px] font-black text-green-600 uppercase tracking-widest mb-1">{isRtlValue ? 'المُباع' : 'VENDU'}</p>
                    <p className="text-xl font-black text-green-700" dir="ltr">{formatNumber(stats.venduValue)}</p>
                  </div>
                  <div className="bg-[#fef2f2] rounded-2xl p-4">
                    <p className="text-[10px] font-black text-red-600 uppercase tracking-widest mb-1">{isRtlValue ? 'في المخزون' : 'EN STOCK'}</p>
                    <p className="text-xl font-black text-red-700" dir="ltr">{formatNumber(stats.enStockValue)}</p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-3 mb-6 mt-auto">
                  <button onClick={() => {
                    setAdjustDebtModal(s);
                    setTimeout(() => {
                      const payInput = document.querySelector('input[name="type"][value="pay"]') as HTMLInputElement;
                      if (payInput) payInput.click();
                    }, 50);
                  }} className="bg-[#5b45ff] text-white font-bold text-xs uppercase tracking-wide py-3 px-2 rounded-xl text-center hover:bg-[#4935e6] transition-colors shadow-lg shadow-[#5b45ff]/20">
                    {isRtlValue ? 'دفع للمورد' : 'RÉGLER UN FOURNISSEUR'}
                  </button>
                  <button onClick={() => {
                    setAdjustDebtModal(s);
                    setTimeout(() => {
                      const addInput = document.querySelector('input[name="type"][value="add"]') as HTMLInputElement;
                      if (addInput) addInput.click();
                    }, 50);
                  }} className="bg-white border border-slate-200 text-slate-900 font-bold text-xs uppercase tracking-wide py-3 px-2 rounded-xl text-center hover:bg-slate-50 transition-colors shadow-sm">
                    {isRtlValue ? 'دين جديد للمورد' : 'NOUVELLE DETTE FOURNISSEUR'}
                  </button>
                </div>

                {/* Footer Links */}
                <div className="flex items-center justify-between border-t border-slate-100 pt-4 px-2">
                  <button onClick={() => setSupplierDetails(s)} className="text-xs font-bold text-slate-500 uppercase tracking-widest hover:text-slate-900 transition-colors">
                    {isRtlValue ? 'عرض حساب المورد' : 'VOIR PROFIL FOURNISSEUR'}
                  </button>
                  <div className="flex items-center gap-2">
                    <button onClick={() => handlePrintSupplierStatement(s, 'a4')} title={isRtlValue ? 'كشف حساب A4' : 'A4'} className="text-xs font-bold text-[#5b45ff] uppercase tracking-widest hover:text-[#4935e6] transition-colors flex items-center gap-1">
                      <Printer className="w-3.5 h-3.5" /> A4
                    </button>
                    <span className="text-slate-300">|</span>
                    <button onClick={() => handlePrintSupplierStatement(s, 'ticket')} title={isRtlValue ? 'كشف حساب حراري' : 'Ticket'} className="text-xs font-bold text-emerald-600 uppercase tracking-widest hover:text-emerald-700 transition-colors flex items-center gap-1">
                      <Receipt className="w-3.5 h-3.5" /> {isRtlValue ? 'حراري' : 'Ticket'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Supplier Details & History Modal */}
      <AnimatePresence>
        {supplierDetails && (
          <motion.div key="supplier-details-modal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div onClick={() => setSupplierDetails(null)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }} className="relative w-full max-w-4xl max-h-[90vh] flex flex-col bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden" dir={isRtlValue ? 'rtl' : 'ltr'}>
              <div className="p-6 border-b border-slate-200 flex items-center justify-between bg-slate-50/30 shrink-0">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center">
                    <Truck className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-slate-900">{supplierDetails.name}</h3>
                    <p className="text-xs font-bold text-slate-500 mt-1">{supplierDetails.phone} {supplierDetails.address ? `• ${supplierDetails.address}` : ''}</p>
                  </div>
                </div>
                <button onClick={() => setSupplierDetails(null)} className="p-2 hover:bg-slate-50 rounded-full text-slate-500 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto custom-scrollbar flex-1 space-y-6">
                <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-slate-500 mb-1">{t('current_balance_debt')}</p>
                    <div className="flex items-center gap-3">
                      <h2 className={cn("text-3xl font-black", (supplierDetails.debt || 0) > 0 ? "text-red-500" : "text-green-500")}>
                        <span dir="ltr">{formatNumber(Math.abs(supplierDetails.debt || 0))} {t('mad')}</span>
                      </h2>
                      {(supplierDetails.debt || 0) > 0 && <span className="bg-red-500/10 text-red-500 px-2 py-1 rounded text-xs font-bold">{t('owed_by_you')}</span>}
                      {(supplierDetails.debt || 0) < 0 && <span className="bg-green-500/10 text-green-500 px-2 py-1 rounded text-xs font-bold">{t('owed_to_you')}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button onClick={() => handlePrintSupplierStatement(supplierDetails, 'a4')} className="px-4 py-3 bg-white border border-slate-200 text-slate-700 rounded-xl font-bold hover:bg-slate-50 transition-all flex items-center gap-2 text-xs shadow-sm">
                      <Printer className="w-4 h-4 text-indigo-600" /> {isRtlValue ? 'كشف A4' : 'Relevé A4'}
                    </button>
                    <button onClick={() => handlePrintSupplierStatement(supplierDetails, 'ticket')} className="px-4 py-3 bg-white border border-slate-200 text-slate-700 rounded-xl font-bold hover:bg-slate-50 transition-all flex items-center gap-2 text-xs shadow-sm">
                      <Receipt className="w-4 h-4 text-emerald-600" /> {isRtlValue ? 'كشف حراري (80mm)' : 'Ticket 80mm'}
                    </button>
                    <button onClick={() => setAdjustDebtModal(supplierDetails)} className="px-5 py-3 bg-primary text-white rounded-xl font-bold hover:bg-primary/90 shadow-md shadow-primary/20 transition-all flex items-center gap-2">
                      <DollarSign className="w-5 h-5" /> {t('manage_debts')}
                    </button>
                  </div>
                </div>

                <div>
                  <h4 className="font-black text-slate-900 mb-4 flex items-center gap-2">
                    <Archive className="w-5 h-5 text-primary" />{t('transaction_history_debts')}
                  </h4>
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl overflow-hidden">
                    <table className="w-full text-right">
                      <thead className="bg-white border-b border-slate-200">
                        <tr>
                          <th className="p-3 text-xs font-black text-slate-500 uppercase tracking-widest">{t('date')}</th>
                          <th className="p-3 text-xs font-black text-slate-500 uppercase tracking-widest">{t('type')}</th>
                          <th className="p-3 text-xs font-black text-slate-500 uppercase tracking-widest">{t('amount')}</th>
                          <th className="p-3 text-xs font-black text-slate-500 uppercase tracking-widest">{t('notes')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-subtle">
                        {(!supplierDetails.transactions || supplierDetails.transactions.length === 0) ? (
                          <tr>
                            <td colSpan={4} className="p-8 text-center text-slate-500 font-bold text-sm">{t('no_previous_transactions')}</td>
                          </tr>
                        ) : (
                          supplierDetails.transactions.map((tx:any) => (
                            <tr key={tx.id} className="hover:bg-white/50 transition-colors">
                              <td className="p-3 text-sm font-bold text-slate-500" dir="ltr">
                                {new Date(tx.date).toLocaleString('fr-FR')}
                              </td>
                              <td className="p-3">
                                {tx.type === 'charge' ? (
                                  <span className="inline-flex px-2 py-1 rounded bg-red-500/10 text-red-500 text-[10px] font-black uppercase tracking-widest border border-red-500/20">
                                    {t('add_debt')}
                                  </span>
                                ) : (
                                  <span className="inline-flex px-2 py-1 rounded bg-green-500/10 text-green-500 text-[10px] font-black uppercase tracking-widest border border-green-500/20">
                                    {t('pay_supplier')}
                                  </span>
                                )}
                              </td>
                              <td className="p-3">
                                <span className={cn("text-sm font-black", tx.type === 'charge' ? "text-red-500" : "text-green-500")}>
                                  <span dir="ltr">{tx.type === 'charge' ? '+' : '-'}{formatNumber(tx.amount)} {t('mad')}</span>
                                </span>
                              </td>
                              <td className="p-3 text-sm text-text-secondary font-medium">
                                {tx.description && <div className="font-bold text-slate-800 mb-1">{tx.description}</div>}
                                {tx.note && <div className="text-xs text-slate-500">{tx.note}</div>}
                                {!tx.description && !tx.note && '—'}
                                {tx.paymentMethod === 'check' && (
                                  <div className="mt-1.5 text-[10px] text-primary bg-primary/10 px-2 py-0.5 rounded inline-block font-bold">
                                    {t('check_label')}: {tx.checkNumber || '—'}
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {/* Adjust Debt Modal */}
        {adjustDebtModal && (
          <motion.div key="adjust-debt-modal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <div onClick={() => setAdjustDebtModal(null)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }} className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden" dir={isRtlValue ? 'rtl' : 'ltr'}>
              <div className="p-6 border-b border-slate-200 bg-slate-50/30">
                <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
                  <DollarSign className="w-6 h-6 text-primary" />
                  {t('manage_supplier_debt')}
                </h3>
                <p className="text-sm text-slate-500 mt-1 font-bold">{adjustDebtModal.name}</p>
              </div>
              <form onSubmit={handleAdjustDebt} className="p-6 space-y-5">
                <div className="flex gap-2 p-1 bg-slate-50 rounded-xl border border-slate-200">
                  <label className="flex-1 cursor-pointer">
                    <input type="radio" name="type" value="pay" defaultChecked className="peer sr-only" />
                    <div className="py-2.5 text-center rounded-lg text-sm font-bold text-slate-500 peer-checked:bg-green-500 peer-checked:text-white transition-all peer-checked:shadow-md">
                      {t('pay_supplier')}
                    </div>
                  </label>
                  <label className="flex-1 cursor-pointer">
                    <input type="radio" name="type" value="add" className="peer sr-only" />
                    <div className="py-2.5 text-center rounded-lg text-sm font-bold text-slate-500 peer-checked:bg-red-500 peer-checked:text-white transition-all peer-checked:shadow-md">
                      {t('add_new_debt')}
                    </div>
                  </label>
                </div>
                
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block mb-2">{t('amount_label')}</label>
                  <div className="relative">
                    <input name="amount" required type="number" step="0.01" min="0.01" placeholder="500" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-4 text-2xl font-black text-center focus:border-primary outline-none transition-all" />
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 font-black">{t('mad')}</span>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block mb-2">{t('note_or_desc')}</label>
                  <input name="note" type="text" placeholder={t('example_note')} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:border-primary outline-none transition-all font-medium" />
                </div>

                <div className="space-y-3 pt-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block">{t('payment_method')}</label>
                  <div className="flex gap-3">
                    <label className="flex-1 cursor-pointer">
                      <input type="radio" name="paymentMethod" value="cash" defaultChecked className="peer sr-only" onChange={(e) => {
                        const checkDiv = document.getElementById('check-input-div-' + (adjustDebtModal?.id || ''));
                        if(checkDiv) checkDiv.style.display = 'none';
                      }} />
                      <div className="py-2.5 text-center rounded-xl text-sm font-bold text-slate-500 border border-slate-200 peer-checked:bg-primary peer-checked:text-white peer-checked:border-primary transition-all">
                        {t('cash_cash')}
                      </div>
                    </label>
                    <label className="flex-1 cursor-pointer">
                      <input type="radio" name="paymentMethod" value="check" className="peer sr-only" onChange={(e) => {
                        const checkDiv = document.getElementById('check-input-div-' + (adjustDebtModal?.id || ''));
                        if(checkDiv) checkDiv.style.display = 'block';
                      }} />
                      <div className="py-2.5 text-center rounded-xl text-sm font-bold text-slate-500 border border-slate-200 peer-checked:bg-primary peer-checked:text-white peer-checked:border-primary transition-all">
                        شيك (Check)
                      </div>
                    </label>
                  </div>
                </div>

                <div id={'check-input-div-' + (adjustDebtModal?.id || '')} style={{display: 'none'}} className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block mb-2">{isRtlValue ? 'البنك' : 'Select Bank'}</label>
                    <select name="checkBank" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:border-primary outline-none transition-all font-medium">
                      <option value="">{isRtlValue ? 'اختر البنك' : 'Select Bank'}</option>
                      <option value="Attijariwafa Bank">Attijariwafa Bank</option>
                      <option value="Banque Populaire">Banque Populaire (BP)</option>
                      <option value="Bank of Africa">Bank of Africa (BMCE)</option>
                      <option value="BMCI">BMCI</option>
                      <option value="Société Générale">Société Générale (SGMB)</option>
                      <option value="Crédit du Maroc">Crédit du Maroc (CDM)</option>
                      <option value="CIH Bank">CIH Bank</option>
                      <option value="Crédit Agricole">Crédit Agricole (CAM)</option>
                      <option value="Al Barid Bank">Al Barid Bank</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block mb-2">{t('check_number')}</label>
                    <input name="checkNumber" type="text" placeholder={t('check_number_placeholder')} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:border-primary outline-none transition-all font-medium" />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block mb-2">{isRtlValue ? 'صاحب الشيك / الاسم على الشيك' : 'Propriétaire du chèque'}</label>
                    <input name="checkOwner" type="text" placeholder={isRtlValue ? 'الاسم المكتوب على الشيك...' : 'Nom sur le chèque...'} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:border-primary outline-none transition-all font-medium" />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block mb-2">{isRtlValue ? 'تاريخ الاستحقاق' : "Date d'échéance"}</label>
                    <input name="checkDueDate" type="date" defaultValue={new Date().toISOString().split('T')[0]} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:border-primary outline-none transition-all font-medium" />
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => setAdjustDebtModal(null)} className="flex-1 py-3 bg-bg-body border border-border-subtle text-text-secondary rounded-xl font-bold uppercase tracking-widest hover:bg-border-subtle transition-all">{t('cancel')}</button>
                  <button type="submit" className="flex-1 py-3 bg-accent text-white rounded-xl font-bold uppercase tracking-widest shadow-lg shadow-accent/20 hover:bg-accent/90 transition-all">{t('confirm_operation')}</button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {/* Add / Edit Supplier Modal */}
        {showAddSupplierModal && (
          <motion.div key="add-supplier-modal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <div onClick={() => setShowAddSupplierModal(false)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }} className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden" dir={isRtlValue ? 'rtl' : 'ltr'}>
              <div className="p-6 border-b border-slate-200 flex items-center justify-between bg-slate-50/30">
                <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
                  <Truck className="w-6 h-6 text-primary" />
                  {editingSupplier ? t('edit_supplier_title') : t('add_supplier_title')}
                </h3>
                <button onClick={() => setShowAddSupplierModal(false)} className="p-2 hover:bg-slate-50 rounded-full text-slate-500 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleSaveSupplier} className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1 md:col-span-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">{t('supplier_name_label')}</label>
                    <input required type="text" placeholder={t('milk_company')} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all font-medium" value={name} onChange={e => setName(e.target.value)} />
                  </div>
                  
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">{t('phone_label')}</label>
                    <input type="text" placeholder="06..." className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all font-mono" value={phone} onChange={e => setPhone(e.target.value)} />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">{t('email')}</label>
                    <input type="email" placeholder="example@email.com" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all" value={email} onChange={e => setEmail(e.target.value)} />
                  </div>

                  <div className="space-y-1 md:col-span-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">{t('address_label')}</label>
                    <input type="text" placeholder={t('address_optional')} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all" value={address} onChange={e => setAddress(e.target.value)} />
                  </div>

                  <div className="space-y-1 md:col-span-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">{t('notes')}</label>
                    <textarea rows={3} placeholder="أي معلومات إضافية..." className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all resize-none" value={notes} onChange={e => setNotes(e.target.value)} />
                  </div>
                </div>

                <div className="mt-8 flex gap-3">
                  <button type="button" onClick={() => setShowAddSupplierModal(false)} className="flex-1 py-3.5 bg-slate-50 border border-slate-200 text-slate-500 rounded-xl font-black uppercase tracking-widest hover:border-text-secondary/30 transition-all">{t('cancel')}</button>
                  <button type="submit" className="flex-1 py-3.5 bg-primary text-white rounded-xl font-black uppercase tracking-widest shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all">{t('save_supplier')}</button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {/* Delete Confirmation Modal */}
        {deletingSupplierId && (
          <motion.div key="delete-supplier-modal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[70] flex items-center justify-center p-4">
            <div onClick={() => setDeletingSupplierId(null)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }} className="relative w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-center p-6" dir={isRtlValue ? 'rtl' : 'ltr'}>
              <div className="w-16 h-16 bg-red-100 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
                <Trash2 className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-black text-slate-900 mb-2">{t('confirm_delete_supplier')}</h3>
              <p className="text-sm text-slate-500 mb-6">{isRtlValue ? 'هل أنت متأكد من حذف هذا المورد نهائياً؟' : 'Êtes-vous sûr de vouloir supprimer définitivement ce fournisseur ?'}</p>
              
              <div className="flex gap-3">
                <button type="button" onClick={() => setDeletingSupplierId(null)} className="flex-1 py-3 bg-slate-50 border border-slate-200 text-slate-500 rounded-xl font-bold uppercase tracking-widest hover:bg-slate-100 transition-all">{t('cancel')}</button>
                <button type="button" onClick={confirmDeleteSupplier} className="flex-1 py-3 bg-red-500 text-white rounded-xl font-bold uppercase tracking-widest shadow-lg shadow-red-500/20 hover:bg-red-600 transition-all">{t('delete_btn')}</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
