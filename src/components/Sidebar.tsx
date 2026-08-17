import { useState, useEffect } from "react";
import { version } from "../../package.json";
import { verifyLicenseKey } from "../licenseUtils";
import { motion } from "motion/react";
import {
  BarChart3,
  HeartPulse,
  Pill,
  Users,
  Archive,
  Settings,
  LogOut,
  ShoppingBag,
  Bell,
  Store,
  RefreshCw,
  DownloadCloud,
  CheckCircle2,
  CreditCard,
  AlertTriangle,
  FileBarChart,
  BookOpen
} from "lucide-react";

export function Sidebar({
  isOpen,
  setIsOpen,
  activeTab,
  setActiveTab,
  onLogout,
  t,
  isRtl,
  currentUser,
  appData,
  machineId,
}: {
  isOpen: boolean;
  setIsOpen?: (v: boolean) => void;
  activeTab: string;
  setActiveTab: (t: any) => void;
  onLogout: () => void;
  t: any;
  isRtl: boolean;
  currentUser?: any;
  appData?: any;
  machineId?: string;
}) {
  const [updateStatus, setUpdateStatus] = useState<'idle' | 'checking' | 'available' | 'downloaded' | 'error' | 'not-available'>('idle');

  const notificationsCount = (() => {
    let count = 0;
    if (appData) {
      if (appData.products) {
        appData.products.forEach((p: any) => {
          if (p.qty <= (p.minQty || 5)) count++;
        });
      }
      if (appData.clients) {
        appData.clients.forEach((c: any) => {
          if (c.debt > 0 && c.dueDate) {
            const diffDays = Math.ceil((new Date(c.dueDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
            if (diffDays <= 3) count++;
          }
        });
      }
    }
    return count;
  })();

  const licenseStatus = (() => {
    if (!appData?.settings?.licenseKey) return { daysLeft: 0, valid: false };
    const res = verifyLicenseKey(appData.settings.licenseKey, machineId);
    if (!res.valid || !res.expiresAt) return { daysLeft: 0, valid: false };
    const diffTime = res.expiresAt - Date.now();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return { daysLeft: diffDays > 0 ? diffDays : 0, valid: true };
  })();

  useEffect(() => {
    if (typeof window !== 'undefined' && (window as any).electron) {
      const el = (window as any).electron;
      if (el.onUpdateAvailable) el.onUpdateAvailable(() => setUpdateStatus('available'));
      if (el.onUpdateDownloaded) el.onUpdateDownloaded(() => setUpdateStatus('downloaded'));
      if (el.onUpdateError) el.onUpdateError(() => setUpdateStatus('error'));
      if (el.onUpdateNotAvailable) el.onUpdateNotAvailable(() => {
        setUpdateStatus('not-available');
        setTimeout(() => setUpdateStatus('idle'), 3000);
      });
    }
  }, []);

  const handleCheckUpdate = () => {
    if (typeof window !== 'undefined' && (window as any).electron) {
      if (updateStatus === 'downloaded' && (window as any).electron.installUpdate) {
        (window as any).electron.installUpdate();
        return;
      }
      if ((window as any).electron.checkForUpdates) {
        setUpdateStatus('checking');
        (window as any).electron.checkForUpdates();
      } else {
        alert(isRtl ? t('update_service_unavailable') : "Updater service not available");
      }
    } else {
      alert(isRtl ? t('update_service_unavailable') : "Updater service not available");
    }
  };

  const menuItems = [
    { id: "dashboard", label: isRtl ? "التقارير والتحليلات الشاملة" : "Rapports & Analyses", icon: BarChart3, show: true },
    { id: "pos", label: t("pos"), icon: HeartPulse, show: true },
    { id: "stock", label: t("stock"), icon: Pill, show: currentUser?.role === 'admin' || currentUser?.permissions?.stock },
    { id: "suppliers", label: isRtl ? t('suppliers') : "Fournisseurs", icon: Store, show: currentUser?.role === 'admin' || currentUser?.permissions?.suppliers },
    { id: "customers", label: t("customers"), icon: Users, show: currentUser?.role === 'admin' || currentUser?.permissions?.customers },
    { id: "archive", label: isRtl ? t('activity_log') : "Archive & Logs", icon: Archive, show: currentUser?.role === 'admin' || currentUser?.permissions?.history },
    { id: "guide", label: isRtl ? "دليل الاستخدام والتشغيل" : "Guide d'Utilisation", icon: BookOpen, show: true },
    { id: "settings", label: t("settings"), icon: Settings, show: currentUser?.role === 'admin' },
  ];

  return (
    <motion.div
      initial={false}
      animate={{ width: isOpen ? 268 : 0, opacity: isOpen ? 1 : 0 }}
      className={`flex h-full flex-col ${isRtl ? "border-l" : "border-r"} relative z-30 overflow-hidden shrink-0`}
      style={{
        background: "rgba(255,255,255,0.94)",
        backdropFilter: "blur(16px)",
        borderColor: "rgba(13,148,136,0.15)",
        boxShadow: "4px 0 24px rgba(13,148,136,0.06)",
      }}
    >
      {/* Top teal accent line */}
      <div className="absolute top-0 left-0 w-full h-[3px]" style={{
        background: "linear-gradient(to right, #0D9488, #4F46E5, #16A34A)",
      }} />

      {/* Header */}
      <div
        className="flex flex-col h-auto pt-10 pb-4 items-center px-5"
        style={{ borderBottom: "1px solid rgba(13,148,136,0.1)" }}
      >
        <div className="flex items-center gap-3 w-full justify-center">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-2xl p-1 transition-all duration-300 hover:scale-105"
            style={{
              background: "white",
              boxShadow: "0 4px 16px rgba(13,148,136,0.18)",
            }}
          >
            <img src="logo.png" alt="Logo" className="w-full h-full object-contain" />
          </div>
          <div className={isRtl ? "text-right" : "text-left"}>
            <span className="block text-lg font-black italic tracking-tighter text-slate-800 leading-none uppercase">
              {appData?.settings?.shopName || "GAMRA Vétérinaire"}
            </span>
            <span
              className="text-[9px] font-black uppercase tracking-[0.35em] mt-1 flex items-center gap-1.5"
              style={{ color: "#0D9488" }}
            >
              v{version}
              <span className="relative flex h-1.5 w-1.5 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-teal-500"></span>
              </span>
            </span>
          </div>
        </div>

        {/* Update check button */}
        <button
          onClick={handleCheckUpdate}
          className={`mt-5 w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
            updateStatus === 'checking' ? 'bg-amber-100 text-amber-600' :
            updateStatus === 'available' ? 'bg-teal-100 text-teal-600 animate-pulse' :
            updateStatus === 'downloaded' ? 'bg-green-100 text-green-600' :
            updateStatus === 'error' ? 'bg-red-100 text-red-600' :
            'bg-teal-50 text-teal-500 hover:bg-teal-100 hover:text-teal-700'
          }`}
        >
          {updateStatus === 'checking' ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> :
           updateStatus === 'available' ? <DownloadCloud className="w-3.5 h-3.5" /> :
           updateStatus === 'downloaded' ? <CheckCircle2 className="w-3.5 h-3.5" /> :
           updateStatus === 'error' ? <RefreshCw className="w-3.5 h-3.5" /> :
           <RefreshCw className="w-3.5 h-3.5" />}
          {updateStatus === 'checking' ? (isRtl ? "جاري البحث..." : "Vérification...") :
           updateStatus === 'available' ? (isRtl ? t('downloading_update') : "Téléchargement...") :
           updateStatus === 'downloaded' ? (isRtl ? "تحديث جاهز" : "Prêt à installer") :
           updateStatus === 'not-available' ? (isRtl ? t('up_to_date') : "À jour") :
           updateStatus === 'error' ? (isRtl ? t('update_error') : "Erreur MAJ") :
           (isRtl ? "البحث عن تحديث" : "Vérifier MAJ")}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 p-4 overflow-y-auto custom-scrollbar">
        {menuItems.filter(item => item.show).map((item) => (
          <button
            key={item.id}
            onClick={() => {
              setActiveTab(item.id);
              if (setIsOpen) setIsOpen(false);
            }}
            className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-xs font-black uppercase tracking-widest transition-all active:scale-[0.97] ${
              activeTab === item.id
                ? "text-white shadow-lg"
                : "text-slate-400 hover:text-teal-700"
            }`}
            style={
              activeTab === item.id
                ? {
                    background: "linear-gradient(135deg, #0D9488, #0F766E)",
                    boxShadow: "0 6px 20px rgba(13,148,136,0.3)",
                  }
                : {
                    background: "transparent",
                  }
            }
            onMouseEnter={(e) => {
              if (activeTab !== item.id) {
                (e.currentTarget as HTMLButtonElement).style.background = "rgba(13,148,136,0.07)";
              }
            }}
            onMouseLeave={(e) => {
              if (activeTab !== item.id) {
                (e.currentTarget as HTMLButtonElement).style.background = "transparent";
              }
            }}
          >
            <item.icon size={18} strokeWidth={activeTab === item.id ? 2.5 : 2} />
            {item.label}
          </button>
        ))}
      </nav>

      {/* Bottom section */}
      <div className="p-4 space-y-3" style={{ borderTop: "1px solid rgba(13,148,136,0.1)" }}>
        {/* Notifications button */}
        <button
          onClick={() => {
            setActiveTab('notifications');
            if (setIsOpen) setIsOpen(false);
          }}
          className="relative group flex w-full items-center justify-center gap-3 rounded-2xl px-4 py-3.5 text-xs font-black uppercase tracking-[0.15em] transition-all duration-300"
          style={{
            background: "rgba(13,148,136,0.08)",
            border: "1px solid rgba(13,148,136,0.18)",
            color: "#0D9488",
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLButtonElement).style.background = "#0D9488";
            (e.currentTarget as HTMLButtonElement).style.color = "white";
            (e.currentTarget as HTMLButtonElement).style.boxShadow = "0 6px 20px rgba(13,148,136,0.3)";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLButtonElement).style.background = "rgba(13,148,136,0.08)";
            (e.currentTarget as HTMLButtonElement).style.color = "#0D9488";
            (e.currentTarget as HTMLButtonElement).style.boxShadow = "none";
          }}
        >
          <div className="relative">
            <Bell size={18} strokeWidth={2.5} className="group-hover:animate-bounce" />
            {notificationsCount > 0 && (
              <span className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white shadow-sm ring-2 ring-white">
                {notificationsCount > 9 ? '9+' : notificationsCount}
              </span>
            )}
          </div>
          {isRtl ? t('notifications') : "Notifications"}
        </button>

        {/* Logout button */}
        <button
          onClick={onLogout}
          className="flex w-full items-center justify-center gap-3 rounded-2xl px-4 py-3.5 text-xs font-black uppercase tracking-[0.15em] transition-all"
          style={{
            background: "rgba(248,250,252,0.8)",
            border: "1px solid rgba(226,232,240,0.8)",
            color: "#94a3b8",
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLButtonElement).style.background = "#EF4444";
            (e.currentTarget as HTMLButtonElement).style.color = "white";
            (e.currentTarget as HTMLButtonElement).style.borderColor = "#EF4444";
            (e.currentTarget as HTMLButtonElement).style.boxShadow = "0 6px 20px rgba(239,68,68,0.25)";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLButtonElement).style.background = "rgba(248,250,252,0.8)";
            (e.currentTarget as HTMLButtonElement).style.color = "#94a3b8";
            (e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(226,232,240,0.8)";
            (e.currentTarget as HTMLButtonElement).style.boxShadow = "none";
          }}
        >
          <LogOut size={18} strokeWidth={2.5} />
          {t("logout")}
        </button>

        {/* License status */}
        {licenseStatus.valid && (
          <div className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all ${
            licenseStatus.daysLeft <= 5
              ? 'bg-red-50 border-red-200 text-red-600 animate-pulse'
              : 'bg-teal-50 border-teal-100 text-teal-700'
          }`}>
            <span className="text-[10px] font-black uppercase tracking-widest">
              {isRtl ? 'صلاحية الاشتراك' : 'Abonnement'}
            </span>
            <span className="text-sm font-bold">
              {licenseStatus.daysLeft} {isRtl ? 'أيام متبقية' : 'jours restants'}
            </span>
          </div>
        )}

        <div className="text-center pt-1">
          <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest">
            Developed by GAMRA © 2026
          </p>
        </div>
      </div>
    </motion.div>
  );
}
