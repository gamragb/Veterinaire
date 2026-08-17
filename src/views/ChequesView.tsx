import React, { useState, useMemo } from "react";
import { 
  FileText, Search, Plus, Trash2, CheckCircle2, AlertOctagon, Clock,
  ArrowUpRight, ArrowDownLeft, Calendar, Building, Sparkles, X, ChevronDown, Check, AlertTriangle
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { AppData, Cheque, storage } from "../storage";
import { formatNumber, cn } from "../utils";

export default function ChequesView({ 
  appData, 
  setAppData, 
  language 
}: { 
  appData: AppData; 
  setAppData: any; 
  language: string; 
}) {
  const isRtl = language === "ar";
  const t = (key: string): string => {
    const translations: Record<string, Record<string, string>> = {
      ar: {
        cheques_title: "إدارة الشيكات",
        cheques_desc: "تتبع وإدارة جميع الشيكات الصادرة للموردين والواردة من الزبائن.",
        incoming: "شيكات واردة (من زبون)",
        outgoing: "شيكات صادرة (لمورد)",
        pending: "قيد الانتظار",
        paid: "تم الدفع",
        bounced: "بدون رصيد",
        total_incoming: "إجمالي الشيكات الواردة",
        total_outgoing: "إجمالي الشيكات الصادرة",
        search_placeholder: "بحث برقم الشيك، اسم الزبون أو المورد...",
        all: "الكل",
        status: "الحالة",
        type: "النوع",
        add_cheque: "تسجيل شيك يدوي",
        cheque_number: "رقم الشيك *",
        amount: "المبلغ *",
        bank_name: "اسم البنك *",
        due_date: "تاريخ الاستحقاق *",
        party_name: "الاسم (الزبون / المورد) *",
        save: "حفظ الشيك",
        cancel: "إلغاء",
        overdue: "متأخر",
        due_today: "يستحق اليوم",
        actions: "إجراءات",
        confirm_delete: "هل أنت متأكد من حذف هذا الشيك؟",
        select_bank: "اختر البنك"
      },
      fr: {
        cheques_title: "Gestion des Chèques",
        cheques_desc: "Suivez et gérez tous les chèques reçus des clients et émis pour les fournisseurs.",
        incoming: "Chèques Reçus (Client)",
        outgoing: "Chèques Émis (Fournisseur)",
        pending: "En attente",
        paid: "Payé",
        bounced: "Impayé / Rejeté",
        total_incoming: "Total Chèques Reçus",
        total_outgoing: "Total Chèques Émis",
        search_placeholder: "Rechercher par numéro, nom de client ou fournisseur...",
        all: "Tous",
        status: "Statut",
        type: "Type",
        add_cheque: "Enregistrer un chèque",
        cheque_number: "Numéro de chèque *",
        amount: "Montant *",
        bank_name: "Nom de la banque *",
        due_date: "Date d'échéance *",
        party_name: "Nom (Client / Fournisseur) *",
        save: "Enregistrer",
        cancel: "Annuler",
        overdue: "En retard",
        due_today: "Échéance aujourd'hui",
        actions: "Actions",
        confirm_delete: "Êtes-vous sûr de vouloir supprimer ce chèque ?",
        select_bank: "Sélectionner la banque"
      }
    };
    return translations[language]?.[key] || translations["fr"]?.[key] || key;
  };

  const cheques = appData.cheques || [];

  // Form & Filter States
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "incoming" | "outgoing">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "paid" | "bounced">("all");
  const [showAddModal, setShowAddModal] = useState(false);
  const [newCheque, setNewCheque] = useState({
    chequeNumber: "",
    amount: "",
    bankName: "",
    dueDate: new Date().toISOString().split("T")[0],
    partyName: "",
    type: "incoming" as "incoming" | "outgoing"
  });

  const moroccanBanks = [
    "Attijariwafa Bank",
    "Banque Populaire",
    "Bank of Africa",
    "BMCI",
    "Crédit Agricole du Maroc",
    "Crédit du Maroc",
    "CIH Bank",
    "Société Générale Maroc",
    "Al Barid Bank"
  ];

  // Stats Calculations
  const stats = useMemo(() => {
    let incomingTotal = 0;
    let outgoingTotal = 0;
    let pendingCount = 0;
    let bouncedCount = 0;

    cheques.forEach(c => {
      const isIncoming = c.type === "incoming" || !c.type; // Legacy checks default to incoming
      if (isIncoming) {
        incomingTotal += c.amount || 0;
      } else {
        outgoingTotal += c.amount || 0;
      }

      if (c.status === "pending") pendingCount++;
      if (c.status === "bounced") bouncedCount++;
    });

    return { incomingTotal, outgoingTotal, pendingCount, bouncedCount };
  }, [cheques]);

  // Filtering
  const filteredCheques = useMemo(() => {
    return cheques.filter(c => {
      const isIncoming = c.type === "incoming" || !c.type;
      const matchType = typeFilter === "all" || 
                        (typeFilter === "incoming" && isIncoming) || 
                        (typeFilter === "outgoing" && !isIncoming);
      
      const matchStatus = statusFilter === "all" || c.status === statusFilter;

      const q = searchQuery.toLowerCase();
      const matchSearch = c.chequeNumber?.toLowerCase().includes(q) || 
                          c.partyName?.toLowerCase().includes(q) ||
                          c.clientName?.toLowerCase().includes(q) || // Legacy compatibility
                          c.bankName?.toLowerCase().includes(q);

      return matchType && matchStatus && matchSearch;
    });
  }, [cheques, typeFilter, statusFilter, searchQuery]);

  // Handle Status Update
  const handleUpdateStatus = (id: string, newStatus: 'pending' | 'paid' | 'bounced') => {
    setAppData((prev: AppData) => {
      const cheque = prev.cheques?.find(c => c.id === id);
      if (!cheque || cheque.status === newStatus) return prev;
      
      const oldStatus = cheque.status;
      let updatedClients = prev.clients || [];
      let updatedSuppliers = prev.suppliers || [];
      const partyName = cheque.partyName || cheque.clientName || "";
      
      if (cheque.type !== 'outgoing') {
        const clientIndex = updatedClients.findIndex(c => c.name === partyName);
        if (clientIndex !== -1) {
          updatedClients = [...updatedClients];
          const client = { ...updatedClients[clientIndex] };
          
          if (newStatus === 'bounced' && oldStatus !== 'bounced') {
            client.debt = (Number(client.debt) || 0) + cheque.amount;
            client.transactions = [{
              id: Date.now().toString(),
              type: 'charge',
              amount: cheque.amount,
              date: new Date().toISOString(),
              description: isRtl ? `رجوع شيك بدون رصيد رقم ${cheque.chequeNumber}` : `Bounced cheque #${cheque.chequeNumber}`,
              paymentMethod: 'check'
            }, ...(client.transactions || [])];
          } else if (oldStatus === 'bounced' && newStatus !== 'bounced') {
            client.debt = (Number(client.debt) || 0) - cheque.amount;
            client.transactions = [{
              id: Date.now().toString(),
              type: 'payment',
              amount: cheque.amount,
              date: new Date().toISOString(),
              description: isRtl ? `تسوية شيك رقم ${cheque.chequeNumber}` : `Cleared cheque #${cheque.chequeNumber}`,
              paymentMethod: 'check'
            }, ...(client.transactions || [])];
          }
          updatedClients[clientIndex] = client;
        }
      } else if (cheque.type === 'outgoing') {
         const suppIndex = updatedSuppliers.findIndex(s => s.name === partyName);
         if (suppIndex !== -1) {
           updatedSuppliers = [...updatedSuppliers];
           const supp = { ...updatedSuppliers[suppIndex] };
           if (newStatus === 'bounced' && oldStatus !== 'bounced') {
              supp.debt = (Number(supp.debt) || 0) + cheque.amount;
              supp.transactions = [{
                id: Date.now().toString(),
                type: 'charge',
                amount: cheque.amount,
                date: new Date().toISOString(),
                description: isRtl ? `رجوع شيك بدون رصيد رقم ${cheque.chequeNumber}` : `Bounced outgoing cheque #${cheque.chequeNumber}`,
              }, ...(supp.transactions || [])];
           } else if (oldStatus === 'bounced' && newStatus !== 'bounced') {
              supp.debt = (Number(supp.debt) || 0) - cheque.amount;
              supp.transactions = [{
                id: Date.now().toString(),
                type: 'payment',
                amount: cheque.amount,
                date: new Date().toISOString(),
                description: isRtl ? `تسوية شيك رقم ${cheque.chequeNumber}` : `Cleared outgoing cheque #${cheque.chequeNumber}`,
              }, ...(supp.transactions || [])];
           }
           updatedSuppliers[suppIndex] = supp;
         }
      }

      storage.logActivity(
        'PAYMENT',
        'update',
        isRtl ? `تغيير حالة شيك رقم ${cheque.chequeNumber} لـ ${newStatus}` : `Updated cheque #${cheque.chequeNumber} status to ${newStatus}`
      );

      return {
        ...prev,
        clients: updatedClients,
        suppliers: updatedSuppliers,
        cheques: (prev.cheques || []).map(c => c.id === id ? { ...c, status: newStatus } : c)
      };
    });
  };

  // Handle Delete
  const handleDeleteCheque = (id: string) => {
    if (confirm(t("confirm_delete"))) {
      setAppData((prev: AppData) => {
        const cheque = (prev.cheques || []).find(c => c.id === id);
        let updatedClients = prev.clients || [];
        let updatedSuppliers = prev.suppliers || [];

        if (cheque && cheque.status === 'bounced') {
          const partyName = cheque.partyName || cheque.clientName || "";
          if (cheque.type !== 'outgoing') {
            const clientIndex = updatedClients.findIndex(c => c.name === partyName);
            if (clientIndex !== -1) {
              updatedClients = [...updatedClients];
              const client = { ...updatedClients[clientIndex] };
              client.debt = (Number(client.debt) || 0) - cheque.amount;
              client.transactions = [{
                id: Date.now().toString(),
                type: 'payment' as const,
                amount: cheque.amount,
                date: new Date().toISOString(),
                description: isRtl ? `حذف شيك مرتجع رقم ${cheque.chequeNumber}` : `Deleted bounced cheque #${cheque.chequeNumber}`,
                paymentMethod: 'check'
              }, ...(client.transactions || [])];
              updatedClients[clientIndex] = client;
            }
          } else {
            const suppIndex = updatedSuppliers.findIndex(s => s.name === partyName);
            if (suppIndex !== -1) {
              updatedSuppliers = [...updatedSuppliers];
              const supp = { ...updatedSuppliers[suppIndex] };
              supp.debt = (Number(supp.debt) || 0) - cheque.amount;
              supp.transactions = [{
                id: Date.now().toString(),
                type: 'payment' as const,
                amount: cheque.amount,
                date: new Date().toISOString(),
                description: isRtl ? `حذف شيك مرتجع رقم ${cheque.chequeNumber}` : `Deleted bounced outgoing cheque #${cheque.chequeNumber}`,
              }, ...(supp.transactions || [])];
              updatedSuppliers[suppIndex] = supp;
            }
          }
        }

        return {
          ...prev,
          clients: updatedClients,
          suppliers: updatedSuppliers,
          cheques: (prev.cheques || []).filter(c => c.id !== id)
        };
      });
    }
  };

  // Handle Add Cheque
  const handleSaveCheque = (e: React.FormEvent) => {
    e.preventDefault();
    const amountVal = parseFloat(newCheque.amount);
    if (!newCheque.chequeNumber || !newCheque.bankName || !newCheque.partyName || isNaN(amountVal)) return;

    const chequeRecord: Cheque = {
      id: Math.random().toString(36).substr(2, 9),
      chequeNumber: newCheque.chequeNumber,
      amount: amountVal,
      bankName: newCheque.bankName,
      dueDate: newCheque.dueDate,
      status: "pending",
      createdAt: new Date().toISOString(),
      type: newCheque.type,
      partyName: newCheque.partyName,
      clientName: newCheque.partyName // Compatibility
    } as any;

    setAppData((prev: AppData) => ({
      ...prev,
      cheques: [chequeRecord, ...(prev.cheques || [])]
    }));

    setShowAddModal(false);
    setNewCheque({
      chequeNumber: "",
      amount: "",
      bankName: "",
      dueDate: new Date().toISOString().split("T")[0],
      partyName: "",
      type: "incoming"
    });
  };

  // Check Expiry Status
  const getChequeExpiryBadge = (dueDateStr: string) => {
    const due = new Date(dueDateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    due.setHours(0, 0, 0, 0);
    const diffTime = due.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-50 border border-rose-100 text-rose-600">
          <AlertOctagon size={10} /> {t("overdue")} ({Math.abs(diffDays)} j)
        </span>
      );
    } else if (diffDays === 0) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-50 border border-amber-200 text-amber-600 animate-pulse">
          <Clock size={10} /> {t("due_today")}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wider bg-slate-50 border border-slate-100 text-slate-500">
        <Calendar size={10} /> {dueDateStr}
      </span>
    );
  };

  return (
    <div className="space-y-8 max-w-[1400px] mx-auto p-4" dir={isRtl ? "rtl" : "ltr"}>
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className={isRtl ? "text-right" : "text-left"}>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            <FileText className="w-8 h-8 text-primary" />
            {t("cheques_title")}
          </h1>
          <p className="text-slate-500 text-sm mt-1">{t("cheques_desc")}</p>
        </div>
        <button 
          onClick={() => setShowAddModal(true)} 
          className="flex items-center justify-center gap-2 px-6 py-4 rounded-2xl bg-primary text-white hover:brightness-110 transition-all font-black text-xs uppercase tracking-widest shadow-xl shadow-primary/20 cursor-pointer self-start md:self-auto"
        >
          <Plus size={16} strokeWidth={3} />
          {t("add_cheque")}
        </button>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* KPI 1 */}
        <div className="bg-white border border-slate-200 rounded-3xl p-6 flex items-center gap-5 shadow-sm relative overflow-hidden group hover:shadow-lg transition-all duration-300">
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center shrink-0 border border-emerald-100">
            <ArrowDownLeft className="w-6 h-6" strokeWidth={3} />
          </div>
          <div>
            <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1">{t("total_incoming")}</p>
            <h3 className="text-2xl font-black text-slate-800" dir="ltr">{formatNumber(stats.incomingTotal)} <span className="text-xs font-bold text-slate-400" dir="ltr">DH</span></h3>
          </div>
        </div>

        {/* KPI 2 */}
        <div className="bg-white border border-slate-200 rounded-3xl p-6 flex items-center gap-5 shadow-sm relative overflow-hidden group hover:shadow-lg transition-all duration-300">
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center shrink-0 border border-emerald-100">
            <ArrowUpRight className="w-6 h-6" strokeWidth={3} />
          </div>
          <div>
            <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1">{t("total_outgoing")}</p>
            <h3 className="text-2xl font-black text-slate-800" dir="ltr">{formatNumber(stats.outgoingTotal)} <span className="text-xs font-bold text-slate-400" dir="ltr">DH</span></h3>
          </div>
        </div>

        {/* KPI 3 */}
        <div className="bg-white border border-slate-200 rounded-3xl p-6 flex items-center gap-5 shadow-sm relative overflow-hidden group hover:shadow-lg transition-all duration-300">
          <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center shrink-0 border border-amber-100">
            <Clock className="w-6 h-6" strokeWidth={3} />
          </div>
          <div>
            <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1">{t("pending")}</p>
            <h3 className="text-2xl font-black text-slate-800">{stats.pendingCount} <span className="text-xs font-bold text-slate-400">U</span></h3>
          </div>
        </div>

        {/* KPI 4 */}
        <div className="bg-white border border-slate-200 rounded-3xl p-6 flex items-center gap-5 shadow-sm relative overflow-hidden group hover:shadow-lg transition-all duration-300">
          <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center shrink-0 border border-rose-100">
            <AlertTriangle className="w-6 h-6" strokeWidth={3} />
          </div>
          <div>
            <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1">{t("bounced")}</p>
            <h3 className="text-2xl font-black text-slate-800">{stats.bouncedCount} <span className="text-xs font-bold text-slate-400">U</span></h3>
          </div>
        </div>

      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-slate-200 rounded-[32px] p-6 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
        
        {/* Search */}
        <div className="relative w-full md:max-w-md group">
          <div className={`absolute ${isRtl ? "right-4" : "left-4"} top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors`}>
            <Search className="w-5 h-5" />
          </div>
          <input 
            type="text" 
            placeholder={t("search_placeholder")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`w-full ${isRtl ? "pr-12 pl-4" : "pl-12 pr-4"} py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:border-primary outline-none font-bold text-slate-800 transition-all`}
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-4 w-full md:w-auto">
          {/* Type Filter */}
          <div className="flex bg-slate-50 border border-slate-200 rounded-2xl p-1 shrink-0">
            {[
              { id: "all", label: t("all") },
              { id: "incoming", label: isRtl ? "الواردة" : "Reçus" },
              { id: "outgoing", label: isRtl ? "الصادرة" : "Émis" }
            ].map(type => (
              <button
                key={type.id}
                onClick={() => setTypeFilter(type.id as any)}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
                  typeFilter === type.id ? "bg-primary text-white shadow-sm" : "text-slate-500 hover:text-slate-800"
                )}
              >
                {type.label}
              </button>
            ))}
          </div>

          {/* Status Filter */}
          <div className="flex bg-slate-50 border border-slate-200 rounded-2xl p-1 shrink-0">
            {[
              { id: "all", label: t("all") },
              { id: "pending", label: t("pending") },
              { id: "paid", label: t("paid") },
              { id: "bounced", label: t("bounced") }
            ].map(status => (
              <button
                key={status.id}
                onClick={() => setStatusFilter(status.id as any)}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
                  statusFilter === status.id ? "bg-primary text-white shadow-sm" : "text-slate-500 hover:text-slate-800"
                )}
              >
                {status.label}
              </button>
            ))}
          </div>
        </div>

      </div>

      {/* Cheques Grid / List */}
      <div className="bg-white border border-slate-200 rounded-[36px] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead className="bg-slate-50/50 border-b border-slate-200">
              <tr>
                <th className={`p-5 text-xs font-black text-slate-500 uppercase tracking-widest ${isRtl ? "text-right" : "text-left"}`}>{t("cheque_number")}</th>
                <th className={`p-5 text-xs font-black text-slate-500 uppercase tracking-widest ${isRtl ? "text-right" : "text-left"}`}>{t("party_name")}</th>
                <th className={`p-5 text-xs font-black text-slate-500 uppercase tracking-widest ${isRtl ? "text-right" : "text-left"}`}>{t("bank_name")}</th>
                <th className={`p-5 text-xs font-black text-slate-500 uppercase tracking-widest ${isRtl ? "text-right" : "text-left"}`}>{t("amount")}</th>
                <th className={`p-5 text-xs font-black text-slate-500 uppercase tracking-widest ${isRtl ? "text-right" : "text-left"}`}>{t("due_date")}</th>
                <th className={`p-5 text-xs font-black text-slate-500 uppercase tracking-widest ${isRtl ? "text-right" : "text-left"}`}>{t("status")}</th>
                <th className={`p-5 text-xs font-black text-slate-500 uppercase tracking-widest ${isRtl ? "text-left pr-10" : "text-right pl-10"}`}>{t("actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-bold">
              {filteredCheques.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-16 text-center text-slate-400 italic font-black">
                    <div className="flex flex-col items-center gap-3">
                      <FileText className="w-16 h-16 opacity-10" />
                      <span>{isRtl ? "لم يتم العثور على شيكات مسجلة." : "Aucun chèque enregistré."}</span>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredCheques.map(c => {
                  const isIncoming = c.type === "incoming" || !c.type;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/40 transition-colors">
                      
                      {/* Cheque Number */}
                      <td className={`p-5 text-slate-900 font-mono text-sm ${isRtl ? "text-right" : "text-left"}`}>
                        <div className="flex items-center gap-2">
                          <span className={cn(
                            "w-2 h-2 rounded-full",
                            c.status === "pending" ? "bg-amber-500" :
                            c.status === "paid" ? "bg-emerald-500" : "bg-rose-500"
                          )} />
                          {c.chequeNumber}
                        </div>
                      </td>

                      {/* Party Name */}
                      <td className={`p-5 text-slate-800 text-sm ${isRtl ? "text-right" : "text-left"}`}>
                        <div className="flex items-center gap-2.5">
                          <div className={cn(
                            "w-7 h-7 rounded-xl flex items-center justify-center border",
                            isIncoming ? "bg-emerald-50 border-emerald-100 text-emerald-600" : "bg-emerald-50 border-emerald-100 text-emerald-600"
                          )}>
                            {isIncoming ? <ArrowDownLeft size={14} strokeWidth={3} /> : <ArrowUpRight size={14} strokeWidth={3} />}
                          </div>
                          <div>
                            <span className="block font-black leading-tight text-slate-800">{c.partyName || c.clientName}</span>
                            <span className="text-[9px] text-slate-400 font-black uppercase tracking-wider block mt-0.5">
                              {isIncoming ? t("incoming") : t("outgoing")}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Bank */}
                      <td className={`p-5 text-slate-600 text-sm ${isRtl ? "text-right" : "text-left"}`}>
                        <div className="flex items-center gap-2">
                          <Building size={14} className="text-slate-400" />
                          <span>{c.bankName === 'BP' ? 'Banque Populaire' : c.bankName === 'ATW' ? 'Attijariwafa Bank' : c.bankName === 'SG' ? 'Société Générale' : c.bankName === 'CAM' ? 'Crédit Agricole' : c.bankName === 'CDM' ? 'Crédit du Maroc' : c.bankName === 'BMCE' ? 'BMCE Bank' : c.bankName}</span>
                        </div>
                      </td>

                      {/* Amount */}
                      <td className={`p-5 text-slate-900 font-extrabold text-sm ${isRtl ? "text-right" : "text-left"}`}>
                        <span dir="ltr">{formatNumber(c.amount)} DH</span>
                      </td>

                      {/* Due Date */}
                      <td className={`p-5 text-sm ${isRtl ? "text-right" : "text-left"}`}>
                        {c.status === 'pending' ? getChequeExpiryBadge(c.dueDate) : (
                          <span className="text-slate-400 font-medium line-through">{c.dueDate}</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className={`p-5 text-sm ${isRtl ? "text-right" : "text-left"}`}>
                        <div className="relative inline-block text-left group-status">
                          <div className="flex gap-1 bg-slate-50 border border-slate-200 rounded-xl p-1">
                            {[
                              { id: 'pending', color: 'bg-amber-500', icon: Clock },
                              { id: 'paid', color: 'bg-emerald-500', icon: CheckCircle2 },
                              { id: 'bounced', color: 'bg-rose-500', icon: AlertOctagon }
                            ].map(btn => (
                              <button
                                key={btn.id}
                                type="button"
                                onClick={() => handleUpdateStatus(c.id, btn.id as any)}
                                title={t(btn.id)}
                                className={cn(
                                  "w-7 h-7 rounded-lg flex items-center justify-center transition-all cursor-pointer",
                                  c.status === btn.id ? cn(btn.color, "text-white shadow-sm scale-105") : "text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                                )}
                              >
                                <btn.icon size={14} strokeWidth={2.5} />
                              </button>
                            ))}
                          </div>
                        </div>
                      </td>

                      {/* Delete Action */}
                      <td className={`p-5 ${isRtl ? "text-left pl-8" : "text-right pr-8"}`}>
                        {c.status !== 'paid' && (
                          <button 
                            onClick={() => handleDeleteCheque(c.id)} 
                            className="p-2 bg-slate-50 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-xl border border-slate-200 hover:border-rose-100 transition-all cursor-pointer"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </td>

                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Add Cheque Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <motion.form
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onSubmit={handleSaveCheque}
              className="w-full max-w-md bg-white rounded-[40px] p-8 border border-slate-200 shadow-2xl relative"
            >
              <button 
                type="button"
                onClick={() => setShowAddModal(false)}
                className={`absolute top-6 ${isRtl ? 'left-6' : 'right-6'} h-10 w-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-800 transition-all cursor-pointer`}
              >
                <X size={20} />
              </button>

              <div className="mb-6">
                <h3 className="text-2xl font-black text-slate-800 italic tracking-tighter uppercase flex items-center gap-2">
                  <FileText className="w-6 h-6 text-primary" />
                  {t("add_cheque")}
                </h3>
              </div>

              <div className="space-y-4 mb-6">
                
                {/* Type Selection */}
                <div className="space-y-1 text-left">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-1">{t("type")}</label>
                  <div className="flex bg-slate-50 border border-slate-200 rounded-xl p-1">
                    <label className="flex-1 cursor-pointer">
                      <input 
                        type="radio" 
                        name="chequeType" 
                        value="incoming" 
                        checked={newCheque.type === "incoming"} 
                        onChange={() => setNewCheque({ ...newCheque, type: "incoming" })} 
                        className="peer sr-only" 
                      />
                      <div className="py-2 text-center rounded-lg text-xs font-bold text-slate-500 peer-checked:bg-primary peer-checked:text-white transition-all">
                        {isRtl ? "شيك وارد (من زبون)" : "Reçu (Client)"}
                      </div>
                    </label>
                    <label className="flex-1 cursor-pointer">
                      <input 
                        type="radio" 
                        name="chequeType" 
                        value="outgoing" 
                        checked={newCheque.type === "outgoing"} 
                        onChange={() => setNewCheque({ ...newCheque, type: "outgoing" })} 
                        className="peer sr-only" 
                      />
                      <div className="py-2 text-center rounded-lg text-xs font-bold text-slate-500 peer-checked:bg-primary peer-checked:text-white transition-all">
                        {isRtl ? "شيك صادر (لمورد)" : "Émis (Fournisseur)"}
                      </div>
                    </label>
                  </div>
                </div>

                {/* Party Name */}
                <div className={`space-y-1 ${isRtl ? "text-right" : "text-left"}`}>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-1">{t("party_name")}</label>
                  <input
                    required
                    type="text"
                    value={newCheque.partyName}
                    onChange={(e) => setNewCheque({ ...newCheque, partyName: e.target.value })}
                    placeholder={newCheque.type === "incoming" ? (isRtl ? "مثال: شركة الكهرباء أو اسم الزبون..." : "Nom du client...") : (isRtl ? "اسم المورد أو الشركة..." : "Nom du fournisseur...")}
                    className="w-full h-12 rounded-xl bg-slate-50 border border-slate-200 px-4 text-sm font-bold text-slate-800 outline-none focus:border-primary/50"
                  />
                </div>

                {/* Cheque Number */}
                <div className={`space-y-1 ${isRtl ? "text-right" : "text-left"}`}>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-1">{t("cheque_number")}</label>
                  <input
                    required
                    type="text"
                    value={newCheque.chequeNumber}
                    onChange={(e) => setNewCheque({ ...newCheque, chequeNumber: e.target.value })}
                    placeholder="XX-XXXXXX"
                    className="w-full h-12 rounded-xl bg-slate-50 border border-slate-200 px-4 text-sm font-bold text-slate-800 outline-none focus:border-primary/50"
                  />
                </div>

                {/* Bank Name */}
                <div className={`space-y-1 ${isRtl ? "text-right" : "text-left"}`}>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-1">{t("bank_name")}</label>
                  {(!moroccanBanks.includes(newCheque.bankName) && newCheque.bankName !== "") ? (
                    <div className="flex items-center gap-2">
                      <input
                        required
                        autoFocus
                        type="text"
                        value={newCheque.bankName === " " ? "" : newCheque.bankName}
                        onChange={(e) => setNewCheque({ ...newCheque, bankName: e.target.value })}
                        placeholder={isRtl ? "اسم البنك..." : "Nom de la banque..."}
                        className="w-full h-12 rounded-xl bg-slate-50 border border-slate-200 px-4 text-sm font-bold text-slate-800 outline-none focus:border-primary/50"
                      />
                      <button type="button" onClick={() => setNewCheque({ ...newCheque, bankName: "" })} className="p-3 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors">
                         <X size={16} />
                      </button>
                    </div>
                  ) : (
                    <select
                      required
                      value={newCheque.bankName}
                      onChange={(e) => {
                         if (e.target.value === "Other") setNewCheque({ ...newCheque, bankName: " " });
                         else setNewCheque({ ...newCheque, bankName: e.target.value });
                      }}
                      className="w-full h-12 rounded-xl bg-slate-50 border border-slate-200 px-4 text-sm font-bold text-slate-800 outline-none focus:border-primary/50 cursor-pointer"
                    >
                      <option value="">{t("select_bank")}</option>
                      {moroccanBanks.map(bank => (
                        <option key={bank} value={bank}>{bank}</option>
                      ))}
                      <option value="Other">{isRtl ? "بنك آخر" : "Autre Banque"}</option>
                    </select>
                  )}
                </div>

                {/* Amount */}
                <div className={`space-y-1 ${isRtl ? "text-right" : "text-left"}`}>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-1">{t("amount")}</label>
                  <div className="relative">
                    <input
                      required
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={newCheque.amount}
                      onChange={(e) => setNewCheque({ ...newCheque, amount: e.target.value })}
                      placeholder="0.00"
                      className="w-full h-12 rounded-xl bg-slate-50 border border-slate-200 px-4 text-sm font-bold text-slate-800 outline-none focus:border-primary/50"
                    />
                    <span className={`absolute ${isRtl ? "left-4" : "right-4"} top-1/2 -translate-y-1/2 text-slate-400 font-extrabold text-xs`} dir="ltr">DH</span>
                  </div>
                </div>

                {/* Due Date */}
                <div className={`space-y-1 ${isRtl ? "text-right" : "text-left"}`}>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-1">{t("due_date")}</label>
                  <input
                    required
                    type="date"
                    value={newCheque.dueDate}
                    onChange={(e) => setNewCheque({ ...newCheque, dueDate: e.target.value })}
                    className="w-full h-12 rounded-xl bg-slate-50 border border-slate-200 px-4 text-sm font-bold text-slate-800 outline-none focus:border-primary/50"
                  />
                </div>

              </div>

              <button
                type="submit"
                className="w-full h-14 rounded-2xl bg-primary text-white font-black uppercase tracking-[0.2em] text-xs shadow-xl shadow-primary/20 hover:brightness-110 transition-all active:scale-[0.98] cursor-pointer"
              >
                {t("save")}
              </button>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
