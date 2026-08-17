/**
 * storage.ts
 * Manages local persistence for a purely offline POS system.
 */

const STORAGE_KEY = 'POS_LOCAL_DATA';

export interface Category {
  id: string;
  name: string;
}

export interface PaymentRecord {
  date: string;
  amount: number;
  id?: string;
  method?: string;
}

export interface TransactionRecord {
  id: string;
  type: 'PAYMENT' | 'DEBT' | 'SALE' | 'charge' | 'payment';
  amount: number;
  date: string;
  description: string;
  note?: string;
  paymentMethod?: string;
  checkNumber?: string;
  checkBank?: string;
  checkOwner?: string;
  checkDueDate?: string;
}

export interface Client {
  id: string;
  name: string;
  phone: string;
  address: string;
  debt: number;
  paymentHistory: PaymentRecord[]; // legacy
  transactions?: TransactionRecord[]; // new advanced tracking
  createdAt: string;
  dueDate?: string;
  notes?: string;
}

export interface Cheque {
  id: string;
  clientName: string;
  chequeNumber: string;
  amount: number;
  bankName: string;
  dueDate: string;
  status: 'pending' | 'paid' | 'bounced';
  createdAt: string;
  type?: 'incoming' | 'outgoing';
  partyName?: string;
}

export interface ProductHistoryRecord {
  id: string;
  date: string;
  qtyChange: number; // negative for sales/deductions, positive for restocks
  reason: 'sale' | 'adjustment' | 'restock' | 'return';
  employeeName: string;
  clientName?: string;
  saleId?: string;
  note?: string;
}

export interface Product {
  id: string;
  barcode: string;
  name: string;
  price: number;
  costPrice: number;
  qty: number;
  category: string;
  supplier?: string;
  companyName?: string;
  minQty?: number;
  updatedAt: string;
  history?: ProductHistoryRecord[];
}

export interface SaleItem {
  productId: string;
  name: string;
  qty: number;
  price: number;
  costPrice: number;
  supplier?: string;
}

export interface Sale {
  id: string;
  total: number;
  discount: number;
  finalTotal: number;
  paymentMethod: 'cash' | 'card' | 'wallet' | 'credit' | 'check';
  type?: 'sale' | 'return';
  checkNumber?: string;
  checkAmount?: number;
  checkBank?: string;
  checkOwner?: string;
  checkDueDate?: string;
  paidAmount?: number;
  items: SaleItem[];
  date: string;
  userId: string;
  clientId?: string;
  clientName?: string;
  employeeName?: string;
  walkInClientName?: string;
}

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  notes?: string;
  debt?: number; // Added from Gamra
  transactions?: TransactionRecord[]; // Added from Gamra
  createdAt: string;
}

export interface DamagedProduct {
  id: string;
  productId: string;
  productName: string;
  qty: number;
  costPrice: number;
  date: string;
  reason?: string;
}

export interface StockAdjustment {
  id: string;
  productId: string;
  productName: string;
  qty: number;
  costPrice?: number;
  type: 'add' | 'subtract' | 'damaged' | 'return_to_supplier';
  reason: string;
  date: string;
  employeeName?: string;
}

// --- New Interfaces from Gamra ---

export interface UserProfile {
  id: string;
  username: string;
  password?: string;
  role: 'admin' | 'manager' | 'staff';
  permissions: {
    stock: boolean;
    customers: boolean;
    history: boolean;
    profits: boolean;
    viewCostPrice: boolean;
    editStock: boolean;
    supplierDebt: boolean;
    financials: boolean;
  };
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  type: 'SALE' | 'PAYMENT' | 'PRODUCT' | 'CUSTOMER' | 'STAFF' | 'STOCK' | 'CATEGORY';
  action: 'create' | 'update' | 'delete' | 'login';
  details: string;
  actorId: string;
  actorName: string;
  timestamp: string;
}

export interface Notification {
  id: string;
  type: 'STOCK' | 'DEBT' | 'SYSTEM';
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

// --- AppData Update ---

export interface AppData {
  products: Product[];
  categories: Category[];
  clients: Client[];
  cheques?: Cheque[];
  sales: Sale[];
  reorderList: string[]; // List of product IDs
  settings: any;
  user: any; // legacy single user
  suppliers?: Supplier[];
  
  // New Arrays
  users?: UserProfile[];
  activityLogs?: ActivityLog[];
  notifications?: Notification[];
  activeUserId?: string | null;
  stockAdjustments?: StockAdjustment[];
  damagedProducts?: DamagedProduct[];
}

const defaultData: AppData = {
  products: [],
  categories: [
    { id: '1', name: 'عام' },
    { id: '2', name: 'كهرباء' },
    { id: '3', name: 'مضخات' },
    { id: '4', name: 'أسلاك' },
  ],
  clients: [],
  cheques: [],
  sales: [],
  reorderList: [],
  suppliers: [],
  users: [
    {
      id: 'admin-1',
      username: 'admin',
      password: '1234',
      role: 'admin',
      permissions: {
        stock: true,
        customers: true,
        history: true,
        profits: true,
        viewCostPrice: true,
        editStock: true,
        supplierDebt: true,
        financials: true,
      },
      createdAt: new Date().toISOString()
    }
  ],
  activityLogs: [],
  notifications: [],
  damagedProducts: [],
  settings: {
    shopName: 'متجري الاحترافي',
    currency: 'DH',
    theme: 'light',
    language: 'ar',
    primaryColor: '#2563eb', 
    accentColor: '#10b981',
    invoiceFormat: 'ticket',
    invoiceName: 'متجري الاحترافي',
    invoicePhone: '',
    invoiceTerms: '',
    autoBackup: false
  },
  user: {
    authenticated: false,
    password: '1234'
  }
};

let cachedData: AppData | null = null;

// Helper to clean up corrupted data from a previous script bug
const cleanCorruptedString = (str: string) => {
  if (typeof str !== 'string') return str;
  return str.replace(/\$?<span[^>]*>/g, '').replace(/<\/span>/g, '');
};

const sanitizeData = (data: any): any => {
  if (Array.isArray(data)) {
    return data.map(sanitizeData);
  }
  if (data !== null && typeof data === 'object') {
    const cleaned: any = {};
    for (const key in data) {
      if (key === 'note' || key === 'description' || key === 'reason') {
        cleaned[key] = cleanCorruptedString(data[key]);
      } else {
        cleaned[key] = sanitizeData(data[key]);
      }
    }
    return cleaned;
  }
  return data;
};

export const storage = {
  initAsync: async (): Promise<AppData> => {
    if ((window as any).electron && (window as any).electron.readDatabase) {
      try {
        let data = await (window as any).electron.readDatabase();
        if (!data) {
          // Migration from localStorage
          const raw = localStorage.getItem(STORAGE_KEY);
          if (raw) {
            data = JSON.parse(raw);
            await (window as any).electron.writeDatabase(data);
          } else {
            data = defaultData;
          }
        }
        if (data) {
          data = sanitizeData(data);
        }
        cachedData = {
          ...defaultData,
          ...data,
          settings: { ...defaultData.settings, ...(data.settings || {}) },
          reorderList: data.reorderList || [],
          products: data.products || [],
          categories: data.categories || [],
          clients: data.clients || [],
          cheques: data.cheques || [],
          sales: data.sales || [],
          suppliers: data.suppliers || [],
          users: (data.users && data.users.length > 0) ? data.users : defaultData.users,
          activityLogs: data.activityLogs || [],
          notifications: data.notifications || [],
          stockAdjustments: data.stockAdjustments || [],
        };
        return cachedData;
      } catch (e) {
        console.error("Failed to load IPC data", e);
      }
    }
    
    // Fallback for Web
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      cachedData = defaultData;
      return cachedData;
    }
    try {
      const parsed = JSON.parse(raw);
      cachedData = {
        ...defaultData,
        ...parsed,
        settings: { ...defaultData.settings, ...(parsed.settings || {}) },
        reorderList: parsed.reorderList || [],
        products: parsed.products || [],
        categories: parsed.categories || [],
        clients: parsed.clients || [],
        cheques: parsed.cheques || [],
        sales: parsed.sales || [],
        suppliers: parsed.suppliers || [],
        users: (parsed.users && parsed.users.length > 0) ? parsed.users : defaultData.users,
        activityLogs: parsed.activityLogs || [],
        notifications: parsed.notifications || [],
        stockAdjustments: parsed.stockAdjustments || [],
      };
      return cachedData;
    } catch {
      cachedData = defaultData;
      return cachedData;
    }
  },

  getData: (): AppData => {
    return cachedData || defaultData;
  },

  saveData: (data: AppData) => {
    cachedData = data;
    if ((window as any).electron && (window as any).electron.writeDatabase) {
      (window as any).electron.writeDatabase(data);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
  },

  update: (key: keyof AppData, value: any) => {
    const data = storage.getData();
    (data as any)[key] = value;
    storage.saveData(data);
  },

  logActivity: (
    type: ActivityLog['type'],
    action: ActivityLog['action'],
    details: string,
    actorId: string = 'system',
    actorName: string = 'النظام'
  ) => {
    const data = storage.getData();
    const newLog: ActivityLog = {
      id: Date.now().toString() + Math.random().toString(36).substring(2, 9),
      type,
      action,
      details,
      actorId,
      actorName,
      timestamp: new Date().toISOString()
    };
    
    // Keep only last 1000 logs to prevent localStorage bloat
    const updatedLogs = [newLog, ...(data.activityLogs || [])].slice(0, 1000);
    storage.update('activityLogs', updatedLogs);
  }
};
