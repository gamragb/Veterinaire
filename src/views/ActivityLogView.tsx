import { translations, Language } from '../i18n';
import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  History, Activity, Search, Filter, Download,
  ShoppingCart, Package, Users, UserCheck, Archive,
  Boxes, Tag, ChevronDown, X, Calendar, User
} from "lucide-react";
import { storage, ActivityLog } from "../storage";

const TYPE_CONFIG: Record<ActivityLog['type'], { color: string; bg: string; border: string; icon: any; labelAr: string; labelFr: string }> = {
  SALE:     { color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200', icon: ShoppingCart, labelAr: 'بيع', labelFr: 'Vente' },
  PAYMENT:  { color: 'text-emerald-600',   bg: 'bg-emerald-50',    border: 'border-emerald-200',    icon: Tag,         labelAr: 'دفعة', labelFr: 'Paiement' },
  PRODUCT:  { color: 'text-violet-600', bg: 'bg-violet-50',  border: 'border-violet-200',  icon: Package,     labelAr: 'منتج', labelFr: 'Produit' },
  CUSTOMER: { color: 'text-indigo-600', bg: 'bg-indigo-50',  border: 'border-indigo-200',  icon: Users,       labelAr: 'زبون', labelFr: 'Client' },
  STAFF:    { color: 'text-amber-600',  bg: 'bg-amber-50',   border: 'border-amber-200',   icon: UserCheck,   labelAr: 'موظف', labelFr: 'Employé' },
  STOCK:    { color: 'text-orange-600', bg: 'bg-orange-50',  border: 'border-orange-200',  icon: Boxes,       labelAr: 'مخزون', labelFr: 'Stock' },
  CATEGORY: { color: 'text-pink-600',   bg: 'bg-pink-50',    border: 'border-pink-200',    icon: Archive,     labelAr: 'تصنيف', labelFr: 'Catégorie' },
};

const ACTION_CONFIG: Record<ActivityLog['action'], { labelAr: string; labelFr: string; dot: string }> = {
  create: { labelAr: 'إنشاء', labelFr: 'Création', dot: 'bg-emerald-500' },
  update: { labelAr: 'تعديل', labelFr: 'Modification', dot: 'bg-amber-500' },
  delete: { labelAr: 'حذف',   labelFr: 'Suppression', dot: 'bg-rose-500' },
  login:  { labelAr: 'دخول', labelFr: 'Connexion', dot: 'bg-emerald-500' },
};

export function ActivityLogView({ isRtl, language }: { isRtl: boolean; language: string }) {
  const t = (key: string) => (translations[language as Language] as any)?.[key] || key;
  const data = storage.getData();
  const logs: ActivityLog[] = data.activityLogs || [];
  const users = data.users || [];

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<ActivityLog['type'] | 'ALL'>('ALL');
  const [actionFilter, setActionFilter] = useState<ActivityLog['action'] | 'ALL'>('ALL');
  const [userFilter, setUserFilter] = useState<string>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 30;

  const uniqueActors = useMemo(() => {
    const names = new Set(logs.map(l => l.actorName));
    return Array.from(names);
  }, [logs]);

  const filtered = useMemo(() => {
    return logs.filter(log => {
      if (typeFilter !== 'ALL' && log.type !== typeFilter) return false;
      if (actionFilter !== 'ALL' && log.action !== actionFilter) return false;
      if (userFilter !== 'ALL' && log.actorName !== userFilter) return false;
      if (dateFrom && log.timestamp < dateFrom) return false;
      if (dateTo && log.timestamp > dateTo + 'T23:59:59') return false;
      if (search) {
        const q = search.toLowerCase();
        if (!log.details.toLowerCase().includes(q) && !log.actorName.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [logs, typeFilter, actionFilter, userFilter, dateFrom, dateTo, search]);

  const paginated = useMemo(() => filtered.slice(0, page * PAGE_SIZE), [filtered, page]);
  const hasMore = paginated.length < filtered.length;

  const handleExport = () => {
    const csv = [
      ['التاريخ', 'النوع', 'الإجراء', 'التفاصيل', 'الموظف'].join(','),
      ...filtered.map(l => [
        new Date(l.timestamp).toLocaleString(),
        l.type, l.action, `"${l.details}"`, l.actorName
      ].join(','))
    ].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `activity_log_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const clearFilters = () => {
    setTypeFilter('ALL');
    setActionFilter('ALL');
    setUserFilter('ALL');
    setDateFrom('');
    setDateTo('');
    setSearch('');
    setPage(1);
  };

  const hasActiveFilters = typeFilter !== 'ALL' || actionFilter !== 'ALL' || userFilter !== 'ALL' || dateFrom || dateTo || search;

  // Group logs by date for timeline
  const groupedByDate = useMemo(() => {
    const groups: Record<string, ActivityLog[]> = {};
    paginated.forEach(log => {
      const dateKey = new Date(log.timestamp).toISOString().split('T')[0];
      if (!groups[dateKey]) groups[dateKey] = [];
      groups[dateKey].push(log);
    });
    return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a));
  }, [paginated]);

  const formatDate = (iso: string) => {
    return new Date(iso).toLocaleDateString(isRtl ? 'ar-MA' : 'fr-FR', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
  };

  const formatTime = (iso: string) => {
    return new Date(iso).toLocaleTimeString(isRtl ? 'ar-MA' : 'fr-FR', {
      hour: '2-digit', minute: '2-digit'
    });
  };

  return (
    <div className="space-y-6" dir={isRtl ? "rtl" : "ltr"}>

      {/* Header */}
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
        <div>
          <h2 className="text-3xl font-black italic text-slate-800 uppercase flex items-center gap-3">
            <Activity className="text-primary" size={30} />
            {isRtl ? 'سجل النشاطات' : 'Journal d\'activité'}
          </h2>
          <p className="text-sm text-slate-500 font-bold mt-1">
            {filtered.length} {isRtl ? 'سجل' : 'entrée(s)'}
            {hasActiveFilters && ` ${isRtl ? 'من أصل' : 'sur'} ${logs.length}`}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 font-black text-xs uppercase tracking-widest hover:bg-rose-100 transition-all"
            >
              <X size={14} />
              {isRtl ? 'مسح الفلاتر' : 'Effacer'}
            </button>
          )}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl border font-black text-xs uppercase tracking-widest transition-all ${
              showFilters ? 'bg-primary text-white border-primary' : 'bg-white border-slate-200 text-slate-600 hover:border-primary/50'
            }`}
          >
            <Filter size={15} />
            {isRtl ? 'فلاتر' : 'Filtres'}
            {hasActiveFilters && (
              <span className="w-5 h-5 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center">!</span>
            )}
          </button>
          <button
            onClick={handleExport}
            disabled={filtered.length === 0}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white border border-emerald-700 font-black text-xs uppercase tracking-widest hover:bg-emerald-700 transition-all disabled:opacity-40"
          >
            <Download size={15} />
            CSV
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search size={18} className={`absolute top-1/2 -translate-y-1/2 text-slate-400 ${isRtl ? 'right-4' : 'left-4'}`} />
        <input
          type="text"
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          placeholder={isRtl ? 'بحث في السجلات...' : 'Rechercher dans les logs...'}
          className={`w-full bg-white border-2 border-slate-200 rounded-2xl py-3 text-sm font-bold text-slate-800 focus:border-primary focus:ring-4 focus:ring-primary/10 outline-none transition-all ${isRtl ? 'pr-12 pl-4' : 'pl-12 pr-4'}`}
        />
        {search && (
          <button onClick={() => setSearch('')} className={`absolute top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 ${isRtl ? 'left-4' : 'right-4'}`}>
            <X size={16} />
          </button>
        )}
      </div>

      {/* Advanced Filters Panel */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="bg-white rounded-2xl border-2 border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Type filter */}
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">
                  {isRtl ? 'نوع النشاط' : 'Type'}
                </label>
                <select
                  value={typeFilter}
                  onChange={e => { setTypeFilter(e.target.value as any); setPage(1); }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold text-slate-800 focus:border-primary outline-none"
                >
                  <option value="ALL">{isRtl ? 'الكل' : 'Tous'}</option>
                  {Object.entries(TYPE_CONFIG).map(([key, conf]) => (
                    <option key={key} value={key}>{isRtl ? conf.labelAr : conf.labelFr}</option>
                  ))}
                </select>
              </div>

              {/* Action filter */}
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">
                  {isRtl ? 'نوع الإجراء' : 'Action'}
                </label>
                <select
                  value={actionFilter}
                  onChange={e => { setActionFilter(e.target.value as any); setPage(1); }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold text-slate-800 focus:border-primary outline-none"
                >
                  <option value="ALL">{isRtl ? 'الكل' : 'Tous'}</option>
                  {Object.entries(ACTION_CONFIG).map(([key, conf]) => (
                    <option key={key} value={key}>{isRtl ? conf.labelAr : conf.labelFr}</option>
                  ))}
                </select>
              </div>

              {/* User filter */}
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">
                  <span className="flex items-center gap-1"><User size={11} />{isRtl ? 'الموظف' : 'Employé'}</span>
                </label>
                <select
                  value={userFilter}
                  onChange={e => { setUserFilter(e.target.value); setPage(1); }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold text-slate-800 focus:border-primary outline-none"
                >
                  <option value="ALL">{isRtl ? 'الكل' : 'Tous'}</option>
                  {uniqueActors.map(name => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              </div>

              {/* Date range */}
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">
                  <span className="flex items-center gap-1"><Calendar size={11} />{isRtl ? 'الفترة الزمنية' : 'Période'}</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={e => { setDateFrom(e.target.value); setPage(1); }}
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-2 py-2 text-xs font-bold text-slate-800 focus:border-primary outline-none"
                  />
                  <span className="text-slate-400 font-black text-xs">→</span>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={e => { setDateTo(e.target.value); setPage(1); }}
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-2 py-2 text-xs font-bold text-slate-800 focus:border-primary outline-none"
                  />
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stats Row */}
      <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
        {Object.entries(TYPE_CONFIG).map(([type, conf]) => {
          const count = logs.filter(l => l.type === type).length;
          const IconComp = conf.icon;
          return (
            <button
              key={type}
              onClick={() => { setTypeFilter(typeFilter === type as any ? 'ALL' : type as any); setPage(1); }}
              className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border transition-all ${
                typeFilter === type
                  ? `${conf.bg} ${conf.border} ${conf.color}`
                  : 'bg-white border-slate-200 text-slate-500 hover:border-primary/30'
              }`}
            >
              <IconComp size={16} strokeWidth={2.5} />
              <span className="text-[9px] font-black uppercase tracking-widest leading-none text-center">
                {isRtl ? conf.labelAr : conf.labelFr}
              </span>
              <span className="text-lg font-black leading-none">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Timeline */}
      <div className="space-y-8">
        {groupedByDate.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-5 border-2 border-slate-100">
              <History size={36} className="text-slate-300" />
            </div>
            <p className="text-lg font-black text-slate-400">
              {isRtl ? 'لا توجد نشاطات' : 'Aucune activité trouvée'}
            </p>
          </div>
        ) : (
          groupedByDate.map(([dateKey, dayLogs]) => (
            <div key={dateKey}>
              {/* Date separator */}
              <div className={`flex items-center gap-3 mb-4 ${isRtl ? 'flex-row-reverse' : ''}`}>
                <div className="flex-1 h-px bg-slate-200" />
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500 bg-slate-50 border border-slate-200 px-3 py-1 rounded-full shrink-0">
                  {formatDate(dateKey + 'T12:00:00')}
                </span>
                <div className="flex-1 h-px bg-slate-200" />
              </div>

              {/* Logs for this day */}
              <div className="space-y-2">
                {dayLogs.map((log, idx) => {
                  const conf = TYPE_CONFIG[log.type] || TYPE_CONFIG.STOCK;
                  const actionConf = ACTION_CONFIG[log.action] || ACTION_CONFIG.update;
                  const IconComp = conf.icon;

                  return (
                    <motion.div
                      key={log.id}
                      initial={{ opacity: 0, x: isRtl ? 10 : -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.03 }}
                      className={`flex items-start gap-4 p-4 rounded-2xl bg-white border border-slate-100 hover:border-slate-200 hover:shadow-sm transition-all group ${isRtl ? 'flex-row-reverse text-right' : 'text-left'}`}
                    >
                      {/* Timeline dot + icon */}
                      <div className="relative shrink-0 flex flex-col items-center">
                        <div className={`w-10 h-10 rounded-xl ${conf.bg} ${conf.color} flex items-center justify-center border ${conf.border}`}>
                          <IconComp size={18} strokeWidth={2} />
                        </div>
                        {idx < dayLogs.length - 1 && (
                          <div className="w-0.5 h-full min-h-[24px] bg-slate-100 mt-1 absolute top-11" />
                        )}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className={`flex items-center gap-2 mb-1 flex-wrap ${isRtl ? 'flex-row-reverse' : ''}`}>
                          <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full text-white ${
                            log.action === 'create' ? 'bg-emerald-500' :
                            log.action === 'delete' ? 'bg-rose-500' :
                            log.action === 'login' ? 'bg-emerald-500' :
                            'bg-amber-500'
                          }`}>
                            {isRtl ? actionConf.labelAr : actionConf.labelFr}
                          </span>
                          <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full ${conf.bg} ${conf.color} border ${conf.border}`}>
                            {isRtl ? conf.labelAr : conf.labelFr}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-slate-800 leading-snug">{log.details}</p>
                        <div className={`flex items-center gap-3 mt-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400 ${isRtl ? 'flex-row-reverse' : ''}`}>
                          <span className="flex items-center gap-1">
                            <User size={10} className="shrink-0" />
                            {log.actorName}
                          </span>
                          <span>•</span>
                          <span>{formatTime(log.timestamp)}</span>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          ))
        )}

        {/* Load more */}
        {hasMore && (
          <div className="flex justify-center pt-4">
            <button
              onClick={() => setPage(p => p + 1)}
              className="flex items-center gap-2 px-8 py-3 rounded-2xl bg-white border-2 border-slate-200 text-slate-600 font-black text-sm uppercase tracking-widest hover:border-primary hover:text-primary transition-all"
            >
              <ChevronDown size={18} />
              {isRtl ? `تحميل المزيد (${filtered.length - paginated.length} متبقي)` : `Charger plus (${filtered.length - paginated.length} restants)`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
