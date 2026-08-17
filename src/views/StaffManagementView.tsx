import { translations, Language } from '../i18n';
import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  UserPlus, ShieldAlert, Trash2, Edit2, Key, Eye, EyeOff,
  CheckCircle2, Lock, Crown, UserCheck, Wrench, BarChart3,
  TrendingUp, X, ShoppingCart
} from "lucide-react";
import { storage, UserProfile } from "../storage";
import { hashPassword } from "../crypto";
import { toast } from 'react-hot-toast';
import { formatNumber } from '../utils';

const PERM_LABELS: Record<string, { ar: string; fr: string; icon: any; color: string }> = {
  stock:          { ar: 'المخزون',       fr: 'Stock',          icon: ShoppingCart, color: 'text-emerald-600' },
  customers:      { ar: 'الزبناء',       fr: 'Clients',        icon: UserCheck,    color: 'text-indigo-600' },
  history:        { ar: 'الأرشيف',       fr: 'Historique',     icon: BarChart3,    color: 'text-violet-600' },
  profits:        { ar: 'الأرباح',       fr: 'Bénéfices',      icon: TrendingUp,   color: 'text-emerald-600' },
  viewCostPrice:  { ar: 'سعر التكلفة',   fr: 'Prix de revient',icon: Eye,          color: 'text-amber-600' },
  editStock:      { ar: 'تعديل المخزون', fr: 'Éditer stock',   icon: Wrench,       color: 'text-orange-600' },
  supplierDebt:   { ar: 'ديون الموردين', fr: 'Dettes frs.',    icon: ShieldAlert,  color: 'text-rose-600' },
  financials:     { ar: 'التقارير المالية',fr: 'Financiers',   icon: Crown,        color: 'text-pink-600' },
};

export function StaffManagementView({
  currentUser,
  onRefresh,
  isRtl,
  t,
  language,
}: {
  currentUser: UserProfile;
  onRefresh: () => void;
  isRtl: boolean;
  t: any;
  language: string;
}) {
  const data = storage.getData();
  const users = data.users || [];
  const sales = data.sales || [];

  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showNewPass, setShowNewPass] = useState(false);
  const [newRole, setNewRole] = useState<"admin" | "manager" | "staff">("staff");
  const [newPerms, setNewPerms] = useState({
    stock: true,
    customers: false,
    history: false,
    profits: false,
    viewCostPrice: false,
    editStock: false,
    supplierDebt: false,
    financials: false,
  });

  // Change password for existing user
  const [changePwUserId, setChangePwUserId] = useState<string | null>(null);
  const [changePwValue, setChangePwValue] = useState('');
  const [showChangePw, setShowChangePw] = useState(false);

  // Per-user sales stats
  const userSalesStats = useMemo(() => {
    const stats: Record<string, { count: number; total: number; today: number }> = {};
    const todayStr = new Date().toISOString().split('T')[0];
    users.forEach(u => {
      stats[u.id] = { count: 0, total: 0, today: 0 };
    });
    sales.forEach(s => {
      if (s.userId && stats[s.userId]) {
        stats[s.userId].count++;
        stats[s.userId].total += s.finalTotal || 0;
        if (s.date.startsWith(todayStr)) {
          stats[s.userId].today += s.finalTotal || 0;
        }
      }
    });
    return stats;
  }, [users, sales]);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername || !newPassword) return;

    if (users.find(u => u.username === newUsername)) {
      toast.error(t('username_exists'));
      return;
    }

    const hashedPass = await hashPassword(newPassword);
    const newUser: UserProfile = {
      id: Date.now().toString(),
      username: newUsername,
      password: hashedPass,
      role: newRole,
      permissions: newRole === 'admin' ? {
        stock: true, customers: true, history: true, profits: true,
        viewCostPrice: true, editStock: true, supplierDebt: true, financials: true,
      } : newPerms,
      createdAt: new Date().toISOString()
    };

    storage.update("users", [...users, newUser]);
    storage.logActivity('STAFF', 'create', `تمت إضافة موظف: ${newUsername}`, currentUser.id, currentUser.username);
    toast.success(t('employee_added'));
    setNewUsername("");
    setNewPassword("");
    onRefresh();
  };

  const handleDeleteUser = (id: string) => {
    if (id === currentUser.id) { toast.error(t('cannot_delete_own_account')); return; }
    if (window.confirm(t('confirm_delete_employee'))) {
      const userToDelete = users.find(u => u.id === id);
      storage.update("users", users.filter(u => u.id !== id));
      storage.logActivity('STAFF', 'delete', `تم حذف موظف: ${userToDelete?.username}`, currentUser.id, currentUser.username);
      onRefresh();
    }
  };

  const handleChangePassword = async (userId: string) => {
    if (!changePwValue || changePwValue.length < 4) {
      toast.error(isRtl ? 'كلمة المرور قصيرة جداً (4 أحرف على الأقل)' : 'Mot de passe trop court (min. 4 caractères)');
      return;
    }
    const hashed = await hashPassword(changePwValue);
    const updated = users.map(u => u.id === userId ? { ...u, password: hashed } : u);
    storage.update("users", updated);
    storage.logActivity('STAFF', 'update', `تم تغيير كلمة مرور الموظف`, currentUser.id, currentUser.username);
    toast.success(isRtl ? 'تم تغيير كلمة المرور بنجاح' : 'Mot de passe modifié');
    setChangePwUserId(null);
    setChangePwValue('');
    onRefresh();
  };

  const togglePermission = (id: string, permKey: keyof typeof newPerms) => {
    const user = users.find(u => u.id === id);
    if (!user || user.role === 'admin') return;
    const updated = users.map(u => {
      if (u.id === id) {
        return { ...u, permissions: { ...u.permissions, [permKey]: !u.permissions[permKey] } };
      }
      return u;
    });
    storage.update("users", updated);
    storage.logActivity('STAFF', 'update', `تعديل صلاحيات: ${user.username}`, currentUser.id, currentUser.username);
    toast.success(t('permissions_updated'));
    onRefresh();
  };

  const roleConfig = {
    admin:   { label: isRtl ? 'مدير النظام' : 'Admin système',    bg: 'bg-primary/10', color: 'text-primary', icon: Crown },
    manager: { label: isRtl ? 'مدير مخصص' : 'Manager',           bg: 'bg-amber-100',  color: 'text-amber-700', icon: ShieldAlert },
    staff:   { label: isRtl ? 'موظف مبيعات' : 'Vendeur',         bg: 'bg-slate-100',  color: 'text-slate-600', icon: UserCheck },
  };

  if (currentUser.role !== 'admin') {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-20 h-20 bg-rose-50 rounded-full flex items-center justify-center mx-auto border-2 border-rose-100">
            <Lock size={36} className="text-rose-400" />
          </div>
          <p className="text-xl font-black text-rose-600">{t('no_access_permission')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8" dir={isRtl ? "rtl" : "ltr"}>
      
      {/* Header */}
      <div>
        <h2 className="text-3xl font-black italic text-slate-800 uppercase flex items-center gap-3">
          <UserCheck className="text-primary" size={30} />
          {t('employees_management')}
        </h2>
        <p className="text-sm text-slate-500 font-bold mt-1">
          {users.length} {isRtl ? 'مستخدم مسجل في النظام' : 'utilisateur(s) enregistré(s)'}
        </p>
      </div>

      {/* Staff Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: isRtl ? 'إجمالي الموظفين' : 'Total employés', value: users.length, color: 'text-indigo-700', bg: 'bg-indigo-50', border: 'border-indigo-200' },
          { label: isRtl ? 'مدراء النظام' : 'Admins', value: users.filter(u => u.role === 'admin').length, color: 'text-primary', bg: 'bg-primary/10', border: 'border-primary/20' },
          { label: isRtl ? 'موظفو المبيعات' : 'Vendeurs', value: users.filter(u => u.role === 'staff').length, color: 'text-slate-700', bg: 'bg-slate-50', border: 'border-slate-200' },
          { label: isRtl ? 'أدوار مخصصة' : 'Managers', value: users.filter(u => u.role === 'manager').length, color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200' },
        ].map((kpi, i) => (
          <div key={i} className={`${kpi.bg} border ${kpi.border} rounded-2xl p-4`}>
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">{kpi.label}</p>
            <p className={`text-3xl font-black mt-1 ${kpi.color}`}>{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Add New Staff Form */}
      <div className="rounded-3xl bg-white p-8 shadow-sm border border-slate-200">
        <h3 className="mb-6 text-lg font-black uppercase tracking-widest text-slate-800 flex items-center gap-2">
          <UserPlus className="text-primary" size={22} />
          {t('add_new_staff')}
        </h3>

        <form onSubmit={handleAddUser} className="space-y-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <input
              type="text"
              placeholder={t('username')}
              value={newUsername}
              onChange={e => setNewUsername(e.target.value)}
              className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 text-sm font-bold text-slate-800 outline-none focus:border-primary focus:bg-white transition-all"
              required
            />
            <div className="relative">
              <input
                type={showNewPass ? "text" : "password"}
                placeholder={t('password')}
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                className={`w-full rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 text-sm font-bold text-slate-800 outline-none focus:border-primary focus:bg-white transition-all ${isRtl ? 'pl-12' : 'pr-12'}`}
                required
              />
              <button type="button" onClick={() => setShowNewPass(!showNewPass)}
                className={`absolute top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 ${isRtl ? 'left-4' : 'right-4'}`}>
                {showNewPass ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <select
              value={newRole}
              onChange={e => setNewRole(e.target.value as any)}
              className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 text-sm font-bold text-slate-800 outline-none focus:border-primary focus:bg-white transition-all"
            >
              <option value="staff">{t('sales_role')}</option>
              <option value="manager">{t('custom_role')}</option>
              <option value="admin">{t('system_admin')}</option>
            </select>
          </div>

          {newRole !== 'admin' && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
              <h4 className="mb-4 text-xs font-black uppercase tracking-widest text-slate-500">{t('set_permissions')}</h4>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {Object.entries(PERM_LABELS).map(([k, conf]) => {
                  const IconC = conf.icon;
                  const checked = (newPerms as any)[k];
                  return (
                    <label key={k} className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                      checked ? `bg-white ${conf.color.replace('text-', 'border-').replace('-600', '-300')} shadow-sm` : 'border-slate-200 hover:border-slate-300'
                    }`}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={e => setNewPerms({ ...newPerms, [k]: e.target.checked })}
                        className="sr-only"
                      />
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${checked ? `bg-current/10 ${conf.color}` : 'bg-slate-100 text-slate-400'}`}>
                        <IconC size={16} strokeWidth={2.5} />
                      </div>
                      <span className={`text-xs font-bold ${checked ? 'text-slate-800' : 'text-slate-500'}`}>
                        {isRtl ? conf.ar : conf.fr}
                      </span>
                      {checked && <CheckCircle2 size={14} className={`${conf.color} ml-auto shrink-0`} />}
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="submit"
            className="rounded-2xl bg-primary px-8 py-4 text-sm font-black uppercase tracking-widest text-white transition-all hover:bg-primary/90 active:scale-95 shadow-lg shadow-primary/20"
          >
            {t('add_account_btn')}
          </button>
        </form>
      </div>

      {/* Users Table */}
      <div className="rounded-3xl bg-white shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-6 border-b border-slate-100">
          <h3 className="font-black text-slate-800 uppercase tracking-widest text-sm">
            {isRtl ? 'قائمة المستخدمين وصلاحياتهم' : 'Liste des utilisateurs & permissions'}
          </h3>
        </div>

        <div className="divide-y divide-slate-100">
          {users.map(u => {
            const rConf = roleConfig[u.role] || roleConfig.staff;
            const RoleIcon = rConf.icon;
            const stats = userSalesStats[u.id] || { count: 0, total: 0, today: 0 };
            const isChangingPw = changePwUserId === u.id;

            return (
              <div key={u.id} className={`p-5 hover:bg-slate-50/50 transition-colors ${isRtl ? 'text-right' : 'text-left'}`}>
                <div className={`flex flex-col lg:flex-row lg:items-start gap-4 ${isRtl ? 'lg:flex-row-reverse' : ''}`}>
                  
                  {/* User Info */}
                  <div className="flex items-center gap-3 lg:w-48 shrink-0">
                    <div className={`w-12 h-12 rounded-2xl ${rConf.bg} ${rConf.color} flex items-center justify-center shrink-0`}>
                      <RoleIcon size={20} strokeWidth={2.5} />
                    </div>
                    <div>
                      <div className="font-black text-slate-800 flex items-center gap-2 flex-wrap">
                        {u.username}
                        {u.id === currentUser.id && (
                          <span className="text-[9px] font-black bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full uppercase">
                            {t('you_label')}
                          </span>
                        )}
                      </div>
                      <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full ${rConf.bg} ${rConf.color}`}>
                        {rConf.label}
                      </span>
                    </div>
                  </div>

                  {/* Sales Stats */}
                  <div className={`flex items-center gap-4 lg:w-56 shrink-0 ${isRtl ? 'flex-row-reverse' : ''}`}>
                    <div className="bg-slate-50 rounded-xl p-3 flex-1 text-center">
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider">{isRtl ? 'مبيعات اليوم' : "Auj."}</p>
                      <p className="text-sm font-black text-emerald-600 mt-0.5" dir="ltr">{formatNumber(stats.today)} DH</p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-3 flex-1 text-center">
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider">{isRtl ? 'الإجمالي' : 'Total'}</p>
                      <p className="text-sm font-black text-indigo-600 mt-0.5" dir="ltr">{formatNumber(stats.total)} DH</p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-3 flex-1 text-center">
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider">{isRtl ? 'فواتير' : 'Factures'}</p>
                      <p className="text-sm font-black text-slate-700 mt-0.5">{stats.count}</p>
                    </div>
                  </div>

                  {/* Permissions */}
                  <div className="flex-1">
                    {u.role === 'admin' ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-black text-emerald-600 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl flex items-center gap-1.5">
                          <Crown size={14} /> {t('all_permissions')}
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(PERM_LABELS).map(([k, conf]) => {
                          const IconC = conf.icon;
                          const active = (u.permissions as any)[k];
                          return (
                            <button
                              key={k}
                              onClick={() => togglePermission(u.id, k as any)}
                              title={isRtl ? conf.ar : conf.fr}
                              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[10px] font-black border transition-all ${
                                active
                                  ? `bg-white ${conf.color} border-current/30 shadow-sm hover:shadow`
                                  : 'bg-slate-50 text-slate-300 border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              <IconC size={12} strokeWidth={active ? 3 : 2} />
                              {isRtl ? conf.ar : conf.fr}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className={`flex items-center gap-2 shrink-0 ${isRtl ? 'flex-row-reverse' : ''}`}>
                    <button
                      onClick={() => { setChangePwUserId(isChangingPw ? null : u.id); setChangePwValue(''); }}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-black transition-all ${
                        isChangingPw
                          ? 'bg-amber-50 border-amber-200 text-amber-700'
                          : 'bg-slate-50 border-slate-200 text-slate-500 hover:border-amber-300 hover:text-amber-600'
                      }`}
                    >
                      <Key size={14} />
                      {isRtl ? 'كلمة المرور' : 'Mot de passe'}
                    </button>
                    <button
                      onClick={() => handleDeleteUser(u.id)}
                      disabled={u.id === currentUser.id}
                      className="p-2 rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-500 border border-transparent hover:border-rose-200 transition-all disabled:opacity-30"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                {/* Change Password inline form */}
                <AnimatePresence>
                  {isChangingPw && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className={`mt-4 pt-4 border-t border-slate-100 flex items-center gap-3 ${isRtl ? 'flex-row-reverse' : ''}`}>
                        <div className="relative flex-1 max-w-xs">
                          <input
                            type={showChangePw ? 'text' : 'password'}
                            value={changePwValue}
                            onChange={e => setChangePwValue(e.target.value)}
                            placeholder={isRtl ? 'كلمة المرور الجديدة...' : 'Nouveau mot de passe...'}
                            className={`w-full rounded-xl border-2 border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-slate-800 outline-none focus:border-amber-400 transition-all ${isRtl ? 'pl-10' : 'pr-10'}`}
                          />
                          <button type="button" onClick={() => setShowChangePw(!showChangePw)}
                            className={`absolute top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 ${isRtl ? 'left-3' : 'right-3'}`}>
                            {showChangePw ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                        <button
                          onClick={() => handleChangePassword(u.id)}
                          className="px-5 py-3 rounded-xl bg-amber-500 text-white font-black text-xs uppercase tracking-widest hover:bg-amber-600 transition-all flex items-center gap-2"
                        >
                          <CheckCircle2 size={15} />
                          {isRtl ? 'حفظ' : 'Enregistrer'}
                        </button>
                        <button
                          onClick={() => { setChangePwUserId(null); setChangePwValue(''); }}
                          className="p-3 rounded-xl text-slate-400 hover:text-slate-600 border border-slate-200 hover:border-slate-300 transition-all"
                        >
                          <X size={15} />
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
