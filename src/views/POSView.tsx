import { translations, Language } from '../i18n';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */


import { AutoUpdaterModal } from "../components/AutoUpdaterModal";
import { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { toast } from 'react-hot-toast';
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
  UserX,
  ShoppingBag,
  Banknote,
  Wallet,
  Printer,
  Clock,
  ChevronRight,
  ChevronDown,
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
import { cn, formatNumber } from "../utils";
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
import { PrintableInvoice } from '../components/PrintableInvoice';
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


function ClientSearchableSelect({ 
  clients, 
  selectedId, 
  onSelect, 
  isRtl 
}: { 
  clients: Client[], 
  selectedId: string, 
  onSelect: (id: string) => void,
  isRtl: boolean 
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  const selectedClient = clients.find(c => c.id === selectedId);
  const filteredClients = clients.filter(c => c.name.toLowerCase().includes(search.toLowerCase()) || (c.phone && c.phone.includes(search)));

  return (
    <>
      <div 
        onClick={() => setIsOpen(true)}
        className="w-full h-12 pl-12 pr-10 border-2 border-slate-200 rounded-2xl text-sm font-bold text-slate-800 hover:border-emerald-400 outline-none bg-white shadow-sm cursor-pointer flex items-center justify-between transition-all relative"
      >
        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-500 pointer-events-none bg-emerald-50 p-1.5 rounded-lg">
           <Users size={16} />
        </div>
        <span className={selectedClient ? "text-slate-800 font-black" : "text-slate-400"}>
          {selectedClient ? selectedClient.name : (isRtl ? "ابحث عن زبون أو فلاح..." : "Rechercher un client...")}
        </span>
        <div className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400">
           <Search size={18} />
        </div>
      </div>
      
      {isOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div 
            className="w-full max-w-2xl bg-white rounded-[32px] shadow-2xl flex flex-col overflow-hidden"
            style={{ maxHeight: '85vh' }}
          >
            <div className="p-6 border-b border-slate-100 flex items-center gap-4 bg-slate-50/50">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                <Search size={24} strokeWidth={2.5} />
              </div>
              <input 
                ref={inputRef}
                type="text" 
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={isRtl ? "اكتب اسم الزبون أو رقم الهاتف..." : "Rechercher un client..."}
                className="w-full bg-transparent text-xl font-black text-slate-800 outline-none placeholder-slate-300"
              />
              <button 
                onClick={() => setIsOpen(false)}
                className="w-10 h-10 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center hover:bg-slate-300 transition-colors shrink-0"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 custom-scrollbar bg-slate-50">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div 
                  onClick={() => { onSelect(""); setIsOpen(false); setSearch(""); }}
                  className={`p-4 rounded-2xl cursor-pointer border-2 transition-all flex items-center gap-4 ${!selectedId ? "border-emerald-500 bg-emerald-50" : "border-slate-200 bg-white hover:border-emerald-300 hover:shadow-md"}`}
                >
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${!selectedId ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-400"}`}>
                    <User size={20} />
                  </div>
                  <div>
                    <h3 className={`font-black ${!selectedId ? "text-emerald-700" : "text-slate-700"}`}>
                      {isRtl ? "بدون زبون" : "Aucun client"}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">{isRtl ? "إلغاء الربط بزبون" : "Détacher le client"}</p>
                  </div>
                </div>

                {filteredClients.map(c => (
                  <div 
                    key={c.id}
                    onClick={() => { onSelect(c.id); setIsOpen(false); setSearch(""); }}
                    className={`p-4 rounded-2xl cursor-pointer border-2 transition-all flex items-center gap-4 ${selectedId === c.id ? "border-emerald-500 bg-emerald-50" : "border-slate-200 bg-white hover:border-emerald-300 hover:shadow-md"}`}
                  >
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-lg ${selectedId === c.id ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-600"}`}>
                      {c.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className={`font-black truncate ${selectedId === c.id ? "text-emerald-700" : "text-slate-800"}`}>
                        {c.name}
                      </h3>
                      {c.phone && <p className="text-xs text-slate-500 mt-0.5 font-mono">{c.phone}</p>}
                    </div>
                  </div>
                ))}
              </div>

              {filteredClients.length === 0 && search && (
                <div className="py-12 flex flex-col items-center justify-center text-slate-400">
                  <UserX size={48} className="mb-4 opacity-50" />
                  <p className="text-lg font-bold">{isRtl ? "لم نتمكن من العثور على" : "Aucun résultat pour"} "{search}"</p>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

function CartItemPriceInput({
  itemId,
  price,
  isRtl,
  onUpdatePrice,
}: {
  itemId: string;
  price: number;
  isRtl: boolean;
  onUpdatePrice: (id: string, newPrice: number) => void;
}) {
  const [localVal, setLocalVal] = useState<string>(() =>
    price === 0 ? '' : String(price)
  );

  useEffect(() => {
    const numLocal = parseFloat(localVal);
    if (price === 0 && localVal !== '' && numLocal !== 0) {
      setLocalVal('');
    } else if (price !== 0 && (isNaN(numLocal) || numLocal !== price)) {
      setLocalVal(String(price));
    }
  }, [price]);

  return (
    <input
      type="text"
      inputMode="decimal"
      value={localVal}
      onChange={(e) => {
        const val = e.target.value.replace(',', '.');
        if (/^\d*\.?\d*$/.test(val)) {
          setLocalVal(val);
          const parsed = parseFloat(val);
          if (!isNaN(parsed) && parsed >= 0) {
            onUpdatePrice(itemId, parsed);
          } else if (val === '' || val === '.') {
            onUpdatePrice(itemId, 0);
          }
        }
      }}
      onBlur={() => {
        const parsed = parseFloat(localVal);
        if (isNaN(parsed) || parsed < 0) {
          setLocalVal('');
          onUpdatePrice(itemId, 0);
        } else {
          setLocalVal(parsed === 0 ? '' : String(parsed));
          onUpdatePrice(itemId, parsed);
        }
      }}
      className="w-24 h-7 px-2 border-b-2 border-emerald-200 text-sm font-black text-emerald-700 outline-none focus:border-emerald-500 bg-transparent transition-colors text-center"
      dir="ltr"
      title={isRtl ? "تغيير ثمن البيع" : "Modifier le prix"}
    />
  );
}

function CartItemQuantityInput({
  itemId,
  quantity,
  onUpdateQuantity,
  onRemoveItem,
}: {
  itemId: string;
  quantity: number;
  onUpdateQuantity: (id: string, newQty: number) => void;
  onRemoveItem: (id: string) => void;
}) {
  const [localVal, setLocalVal] = useState<string>(() =>
    quantity === 0 ? '' : String(quantity)
  );

  useEffect(() => {
    const numLocal = parseFloat(localVal);
    if (quantity === 0 && localVal !== '' && numLocal !== 0) {
      setLocalVal('');
    } else if (quantity !== 0 && (isNaN(numLocal) || numLocal !== quantity)) {
      setLocalVal(String(quantity));
    }
  }, [quantity]);

  return (
    <input
      type="text"
      inputMode="decimal"
      value={localVal}
      onChange={(e) => {
        const val = e.target.value.replace(',', '.');
        if (/^\d*\.?\d*$/.test(val)) {
          setLocalVal(val);
          const parsed = parseFloat(val);
          if (!isNaN(parsed) && parsed >= 0) {
            onUpdateQuantity(itemId, parsed);
          } else if (val === '' || val === '.') {
            onUpdateQuantity(itemId, 0);
          }
        }
      }}
      onBlur={() => {
        const parsed = parseFloat(localVal);
        if (isNaN(parsed) || parsed <= 0) {
          onRemoveItem(itemId);
        } else {
          setLocalVal(String(parsed));
          onUpdateQuantity(itemId, parsed);
        }
      }}
      className="text-[11px] font-black text-slate-800 w-[48px] text-center bg-transparent outline-none border-none p-0 focus:ring-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
    />
  );
}

export function POSView({
  appData,
  setAppData,
  t,
  isRtl,
  currentUser,
  language,
  initialConfig,
  clearInitialConfig,
  headerActions,
}: {
  appData: AppData;
  setAppData: any;
  t: any;
  isRtl: boolean;
  currentUser?: any;
  language?: string;
  initialConfig?: { selectedClientId: string; isReturnMode: boolean } | null;
  clearInitialConfig?: () => void;
  headerActions?: React.ReactNode;
}) {
  const [barcode, setBarcode] = useState("");
  const [cart, setCart] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(t("all") || "الكل");
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<
    "cash" | "wallet" | "credit"
  >("cash");
  const [isReturnMode, setIsReturnMode] = useState(false);
  const [creditPaidAmount, setCreditPaidAmount] = useState("");
  const [discount, setDiscount] = useState(0);
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [tempDiscountValue, setTempDiscountValue] = useState("");
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [printingCart, setPrintingCart] = useState<Sale | null>(null);
  const [printingInvoice, setPrintingInvoice] = useState<Sale | null>(null);

  const [heldCarts, setHeldCarts] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('gamra_held_carts');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [showHeldCartsModal, setShowHeldCartsModal] = useState(false);

  // States for linking client/customer to checkout and quick-add customer modal
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [showClientSection, setShowClientSection] = useState<boolean>(false);
  const [walkInClientName, setWalkInClientName] = useState("");
  const [showQuickAddClientModal, setShowQuickAddClientModal] = useState(false);
  const [quickClient, setQuickClient] = useState({
    name: "",
    phone: "",
    address: "",
    dueDate: "",
  });

  useEffect(() => {
    if (initialConfig) {
      if (initialConfig.selectedClientId !== undefined) {
        setSelectedClientId(initialConfig.selectedClientId);
      }
      if (initialConfig.isReturnMode !== undefined) {
        setIsReturnMode(initialConfig.isReturnMode);
        if (initialConfig.isReturnMode && initialConfig.selectedClientId) {
          setPaymentMethod("credit");
        }
      }
      clearInitialConfig?.();
    }
  }, [initialConfig, clearInitialConfig]);

  const handleHoldCart = () => {
    if (cart.length === 0) return;
    const newHeldCart = {
      id: Date.now().toString(),
      time: new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' }),
      cart,
      discount,
      selectedClientId,
      isReturnMode,
      paymentMethod,
      total: finalTotal
    };
    const updated = [newHeldCart, ...heldCarts];
    setHeldCarts(updated);
    localStorage.setItem('gamra_held_carts', JSON.stringify(updated));
    
    setCart([]);
    setDiscount(0);
    setSelectedClientId("");
    setIsReturnMode(false);
    toast.success(isRtl ? "تم وضع السلة في الانتظار" : "Panier mis en attente");
  };

  const handleResumeCart = (id: string) => {
    const held = heldCarts.find(c => c.id === id);
    if (!held) return;
    
    setCart(held.cart);
    setDiscount(held.discount || 0);
    setSelectedClientId(held.selectedClientId || "");
    setIsReturnMode(held.isReturnMode || false);
    if (held.paymentMethod) setPaymentMethod(held.paymentMethod);
    
    const updated = heldCarts.filter(c => c.id !== id);
    setHeldCarts(updated);
    localStorage.setItem('gamra_held_carts', JSON.stringify(updated));
    setShowHeldCartsModal(false);
    toast.success(isRtl ? "تم استرجاع السلة" : "Panier récupéré");
  };

  const handleDeleteHeldCart = (id: string) => {
    const updated = heldCarts.filter(c => c.id !== id);
    setHeldCarts(updated);
    localStorage.setItem('gamra_held_carts', JSON.stringify(updated));
  };

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      
      if (existing) {
        return prev.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const removeFromCart = (id: string) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const updateQuantity = (id: string, delta: number) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === id);
      if (!existing) return prev;
      
      const newQty = Math.max(0, existing.quantity + delta);
      
      return prev.map((item) => {
        if (item.id === id) {
          return { ...item, quantity: newQty };
        }
        return item;
      });
    });
  };

  const setExactQuantity = (id: string, newQty: number) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === id);
      if (!existing) return prev;
      
      return prev.map((item) => {
        if (item.id === id) {
          return { ...item, quantity: newQty };
        }
        return item;
      });
    });
  };

  const setExactPrice = (id: string, newPrice: number) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === id);
      if (!existing) return prev;
      
      return prev.map((item) => {
        if (item.id === id) {
          return { ...item, price: newPrice };
        }
        return item;
      });
    });
  };

  const handleBarcodeSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const product = appData.products.find((p) => p.barcode === barcode);
    if (product) {
      addToCart(product);
      setBarcode("");
    }
  };

  const rawTotal = Math.round(cart.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100) / 100;
  const total = isReturnMode ? -rawTotal : rawTotal;
  const finalTotal = isReturnMode ? -Math.round(Math.max(0, rawTotal - discount) * 100) / 100 : Math.round(Math.max(0, rawTotal - discount) * 100) / 100;

  const lossItems = useMemo(() => {
    if (isReturnMode) return [];
    return cart.filter(item => {
      const cost = Number(item.costPrice) || 0;
      const price = Number(item.price) || 0;
      return cost > 0 && price < cost;
    });
  }, [cart, isReturnMode]);

  const [lossConfirmModal, setLossConfirmModal] = useState<{
    isOpen: boolean;
    skipInvoice: boolean;
  }>({ isOpen: false, skipInvoice: false });

  const handlePay = (skipInvoice: boolean = false) => {
    if (cart.length === 0) return;
    if (paymentMethod === "credit" && !selectedClientId) return;

    if (lossItems.length > 0 && !lossConfirmModal.isOpen) {
      setLossConfirmModal({ isOpen: true, skipInvoice });
      return;
    }

    executePayment(skipInvoice);
  };

  const executePayment = (skipInvoice: boolean = false) => {
    if (cart.length === 0) return;
    if (paymentMethod === "credit" && !selectedClientId) return;
    setIsProcessing(true);

    setTimeout(() => {
      let finalSaleId = "";
      if (skipInvoice) {
         const rSales = appData.sales?.filter((s: any) => s.id.startsWith("R")) || [];
         const nextR = rSales.length + 1;
         finalSaleId = "R" + String(nextR).padStart(2, '0');
      } else {
         const regSales = appData.sales?.filter((s: any) => !s.id.startsWith("R") && !s.id.startsWith("DRAFT-")) || [];
         const nextReg = regSales.length > 0 ? Math.max(...regSales.map((s: any) => parseInt(s.id) || 0)) + 1 : ((appData.sales?.length || 0) + 1);
         finalSaleId = String(nextReg).padStart(6, '0');
      }

      const clientNameStr = selectedClientId
        ? appData.clients?.find((c: any) => c.id === selectedClientId)?.name || ''
        : walkInClientName || '';
      const sale: Sale = {
        id: finalSaleId,
        total,
        discount,
        finalTotal,
        paymentMethod,
        type: isReturnMode ? 'return' : 'sale',
        paidAmount: paymentMethod === 'credit' ? (parseFloat(creditPaidAmount) || undefined) : undefined,
        clientId: selectedClientId || undefined,
        clientName: clientNameStr || undefined,
        employeeName: currentUser?.username || 'admin',
        walkInClientName: walkInClientName || undefined,
        items: cart.map((item) => ({
          productId: item.id,
          name: item.name,
          qty: item.quantity,
          price: item.price,
          costPrice: item.costPrice || 0,
          supplier: item.supplier || undefined,
        })),
        date: new Date().toISOString(),
        userId: currentUser?.id || "admin",
      };

      setAppData((prev: AppData) => {
        const updatedProducts = prev.products.map((p) => {
          const cartItem = cart.find((item) => item.id === p.id);
          if (cartItem) {
            const qtyChange = isReturnMode ? cartItem.quantity : -cartItem.quantity;
            const newQty = p.qty + qtyChange;
            const minQty = p.minQty || 5;
            
            if (!isReturnMode && newQty <= minQty && p.qty > minQty) {
              setTimeout(() => {
                toast.error(isRtl ? `تنبيه: المخزون ديال "${p.name}" قرب يسالي! (${newQty} بقاو)` : `Alert: Low stock for "${p.name}"! (${newQty} left)`);
              }, 100);
            }

            const newHistoryRecord = {
              id: Math.random().toString(36).substr(2, 9),
              date: new Date().toISOString(),
              qtyChange,
              reason: isReturnMode ? 'return' : 'sale' as any,
              employeeName: currentUser?.username || 'admin',
              clientName: selectedClientId ? prev.clients.find((c: any) => c.id === selectedClientId)?.name : undefined,
              saleId: sale.id
            };
            return { 
              ...p, 
              qty: newQty,
              history: [newHistoryRecord, ...(p.history || [])]
            };
          }
          return p;
        });

        let updatedClients = prev.clients;
        if (paymentMethod === "credit" && selectedClientId) {
          const parsedPaidAmount = parseFloat(creditPaidAmount) || 0;
          const debtAmount = finalTotal - parsedPaidAmount;
          updatedClients = prev.clients.map((c) => {
            if (c.id === selectedClientId) {
              const currentDebt = Number(c.debt) || 0;
              const newHistory = [
                {
                  id: Math.random().toString(36).substr(2, 9),
                  amount: -debtAmount,
                  date: new Date().toISOString(),
                  method: isReturnMode ? (isRtl ? "إرجاع سلعة" : "Return Item") : (isRtl ? "شراء بالكريدي" : "Credit Purchase"),
                },
                ...(c.paymentHistory || []),
              ];
              if (parsedPaidAmount > 0 && !isReturnMode) {
                newHistory.unshift({
                  id: Math.random().toString(36).substr(2, 9),
                  amount: parsedPaidAmount,
                  date: new Date().toISOString(),
                  method: isRtl ? "تسبيق" : "Avance",
                });
              }
              return {
                ...c,
                debt: currentDebt + debtAmount,
                paymentHistory: newHistory,
              };
            }
            return c;
          });
        }

        return {
          ...prev,
          sales: [sale, ...prev.sales],
          products: updatedProducts,
          clients: updatedClients,
        };
      });

      setLastSale(sale);
      storage.logActivity(
        'SALE',
        'create',
        isRtl ? `عملية ${isReturnMode ? 'إرجاع' : 'بيع'} بقيمة ${finalTotal} درهم` : `${isReturnMode ? 'Return' : 'Sale'} transaction of ${finalTotal} DH`,
        currentUser?.id || 'admin',
        currentUser?.username || 'admin'
      );
      setCart([]);
      setDiscount(0);
      setSelectedClientId("");
      setIsReturnMode(false);
      setCreditPaidAmount("");
      if (!skipInvoice) {
        setIsInvoiceModalOpen(true);
      } else {
        toast.success(isRtl ? 'تم البيع بنجاح' : 'Vente effectuée avec succès');
      }
      setIsProcessing(false);
    }, 500);
  };

  const handlePrint = () => {
    if (!lastSale) return;
    setPrintingInvoice(lastSale);
    setTimeout(() => {
      window.focus();
      window.print();
      setTimeout(() => {
        setPrintingInvoice((prev) => (prev?.id === lastSale.id ? null : prev));
      }, 15000);
    }, 500);
  };

  const handlePrintCart = () => {
    if (cart.length === 0) return;
    const draftSale: Sale = {
      id: "DRAFT-" + Math.random().toString(36).substr(2, 4),
      total,
      discount,
      finalTotal,
      paymentMethod,
      items: cart,
      date: new Date().toISOString(),
      userId: "admin",
    };
    setPrintingCart(draftSale);
    setTimeout(() => {
      window.focus();
      window.print();
      setTimeout(() => {
        setPrintingCart((prev) => (prev?.id === draftSale.id ? null : prev));
      }, 15000);
    }, 500);
  };

  const filteredProducts = useMemo(() => {
    let result = appData.products.filter((p) => {
      const nameToSearch = p.name ? p.name.toLowerCase() : "";
      const barcodeToSearch = p.barcode ? p.barcode : "";
      const matchesSearch =
        nameToSearch.includes(barcode.toLowerCase()) ||
        barcodeToSearch.includes(barcode);
      if (
        selectedCategory === "الكل" ||
        selectedCategory === "All" ||
        selectedCategory === "Tous"
      )
        return matchesSearch;

      const categoryObj = appData.categories.find(c => c.name === selectedCategory);
      if (!categoryObj) return false;
      
      return matchesSearch && p.category === categoryObj.id;
    });
    
    // Sort by quantity descending
    result.sort((a, b) => b.qty - a.qty);
    return result;
  }, [appData.products, barcode, selectedCategory, appData.categories]);

  const categories = [
    appData.settings.language === "ar"
      ? "الكل"
      : appData.settings.language === "fr"
        ? "Tous"
        : "All",
    ...appData.categories.map((c) => c.name),
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="flex flex-col lg:flex-row gap-4 flex-1 h-full min-h-0"
    >
      {/* Hidden Printable Invoice */}
      {(printingCart || printingInvoice) &&
        createPortal(
          <div className="printable-only">
            <PrintableInvoice
              sale={(printingCart || printingInvoice)!}
              t={t}
              isRtl={isRtl}
              clients={appData.clients}
              settings={appData.settings}
              salesList={appData.sales}
            />
          </div>,
          document.body,
        )}

      {/* Invoice Modal */}
      <AnimatePresence>
        {isInvoiceModalOpen && lastSale && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-4xl max-h-[90vh] rounded-[32px] bg-slate-100 shadow-2xl flex flex-col overflow-hidden border border-slate-200"
            >
              <div className="p-6 border-b border-slate-200 flex justify-between items-center bg-white shrink-0">
                <div className={`flex items-center gap-3 ${isRtl ? "flex-row" : "flex-row-reverse justify-end"}`}>
                  <span className="h-3 w-3 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_10px_rgba(16,185,129,0.5)]" />
                  <h3 className="text-xl font-black text-slate-800 tracking-tight italic">
                    {lastSale.type === 'return' 
                      ? (isRtl ? "تمت عملية الإرجاع بنجاح" : "Return Confirmed Successfully")
                      : (isRtl ? "تمت عملية البيع بنجاح" : "Order Confirmed Successfully")}
                  </h3>
                </div>
                <button
                  onClick={() => setIsInvoiceModalOpen(false)}
                  className="rounded-xl bg-slate-100 p-2.5 text-slate-500 hover:bg-rose-100 hover:text-rose-600 transition-colors"
                >
                  <X size={20} strokeWidth={3} />
                </button>
              </div>

              <div className="p-6 overflow-y-auto custom-scrollbar flex-1 flex justify-center bg-slate-100 items-start">
                <div className="w-full max-w-full shadow-lg bg-white overflow-hidden rounded-xl border border-slate-200 h-fit" style={{ minHeight: '400px' }}>
                  <PrintableInvoice
                    sale={lastSale}
                    t={t}
                    isRtl={isRtl}
                    clients={appData.clients}
                    settings={appData.settings}
                    salesList={appData.sales}
                  />
                </div>
              </div>

              <div className="p-6 bg-white border-t border-slate-200 shrink-0 flex flex-col sm:flex-row items-center gap-4 justify-between">
                <button
                  onClick={() => setIsInvoiceModalOpen(false)}
                  className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-slate-100 text-slate-600 font-black text-xs uppercase tracking-widest hover:bg-slate-200 transition-all cursor-pointer"
                >
                  {isRtl ? "بدء جلسة جديدة" : "New Session"}
                </button>
                <button
                  onClick={handlePrint}
                  className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-primary text-white font-black text-xs uppercase tracking-widest hover:brightness-110 shadow-lg shadow-primary/30 transition-all flex items-center justify-center gap-3 cursor-pointer"
                >
                  <Printer size={18} />
                  {isRtl ? "طباعة الفاتورة الآن" : "Print Invoice Now"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Pre-Validation Loss Alert Modal */}
      <AnimatePresence>
        {lossConfirmModal.isOpen && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="w-full max-w-xl rounded-[36px] bg-white shadow-2xl flex flex-col overflow-hidden border-2 border-rose-500"
            >
              {/* Header */}
              <div className="p-6 bg-rose-600 text-white flex items-center gap-4 justify-between shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 shadow-inner">
                    <AlertCircle size={28} strokeWidth={2.5} />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-rose-200 block">
                      {isRtl ? "تحذير قبل تأكيد الفاتورة أو البيع" : "AVERTISSEMENT AVANT VALIDATION"}
                    </span>
                    <h3 className="text-xl font-black tracking-tight italic">
                      {isRtl ? "⚠️ تنبيه: البيع بخسارة ⚠️" : "⚠️ ALERTE: VENTE À PERTE ⚠️"}
                    </h3>
                  </div>
                </div>
                <button
                  onClick={() => setLossConfirmModal({ isOpen: false, skipInvoice: false })}
                  className="rounded-xl bg-white/10 p-2 text-white hover:bg-white/20 transition-colors cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Body */}
              <div className="p-6 overflow-y-auto max-h-[50vh] custom-scrollbar bg-slate-50/70 space-y-4">
                <p className="text-sm font-black text-slate-800 leading-relaxed bg-rose-50 p-4 rounded-2xl border border-rose-200/80 text-rose-950">
                  {isRtl
                    ? "لقد قمت بتحديد ثمن بيع أقل من ثمن الشراء (التكلفة) للمنتجات التالية. هل أنت متأكد أنك تريد إتمام العملية (تأكيد الفاتورة أو بيع سريع) وتحمل الخسارة؟"
                    : "Vous avez fixé des prix de vente inférieurs au prix d'achat d'origine pour les articles suivants. Êtes-vous sûr de vouloir continuer et valider l'opération (Facture / Vente rapide) malgré la perte ?"}
                </p>

                <div className="space-y-2.5">
                  <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider block px-1">
                    {isRtl ? "المنتجات المباعة بأقل من ثمن الشراء:" : "ARTICLES VENDUS À PERTE :"}
                  </span>
                  <div className="space-y-2">
                    {lossItems.map((item) => {
                      const cost = Number(item.costPrice) || 0;
                      const price = Number(item.price) || 0;
                      const unitLoss = cost - price;
                      const totalLoss = unitLoss * item.quantity;
                      return (
                        <div
                          key={item.id}
                          className="p-4 rounded-2xl bg-white border border-rose-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <h4 className="text-sm font-black text-slate-900 uppercase truncate">
                              {item.name}
                            </h4>
                            <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-500 mt-1">
                              <span dir="ltr">
                                {isRtl ? "ثمن الشراء: " : "Achat: "}
                                <strong className="text-slate-800">{formatNumber(cost)} DH</strong>
                              </span>
                              <span>•</span>
                              <span dir="ltr">
                                {isRtl ? "ثمن البيع: " : "Vente: "}
                                <strong className="text-rose-600">{formatNumber(price)} DH</strong>
                              </span>
                              <span>•</span>
                              <span>
                                {isRtl ? "الكمية: " : "Qté: "}
                                <strong>{item.quantity}</strong>
                              </span>
                            </div>
                          </div>
                          <div className="text-right sm:text-left shrink-0 bg-rose-50 px-3.5 py-2 rounded-xl border border-rose-100">
                            <span className="text-[10px] font-black text-rose-500 uppercase block">
                              {isRtl ? "الخسارة في هذا المنتج" : "Perte totale"}
                            </span>
                            <span className="text-base font-black text-rose-600" dir="ltr">
                              -{formatNumber(totalLoss)} DH
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Total Loss Box */}
                <div className="p-4 rounded-2xl bg-rose-600 text-white flex items-center justify-between shadow-md">
                  <span className="text-xs font-black uppercase tracking-wider">
                    {isRtl ? "إجمالي الخسارة في هذه الفاتورة:" : "PERTE TOTALE DE L'OPÉRATION :"}
                  </span>
                  <span className="text-xl font-black" dir="ltr">
                    -{formatNumber(lossItems.reduce((acc, it) => acc + ((Number(it.costPrice) - Number(it.price)) * it.quantity), 0))} DH
                  </span>
                </div>
              </div>

              {/* Footer Buttons */}
              <div className="p-6 bg-white border-t border-slate-200 flex flex-col sm:flex-row gap-3 justify-between">
                <button
                  onClick={() => setLossConfirmModal({ isOpen: false, skipInvoice: false })}
                  className="flex-1 px-6 py-4 rounded-2xl bg-slate-100 text-slate-700 font-black text-xs uppercase tracking-wider hover:bg-slate-200 transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <X size={16} strokeWidth={3} />
                  {isRtl ? "إلغاء وتصحيح السعر" : "ANNULER ET CORRIGER LE PRIX"}
                </button>
                <button
                  onClick={() => {
                    const skip = lossConfirmModal.skipInvoice;
                    setLossConfirmModal({ isOpen: false, skipInvoice: false });
                    executePayment(skip);
                  }}
                  className="flex-1 px-6 py-4 rounded-2xl bg-rose-600 text-white font-black text-xs uppercase tracking-wider hover:bg-rose-700 shadow-lg shadow-rose-600/30 transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <CheckCircle size={16} strokeWidth={3} />
                  {isRtl ? "نعم، إتمام البيع رغم الخسارة" : "OUI, VALIDER MALGRÉ LA PERTE"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 1. Categories Sidebar (Full Height Left) */}
      <div className="hidden lg:flex w-64 bg-white rounded-[32px] flex-col overflow-hidden shadow-sm shrink-0">
        <div className="p-6 flex items-center gap-3">
          <Boxes size={20} className="text-[#5b45ff]" />
          <span className="text-xs font-black uppercase tracking-widest text-slate-700">
            {appData.settings.language === 'fr' ? 'CATÉGORIES' : isRtl ? 'الفئات' : 'CATEGORIES'}
          </span>
        </div>
        <div className="flex-1 overflow-y-auto custom-scrollbar p-3 pt-0 flex flex-col gap-1">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`flex items-center justify-between w-full px-5 py-3.5 rounded-[18px] text-[11px] font-black uppercase tracking-widest transition-all text-left ${
                selectedCategory === cat
                  ? "bg-[#5b45ff] text-white shadow-md shadow-[#5b45ff]/20"
                  : "bg-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-700"
              }`}
            >
              <span className="line-clamp-2 leading-relaxed">{cat}</span>
              {selectedCategory === cat && <ChevronRight size={16} strokeWidth={3} className={`shrink-0 ${isRtl ? "rotate-180" : ""}`} />}
            </button>
          ))}
        </div>
      </div>

      {/* 2. Main Terminal Area (Middle) */}
      <div className="flex-1 flex flex-col gap-6 min-h-0">
        {/* Navigation & Search Bar */}
        <div className="bg-white rounded-[32px] p-2 flex flex-col gap-2 shadow-sm shrink-0">
          <div className={`flex items-center gap-4 px-2 pt-2 ${isRtl ? 'flex-row' : 'flex-row-reverse'}`}>
            {headerActions && (
              <div className="shrink-0 z-50">
                {headerActions}
              </div>
            )}
            <form
              onSubmit={handleBarcodeSearch}
              className="flex-1 relative group"
            >
              <div
                className={`absolute ${isRtl ? "right-5" : "left-5"} top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors`}
              >
                <Search size={18} strokeWidth={3} />
              </div>
              <input
                type="text"
                placeholder={
                  isRtl ? "البحث أو مسح الرمز..." : "Rechercher ou scanner..."
                }
                className={`w-full rounded-[24px] bg-slate-50/50 border border-slate-100 py-3.5 ${isRtl ? "pr-14 pl-6" : "pl-14 pr-6"} text-sm font-black outline-none focus:ring-2 focus:ring-primary/10 transition-all placeholder-slate-400 text-slate-800`}
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                autoFocus
              />
            </form>
          </div>
          
          <div className="px-5 pb-3 flex items-center justify-between">
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-3 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                <span>{isRtl ? "سعر البيع:" : "PRIX DE VENTE:"}</span>
                <span className="bg-slate-50 px-4 py-2 rounded-xl text-slate-600">min - max</span>
              </div>
              <div className="flex items-center gap-3 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                <span>{isRtl ? "حالة المخزون:" : "ÉTAT DU STOCK:"}</span>
                <span className="bg-slate-50 px-4 py-2 rounded-xl text-slate-700 flex items-center gap-2">All <ChevronRight size={12} className="rotate-90" /></span>
              </div>
            </div>
            <button className="text-[9px] font-black text-slate-400 uppercase tracking-widest hover:text-slate-600 transition-colors">
              × RESET
            </button>
          </div>
        </div>

        {/* Categories Horizontal (Mobile Only) */}
        <div className="lg:hidden flex overflow-x-auto pb-2 scrollbar-none gap-2 px-1 shrink-0">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`flex-shrink-0 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                selectedCategory === cat
                  ? "bg-[#5b45ff] text-white shadow-md shadow-[#5b45ff]/30 border-2 border-[#5b45ff]"
                  : "bg-white border-2 border-slate-200 text-slate-600 hover:border-slate-300"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

          {/* Product Selection Grid */}
          <div className="flex-1 overflow-y-auto pr-2 grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-4 pb-8 custom-scrollbar content-start">
          {filteredProducts.slice(0, 100).map((p) => {
            const cartItemQty = cart.find(item => item.id === p.id)?.quantity || 0;
            const liveQty = isReturnMode ? p.qty + cartItemQty : p.qty - cartItemQty;
            
            return (
            <motion.button
              key={p.id}
              whileHover={{ scale: 1.02, y: -4 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => addToCart(p)}
              className="group flex flex-col text-left rounded-[24px] bg-white border border-slate-200 p-5 transition-all hover:border-primary/40 hover:shadow-xl hover:shadow-primary/10 active:bg-primary/5 shadow-sm relative min-h-[160px]"
            >
              {/* Top Row: Category and Status Dot */}
              <div className="flex items-start justify-between w-full mb-3">
                <span className="text-xs font-black uppercase tracking-widest text-slate-400 line-clamp-1 pr-2">
                  {appData.categories.find(c => c.id === p.category)?.name || (isRtl ? "منتج" : "ARTICLE")}
                </span>
                <div 
                  className={`h-2.5 w-2.5 rounded-full shrink-0 shadow-sm ${liveQty <= 0 ? 'bg-red-500 shadow-red-500/50' : liveQty < 5 ? 'bg-orange-500 shadow-orange-500/50' : 'bg-emerald-500 shadow-emerald-500/50'}`} 
                  title={liveQty <= 0 ? "Rupture de stock" : liveQty < 5 ? "Stock faible" : "En stock"}
                />
              </div>
              
              {/* Product Name */}
              <div className="mb-auto">
                <h3 className="line-clamp-2 text-lg font-black text-slate-800 uppercase leading-snug tracking-tight w-full break-words">
                  {p.name}
                </h3>
                {p.supplier && (
                  <span className="text-xs text-slate-500 font-bold block mt-1 italic">
                    ({p.supplier})
                  </span>
                )}
              </div>
              
              {/* Bottom Row: Price and Stock */}
              <div className="flex items-end justify-between w-full mt-4">
                <div className="flex items-baseline gap-1" dir="ltr">
                  <span className="text-3xl font-black text-slate-900 tracking-tight">
                    {p.price.toLocaleString('fr-FR')}
                  </span>
                  <span className="text-sm font-bold text-slate-500 ml-0.5" dir="ltr">DH</span>
                </div>
                
                <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg ${liveQty <= 0 ? 'bg-red-50 text-red-600 border border-red-100' : liveQty < 5 ? 'bg-orange-50 text-orange-600 border border-orange-100' : 'bg-slate-50 text-slate-500 border border-slate-100'}`}>
                  <Package size={16} strokeWidth={3} />
                  <span className="text-sm font-black">{liveQty}</span>
                </div>
              </div>
            </motion.button>
          )})}
          {filteredProducts.length === 0 && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="col-span-full flex flex-col items-center justify-center py-24 bg-white/50 backdrop-blur-sm rounded-3xl border-2 border-dashed border-slate-200 mt-4"
            >
              <div className="w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mb-6 shadow-inner">
                <Search className="w-10 h-10 text-slate-400" />
              </div>
              <h3 className="text-2xl font-black text-slate-800 mb-2">
                {isRtl ? "لم يتم العثور على منتجات" : "No products found"}
              </h3>
              <p className="text-sm font-bold text-slate-500 uppercase tracking-widest text-center max-w-xs">
                {isRtl ? "جرب البحث باسم آخر أو بمسح رمز مختلف" : "Try searching with a different name or scan another barcode"}
              </p>
            </motion.div>
          )}
        </div>
      </div>

      {/* Ticket Sidebar */}
      <div className="w-full lg:w-[320px] shrink-0 flex flex-col h-full bg-white rounded-[32px] shadow-sm overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-200/60 bg-white">
          <div>
            <h3 className="text-[10px] font-black text-slate-400 tracking-[0.2em] uppercase">{isRtl ? "الفاتورة" : "TICKET"}</h3>
            <h2 className="text-xl font-black text-slate-900 uppercase tracking-widest mt-0.5">{t("cart")}</h2>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={handleHoldCart}
              disabled={cart.length === 0}
              className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center hover:bg-amber-100 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed border border-amber-200"
              title={isRtl ? "وضع في الانتظار" : "Mettre en attente"}
            >
              <Clock size={18} strokeWidth={2.5} />
            </button>
            <button 
              onClick={() => setShowHeldCartsModal(true)}
              className="w-10 h-10 rounded-xl bg-slate-50 text-slate-600 flex items-center justify-center hover:bg-slate-100 transition-colors cursor-pointer relative border border-slate-200"
              title={isRtl ? "الفواتير المعلقة" : "Paniers en attente"}
            >
              <History size={18} strokeWidth={2.5} />
              {heldCarts.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white text-[9px] w-4 h-4 flex items-center justify-center rounded-full font-bold">
                  {heldCarts.length}
                </span>
              )}
            </button>
            <button className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center hover:bg-emerald-200 transition-colors cursor-pointer border border-emerald-200">
               <ShoppingCart size={18} strokeWidth={2.5} />
            </button>
          </div>
        </div>

        {/* Scrollable Middle Area */}
        <div className="flex-1 flex flex-col overflow-y-auto custom-scrollbar bg-slate-50">
          <div className="sticky top-0 z-10 bg-slate-50 flex flex-col shrink-0 shadow-sm border-b border-slate-200/60">
          {isReturnMode && (
            <div className="bg-rose-500 text-white px-6 py-3.5 font-black text-xs flex items-center justify-between shadow-md border-b border-rose-600 animate-pulse">
              <span className="flex items-center gap-2">
                <AlertCircle size={16} strokeWidth={3} />
                {isRtl ? "وضع الإرجاع نشط" : "MODE RETOUR ACTIF"}
              </span>
              <button 
                onClick={() => setIsReturnMode(false)}
                className="text-white hover:text-rose-200 font-bold bg-rose-600/50 hover:bg-rose-600 px-2.5 py-1 rounded-lg text-[10px] uppercase border border-rose-400/20 cursor-pointer"
              >
                {isRtl ? "إلغاء" : "ANNULER"}
              </button>
            </div>
          )}
          
          {/* Payment Methods (Segmented control) */}
          <div className="bg-white px-6 py-5 border-b border-slate-200/60">
            <div className="flex p-1 bg-slate-50 border border-slate-200 rounded-full w-full mx-auto shadow-inner">
              {[
                { id: "cash", label: t("cash") },
                { id: "credit", label: t("credit") },
              ].map(method => (
                <button 
                  key={method.id}
                  onClick={() => setPaymentMethod(method.id as any)}
                  className={`flex-1 py-2.5 text-[10px] font-black uppercase tracking-wider rounded-full transition-all cursor-pointer ${paymentMethod === method.id ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-800'}`}
                >
                  {method.label}
                </button>
              ))}
            </div>
          </div>

          {/* Client Link Section */}
          <div className="px-6 py-3 border-b border-slate-200/60 bg-white">
            <button 
              onClick={() => setShowClientSection(!showClientSection)}
              className="w-full flex items-center justify-between text-[11px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Users size={16} />
                {isRtl ? "إضافة / ربط زبون" : "LIER / AJOUTER CLIENT"}
                {selectedClientId && <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse ml-2" />}
              </span>
              <ChevronDown size={16} className={`transition-transform duration-300 ${showClientSection ? 'rotate-180' : ''}`} />
            </button>
          </div>
          
          <AnimatePresence>
            {showClientSection && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden bg-white border-b border-slate-200/60"
              >
                <div className="px-6 py-4 pb-6 space-y-4 bg-slate-50/50">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.1em]">{isRtl ? "ربط زبون" : "LIEN CLIENT"}</label>
                    <button onClick={() => setShowQuickAddClientModal(true)} className="text-[10px] font-black text-emerald-600 flex items-center gap-1 uppercase hover:brightness-110 cursor-pointer">
                       <UserPlus size={12} strokeWidth={2.5} /> {isRtl ? "إضافة سريعة" : "AJOUT RAPIDE"}
                    </button>
                  </div>
                  
                  <ClientSearchableSelect 
                    clients={appData.clients} 
                    selectedId={selectedClientId} 
                    onSelect={setSelectedClientId} 
                    isRtl={isRtl} 
                  />
                  
                  <div className="relative">
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
                       <User size={16} />
                    </div>
                    <input 
                      type="text" 
                      placeholder={isRtl ? "زبون عابر" : "Client de passage"} 
                      value={walkInClientName}
                      onChange={(e) => setWalkInClientName(e.target.value)}
                      className="w-full h-11 pl-11 pr-4 border border-slate-200 rounded-xl text-sm font-bold focus:border-emerald-500 outline-none placeholder-slate-400 shadow-sm"
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>


          
          {/* Credit Checkouts that lack Customer Link */}
          {paymentMethod === "credit" && !selectedClientId && (
            <div className="m-6 p-4 rounded-2xl bg-red-50 border border-red-100 flex items-center gap-3 text-red-600 animate-pulse text-[10px] font-black uppercase tracking-wider">
              <AlertCircle size={16} strokeWidth={3} className="shrink-0" />
              <span>{isRtl ? "يرجى ربط زبون لتسجيل الكريدي!" : "Veuillez associer un client pour enregistrer le crédit !"}</span>
            </div>
          )}
          
          {/* Credit Paid Amount */}
          {paymentMethod === "credit" && selectedClientId && (
            <div className="px-6 py-6 pt-0 space-y-5 animate-in fade-in slide-in-from-top-4 duration-300 bg-white">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.1em] ml-1">{isRtl ? "التسبيق (مبلغ مدفوع مسبقاً)" : "Avance (Paid upfront)"}</label>
                <div className="relative">
                  <input type="number" min="0" step="0.01" value={creditPaidAmount} onChange={(e) => setCreditPaidAmount(e.target.value)} placeholder="0" className="w-full h-11 px-4 border border-slate-200 rounded-xl text-sm font-bold focus:border-emerald-500 outline-none placeholder-slate-400 shadow-sm" />
                  <div className={`absolute ${isRtl ? 'left-4' : 'right-4'} top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm`}>DH</div>
                </div>
              </div>
            </div>
          )}
          </div>

          {/* Ticket Items */}
          <div className="flex-1 flex flex-col p-6 space-y-4 bg-white mt-0">
            {cart.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-4 animate-in fade-in slide-in-from-left-4 duration-300 pb-4 border-b border-slate-100 last:border-0 last:pb-0"
              >
                  <div
                    className={`flex-1 min-w-0 ${isRtl ? "text-right" : "text-left"}`}
                  >
                    <h4 className="text-xs font-black text-slate-800 uppercase tracking-tight truncate leading-tight mb-1">
                      {item.name} {item.supplier && <span className="text-[10px] text-slate-400 font-black italic">({item.supplier})</span>}
                    </h4>
                    <div className="flex items-center gap-2 bg-emerald-50/50 px-2 py-1.5 rounded-xl border border-emerald-100">
                      <span className="text-xs font-black text-emerald-400">@</span>
                      <CartItemPriceInput
                        itemId={item.id}
                        price={item.price}
                        isRtl={isRtl}
                        onUpdatePrice={setExactPrice}
                      />
                      <span className="text-[10px] font-black text-emerald-400 uppercase">DH</span>
                    </div>
                    {Number(item.costPrice) > 0 && Number(item.price) < Number(item.costPrice) && !isReturnMode && (
                      <div className="flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-[10px] font-black w-fit animate-pulse shadow-sm">
                        <AlertCircle size={13} className="shrink-0" />
                        <span>
                          {isRtl ? `تنبيه: بيع بخسارة! (ثمن الشراء: ${formatNumber(Number(item.costPrice))} DH | خسارة: ${formatNumber(Number(item.costPrice) - Number(item.price))} DH/قطعة)` : `Alerte: Vente à perte! (Achat: ${formatNumber(Number(item.costPrice))} DH | Perte: ${formatNumber(Number(item.costPrice) - Number(item.price))} DH/u)`}
                        </span>
                      </div>
                    )}
                  </div>
                <div
                  className={`flex flex-col ${isRtl ? "items-end" : "items-start"} gap-2 text-right`}
                >
                  <p className="text-sm font-black text-slate-900 tracking-widest">
                    <span dir="ltr">{(item.price * item.quantity).toFixed(2)} DH</span>
                  </p>
                  <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-1">
                    <button
                      onClick={() => updateQuantity(item.id, -1)}
                      className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-slate-200 text-slate-600 transition-colors"
                    >
                      <Minus size={14} strokeWidth={4} />
                    </button>
                    <CartItemQuantityInput
                      itemId={item.id}
                      quantity={item.quantity}
                      onUpdateQuantity={setExactQuantity}
                      onRemoveItem={removeFromCart}
                    />
                    <button
                      onClick={() => updateQuantity(item.id, 1)}
                      className="h-7 w-7 flex items-center justify-center rounded-lg bg-emerald-600 text-white shadow-lg shadow-emerald-600/20 hover:brightness-110"
                    >
                      <Plus size={14} strokeWidth={4} />
                    </button>
                    <button
                      onClick={() => removeFromCart(item.id)}
                      className="h-7 w-7 flex items-center justify-center rounded-lg bg-red-50 text-red-500 hover:bg-red-100 ml-1 transition-colors"
                    >
                      <Trash2 size={12} strokeWidth={3} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {cart.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-slate-300 text-center py-12">
                <ShoppingBag
                  size={60}
                  strokeWidth={1}
                  className="mb-4 opacity-40 text-slate-400 animate-pulse"
                />
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">
                  {isRtl ? "السلة فارغة" : "Cart is Empty"}
                </p>
              </div>
            )}
          </div>

        </div>

        {/* Totals & Footer */}
        <div className="p-6 bg-slate-50 border-t border-slate-200/60 mt-auto shadow-[0_-4px_10px_rgba(0,0,0,0.02)]">
          {lossItems.length > 0 && (
            <div className="mb-4 p-3.5 rounded-2xl bg-rose-600 text-white border border-rose-700 shadow-lg shadow-rose-500/25 flex items-center justify-between animate-pulse">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0 text-base">
                  ⚠️
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-black uppercase tracking-tight truncate">
                    {isRtl ? `تنبيه هام: (${lossItems.length}) منتج يتم بيعه بخسارة` : `Alerte: (${lossItems.length}) article(s) vendu(s) à perte`}
                  </h4>
                  <p className="text-[10px] font-bold text-rose-100 truncate">
                    {isRtl ? "ثمن البيع الحالي أقل من ثمن الشراء في السلة" : "Le prix de vente est inférieur au prix d'achat"}
                  </p>
                </div>
              </div>
              <span className="text-xs font-black bg-white text-rose-600 px-2.5 py-1 rounded-lg shrink-0 ml-2 shadow-sm" dir="ltr">
                -{formatNumber(lossItems.reduce((acc, it) => acc + ((Number(it.costPrice) - Number(it.price)) * it.quantity), 0))} DH
              </span>
            </div>
          )}
          <div className="space-y-3 mb-6">
            <div className="flex justify-between items-center text-[11px] font-black text-slate-500 uppercase tracking-widest">
              <span>{t("subtotal")}</span>
              <span className="text-slate-900 font-extrabold text-sm">{total.toFixed(2)}</span>
            </div>
            <div 
              onClick={() => {
                setTempDiscountValue(discount.toString());
                setShowDiscountModal(true);
              }}
              className="flex justify-between items-center text-[11px] font-black text-slate-500 uppercase tracking-widest cursor-pointer hover:bg-slate-200/50 p-2 -mx-2 rounded-lg transition-colors"
              title={isRtl ? "اضغط لتعديل التخفيض" : "Cliquez pour modifier la remise"}
            >
              <span className="text-slate-500">{t("discount")}</span>
              <span className="text-red-500 font-extrabold text-sm">{discount > 0 ? `-${discount.toFixed(2)}` : '0'}</span>
            </div>
          </div>
          
          <div className="flex justify-between items-end mb-6 pt-4 border-t border-slate-200/60">
            <div className="text-[52px] leading-[44px] tracking-tighter font-black text-slate-900">
              {finalTotal.toFixed(2)}
            </div>
            <div className="text-sm font-black text-slate-500 pb-1">{t("mad")}</div>
          </div>

          <div className="flex gap-2">
            <button 
              onClick={() => setCart([])} 
              className="px-4 py-4 rounded-xl border border-slate-300 text-slate-600 font-black text-[11px] uppercase tracking-[0.1em] hover:bg-slate-200 hover:border-slate-400 transition-colors cursor-pointer"
              title={isRtl ? "إفراغ السلة" : "Vider le panier"}
            >
              <Trash2 size={18} strokeWidth={2.5} />
            </button>
            <button 
              onClick={() => handlePay(true)}
              disabled={cart.length === 0 || isProcessing || (paymentMethod === "credit" && !selectedClientId)}
              className={`flex-1 py-4 rounded-xl font-black text-[11px] uppercase tracking-[0.1em] transition-all flex items-center justify-center gap-2 cursor-pointer ${
                cart.length === 0 || isProcessing || (paymentMethod === "credit" && !selectedClientId) 
                ? 'bg-slate-300 text-slate-50 cursor-not-allowed shadow-none' 
                : 'bg-emerald-600 text-white hover:bg-emerald-700 hover:shadow-lg'
              }`}
            >
              {isProcessing ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              ) : (
                isRtl ? "بيع سريع (بدون فاتورة)" : "VENTE RAPIDE"
              )}
            </button>
            <button 
              onClick={() => handlePay(false)}
              disabled={cart.length === 0 || isProcessing || (paymentMethod === "credit" && !selectedClientId)}
              className={`flex-1 py-4 rounded-xl font-black text-[11px] uppercase tracking-[0.1em] transition-all flex items-center justify-center gap-2 cursor-pointer ${
                cart.length === 0 || isProcessing || (paymentMethod === "credit" && !selectedClientId) 
                ? 'bg-slate-300 text-slate-50 cursor-not-allowed shadow-none' 
                : 'bg-slate-800 text-white hover:bg-slate-900 hover:shadow-lg'
              }`}
            >
              {isProcessing ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              ) : (
                isRtl ? "تأكيد عملية البيع" : "VALIDER"
              )}
            </button>
          </div>
        </div>

      </div>

      <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 flex items-center justify-center gap-4 text-slate-400 font-bold text-[9px] uppercase tracking-[0.4em] w-max">
        <span>© {appData?.settings?.shopName || 'GAMRA Vétérinaire'} SYSTEM</span>
        <div className="h-1 w-1 rounded-full bg-slate-300" />
        <span>Secured Terminal</span>
      </div>

      {/* Quick Add Client Modal (Zaba2in creation) */}
      <AnimatePresence>
        {showQuickAddClientModal && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <motion.form
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onSubmit={(e) => {
                e.preventDefault();
                if (!quickClient.name) return;
                const newId = Math.random().toString(36).substr(2, 9);
                const client: Client = {
                  id: newId,
                  name: quickClient.name,
                  phone: quickClient.phone,
                  address: quickClient.address,
                  debt: 0,
                  paymentHistory: [],
                  createdAt: new Date().toISOString(),
                  dueDate: quickClient.dueDate || undefined,
                };
                setAppData((prev: AppData) => ({
                  ...prev,
                  clients: [client, ...prev.clients],
                }));
                setSelectedClientId(newId);
                setShowQuickAddClientModal(false);
                setQuickClient({
                  name: "",
                  phone: "",
                  address: "",
                  dueDate: "",
                });
              }}
              className="w-full max-w-md bg-white rounded-[40px] p-10 border border-slate-200 shadow-2xl"
            >
              <div className="mb-8 flex items-center justify-between">
                <h3 className="text-2xl font-black text-slate-800 italic tracking-tighter uppercase">
                  {isRtl ? "إضافة زبون سريع" : "Quick Add Customer"}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowQuickAddClientModal(false)}
                  className="h-10 w-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-800 transition-all cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-5 mb-8">
                <div
                  className={`space-y-1 ${isRtl ? "text-right" : "text-left"}`}
                >
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] px-1 italic">
                    {isRtl ? "الاسم الكامل *" : "Full Name *"}
                  </label>
                  <input
                    required
                    placeholder={isRtl ? "مثال: أحمد الوجدي" : "e.g. John Doe"}
                    type="text"
                    value={quickClient.name}
                    onChange={(e) =>
                      setQuickClient({ ...quickClient, name: e.target.value })
                    }
                    className="w-full h-12 rounded-xl bg-slate-50 border border-slate-200 px-4 text-xs font-black text-slate-800 outline-none focus:border-primary/50"
                  />
                </div>
                <div
                  className={`space-y-1 ${isRtl ? "text-right" : "text-left"}`}
                >
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] px-1 italic">
                    {isRtl ? "رقم الهاتف" : "Phone"}
                  </label>
                  <input
                    placeholder="06..."
                    type="text"
                    value={quickClient.phone}
                    onChange={(e) =>
                      setQuickClient({ ...quickClient, phone: e.target.value })
                    }
                    className="w-full h-12 rounded-xl bg-slate-50 border border-slate-200 px-4 text-xs font-black text-slate-800 outline-none focus:border-primary/50"
                  />
                </div>
                <div
                  className={`space-y-1 ${isRtl ? "text-right" : "text-left"}`}
                >
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] px-1 italic">
                    {isRtl ? "العنوان" : "Address"}
                  </label>
                  <textarea
                    placeholder={isRtl ? "العنوان الاختياري..." : "Address..."}
                    value={quickClient.address}
                    onChange={(e) =>
                      setQuickClient({
                        ...quickClient,
                        address: e.target.value,
                      })
                    }
                    className="w-full h-16 rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs font-black text-slate-800 outline-none focus:border-primary/50 resize-none"
                  />
                </div>
                <div
                  className={`space-y-1 ${isRtl ? "text-right" : "text-left"}`}
                >
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] px-1 italic">
                    {isRtl
                      ? "أجل استحقاق المديونية (اختياري)"
                      : "Debt Due Date (Optional)"}
                  </label>
                  <input
                    type="date"
                    value={quickClient.dueDate}
                    onChange={(e) =>
                      setQuickClient({
                        ...quickClient,
                        dueDate: e.target.value,
                      })
                    }
                    className="w-full h-12 rounded-xl bg-slate-50 border border-slate-200 px-4 text-xs font-black text-slate-800 outline-none focus:border-primary/50"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full h-14 rounded-2xl bg-primary text-white font-black uppercase tracking-[0.2em] text-xs shadow-xl shadow-primary/20 hover:brightness-110 transition-all active:scale-[0.98]"
              >
                {isRtl ? "حفظ واختيار تلقائي" : "Save & Select"}
              </button>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Held Carts Modal */}
      <AnimatePresence>
        {showHeldCartsModal && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md bg-white rounded-[32px] p-8 border border-slate-200 shadow-2xl flex flex-col max-h-[85vh]"
            >
              <div className="flex items-center justify-between mb-6 shrink-0">
                <h3 className="text-xl font-black text-slate-800 uppercase tracking-tighter">
                  {isRtl ? "الفواتير المعلقة" : "Paniers en attente"}
                </h3>
                <button
                  onClick={() => setShowHeldCartsModal(false)}
                  className="h-10 w-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-800 transition-all cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3">
                {heldCarts.length === 0 ? (
                  <div className="py-12 flex flex-col items-center justify-center text-slate-400">
                    <History size={48} strokeWidth={1} className="mb-4 opacity-30" />
                    <p className="text-sm font-bold uppercase tracking-widest">{isRtl ? "لا توجد فواتير معلقة" : "Aucun panier en attente"}</p>
                  </div>
                ) : (
                  heldCarts.map((held) => (
                    <div key={held.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col gap-3 relative group transition-all hover:border-emerald-300 hover:shadow-md">
                      <div className={`flex justify-between items-start ${isRtl ? "text-right" : "text-left"}`}>
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <Clock size={14} className="text-amber-500" />
                            <span className="text-xs font-black text-slate-700">{held.time}</span>
                          </div>
                          <p className="text-[11px] font-bold text-slate-500">{held.cart.length} {isRtl ? "منتجات" : "articles"}</p>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-black text-slate-900">{Number(held.total).toFixed(2)} DH</span>
                        </div>
                      </div>
                      
                      <div className="flex gap-2 mt-1">
                        <button 
                          onClick={() => handleResumeCart(held.id)}
                          className="flex-1 py-2 rounded-xl bg-emerald-600 text-white font-black text-[10px] uppercase tracking-widest hover:bg-emerald-700 transition-colors"
                        >
                          {isRtl ? "استرجاع" : "RÉCUPÉRER"}
                        </button>
                        <button 
                          onClick={() => handleDeleteHeldCart(held.id)}
                          className="px-4 py-2 rounded-xl bg-red-100 text-red-600 hover:bg-red-200 transition-colors"
                          title={isRtl ? "حذف" : "Supprimer"}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Discount Modal */}
      <AnimatePresence>
        {showDiscountModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl shadow-2xl p-6 w-full max-w-sm overflow-hidden relative"
            >
              <h3 className="text-xl font-black text-slate-800 mb-6 text-center">
                {isRtl ? "تعديل التخفيض" : "Modifier la remise"}
              </h3>
              
              <div className="mb-6 relative">
                <input 
                  type="number"
                  min="0"
                  step="0.01"
                  autoFocus
                  value={tempDiscountValue}
                  onChange={(e) => setTempDiscountValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const parsed = parseFloat(tempDiscountValue);
                      if (!isNaN(parsed) && parsed >= 0) {
                        setDiscount(parsed);
                        setShowDiscountModal(false);
                      }
                    } else if (e.key === 'Escape') {
                      setShowDiscountModal(false);
                    }
                  }}
                  className="w-full bg-slate-50 border-2 border-slate-200 rounded-2xl px-4 py-4 text-center text-3xl font-black text-slate-800 focus:outline-none focus:border-primary focus:bg-white transition-all"
                  placeholder="0.00"
                />
                <div className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-lg">DH</div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setShowDiscountModal(false)}
                  className="flex-1 py-4 rounded-xl border border-slate-200 text-slate-600 font-bold uppercase tracking-widest hover:bg-slate-50 transition-colors"
                >
                  {t("cancel")}
                </button>
                <button
                  onClick={() => {
                    const parsed = parseFloat(tempDiscountValue);
                    if (!isNaN(parsed) && parsed >= 0) {
                      setDiscount(parsed);
                      setShowDiscountModal(false);
                    }
                  }}
                  className="flex-1 py-4 rounded-xl bg-primary text-white font-black uppercase tracking-widest hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/30 transition-all"
                >
                  {t("confirm")}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
