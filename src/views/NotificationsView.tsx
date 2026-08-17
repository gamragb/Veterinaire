import { translations, Language } from '../i18n';
import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Bell, AlertTriangle, AlertCircle, TrendingDown, Clock,
  CheckCheck, Package, Users, CreditCard, X, ChevronRight,
  Inbox, Filter, Eye, ShieldAlert, Trash2, ChevronLeft,
  ChevronsLeft, ChevronsRight
} from "lucide-react";
import { storage } from "../storage";
import { formatNumber } from "../utils";

interface NotifItem {
  id: string;
  type: 'STOCK' | 'DEBT' | 'CHEQUE' | 'SYSTEM';
  severity: 'critical' | 'warning' | 'info';
  title: string;
  message: string;
  subLabel?: string;
  value?: number;
  isRead: boolean;
  createdAt: string;
  navigateTo?: string;
}

export function NotificationsView({
  isRtl,
  language,
  setActiveTab,
  appData,
  setAppData,
}: {
  isRtl: boolean;
  language: string;
  setActiveTab?: (tab: string) => void;
  appData?: any;
  setAppData?: any;
}) {
  const t = (key: string) => (translations[language as Language] as any)?.[key] || key;

  // Use live appData if passed, otherwise fallback to storage.getData()
  const data = appData || storage.getData();
  const products = data.products || [];
  const clients = data.clients || [];
  const cheques = data.cheques || [];

  const [filter, setFilter] = useState<'ALL' | 'STOCK' | 'DEBT' | 'CHEQUE'>('ALL');
  const [readIds, setReadIds] = useState<Set<string>>(
    () => new Set(JSON.parse(localStorage.getItem('gamra_read_notifs') || '[]'))
  );
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(
    () => new Set(JSON.parse(localStorage.getItem('gamra_dismissed_notifs') || '[]'))
  );

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);

  const markRead = (id: string) => {
    setReadIds(prev => {
      const next = new Set(prev);
      next.add(id);
      localStorage.setItem('gamra_read_notifs', JSON.stringify([...next]));
      return next;
    });
  };

  const markAllRead = () => {
    const allIds = notifications.map(n => n.id);
    setReadIds(prev => {
      const next = new Set([...prev, ...allIds]);
      localStorage.setItem('gamra_read_notifs', JSON.stringify([...next]));
      return next;
    });
  };

  const dismissNotif = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setDismissedIds(prev => {
      const next = new Set(prev);
      next.add(id);
      localStorage.setItem('gamra_dismissed_notifs', JSON.stringify([...next]));
      return next;
    });
  };

  const dismissAllNotifications = () => {
    const allIds = notifications.map(n => n.id);
    setDismissedIds(prev => {
      const next = new Set([...prev, ...allIds]);
      localStorage.setItem('gamra_dismissed_notifs', JSON.stringify([...next]));
      return next;
    });
    setCurrentPage(1);
  };

  const handleFilterChange = (newFilter: 'ALL' | 'STOCK' | 'DEBT' | 'CHEQUE') => {
    setFilter(newFilter);
    setCurrentPage(1);
  };

  const rawNotifications: NotifItem[] = useMemo(() => {
    const list: NotifItem[] = [];

    // --- STOCK ALERTS ---
    products.forEach((p: any) => {
      if (p.qty <= 0) {
        const notifId = `stock-out-${p.id}`;
        if (!dismissedIds.has(notifId)) {
          list.push({
            id: notifId,
            type: 'STOCK',
            severity: 'critical',
            title: isRtl ? 'نفد المخزون!' : 'Rupture de stock!',
            message: isRtl
              ? `السلعة "${p.name}" نفدت تماماً من المخزون`
              : `L'article "${p.name}" est complètement épuisé`,
            subLabel: isRtl ? 'مخزون: 0 وحدة' : 'Stock: 0 unité',
            value: 0,
            isRead: readIds.has(notifId),
            createdAt: p.updatedAt || new Date().toISOString(),
            navigateTo: 'stock',
          });
        }
      } else if (p.qty <= (p.minQty || 5)) {
        const notifId = `stock-low-${p.id}`;
        if (!dismissedIds.has(notifId)) {
          list.push({
            id: notifId,
            type: 'STOCK',
            severity: 'warning',
            title: isRtl ? 'تنبيه: مخزون منخفض' : 'Alerte stock faible',
            message: isRtl
              ? `السلعة "${p.name}" وصلت إلى الحد الأدنى`
              : `L'article "${p.name}" a atteint le seuil minimum`,
            subLabel: isRtl ? `باقي: ${p.qty} وحدة` : `Reste: ${p.qty} unité(s)`,
            value: p.qty,
            isRead: readIds.has(notifId),
            createdAt: p.updatedAt || new Date().toISOString(),
            navigateTo: 'stock',
          });
        }
      }
    });

    // --- DEBT ALERTS ---
    clients.forEach((c: any) => {
      if (c.debt > 0 && c.dueDate) {
        const due = new Date(c.dueDate);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        due.setHours(0, 0, 0, 0);
        const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

        if (diffDays < 0) {
          const notifId = `debt-overdue-${c.id}`;
          if (!dismissedIds.has(notifId)) {
            list.push({
              id: notifId,
              type: 'DEBT',
              severity: 'critical',
              title: isRtl ? 'دين متأخر!' : 'Dette en retard!',
              message: isRtl
                ? `الزبون "${c.name}" لم يسدد دينه البالغ`
                : `Le client "${c.name}" n'a pas réglé sa dette de`,
              subLabel: isRtl ? `متأخر بـ ${Math.abs(diffDays)} يوم` : `En retard de ${Math.abs(diffDays)} jours`,
              value: c.debt,
              isRead: readIds.has(notifId),
              createdAt: c.dueDate,
              navigateTo: 'customers',
            });
          }
        } else if (diffDays === 0) {
          const notifId = `debt-today-${c.id}`;
          if (!dismissedIds.has(notifId)) {
            list.push({
              id: notifId,
              type: 'DEBT',
              severity: 'critical',
              title: isRtl ? 'يستحق اليوم!' : 'Échéance aujourd\'hui!',
              message: isRtl
                ? `الزبون "${c.name}" موعد سداده اليوم`
                : `Le client "${c.name}" doit payer aujourd'hui`,
              subLabel: isRtl ? 'يستحق اليوم!' : 'Dû aujourd\'hui!',
              value: c.debt,
              isRead: readIds.has(notifId),
              createdAt: c.dueDate,
              navigateTo: 'customers',
            });
          }
        } else if (diffDays <= 3) {
          const notifId = `debt-near-${c.id}`;
          if (!dismissedIds.has(notifId)) {
            list.push({
              id: notifId,
              type: 'DEBT',
              severity: 'warning',
              title: isRtl ? 'موعد سداد قريب' : 'Échéance proche',
              message: isRtl
                ? `الزبون "${c.name}" موعد سداده خلال ${diffDays} أيام`
                : `Le client "${c.name}" doit payer dans ${diffDays} jours`,
              subLabel: isRtl ? `بعد ${diffDays} أيام` : `Dans ${diffDays} jours`,
              value: c.debt,
              isRead: readIds.has(notifId),
              createdAt: c.dueDate,
              navigateTo: 'customers',
            });
          }
        }
      }
    });

    // --- CHEQUE ALERTS ---
    cheques.forEach((ch: any) => {
      if (ch.status === 'pending') {
        const due = new Date(ch.dueDate);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        due.setHours(0, 0, 0, 0);
        const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

        if (diffDays < 0) {
          const notifId = `cheque-overdue-${ch.id}`;
          if (!dismissedIds.has(notifId)) {
            list.push({
              id: notifId,
              type: 'CHEQUE',
              severity: 'critical',
              title: isRtl ? 'شيك متأخر!' : 'Chèque en retard!',
              message: isRtl
                ? `شيك "${ch.partyName || ch.clientName}" لم يُصرف بعد`
                : `Le chèque de "${ch.partyName || ch.clientName}" n'a pas été encaissé`,
              subLabel: isRtl ? `متأخر بـ ${Math.abs(diffDays)} يوم` : `En retard de ${Math.abs(diffDays)} jours`,
              value: ch.amount,
              isRead: readIds.has(notifId),
              createdAt: ch.dueDate,
              navigateTo: 'cheques',
            });
          }
        } else if (diffDays <= 5) {
          const notifId = `cheque-near-${ch.id}`;
          if (!dismissedIds.has(notifId)) {
            list.push({
              id: notifId,
              type: 'CHEQUE',
              severity: diffDays <= 1 ? 'critical' : 'warning',
              title: isRtl ? 'شيك يستحق قريباً' : 'Chèque à encaisser bientôt',
              message: isRtl
                ? `شيك "${ch.partyName || ch.clientName}" موعد صرفه خلال ${diffDays} أيام`
                : `Le chèque de "${ch.partyName || ch.clientName}" arrive à échéance dans ${diffDays} jours`,
              subLabel: isRtl ? `بعد ${diffDays} أيام` : `Dans ${diffDays} jours`,
              value: ch.amount,
              isRead: readIds.has(notifId),
              createdAt: ch.dueDate,
              navigateTo: 'cheques',
            });
          }
        }
      }
    });

    // Sort: critical first, then by date
    return list.sort((a, b) => {
      if (a.severity === 'critical' && b.severity !== 'critical') return -1;
      if (b.severity === 'critical' && a.severity !== 'critical') return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [products, clients, cheques, isRtl, readIds, dismissedIds]);

  const notifications = useMemo(() => {
    if (filter === 'ALL') return rawNotifications;
    return rawNotifications.filter(n => n.type === filter);
  }, [rawNotifications, filter]);

  const totalPages = Math.max(1, Math.ceil(notifications.length / itemsPerPage));
  const paginatedNotifications = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return notifications.slice(start, start + itemsPerPage);
  }, [notifications, currentPage, itemsPerPage]);

  const unreadCount = rawNotifications.filter(n => !n.isRead).length;
  const criticalCount = rawNotifications.filter(n => n.severity === 'critical').length;

  const severityConfig = {
    critical: {
      bg: 'bg-rose-50',
      border: 'border-rose-200',
      icon: 'text-rose-500',
      badge: 'bg-rose-500',
      dot: 'bg-rose-500',
      label: isRtl ? 'خطر' : 'Critique',
    },
    warning: {
      bg: 'bg-amber-50',
      border: 'border-amber-200',
      icon: 'text-amber-500',
      badge: 'bg-amber-500',
      dot: 'bg-amber-500',
      label: isRtl ? 'تحذير' : 'Avertissement',
    },
    info: {
      bg: 'bg-emerald-50',
      border: 'border-emerald-200',
      icon: 'text-emerald-500',
      badge: 'bg-emerald-500',
      dot: 'bg-emerald-500',
      label: isRtl ? 'معلومة' : 'Info',
    },
  };

  const typeIcons = {
    STOCK: Package,
    DEBT: Users,
    CHEQUE: CreditCard,
    SYSTEM: ShieldAlert,
  };

  const filterTabs = [
    { key: 'ALL' as const, label: isRtl ? 'الكل' : 'Tout', count: rawNotifications.length },
    { key: 'STOCK' as const, label: isRtl ? 'مخزون' : 'Stock', count: rawNotifications.filter(n => n.type === 'STOCK').length },
    { key: 'DEBT' as const, label: isRtl ? 'ديون' : 'Dettes', count: rawNotifications.filter(n => n.type === 'DEBT').length },
    { key: 'CHEQUE' as const, label: isRtl ? 'شيكات' : 'Chèques', count: rawNotifications.filter(n => n.type === 'CHEQUE').length },
  ];

  return (
    <div className="space-y-6" dir={isRtl ? "rtl" : "ltr"}>

      {/* Header */}
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${isRtl ? 'text-right' : 'text-left'}`}>
        <div>
          <h2 className="text-3xl font-black italic text-slate-800 uppercase flex items-center gap-3">
            <Bell className="text-primary" size={32} />
            {isRtl ? 'مركز الإشعارات' : 'Centre de Notifications'}
          </h2>
          <p className="text-sm text-slate-500 font-bold mt-1">
            {unreadCount > 0
              ? (isRtl ? `${unreadCount} إشعار غير مقروء` : `${unreadCount} notification(s) non lue(s)`)
              : (isRtl ? 'كل الإشعارات مقروءة' : 'Toutes les notifications sont lues')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {unreadCount > 0 && (
            <button
              onClick={markAllRead}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-black text-xs uppercase tracking-widest hover:bg-emerald-100 transition-all cursor-pointer"
            >
              <CheckCheck size={16} />
              {isRtl ? 'تحديد الكل كمقروء' : 'Tout marquer lu'}
            </button>
          )}

          {notifications.length > 0 && (
            <button
              onClick={dismissAllNotifications}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-black text-xs uppercase tracking-widest hover:bg-rose-100 transition-all cursor-pointer"
              title={isRtl ? 'إخفاء ومسح جميع الإشعارات المعروضة من القائمة' : 'Masquer toutes les notifications'}
            >
              <Trash2 size={16} />
              {isRtl ? 'مسح / إخفاء القائمة' : 'Vider la liste'}
            </button>
          )}
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: isRtl ? 'إجمالي الإشعارات' : 'Total', value: rawNotifications.length, color: 'text-slate-700', bg: 'bg-slate-50', border: 'border-slate-200', icon: Bell },
          { label: isRtl ? 'غير مقروءة' : 'Non lues', value: unreadCount, color: 'text-indigo-700', bg: 'bg-indigo-50', border: 'border-indigo-200', icon: Eye },
          { label: isRtl ? 'حالات خطيرة' : 'Critiques', value: criticalCount, color: 'text-rose-700', bg: 'bg-rose-50', border: 'border-rose-200', icon: AlertCircle },
          { label: isRtl ? 'تحذيرات' : 'Avertissements', value: rawNotifications.filter(n => n.severity === 'warning').length, color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', icon: AlertTriangle },
        ].map((kpi, i) => (
          <div key={i} className={`${kpi.bg} border ${kpi.border} rounded-2xl p-4 flex items-center gap-3`}>
            <div className={`w-10 h-10 rounded-xl ${kpi.bg} border ${kpi.border} flex items-center justify-center ${kpi.color}`}>
              <kpi.icon size={18} strokeWidth={2.5} />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">{kpi.label}</p>
              <p className={`text-2xl font-black ${kpi.color}`}>{kpi.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filter Tabs & Items Per Page Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
        <div className="flex items-center gap-2 flex-wrap">
          <Filter size={16} className="text-slate-400 shrink-0" />
          {filterTabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => handleFilterChange(tab.key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer ${
                filter === tab.key
                  ? 'bg-primary text-white shadow-md shadow-primary/20'
                  : 'bg-slate-50 border border-slate-200 text-slate-600 hover:border-primary/50 hover:text-primary'
              }`}
            >
              {tab.label}
              {tab.count > 0 && (
                <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${
                  filter === tab.key ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Items Per Page dropdown */}
        <div className="flex items-center gap-2 text-xs font-bold text-slate-600 shrink-0">
          <span>{isRtl ? 'عرض:' : 'Afficher:'}</span>
          <select
            value={itemsPerPage}
            onChange={(e) => {
              setItemsPerPage(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 font-black text-slate-800 outline-none focus:border-primary cursor-pointer"
          >
            <option value={15}>15 {isRtl ? 'لكل صفحة' : '/ page'}</option>
            <option value={25}>25 {isRtl ? 'لكل صفحة' : '/ page'}</option>
            <option value={50}>50 {isRtl ? 'لكل صفحة' : '/ page'}</option>
            <option value={100}>100 {isRtl ? 'لكل صفحة' : '/ page'}</option>
          </select>
        </div>
      </div>

      {/* Notifications List (Paginated) */}
      <div className="space-y-3 min-h-[400px]">
        <AnimatePresence mode="popLayout">
          {paginatedNotifications.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center justify-center py-24 text-center bg-white rounded-3xl border border-slate-100 shadow-sm"
            >
              <div className="w-24 h-24 bg-emerald-50 rounded-full flex items-center justify-center mb-6 border-2 border-emerald-100">
                <Inbox size={40} className="text-emerald-500" />
              </div>
              <h3 className="text-xl font-black text-slate-800 mb-2">
                {isRtl ? 'لا توجد إشعارات حالياً' : 'Aucune notification'}
              </h3>
              <p className="text-sm text-slate-500 font-medium">
                {isRtl ? 'كل شيء يسير بشكل مثالي أو تم إخفاء الإشعارات!' : 'Tout fonctionne parfaitement!'}
              </p>
            </motion.div>
          ) : (
            paginatedNotifications.map((notif, idx) => {
              const conf = severityConfig[notif.severity];
              const IconComp = typeIcons[notif.type];
              const isRead = notif.isRead || readIds.has(notif.id);

              return (
                <motion.div
                  key={notif.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: idx * 0.02 }}
                  onClick={() => markRead(notif.id)}
                  className={`relative group flex items-start justify-between gap-4 p-4 sm:p-5 rounded-2xl border-2 transition-all cursor-pointer hover:shadow-md ${
                    isRead
                      ? 'bg-white border-slate-100 opacity-70 hover:opacity-100'
                      : `${conf.bg} ${conf.border} shadow-sm`
                  } ${isRtl ? 'flex-row-reverse text-right' : 'text-left'}`}
                >
                  <div className={`flex items-start gap-4 flex-1 min-w-0 ${isRtl ? 'flex-row-reverse' : ''}`}>
                    {/* Unread dot */}
                    {!isRead && (
                      <span className={`absolute top-4 ${isRtl ? 'left-14' : 'right-14'} w-2.5 h-2.5 rounded-full ${conf.dot} animate-pulse`} />
                    )}

                    {/* Icon */}
                    <div className={`shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center border ${
                      isRead ? 'bg-slate-50 border-slate-200 text-slate-400' : `bg-white border-current ${conf.icon}`
                    }`}>
                      <IconComp size={22} strokeWidth={2} />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className={`flex items-center gap-2 mb-1 ${isRtl ? 'flex-row-reverse' : ''}`}>
                        <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full text-white ${isRead ? 'bg-slate-400' : conf.badge}`}>
                          {conf.label}
                        </span>
                        {notif.value !== undefined && (
                          <span className="text-[10px] font-black text-slate-500" dir="ltr">
                            {formatNumber(notif.value)} DH
                          </span>
                        )}
                      </div>
                      <p className={`text-sm font-black ${isRead ? 'text-slate-600' : 'text-slate-900'}`}>
                        {notif.title}
                      </p>
                      <p className={`text-xs font-medium mt-0.5 ${isRead ? 'text-slate-500' : 'text-slate-700'}`}>
                        {notif.message}
                      </p>
                      {notif.subLabel && (
                        <div className={`flex items-center gap-1.5 mt-2 ${isRtl ? 'flex-row-reverse' : ''}`}>
                          <Clock size={11} className="text-slate-400 shrink-0" />
                          <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                            {notif.subLabel}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions (Navigate & Dismiss) */}
                  <div className="flex items-center gap-2 shrink-0">
                    {notif.navigateTo && setActiveTab && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          markRead(notif.id);
                          setActiveTab(notif.navigateTo!);
                        }}
                        className={`w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:text-primary hover:border-primary transition-all shadow-sm ${isRtl ? 'rotate-180' : ''}`}
                        title={isRtl ? 'انتقال إلى القسم' : 'Aller à la section'}
                      >
                        <ChevronRight size={18} />
                      </button>
                    )}

                    <button
                      onClick={(e) => dismissNotif(notif.id, e)}
                      className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 hover:text-rose-600 hover:border-rose-300 hover:bg-rose-50 transition-all shadow-sm"
                      title={isRtl ? 'إخفاء الإشعار' : 'Masquer'}
                    >
                      <X size={16} strokeWidth={2.5} />
                    </button>
                  </div>
                </motion.div>
              );
            })
          )}
        </AnimatePresence>
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <div className="text-xs font-black text-slate-600">
            {isRtl
              ? `عرض الصفحة ${currentPage} من أصل ${totalPages} (${notifications.length} إشعار)`
              : `Page ${currentPage} sur ${totalPages} (${notifications.length} notifications)`}
          </div>

          <div className="flex items-center gap-1.5" dir="ltr">
            {/* First */}
            <button
              onClick={() => setCurrentPage(1)}
              disabled={currentPage === 1}
              className="p-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 font-bold disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-100 transition-all"
              title={isRtl ? 'الصفحة الأولى' : 'Première page'}
            >
              <ChevronsLeft size={16} />
            </button>

            {/* Prev */}
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 font-bold disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-100 transition-all"
              title={isRtl ? 'الصفحة السابقة' : 'Page précédente'}
            >
              <ChevronLeft size={16} />
            </button>

            {/* Page numbers around current */}
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter(p => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 2)
              .map((page, index, array) => {
                const isGap = index > 0 && page - array[index - 1] > 1;
                return (
                  <span key={page} className="flex items-center">
                    {isGap && <span className="px-1 text-slate-400 font-bold">...</span>}
                    <button
                      onClick={() => setCurrentPage(page)}
                      className={`w-9 h-9 rounded-xl font-black text-xs transition-all ${
                        currentPage === page
                          ? 'bg-primary text-white shadow-md shadow-primary/20 scale-105'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {page}
                    </button>
                  </span>
                );
              })}

            {/* Next */}
            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 font-bold disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-100 transition-all"
              title={isRtl ? 'الصفحة التالية' : 'Page suivante'}
            >
              <ChevronRight size={16} />
            </button>

            {/* Last */}
            <button
              onClick={() => setCurrentPage(totalPages)}
              disabled={currentPage === totalPages}
              className="p-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 font-bold disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-100 transition-all"
              title={isRtl ? 'الصفحة الأخيرة' : 'Dernière page'}
            >
              <ChevronsRight size={16} />
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
