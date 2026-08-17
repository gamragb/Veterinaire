import { translations, Language } from './i18n';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import GamraStockView from "./views/GamraStockView";
import GamraSupplierView from "./views/GamraSupplierView";
import GamraClientsView from './views/GamraClientsView';
import GuideView from './views/GuideView';
import { AutoUpdaterModal } from "./components/AutoUpdaterModal";
import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import toast, { Toaster } from 'react-hot-toast';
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
import { storage } from "./storage";
import { hashPassword, isHashed } from "./crypto";
import type {
  Client,
  Product,
  Category,
  Sale,
  PaymentRecord,
  AppData,
  Cheque,
  Supplier,
} from "./storage";
import { analyzeStoreData, AIAnalysis } from "./geminiService";
import {
  saveBackupToCloud, 
  loadBackupFromCloud,
  GoogleTokenExpiredError,
  isGoogleUserTokenValid,
} from "./driveSync";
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
import { Login } from "./components/Login";
import { Sidebar } from "./components/Sidebar";
import { OnboardingModal } from "./components/OnboardingModal";
import { StaffManagementView } from "./views/StaffManagementView";
import { ActivityLogView } from "./views/ActivityLogView";
import { NotificationsView } from "./views/NotificationsView";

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


import { POSView } from './views/POSView';
import { SettingsView } from './views/SettingsView';
import { DashboardView } from './views/DashboardView';
import { ArchiveView } from './views/ArchiveView';
import { LicenseScreen } from './components/LicenseScreen';
import { verifyLicenseKey, generateLicenseKey } from './licenseUtils';
import { TrialModal } from './components/TrialModal';
import { ExpirationReminderModal } from './components/ExpirationReminderModal';

export default function App() {
  const [appData, setAppData] = useState<AppData | null>(null);
  const [machineId, setMachineId] = useState<string | null>(null);

  useEffect(() => {
    storage.initAsync().then(data => {
      if (!data.settings?.licenseKey && !localStorage.getItem('gamra_pos_trial_activated')) {
        const trialKey = generateLicenseKey(7);
        data.settings = { ...data.settings, licenseKey: trialKey };
        localStorage.setItem('gamra_pos_trial_activated', 'true');
      }
      setAppData(data);
    });
    
    // Fetch machine ID
    if ((window as any).electron && (window as any).electron.getMachineId) {
      (window as any).electron.getMachineId().then((id: string) => setMachineId(id));
    } else {
      // Fallback for browser
      setMachineId('GAMRA-WEB');
    }
  }, []);

  const lang = appData?.settings?.language || "ar";
  const t = (key: string) => (translations as any)[lang]?.[key] || key;
  const isRtl = lang === "ar";


  const [activeTab, setActiveTab] = useState<
    | "pos"
    | "stock"
    | "dashboard"
    | "reports"
    | "users"
    | "settings"
    | "customers"
    | "archive"
    | "suppliers"
    | "staff"
    | "notifications"
    | "customers"
    | "guide"
  >("dashboard");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeUserId, setActiveUserId] = useState<string | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const currentUser = appData?.users?.find((u: any) => u.id === activeUserId) || null;
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(
    () => !localStorage.getItem('gamra_pos_onboarded')
  );
  const [showTrialStatus, setShowTrialStatus] = useState(true);
  const [showExpirationReminder, setShowExpirationReminder] = useState(false);

  // Firebase auth & cloud sync state integration
  const [firebaseUser, setFirebaseUser] = useState<any>(null);
  const [isFirebaseLoading, setIsFirebaseLoading] = useState(false);
  const [syncStatus, setSyncStatus] = useState<{type: 'success' | 'error' | 'info'; text: string} | null>(null);

  // Auto Updater State
  const [updateInfo, setUpdateInfo] = useState<any>(null);
  const [updateReady, setUpdateReady] = useState(false);
  const [updaterTrigger, setUpdaterTrigger] = useState(0);

  useEffect(() => {
    if ((window as any).electron) {
      (window as any).electron.onUpdateAvailable((info: any) => {
        setUpdateInfo(info || { version: "جديد", releaseNotes: "تم العثور على تحديث." });
        setUpdateReady(false);
        (window as any).updaterProgress = null; setUpdaterTrigger(t => t + 1);
      });
      (window as any).electron.onUpdateDownloaded((info: any) => {
        setUpdateInfo(info || { version: "جديد", releaseNotes: "تم تحميل التحديث." });
        setUpdateReady(true);
      });
      if ((window as any).electron.onDownloadProgress) {
        (window as any).electron.onDownloadProgress((progressObj: any) => {
          (window as any).updaterProgress = progressObj; setUpdaterTrigger(t => t + 1);
        });
      }
    }
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem('googleUser');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setFirebaseUser(parsed);
        if (parsed && parsed.expires_at && Date.now() >= parsed.expires_at) {
          setSyncStatus({
            type: "error",
            text: isRtl
              ? "تنبيه: انتهت صلاحية اتصال Google Drive. يرجى الضغط على 'ربط Google Drive' لتجديد الاتصال."
              : "Notice: Google Drive session expired. Please click 'Connect Google Drive' to renew."
          });
        }
      } catch (e) {
        localStorage.removeItem('googleUser');
      }
    }
  }, [isRtl]);

  const handleFirebaseLogin = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      setIsFirebaseLoading(true);
      try {
        const userInfo = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
        }).then(res => res.json());

        const expiresInMs = (tokenResponse.expires_in || 3600) * 1000;
        const expiresAt = Date.now() + expiresInMs;

        const user = { 
          ...userInfo, 
          uid: tokenResponse.access_token,
          access_token: tokenResponse.access_token,
          expires_at: expiresAt
        };
        setFirebaseUser(user);
        localStorage.setItem('googleUser', JSON.stringify(user));
        
        setSyncStatus({
          type: "success",
          text: isRtl 
            ? "تم تسجيل الدخول وربط السحاب بنجاح!" 
            : "Signed in and secure cloud connected successfully!"
        });
      } catch (err: any) {
        setSyncStatus({
          type: "error",
          text: isRtl ? "تفاصيل الخطأ: " + err.message : "Error: " + err.message
        });
      } finally {
        setIsFirebaseLoading(false);
      }
    },
    onError: (error) => {
      setSyncStatus({
        type: "error",
        text: isRtl ? "تفاصيل الخطأ: فشل تسجيل الدخول بـ Google" : "Error: Google Login Failed"
      });
      setIsFirebaseLoading(false);
    },
    scope: 'https://www.googleapis.com/auth/drive.file'
  });

  const handleCloudBackup = async () => {
    if (!firebaseUser || !appData) return;
    const token = firebaseUser.access_token || firebaseUser.uid;
    if (!token || (firebaseUser.expires_at && Date.now() >= firebaseUser.expires_at)) {
      setSyncStatus({
        type: "error",
        text: isRtl 
          ? "انتهت صلاحية الجلسة! يرجى إعادة ربط حساب Google Drive بالضغط على زر الاتصال." 
          : "Session expired! Please reconnect your Google Drive account."
      });
      return;
    }

    setIsFirebaseLoading(true);
    setSyncStatus(null);
    try {
      await saveBackupToCloud(token, appData);
      const now = Date.now();
      const currentTime = new Date(now).toLocaleTimeString(isRtl ? 'ar-MA' : 'en-US', { hour: '2-digit', minute: '2-digit' });
      const fullDateStr = new Date(now).toLocaleString(isRtl ? 'ar-MA' : 'fr-FR', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
      localStorage.setItem('gamra_last_cloud_backup_time', fullDateStr);
      localStorage.setItem('gamra_last_cloud_backup_ts', String(now));
      setAppData((prev: AppData) => {
        if (!prev) return prev;
        return {
          ...prev,
          settings: {
            ...prev.settings,
            lastCloudBackupTime: fullDateStr,
            lastCloudBackupTimestamp: now,
          }
        };
      });
      setSyncStatus({
        type: "success",
        text: isRtl 
          ? `تم رفع النسخة الاحتياطية بنجاح إلى Google Drive على الساعة ${currentTime}!` 
          : `Backup successfully secured on Google Drive at ${currentTime}!`
      });
    } catch (err: any) {
      if (err instanceof GoogleTokenExpiredError || err?.name === 'GoogleTokenExpiredError' || err?.message?.includes('401')) {
        setSyncStatus({
          type: "error",
          text: isRtl 
            ? "انتهت صلاحية جلسة Google Drive! يرجى إزالة الربط وإعادة الاتصال بحسابك." 
            : "Google Drive session expired! Please disconnect and reconnect your account."
        });
      } else {
        setSyncStatus({
          type: "error",
          text: isRtl 
            ? "فشلت المزامنة: " + err.message 
            : "Sync failed: " + err.message
        });
      }
    } finally {
      setIsFirebaseLoading(false);
    }
  };

  const handleCloudRestore = async () => {
    if (!firebaseUser) return;
    const token = firebaseUser.access_token || firebaseUser.uid;
    if (!token || (firebaseUser.expires_at && Date.now() >= firebaseUser.expires_at)) {
      setSyncStatus({
        type: "error",
        text: isRtl 
          ? "انتهت صلاحية الجلسة! يرجى إعادة ربط حساب Google Drive أولاً." 
          : "Session expired! Please reconnect your Google Drive account first."
      });
      return;
    }

    if (!confirm(isRtl 
      ? "هل أنت متأكد؟ هذا الإجراء سيقوم باستبدال كافة البيانات المحلية بالنسخة السحابية المحددة!" 
      : "Are you sure? This will replace all your local data with the cloud database!")) return;
    setIsFirebaseLoading(true);
    setSyncStatus(null);
    try {
      const restored = await loadBackupFromCloud(token);
      if (restored) {
        setAppData(restored);
        setSyncStatus({
          type: "success",
          text: isRtl 
            ? "تمت استعادة وتحديث قاعدة كافة البيانات من السحاب بنجاح!" 
            : "Database successfully restored from Cloud backup!"
        });
      } else {
        setSyncStatus({
          type: "info",
          text: isRtl 
            ? "لم يتم العثور على أي نسخة احتياطية سحابية سابقة لرفعها." 
            : "No previous cloud backup found for this account."
        });
      }
    } catch (err: any) {
      if (err instanceof GoogleTokenExpiredError || err?.name === 'GoogleTokenExpiredError' || err?.message?.includes('401')) {
        setSyncStatus({
          type: "error",
          text: isRtl 
            ? "انتهت صلاحية الجلسة! يرجى إعادة الاتصال بحساب Google Drive." 
            : "Session expired! Please reconnect your Google Drive account."
        });
      } else {
        setSyncStatus({
          type: "error",
          text: isRtl 
            ? "فشلت استعادة البيانات: " + err.message 
            : "Restore failed: " + err.message
        });
      }
    } finally {
      setIsFirebaseLoading(false);
    }
  };

  const handleFirebaseLogout = async () => {
    setIsFirebaseLoading(true);
    setSyncStatus(null);
    try {
      googleLogout();
      setFirebaseUser(null);
      localStorage.removeItem('googleUser');
      setSyncStatus({
        type: "info",
        text: isRtl 
          ? "تم فصل السحاب السحابي بنجاح." 
          : "Cloud synchronized backup disconnected successfully."
      });
    } catch (err: any) {
      setSyncStatus({
        type: "error",
        text: isRtl ? "فشل فصل السحاب: " + err.message : "Logout failed: " + err.message
      });
    } finally {
      setIsFirebaseLoading(false);
    }
  };

  // Auto Google Drive Cloud Backup Every 10 Hours
  useEffect(() => {
    if (!firebaseUser || !appData || appData.settings?.autoCloudBackup === false) return;

    const checkAndTriggerAutoBackup = async () => {
      const token = firebaseUser.access_token || firebaseUser.uid;
      if (!token || (firebaseUser.expires_at && Date.now() >= firebaseUser.expires_at)) {
        console.warn("[Auto Cloud Sync] Token expired or invalid. Skipping auto cloud backup.");
        return;
      }

      const lastTs = Number(localStorage.getItem('gamra_last_cloud_backup_ts') || appData.settings?.lastCloudBackupTimestamp || 0);
      const now = Date.now();
      const tenHoursMs = 10 * 60 * 60 * 1000; // 10 hours

      if (now - lastTs >= tenHoursMs) {
        console.log("[Auto Cloud Sync] 10 hours interval reached. Triggering automatic Google Drive backup...");
        try {
          await saveBackupToCloud(token, appData);
          const fullDateStr = new Date().toLocaleString(isRtl ? 'ar-MA' : 'fr-FR', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
          localStorage.setItem('gamra_last_cloud_backup_time', fullDateStr);
          localStorage.setItem('gamra_last_cloud_backup_ts', String(Date.now()));
          setAppData((prev: AppData) => {
            if (!prev) return prev;
            return {
              ...prev,
              settings: {
                ...prev.settings,
                lastCloudBackupTime: fullDateStr,
                lastCloudBackupTimestamp: Date.now(),
              }
            };
          });
          const currentTime = new Date().toLocaleTimeString(isRtl ? 'ar-MA' : 'en-US', { hour: '2-digit', minute: '2-digit' });
          setSyncStatus({
            type: "success",
            text: isRtl 
              ? `تم إرسال النسخة التلقائية بنجاح إلى Google Drive على الساعة ${currentTime}!` 
              : `Auto-backup successfully uploaded to Google Drive at ${currentTime}!`
          });
        } catch (err: any) {
          console.error("[Auto Cloud Sync] Failed:", err);
          if (err instanceof GoogleTokenExpiredError || err?.name === 'GoogleTokenExpiredError' || err?.message?.includes('401')) {
            setSyncStatus({
              type: "error",
              text: isRtl 
                ? "تنبيه النسخ التلقائي: انتهت صلاحية جلسة Google Drive. يرجى إعادة الاتصال." 
                : "Auto-backup notice: Google Drive session expired. Please reconnect."
            });
          }
        }
      }
    };

    checkAndTriggerAutoBackup();
    const intervalId = setInterval(checkAndTriggerAutoBackup, 5 * 60 * 1000);
    return () => clearInterval(intervalId);
  }, [firebaseUser, appData?.settings?.autoCloudBackup, appData?.settings?.lastCloudBackupTimestamp, isRtl]);

  const lowStockProducts = useMemo(() => {
    return appData?.products?.filter((p) => p.qty <= (p.minQty || 5)) || [];
  }, [appData?.products]);

  // Sync with local storage
  useEffect(() => {
    if (appData) {
      storage.saveData(appData);
    }
  }, [appData]);

  // Inject Theme Styles
  useEffect(() => {
    const root = document.documentElement;
    const primary = appData?.settings?.primaryColor || "#2563eb";
    const accent = appData?.settings?.accentColor || "#10b981";

    root.style.setProperty("--primary", primary);
    root.style.setProperty("--primary-hover", primary + "dd");
    root.style.setProperty("--accent", accent);
    root.style.setProperty("--primary-glow", primary + "0d");
  }, [appData?.settings?.primaryColor, appData?.settings?.accentColor]);

  // Periodic expiration check
  useEffect(() => {
    if (!isAuthenticated || !appData || !machineId) return;

    const checkExpiration = () => {
      const licenseCheck = verifyLicenseKey(appData?.settings?.licenseKey || '', machineId);
      if (licenseCheck.valid && licenseCheck.expiresAt) {
        const remainingDays = Math.ceil((licenseCheck.expiresAt - Date.now()) / (1000 * 60 * 60 * 24));
        if (remainingDays <= 10 && remainingDays >= 0) {
          const lastReminderStr = localStorage.getItem('gamra_pos_last_reminder');
          const lastReminder = lastReminderStr ? parseInt(lastReminderStr, 10) : 0;
          const now = Date.now();
          if (now - lastReminder > 2 * 60 * 60 * 1000) { // 2 hours
            setShowExpirationReminder(true);
          }
        }
      }
    };
    
    checkExpiration();
    const interval = setInterval(checkExpiration, 5 * 60 * 1000); // Check every 5 minutes
    
    return () => clearInterval(interval);
  }, [appData?.settings?.licenseKey, isAuthenticated, machineId]);

  const handleLogin = async (username: string, pass: string) => {
    if (!username || !pass) {
      setLoginError(isRtl ? "يرجى إدخال اسم المستخدم وكلمة المرور" : "Please enter username and password");
      return;
    }
    
    const users = appData?.users || [];
    const hashedAttempt = await hashPassword(pass);
    
    // Find valid user (support both legacy plain text and new hashed passwords)
    let validUser = users.find(u => u.username === username && (u.password === pass || u.password === hashedAttempt));

    if (validUser) {
      // Auto-migrate legacy plain text to hashed
      if (validUser.password === pass && !isHashed(pass)) {
        setAppData((prev: AppData) => ({
          ...prev,
          users: (prev.users || []).map(u => u.id === validUser!.id ? { ...u, password: hashedAttempt } : u)
        }));
      }

      setIsAuthenticated(true);
      setActiveUserId(validUser.id);
      setLoginError(null);
      
      // Log activity
      storage.logActivity('STAFF', 'login', isRtl ? `تسجيل دخول: ${username}` : `Logged in: ${username}`, validUser.id, username);
    } else {
      setLoginError(isRtl ? "اسم المستخدم أو كلمة المرور غير صحيحة" : "Invalid username or password");
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setActiveUserId(null);
  };

  if (!appData || !machineId) return <div className="flex items-center justify-center min-h-screen text-indigo-600 font-bold">Loading POS System...</div>;

  const licenseCheck = verifyLicenseKey(appData?.settings?.licenseKey || '', machineId);
  if (!licenseCheck.valid) {
    return (
      <LicenseScreen 
        machineId={machineId}
        onActivate={(key) => {
          const res = verifyLicenseKey(key, machineId);
          if (res.valid) {
            setAppData((prev: any) => ({ ...prev, settings: { ...prev.settings, licenseKey: key } }));
            localStorage.removeItem('gamra_pos_trial_activated');
            setLoginError(null);
          } else {
            setLoginError(res.error || 'invalid_key');
          }
        }} 
        error={loginError || undefined} 
        status={licenseCheck.error === 'no_key' ? 'no_key' : 'expired'} 
        isRtl={isRtl} 
        t={t} 
      />
    );
  }

  if (!isAuthenticated) {
    return (
      <>

        <Login onLogin={handleLogin} error={loginError} t={t} isRtl={isRtl} />
      </>
    );
  }

  return (
    <>
      {showOnboarding && (
        <OnboardingModal onComplete={() => {
          setShowOnboarding(false);
          localStorage.setItem('gamra_pos_onboarded', 'true');
        }} />
      )}
      {showTrialStatus && localStorage.getItem('gamra_pos_trial_activated') === 'true' && licenseCheck.expiresAt && (
        <TrialModal 
          expiresAt={licenseCheck.expiresAt} 
          machineId={machineId}
          onActivate={(key) => {
            const clean = key.trim().toUpperCase();
            const res = verifyLicenseKey(clean, machineId);
            if (res.valid) {
              setAppData((prev: any) => ({ ...prev, settings: { ...prev.settings, licenseKey: clean } }));
              localStorage.removeItem('gamra_pos_trial_activated');
              setShowTrialStatus(false);
              toast.success(isRtl ? 'تم تفعيل البرنامج بنجاح!' : 'Programme activé avec succès !');
            } else {
              const msg = res.error === 'invalid_machine' 
                ? (isRtl ? 'هذا الكود غير مخصص لهذا الجهاز' : 'Code non valide pour cet appareil')
                : res.error === 'expired'
                ? (isRtl ? 'هذا الكود منتهي الصلاحية' : 'Code expiré')
                : (isRtl ? 'كود التفعيل غير صالح' : 'Code d\'activation invalide');
              toast.error(msg);
              alert(msg);
            }
          }}
          onClose={() => setShowTrialStatus(false)} 
          isRtl={isRtl} 
          t={t} 
        />
      )}
      {showExpirationReminder && licenseCheck.expiresAt && (
        <ExpirationReminderModal
          remainingDays={Math.max(0, Math.ceil((licenseCheck.expiresAt - Date.now()) / (1000 * 60 * 60 * 24)))}
          isRtl={isRtl}
          onClose={() => {
            localStorage.setItem('gamra_pos_last_reminder', Date.now().toString());
            setShowExpirationReminder(false);
          }}
        />
      )}
      <MainLayout
      appData={appData}
      setAppData={setAppData}
      activeTab={activeTab}
      setActiveTab={setActiveTab}
      isSidebarOpen={isSidebarOpen}
      setIsSidebarOpen={setIsSidebarOpen}
      handleLogout={handleLogout}
      t={t}
      isRtl={isRtl}
      firebaseUser={firebaseUser}
      isFirebaseLoading={isFirebaseLoading}
      syncStatus={syncStatus}
      onBackup={handleCloudBackup}
      onRestore={handleCloudRestore}
      onLogin={handleFirebaseLogin}
      onLogout={handleFirebaseLogout}
      setSyncStatus={setSyncStatus}
      currentUser={currentUser}
      updateInfo={updateInfo}
      updateReady={updateReady}
      setUpdateInfo={setUpdateInfo}
      machineId={machineId}
    />
    </>
  );
}

// --- Views ---

// --- Views ---


function MainLayout({
  appData,
  setAppData,
  activeTab,
  setActiveTab,
  isSidebarOpen,
  setIsSidebarOpen,
  handleLogout,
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
  updateInfo,
  updateReady,
  setUpdateInfo,
  machineId,
}: {
  appData: AppData;
  setAppData: any;
  activeTab: any;
  setActiveTab: any;
  isSidebarOpen: boolean;
  setIsSidebarOpen: any;
  handleLogout: any;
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
  updateInfo: any;
  updateReady: boolean;
  setUpdateInfo: any;
  machineId?: string;
}) {
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isIframe, setIsIframe] = useState(false);
  const [posInitialConfig, setPosInitialConfig] = useState<{ selectedClientId: string; isReturnMode: boolean } | null>(null);
  const [stockInitialFilter, setStockInitialFilter] = useState<string>('all');
  const lang = appData?.settings?.language || "ar";

  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsIframe(window.self !== window.top);
    }
  }, []);

  const lowStockProducts = useMemo(() => {
    return appData.products.filter((p) => p.qty <= (p.minQty || 5));
  }, [appData.products]);

  const debtAlertClients = useMemo(() => {
    return appData.clients.filter((c) => {
      const status = getDebtStatus(c, isRtl);
      return (
        status &&
        (status.status === "overdue" ||
          status.status === "due_today" ||
          status.status === "near")
      );
    });
  }, [appData.clients, isRtl]);

  const totalAlerts = lowStockProducts.length + debtAlertClients.length;

  return (
    <div
      className="relative flex h-screen overflow-hidden bg-transparent text-slate-800 z-0"
      dir={isRtl ? "rtl" : "ltr"}
    >
      {/* Removed the opaque overlay to let the body background show through */}

      <Sidebar
        isOpen={isSidebarOpen}
        setIsOpen={setIsSidebarOpen}
        activeTab={activeTab}
        setActiveTab={(tab: any) => {
          if (tab === 'stock') setStockInitialFilter('all');
          setActiveTab(tab);
        }}
        onLogout={handleLogout}
        t={t}
        isRtl={isRtl}
        currentUser={currentUser}
        appData={appData}
        machineId={machineId}
      />

      <main className={`flex-1 overflow-y-auto overflow-x-hidden relative z-10 ${activeTab === 'pos' ? 'p-2 sm:p-4' : 'p-8'}`}>
        <div className={activeTab === 'pos' ? 'w-full h-full flex flex-col mx-auto' : 'mx-auto max-w-7xl'}>
          {isIframe && (
            <div className="mb-6 p-4 rounded-3xl bg-amber-50 border-2 border-amber-200 text-amber-900 text-[11px] font-black flex flex-col md:flex-row items-center justify-between gap-4 shadow-sm">
              <div
                className={`flex items-center gap-3 ${isRtl ? "flex-row-reverse text-right" : "text-left"}`}
              >
                <span className="text-xl shrink-0">⚠️</span>
                <p className="leading-relaxed">
                  {isRtl
                    ? "تنبيه لتفادي مشاكل الطباعة: لحماية الصفحات من الظهور بيضاء أو فارغة بسبب حماية البيئة التجريبية للمعاينة، يرجى فتح التطبيق في نافذة مستقلة عبر النقر على الرابط أسفله:"
                    : "Avis d'impression : pour éviter les pages blanches causées par la sécurité de la prévisualisation dans l'Iframe, veuillez ouvrir l'application dans un onglet indépendant en cliquant sur le bouton :"}
                </p>
              </div>
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 px-5 py-3 bg-amber-600 hover:bg-amber-700 text-white rounded-2xl transition-all font-black text-[10px] uppercase tracking-wider flex items-center gap-2 shadow-sm"
              >
                <span>
                  {isRtl ? "فتح في نافذة كاملة جديدة" : "Ouvrir en plein écran"}
                </span>
              </a>
            </div>
          )}

          {activeTab !== 'pos' && (
            <header className="mb-10 flex items-center justify-between">
              <div className="flex items-center gap-4 sm:gap-6">
                <button
                  onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                  className="rounded-2xl bg-white p-3 text-slate-800 border-2 border-slate-200 hover:bg-slate-50 transition-colors shadow-sm"
                >
                  <Menu size={24} />
                </button>
                <div className={isRtl ? "text-right" : "text-left"}>
                  <h1 className="text-4xl font-black tracking-tight text-slate-900 uppercase italic">
                    {t(activeTab)}
                  </h1>
                  <div className="flex items-center gap-3 mt-1.5 overflow-hidden">
                    <span className="text-[10px] font-black text-emerald-600 uppercase tracking-[0.2em] bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                      {t("active_engine")}
                    </span>
                    <div className="h-1 w-1 rounded-full bg-slate-200" />
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">
                      {new Date().toLocaleDateString(isRtl ? "ar-MA" : "en-US", {
                        weekday: "long",
                        month: "long",
                        day: "numeric",
                      })}
                    </p>
                  </div>
                </div>
              </div>

            <div className="flex items-center gap-4">
              {/* Notification Bell Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsNotificationOpen(!isNotificationOpen)}
                  className="relative rounded-2xl bg-white p-3.5 text-slate-700 border-2 border-slate-200 hover:bg-slate-50 transition-colors shadow-sm focus:outline-none flex items-center justify-center cursor-pointer"
                >
                  <Bell
                    size={18}
                    className={
                      totalAlerts > 0
                        ? "text-amber-500 animate-[pulse_1.5s_infinite]"
                        : "text-slate-500"
                    }
                  />
                  {totalAlerts > 0 && (
                    <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-rose-500 text-white font-black text-[9px] flex items-center justify-center border border-white shadow-sm">
                      {totalAlerts}
                    </span>
                  )}
                </button>
                <AnimatePresence>
                  {isNotificationOpen && (
                    <>
                      {/* Invisible backdrop to dismiss notifications */}
                      <div
                        className="fixed inset-0 z-[140]"
                        onClick={() => setIsNotificationOpen(false)}
                      />
                      <motion.div
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 15 }}
                        className={`absolute ${isRtl ? "left-0" : "right-0"} mt-3 w-80 rounded-[32px] bg-white border border-slate-200 p-6 shadow-2xl z-[150] space-y-4 max-h-[500px] overflow-y-auto`}
                      >
                        {/* Stock Alerts section */}
                        <h4
                          className={`text-xs font-black uppercase tracking-widest text-slate-800 italic border-b border-slate-100 pb-3 flex items-center justify-between ${isRtl ? "flex-row-reverse text-right" : "text-left"}`}
                        >
                          <span>
                            {isRtl ? "تنبيهات المخزون" : "Stock Alerts"}
                          </span>
                          <span className="text-[10px] text-rose-500 bg-rose-50 px-2.5 py-1 rounded-full font-black">
                            {lowStockProducts.length}
                          </span>
                        </h4>
                        <div className="space-y-2.5 max-h-[140px] overflow-y-auto pr-1.5 custom-scrollbar">
                          {lowStockProducts.map((p) => (
                            <div
                              key={p.id}
                              className={`flex items-center justify-between p-3.5 rounded-2xl bg-amber-50/70 border border-amber-100 text-[11px] font-bold ${isRtl ? "flex-row-reverse text-right" : "text-left"}`}
                            >
                              <span className="text-slate-800 font-extrabold truncate max-w-[150px]">
                                {p.name}
                              </span>
                              <span className="text-amber-700 font-black shrink-0">
                                {isRtl
                                  ? `باقي: ${p.qty} وحدة`
                                  : `${p.qty} left`}
                              </span>
                            </div>
                          ))}
                          {lowStockProducts.length === 0 && (
                            <p className="text-[10px] text-slate-400 text-center py-2 font-black italic">
                              {isRtl ? "المستويات كافية" : "All stocks good"}
                            </p>
                          )}
                        </div>

                        {/* Debt expiry section */}
                        <h4
                          className={`text-xs font-black uppercase tracking-widest text-slate-800 italic border-b border-t border-slate-100 pt-3 pb-3 flex items-center justify-between ${isRtl ? "flex-row-reverse text-right" : "text-left"}`}
                        >
                          <span>
                            {isRtl ? "آجال استحقاق الديون" : "Debt Deadlines"}
                          </span>
                          <span className="text-[10px] text-amber-500 bg-amber-50 px-2.5 py-1 rounded-full font-black">
                            {debtAlertClients.length}
                          </span>
                        </h4>
                        <div className="space-y-2.5 max-h-[160px] overflow-y-auto pr-1.5 custom-scrollbar">
                          {debtAlertClients.map((c) => {
                            const status = getDebtStatus(c, isRtl);
                            return (
                              <div
                                key={c.id}
                                onClick={() => {
                                  setActiveTab("customers");
                                  setIsNotificationOpen(false);
                                }}
                                className={`flex flex-col p-3 rounded-2xl cursor-pointer hover:brightness-95 transition-all ${status?.colorClass || "bg-slate-50"} ${isRtl ? "text-right" : "text-left"}`}
                              >
                                <div
                                  className={`flex items-center justify-between text-[11px] font-black ${isRtl ? "flex-row-reverse" : "flex-row"}`}
                                >
                                  <span className="truncate max-w-[124px] text-slate-800">
                                    {c.name}
                                  </span>
                                  <span className="shrink-0 text-red-600 font-extrabold" dir="ltr">
                                    <span dir="ltr">{c.debt.toFixed(2)} DH</span>
                                  </span>
                                </div>
                                <div
                                  className={`flex items-center gap-1.5 mt-1 text-[9px] font-black uppercase tracking-wider ${isRtl ? "flex-row-reverse" : "flex-row"} text-slate-500`}
                                >
                                  <Clock
                                    size={10}
                                    className="shrink-0 text-slate-400"
                                  />
                                  <span>{status?.label}</span>
                                </div>
                              </div>
                            );
                          })}
                          {debtAlertClients.length === 0 && (
                            <p className="text-[10px] text-slate-400 text-center py-2 font-black italic">
                              {isRtl
                                ? "لا توجد ديون مستحقة قريباً"
                                : "No credit alerts"}
                            </p>
                          )}
                        </div>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>

              <div className="flex items-center gap-3">
                {firebaseUser && (
                  <div 
                    onClick={() => setActiveTab('settings')}
                    className="flex items-center gap-2.5 rounded-2xl bg-violet-50 hover:bg-violet-100 transition-colors px-4 py-2.5 border-2 border-violet-200 shadow-sm text-violet-700 cursor-pointer shrink-0"
                    title={isRtl ? "اضغط لعرض إعدادات المزامنة السحابية" : "Click for Google Drive sync settings"}
                  >
                    <Globe size={18} strokeWidth={2.5} className="shrink-0 text-violet-600 animate-pulse" />
                    <div className="flex flex-col text-left rtl:text-right">
                      <span className="text-[10px] font-black leading-tight flex items-center gap-1.5">
                        <span>Google Drive</span>
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 inline-block" />
                      </span>
                      <span className="text-[9px] font-bold text-violet-600 leading-tight">
                        {isRtl ? 'آخر إرسال:' : 'Last:'} {localStorage.getItem('gamra_last_cloud_backup_time') || appData?.settings?.lastCloudBackupTime || (isRtl ? 'جاري الانتظار...' : 'Pending...')}
                      </span>
                    </div>
                  </div>
                )}
                <div className="flex items-center gap-3 rounded-2xl bg-primary/10 px-6 py-3 border-2 border-primary/20 shadow-sm text-primary">
                  <ShieldCheck size={16} strokeWidth={3} />
                  <span className="text-[10px] font-black uppercase tracking-[0.2em]">
                    {t("local_data")}
                  </span>
                </div>
              </div>
            </div>
            </header>
          )}

          <div className="w-full h-full flex-1 relative">
            {activeTab === "pos" && (
              <POSView
                key="pos"
                appData={appData}
                setAppData={setAppData}
                t={t}
                isRtl={isRtl}
                currentUser={currentUser}
                language={lang}
                initialConfig={posInitialConfig}
                clearInitialConfig={() => setPosInitialConfig(null)}
                headerActions={
                  <div className={`flex items-center gap-3 ${isRtl ? 'ml-2' : 'mr-2'}`}>
                    {firebaseUser && (
                      <div 
                        onClick={() => setActiveTab('settings')}
                        className="flex items-center gap-2 rounded-[20px] bg-violet-50 hover:bg-violet-100 transition-colors px-3.5 py-2 border border-violet-200 shadow-sm text-violet-700 cursor-pointer shrink-0"
                        title={isRtl ? "اضغط لعرض إعدادات المزامنة السحابية" : "Click for Google Drive sync settings"}
                      >
                        <Globe size={16} strokeWidth={2.5} className="shrink-0 text-violet-600 animate-pulse" />
                        <div className="flex flex-col text-left rtl:text-right">
                          <span className="text-[10px] font-black leading-tight flex items-center gap-1">
                            <span>Google Drive</span>
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 inline-block" />
                          </span>
                          <span className="text-[9px] font-bold text-violet-600 leading-tight">
                            {isRtl ? 'آخر إرسال:' : 'Last:'} {localStorage.getItem('gamra_last_cloud_backup_time') || appData?.settings?.lastCloudBackupTime || (isRtl ? 'قيد الانتظار' : 'Pending')}
                          </span>
                        </div>
                      </div>
                    )}
                    <button
                      onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                      className="rounded-[20px] bg-white p-3.5 text-slate-800 border border-slate-200 hover:bg-slate-50 transition-colors shadow-sm shrink-0"
                    >
                      <Menu size={20} />
                    </button>
                    
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setIsNotificationOpen(!isNotificationOpen)}
                        className="relative rounded-[20px] bg-white p-3.5 text-slate-700 border border-slate-200 hover:bg-slate-50 transition-colors shadow-sm focus:outline-none flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <Bell
                          size={20}
                          className={
                            totalAlerts > 0
                              ? "text-amber-500 animate-[pulse_1.5s_infinite]"
                              : "text-slate-500"
                          }
                        />
                        {totalAlerts > 0 && (
                          <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-rose-500 text-white font-black text-[9px] flex items-center justify-center border border-white shadow-sm">
                            {totalAlerts}
                          </span>
                        )}
                      </button>
                      <AnimatePresence>
                        {isNotificationOpen && (
                          <>
                            <div
                              className="fixed inset-0 z-[140]"
                              onClick={() => setIsNotificationOpen(false)}
                            />
                            <motion.div
                              initial={{ opacity: 0, y: 15 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: 15 }}
                              className={`absolute ${isRtl ? "left-0" : "right-0"} mt-3 w-80 rounded-[32px] bg-white border border-slate-200 p-6 shadow-2xl z-[150] space-y-4 max-h-[500px] overflow-y-auto`}
                            >
                              {/* Stock Alerts section */}
                              <h4
                                className={`text-xs font-black uppercase tracking-widest text-slate-800 italic border-b border-slate-100 pb-3 flex items-center justify-between ${isRtl ? "flex-row-reverse text-right" : "text-left"}`}
                              >
                                <span>
                                  {isRtl ? "تنبيهات المخزون" : "Stock Alerts"}
                                </span>
                                <span className="text-[10px] text-rose-500 bg-rose-50 px-2.5 py-1 rounded-full font-black">
                                  {lowStockProducts.length}
                                </span>
                              </h4>
                              <div className="space-y-2.5 max-h-[140px] overflow-y-auto pr-1.5 custom-scrollbar">
                                {lowStockProducts.map((p) => (
                                  <div
                                    key={p.id}
                                    className={`flex items-center justify-between p-3.5 rounded-2xl bg-amber-50/70 border border-amber-100 text-[11px] font-bold ${isRtl ? "flex-row-reverse text-right" : "text-left"}`}
                                  >
                                    <span className="text-slate-800 font-extrabold truncate max-w-[150px]">
                                      {p.name}
                                    </span>
                                    <span className="text-amber-700 font-black shrink-0">
                                      {isRtl
                                        ? `باقي: ${p.qty} وحدة`
                                        : `${p.qty} left`}
                                    </span>
                                  </div>
                                ))}
                                {lowStockProducts.length === 0 && (
                                  <p className="text-[10px] text-slate-400 text-center py-2 font-black italic">
                                    {isRtl ? "المستويات كافية" : "All stocks good"}
                                  </p>
                                )}
                              </div>

                              {/* Debt expiry section */}
                              <h4
                                className={`text-xs font-black uppercase tracking-widest text-slate-800 italic border-b border-t border-slate-100 pt-3 pb-3 flex items-center justify-between ${isRtl ? "flex-row-reverse text-right" : "text-left"}`}
                              >
                                <span>
                                  {isRtl ? "آجال استحقاق الديون" : "Debt Deadlines"}
                                </span>
                                <span className="text-[10px] text-amber-500 bg-amber-50 px-2.5 py-1 rounded-full font-black">
                                  {debtAlertClients.length}
                                </span>
                              </h4>
                              <div className="space-y-2.5 max-h-[160px] overflow-y-auto pr-1.5 custom-scrollbar">
                                {debtAlertClients.map((c) => {
                                  const status = getDebtStatus(c, isRtl);
                                  return (
                                    <div
                                      key={c.id}
                                      onClick={() => {
                                        setActiveTab("customers");
                                        setIsNotificationOpen(false);
                                      }}
                                      className={`flex flex-col p-3 rounded-2xl cursor-pointer hover:brightness-95 transition-all ${status?.colorClass || "bg-slate-50"} ${isRtl ? "text-right" : "text-left"}`}
                                    >
                                      <div
                                        className={`flex items-center justify-between text-[11px] font-black ${isRtl ? "flex-row-reverse" : "flex-row"}`}
                                      >
                                        <span className="truncate max-w-[124px] text-slate-800">
                                          {c.name}
                                        </span>
                                        <span className="shrink-0 text-red-600 font-extrabold" dir="ltr">
                                          <span dir="ltr">{c.debt.toFixed(2)} DH</span>
                                        </span>
                                      </div>
                                      <div
                                        className={`flex items-center gap-1.5 mt-1 text-[9px] font-black uppercase tracking-wider ${isRtl ? "flex-row-reverse" : "flex-row"} text-slate-500`}
                                      >
                                        <Clock
                                          size={10}
                                          className="shrink-0 text-slate-400"
                                        />
                                        <span>{status?.label}</span>
                                      </div>
                                    </div>
                                  );
                                })}
                                {debtAlertClients.length === 0 && (
                                  <p className="text-[10px] text-slate-400 text-center py-2 font-black italic">
                                    {isRtl
                                      ? "لا توجد ديون مستحقة قريباً"
                                      : "No credit alerts"}
                                  </p>
                                )}
                              </div>
                            </motion.div>
                          </>
                        )}
                      </AnimatePresence>
                    </div>

                    <div className="flex items-center gap-2 rounded-[20px] bg-primary/10 px-5 py-3.5 border border-primary/20 shadow-sm text-primary shrink-0">
                      <ShieldCheck size={18} strokeWidth={3} />
                      <span className="text-[10px] font-black uppercase tracking-[0.2em] hidden sm:inline-block">
                        {t("local_data")}
                      </span>
                    </div>
                  </div>
                }
              />
            )}
            {activeTab === "stock" && (
              <GamraStockView
                key="stock"
                appData={appData}
                setAppData={setAppData}
                language={isRtl ? 'ar' : 'fr'}
                permissions={currentUser?.permissions || {}}
                currentUser={currentUser}
                initialFilter={stockInitialFilter}
                onClearInitialFilter={() => setStockInitialFilter('all')}
              />
            )}
            {activeTab === "suppliers" && (
              <GamraSupplierView
                key="suppliers"
                appData={appData}
                setAppData={setAppData}
                language={isRtl ? 'ar' : 'fr'}
                permissions={currentUser?.permissions || {}}
              />
            )}
            {activeTab === "customers" && (
              <GamraClientsView
                key="customers"
                appData={appData}
                setAppData={setAppData}
                language={isRtl ? 'ar' : 'fr'}
                permissions={currentUser?.permissions || {}}
                onTriggerReturn={(clientId, isReturn) => {
                  setPosInitialConfig({ selectedClientId: clientId, isReturnMode: isReturn });
                  setActiveTab("pos");
                }}
              />
            )}
            {(activeTab === "dashboard" || activeTab === "reports") && (
              <DashboardView
                key="dashboard"
                appData={appData}
                setAppData={setAppData}
                t={t}
                isRtl={isRtl}
                currentUser={currentUser}
                machineId={machineId}
                setView={(tab: string, filter?: string) => {
                  if (tab === 'stock' && filter) {
                    setStockInitialFilter(filter);
                  } else if (tab === 'stock') {
                    setStockInitialFilter('all');
                  }
                  setActiveTab(tab as any);
                }}
              />
            )}
            {activeTab === "archive" && (
              <div className="flex flex-col gap-10">
                <ArchiveView
                  key="archive"
                  appData={appData}
                  setAppData={setAppData}
                  t={t}
                  isRtl={isRtl}
                  currentUser={currentUser}
                />
                <div className="pt-6 border-t border-slate-200">
                  <h2 className="text-2xl font-black mb-6 px-4 italic text-slate-800">{isRtl ? "سجل النشاطات" : "Activity Logs"}</h2>
                  <ActivityLogView key="logs" isRtl={isRtl} language={isRtl ? 'ar' : 'fr'} />
                </div>
              </div>
            )}
            {activeTab === "staff" && currentUser && (
              <StaffManagementView key="staff" currentUser={currentUser} onRefresh={() => setAppData({ ...storage.getData() })} isRtl={isRtl} t={t} language={isRtl ? 'ar' : 'fr'} />
            )}
            
            {activeTab === "notifications" && (
              <NotificationsView key="notifications" appData={appData} setAppData={setAppData} isRtl={isRtl} language={isRtl ? 'ar' : 'fr'} setActiveTab={setActiveTab} />
            )}
            {activeTab === "guide" && (
              <GuideView key="guide" language={isRtl ? 'ar' : 'fr'} />
            )}
            {activeTab === "settings" && (
              <SettingsView
                key="settings"
                appData={appData}
                setAppData={setAppData}
                t={t}
                isRtl={isRtl}
                firebaseUser={firebaseUser}
                isFirebaseLoading={isFirebaseLoading}
                syncStatus={syncStatus}
                onBackup={onBackup}
                onRestore={onRestore}
                onLogin={onLogin}
                onLogout={onLogout}
                setSyncStatus={setSyncStatus}
                currentUser={currentUser}
              />
            )}
          </div>
        </div>
      </main>

      {/* Auto-Updater Modal */}
      {updateInfo && createPortal(
        <AutoUpdaterModal
          updateInfo={updateInfo}
          updateReady={updateReady}
          progressData={(window as any).updaterProgress || null}
          isRtl={isRtl}
          setUpdateInfo={setUpdateInfo}
        />,
        document.body
      )}
      
      <Toaster position="top-center" />
    </div>
  );
}
