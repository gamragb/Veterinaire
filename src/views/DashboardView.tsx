import React, { useState, useMemo, useEffect } from "react";
import * as XLSX from "xlsx";
import { translations, Language } from '../i18n';
import { 
  ShoppingCart, Package, BarChart3, Users, DollarSign, 
  TrendingUp, TrendingDown, AlertTriangle, Sparkles, BrainCircuit,
  ArrowUpRight, ArrowDownLeft, Store, Clock, ChevronRight, X,
  CreditCard, CheckCircle, FileText, Banknote, Tag, Download,
  Wallet, PieChart as PieChartIcon, Box, AlertOctagon, Activity, ShieldCheck, Calendar
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { AppData, Product, Sale, Client } from "../storage";
import { verifyLicenseKey } from "../licenseUtils";
import { analyzeStoreData, AIAnalysis } from "../geminiService";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from "recharts";
import { formatNumber, cn } from '../utils';

// Helper for debt status
export function getDebtStatus(client: any, isRtl: boolean) {
  if (!client.debt || client.debt <= 0 || !client.dueDate) return null;
  const due = new Date(client.dueDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  const diffTime = due.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    const absDays = Math.abs(diffDays);
    return {
      status: "overdue" as const, days: diffDays,
      label: isRtl ? `متأخر بـ ${absDays} يوم !` : `En retard de ${absDays} j !`,
      colorClass: "text-rose-600 bg-rose-50 border border-rose-100",
    };
  } else if (diffDays === 0) {
    return {
      status: "due_today" as const, days: 0,
      label: isRtl ? "يستحق اليوم !" : "Échéance Aujourd'hui !",
      colorClass: "text-amber-600 bg-amber-50 border border-amber-200 animate-pulse",
    };
  } else if (diffDays <= 3) {
    return {
      status: "near" as const, days: diffDays,
      label: isRtl ? `يستحق بعد ${diffDays} أيام` : `Échéance dans ${diffDays} j`,
      colorClass: "text-amber-600 bg-amber-50/50 border border-amber-200",
    };
  }
  return {
    status: "future" as const, days: diffDays,
    label: isRtl ? `متبقي ${diffDays} يوم` : `Reste ${diffDays} j`,
    colorClass: "text-slate-500 bg-slate-50 border border-slate-100",
  };
}

export function DashboardView({ appData, setAppData, t, isRtl, currentUser, setView, machineId }: { appData: AppData, setAppData: any, t: any, isRtl: boolean, currentUser?: any, setView: (v:string, filter?:string)=>void, machineId?: string }) {
  const [selectedDate, setSelectedDate] = useState<string>("");
  
  // Financial Periods Calculation
  const financialPeriods = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    
    // Helper to get start of week (Monday)
    const getStartOfWeek = (d: Date) => {
      const date = new Date(d);
      const day = date.getDay() || 7; 
      if (day !== 1) date.setHours(-24 * (day - 1));
      return date.toISOString().split('T')[0];
    };
    
    // Helper to get start of month
    const getStartOfMonth = (d: Date) => {
      const date = new Date(d);
      date.setDate(1);
      return date.toISOString().split('T')[0];
    };
    
    // Helper to get start of year
    const getStartOfYear = (d: Date) => {
      const date = new Date(d);
      date.setMonth(0, 1);
      return date.toISOString().split('T')[0];
    };

    const startOfWeek = getStartOfWeek(now);
    const startOfMonth = getStartOfMonth(now);
    const startOfYear = getStartOfYear(now);

    const calcForPeriod = (startDate: string, endDate: string | null = null) => {
      const sales = (appData.sales || []).filter(s => {
        const d = s.date.split('T')[0];
        if (endDate) return d >= startDate && d <= endDate;
        return d >= startDate;
      });

      let profit = 0;
      let cash = 0;
      let card = 0;
      let check = 0;
      let debt = 0;
      let wallet = 0;
      let discount = 0;

      let profitCash = 0;
      let profitCard = 0;
      let profitCheck = 0;
      let profitDebt = 0;
      let profitWallet = 0;

      sales.forEach(s => {
        const rawTotal = parseFloat(s.finalTotal as any) || 0;
        const isReturn = s.type === 'return' || rawTotal < 0;
        const absTotal = Math.abs(rawTotal);

        const saleProfitRaw = (s.items || []).reduce((acc, item) => {
          const pPrice = parseFloat(item.price as any) || 0;
          const pCost = parseFloat(item.costPrice as any) || 0;
          const pQty = Math.abs(parseFloat(item.qty as any) || 0);
          return acc + (pPrice - pCost) * pQty;
        }, 0);
        const pDiscount = Math.abs(parseFloat(s.discount as any) || 0);
        const finalSaleProfit = saleProfitRaw - pDiscount;
        const effectiveProfit = isReturn ? -Math.abs(finalSaleProfit) : finalSaleProfit;

        profit += effectiveProfit;
        discount += isReturn ? -pDiscount : pDiscount;

        let sCash = 0;
        let sCard = 0;
        let sCheck = 0;
        let sDebt = 0;
        let sWallet = 0;

        let pCash = 0;
        let pCard = 0;
        let pCheck = 0;
        let pDebt = 0;
        let pWallet = 0;
        
        if (s.paymentMethod === 'cash') {
          sCash = isReturn ? -absTotal : absTotal;
          pCash = effectiveProfit;
        } else if (s.paymentMethod === 'card') {
          sCard = isReturn ? -absTotal : absTotal;
          pCard = effectiveProfit;
        } else if (s.paymentMethod === 'wallet') {
          sWallet = isReturn ? -absTotal : absTotal;
          pWallet = effectiveProfit;
        } else if (s.paymentMethod === 'check') {
          const checkVal = Math.abs((s.checkAmount !== undefined && s.checkAmount > 0) ? s.checkAmount : absTotal);
          sCheck = isReturn ? -checkVal : checkVal;
          sDebt = (isReturn ? -absTotal : absTotal) - sCheck;
          const ratioCheck = absTotal > 0 ? Math.min(1, checkVal / absTotal) : 1;
          pCheck = effectiveProfit * ratioCheck;
          pDebt = effectiveProfit * (1 - ratioCheck);
        } else if (s.paymentMethod === 'credit') {
          const cashVal = Math.abs(s.paidAmount || 0);
          sCash = isReturn ? -cashVal : cashVal;
          sDebt = (isReturn ? -absTotal : absTotal) - sCash;
          const ratioCash = absTotal > 0 ? Math.min(1, cashVal / absTotal) : 0;
          pCash = effectiveProfit * ratioCash;
          pDebt = effectiveProfit * (1 - ratioCash);
        } else {
          sCash = isReturn ? -absTotal : absTotal;
          pCash = effectiveProfit;
        }
        
        cash += sCash;
        card += sCard;
        check += sCheck;
        debt += sDebt;
        wallet += sWallet;

        profitCash += pCash;
        profitCard += pCard;
        profitCheck += pCheck;
        profitDebt += pDebt;
        profitWallet += pWallet;
      });

      return { profit, cash, card, check, debt, wallet, discount, profitCash, profitCard, profitCheck, profitDebt, profitWallet };
    };

    return {
      today: calcForPeriod(todayStr, todayStr),
      week: calcForPeriod(startOfWeek),
      month: calcForPeriod(startOfMonth),
      year: calcForPeriod(startOfYear),
    };
  }, [appData.sales]);

  // Chart Data (Weekly if no date selected, Single day if date selected)
  const chartData = useMemo(() => {
    const computeForList = (daySales: any[]) => {
      let revenue = 0;
      let profit = 0;
      daySales.forEach(s => {
        const rawTotal = parseFloat(s.finalTotal as any) || 0;
        const isReturn = s.type === 'return' || rawTotal < 0;
        const absTotal = Math.abs(rawTotal);
        revenue += isReturn ? -absTotal : absTotal;

        const saleProfitRaw = (s.items || []).reduce((acc, item) => {
          const pPrice = parseFloat(item.price as any) || 0;
          const pCost = parseFloat(item.costPrice as any) || 0;
          const pQty = Math.abs(parseFloat(item.qty as any) || 0);
          return acc + (pPrice - pCost) * pQty;
        }, 0);
        const pDiscount = Math.abs(parseFloat(s.discount as any) || 0);
        const finalSaleProfit = saleProfitRaw - pDiscount;
        profit += isReturn ? -Math.abs(finalSaleProfit) : finalSaleProfit;
      });
      return { revenue, profit };
    };

    if (selectedDate) {
      const daySales = (appData.sales || []).filter(s => s.date.startsWith(selectedDate));
      const res = computeForList(daySales);
      return [{ date: selectedDate, revenue: res.revenue, profit: res.profit }];
    }

    const days = 7;
    const data = [];
    const now = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const daySales = (appData.sales || []).filter(s => s.date.startsWith(dateStr));
      const res = computeForList(daySales);
      data.push({ date: dateStr, revenue: res.revenue, profit: res.profit });
    }
    return data;
  }, [appData.sales, selectedDate]);

  // Top Products (All time if no date selected)
  const topProducts = useMemo(() => {
    const productSales: Record<string, {name:string, qty:number, revenue:number}> = {};
    const salesToUse = selectedDate ? (appData.sales || []).filter(s => s.date.startsWith(selectedDate)) : (appData.sales || []);
    
    salesToUse.forEach(s => {
      const rawTotal = parseFloat(s.finalTotal as any) || 0;
      const isReturn = s.type === 'return' || rawTotal < 0;
      s.items.forEach(item => {
        if (!productSales[item.productId]) {
          productSales[item.productId] = { name: item.name, qty: 0, revenue: 0 };
        }
        const absQty = Math.abs(parseFloat(item.qty as any) || 0);
        const absPrice = Math.abs(parseFloat(item.price as any) || 0);
        const qtyChange = isReturn ? -absQty : absQty;
        const revChange = isReturn ? -(absPrice * absQty) : (absPrice * absQty);
        productSales[item.productId].qty += qtyChange;
        productSales[item.productId].revenue += revChange;
      });
    });
    return Object.values(productSales).sort((a,b) => b.qty - a.qty).slice(0, 5);
  }, [appData.sales, selectedDate]);

  // Daily Products Sold (Today or Selected Date)
  const dailyProductsSold = useMemo(() => {
    const productSales: Record<string, {name:string, qty:number, revenue:number, profit:number}> = {};
    const targetDate = selectedDate || new Date().toISOString().split('T')[0];
    const salesToUse = (appData.sales || []).filter(s => s.date.startsWith(targetDate));
    
    salesToUse.forEach(s => {
      const rawTotal = parseFloat(s.finalTotal as any) || 0;
      const isReturn = s.type === 'return' || rawTotal < 0;
      s.items.forEach(item => {
        if (!productSales[item.productId]) {
          productSales[item.productId] = { name: item.name, qty: 0, revenue: 0, profit: 0 };
        }
        const absQty = Math.abs(parseFloat(item.qty as any) || 0);
        const absPrice = Math.abs(parseFloat(item.price as any) || 0);
        const absCost = Math.abs(parseFloat(item.costPrice as any) || 0);
        const qtyChange = isReturn ? -absQty : absQty;
        const revChange = isReturn ? -(absPrice * absQty) : (absPrice * absQty);
        const itemProfit = (absPrice - absCost) * absQty;
        const profChange = isReturn ? -Math.abs(itemProfit) : itemProfit;

        productSales[item.productId].qty += qtyChange;
        productSales[item.productId].revenue += revChange;
        productSales[item.productId].profit += profChange;
      });
    });
    return Object.values(productSales).filter(p => p.qty !== 0).sort((a,b) => b.qty - a.qty);
  }, [appData.sales, selectedDate]);

  // Selected Day Summary (Sales, Profit, Credit)
  const selectedDayStats = useMemo(() => {
    const targetDate = selectedDate || new Date().toISOString().split('T')[0];
    const salesToUse = (appData.sales || []).filter(s => s.date.startsWith(targetDate));
    
    let totalSales = 0;
    let totalProfit = 0;
    let totalCredit = 0;
    let profitCash = 0;
    let profitCard = 0;
    let profitCheck = 0;
    let profitDebt = 0;
    let profitWallet = 0;

    salesToUse.forEach(s => {
      const rawTotal = parseFloat(s.finalTotal as any) || 0;
      const isReturn = s.type === 'return' || rawTotal < 0;
      const absTotal = Math.abs(rawTotal);

      const saleProfitRaw = (s.items || []).reduce((acc, item) => {
        const pPrice = parseFloat(item.price as any) || 0;
        const pCost = parseFloat(item.costPrice as any) || 0;
        const pQty = Math.abs(parseFloat(item.qty as any) || 0);
        return acc + (pPrice - pCost) * pQty;
      }, 0);
      const pDiscount = Math.abs(parseFloat(s.discount as any) || 0);
      const finalSaleProfit = saleProfitRaw - pDiscount;
      const effectiveProfit = isReturn ? -Math.abs(finalSaleProfit) : finalSaleProfit;

      totalProfit += effectiveProfit;
      totalSales += isReturn ? -absTotal : absTotal;

      let pCash = 0;
      let pCard = 0;
      let pCheck = 0;
      let pDebt = 0;
      let pWallet = 0;

      if (s.paymentMethod === 'cash') {
        pCash = effectiveProfit;
      } else if (s.paymentMethod === 'card') {
        pCard = effectiveProfit;
      } else if (s.paymentMethod === 'wallet') {
        pWallet = effectiveProfit;
      } else if (s.paymentMethod === 'check') {
        const checkVal = Math.abs((s.checkAmount !== undefined && s.checkAmount > 0) ? s.checkAmount : absTotal);
        const sDebt = absTotal - checkVal;
        totalCredit += isReturn ? -sDebt : sDebt;
        const ratioCheck = absTotal > 0 ? Math.min(1, checkVal / absTotal) : 1;
        pCheck = effectiveProfit * ratioCheck;
        pDebt = effectiveProfit * (1 - ratioCheck);
      } else if (s.paymentMethod === 'credit') {
        const cashVal = Math.abs(s.paidAmount || 0);
        const sDebt = absTotal - cashVal;
        totalCredit += isReturn ? -sDebt : sDebt;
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

    return { date: targetDate, totalSales, totalProfit, totalCredit, profitCash, profitCard, profitCheck, profitDebt, profitWallet };
  }, [appData.sales, selectedDate]);

  // Alerts
  const lowStockItems = (appData.products || []).filter(p => p.qty <= (p.minQty || 5));
  const clientsWithDebt = (appData.clients || [])
    .filter(c => c.debt && c.debt > 0 && c.dueDate)
    .map(c => ({ client: c, status: getDebtStatus(c, isRtl) }))
    .filter(item => item.status && (item.status.status === 'overdue' || item.status.status === 'due_today' || item.status.status === 'near'))
    .sort((a, b) => (a.status?.days || 0) - (b.status?.days || 0));

  const costPriceErrors = useMemo(() => {
    return (appData.products || []).filter(p => {
      const c = parseFloat(p.costPrice as any) || 0;
      const pr = parseFloat(p.price as any) || 0;
      return c <= 0 || pr <= 0 || c > pr;
    });
  }, [appData.products]);

  // New Global KPIs
  const globalKpis = useMemo(() => {
    const clients = appData.clients || [];
    const products = appData.products || [];
    const suppliers = appData.suppliers || [];
    const sales = appData.sales || [];
    const stockAdjustments = appData.stockAdjustments || [];

    const totalPendingDebt = clients.reduce((sum, c) => sum + (c.debt || 0), 0);
    const debtClientsCount = clients.filter(c => (c.debt || 0) > 0).length;
    
    let totalStockValue = 0;
    let expectedProfit = 0;
    products.forEach(p => {
      const q = parseFloat(p.qty as any) > 0 ? parseFloat(p.qty as any) : 0;
      const cPrice = parseFloat(p.costPrice as any) || 0;
      const sPrice = parseFloat(p.price as any) || 0;
      totalStockValue += q * cPrice;
      expectedProfit += q * (sPrice - cPrice);
    });

    const totalSupplierDebt = suppliers.reduce((sum, s) => sum + (s.debt || 0), 0);
    const globalTotalSales = sales.reduce((sum, s) => sum + (s.finalTotal || 0), 0);
    
    const damagedGoodsValue = stockAdjustments
      .filter(a => a.type === 'damaged')
      .reduce((sum, a) => sum + (a.qty * (a.costPrice || 0)), 0);

    return { totalPendingDebt, debtClientsCount, totalStockValue, expectedProfit, totalSupplierDebt, globalTotalSales, damagedGoodsValue };
  }, [appData]);

  // Payment Methods Breakdown (All time if no date selected)
  const paymentMethodsStats = useMemo(() => {
    let cash = 0, card = 0, check = 0, debt = 0;
    const salesToUse = selectedDate ? (appData.sales || []).filter(s => s.date.startsWith(selectedDate)) : (appData.sales || []);

    salesToUse.forEach(s => {
      const rawTotal = parseFloat(s.finalTotal as any) || 0;
      const isReturn = s.type === 'return' || rawTotal < 0;
      const absTotal = Math.abs(rawTotal);

      if (s.paymentMethod === 'cash') cash += isReturn ? -absTotal : absTotal;
      else if (s.paymentMethod === 'card') card += isReturn ? -absTotal : absTotal;
      else if (s.paymentMethod === 'check') {
        const checkVal = Math.abs((s.checkAmount !== undefined && s.checkAmount > 0) ? s.checkAmount : absTotal);
        check += isReturn ? -checkVal : checkVal;
        const sDebt = absTotal - checkVal;
        debt += isReturn ? -sDebt : sDebt;
      } else if (s.paymentMethod === 'credit') {
        const cashVal = Math.abs(s.paidAmount || 0);
        cash += isReturn ? -cashVal : cashVal;
        const sDebt = absTotal - cashVal;
        debt += isReturn ? -sDebt : sDebt;
      }
    });
    const total = Math.abs(cash) + Math.abs(card) + Math.abs(check) + Math.abs(debt);
    return {
      cash: { amount: cash, pct: total ? (Math.abs(cash)/total)*100 : 0 },
      card: { amount: card, pct: total ? (Math.abs(card)/total)*100 : 0 },
      check: { amount: check, pct: total ? (Math.abs(check)/total)*100 : 0 },
      debt: { amount: debt, pct: total ? (Math.abs(debt)/total)*100 : 0 },
    };
  }, [appData.sales, selectedDate]);

  // Stock By Category
  const stockByCategory = useMemo(() => {
    const categories = appData.categories || [];
    const products = appData.products || [];
    const catMap: Record<string, number> = {};
    
    products.forEach(p => {
      if (p.qty > 0) {
        const catId = p.category || 'none';
        if (!catMap[catId]) catMap[catId] = 0;
        catMap[catId] += p.qty * (p.costPrice || 0);
      }
    });

    const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#f97316'];
    let colorIdx = 0;

    return Object.entries(catMap).map(([catId, value]) => {
      const cat = categories.find(c => c.id === catId);
      const name = cat ? cat.name : (isRtl ? 'بدون صنف' : 'Sans catégorie');
      const color = COLORS[colorIdx % COLORS.length];
      colorIdx++;
      return { name, value, color };
    }).sort((a,b) => b.value - a.value);
  }, [appData.products, appData.categories, isRtl]);

  // Subscription Details
  const licenseDetails = useMemo(() => {
    const key = appData.settings?.licenseKey;
    if (!key) return null;
    
    const res = verifyLicenseKey(key, machineId);
    if (!res.expiresAt) return null;
    
    const endDate = new Date(res.expiresAt);
    const today = new Date();
    // Normalize to start of day
    today.setHours(0, 0, 0, 0);
    endDate.setHours(0, 0, 0, 0);
    
    const diffTime = endDate.getTime() - today.getTime();
    const daysLeft = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    // Fallback to exactly 1 year before end date if no explicit creation date found
    const fallbackStartDate = new Date(endDate.getTime() - (365 * 86400000));
    // Usually admin user is created on install
    const firstUserDate = appData.users?.[0]?.createdAt ? new Date(appData.users[0].createdAt) : null;
    
    const startDate = firstUserDate || fallbackStartDate;
    
    return {
      startDate,
      endDate,
      daysLeft: Math.max(0, daysLeft)
    };
  }, [appData.settings?.licenseKey, appData.users]);

  // AI State
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AIAnalysis | null>(null);
  const [showAiModal, setShowAiModal] = useState(false);

  const handleAIEvaluation = async () => {
    setAiLoading(true);
    setShowAiModal(true);
    try {
      const response = await analyzeStoreData(null, appData.products, appData.sales, appData.settings?.geminiApiKey);
      setAiResult(response);
    } catch (err: any) {
      // ignore
    } finally {
      setAiLoading(false);
    }
  };

  const [dashboardTab, setDashboardTab] = useState<"overview" | "sales" | "products" | "clients" | "payments">("overview");

  const handleExportComprehensiveExcel = () => {
    const salesData = (appData.sales || []).map(sale => {
      const client = appData.clients?.find(c => c.id === sale.clientId);
      return {
        [isRtl ? "رقم الفاتورة" : "ID"]: sale.id,
        [isRtl ? "التاريخ" : "Date"]: new Date(sale.date).toLocaleString(isRtl ? "ar-MA" : "fr-FR"),
        [isRtl ? "الزبون" : "Client"]: client?.name || "—",
        [isRtl ? "طريقة السداد" : "Payment Method"]: sale.paymentMethod,
        [isRtl ? "المجموع الإجمالي" : "Total"]: sale.finalTotal || sale.total,
        [isRtl ? "التخفيض" : "Discount"]: sale.discount || 0
      };
    });

    const productsData = topProducts.map(p => ({
      [isRtl ? "المنتج" : "Product"]: p.name,
      [isRtl ? "الكمية المباعة" : "Qty Sold"]: p.qty,
      [isRtl ? "إجمالي المبيعات" : "Revenue"]: p.revenue
    }));

    const clientsData = (appData.clients || []).map(c => ({
      [isRtl ? "اسم الزبون" : "Client Name"]: c.name,
      [isRtl ? "رقم الهاتف" : "Phone"]: c.phone || "—",
      [isRtl ? "الديون المتبقية" : "Remaining Debt"]: c.debt || 0
    }));

    const wb = XLSX.utils.book_new();
    const wsSales = XLSX.utils.json_to_sheet(salesData);
    const wsProducts = XLSX.utils.json_to_sheet(productsData);
    const wsClients = XLSX.utils.json_to_sheet(clientsData);

    XLSX.utils.book_append_sheet(wb, wsSales, isRtl ? "المبيعات" : "Sales");
    XLSX.utils.book_append_sheet(wb, wsProducts, isRtl ? "المنتجات" : "Products");
    XLSX.utils.book_append_sheet(wb, wsClients, isRtl ? "الزبناء" : "Clients");

    XLSX.writeFile(wb, `GAMRA_Comprehensive_Report_${new Date().toISOString().split("T")[0]}.xlsx`);
  };

  const PeriodCard = ({ title, data }: any) => {
    const totalPayments = data.cash + data.card + data.check + data.debt + (data.wallet || 0);
    const cashPct = totalPayments ? (data.cash / totalPayments) * 100 : 0;
    const cardPct = totalPayments ? (data.card / totalPayments) * 100 : 0;
    const checkPct = totalPayments ? (data.check / totalPayments) * 100 : 0;
    const debtPct = totalPayments ? (data.debt / totalPayments) * 100 : 0;
    const walletPct = totalPayments ? ((data.wallet || 0) / totalPayments) * 100 : 0;

    return (
      <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-lg transition-all duration-300 flex flex-col justify-between">
        <div className="absolute -top-10 -right-10 w-40 h-40 bg-emerald-50 rounded-full blur-3xl opacity-50 group-hover:bg-emerald-100 transition-colors"></div>
        
        {/* Header & Profit */}
        <div className="relative z-10 mb-4">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-[10px] sm:text-xs font-black text-slate-400 tracking-widest uppercase">{title}</h4>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${data.profit >= 0 ? 'bg-emerald-50 text-emerald-500' : 'bg-rose-50 text-rose-500'}`}>
              {data.profit >= 0 ? <TrendingUp size={16} strokeWidth={3} /> : <TrendingDown size={16} strokeWidth={3} />}
            </div>
          </div>
          <div className="flex items-baseline gap-1" dir="ltr">
            <h2 className={`text-3xl font-black tracking-tighter ${data.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{formatNumber(Math.abs(data.profit))}</h2>
            <span className="text-sm font-bold text-slate-400" dir="ltr">DH</span>
          </div>
        </div>

        {/* Profit Breakdown (Cash vs Credit) */}
        <div className="relative z-10 grid grid-cols-2 gap-2 my-3 bg-gradient-to-r from-emerald-500/10 via-slate-50 to-rose-500/10 p-3 rounded-2xl border border-slate-200/80 shadow-inner">
          <div className="flex flex-col">
            <span className="text-[10px] sm:text-[11px] font-black text-emerald-700 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
              {isRtl ? "ربح الكاش (محقق)" : "Bénéfice Réalisé (Cash)"}
            </span>
            <span className="text-sm sm:text-base font-black text-emerald-700 mt-0.5" dir="ltr">
              {formatNumber(data.profitCash || 0)} <span className="text-[10px] font-bold text-emerald-600">DH</span>
            </span>
          </div>
          <div className="flex flex-col border-s-2 border-slate-200/80 ps-3">
            <span className="text-[10px] sm:text-[11px] font-black text-rose-700 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500 inline-block"></span>
              {isRtl ? "ربح الكريدي (ديون)" : "Bénéfice Crédit"}
            </span>
            <span className="text-sm sm:text-base font-black text-rose-700 mt-0.5" dir="ltr">
              {formatNumber(data.profitDebt || 0)} <span className="text-[10px] font-bold text-rose-600">DH</span>
            </span>
          </div>
        </div>

        {/* Progress Bar Segment & Sales Distribution Label */}
        <p className="relative z-10 text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{isRtl ? "توزيع المبيعات والمقبوضات:" : "Répartition du Chiffre d'Affaires:"}</p>
        <div className="relative z-10 w-full h-2 rounded-full bg-slate-100 flex overflow-hidden mb-3">
          {cashPct > 0 && <div style={{width: `${cashPct}%`}} className="bg-emerald-500 h-full" title="Espèces" />}
          {cardPct > 0 && <div style={{width: `${cardPct}%`}} className="bg-emerald-500 h-full" title="Carte" />}
          {checkPct > 0 && <div style={{width: `${checkPct}%`}} className="bg-amber-500 h-full" title="Chèque" />}
          {debtPct > 0 && <div style={{width: `${debtPct}%`}} className="bg-rose-500 h-full" title="Dette" />}
          {walletPct > 0 && <div style={{width: `${walletPct}%`}} className="bg-purple-500 h-full" title="Portefeuille" />}
        </div>

        {/* Detailed Stats Grid */}
        <div className="relative z-10 grid grid-cols-2 gap-2">
          <div className="flex items-center justify-between bg-slate-50/50 p-2 rounded-lg border border-slate-100/50">
            <span className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-emerald-600/80">
              <Banknote size={12} strokeWidth={3} /> {isRtl ? "كاش" : "Espèces"}
            </span>
            <span className="text-[10px] sm:text-[11px] font-black text-emerald-700" dir="ltr">{formatNumber(data.cash)} DH</span>
          </div>
          <div className="flex items-center justify-between bg-slate-50/50 p-2 rounded-lg border border-slate-100/50">
            <span className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-emerald-600/80">
              <CreditCard size={12} strokeWidth={3} /> {isRtl ? "بطاقة" : "Carte"}
            </span>
            <span className="text-[10px] sm:text-[11px] font-black text-emerald-700" dir="ltr">{formatNumber(data.card)} DH</span>
          </div>
          <div className="flex items-center justify-between bg-slate-50/50 p-2 rounded-lg border border-slate-100/50">
            <span className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-amber-600/80">
              <FileText size={12} strokeWidth={3} /> {isRtl ? "شيك" : "Chèque"}
            </span>
            <span className="text-[10px] sm:text-[11px] font-black text-amber-700" dir="ltr">{formatNumber(data.check)} DH</span>
          </div>
          <div className="flex items-center justify-between bg-slate-50/50 p-2 rounded-lg border border-slate-100/50">
            <span className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-rose-600/80">
              <Clock size={12} strokeWidth={3} /> {isRtl ? "ديون" : "Dette"}
            </span>
            <span className="text-[10px] sm:text-[11px] font-black text-rose-700" dir="ltr">{formatNumber(data.debt)} DH</span>
          </div>
          {(data.wallet || 0) !== 0 && (
            <div className="flex items-center justify-between col-span-2 bg-slate-50/50 p-2 rounded-lg border border-slate-100/50">
              <span className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-purple-600/80">
                <Wallet size={12} strokeWidth={3} /> {isRtl ? "محفظة" : "Portefeuille"}
              </span>
              <span className="text-[10px] sm:text-[11px] font-black text-purple-700" dir="ltr">{formatNumber(data.wallet)} DH</span>
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="relative z-10 h-px w-full bg-slate-100 my-4"></div>

        {/* Discount */}
        <div className="relative z-10 flex items-center justify-between bg-purple-50/50 rounded-xl p-2 -mx-2">
          <span className="flex items-center gap-1.5 text-[10px] sm:text-xs font-bold text-purple-600/80 uppercase tracking-wider">
            <Tag size={12} strokeWidth={3} /> {isRtl ? "إجمالي التخفيضات" : "Remise Totale"}
          </span>
          <span className="text-[10px] sm:text-xs font-black text-purple-700" dir="ltr">{formatNumber(data.discount)} DH</span>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50/50 p-4 md:p-8 space-y-6 pb-24" dir={isRtl ? "rtl" : "ltr"}>
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.3em] block mb-1">
            {isRtl ? "محرك الإدارة المالية الموحد" : "UNIFIED FINANCIAL ENGINE"}
          </span>
          <h1 className="text-3xl font-black tracking-tight text-slate-900 italic">
            {isRtl ? "التقارير والتحليلات الشاملة" : "Comprehensive Analytics & Reports"}
          </h1>
          <p className="text-slate-500 font-medium text-xs mt-1">
            {new Date().toLocaleDateString(isRtl ? 'ar-MA' : 'fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button 
            onClick={handleExportComprehensiveExcel}
            className="flex items-center gap-2 bg-emerald-600 text-white font-black text-xs px-5 py-3 rounded-xl hover:bg-emerald-700 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
          >
            <Download size={16} />
            {isRtl ? "تصدير التقرير الشامل (Excel)" : "Export Excel"}
          </button>

          <button 
            onClick={handleAIEvaluation}
            className="flex items-center gap-2 bg-gradient-to-r from-indigo-500 to-purple-500 text-white font-black text-xs px-5 py-3 rounded-xl hover:from-indigo-600 hover:to-purple-600 transition-all shadow-lg shadow-indigo-500/20 cursor-pointer"
          >
            <Sparkles size={16} />
            {isRtl ? "المساعد الذكي" : "Ask AI"}
          </button>
        </div>
      </div>

      {/* Interactive Tabs Bar */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200/80 shadow-sm">
        <button
          onClick={() => setDashboardTab("overview")}
          className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all ${
            dashboardTab === "overview"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          {isRtl ? "نظرة عامة والتنبيهات" : "Overview & Alerts"}
        </button>

        <button
          onClick={() => setDashboardTab("sales")}
          className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all ${
            dashboardTab === "sales"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          {isRtl ? "تطور المبيعات والأرباح" : "Sales & Profit Evolution"}
        </button>

        <button
          onClick={() => setDashboardTab("products")}
          className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all ${
            dashboardTab === "products"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          {isRtl ? "أداء المنتجات والتصنيفات" : "Top Products"}
        </button>

        <button
          onClick={() => setDashboardTab("clients")}
          className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all ${
            dashboardTab === "clients"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          {isRtl ? "الزبناء والديون" : "Clients & Debts"}
        </button>

        <button
          onClick={() => setDashboardTab("payments")}
          className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all ${
            dashboardTab === "payments"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          {isRtl ? "توزيع طرق الدفع" : "Payment Methods"}
        </button>
      </div>

      {/* Quick KPIs Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        {[
          { title: isRtl ? 'ديون العملاء' : 'Créances', value: formatNumber(globalKpis.totalPendingDebt), icon: Users, color: 'text-indigo-600', bg: 'bg-indigo-50' },
          { title: isRtl ? 'الربح المتوقع' : 'Bénéfice attendu', value: formatNumber(globalKpis.expectedProfit), icon: TrendingUp, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { title: isRtl ? 'قيمة المخزون' : 'Valeur Stock', value: formatNumber(globalKpis.totalStockValue), icon: Box, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { title: isRtl ? 'سلع تالفة' : 'Damaged Goods', value: formatNumber(globalKpis.damagedGoodsValue), icon: AlertTriangle, color: 'text-amber-600', bg: 'bg-amber-50' },
          { title: isRtl ? 'إجمالي المبيعات' : 'Ventes Totales', value: formatNumber(globalKpis.globalTotalSales), icon: Activity, color: 'text-purple-600', bg: 'bg-purple-50' }
        ].map((kpi, i) => (
          <div key={i} className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex flex-col justify-center gap-2 hover:shadow-md transition-shadow relative overflow-hidden group">
            <div className={`absolute -right-4 -top-4 w-16 h-16 ${kpi.bg} rounded-full blur-2xl opacity-50 group-hover:opacity-100 transition-opacity`}></div>
            <div className={`w-8 h-8 rounded-xl ${kpi.bg} ${kpi.color} flex items-center justify-center relative z-10`}>
              <kpi.icon size={16} strokeWidth={3} />
            </div>
            <div className="relative z-10" dir="ltr">
              <p className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-widest text-right">{kpi.title}</p>
              <h4 className="text-base sm:text-lg font-black text-slate-800 text-right">{kpi.value} <span className="text-[10px] text-slate-400" dir="ltr">DH</span></h4>
            </div>
          </div>
        ))}
      </div>

      {/* TAB 1: OVERVIEW & ALERTS */}
      {dashboardTab === "overview" && (
        <div className="space-y-6">
          {costPriceErrors.length > 0 && (
            <div className="bg-rose-50 border-2 border-rose-400 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4 animate-pulse">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500 text-white flex items-center justify-center shrink-0">
                  <AlertTriangle size={24} />
                </div>
                <div>
                  <h4 className="text-sm font-black text-rose-900">
                    {isRtl ? `تنبيه هام: تم اكتشاف (${costPriceErrors.length}) منتجات بها سعر الشراء أكبر من سعر البيع أو أحد الأسعار يساوي 0!` : `Alerte: (${costPriceErrors.length}) produits avec un prix d'achat supérieur au prix de vente ou égal à 0!`}
                  </h4>
                  <p className="text-xs text-rose-700 font-bold mt-0.5">
                    {isRtl ? "هذا الخطأ أو النقص في إدخال ثمن الشراء أو البيع (0 DH) يؤدي لعرض أرباح غير دقيقة أو سلبية في الإحصائيات. يرجى تصحيح أسعار المنتجات من إدارة المخزون." : "Cette erreur ou absence de prix (0 DH) entraîne un calcul incorrect du bénéfice. Veuillez corriger les prix dans le stock."}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setView('stock', 'priceError')}
                className="px-4 py-2.5 bg-rose-600 text-white rounded-xl text-xs font-black shadow hover:bg-rose-700 transition-all shrink-0 cursor-pointer"
              >
                {isRtl ? "الذهاب للمخزون لتصحيحها" : "Corriger dans le Stock"}
              </button>
            </div>
          )}

          {/* Financial Periods Row */}
          <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-3 gap-6">
            <PeriodCard title={isRtl ? "أرباح الأسبوع" : "Bénéfice de la Semaine"} data={financialPeriods.week} />
            <PeriodCard title={isRtl ? "أرباح الشهر" : "Bénéfice du Mois"} data={financialPeriods.month} />
            <PeriodCard title={isRtl ? "أرباح السنة" : "Bénéfice de l'Année"} data={financialPeriods.year} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Notifications Center (Span 2) */}
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-100 shadow-sm p-0 overflow-hidden flex flex-col h-[480px]">
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <h3 className="text-lg font-black text-slate-800 flex items-center gap-2">
                  <AlertTriangle className="text-rose-500" /> {isRtl ? "التنبيهات العاجلة (المخزون والديون)" : "Urgent Alerts (Stock & Debts)"}
                </h3>
                <span className="bg-rose-100 text-rose-600 text-xs font-black px-2.5 py-1 rounded-full">
                  {lowStockItems.length + clientsWithDebt.length}
                </span>
              </div>
              <div className="overflow-y-auto flex-1 p-4 space-y-3 custom-scrollbar">
                {clientsWithDebt.length === 0 && lowStockItems.length === 0 && (
                  <div className="text-center py-10 text-slate-400 font-medium">
                    {isRtl ? "لا توجد تنبيهات عاجلة" : "Aucune alerte urgente"}
                  </div>
                )}
                
                {/* Debt Alerts */}
                {clientsWithDebt.map((item, idx) => (
                  <div key={`debt-${idx}`} className={cn("p-4 rounded-xl flex items-center justify-between gap-3 border", item.status?.colorClass || "border-slate-100 bg-slate-50")}>
                    <div className="flex items-center gap-3">
                      <Clock className="shrink-0 text-rose-500" size={18} />
                      <div>
                        <h4 className="font-bold text-sm text-slate-900 mb-0.5">{item.client.name}</h4>
                        <p className="text-xs font-medium text-slate-500">{item.status?.label}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-black text-base text-rose-600" dir="ltr">{formatNumber(item.client.debt || 0)} DH</span>
                      <button onClick={() => setView('clients')} className="px-3 py-1.5 bg-white rounded-lg text-xs font-bold shadow-sm hover:bg-slate-50 transition-all border border-slate-200">
                        {isRtl ? "عرض الزبون" : "Voir client"}
                      </button>
                    </div>
                  </div>
                ))}

                {/* Stock Alerts */}
                {lowStockItems.map((item, idx) => (
                  <div key={`stock-${idx}`} className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Package className="shrink-0 text-slate-400" size={18} />
                      <div>
                        <h4 className="font-bold text-sm text-slate-800">{item.name}</h4>
                        <span className="text-xs font-bold text-rose-600">{isRtl ? "الكمية المتبقية:" : "Qté restante:"} {item.qty}</span>
                      </div>
                    </div>
                    <button onClick={() => setView('stock', 'lowStock')} className="px-3 py-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-bold hover:bg-indigo-100 transition-all">
                      {isRtl ? "تزود بالمخزون" : "Approvisionner"}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Right column: Donut + Subscription */}
            <div className="space-y-6">
              {/* Stock By Category Donut */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
                 <h3 className="text-sm font-black text-slate-800 mb-6 flex items-center gap-2 uppercase tracking-widest">
                   <PieChartIcon className="text-indigo-500 w-5 h-5" /> 
                   {isRtl ? "قيمة المخزون حسب الصنف" : "Valeur du stock par catégorie"}
                 </h3>
                 <div className="h-[200px]">
                   <ResponsiveContainer width="100%" height="100%">
                     <PieChart>
                       <Pie data={stockByCategory} innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                         {stockByCategory.map((entry, index) => (
                           <Cell key={`cell-${index}`} fill={entry.color} />
                         ))}
                       </Pie>
                       <Tooltip 
                         formatter={(val: number) => formatNumber(val) + ' DH'} 
                         contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                       />
                     </PieChart>
                   </ResponsiveContainer>
                 </div>
                 <div className="flex flex-wrap gap-2 justify-center mt-4">
                   {stockByCategory.map((entry, index) => (
                     <div key={index} className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500">
                       <span className="w-2.5 h-2.5 rounded-full" style={{backgroundColor: entry.color}}></span>
                       {entry.name}
                     </div>
                   ))}
                 </div>
              </div>

              {/* Subscription Status Card */}
              {licenseDetails && (
                <div className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl border border-indigo-400 shadow-lg p-6 relative overflow-hidden text-white">
                  <div className="absolute -top-10 -right-10 w-32 h-32 bg-white rounded-full blur-3xl opacity-10"></div>
                  <h3 className="text-sm font-black mb-4 flex items-center gap-2 uppercase tracking-widest text-indigo-50">
                    <ShieldCheck className="w-5 h-5 text-indigo-200" /> 
                    {isRtl ? "حالة الاشتراك" : "Statut de l'abonnement"}
                  </h3>
                  
                  <div className="flex flex-col gap-4 relative z-10">
                    <div className="flex items-center justify-between">
                      <div className="flex flex-col">
                        <span className="text-[10px] font-bold text-indigo-200 uppercase tracking-wider">{isRtl ? "تاريخ التفعيل" : "Date d'activation"}</span>
                        <span className="font-black text-lg">
                          {licenseDetails.startDate.toLocaleDateString(isRtl ? 'ar-MA' : 'fr-FR')}
                        </span>
                      </div>
                      <div className="flex flex-col text-right">
                        <span className="text-[10px] font-bold text-indigo-200 uppercase tracking-wider">{isRtl ? "تاريخ الانتهاء" : "Date d'expiration"}</span>
                        <span className="font-black text-lg">
                          {licenseDetails.endDate.toLocaleDateString(isRtl ? 'ar-MA' : 'fr-FR')}
                        </span>
                      </div>
                    </div>
                    
                    <div className="bg-black/20 rounded-xl p-4 flex items-center justify-between mt-2 border border-white/10 backdrop-blur-sm">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                          <Calendar className="w-5 h-5 text-white" />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-indigo-100">{isRtl ? "المدة المتبقية" : "Temps restant"}</span>
                          <span className="text-2xl font-black">
                            {licenseDetails.daysLeft} {isRtl ? "يوم" : "Jours"}
                          </span>
                        </div>
                      </div>
                      {licenseDetails.daysLeft <= 15 && (
                        <span className="text-[10px] font-black bg-rose-500 text-white px-3 py-1.5 rounded-full animate-pulse">
                          {isRtl ? "تجديد قريب" : "Renouveler"}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SALES & PROFIT EVOLUTION */}
      {dashboardTab === "sales" && (
        <div className="space-y-6">
          {/* Date Filter & Selected Day Summary Banner */}
          <div className="flex flex-col xl:flex-row xl:items-center gap-6 bg-white rounded-3xl border border-slate-100 p-6 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-50 rounded-full blur-3xl opacity-50 pointer-events-none"></div>
            
            <div className="flex flex-col gap-3 relative z-10 xl:w-1/3 xl:border-r xl:border-slate-100 xl:pr-6" dir={isRtl ? "rtl" : "ltr"}>
              <label className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
                <Calendar className="w-5 h-5 text-indigo-500" />
                {isRtl ? "تصفية حسب التاريخ" : "Filtrer par date"}
              </label>
              <input 
                type="date" 
                value={selectedDate || new Date().toISOString().split('T')[0]} 
                onChange={(e) => setSelectedDate(e.target.value)} 
                className="bg-slate-50 border-2 border-slate-200 rounded-xl px-4 py-3 text-lg focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none transition-all font-black text-slate-700 w-full cursor-pointer"
              />
              {selectedDate && (
                <button 
                  onClick={() => setSelectedDate("")}
                  className="text-[11px] font-bold text-rose-500 hover:text-rose-600 transition-colors uppercase tracking-widest text-right mt-1"
                >
                  {isRtl ? "العودة لتاريخ اليوم" : "Retour à aujourd'hui"}
                </button>
              )}
            </div>

            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 relative z-10" dir={isRtl ? "rtl" : "ltr"}>
              <div className="bg-indigo-50/50 rounded-2xl p-4 border border-indigo-100 flex flex-col justify-center">
                <p className="text-[11px] font-bold text-indigo-600/80 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <Banknote size={14} /> {isRtl ? "إجمالي مبيعات اليوم" : "Ventes du jour"}
                </p>
                <h3 className="text-xl sm:text-2xl font-black text-indigo-700" dir="ltr">{formatNumber(selectedDayStats.totalSales)} DH</h3>
              </div>
              
              <div className="bg-emerald-50/50 rounded-2xl p-4 border border-emerald-100 flex flex-col justify-center">
                <p className="text-[11px] font-bold text-emerald-600/80 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <TrendingUp size={14} /> {isRtl ? "صافي الأرباح الكلي" : "Bénéfice net total"}
                </p>
                <h3 className="text-xl sm:text-2xl font-black text-emerald-700" dir="ltr">{formatNumber(selectedDayStats.totalProfit)} DH</h3>
              </div>

              <div className="bg-emerald-500/10 rounded-2xl p-4 border border-emerald-200 flex flex-col justify-center shadow-sm">
                <p className="text-[11px] font-black text-emerald-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  {isRtl ? "ربح الكاش (محقق)" : "Bénéfice Réalisé (Cash)"}
                </p>
                <h3 className="text-xl sm:text-2xl font-black text-emerald-700" dir="ltr">{formatNumber(selectedDayStats.profitCash)} DH</h3>
              </div>

              <div className="bg-rose-50/80 rounded-2xl p-4 border border-rose-200 flex flex-col justify-center shadow-sm">
                <p className="text-[11px] font-black text-rose-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <Clock size={14} /> {isRtl ? "ربح الكريدي (ديون)" : "Bénéfice Crédit"}
                </p>
                <h3 className="text-xl sm:text-2xl font-black text-rose-700" dir="ltr">{formatNumber(selectedDayStats.profitDebt)} DH</h3>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
              <h3 className="text-lg font-black text-slate-800 mb-6 flex items-center gap-2">
                <BarChart3 className="text-indigo-500" /> {isRtl ? "رسم بياني: المبيعات والأرباح" : "Sales & Profit Chart"}
              </h3>
              <div className="h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fontSize: 12, fill: '#94a3b8'}} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{fontSize: 12, fill: '#94a3b8'}} />
                    <Tooltip 
                      contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                    />
                    <Bar dataKey="revenue" name={isRtl ? "المبيعات" : "Ventes"} fill="#6366f1" radius={[4, 4, 0, 0]} barSize={20} />
                    <Bar dataKey="profit" name={isRtl ? "الأرباح" : "Bénéfice"} fill="#10b981" radius={[4, 4, 0, 0]} barSize={20} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Daily Products Sold */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <h3 className="text-lg font-black text-slate-800 flex items-center gap-2">
                  <Package className="text-indigo-500" /> 
                  {isRtl 
                    ? (selectedDate ? `مبيعات وأرباح يوم ${selectedDate} حسب المنتج` : "مبيعات وأرباح اليوم حسب المنتج") 
                    : (selectedDate ? `Sales & Profit on ${selectedDate} by Product` : "Today's Sales & Profit by Product")}
                </h3>
              </div>
              <div className="space-y-3 max-h-[320px] overflow-y-auto pr-2 custom-scrollbar">
                {dailyProductsSold.map((p, idx) => (
                  <div key={idx} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl border border-slate-100 hover:border-indigo-100 hover:bg-indigo-50/30 transition-all gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-black">
                        #{idx + 1}
                      </div>
                      <div>
                        <p className="font-bold text-slate-800">{p.name}</p>
                        <p className="text-xs font-semibold text-slate-500">{p.qty} {isRtl ? "وحدة مباعة" : "unités vendues"}</p>
                      </div>
                    </div>
                    <div className="flex flex-col sm:items-end text-right gap-1">
                      <div className="flex items-center justify-end gap-2 text-xs font-semibold text-slate-500">
                        {isRtl ? "المبيعات:" : "Revenue:"} <span className="font-bold text-slate-700" dir="ltr">{formatNumber(p.revenue)} DH</span>
                      </div>
                      <div className={`flex items-center justify-end gap-2 text-sm font-black ${p.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {isRtl ? "الربح الصافي:" : "Net Profit:"} <span dir="ltr">{p.profit > 0 ? '+' : ''}{formatNumber(p.profit)} DH</span>
                      </div>
                    </div>
                  </div>
                ))}
                {dailyProductsSold.length === 0 && (
                  <div className="text-center py-8">
                    <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-3">
                      <Package className="w-8 h-8 text-slate-300" />
                    </div>
                    <p className="text-slate-500 font-bold">{isRtl ? "لا توجد مبيعات في هذا التاريخ" : "No sales on this date"}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: TOP PRODUCTS & CATEGORIES */}
      {dashboardTab === "products" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
            <h3 className="text-lg font-black text-slate-800 mb-6 flex items-center gap-2">
              <Sparkles className="text-amber-500" /> {isRtl ? "المنتجات الأكثر مبيعاً وإيراداً" : "Top Best Selling Products"}
            </h3>
            <div className="space-y-3">
              {topProducts.map((p, idx) => (
                <div key={idx} className="flex items-center justify-between p-4 rounded-xl bg-slate-50/70 hover:bg-indigo-50/50 border border-slate-100 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-black text-base shadow-md shadow-indigo-600/20">
                      #{idx + 1}
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-base">{p.name}</p>
                      <p className="text-xs font-bold text-slate-500 mt-0.5">{p.qty} {isRtl ? "وحدة مباعة في الفواتير" : "unités vendues"}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-slate-400">{isRtl ? "المجموع:" : "Total:"}</p>
                    <p className="font-black text-slate-900 text-lg" dir="ltr">{formatNumber(p.revenue)} DH</p>
                  </div>
                </div>
              ))}
              {topProducts.length === 0 && (
                <p className="text-center text-slate-400 py-12 font-medium">{isRtl ? "لا توجد مبيعات مسجلة حتى الآن" : "Aucune vente"}</p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
             <h3 className="text-sm font-black text-slate-800 mb-6 flex items-center gap-2 uppercase tracking-widest">
               <PieChartIcon className="text-indigo-500 w-5 h-5" /> 
               {isRtl ? "قيمة المخزون حسب الصنف" : "Valeur du stock par catégorie"}
             </h3>
             <div className="h-[260px]">
               <ResponsiveContainer width="100%" height="100%">
                 <PieChart>
                   <Pie data={stockByCategory} innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                     {stockByCategory.map((entry, index) => (
                       <Cell key={`cell-${index}`} fill={entry.color} />
                     ))}
                   </Pie>
                   <Tooltip 
                     formatter={(val: number) => formatNumber(val) + ' DH'} 
                     contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                   />
                 </PieChart>
               </ResponsiveContainer>
             </div>
             <div className="flex flex-wrap gap-2 justify-center mt-4">
               {stockByCategory.map((entry, index) => (
                 <div key={index} className="flex items-center gap-1.5 text-xs font-bold text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100">
                   <span className="w-3 h-3 rounded-full" style={{backgroundColor: entry.color}}></span>
                   {entry.name}
                 </div>
               ))}
             </div>
          </div>
        </div>
      )}

      {/* TAB 4: CLIENTS & DEBTS */}
      {dashboardTab === "clients" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Supplier Debt Card */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-8 flex flex-col items-center justify-center relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-br from-rose-50 to-orange-50 opacity-50"></div>
            <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-rose-200 rounded-full blur-3xl opacity-30 group-hover:bg-rose-300 transition-colors"></div>
            
            <div className="relative z-10 text-center">
              <p className="text-sm font-black text-rose-500 uppercase tracking-widest mb-4">
                {isRtl ? "إجمالي ديون الموردين (السلع المشتراة بالكريدي)" : "Dette Totale Fournisseurs"}
              </p>
              <h2 className="text-5xl font-black text-slate-800 tracking-tighter mb-2" dir="ltr">
                {formatNumber(globalKpis.totalSupplierDebt)}
              </h2>
              <p className="text-xl font-bold text-slate-400">DH</p>
              
              <button 
                onClick={() => setView('stock')} 
                className="mt-8 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-rose-600 text-white font-black text-xs hover:bg-rose-700 shadow-lg shadow-rose-600/20 transition-all cursor-pointer"
              >
                 <AlertTriangle className="w-4 h-4" />
                 {isRtl ? "إدارة ديون الموردين في المخزون" : "Gérer les dettes fournisseurs"}
              </button>
            </div>
          </div>

          {/* Client Debts List */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-100 shadow-sm p-6 flex flex-col">
            <div className="border-b border-slate-100 pb-4 mb-4 flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-800 flex items-center gap-2">
                <Users className="text-indigo-600" /> {isRtl ? "قائمة الزبناء الذين عليهم ديون متبقية" : "Clients with Outstanding Debt"}
              </h3>
              <span className="bg-indigo-100 text-indigo-700 text-xs font-black px-3 py-1 rounded-full">
                {clientsWithDebt.length} {isRtl ? "زبون" : "Clients"}
              </span>
            </div>

            <div className="space-y-3 overflow-y-auto max-h-[500px] custom-scrollbar pr-2">
              {clientsWithDebt.length === 0 ? (
                <div className="text-center py-16 text-slate-400 font-bold">
                  <CheckCircle className="w-12 h-12 mx-auto mb-3 text-emerald-500" />
                  {isRtl ? "ممتاز! لا توجد ديون مسجلة على الزبناء حالياً." : "Aucune dette client !"}
                </div>
              ) : (
                clientsWithDebt.map((item, idx) => (
                  <div key={idx} className={cn("p-4 rounded-xl flex items-center justify-between border", item.status?.colorClass || "border-slate-100 bg-slate-50")}>
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center font-black text-slate-700 shadow-sm">
                        <Users size={20} className="text-indigo-600" />
                      </div>
                      <div>
                        <h4 className="font-bold text-base text-slate-900">{item.client.name}</h4>
                        <p className="text-xs font-medium text-slate-500">{item.client.phone || (isRtl ? "بدون هاتف" : "Sans téléphone")}</p>
                        <span className="inline-block mt-1 text-[11px] font-bold px-2 py-0.5 rounded bg-white/80 shadow-sm">
                          {item.status?.label || (isRtl ? "دين قائم" : "Dette active")}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-[11px] font-bold text-slate-400">{isRtl ? "المبلغ المطلوب:" : "Montant:"}</p>
                        <p className="font-black text-xl text-rose-600" dir="ltr">{formatNumber(item.client.debt || 0)} DH</p>
                      </div>
                      <button 
                        onClick={() => setView('clients')} 
                        className="px-4 py-2.5 bg-indigo-600 text-white rounded-xl font-bold text-xs hover:bg-indigo-700 shadow-md shadow-indigo-600/20 transition-all"
                      >
                        {isRtl ? "سداد / تفاصيل" : "Gérer"}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: PAYMENT METHODS BREAKDOWN */}
      {dashboardTab === "payments" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
            <h3 className="text-base font-black text-slate-800 mb-6 flex items-center gap-2 uppercase tracking-widest">
              <Wallet className="text-emerald-500 w-5 h-5" /> 
              {isRtl ? "توزيع طرق ووسائل الدفع في المقبوضات" : "Moyens de paiement utilisés"}
            </h3>
            <div className="space-y-4">
              {[
                { label: isRtl ? 'ديون غير مقبوضة بعد (كريدي)' : 'Dette', data: paymentMethodsStats.debt, icon: Clock, color: 'text-rose-600', bg: 'bg-rose-50', bar: 'bg-rose-500' },
                { label: isRtl ? 'مداخيل نقدية (كاش)' : 'Espèces', data: paymentMethodsStats.cash, icon: Banknote, color: 'text-emerald-600', bg: 'bg-emerald-50', bar: 'bg-emerald-500' },
              ].sort((a,b) => b.data.amount - a.data.amount).map((item, i) => (
                <div key={i} className="flex flex-col gap-2 p-4 rounded-xl bg-slate-50/70 hover:bg-slate-50 transition-colors border border-slate-100">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-12 h-12 rounded-xl ${item.bg} ${item.color} flex items-center justify-center shadow-sm`}>
                        <item.icon size={22} strokeWidth={2.5} />
                      </div>
                      <div>
                        <p className="font-bold text-slate-900 text-base">{item.label}</p>
                        <p className="text-xs font-bold text-slate-500 mt-0.5">{isRtl ? "النسبة من الإجمالي:" : "Part:"} {item.data.pct.toFixed(1)}%</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-black text-slate-900 text-lg" dir="ltr">{formatNumber(item.data.amount)}</p>
                      <p className="text-xs font-bold text-slate-400">DH</p>
                    </div>
                  </div>
                  <div className="w-full h-2.5 bg-slate-200/80 rounded-full overflow-hidden mt-1">
                    <div className={`h-full ${item.bar} rounded-full transition-all duration-500`} style={{width: `${item.data.pct}%`}}></div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white rounded-2xl shadow-xl p-8 flex flex-col justify-between relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 text-xs font-black uppercase tracking-wider mb-4">
                {isRtl ? "ملخص السيولة المالية" : "Financial Liquidity Summary"}
              </span>
              <h3 className="text-2xl font-black mb-2">{isRtl ? "تحليل السيولة والمداخيل الفعلية" : "Actual Cash Flow Analysis"}</h3>
              <p className="text-slate-300 text-sm leading-relaxed">
                {isRtl 
                  ? "يُظهر هذا التحليل توزيع أموالك بين المقبوضات الفورية (الكاش) والمبالغ التي لا تزال في ذمة الزبناء على شكل ديون (كريدي). يساعدك هذا في معرفة حجم السيولة النقدية المتوفرة في صندوق متجرك بدقة."
                  : "This breakdown highlights actual liquid cash versus deferred credit sales."}
              </p>
            </div>

            <div className="bg-white/10 rounded-2xl p-6 border border-white/10 backdrop-blur-md mt-6 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-300 uppercase">{isRtl ? "إجمالي المقبوضات النقدية والبنكية الفعلية" : "Total Liquid Receipts"}</p>
                <h4 className="text-3xl font-black text-emerald-400 mt-1" dir="ltr">
                  {formatNumber(paymentMethodsStats.cash.amount)} DH
                </h4>
              </div>
              <Banknote size={40} className="text-emerald-400 opacity-80" />
            </div>
          </div>
        </div>
      )}


      {/* AI Assistant Modal Overlay */}
      <AnimatePresence>
        {showAiModal && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden border border-slate-100"
              dir={isRtl ? "rtl" : "ltr"}
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-indigo-50 to-purple-50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white shadow-lg">
                    <BrainCircuit size={20} />
                  </div>
                  <div>
                    <h2 className="text-lg font-black text-slate-800">{isRtl ? "المحلل الذكي للبيانات" : "AI Data Analyst"}</h2>
                    <p className="text-xs font-bold text-indigo-600">{isRtl ? "مدعوم من Google Gemini" : "Powered by Google Gemini"}</p>
                  </div>
                </div>
                <button onClick={() => setShowAiModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-200/50 text-slate-500 transition-colors">
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
                {aiLoading ? (
                  <div className="flex flex-col items-center justify-center py-20 space-y-4">
                    <div className="w-12 h-12 border-4 border-indigo-100 border-t-indigo-500 rounded-full animate-spin"></div>
                    <p className="font-bold text-slate-500 animate-pulse">
                      {isRtl ? "جاري تحليل ملايين البيانات..." : "Analyzing millions of data points..."}
                    </p>
                  </div>
                ) : aiResult ? (
                  <div className="space-y-6">
                    {/* Render AI Result similarly to before, simplified */}
                    <div className="prose prose-sm md:prose-base max-w-none prose-slate">
                      <div dangerouslySetInnerHTML={{ __html: aiResult.summary.replace(/\n/g, '<br/>') }} />
                      
                      {aiResult.suggestions && aiResult.suggestions.length > 0 && (
                        <div className="mt-6">
                          <h4 className="font-black text-slate-800">{isRtl ? "الاقتراحات:" : "Suggestions:"}</h4>
                          <ul className="list-disc pl-6 space-y-2 mt-2">
                            {aiResult.suggestions.map((s, i) => (
                              <li key={i}>{s}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-20 text-rose-500 font-bold">
                    {isRtl ? "فشل التحليل، يرجى التأكد من مفتاح GEMINI_API_KEY" : "Analysis failed. Please check GEMINI_API_KEY"}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
