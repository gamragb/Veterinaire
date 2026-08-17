import { translations, Language } from '../i18n';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AutoUpdaterModal } from "../components/AutoUpdaterModal";
import { useState, useEffect, useMemo } from "react";
import { handleSaveAsPDF, handleSendWhatsApp } from "../utils/exportInvoice";
import { MessageCircle } from "lucide-react";
import { PrintableInvoice } from "../components/PrintableInvoice";
import { useInvoiceMap, formatNumber } from "../utils";
import { createPortal } from "react-dom";
import * as XLSX from "xlsx";
import {
  ShoppingCart,
  Package,
  BarChart3,
  LogOut,
  Plus,
  Minus,
  Trash2,
  Search,
  Edit,
  CreditCard,
  TrendingUp,
  AlertCircle,
  Menu,
  X,
  Bell,
  User,
  Users,
  UserPlus,
  ShoppingBag,
  Banknote,
  Wallet,
  Printer,
  Clock,
  ChevronRight,
  Boxes,
  History,
  TrendingDown,
  Truck,
  ArrowUpRight,
  ArrowDownLeft,
  Sparkles,
  Bot,
  BrainCircuit,
  Settings,
  ShieldCheck,
  Globe,
  Palette,
  MapPin,
  CalendarDays,
  ListFilter,
  Layers,
  Archive,
  Download,
  Key,
  Phone,
  Upload,
  Zap,
  Paintbrush,
  Lightbulb,
  Wrench,
  Droplet,
  Hammer,
  Mail,
  CheckCircle,
  FileText,
 } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { storage } from "../storage";
import { hashPassword, isHashed } from "../crypto";
import type {
  Client,
  Product,
  Category,
  Sale,
  PaymentRecord,
  AppData,
  Cheque,
  Supplier,
} from "../storage";
import { analyzeStoreData, AIAnalysis } from "../geminiService";
import {
  saveBackupToCloud, 
  loadBackupFromCloud, 
} from "../driveSync";
import { useGoogleLogin, googleLogout } from '@react-oauth/google';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from "recharts";

// --- Components ---
import { Login } from "../components/Login";
import { Sidebar } from "../components/Sidebar";
import { StaffManagementView } from "../views/StaffManagementView";
import { ActivityLogView } from "../views/ActivityLogView";
import { NotificationsView } from "../views/NotificationsView";

// --- Constants & Translations ---


// --- Debt Status & Alert Helper ---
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
      status: "overdue" as const,
      days: diffDays,
      label: isRtl
        ? `متأخر بـ ${absDays} يوم !`
        : `En retard de ${absDays} j !`,
      colorClass: "text-rose-600 bg-rose-50 border border-rose-100",
      badgeClass: "bg-rose-500 text-white font-black",
    };
  } else if (diffDays === 0) {
    return {
      status: "due_today" as const,
      days: 0,
      label: isRtl ? "يستحق اليوم !" : "Échéance Aujourd'hui !",
      colorClass:
        "text-amber-600 bg-amber-50 border border-amber-200 animate-pulse",
      badgeClass: "bg-amber-500 text-white font-black animate-pulse",
    };
  } else if (diffDays <= 3) {
    return {
      status: "near" as const,
      days: diffDays,
      label: isRtl
        ? `يستحق بعد ${diffDays} أيام`
        : `Échéance dans ${diffDays} j`,
      colorClass: "text-amber-600 bg-amber-50/50 border border-amber-200",
      badgeClass: "bg-amber-500/80 text-white font-black",
    };
  }
  return {
    status: "future" as const,
    days: diffDays,
    label: isRtl ? `متبقي ${diffDays} يوم` : `Reste ${diffDays} j`,
    colorClass: "text-slate-500 bg-slate-50 border border-slate-100",
    badgeClass: "bg-slate-400 text-white font-bold",
  };
}

interface ArchiveViewProps {
  appData: AppData;
  setAppData: any;
  t: any;
  isRtl: boolean;
  currentUser?: any;
}

export function ArchiveView({ appData, setAppData, t, isRtl, currentUser }: ArchiveViewProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<
    "all" | "cash" | "card" | "wallet" | "credit" | "check"
  >("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "sale" | "return">("all");
  const [dateFilter, setDateFilter] = useState<
    "all" | "today" | "yesterday" | "7days" | "custom" | "specific"
  >("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedInvoice, setSelectedInvoice] = useState<Sale | null>(null);
  const [printInvoice, setPrintInvoice] = useState<Sale | null>(null);
  const [invoiceToVoid, setInvoiceToVoid] = useState<Sale | null>(null);
  const [isEditingInvoice, setIsEditingInvoice] = useState(false);
  const [editData, setEditData] = useState<Partial<Sale>>({});
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 30;

  const invoiceMap = useInvoiceMap(appData.sales || []);
  const getInvoiceNum = (saleId: string) => {
    if (!saleId) return "000001";
    if (saleId.startsWith("DRAFT-")) return "000000";
    return invoiceMap.get(saleId) || String(appData.sales.length + 1).padStart(6, "0");
  };

  const filteredSales = useMemo(() => {
    return appData.sales.filter((sale) => {
      const lowercaseSearch = searchTerm.toLowerCase();
      const invoiceNum = getInvoiceNum(sale.id);
      const clientName = sale.clientId
        ? (appData.clients?.find((c: any) => c.id === sale.clientId)?.name || "").toLowerCase()
        : "";
      const matchesSearch =
        sale.id.toLowerCase().includes(lowercaseSearch) ||
        invoiceNum.includes(lowercaseSearch) ||
        clientName.includes(lowercaseSearch) ||
        sale.items.some((it) =>
          it.name.toLowerCase().includes(lowercaseSearch),
        );

      const matchesPayment =
        paymentMethodFilter === "all" ||
        sale.paymentMethod === paymentMethodFilter;

      const matchesType =
        typeFilter === "all" ||
        (typeFilter === "return" ? sale.type === "return" : sale.type !== "return");

      if (dateFilter === "all") return matchesSearch && matchesPayment && matchesType;

      const saleDate = new Date(sale.date);
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      let matchesDate = false;
      if (dateFilter === "today") {
        const d = new Date(sale.date);
        d.setHours(0, 0, 0, 0);
        matchesDate = d.getTime() === today.getTime();
      } else if (dateFilter === "yesterday") {
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        const d = new Date(sale.date);
        d.setHours(0, 0, 0, 0);
        matchesDate = d.getTime() === yesterday.getTime();
      } else if (dateFilter === "7days") {
        const oneWeekAgo = new Date(today);
        oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
        matchesDate = saleDate >= oneWeekAgo;
      } else if (dateFilter === "specific") {
        if (startDate) {
          const saleDateLocal = new Date(sale.date);
          const dateString = saleDateLocal.getFullYear() + '-' + String(saleDateLocal.getMonth() + 1).padStart(2, '0') + '-' + String(saleDateLocal.getDate()).padStart(2, '0');
          matchesDate = dateString === startDate;
        } else {
          matchesDate = true;
        }
      } else if (dateFilter === "custom") {
        const start = startDate ? new Date(startDate) : null;
        const end = endDate ? new Date(endDate) : null;
        if (end) end.setHours(23, 59, 59, 999);

        if (start && end) {
          matchesDate = saleDate >= start && saleDate <= end;
        } else if (start) {
          matchesDate = saleDate >= start;
        } else if (end) {
          matchesDate = saleDate <= end;
        } else {
          matchesDate = true;
        }
      }
      return matchesSearch && matchesPayment && matchesType && matchesDate;
    });
  }, [
    appData.sales,
    appData.clients,
    searchTerm,
    paymentMethodFilter,
    typeFilter,
    dateFilter,
    startDate,
    endDate,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, paymentMethodFilter, typeFilter, dateFilter, startDate, endDate]);

  const stats = useMemo(() => {
    let totalSales = 0;
    let totalReturns = 0;
    let totalInvoices = filteredSales.length;

    filteredSales.forEach(sale => {
      if (sale.type === 'return') {
        totalReturns += Math.abs(sale.finalTotal || sale.total);
      } else {
        totalSales += (sale.finalTotal || sale.total);
      }
    });

    return { totalSales, totalReturns, totalInvoices };
  }, [filteredSales]);

  const handlePrint = (sale: Sale) => {
    setPrintInvoice(sale);
    setTimeout(() => {
      window.focus();
      window.print();
      setTimeout(() => {
        setPrintInvoice((prev) => (prev?.id === sale.id ? null : prev));
      }, 15000);
    }, 500);
  };

  const handleConfirmVoid = () => {
    if (!invoiceToVoid) return;
    const saleId = invoiceToVoid.id;

    setAppData((prev: AppData) => {
      const updatedProducts = prev.products.map((p) => {
        const soldItem = invoiceToVoid.items.find(
          (item) => item.productId === p.id,
        );
        if (soldItem) {
          const isReturn = invoiceToVoid.type === 'return';
          const qtyChange = isReturn ? -soldItem.qty : soldItem.qty;
          const newHistoryRecord = {
            id: Math.random().toString(36).substr(2, 9),
            date: new Date().toISOString(),
            qtyChange: qtyChange,
            reason: isReturn ? 'adjustment' as const : 'return' as const,
            employeeName: currentUser?.username || 'admin',
            clientName: invoiceToVoid.clientId ? prev.clients.find((c: any) => c.id === invoiceToVoid.clientId)?.name : undefined,
            note: isRtl ? `إلغاء عملية رقم ${invoiceToVoid.id}` : `Voided operation ${invoiceToVoid.id}`
          };
          return { 
            ...p, 
            qty: p.qty + qtyChange,
            history: [newHistoryRecord, ...(p.history || [])]
          };
        }
        return p;
      });

      let updatedClients = prev.clients;
      if (invoiceToVoid.clientId) {
        let debtChange = 0;
        const finalTotal = invoiceToVoid.finalTotal || invoiceToVoid.total || 0;
        
        if (invoiceToVoid.paymentMethod === "credit") {
          const paidAmount = invoiceToVoid.paidAmount || 0;
          debtChange = -(finalTotal - paidAmount);
        } else if (invoiceToVoid.paymentMethod === "check" && invoiceToVoid.checkAmount !== undefined && invoiceToVoid.checkAmount > 0 && invoiceToVoid.checkAmount < finalTotal) {
          debtChange = -(finalTotal - invoiceToVoid.checkAmount);
        }

        if (debtChange !== 0) {
          updatedClients = prev.clients.map((c) => {
            if (c.id === invoiceToVoid.clientId) {
              const currentDebt = Number(c.debt) || 0;
              const absChange = Math.abs(debtChange);
              const isIncrease = debtChange > 0;
              const newTx = {
                id: Math.random().toString(36).substr(2, 9),
                date: new Date().toISOString(),
                type: isIncrease ? 'charge' as const : 'payment' as const,
                amount: absChange,
                description: isRtl
                  ? `إلغاء فاتورة رقم ${invoiceToVoid.id}`
                  : `Voided Invoice ${invoiceToVoid.id}`,
                note: `Debt adjustment: ${debtChange > 0 ? '+' : ''}${debtChange} DH`,
                paymentMethod: invoiceToVoid.paymentMethod || 'credit'
              };
              return {
                ...c,
                debt: currentDebt + debtChange,
                transactions: [newTx, ...(c.transactions || [])],
                paymentHistory: [
                  {
                    id: Math.random().toString(36).substr(2, 9),
                    amount: isIncrease ? -absChange : absChange,
                    date: new Date().toISOString(),
                    method: isRtl
                      ? `إلغاء فاتورة رقم ${invoiceToVoid.id}`
                      : `Voided Invoice ${invoiceToVoid.id}`,
                  },
                  ...(c.paymentHistory || []),
                ],
              };
            }
            return c;
          });
        }
      }

      // حذف أو إلغاء الشيك المرتبط بهذه الفاتورة عند إلغائها
      let updatedCheques = prev.cheques || [];
      if (invoiceToVoid.paymentMethod === 'check' && invoiceToVoid.checkNumber) {
        updatedCheques = updatedCheques.map((cheque: any) => {
          if (cheque.chequeNumber === invoiceToVoid.checkNumber) {
            return { ...cheque, status: 'cancelled' as const };
          }
          return cheque;
        });
      }

      return {
        ...prev,
        sales: prev.sales.filter((s) => s.id !== saleId),
        products: updatedProducts,
        clients: updatedClients,
        cheques: updatedCheques,
      };
    });

    setInvoiceToVoid(null);
    if (selectedInvoice?.id === saleId) {
      setSelectedInvoice(null);
    }
  };

  const handleOpenEdit = (sale: Sale) => {
    setEditData({
      paymentMethod: sale.paymentMethod,
      clientId: sale.clientId || '',
      paidAmount: sale.paidAmount || 0,
      checkNumber: sale.checkNumber || '',
      checkAmount: sale.checkAmount || sale.finalTotal,
    });
    setIsEditingInvoice(true);
  };

  const handleSaveEdit = () => {
    if (!selectedInvoice) return;

    setAppData((prev: AppData) => {
      let updatedClients = [...prev.clients];
      const finalTotal = selectedInvoice.finalTotal || selectedInvoice.total || 0;
      
      // 1 & 2. CALCULATE AND APPLY DEBT IMPACT FOR OLD AND NEW CLIENTS
      const oldClientId = selectedInvoice.clientId;
      const newClientId = editData.clientId;

      let oldDebt = 0;
      if (oldClientId) {
        if (selectedInvoice.paymentMethod === 'credit') {
          oldDebt = finalTotal - (selectedInvoice.paidAmount || 0);
        } else if (selectedInvoice.paymentMethod === 'check' && selectedInvoice.checkAmount !== undefined && selectedInvoice.checkAmount > 0 && selectedInvoice.checkAmount < finalTotal) {
          oldDebt = finalTotal - selectedInvoice.checkAmount;
        }
      }

      let newDebt = 0;
      if (newClientId) {
        if (editData.paymentMethod === 'credit') {
          newDebt = finalTotal - Number(editData.paidAmount || 0);
        } else if (editData.paymentMethod === 'check' && editData.checkAmount !== undefined && Number(editData.checkAmount) > 0 && Number(editData.checkAmount) < finalTotal) {
          newDebt = finalTotal - Number(editData.checkAmount);
        }
      }

      if (oldClientId && newClientId && oldClientId === newClientId) {
        const diff = newDebt - oldDebt;
        if (diff !== 0) {
          updatedClients = updatedClients.map((c) => {
            if (c.id === oldClientId) {
              const absDiff = Math.abs(diff);
              const isIncrease = diff > 0;
              const newTx = {
                id: Math.random().toString(36).substr(2, 9),
                date: new Date().toISOString(),
                type: isIncrease ? 'charge' as const : 'payment' as const,
                amount: absDiff,
                description: isRtl ? `تعديل فاتورة رقم ${selectedInvoice.id}` : `Edit Invoice ${selectedInvoice.id}`,
                note: `Debt difference: ${diff > 0 ? '+' : ''}${diff} DH`,
                paymentMethod: editData.paymentMethod || 'credit'
              };
              return {
                ...c,
                debt: (Number(c.debt) || 0) + diff,
                transactions: [newTx, ...(c.transactions || [])],
                paymentHistory: [
                  {
                    id: Math.random().toString(36).substr(2, 9),
                    amount: isIncrease ? -absDiff : absDiff,
                    date: new Date().toISOString(),
                    method: isRtl ? `تعديل فاتورة رقم ${selectedInvoice.id}` : `Edit Invoice ${selectedInvoice.id}`,
                  },
                  ...(c.paymentHistory || [])
                ]
              };
            }
            return c;
          });
        }
      } else {
        if (oldClientId && oldDebt !== 0) {
          updatedClients = updatedClients.map((c) => {
            if (c.id === oldClientId) {
              const newTx = {
                id: Math.random().toString(36).substr(2, 9),
                date: new Date().toISOString(),
                type: 'payment' as const,
                amount: Math.abs(oldDebt),
                description: isRtl ? `تعديل فاتورة رقم ${selectedInvoice.id} - إلغاء ربط` : `Edit Invoice ${selectedInvoice.id} - Unlink`,
                paymentMethod: selectedInvoice.paymentMethod || 'credit'
              };
              return {
                ...c,
                debt: (Number(c.debt) || 0) - oldDebt,
                transactions: [newTx, ...(c.transactions || [])],
                paymentHistory: [
                  {
                    id: Math.random().toString(36).substr(2, 9),
                    amount: Math.abs(oldDebt),
                    date: new Date().toISOString(),
                    method: isRtl ? `تعديل فاتورة رقم ${selectedInvoice.id} - إلغاء ربط` : `Edit Invoice ${selectedInvoice.id} - Unlink`,
                  },
                  ...(c.paymentHistory || [])
                ]
              };
            }
            return c;
          });
        }
        if (newClientId && newDebt !== 0) {
          updatedClients = updatedClients.map((c) => {
            if (c.id === newClientId) {
              const newTx = {
                id: Math.random().toString(36).substr(2, 9),
                date: new Date().toISOString(),
                type: 'charge' as const,
                amount: Math.abs(newDebt),
                description: isRtl ? `تعديل فاتورة رقم ${selectedInvoice.id} - ربط جديد` : `Edit Invoice ${selectedInvoice.id} - New Link`,
                paymentMethod: editData.paymentMethod || 'credit'
              };
              return {
                ...c,
                debt: (Number(c.debt) || 0) + newDebt,
                transactions: [newTx, ...(c.transactions || [])],
                paymentHistory: [
                  {
                    id: Math.random().toString(36).substr(2, 9),
                    amount: -Math.abs(newDebt),
                    date: new Date().toISOString(),
                    method: isRtl ? `تعديل فاتورة رقم ${selectedInvoice.id} - ربط جديد` : `Edit Invoice ${selectedInvoice.id} - New Link`,
                  },
                  ...(c.paymentHistory || [])
                ]
              };
            }
            return c;
          });
        }
      }

      // 3. UPDATE SALE OBJECT
      const newClientObj = editData.clientId ? updatedClients.find(c => c.id === editData.clientId) : undefined;
      const updatedSales = prev.sales.map(s => {
        if (s.id === selectedInvoice.id) {
          return {
            ...s,
            paymentMethod: editData.paymentMethod as any || 'cash',
            clientId: editData.clientId || undefined,
            clientName: newClientObj ? newClientObj.name : undefined,
            paidAmount: editData.paymentMethod === 'credit' ? Number(editData.paidAmount || 0) : undefined,
            checkNumber: editData.paymentMethod === 'check' ? editData.checkNumber : undefined,
            checkAmount: editData.paymentMethod === 'check' ? (Number(editData.checkAmount) > 0 ? Number(editData.checkAmount) : finalTotal) : undefined,
          };
        }
        return s;
      });

      setSelectedInvoice(updatedSales.find(s => s.id === selectedInvoice.id) || null);

      return {
        ...prev,
        clients: updatedClients,
        sales: updatedSales
      };
    });

    setIsEditingInvoice(false);
  };


  const handleExportExcel = () => {
    const wsData = filteredSales.map(sale => {
      const clientName = sale.clientId
        ? (appData.clients?.find((c: any) => c.id === sale.clientId)?.name || "")
        : "";
      const isReturn = sale.type === 'return';
      return {
        [isRtl ? 'رقم الفاتورة' : 'Invoice ID']: getInvoiceNum(sale.id),
        [isRtl ? 'التاريخ والوقت' : 'Date']: new Date(sale.date).toLocaleString(isRtl ? "ar-MA" : "en-US"),
        [isRtl ? 'النوع' : 'Type']: isReturn ? (isRtl ? 'إرجاع' : 'Return') : (isRtl ? 'بيع' : 'Sale'),
        [isRtl ? 'الزبون' : 'Client']: clientName || '—',
        [isRtl ? 'طريقة السداد' : 'Payment Method']: sale.paymentMethod,
        [isRtl ? 'المجموع النهائي' : 'Final Total']: isReturn ? -Math.abs(sale.finalTotal) : sale.finalTotal,
        [isRtl ? 'قيمة الخصم' : 'Discount']: sale.discount || 0
      };
    });

    const ws = XLSX.utils.json_to_sheet(wsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sales");
    XLSX.writeFile(wb, `Sales_Report_${new Date().toISOString().slice(0,10)}.xlsx`);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="space-y-8"
    >
      {(printInvoice || selectedInvoice) &&
        createPortal(
          <div className="printable-only">
            <PrintableInvoice
              sale={printInvoice || selectedInvoice!}
              t={t}
              isRtl={isRtl}
              clients={appData.clients}
              settings={appData.settings}
              salesList={appData.sales}
            />
          </div>,
          document.body,
        )}

      <div className="grid grid-cols-1 gap-8">
        {/* KPI Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest">{isRtl ? 'إجمالي المبيعات' : 'Total Sales'}</p>
              <h3 className="text-2xl font-black text-slate-800" dir="ltr">{formatNumber(stats.totalSales)} DH</h3>
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center">
              <TrendingDown className="w-6 h-6" />
            </div>
            <div>
              <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest">{isRtl ? 'إجمالي الإرجاعات' : 'Total Returns'}</p>
              <h3 className="text-2xl font-black text-slate-800" dir="ltr">{formatNumber(stats.totalReturns)} DH</h3>
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest">{isRtl ? 'عدد الفواتير' : 'Invoices Count'}</p>
              <h3 className="text-2xl font-black text-slate-800" dir="ltr">{stats.totalInvoices}</h3>
            </div>
          </div>
        </div>

        <div className="p-8 rounded-[36px] bg-white border border-slate-200 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex-1 max-w-md relative">
            <Search
              className={`absolute ${isRtl ? "right-4" : "left-4"} top-1/2 -translate-y-1/2 text-slate-400`}
              size={18}
            />
            <input
              type="text"
              placeholder={
                isRtl
                  ? "البحث برقم العملية أو اسم المادة..."
                  : "Search by ID or product name..."
              }
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`w-full h-14 rounded-2xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-800 outline-none focus:border-primary/50 transition-all ${isRtl ? "pr-12 pl-4 text-right" : "pl-12 pr-4 text-left"}`}
            />
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as any)}
              className="h-14 px-6 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-black uppercase tracking-wider text-slate-500 outline-none cursor-pointer focus:border-primary/30"
            >
              <option value="all">{isRtl ? "مبيعات وإرجاعات" : "Sales & Returns"}</option>
              <option value="sale">{isRtl ? "مبيعات فقط" : "Sales Only"}</option>
              <option value="return">{isRtl ? "إرجاعات فقط" : "Returns Only"}</option>
            </select>

            <select
              value={paymentMethodFilter}
              onChange={(e) => setPaymentMethodFilter(e.target.value as any)}
              className="h-14 px-6 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-black uppercase tracking-wider text-slate-500 outline-none cursor-pointer focus:border-primary/30"
            >
              <option value="all">
                {isRtl ? "كل طرق الدفع" : "All Payments"}
              </option>
              <option value="cash">{isRtl ? "الدفع نقداً" : "Cash"}</option>
              <option value="card">{isRtl ? "البطاقة البنكية" : "Card"}</option>
              <option value="wallet">{isRtl ? "المحفظة الرقمية" : "Wallet"}</option>
              <option value="credit">{isRtl ? "كريدي (آجل)" : "Credit"}</option>
              <option value="check">{isRtl ? "شيك بنكي" : "Check"}</option>
            </select>

            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as any)}
              className="h-14 px-6 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-black uppercase tracking-wider text-slate-500 outline-none cursor-pointer focus:border-primary/30"
            >
              <option value="all">{isRtl ? "كل التواريخ" : "All Time"}</option>
              <option value="today">{isRtl ? "اليوم المعاصر" : "Today"}</option>
              <option value="yesterday">
                {isRtl ? "الأمس المنصرم" : "Yesterday"}
              </option>
              <option value="7days">
                {isRtl ? "آخر 7 أيام" : "Last 7 Days"}
              </option>
              <option value="custom">
                {isRtl ? "فترة مخصصة" : "Custom Period"}
              </option>
              <option value="specific">
                {isRtl ? "تاريخ محدد" : "Specific Date"}
              </option>
            </select>

            {dateFilter === "specific" && (
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-14 px-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-black text-slate-600 outline-none focus:border-primary/50 transition-all"
                />
              </div>
            )}

            {dateFilter === "custom" && (
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-14 px-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-black text-slate-600 outline-none"
                />
                <span className="text-xs font-black text-slate-400">
                  {isRtl ? "إلى" : "to"}
                </span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-14 px-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-black text-slate-600 outline-none"
                />
              </div>
            )}
            
            <button
              onClick={handleExportExcel}
              className="h-14 px-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-black tracking-wider text-emerald-600 outline-none cursor-pointer hover:bg-emerald-100 flex items-center gap-2 transition-all shadow-sm"
            >
              <Download size={16} />
              {isRtl ? "تصدير Excel" : "Export Excel"}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 items-start">
          <div className="xl:col-span-2 p-10 rounded-[40px] bg-white border border-slate-200 shadow-xl space-y-8">
            <div
              className={`flex items-center justify-between border-b border-slate-100 pb-6 ${isRtl ? "flex-row-reverse" : "flex-row"}`}
            >
              <div className={isRtl ? "text-right" : "text-left"}>
                <span className="text-[10px] font-black text-primary uppercase tracking-[0.3em] block mb-2">
                  {isRtl ? "السجلات الكاملة" : "TRANSACTION REGISTER"}
                </span>
                <h2 className="text-2xl font-black text-slate-900 italic tracking-tight">
                  {isRtl ? "أرشيف المبيعات المفصل" : "Completed Invoices List"}
                </h2>
              </div>
              <span className="text-xs font-black text-slate-400 bg-slate-100 px-3.5 py-1.5 rounded-full">
                {filteredSales.length} {isRtl ? "فاتورة" : "invoices"}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table
                className="w-full text-left border-collapse"
                dir={isRtl ? "rtl" : "ltr"}
              >
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] font-black tracking-widest text-slate-400 uppercase">
                    <th className={`py-4 px-4 ${isRtl ? "text-right" : "text-left"}`}>
                      {isRtl ? "الرقم" : "Invoice ID"}
                    </th>
                    <th className={`py-4 px-4 ${isRtl ? "text-center" : "text-center"}`}>
                      {isRtl ? "نوع العملية" : "Type"}
                    </th>
                    <th className={`py-4 px-4 ${isRtl ? "text-right" : "text-left"}`}>
                      {isRtl ? "التاريخ والوقت" : "Date & Time"}
                    </th>
                    <th className={`py-4 px-4 ${isRtl ? "text-right" : "text-left"}`}>
                      {isRtl ? "الزبون" : "Client"}
                    </th>
                    <th className="py-4 px-4 text-center">
                      {isRtl ? "القطع" : "Units"}
                    </th>
                    <th className={`py-4 px-4 ${isRtl ? "text-right" : "text-left"}`}>
                      {isRtl ? "طريقة السداد" : "Payment"}
                    </th>
                    <th className={`py-4 px-4 ${isRtl ? "text-left" : "text-right"}`}>
                      {isRtl ? "المجموع النهائي" : "Total"}
                    </th>
                    <th className="py-4 px-4 text-center">
                      {isRtl ? "الخيارات" : "Actions"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {filteredSales.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map((sale) => {
                    const totalQty = sale.items.reduce(
                      (prev, item) => prev + item.qty,
                      0,
                    );
                    const isReturn = sale.type === 'return';
                    const clientName = sale.clientId
                      ? appData.clients?.find((c: any) => c.id === sale.clientId)?.name
                      : null;
                    return (
                      <tr
                        key={sale.id}
                        className={`hover:bg-slate-50/50 transition-colors group ${isReturn ? 'bg-rose-50/30' : ''}`}
                      >
                        <td className="py-5 px-4">
                          <div className="flex flex-col gap-1">
                            <span className="font-mono text-xs font-black text-slate-800 bg-slate-100 px-2.5 py-1 rounded-lg w-fit">
                              {getInvoiceNum(sale.id)}
                            </span>
                            {isReturn && (
                              <span className="inline-flex items-center gap-1 text-[9px] font-black text-rose-600 bg-rose-100 px-2 py-0.5 rounded-full uppercase w-fit">
                                ↩ {isRtl ? "إرجاع" : "RETOUR"}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-5 px-4 text-center">
                          <span className={`inline-block text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg ${sale.id.startsWith('R') ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                            {sale.id.startsWith('R') ? (isRtl ? "بيع سريع" : "Fast Sale") : (isRtl ? "فاتورة" : "Invoice")}
                          </span>
                        </td>

                        <td className="py-5 px-4">
                          <div className={isRtl ? "text-right" : "text-left"}>
                            <p className="text-xs font-black text-slate-800 tracking-tight">
                              {new Date(sale.date).toLocaleDateString(
                                isRtl ? "ar-MA" : "en-US",
                                {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                },
                              )}
                            </p>
                            <p className="text-[10px] font-bold text-slate-400">
                              {new Date(sale.date).toLocaleTimeString(
                                isRtl ? "ar-MA" : "en-US",
                                { hour: "2-digit", minute: "2-digit" },
                              )}
                            </p>
                          </div>
                        </td>

                        <td className="py-5 px-4">
                          <span className="text-xs font-bold text-slate-600 truncate max-w-[100px] block">
                            {clientName || <span className="text-slate-300">—</span>}
                          </span>
                        </td>

                        <td className="py-5 px-4 text-center">
                          <span className="inline-block text-xs font-extrabold text-slate-700 bg-slate-50 border border-slate-100 px-3 py-1 rounded-full">
                            {totalQty} {isRtl ? "قطعة" : "units"}
                          </span>
                        </td>

                        <td className="py-5 px-4">
                          <div className="flex items-center gap-2">
                            {sale.paymentMethod === "cash" ? (
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-black text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full uppercase italic border border-emerald-500/20">
                                <Banknote size={12} />
                                {isRtl ? "كاش" : "Cash"}
                              </span>
                            ) : sale.paymentMethod === "card" ? (
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-black text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full uppercase italic border border-emerald-500/20">
                                <CreditCard size={12} />
                                {isRtl ? "بطاقة" : "Card"}
                              </span>
                            ) : sale.paymentMethod === "wallet" ? (
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-black text-amber-500 bg-amber-50 px-2.5 py-1 rounded-full uppercase italic border border-amber-500/20">
                                <Wallet size={12} />
                                {isRtl ? "محفظة" : "Wallet"}
                              </span>
                            ) : sale.paymentMethod === "credit" ? (
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-black text-amber-600 bg-amber-50 px-2.5 py-1 rounded-full uppercase italic border border-amber-500/20">
                                <Wallet size={12} />
                                {isRtl ? "كريدي" : "Credit"}
                              </span>
                            ) : sale.paymentMethod === "check" ? (
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-black text-purple-600 bg-purple-50 px-2.5 py-1 rounded-full uppercase italic border border-purple-500/20">
                                <FileText size={12} />
                                {isRtl ? "شيك" : "Check"}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-black text-slate-600 bg-slate-50 px-2.5 py-1 rounded-full uppercase italic border border-slate-500/20">
                                <Wallet size={12} />
                                {sale.paymentMethod}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className={`py-5 px-4 ${isRtl ? "text-left" : "text-right"}`}>
                          <div className="flex flex-col items-end gap-0.5">
                            <span dir="ltr" className={`inline-block text-sm font-black italic ${isReturn ? 'text-rose-500' : 'text-slate-800'}`}>
                              {isReturn ? "-" : ""}{Math.abs(sale.finalTotal).toFixed(2)} DH
                            </span>
                            {sale.discount > 0 && (
                              <span dir="ltr" className="text-[10px] text-emerald-600 font-bold">-{sale.discount.toFixed(2)} remise</span>
                            )}
                          </div>
                        </td>

                        <td className="py-5 px-4">
                          <div className="flex items-center justify-center gap-2.5">
                            <button
                              onClick={() => setSelectedInvoice(sale)}
                              className="h-9 w-9 bg-slate-50 border border-slate-200 text-slate-700 rounded-xl flex items-center justify-center transition-all hover:bg-primary/10 hover:text-primary hover:border-primary/20 cursor-pointer"
                              title={isRtl ? "تفاصيل الفاتورة" : "View details"}
                            >
                              <ChevronRight
                                size={16}
                                className={isRtl ? "rotate-180" : ""}
                              />
                            </button>
                            <button
                              onClick={() => handlePrint(sale)}
                              className="h-9 w-9 bg-slate-50 border border-slate-200 text-slate-700 rounded-xl flex items-center justify-center transition-all hover:bg-emerald-500/10 hover:text-emerald-500 hover:border-emerald-500/20 cursor-pointer"
                              title={
                                isRtl ? "طباعة نسخة ورقية" : "Print invoice"
                              }
                            >
                              <Printer size={16} />
                            </button>
                            <button
                              onClick={() => setInvoiceToVoid(sale)}
                              className="h-9 w-9 bg-rose-50 border border-rose-100 text-rose-500 rounded-xl flex items-center justify-center transition-all hover:bg-rose-500 hover:text-white hover:border-rose-500 cursor-pointer"
                              title={
                                isRtl
                                  ? "إلغاء المعاملة وإرجاع السلع"
                                  : "Void with stock refund"
                              }
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredSales.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-24 text-center">
                        <div className="flex flex-col items-center justify-center space-y-4 opacity-45">
                          <Archive
                            size={64}
                            className="text-slate-300"
                            strokeWidth={1}
                          />
                          <p className="text-sm font-black text-slate-400 uppercase tracking-widest italic text-center">
                            {isRtl
                              ? "لا توجد فواتير مطابقة لخيارات البحث المذكورة"
                              : "No matching archived sales"}
                          </p>
                          <button
                            onClick={() => {
                              setSearchTerm("");
                              setPaymentMethodFilter("all");
                              setTypeFilter("all");
                              setDateFilter("all");
                            }}
                            className="bg-slate-100 border border-slate-200 text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-full hover:bg-slate-200 text-slate-600 transition-all cursor-pointer"
                          >
                            {isRtl
                              ? "إعادة ضبط مرشحات البحث"
                              : "Clear all filters"}
                          </button>
                        </div>
                    </td>
                    </tr>
                  )}
                </tbody>
              </table>

              {filteredSales.length > itemsPerPage && (
                <div className="flex items-center justify-between p-4 border-t border-slate-100">
                  <span className="text-xs font-bold text-slate-500">
                    {isRtl ? `عرض ${(currentPage - 1) * itemsPerPage + 1} إلى ${Math.min(currentPage * itemsPerPage, filteredSales.length)} من ${filteredSales.length}` : `Showing ${(currentPage - 1) * itemsPerPage + 1} to ${Math.min(currentPage * itemsPerPage, filteredSales.length)} of ${filteredSales.length}`}
                  </span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {isRtl ? "السابق" : "Previous"}
                    </button>
                    <button
                      onClick={() => setCurrentPage(p => Math.min(Math.ceil(filteredSales.length / itemsPerPage), p + 1))}
                      disabled={currentPage === Math.ceil(filteredSales.length / itemsPerPage)}
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {isRtl ? "التالي" : "Next"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="p-10 rounded-[40px] bg-slate-900 border border-slate-800 text-white shadow-2xl min-h-[500px] flex flex-col justify-between">
            {selectedInvoice ? (
              <div className="space-y-8 flex-1 flex flex-col justify-between">
                <div>
                  <div
                    className={`flex items-center justify-between border-b border-white/10 pb-6 ${isRtl ? "flex-row-reverse" : "flex-row"}`}
                  >
                    <div className={isRtl ? "text-right" : "text-left"}>
                      <span className="text-[10px] font-black text-primary uppercase tracking-[0.2em]">
                        {isRtl ? "مستعرض الفاتورة" : "INVOICE PREVIEW"}
                      </span>
                      <h3 className="text-lg font-black italic mt-1 font-mono">
                        {isRtl ? "رقم الفاتورة: " : "Invoice #: "}{getInvoiceNum(selectedInvoice.id)}
                      </h3>
                    </div>
                    <button
                      onClick={() => setSelectedInvoice(null)}
                      className="h-10 w-10 rounded-full bg-white/10 flex items-center justify-center text-white/60 hover:text-white transition-colors"
                    >
                      <X size={20} />
                    </button>
                  </div>

                  <div className="my-8 rounded-[24px] bg-white/5 border border-white/10 p-6 space-y-4 text-xs font-bold">
                    <div className="flex justify-between">
                      <span className="text-slate-400">
                        {isRtl ? "تاريخ المعاملة:" : "Ordered on:"}
                      </span>
                      <span>
                        {new Date(selectedInvoice.date).toLocaleString(
                          isRtl ? "ar-MA" : "en-US",
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">
                        {isRtl ? "طريقة الدفع:" : "Payment:"}
                      </span>
                      <span className={`uppercase tracking-widest font-black ${selectedInvoice.paymentMethod === 'credit' ? 'text-amber-400' : 'text-emerald-400'}`}>
                        {selectedInvoice.paymentMethod.toUpperCase()}
                        {selectedInvoice.paymentMethod === 'credit' && selectedInvoice.paidAmount ? ` (${isRtl ? 'تسبيق' : 'Advance'}: ${selectedInvoice.paidAmount})` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-3.5 max-h-[220px] overflow-y-auto pr-1 custom-scrollbar">
                    {selectedInvoice.items.map((it, idx) => (
                      <div
                        key={idx}
                        className={`flex items-center justify-between text-xs font-bold border-b border-white/5 pb-2 ${isRtl ? "flex-row-reverse" : "flex-row"}`}
                      >
                        <div className={isRtl ? "text-right" : "text-left"}>
                          <p className="text-slate-200">
                            {it.name} {it.supplier && <span className="text-[10px] text-slate-400 font-bold italic">({it.supplier})</span>}
                          </p>
                          <p className="text-[10px] text-slate-500 font-extrabold">
                            {it.qty} {isRtl ? "وحدة" : "units"} x{" "}
                            <span dir="ltr">{it.price.toFixed(2)} DH</span>
                          </p>
                        </div>
                        <span className="text-slate-200" dir="ltr">
                          <span dir="ltr">{(it.qty * it.price).toFixed(2)} DH</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t border-white/10 pt-6 space-y-6 mt-6">
                  <div className="space-y-2 text-xs font-bold">
                    <div className="flex justify-between text-slate-400">
                      <span>{isRtl ? "المجموع الأساسي:" : "Subtotal:"}</span>
                      <span dir="ltr">{selectedInvoice.total.toFixed(2)} DH</span>
                    </div>
                    {selectedInvoice.discount > 0 && (
                      <div className="flex justify-between text-rose-400">
                        <span>{isRtl ? "قيمة الخصم:" : "Discount:"}</span>
                        <span dir="ltr">-{selectedInvoice.discount.toFixed(2)} DH</span>
                      </div>
                    )}
                    <div className="flex justify-between text-lg font-black text-white border-t border-white/10 pt-3 italic">
                      <span>{isRtl ? "الإجمالي الصافي:" : "Final Total:"}</span>
                      <span className="text-primary" dir="ltr">
                        <span dir="ltr">{selectedInvoice.finalTotal.toFixed(2)} DH</span>
                      </span>
                    </div>
                    {(!currentUser || currentUser.role === 'admin' || currentUser.permissions?.profits) && (
                      <div className="flex justify-between text-sm font-black text-emerald-400 border-t border-white/5 pt-3 italic mt-3">
                        <span>{isRtl ? "الربح الصافي (التقديري):" : "Net Profit:"}</span>
                        <span dir="ltr">
                          {(selectedInvoice.finalTotal - selectedInvoice.items.reduce((sum, it) => sum + ((it.costPrice || 0) * it.qty), 0)).toFixed(2)} DH
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-4">
                    <button
                      onClick={() => handlePrint(selectedInvoice)}
                      className="h-12 rounded-xl bg-white/10 text-white font-black text-[10px] uppercase tracking-widest border border-white/10 hover:bg-white/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Printer size={14} />
                      {isRtl ? "طباعة" : "Print"}
                    </button>
                    <button
                      onClick={() => handleSaveAsPDF(selectedInvoice, isRtl)}
                      className="h-12 rounded-xl bg-slate-800 text-white font-black text-[10px] uppercase tracking-widest hover:bg-slate-900 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                    >
                      <Download size={14} />
                      {isRtl ? "حفظ PDF" : "Save PDF"}
                    </button>
                    <button
                      onClick={() => handleSendWhatsApp(selectedInvoice, isRtl, selectedInvoice.clientId ? appData.clients.find(c => c.id === selectedInvoice.clientId)?.phone : undefined)}
                      className="h-12 rounded-xl bg-emerald-500 text-white font-black text-[10px] uppercase tracking-widest hover:bg-emerald-600 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/20"
                    >
                      <MessageCircle size={14} />
                      {isRtl ? "واتساب" : "WhatsApp"}
                    </button>
                    <button
                      onClick={() => setInvoiceToVoid(selectedInvoice)}
                      className="h-12 rounded-xl bg-rose-600/25 border border-rose-500/30 text-rose-200 font-black text-[10px] uppercase tracking-widest hover:bg-rose-500 hover:text-white hover:border-rose-500 transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Trash2 size={14} />
                      {isRtl ? "إرجاع" : "Refund"}
                    </button>
                    <button
                      onClick={() => handleOpenEdit(selectedInvoice)}
                      className="h-12 rounded-xl bg-amber-500/25 border border-amber-500/30 text-amber-300 font-black text-[10px] uppercase tracking-widest hover:bg-amber-500 hover:text-white hover:border-amber-500 transition-all flex items-center justify-center gap-2 cursor-pointer col-span-2"
                    >
                      <Edit size={14} />
                      {isRtl ? "تعديل طريقة الدفع" : "Edit Payment Info"}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4 py-20 opacity-40">
                <Archive size={48} strokeWidth={1.5} />
                <p className="text-xs uppercase font-black tracking-widest max-w-[180px] leading-tight text-center">
                  {isRtl
                    ? "اختر أي فاتورة من الأرشيف لإظهار التفاصيل وإدارتها"
                    : "Select an invoice from the archive list to view details"}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {invoiceToVoid && (
          <div className="fixed inset-0 z-[160] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md bg-white rounded-[40px] p-10 border border-slate-200 shadow-2xl relative"
            >
              <div className="text-center space-y-4">
                <div className="h-16 w-16 bg-rose-500/10 border border-rose-500/20 text-rose-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <AlertCircle size={32} />
                </div>
                <h3 className="text-xl font-black text-slate-800 italic">
                  {isRtl ? "تأكيد إلغاء الفاتورة" : "Void & Refund Invoice"}
                </h3>
                <p className="text-xs font-bold text-slate-400 leading-relaxed uppercase tracking-wider">
                  #{invoiceToVoid.id.toUpperCase().slice(0, 10)}
                </p>
                <p className="text-xs font-bold text-slate-500 leading-relaxed max-w-sm mx-auto">
                  {isRtl
                    ? "هل أنت متأكد من رغبتك في إلغاء وإرجاع هذه الفاتورة؟ سيتم فوراً استرداد جميع السلع وإرجاع كاش الكميات إلى المخزن المتاح تلقائياً!"
                    : "This action will cancel the sale transaction. All quantities will be immediately returned to the storage inventory levels as a stock refund."}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 mt-8">
                <button
                  onClick={() => setInvoiceToVoid(null)}
                  className="h-14 rounded-2xl bg-slate-50 border border-slate-200 text-slate-500 font-black text-xs uppercase tracking-wider hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  {isRtl ? "إلغاء وإغلاق التنبيه" : "Cancel"}
                </button>
                <button
                  onClick={handleConfirmVoid}
                  className="h-14 rounded-2xl bg-rose-600 text-white font-black text-xs uppercase tracking-wider hover:bg-rose-700 shadow-xl shadow-rose-600/25 transition-all cursor-pointer"
                >
                  {isRtl ? "تأكيد الإرجاع" : "Void & Refund"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isEditingInvoice && selectedInvoice && (
          <div className="fixed inset-0 z-[160] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-lg bg-white rounded-[40px] p-10 border border-slate-200 shadow-2xl relative"
            >
              <h3 className="text-xl font-black text-slate-800 mb-6 italic">
                {isRtl ? "تعديل معلومات الدفع" : "Edit Payment Info"}
              </h3>
              
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{isRtl ? "طريقة الدفع" : "Payment Method"}</label>
                  <select 
                    value={editData.paymentMethod}
                    onChange={e => setEditData({...editData, paymentMethod: e.target.value as any})}
                    className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-slate-800 outline-none focus:border-primary/50"
                  >
                    <option value="cash">{isRtl ? "كاش" : "Cash"}</option>
                    <option value="card">{isRtl ? "بطاقة" : "Card"}</option>
                    <option value="wallet">{isRtl ? "محفظة" : "Wallet"}</option>
                    <option value="credit">{isRtl ? "كريدي" : "Credit"}</option>
                    <option value="check">{isRtl ? "شيك" : "Check"}</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{isRtl ? "الزبون" : "Client"}</label>
                  <select
                    value={editData.clientId || ''}
                    onChange={e => setEditData({...editData, clientId: e.target.value})}
                    className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-slate-800 outline-none focus:border-primary/50"
                  >
                    <option value="">{isRtl ? "بدون زبون" : "No Client"}</option>
                    {appData.clients?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>

                {editData.paymentMethod === 'credit' && (
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{isRtl ? "المبلغ المدفوع (تسبيق)" : "Advance Paid Amount"}</label>
                    <div className="relative">
                      <input 
                        type="number"
                        step="any"
                        value={editData.paidAmount}
                        onChange={e => setEditData({...editData, paidAmount: e.target.value as any})}
                        className="w-full h-12 px-4 border border-slate-200 rounded-xl text-sm font-bold focus:border-emerald-500 outline-none placeholder-slate-400 shadow-sm"
                      />
                    </div>
                  </div>
                )}
                
                {editData.paymentMethod === 'check' && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{isRtl ? "رقم الشيك" : "Check Number"}</label>
                      <input 
                        type="text"
                        value={editData.checkNumber}
                        onChange={e => setEditData({...editData, checkNumber: e.target.value})}
                        className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-slate-800 outline-none focus:border-primary/50"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{isRtl ? "مبلغ الشيك" : "Check Amount"}</label>
                      <input 
                        type="number"
                        step="any"
                        value={editData.checkAmount}
                        onChange={e => setEditData({...editData, checkAmount: e.target.value as any})}
                        className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-slate-800 outline-none focus:border-primary/50"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4 mt-8">
                <button
                  onClick={() => setIsEditingInvoice(false)}
                  className="h-14 rounded-2xl bg-slate-50 border border-slate-200 text-slate-500 font-black text-xs uppercase tracking-wider hover:bg-slate-100 transition-colors"
                >
                  {isRtl ? "إلغاء" : "Cancel"}
                </button>
                <button
                  onClick={handleSaveEdit}
                  className="h-14 rounded-2xl bg-primary text-white font-black text-xs uppercase tracking-wider hover:brightness-110 shadow-xl shadow-primary/25 transition-all"
                >
                  {isRtl ? "حفظ التغييرات" : "Save Changes"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}