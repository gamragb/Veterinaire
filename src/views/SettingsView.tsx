import { translations, Language } from '../i18n';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AutoUpdaterModal } from "../components/AutoUpdaterModal";
import { useState, useEffect, useMemo } from "react";
import { PrintableInvoice } from "../components/PrintableInvoice";
import { createPortal } from "react-dom";
import { toast } from "react-hot-toast";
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
  Receipt,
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


export function SettingsView({
  appData,
  setAppData,
  t,
  isRtl,
  firebaseUser,
  isFirebaseLoading,
  syncStatus,
  onBackup,
  onRestore,
  onLogin,
  onLogout,
  setSyncStatus,
  currentUser,
}: {
  appData: AppData;
  setAppData: any;
  t: any;
  isRtl: boolean;
  firebaseUser: any;
  isFirebaseLoading: boolean;
  syncStatus: any;
  onBackup: () => void;
  onRestore: () => void;
  onLogin: () => void;
  onLogout: () => void;
  setSyncStatus: any;
  currentUser?: any;
}) {
  const [currentPass, setCurrentPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [passMsg, setPassMsg] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const [showPreviewModal, setShowPreviewModal] = useState(false);

  const updateSettings = (key: string, value: any) => {
    setAppData((prev: AppData) => ({
      ...prev,
      settings: { ...prev.settings, [key]: value },
    }));
  };

  const handlePassChange = async (e: React.FormEvent) => {
    e.preventDefault();
    const hashedCurrent = await hashPassword(currentPass);
    const validCurrent = (currentPass === appData.user.password) || (hashedCurrent === appData.user.password);
    
    if (!validCurrent) {
      setPassMsg({
        type: "error",
        text: isRtl
          ? "كلمة المرور الحالية خاطئة"
          : "Current password incorrect",
      });
      return;
    }
    if (newPass.length < 4) {
      setPassMsg({
        type: "error",
        text: isRtl ? "كلمة المرور قصيرة جداً" : "Password too short",
      });
      return;
    }
    
    const hashedNew = await hashPassword(newPass);
    setAppData((prev: AppData) => {
      // Update legacy user
      const next = { ...prev, user: { ...prev.user, password: hashedNew } };
      // Also update in users list if it exists
      if (currentUser && next.users) {
        next.users = next.users.map(u => u.id === currentUser.id ? { ...u, password: hashedNew } : u);
      }
      return next;
    });
    
    setPassMsg({
      type: "success",
      text: isRtl ? "تم تغيير كلمة المرور" : "Password changed",
    });
    setCurrentPass("");
    setNewPass("");
  };

  const colors = [
    { name: "Default Blue", primary: "#2563eb", accent: "#10b981" },
    { name: "Royal Purple", primary: "#7c3aed", accent: "#f43f5e" },
    { name: "Emerald", primary: "#059669", accent: "#8b5cf6" },
    { name: "Sunset Orange", primary: "#ea580c", accent: "#3b82f6" },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-6xl mx-auto pb-12"
    >
      <div className="mb-8 text-center">
        <h2 className="text-3xl font-black text-slate-800">{isRtl ? 'إعدادات النظام' : 'System Settings'}</h2>
        <p className="text-sm font-bold text-slate-500 mt-2">{isRtl ? 'قم بتخصيص تجربتك وإدارة بياناتك' : 'Customize your experience and manage data'}</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 items-start">
        
        {/* COLUMN 1 */}
        <div className="space-y-8">
          
          {/* Shop Details Card */}
          <div className="premium-card">
            <div className={`flex items-center gap-4 mb-8 ${isRtl ? 'flex-row-reverse' : 'flex-row'}`}>
              <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                <Globe size={24} />
              </div>
              <div className={isRtl ? 'text-right flex-1' : 'text-left flex-1'}>
                <h3 className="text-xl font-black text-slate-800">{isRtl ? 'معلومات المتجر' : 'Shop Details'}</h3>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className={`space-y-2 ${isRtl ? 'text-right' : 'text-left'}`}>
                <label className="form-label">{t('shop_name')}</label>
                <input type="text" value={appData.settings.shopName || ''} onChange={(e) => { updateSettings('shopName', e.target.value); updateSettings('invoiceName', e.target.value); }} className="form-input" />
              </div>
              <div className={`space-y-2 ${isRtl ? 'text-right' : 'text-left'}`}>
                <label className="form-label">{t('shop_phone')}</label>
                <input type="text" placeholder={isRtl ? 'مثال: 212600000000+' : 'e.g. +212 600-000000'} value={appData.settings.shopPhone || ''} onChange={(e) => { updateSettings('shopPhone', e.target.value); updateSettings('invoicePhone', e.target.value); }} className="form-input" />
              </div>
              <div className={`space-y-2 md:col-span-2 ${isRtl ? 'text-right' : 'text-left'}`}>
                <label className="form-label">{t('shop_address')}</label>
                <input type="text" placeholder={isRtl ? 'مثال: الدار البيضاء، المغرب' : 'e.g. Casablanca, Morocco'} value={appData.settings.shopAddress || ''} onChange={(e) => updateSettings('shopAddress', e.target.value)} className="form-input" />
              </div>
            </div>
            
            <div className={`mt-6 flex ${isRtl ? 'justify-end' : 'justify-start'}`}>
              <button onClick={() => toast.success(isRtl ? 'تم حفظ التعديلات بنجاح' : 'Settings saved successfully', { duration: 3000 })} className="px-6 py-3 rounded-xl bg-primary text-white font-black text-sm transition-all hover:bg-emerald-700 flex items-center gap-2 shadow-lg hover:shadow-xl hover:-translate-y-0.5">
                <CheckCircle size={18} /> {isRtl ? 'حفظ التغييرات' : 'Save Changes'}
              </button>
            </div>
          </div>

          {/* Invoice & Language Card */}
          <div className="premium-card">
            <h3 className={`text-xl font-black text-slate-800 mb-6 ${isRtl ? 'text-right' : 'text-left'}`}>{isRtl ? 'إعدادات الفاتورة واللغة' : 'Invoice & Language'}</h3>
            
            <div className={`space-y-2 mb-6 ${isRtl ? 'text-right' : 'text-left'}`}>
              <label className="form-label">{t('language')}</label>
              <div className="flex gap-2">
                {['ar', 'fr', 'en'].map((l) => (
                  <button key={l} onClick={() => updateSettings('language', l)} className={`flex-1 h-[42px] rounded-xl font-black uppercase tracking-widest text-xs transition-all ${appData.settings.language === l ? 'bg-primary text-white shadow-md' : 'bg-slate-50 border border-slate-200 text-slate-400'}`}>{l}</button>
                ))}
              </div>
            </div>

            <div className={`space-y-4 mb-6 ${isRtl ? 'text-right' : 'text-left'}`}>
              <label className="form-label">{isRtl ? 'شكل طباعة الفاتورة' : 'Invoice Print Format'}</label>
              <div className="flex flex-col sm:flex-row gap-4">
                <button onClick={() => updateSettings('invoiceFormat', 'ticket')} className={`flex-1 p-4 rounded-2xl border-2 transition-all flex items-center justify-center gap-3 ${appData.settings.invoiceFormat === 'ticket' || !appData.settings.invoiceFormat ? 'border-primary bg-primary/5 text-primary' : 'border-slate-200 bg-slate-50 text-slate-400 hover:border-primary/50'}`}>
                  <Receipt size={20} /> <span className="font-bold text-sm">{isRtl ? 'وصل حراري (Ticket)' : 'Thermal Receipt'}</span>
                </button>
                <button onClick={() => updateSettings('invoiceFormat', 'a4')} className={`flex-1 p-4 rounded-2xl border-2 transition-all flex items-center justify-center gap-3 ${appData.settings.invoiceFormat === 'a4' ? 'border-primary bg-primary/5 text-primary' : 'border-slate-200 bg-slate-50 text-slate-400 hover:border-primary/50'}`}>
                  <FileText size={20} /> <span className="font-bold text-sm">{isRtl ? 'ورقة عادية (A4)' : 'A4 Document'}</span>
                </button>
              </div>
            </div>

            <div className={`space-y-2 mb-6 ${isRtl ? 'text-right' : 'text-left'}`}>
              <label className="form-label">{isRtl ? 'شروط الفاتورة (تظهر أسفل الفاتورة)' : 'Invoice Terms'}</label>
              <textarea 
                rows={2}
                placeholder={isRtl ? 'مثال: البضاعة المباعة لا تسترد ولا تستبدل بعد 7 أيام...' : 'e.g. Items cannot be returned after 7 days...'}
                value={appData.settings.invoiceTerms || ''} 
                onChange={(e) => updateSettings('invoiceTerms', e.target.value)} 
                className="form-input resize-none" 
              />
            </div>

            <button onClick={() => setShowPreviewModal(true)} className="w-full px-6 py-4 rounded-xl bg-slate-900 text-white font-black text-sm uppercase tracking-widest hover:bg-black transition-all flex items-center justify-center gap-2">
              <Printer size={18} /> {isRtl ? 'معاينة الفاتورة' : 'Preview Invoice'}
            </button>
          </div>

        </div>

        {/* COLUMN 2 */}
        <div className="space-y-8">
          
          {/* Backup & Sync Card */}
          <div className="premium-card">
            <div className={`flex items-center gap-4 mb-8 ${isRtl ? 'flex-row-reverse' : 'flex-row'}`}>
              <div className="h-12 w-12 rounded-xl bg-violet-100 flex items-center justify-center text-violet-600">
                <Zap size={24} />
              </div>
              <div className={isRtl ? 'text-right flex-1' : 'text-left flex-1'}>
                <h3 className="text-xl font-black text-slate-800">{isRtl ? 'النسخ الاحتياطي التلقائي والمزامنة' : 'Auto Backup & Sync'}</h3>
              </div>
            </div>

            <div className={`flex items-center justify-between p-5 rounded-2xl border-2 ${appData.settings.autoBackup ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 bg-white'} mb-8`}>
              <div className={isRtl ? 'text-right' : 'text-left'}>
                <h4 className="font-black text-slate-800">{isRtl ? 'النسخ الاحتياطي التلقائي' : 'Automatic Backup'}</h4>
                <p className="text-xs text-slate-500 mt-1">{isRtl ? 'يتم أخذ نسخة صامتة يومياً وحفظها في حاسوبك' : 'Creates a daily silent backup on your PC'}</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" className="sr-only peer" checked={!!appData.settings.autoBackup} onChange={(e) => updateSettings('autoBackup', e.target.checked)} />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] rtl:after:right-[2px] rtl:after:left-auto after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
              </label>
            </div>

            {isFirebaseLoading ? (
              <div className="py-4 text-center text-xs font-black text-violet-600 animate-pulse">{isRtl ? 'جاري الاتصال...' : 'Connecting...'}</div>
            ) : !firebaseUser ? (
              <button onClick={onLogin} className="w-full px-6 py-4 rounded-2xl bg-violet-600 text-white font-black text-sm hover:bg-violet-700 transition-all flex items-center justify-center gap-3">
                <Users size={18} /> {isRtl ? 'تفعيل المزامنة السحابية (Google)' : 'Activate Google Cloud Sync'}
              </button>
            ) : (
              <div className="space-y-6">
                <div className={`flex items-center gap-4 p-4 rounded-xl bg-violet-50 border border-violet-100 ${isRtl ? 'flex-row-reverse text-right' : 'flex-row text-left'}`}>
                  {firebaseUser.photoURL ? <img src={firebaseUser.photoURL} alt="User" className="h-10 w-10 rounded-full" /> : <div className="h-10 w-10 rounded-full bg-violet-200 flex items-center justify-center font-black">{firebaseUser.displayName?.charAt(0)}</div>}
                  <div className="flex-1">
                    <p className="text-sm font-black text-slate-800">{firebaseUser.displayName}</p>
                    <p className="text-xs text-slate-500">{firebaseUser.email}</p>
                  </div>
                  <button onClick={onLogout} className="text-red-500 text-xs font-bold hover:underline">{isRtl ? 'فصل' : 'Disconnect'}</button>
                </div>

                {/* Auto Cloud Sync Toggle */}
                <div className={`flex items-center justify-between p-4 rounded-2xl border-2 ${appData.settings.autoCloudBackup !== false ? 'border-violet-500 bg-violet-50/60' : 'border-slate-200 bg-white'}`}>
                  <div className={isRtl ? 'text-right' : 'text-left'}>
                    <h4 className="font-black text-slate-800 text-sm">{isRtl ? 'إرسال نسخة سحابية تلقائياً (كل 10 ساعات)' : 'Auto Cloud Backup (Every 10 hours)'}</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">{isRtl ? 'يتم رفع نسخة احتياطية من قاعدة البيانات تلقائياً لحساب Google Drive المتصل كل 10 ساعات' : 'Automatically syncs database to Google Drive every 10 hours'}</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input type="checkbox" className="sr-only peer" checked={appData.settings.autoCloudBackup !== false} onChange={(e) => updateSettings('autoCloudBackup', e.target.checked)} />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] rtl:after:right-[2px] rtl:after:left-auto after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-violet-600"></div>
                  </label>
                </div>

                {/* Last Cloud Backup Time Display */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-bold">
                  <div className="flex items-center gap-2.5 text-slate-700">
                    <Clock className="w-4 h-4 text-violet-600 shrink-0" />
                    <span>{isRtl ? 'آخر نسخة تم إرسالها إلى Google Drive:' : 'Last backup sent to Google Drive:'}</span>
                    <span className="font-black text-violet-700 px-2 py-0.5 bg-violet-100/80 rounded-lg">
                      {localStorage.getItem('gamra_last_cloud_backup_time') || appData.settings.lastCloudBackupTime || (isRtl ? 'لم يتم الإرسال بعد' : 'Not sent yet')}
                    </span>
                  </div>
                  {(() => {
                    const lastTs = Number(localStorage.getItem('gamra_last_cloud_backup_ts') || appData.settings.lastCloudBackupTimestamp || 0);
                    if (!lastTs) return null;
                    const nextTs = lastTs + 10 * 60 * 60 * 1000;
                    const diffMs = nextTs - Date.now();
                    if (diffMs <= 0) return <span className="text-emerald-600 text-[10px] font-black uppercase tracking-wider">{isRtl ? 'جاهز للإرسال التلقائي الآن' : 'Ready for auto backup'}</span>;
                    const hrs = Math.floor(diffMs / (3600 * 1000));
                    const mins = Math.floor((diffMs % (3600 * 1000)) / (60 * 1000));
                    return (
                      <span className="text-slate-500 text-[10px] font-medium shrink-0">
                        {isRtl ? `النسخة التلقائية القادمة بعد: ${hrs} س و ${mins} د` : `Next auto backup in: ${hrs}h ${mins}m`}
                      </span>
                    );
                  })()}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <button onClick={onBackup} className="px-4 py-4 rounded-xl bg-slate-900 text-white font-black text-xs hover:bg-black transition-all flex flex-col items-center gap-2"><Upload size={18} /> {isRtl ? 'رفع للسحاب الآن' : 'Upload to Cloud Now'}</button>
                  <button onClick={onRestore} className="px-4 py-4 rounded-xl bg-white border border-slate-200 text-slate-700 font-black text-xs hover:bg-slate-50 transition-all flex flex-col items-center gap-2"><Download size={18} /> {isRtl ? 'استرجاع من السحاب' : 'Restore from Cloud'}</button>
                </div>
              </div>
            )}
          </div>

          {/* AI Data Analyzer Card */}
          <div className="premium-card">
            <div className={`flex items-center gap-4 mb-8 ${isRtl ? 'flex-row-reverse' : 'flex-row'}`}>
              <div className="h-12 w-12 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                <Sparkles size={24} />
              </div>
              <div className={isRtl ? 'text-right flex-1' : 'text-left flex-1'}>
                <h3 className="text-xl font-black text-slate-800">{isRtl ? 'المحلل الذكي (Gemini AI)' : 'AI Data Analyzer'}</h3>
              </div>
            </div>
            
            <div className={`space-y-2 ${isRtl ? 'text-right' : 'text-left'}`}>
              <label className="form-label">{isRtl ? 'مفتاح GEMINI_API_KEY' : 'GEMINI_API_KEY'}</label>
              <input type="password" placeholder={isRtl ? 'أدخل مفتاح Google Gemini API هنا...' : 'Enter your Google Gemini API key...'} value={appData.settings.geminiApiKey || ''} onChange={(e) => updateSettings('geminiApiKey', e.target.value)} className="form-input font-mono text-center" />
              <p className="text-xs text-slate-500 mt-2">
                {isRtl ? 'للحصول على مفتاح مجاني، قم بزيارة: Google AI Studio.' : 'Get your free API key from Google AI Studio.'}
              </p>
            </div>

            <div className={`mt-6 flex ${isRtl ? 'justify-end' : 'justify-start'}`}>
              <button onClick={() => toast.success(isRtl ? 'تم حفظ المفتاح بنجاح' : 'API Key saved successfully', { duration: 3000 })} className="px-6 py-3 rounded-xl bg-emerald-600 text-white font-black text-sm transition-all hover:bg-emerald-700 flex items-center gap-2 shadow-lg hover:shadow-xl hover:-translate-y-0.5">
                <CheckCircle size={18} /> {isRtl ? 'حفظ التغييرات' : 'Save Changes'}
              </button>
            </div>
          </div>

          {/* Password Change Card */}
          <div className="premium-card">
            <h3 className={`text-xl font-black text-slate-800 mb-6 ${isRtl ? 'text-right' : 'text-left'}`}>{t('password_change')}</h3>
            <form onSubmit={handlePassChange} className="space-y-4">
              {passMsg && <div className={`p-3 rounded-xl text-xs font-black uppercase text-center ${passMsg.type === 'error' ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>{passMsg.text}</div>}
              <input type="password" placeholder={t('current_pass')} value={currentPass} onChange={(e) => setCurrentPass(e.target.value)} className="form-input text-center" />
              <input type="password" placeholder={t('new_pass')} value={newPass} onChange={(e) => setNewPass(e.target.value)} className="form-input text-center" />
              <button type="submit" className="w-full py-4 rounded-xl bg-slate-900 text-white font-black text-sm hover:bg-black transition-all">{t('save_pass')}</button>
            </form>
          </div>

          {/* Advanced Local Data Card */}
          <div className="premium-card border-red-200 bg-red-50/30">
              <h3 className={`text-xl font-black text-red-700 mb-6 ${isRtl ? 'text-right' : 'text-left'}`}>{isRtl ? 'خيارات متقدمة وخطيرة' : 'Advanced Local Data'}</h3>
              <div className="grid grid-cols-3 gap-3">
                <button className="p-3 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-xs flex flex-col items-center gap-2 hover:bg-slate-50" onClick={async () => {
                  if ((window as any).electron && (window as any).electron.exportBackup) {
                    const success = await (window as any).electron.exportBackup(appData);
                    if (success) alert(isRtl ? 'تم التصدير' : 'Exported');
                  }
                }}><Download size={16}/> {t('export')}</button>
                <button className="p-3 rounded-xl bg-white border border-emerald-200 text-emerald-700 font-bold text-xs flex flex-col items-center gap-2 hover:bg-emerald-50" onClick={async () => {
                  if ((window as any).electron && (window as any).electron.importBackup) {
                    const data = await (window as any).electron.importBackup();
                    if (data && confirm(isRtl ? 'سيتم استبدال البيانات. هل أنت متأكد؟' : 'Replace all data?')) {
                      await (window as any).electron.writeDatabase(data); window.location.reload();
                    }
                  }
                }}><Upload size={16}/> {isRtl ? 'استيراد' : 'Import'}</button>
                <button className="p-3 rounded-xl bg-red-600 text-white font-bold text-xs flex flex-col items-center gap-2 hover:bg-red-700" onClick={async () => {
                  if (confirm('هل أنت متأكد؟ سيتم مسح جميع البيانات!')) {
                    localStorage.removeItem('POS_LOCAL_DATA');
                    if ((window as any).electron && (window as any).electron.writeDatabase) await (window as any).electron.writeDatabase(null);
                    window.location.reload();
                  }
                }}><Trash2 size={16}/> {t('clear')}</button>
              </div>
          </div>

        </div>

      </div>

      {/* Invoice Preview Modal */}
      <AnimatePresence>
        {showPreviewModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-slate-100 rounded-[32px] w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200">
              <div className="p-6 border-b border-slate-200 flex justify-between items-center bg-white">
                <h3 className="text-xl font-black text-slate-800 italic">{isRtl ? 'معاينة الفاتورة التجريبية' : 'Sample Invoice Preview'}</h3>
                <button onClick={() => setShowPreviewModal(false)} className="h-10 w-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-rose-100 hover:text-rose-600 transition-all"><X size={20} /></button>
              </div>
              <div className="p-6 overflow-y-auto custom-scrollbar flex-1 flex justify-center bg-slate-100">
                <div className="w-full max-w-full shadow-lg bg-white overflow-hidden" style={{ minHeight: '400px' }}>
                  <PrintableInvoice
                    sale={{
                      id: 'SAMPLE-123', total: 150.50, discount: 10.00, finalTotal: 140.50, paymentMethod: 'cash', date: new Date().toISOString(), userId: 'admin-1',
                      items: [{ productId: '1', name: isRtl ? 'منتج تجريبي 1' : 'Sample Item 1', qty: 2, price: 50.25, costPrice: 40 }, { productId: '2', name: isRtl ? 'منتج تجريبي 2' : 'Sample Item 2', qty: 1, price: 50.00, costPrice: 30 }]
                    }}
                    t={t} isRtl={isRtl} clients={[]} settings={appData.settings}
                  />
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </motion.div>
  );
}

