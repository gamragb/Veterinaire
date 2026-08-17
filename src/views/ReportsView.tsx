import { useState, useMemo } from "react";
import { motion } from "motion/react";
import {
  BarChart3, TrendingUp, TrendingDown, Download, Calendar,
  ShoppingCart, Users, Package, Banknote, CreditCard,
  FileText, Wallet, Tag, Store, Activity,
  ChevronDown, Filter, X, ArrowUpRight, Clock
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, Area, AreaChart
} from "recharts";
import { AppData } from "../storage";
import { formatNumber } from "../utils";
import { translations, Language } from '../i18n';
import * as XLSX from "xlsx";

type ReportTab = 'sales' | 'products' | 'clients' | 'payments';

interface ReportsViewProps {
  appData: AppData;
  isRtl: boolean;
  t: any;
  language: string;
}

export function ReportsView({ appData, isRtl, t, language }: ReportsViewProps) {
  const [tab, setTab] = useState<ReportTab>('sales');
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().split('T')[0];
  });
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().split('T')[0]);
  const [groupBy, setGroupBy] = useState<'day' | 'week' | 'month'>('day');

  const filteredSales = useMemo(() =>
    (appData.sales || []).filter(s => {
      const d = s.date.split('T')[0];
      return d >= dateFrom && d <= dateTo;
    }),
    [appData.sales, dateFrom, dateTo]
  );

  // ── SALES STATS ────────────────────────────────────────
  // ── SALES STATS ────────────────────────────────────────
  const salesStats = useMemo(() => {
    let revenue = 0, profit = 0, returns = 0, discount = 0, cash = 0, card = 0, check = 0, debt = 0, wallet = 0;
    let profitCash = 0, profitCard = 0, profitCheck = 0, profitDebt = 0, profitWallet = 0;
    filteredSales.forEach(s => {
      const rawTotal = parseFloat(s.finalTotal as any) || 0;
      const isRet = s.type === 'return' || rawTotal < 0;
      const absTotal = Math.abs(rawTotal);

      const sp = (s.items || []).reduce((a, i) => {
        const pPrice = parseFloat(i.price as any) || 0;
        const pCost = parseFloat(i.costPrice as any) || 0;
        const pQty = Math.abs(parseFloat(i.qty as any) || 0);
        return a + (pPrice - pCost) * pQty;
      }, 0);
      const pDiscount = Math.abs(parseFloat(s.discount as any) || 0);
      const fp = sp - pDiscount;
      const effectiveProfit = isRet ? -Math.abs(fp) : fp;

      profit += effectiveProfit;
      revenue += isRet ? -absTotal : absTotal;
      if (isRet) returns++;
      discount += pDiscount;

      let pCash = 0, pCard = 0, pCheck = 0, pDebt = 0, pWallet = 0;

      if (s.paymentMethod === 'cash') {
        cash += isRet ? -absTotal : absTotal;
        pCash = effectiveProfit;
      } else if (s.paymentMethod === 'card') {
        card += isRet ? -absTotal : absTotal;
        pCard = effectiveProfit;
      } else if (s.paymentMethod === 'wallet') {
        wallet += isRet ? -absTotal : absTotal;
        pWallet = effectiveProfit;
      } else if (s.paymentMethod === 'check') {
        const checkVal = Math.abs((s.checkAmount !== undefined && s.checkAmount > 0) ? s.checkAmount : absTotal);
        check += isRet ? -checkVal : checkVal;
        const sDebt = absTotal - checkVal;
        debt += isRet ? -sDebt : sDebt;
        const ratioCheck = absTotal > 0 ? Math.min(1, checkVal / absTotal) : 1;
        pCheck = effectiveProfit * ratioCheck;
        pDebt = effectiveProfit * (1 - ratioCheck);
      } else if (s.paymentMethod === 'credit') {
        const cashVal = Math.abs(s.paidAmount || 0);
        cash += isRet ? -cashVal : cashVal;
        const sDebt = absTotal - cashVal;
        debt += isRet ? -sDebt : sDebt;
        const ratioCash = absTotal > 0 ? Math.min(1, cashVal / absTotal) : 0;
        pCash = effectiveProfit * ratioCash;
        pDebt = effectiveProfit * (1 - ratioCash);
      } else {
        pCash = effectiveProfit;
      }

      profitCash += pCash + pCard + pCheck + pWallet;
      profitCard += pCard;
      profitCheck += pCheck;
      profitDebt += pDebt;
      profitWallet += pWallet;
    });
    return { revenue, profit, returns, discount, cash, card, check, debt, wallet, profitCash, profitCard, profitCheck, profitDebt, profitWallet, count: filteredSales.filter(s => s.type !== 'return' && (parseFloat(s.finalTotal as any) || 0) >= 0).length };
  }, [filteredSales]);

  // ── CHART DATA ─────────────────────────────────────────
  const chartData = useMemo(() => {
    const map: Record<string, { date: string; revenue: number; profit: number; count: number }> = {};
    filteredSales.forEach(s => {
      let key = s.date.split('T')[0];
      if (groupBy === 'week') {
        const d = new Date(key);
        const day = d.getDay() || 7;
        d.setDate(d.getDate() - day + 1);
        key = d.toISOString().split('T')[0];
      } else if (groupBy === 'month') {
        key = key.substring(0, 7);
      }
      if (!map[key]) map[key] = { date: key, revenue: 0, profit: 0, count: 0 };
      const rawTotal = parseFloat(s.finalTotal as any) || 0;
      const isRet = s.type === 'return' || rawTotal < 0;
      const absTotal = Math.abs(rawTotal);

      const sp = (s.items || []).reduce((a, i) => {
        const pPrice = parseFloat(i.price as any) || 0;
        const pCost = parseFloat(i.costPrice as any) || 0;
        const pQty = Math.abs(parseFloat(i.qty as any) || 0);
        return a + (pPrice - pCost) * pQty;
      }, 0) - Math.abs(parseFloat(s.discount as any) || 0);

      map[key].revenue += isRet ? -absTotal : absTotal;
      map[key].profit += isRet ? -Math.abs(sp) : sp;
      if (!isRet) map[key].count++;
    });
    return Object.values(map).sort((a, b) => a.date.localeCompare(b.date));
  }, [filteredSales, groupBy]);

  // ── TOP PRODUCTS ───────────────────────────────────────
  const topProducts = useMemo(() => {
    const map: Record<string, { name: string; qty: number; revenue: number; profit: number }> = {};
    filteredSales.forEach(s => {
      const rawTotal = parseFloat(s.finalTotal as any) || 0;
      const isRet = s.type === 'return' || rawTotal < 0;
      s.items.forEach(i => {
        if (!map[i.productId]) map[i.productId] = { name: i.name, qty: 0, revenue: 0, profit: 0 };
        const absQty = Math.abs(parseFloat(i.qty as any) || 0);
        const absPrice = Math.abs(parseFloat(i.price as any) || 0);
        const absCost = Math.abs(parseFloat(i.costPrice as any) || 0);
        const sign = isRet ? -1 : 1;
        map[i.productId].qty += sign * absQty;
        map[i.productId].revenue += sign * absPrice * absQty;
        map[i.productId].profit += sign * (absPrice - absCost) * absQty;
      });
    });
    return Object.values(map).filter(p => p.qty !== 0).sort((a, b) => b.revenue - a.revenue).slice(0, 20);
  }, [filteredSales]);

  // ── CLIENTS STATS ──────────────────────────────────────
  const clientStats = useMemo(() => {
    const map: Record<string, { name: string; count: number; revenue: number; debt: number }> = {};
    filteredSales.forEach(s => {
      if (!s.clientId) return;
      if (!map[s.clientId]) map[s.clientId] = { name: s.clientName || s.clientId, count: 0, revenue: 0, debt: 0 };
      map[s.clientId].count++;
      if (s.paymentMethod === 'credit') {
        const cashVal = Math.abs(s.paidAmount || 0);
        const sDebt = Math.abs(s.finalTotal) - cashVal;
        map[s.clientId].debt += (s.type === 'return' || s.finalTotal < 0) ? -sDebt : sDebt;
      } else if (s.paymentMethod === 'check' && s.checkAmount !== undefined && s.checkAmount > 0 && Math.abs(s.checkAmount) < Math.abs(s.finalTotal)) {
        const checkVal = Math.abs(s.checkAmount);
        const sDebt = Math.abs(s.finalTotal) - checkVal;
        map[s.clientId].debt += (s.type === 'return' || s.finalTotal < 0) ? -sDebt : sDebt;
      }
    });
    return Object.values(map).sort((a, b) => b.revenue - a.revenue).slice(0, 20);
  }, [filteredSales]);

  // ── EXPORT TO EXCEL ────────────────────────────────────
  const handleExport = () => {
    const wb = XLSX.utils.book_new();

    // Sheet 1: Sales Summary
    const summaryData = [
      [isRtl ? 'الإجمالي' : 'Total CA', formatNumber(salesStats.revenue) + ' DH'],
      [isRtl ? 'الأرباح الصافية الإجمالية' : 'Bénéfice total', formatNumber(salesStats.profit) + ' DH'],
      [isRtl ? '  -- ربح الكاش (محقق)' : '  -- Bénéfice Réalisé (Cash)', formatNumber(salesStats.profitCash) + ' DH'],
      [isRtl ? '  -- ربح الكريدي (ديون)' : '  -- Bénéfice Crédit (Dette)', formatNumber(salesStats.profitDebt) + ' DH'],
      [isRtl ? 'عدد الفواتير' : 'Nb factures', salesStats.count],
      [isRtl ? 'المرتجعات' : 'Retours', salesStats.returns],
      [isRtl ? 'التخفيضات' : 'Remises', formatNumber(salesStats.discount) + ' DH'],
      [], ['--- ' + (isRtl ? 'طرق الدفع' : 'Modes de paiement') + ' ---'],
      [isRtl ? 'نقداً' : 'Espèces', formatNumber(salesStats.cash) + ' DH'],
      [isRtl ? 'بطاقة' : 'Carte', formatNumber(salesStats.card) + ' DH'],
      [isRtl ? 'شيك' : 'Chèque', formatNumber(salesStats.check) + ' DH'],
      [isRtl ? 'كريدي' : 'Crédit', formatNumber(salesStats.debt) + ' DH'],
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summaryData), isRtl ? 'ملخص' : 'Résumé');

    // Sheet 2: Daily chart
    const chartSheet = [
      [isRtl ? 'التاريخ' : 'Date', isRtl ? 'المبيعات' : 'CA', isRtl ? 'الأرباح' : 'Bénéfice', isRtl ? 'عدد الفواتير' : 'Nb Factures'],
      ...chartData.map(d => [d.date, d.revenue.toFixed(2), d.profit.toFixed(2), d.count])
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(chartSheet), isRtl ? 'تطور المبيعات' : 'Évolution');

    // Sheet 3: Products
    const prodSheet = [
      [isRtl ? 'المنتج' : 'Produit', isRtl ? 'الكمية' : 'Qté', isRtl ? 'المبيعات' : 'CA', isRtl ? 'الأرباح' : 'Bénéfice'],
      ...topProducts.map(p => [p.name, p.qty, p.revenue.toFixed(2), p.profit.toFixed(2)])
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(prodSheet), isRtl ? 'المنتجات' : 'Produits');

    // Sheet 4: Clients
    const clientSheet = [
      [isRtl ? 'العميل' : 'Client', isRtl ? 'عدد الفواتير' : 'Factures', isRtl ? 'المشتريات' : 'Achats', isRtl ? 'الديون' : 'Dettes'],
      ...clientStats.map(c => [c.name, c.count, c.revenue.toFixed(2), c.debt.toFixed(2)])
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(clientSheet), isRtl ? 'الزبناء' : 'Clients');

    XLSX.writeFile(wb, `GAMRA_Report_${dateFrom}_${dateTo}.xlsx`);
  };

  const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#f97316'];

  const tabs: { id: ReportTab; label: string; icon: any }[] = [
    { id: 'sales', label: isRtl ? 'المبيعات' : 'Ventes', icon: BarChart3 },
    { id: 'products', label: isRtl ? 'المنتجات' : 'Produits', icon: Package },
    { id: 'clients', label: isRtl ? 'الزبناء' : 'Clients', icon: Users },
    { id: 'payments', label: isRtl ? 'طرق الدفع' : 'Paiements', icon: Wallet },
  ];

  return (
    <div className="space-y-6 pb-16" dir={isRtl ? "rtl" : "ltr"}>

      {/* Header */}
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
        <div>
          <h1 className="text-3xl font-black italic text-slate-800 uppercase flex items-center gap-3">
            <BarChart3 className="text-primary" size={30} />
            {isRtl ? 'التقارير التفصيلية' : 'Rapports détaillés'}
          </h1>
          <p className="text-sm text-slate-500 font-bold mt-1">
            {filteredSales.filter(s => s.type !== 'return').length} {isRtl ? 'فاتورة' : 'facture(s)'} • {dateFrom} → {dateTo}
          </p>
        </div>
        <button
          onClick={handleExport}
          className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-emerald-600 text-white font-black text-sm uppercase tracking-widest hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-500/20"
        >
          <Download size={18} />
          {isRtl ? 'تصدير Excel' : 'Exporter Excel'}
        </button>
      </div>

      {/* Date Range Picker */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center gap-4">
        <Calendar size={18} className="text-primary shrink-0" />
        <div className={`flex items-center gap-3 flex-wrap flex-1`}>
          <div className="flex items-center gap-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">{isRtl ? 'من' : 'Du'}</label>
            <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold text-slate-800 focus:border-primary outline-none" />
          </div>
          <span className="text-slate-300 font-black">→</span>
          <div className="flex items-center gap-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">{isRtl ? 'إلى' : 'Au'}</label>
            <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold text-slate-800 focus:border-primary outline-none" />
          </div>
        </div>

        {/* Quick periods */}
        <div className="flex items-center gap-2 flex-wrap">
          {[
            { label: isRtl ? 'اليوم' : "Auj.", action: () => { const t = new Date().toISOString().split('T')[0]; setDateFrom(t); setDateTo(t); } },
            { label: isRtl ? 'هذا الشهر' : 'Ce mois', action: () => { const n = new Date(); setDateFrom(new Date(n.getFullYear(), n.getMonth(), 1).toISOString().split('T')[0]); setDateTo(n.toISOString().split('T')[0]); } },
            { label: isRtl ? 'الشهر الماضي' : 'Mois préc.', action: () => { const n = new Date(); setDateFrom(new Date(n.getFullYear(), n.getMonth() - 1, 1).toISOString().split('T')[0]); setDateTo(new Date(n.getFullYear(), n.getMonth(), 0).toISOString().split('T')[0]); } },
            { label: isRtl ? 'هذه السنة' : 'Cette année', action: () => { const n = new Date(); setDateFrom(`${n.getFullYear()}-01-01`); setDateTo(n.toISOString().split('T')[0]); } },
          ].map((p, i) => (
            <button key={i} onClick={p.action}
              className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-600 font-black text-xs hover:bg-primary hover:text-white transition-all uppercase tracking-wide">
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-4">
        {[
          { label: isRtl ? 'إجمالي المبيعات' : 'Chiffre d\'affaires', value: formatNumber(salesStats.revenue), suffix: 'DH', icon: TrendingUp, color: 'text-indigo-600', bg: 'bg-indigo-50', border: 'border-indigo-200' },
          { label: isRtl ? 'الأرباح الصافية الكلية' : 'Bénéfice net', value: formatNumber(salesStats.profit), suffix: 'DH', icon: ArrowUpRight, color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200' },
          { label: isRtl ? 'ربح الكاش (محقق)' : 'Bénéfice Réalisé (Cash)', value: formatNumber(salesStats.profitCash), suffix: 'DH', icon: Banknote, color: 'text-emerald-600', bg: 'bg-emerald-50/80', border: 'border-emerald-300' },
          { label: isRtl ? 'ربح الكريدي (ديون)' : 'Bénéfice Crédit (Dette)', value: formatNumber(salesStats.profitDebt), suffix: 'DH', icon: Clock, color: 'text-rose-600', bg: 'bg-rose-50/80', border: 'border-rose-300' },
          { label: isRtl ? 'عدد الفواتير' : 'Nb Factures', value: salesStats.count, suffix: '', icon: FileText, color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200' },
          { label: isRtl ? 'المرتجعات' : 'Retours', value: salesStats.returns, suffix: '', icon: TrendingDown, color: 'text-rose-600', bg: 'bg-rose-50', border: 'border-rose-200' },
          { label: isRtl ? 'إجمالي التخفيضات' : 'Remises', value: formatNumber(salesStats.discount), suffix: 'DH', icon: Tag, color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200' },
        ].map((kpi, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
            className={`${kpi.bg} border ${kpi.border} rounded-2xl p-4 relative overflow-hidden`}>
            <div className="absolute -right-4 -top-4 w-20 h-20 rounded-full opacity-20" style={{ background: 'currentColor' }} />
            <div className={`w-8 h-8 rounded-xl ${kpi.bg} ${kpi.color} border ${kpi.border} flex items-center justify-center mb-3 relative z-10`}>
              <kpi.icon size={16} strokeWidth={2.5} />
            </div>
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 relative z-10">{kpi.label}</p>
            <p className={`text-xl font-black ${kpi.color} relative z-10`} dir="ltr">
              {kpi.value} <span className="text-sm font-bold text-slate-400">{kpi.suffix}</span>
            </p>
          </motion.div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 flex-wrap border-b border-slate-200 pb-0">
        {tabs.map(tabItem => (
          <button
            key={tabItem.id}
            onClick={() => setTab(tabItem.id)}
            className={`flex items-center gap-2 px-5 py-3 rounded-t-xl font-black text-xs uppercase tracking-widest transition-all border-b-2 -mb-px ${
              tab === tabItem.id
                ? 'border-primary text-primary bg-primary/5'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
            }`}
          >
            <tabItem.icon size={15} />
            {tabItem.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="space-y-6">

        {/* SALES TAB */}
        {tab === 'sales' && (
          <>
            <div className={`flex items-center gap-3 ${isRtl ? 'flex-row-reverse' : ''}`}>
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">{isRtl ? 'تجميع حسب' : 'Grouper par'}</span>
              {(['day', 'week', 'month'] as const).map(g => (
                <button key={g} onClick={() => setGroupBy(g)}
                  className={`px-4 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                    groupBy === g ? 'bg-primary text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                  }`}>
                  {g === 'day' ? (isRtl ? 'يومياً' : 'Jour') : g === 'week' ? (isRtl ? 'أسبوعياً' : 'Semaine') : (isRtl ? 'شهرياً' : 'Mois')}
                </button>
              ))}
            </div>

            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest mb-6 flex items-center gap-2">
                <BarChart3 size={18} className="text-primary" />
                {isRtl ? 'تطور المبيعات والأرباح' : 'Évolution des ventes & bénéfices'}
              </h3>
              {chartData.length === 0 ? (
                <div className="h-[300px] flex items-center justify-center text-slate-400 font-bold">
                  {isRtl ? 'لا توجد بيانات للفترة المحددة' : 'Aucune donnée pour cette période'}
                </div>
              ) : (
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colRevenue" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="colProfit" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} dy={8} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                      <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                        formatter={(v: number, n) => [formatNumber(v) + ' DH', n === 'revenue' ? (isRtl ? 'المبيعات' : 'CA') : (isRtl ? 'الأرباح' : 'Bénéfice')]} />
                      <Area type="monotone" dataKey="revenue" stroke="#6366f1" strokeWidth={2.5} fill="url(#colRevenue)" name="revenue" />
                      <Area type="monotone" dataKey="profit" stroke="#10b981" strokeWidth={2.5} fill="url(#colProfit)" name="profit" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </>
        )}

        {/* PRODUCTS TAB */}
        {tab === 'products' && (
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
                <Package size={18} className="text-indigo-500" />
                {isRtl ? 'أفضل المنتجات مبيعاً' : 'Meilleures ventes par produit'}
              </h3>
              <span className="text-[10px] font-black text-slate-500 bg-slate-50 border border-slate-200 px-2 py-1 rounded-lg">
                {topProducts.length} {isRtl ? 'منتج' : 'produit(s)'}
              </span>
            </div>
            <div className="divide-y divide-slate-50">
              {topProducts.length === 0 ? (
                <div className="p-12 text-center text-slate-400 font-bold">{isRtl ? 'لا توجد بيانات' : 'Aucune donnée'}</div>
              ) : topProducts.map((p, idx) => (
                <div key={idx} className={`flex items-center gap-4 px-6 py-4 hover:bg-slate-50 transition-colors ${isRtl ? 'flex-row-reverse text-right' : 'text-left'}`}>
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-black text-sm shrink-0">
                    #{idx + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-slate-800 truncate">{p.name}</p>
                    <p className="text-xs text-slate-500 font-medium">{p.qty} {isRtl ? 'وحدة مباعة' : 'unité(s) vendue(s)'}</p>
                  </div>
                  <div className={`flex items-center gap-6 ${isRtl ? 'flex-row-reverse' : ''}`}>
                    <div className="text-center">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{isRtl ? 'مبيعات' : 'CA'}</p>
                      <p className="font-black text-slate-800" dir="ltr">{formatNumber(p.revenue)} DH</p>
                    </div>
                    <div className="text-center">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{isRtl ? 'أرباح' : 'Bénéf.'}</p>
                      <p className={`font-black ${p.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`} dir="ltr">{formatNumber(p.profit)} DH</p>
                    </div>
                  </div>
                  {/* Progress bar */}
                  <div className="w-24 hidden md:block">
                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-indigo-500 rounded-full"
                        style={{ width: `${Math.min(100, (p.revenue / (topProducts[0]?.revenue || 1)) * 100)}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CLIENTS TAB */}
        {tab === 'clients' && (
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
                <Users size={18} className="text-indigo-500" />
                {isRtl ? 'أفضل الزبناء' : 'Meilleurs clients'}
              </h3>
            </div>
            <div className="divide-y divide-slate-50">
              {clientStats.length === 0 ? (
                <div className="p-12 text-center text-slate-400 font-bold">{isRtl ? 'لا توجد بيانات' : 'Aucune donnée'}</div>
              ) : clientStats.map((c, idx) => (
                <div key={idx} className={`flex items-center gap-4 px-6 py-4 hover:bg-slate-50 transition-colors ${isRtl ? 'flex-row-reverse text-right' : 'text-left'}`}>
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-black text-sm shrink-0">
                    #{idx + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-slate-800 truncate">{c.name}</p>
                    <p className="text-xs text-slate-500 font-medium">{c.count} {isRtl ? 'فاتورة' : 'achat(s)'}</p>
                  </div>
                  <div className={`flex items-center gap-4 ${isRtl ? 'flex-row-reverse' : ''}`}>
                    <div className="text-center">
                      <p className="text-[10px] font-black text-slate-400 uppercase">{isRtl ? 'مشتريات' : 'Achats'}</p>
                      <p className="font-black text-indigo-600" dir="ltr">{formatNumber(c.revenue)} DH</p>
                    </div>
                    {c.debt > 0 && (
                      <div className="text-center">
                        <p className="text-[10px] font-black text-slate-400 uppercase">{isRtl ? 'ديون' : 'Dettes'}</p>
                        <p className="font-black text-rose-600" dir="ltr">{formatNumber(c.debt)} DH</p>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PAYMENTS TAB */}
        {tab === 'payments' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Pie Chart */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest mb-6 flex items-center gap-2">
                <Wallet size={18} className="text-emerald-500" />
                {isRtl ? 'توزيع طرق الدفع' : 'Répartition des paiements'}
              </h3>
              {(() => {
                const payData = [
                  { name: isRtl ? 'نقداً' : 'Espèces', value: salesStats.cash, color: '#10b981' },
                  { name: isRtl ? 'بطاقة' : 'Carte', value: salesStats.card, color: '#6366f1' },
                  { name: isRtl ? 'شيك' : 'Chèque', value: salesStats.check, color: '#f59e0b' },
                  { name: isRtl ? 'كريدي' : 'Crédit', value: salesStats.debt, color: '#ef4444' },
                  { name: isRtl ? 'محفظة' : 'Wallet', value: salesStats.wallet, color: '#8b5cf6' },
                ].filter(d => d.value > 0);
                const total = payData.reduce((s, d) => s + d.value, 0);
                return (
                  <>
                    <div className="h-[220px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={payData} cx="50%" cy="50%" innerRadius={65} outerRadius={90} paddingAngle={4} dataKey="value">
                            {payData.map((entry, idx) => <Cell key={idx} fill={entry.color} />)}
                          </Pie>
                          <Tooltip formatter={(v: number) => [formatNumber(v) + ' DH']}
                            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px rgb(0 0 0/0.1)' }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-3 mt-4">
                      {payData.map((d, i) => (
                        <div key={i} className={`flex items-center justify-between ${isRtl ? 'flex-row-reverse' : ''}`}>
                          <div className={`flex items-center gap-2 ${isRtl ? 'flex-row-reverse' : ''}`}>
                            <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                            <span className="text-xs font-bold text-slate-700">{d.name}</span>
                          </div>
                          <div className={`flex items-center gap-3 ${isRtl ? 'flex-row-reverse' : ''}`}>
                            <span className="text-xs font-black text-slate-500">{total ? Math.round(d.value / total * 100) : 0}%</span>
                            <span className="text-sm font-black text-slate-800" dir="ltr">{formatNumber(d.value)} DH</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Bars Chart */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest mb-6 flex items-center gap-2">
                <BarChart3 size={18} className="text-indigo-500" />
                {isRtl ? 'مقارنة طرق الدفع' : 'Comparaison des modes'}
              </h3>
              <div className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={[
                    { name: isRtl ? 'نقداً' : 'Espèces', amount: salesStats.cash, fill: '#10b981' },
                    { name: isRtl ? 'بطاقة' : 'Carte', amount: salesStats.card, fill: '#6366f1' },
                    { name: isRtl ? 'شيك' : 'Chèque', amount: salesStats.check, fill: '#f59e0b' },
                    { name: isRtl ? 'كريدي' : 'Crédit', amount: salesStats.debt, fill: '#ef4444' },
                    { name: isRtl ? 'محفظة' : 'Wallet', amount: salesStats.wallet, fill: '#8b5cf6' },
                  ].filter(d => d.amount > 0)}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <Tooltip formatter={(v: number) => [formatNumber(v) + ' DH']}
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px rgb(0 0 0/0.1)' }} />
                    <Bar dataKey="amount" radius={[6, 6, 0, 0]} barSize={40}>
                      {[0, 1, 2, 3, 4].map(i => <Cell key={i} fill={['#10b981', '#6366f1', '#f59e0b', '#ef4444', '#8b5cf6'][i]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
