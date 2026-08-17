import React, { useState, useMemo } from 'react';
import { Package, TrendingDown, FileText, Search, RefreshCw, Download, AlertTriangle } from 'lucide-react';
import { AppData } from '../storage';
import * as XLSX from 'xlsx';

interface DamagedProductsViewProps {
  appData: AppData;
  t: (key: string) => string;
  isRtl: boolean;
}

export function DamagedProductsView({ appData, t, isRtl }: DamagedProductsViewProps) {
  const isRtlValue = isRtl;
  const [search, setSearch] = useState('');
  const [timeFilter, setTimeFilter] = useState<'all' | 'this_month' | 'last_month'>('all');

  // Gather damaged products from stock adjustments OR damagedProducts if it exists
  const damagedList = useMemo(() => {
    let list: any[] = [];
    if (appData.damagedProducts) {
      list = [...list, ...appData.damagedProducts];
    }
    if (appData.stockAdjustments) {
      const fromAdjustments = appData.stockAdjustments.filter((a: any) => a.type === 'damaged');
      list = [...list, ...fromAdjustments];
    }
    return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [appData.stockAdjustments, appData.damagedProducts]);

  const filteredList = useMemo(() => {
    return damagedList.filter(item => {
      // Search
      const matchSearch = item.productName?.toLowerCase().includes(search.toLowerCase()) || 
                          item.reason?.toLowerCase().includes(search.toLowerCase());
      
      // Time filter
      let matchTime = true;
      if (timeFilter !== 'all') {
        const itemDate = new Date(item.date);
        const now = new Date();
        if (timeFilter === 'this_month') {
          matchTime = itemDate.getMonth() === now.getMonth() && itemDate.getFullYear() === now.getFullYear();
        } else if (timeFilter === 'last_month') {
          const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
          matchTime = itemDate.getMonth() === lastMonth.getMonth() && itemDate.getFullYear() === lastMonth.getFullYear();
        }
      }
      
      return matchSearch && matchTime;
    });
  }, [damagedList, search, timeFilter]);

  const totalQty = filteredList.reduce((sum, item) => sum + (item.qty || 0), 0);
  const totalValue = filteredList.reduce((sum, item) => sum + ((item.costPrice || 0) * (item.qty || 0)), 0);

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat(isRtlValue ? 'ar-MA' : 'fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(num);
  };

  const handleExport = () => {
    const wb = XLSX.utils.book_new();
    const wsData = [
      [isRtl ? 'التاريخ' : 'Date', isRtl ? 'المنتوج' : 'Produit', isRtl ? 'الكمية' : 'Qté', isRtl ? 'تكلفة الوحدة' : 'Coût Unitaire', isRtl ? 'القيمة الإجمالية' : 'Valeur Totale', isRtl ? 'السبب' : 'Raison'],
      ...filteredList.map(item => [
        new Date(item.date).toLocaleDateString(),
        item.productName,
        item.qty,
        (item.costPrice || 0).toFixed(2),
        ((item.costPrice || 0) * (item.qty || 0)).toFixed(2),
        item.reason || ''
      ])
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(wsData), isRtl ? 'السلع التالفة' : 'Produits Endommagés');
    XLSX.writeFile(wb, `damaged_products_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  return (
    <div className="p-6 max-w-[1400px] mx-auto animate-fade-in space-y-6" dir={isRtlValue ? 'rtl' : 'ltr'}>
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-3 bg-red-500/10 rounded-2xl">
          <AlertTriangle className="w-6 h-6 text-red-500" />
        </div>
        <div>
          <h1 className="text-2xl font-black text-slate-900">{t('damaged_report_title')}</h1>
          <p className="text-sm text-slate-500 font-medium">{filteredList.length} {t('nb_records').toLowerCase()}</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 flex items-center gap-4 shadow-sm">
          <div className="p-4 bg-red-500/10 text-red-500 rounded-xl">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('nb_records')}</p>
            <h3 className="text-2xl font-black text-slate-900 mt-1">{filteredList.length}</h3>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 flex items-center gap-4 shadow-sm">
          <div className="p-4 bg-orange-500/10 text-orange-500 rounded-xl">
            <TrendingDown className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('total_qty_lost')}</p>
            <h3 className="text-2xl font-black text-slate-900 mt-1">{totalQty}</h3>
          </div>
        </div>

        <div className="bg-white border border-red-200 rounded-2xl p-6 flex items-center gap-4 shadow-sm">
          <div className="p-4 bg-red-500/10 text-red-500 rounded-xl">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-black text-red-500 uppercase tracking-widest">{t('total_value_lost')}</p>
            <h3 className="text-2xl font-black text-red-600 mt-1"><span dir="ltr">{formatNumber(totalValue)} DH</span></h3>
          </div>
        </div>
      </div>

      {/* Filters and Search */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row gap-4 items-center justify-between shadow-sm">
        <div className="relative w-full md:max-w-md">
          <Search className={`absolute ${isRtlValue ? 'right-4' : 'left-4'} top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400`} />
          <input 
            type="text" 
            placeholder={t('search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`w-full ${isRtlValue ? 'pr-12 pl-4' : 'pl-12 pr-4'} py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:border-indigo-500 outline-none font-medium transition-all`}
          />
        </div>
        
        <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-2 md:pb-0">
          <button 
            onClick={() => setTimeFilter('all')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${timeFilter === 'all' ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}
          >
            {t('all')}
          </button>
          <button 
            onClick={() => setTimeFilter('this_month')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${timeFilter === 'this_month' ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}
          >
            {t('this_month')}
          </button>
          <button 
            onClick={() => setTimeFilter('last_month')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${timeFilter === 'last_month' ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}
          >
            {t('last_month')}
          </button>

          <div className="w-px h-8 bg-slate-200 mx-1"></div>

          <button onClick={() => window.location.reload()} className="p-2.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 transition-colors">
            <RefreshCw className="w-4 h-4" />
          </button>

          <button onClick={handleExport} disabled={filteredList.length === 0} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-widest transition-all shadow-md shadow-emerald-500/20 disabled:opacity-40">
            <Download className="w-4 h-4" />
            <span>{isRtl ? 'تصدير Excel' : 'Export Excel'}</span>
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden min-h-[400px]">
        {filteredList.length === 0 ? (
          <div className="h-[400px] flex flex-col items-center justify-center text-slate-400">
            <AlertTriangle className="w-16 h-16 opacity-30 mb-4" />
            <p className="text-sm font-black uppercase tracking-widest">{t('no_damaged_recorded')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-xs font-black uppercase tracking-widest">
                  <th className={`p-4 ${isRtlValue ? 'text-right' : 'text-left'}`}>{isRtlValue ? 'التاريخ' : 'Date'}</th>
                  <th className={`p-4 ${isRtlValue ? 'text-right' : 'text-left'}`}>{isRtlValue ? 'المنتوج' : 'Produit'}</th>
                  <th className="p-4 text-center">{isRtlValue ? 'الكمية' : 'Quantité'}</th>
                  <th className="p-4 text-center">{isRtlValue ? 'تكلفة الوحدة' : 'Coût Unitaire'}</th>
                  <th className="p-4 text-center">{isRtlValue ? 'القيمة الإجمالية' : 'Valeur Totale'}</th>
                  <th className={`p-4 ${isRtlValue ? 'text-right' : 'text-left'}`}>{isRtlValue ? 'السبب' : 'Raison'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredList.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                    <td className="p-4 font-medium text-slate-600">{new Date(item.date).toLocaleDateString(isRtlValue ? 'ar-MA' : 'fr-FR', { year: 'numeric', month: 'long', day: 'numeric' })}</td>
                    <td className="p-4 font-bold text-slate-900">{item.productName}</td>
                    <td className="p-4 text-center font-black text-slate-900">{item.qty}</td>
                    <td className="p-4 text-center font-bold text-slate-500"><span dir="ltr">{formatNumber(item.costPrice || 0)} DH</span></td>
                    <td className="p-4 text-center font-black text-red-500"><span dir="ltr">{formatNumber((item.costPrice || 0) * (item.qty || 0))} DH</span></td>
                    <td className="p-4 text-slate-500 max-w-[200px] truncate" title={item.reason}>{item.reason || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
