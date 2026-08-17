import { translations, Language } from '../i18n';
import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search, Archive, Plus, Edit2, Trash2, 
  Users, X, DollarSign, Eye, Phone, MapPin, 
  Calendar, Printer, FileText, ArrowLeftRight, Download, Receipt, CheckCircle, AlertCircle
} from 'lucide-react';
import { formatNumber, cn, useInvoiceMap } from '../utils';
import { storage, AppData, TransactionRecord, Cheque, Sale } from '../storage';
import { toast } from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { DetailedThermalClientStatementModal } from '../components/DetailedThermalClientStatementModal';

export default function GamraClientsView({ 
  permissions, 
  appData, 
  setAppData, 
  language,
  onTriggerReturn
}: { 
  permissions: any; 
  appData: AppData; 
  setAppData: any; 
  language: string;
  onTriggerReturn?: (clientId: string, isReturnMode: boolean) => void;
}) {
  const isRtlValue = language === 'ar';
  const t = (key: string) => (translations[language as Language] as any)?.[key] || key;

  const clients = appData.clients || [];
  const onRefresh = () => setAppData({ ...storage.getData() });

  const [searchQuery, setSearchQuery] = useState('');
  const [showAddClientModal, setShowAddClientModal] = useState(false);
  const [editingClient, setEditingClient] = useState<any>(null);
  const [clientDetails, setClientDetails] = useState<any>(null);
  const [adjustDebtModal, setAdjustDebtModal] = useState<any>(null);
  const [viewingInvoice, setViewingInvoice] = useState<any>(null);
  const [clientToDelete, setClientToDelete] = useState<string | null>(null);
  const [detailedThermalClient, setDetailedThermalClient] = useState<any>(null);

  const [editTransactionModal, setEditTransactionModal] = useState<{ tx: any; client: any } | null>(null);
  const [fullPayConfirmModal, setFullPayConfirmModal] = useState<{ client: any; amount: number } | null>(null);

  // Return Product Modal States
  const [returnProductModal, setReturnProductModal] = useState<any>(null);
  const [returnCart, setReturnCart] = useState<Array<{ id: string; productId: string; name: string; qty: number; price: number; total: number }>>([]);
  const [showOnlyPurchased, setShowOnlyPurchased] = useState(true);
  const [returnProductId, setReturnProductId] = useState("");
  const [returnProductSearch, setReturnProductSearch] = useState("");
  const [returnQty, setReturnQty] = useState("1");
  const [returnPrice, setReturnPrice] = useState("");
  const [returnMode, setReturnMode] = useState<'debt' | 'cash'>('debt');
  const [returnNote, setReturnNote] = useState("");

  // Walk-In Return Modal States
  const [showWalkInReturnModal, setShowWalkInReturnModal] = useState(false);
  const [walkInReturnCart, setWalkInReturnCart] = useState<Array<{ id: string; productId: string; name: string; qty: number; price: number; total: number }>>([]);
  const [walkInReturnProduct, setWalkInReturnProduct] = useState("");
  const [walkInReturnSearch, setWalkInReturnSearch] = useState("");
  const [walkInReturnQty, setWalkInReturnQty] = useState("1");
  const [walkInReturnPrice, setWalkInReturnPrice] = useState("");
  const [walkInReturnNote, setWalkInReturnNote] = useState("");

  // Edit Invoice Prices States
  const [isEditingInvoicePrices, setIsEditingInvoicePrices] = useState(false);
  const [editedInvoiceItems, setEditedInvoiceItems] = useState<any[]>([]);
  const [editedDiscount, setEditedDiscount] = useState<number>(0);

  const invoiceMap = useInvoiceMap(appData.sales || []);
  const getInvoiceNum = (saleId: string) => {
    if (!saleId) return "000001";
    if (saleId.startsWith("DRAFT-")) return "000000";
    return invoiceMap.get(saleId) || String((appData.sales || []).length + 1).padStart(6, "0");
  };

  const getClientTransactions = (client: any, sales: any[]) => {
    if (!client) return [];
    const list: any[] = [];

    // 1. Add sales from appData.sales matching this client first (Authoritative source)
    const clientSales = sales.filter(s => s.clientId === client.id);
    clientSales.forEach((sale: any) => {
      const isReturn = sale.type === 'return';
      const isCredit = sale.paymentMethod === 'credit';
      let typeStr = isReturn ? (isCredit ? 'payment' : 'immediate_return') : (isCredit ? 'charge' : 'immediate');
      let amountVal = Math.abs(sale.finalTotal || sale.total);
      
      let descStr = isReturn 
        ? (isRtlValue ? `إرجاع سلع (فاتورة #${getInvoiceNum(sale.id)})` : `Retour de produits (Facture #${getInvoiceNum(sale.id)})`)
        : (isCredit 
            ? (isRtlValue ? `شراء بالدين (فاتورة #${getInvoiceNum(sale.id)})` : `Achat à crédit (Facture #${getInvoiceNum(sale.id)})`)
            : (isRtlValue ? `شراء نقدي (فاتورة #${getInvoiceNum(sale.id)})` : `Achat comptant (Facture #${getInvoiceNum(sale.id)})`));

      let advanceAmount = 0;
      if (sale.paymentMethod === 'credit' && sale.paidAmount !== undefined && sale.paidAmount > 0 && !isReturn) {
        typeStr = 'partial_charge';
        advanceAmount = sale.paidAmount;
        descStr = isRtlValue 
          ? `شراء بالكريدي (فاتورة #${getInvoiceNum(sale.id)}) - إجمالي: ${amountVal} درهم، تسبيق: ${sale.paidAmount} درهم`
          : `Achat à crédit (Facture #${getInvoiceNum(sale.id)}) - Total: ${amountVal} DH, Avance: ${sale.paidAmount} DH`;
      }

      list.push({
        id: sale.id,
        date: sale.date,
        type: typeStr,
        amount: amountVal,
        advance: advanceAmount,
        description: descStr,
        note: sale.paymentMethod ? `Mode: ${sale.paymentMethod.toUpperCase()}` : '',
        paymentMethod: sale.paymentMethod || '',
        checkNumber: sale.checkNumber || '',
        source: 'sale',
        sale: sale
      });
    });

    // 2. Add manual transactions from client.transactions (deduplicating against existing sales and prior items)
    if (client.transactions && Array.isArray(client.transactions)) {
      client.transactions.forEach((tx: any) => {
        const txDesc = tx.description || tx.note || '';
        const txTime = new Date(tx.date).getTime();
        
        // Check if this manual transaction is already represented by an existing item
        const isDuplicate = list.some(item => {
          if (item.id && tx.id && item.id === tx.id) return true;
          
          if (item.source === 'sale') {
            const saleIdStr = String(item.id);
            const invNumStr = getInvoiceNum(item.id);
            // If the manual transaction mentions the sale's invoice ID or number, it is redundant with the sale item
            if (saleIdStr && txDesc.includes(saleIdStr)) return true;
            if (invNumStr && txDesc.includes(invNumStr) && (txDesc.includes('#') || txDesc.includes('رقم') || txDesc.includes('فاتورة') || txDesc.includes('Invoice') || txDesc.includes('Facture'))) return true;
          }
          
          // Exact amount and same time window (< 5 seconds)
          const itemTime = new Date(item.date).getTime();
          if (Math.abs(itemTime - txTime) < 5000 && Math.abs((item.amount || 0) - (tx.amount || 0)) < 0.01 && item.type === tx.type) {
            return true;
          }
          return false;
        });

        if (!isDuplicate) {
          list.push({
            id: tx.id,
            date: tx.date,
            type: tx.type, // 'charge' or 'payment'
            amount: tx.amount,
            description: txDesc,
            note: tx.note || '',
            paymentMethod: tx.paymentMethod || 'cash',
            checkNumber: tx.checkNumber || '',
            source: 'manual'
          });
        }
      });
    }

    // 3. Add legacy paymentHistory items if they are not already represented by sales or manual transactions
    if (client.paymentHistory && Array.isArray(client.paymentHistory)) {
      client.paymentHistory.forEach((ph: any) => {
        const phTime = new Date(ph.date).getTime();
        const phDesc = ph.method || '';
        const phAmount = Math.abs(ph.amount || 0);

        const isDuplicate = list.some(item => {
          if (item.id && ph.id && item.id === ph.id) return true;

          if (item.source === 'sale') {
            const saleIdStr = String(item.id);
            const invNumStr = getInvoiceNum(item.id);
            if (saleIdStr && phDesc.includes(saleIdStr)) return true;
            if (invNumStr && phDesc.includes(invNumStr) && (phDesc.includes('#') || phDesc.includes('رقم') || phDesc.includes('فاتورة') || phDesc.includes('Invoice') || phDesc.includes('Facture'))) return true;
          }

          const itemTime = new Date(item.date).getTime();
          const itemAmount = Math.abs(item.amount || 0);
          const itemAdvance = Math.abs(item.advance || 0);
          
          if (Math.abs(itemAmount - phAmount) < 0.01 || (itemAdvance > 0 && Math.abs(itemAdvance - phAmount) < 0.01)) {
            // Same amount within 60s
            if (Math.abs(itemTime - phTime) < 60000) return true;
            // Same amount and exact same description/method string
            if (phDesc && item.description && item.description.trim() === phDesc.trim()) return true;
          }
          return false;
        });

        if (!isDuplicate) {
          const isDebt = ph.amount < 0;
          list.push({
            id: ph.id || Math.random().toString(),
            date: ph.date,
            type: isDebt ? 'charge' : 'payment',
            amount: phAmount,
            description: phDesc || (isDebt ? (isRtlValue ? 'شراء بالدين (قديم)' : 'Achat à crédit (Legacy)') : (isRtlValue ? 'دفع (قديم)' : 'Paiement (Legacy)')),
            note: '',
            paymentMethod: isDebt ? 'credit' : 'cash',
            checkNumber: '',
            source: 'legacy'
          });
        }
      });
    }

    // Sort all transactions by date descending
    return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  };

  const handlePrintStatement = (formatType: 'a4' | 'ticket' = 'a4') => {
    if (!clientDetails) return;

    if (formatType === 'ticket') {
      setDetailedThermalClient(clientDetails);
      return;
    }

    const transactions = getClientTransactions(clientDetails, appData.sales || []);

    const totalAccumule = transactions
      .filter((tx: any) => tx.type === 'charge' || tx.type === 'partial_charge' || tx.type === 'immediate')
      .reduce((sum: number, tx: any) => sum + tx.amount, 0)
      - transactions
      .filter((tx: any) => tx.type === 'immediate_return')
      .reduce((sum: number, tx: any) => sum + tx.amount, 0);

    const totalPaye = transactions
      .filter((tx: any) => tx.type === 'payment' || tx.type === 'immediate' || tx.type === 'partial_charge')
      .reduce((sum: number, tx: any) => sum + (tx.type === 'partial_charge' ? (tx.advance || 0) : tx.amount), 0)
      - transactions
      .filter((tx: any) => tx.type === 'immediate_return')
      .reduce((sum: number, tx: any) => sum + tx.amount, 0);

    const soldeRestant = clientDetails.debt || 0;
    let html = '';

    const txRows = transactions.map((tx: any) => {
      const typeLabel = tx.type === 'charge' ? (isRtlValue ? 'شراء بالدين' : 'Achat à crédit')
        : tx.type === 'partial_charge' ? (isRtlValue ? 'شراء جزئي بالدين' : 'Achat Partiel')
        : tx.type === 'payment' ? (isRtlValue ? 'دفع ديون' : 'Paiement / Règlement')
        : tx.type === 'immediate_return' ? (isRtlValue ? 'إرجاع نقدي' : 'Retour Espèces')
        : (isRtlValue ? 'شراء نقدي' : 'Achat Comptant');
      
      const amountStr = `<span dir="ltr">${(tx.type === 'charge' || tx.type === 'partial_charge') ? '+' : (tx.type === 'payment' || tx.type === 'immediate_return' ? '-' : '')}<span dir="ltr">${formatNumber(tx.amount)} DH</span></span>`;
      const colorVal = '#000';
      
      return `
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px; font-size: 12px; font-family: monospace;">${new Date(tx.date).toLocaleString('fr-FR')}</td>
          <td style="padding: 10px; font-size: 12px;">${typeLabel}</td>
          <td style="padding: 10px; font-size: 12px; font-weight: bold; color: ${colorVal};">${amountStr}</td>
          <td style="padding: 10px; font-size: 12px; color: #64748b;">${tx.description || tx.note || '—'} ${tx.paymentMethod === 'check' ? `(Chèque: ${tx.checkNumber || ''})` : ''}</td>
        </tr>
      `;
    }).join('');

    html = `
      <html>
        <head>
          <title>${isRtlValue ? 'كشف حساب الزبون' : 'Relevé de Compte Client'} - ${clientDetails.name}</title>
          <style>
            @page { size: A4; margin: 12mm; }
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 40px; color: #1e293b; direction: ${isRtlValue ? 'rtl' : 'ltr'}; }
            .header { display: flex; justify-content: space-between; border-bottom: 2px solid #3b82f6; padding-bottom: 20px; margin-bottom: 30px; }
            .title { font-size: 24px; font-weight: 800; color: #1e3a8a; margin: 0; }
            .date { font-size: 12px; color: #64748b; margin-top: 5px; }
            .client-info { margin-bottom: 30px; line-height: 1.6; }
            .client-info h2 { font-size: 18px; margin-bottom: 10px; color: #1e293b; }
            .stats-table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
            .stats-table th { background: #f8fafc; border: 1px solid #cbd5e1; padding: 12px; font-size: 11px; text-transform: uppercase; text-align: center; }
            .stats-table td { border: 1px solid #cbd5e1; padding: 15px; font-size: 18px; font-weight: 800; text-align: center; }
            .tx-table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            .tx-table th { background: #1e3a8a; color: white; padding: 10px; text-align: ${isRtlValue ? 'right' : 'left'}; font-size: 12px; }
            .footer { margin-top: 50px; text-align: center; font-size: 10px; color: #94a3b8; border-top: 1px dashed #cbd5e1; padding-top: 20px; }
            @media print {
              body { padding: 0; }
              .no-print { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1 class="title">${isRtlValue ? 'كشف حساب الزبون' : 'RELEVÉ DE COMPTE CLIENT'}</h1>
              <div class="date">${isRtlValue ? 'تاريخ الاستخراج' : 'Généré le'} : ${new Date().toLocaleString('fr-FR')}</div>
            </div>
            <div style="text-align: right;">
              <h2 style="margin: 0; font-size: 18px; color: #1e3a8a;">\\ SYSTEM</h2>
              <div style="font-size: 11px; color: #64748b;">Système de Gestion Commerciale</div>
            </div>
          </div>

          <div class="client-info">
            <h2>${isRtlValue ? 'معلومات الزبون' : 'Informations du Client'}</h2>
            <div style="font-size: 14px;">
              <strong>${isRtlValue ? 'الاسم كامل' : 'Nom Client'} :</strong> ${clientDetails.name}<br/>
              <strong>${isRtlValue ? 'الهاتف' : 'Téléphone'} :</strong> ${clientDetails.phone || '—'}<br/>
              <strong>${isRtlValue ? 'العنوان' : 'Adresse'} :</strong> ${clientDetails.address || '—'}<br/>
              ${clientDetails.dueDate ? `<strong>${isRtlValue ? 'تاريخ الاستحقاق' : "Date d'échéance"} :</strong> ${clientDetails.dueDate}<br/>` : ''}
            </div>
          </div>

          <table class="stats-table">
            <thead>
              <tr>
                <th>${isRtlValue ? 'مجموع الديون المتراكمة' : 'Total Accumulé'}</th>
                <th>${isRtlValue ? 'مجموع المبالغ المدفوعة' : 'Total Payé'}</th>
                <th>${isRtlValue ? 'الرصيد المتبقي (الذمة)' : 'Solde Restant'}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="color: #475569;"><span dir="ltr">${formatNumber(totalAccumule)} DH</span></td>
                <td style="color: #000; font-weight: bold;"><span dir="ltr">${formatNumber(totalPaye)} DH</span></td>
                <td style="color: #000; font-weight: bold;"><span dir="ltr">${formatNumber(soldeRestant)} DH</span></td>
              </tr>
            </tbody>
          </table>

          <h2 style="font-size: 16px; border-bottom: 1px solid #1e3a8a; padding-bottom: 5px; margin-top: 40px;">${isRtlValue ? 'سجل العمليات بالتفصيل' : 'Détail des Transactions'}</h2>
          <table class="tx-table">
            <thead>
              <tr>
                <th>${isRtlValue ? 'التاريخ والوقت' : 'Date & Heure'}</th>
                <th>${isRtlValue ? 'نوع العملية' : 'Type'}</th>
                <th>${isRtlValue ? 'المبلغ' : 'Montant'}</th>
                <th>${isRtlValue ? 'ملاحظات' : 'Description / Notes'}</th>
              </tr>
            </thead>
            <tbody>
              ${txRows || `<tr><td colspan="4" style="padding: 20px; text-align: center; color: #94a3b8;">${isRtlValue ? 'لا توجد أي معاملات مسجلة' : 'Aucune transaction enregistrée.'}</td></tr>`}
            </tbody>
          </table>

          <div class="footer">
            <p>© \\ SYSTEM - Document généré automatiquement pour usage comptable.</p>
          </div>
        </body>
      </html>
    `;

    const win: any = window;
    if (win.electron && win.electron.printHtmlToPdf) {
      const filename = `Releve-${clientDetails.name.replace(/\s+/g, '_')}.pdf`;
      win.electron.printHtmlToPdf(html, filename).then((success: boolean) => {
        if (success) toast.success(isRtlValue ? 'تم حفظ كشف الحساب بنجاح!' : 'Relevé enregistré avec succès!');
      });
    } else {
      const printWindow = window.open('', '_blank');
      if (!printWindow) return toast.error("Impossible d'ouvrir la fenêtre d'impression");
      printWindow.document.write(html + '<script>window.onload = function(){window.print();setTimeout(function(){window.close();},500);}</script>');
      printWindow.document.close();
    }
  };

  const handlePrintInvoice = (sale: any, isThermal: boolean = false) => {
    if (!sale) return;

    const itemsRows = (sale.items || []).map((item: any) => `
      <tr style="border-bottom: 1px dashed #cbd5e1;">
        <td style="padding: 8px 0; font-size: 12px;">${item.name}</td>
        <td style="padding: 8px 0; font-size: 12px; text-align: center;">${item.qty}</td>
        <td style="padding: 8px 0; font-size: 12px; text-align: right;"><span dir="ltr">${formatNumber(item.price)} DH</span></td>
        <td style="padding: 8px 0; font-size: 12px; text-align: right; font-weight: bold;"><span dir="ltr">${formatNumber(item.price * item.qty)} DH</span></td>
      </tr>
    `).join('');

    const html = `
      <html>
        <head>
          <title>Facture #${sale.id}</title>
          <style>
            body { font-family: monospace; padding: 20px; width: 80mm; margin: 0 auto; color: #000; }
            .center { text-align: center; }
            .bold { font-weight: bold; }
            .header { margin-bottom: 15px; }
            .header h2 { margin: 0 0 5px 0; font-size: 16px; }
            .header p { margin: 2px 0; font-size: 11px; }
            .divider { border-bottom: 1px dashed #000; margin: 10px 0; }
            table { width: 100%; border-collapse: collapse; }
            th { border-bottom: 1px dashed #000; padding: 5px 0; font-size: 11px; text-align: left; }
            .totals { margin-top: 15px; font-size: 12px; line-height: 1.5; }
            .totals-row { display: flex; justify-content: space-between; }
            .footer { margin-top: 20px; font-size: 10px; }
            @media print {
              body { padding: 0; width: 100%; }
            }
          </style>
        </head>
        <body>
          <div class="center header">
            <h2>\ SYSTEM</h2>
            <p>Ticket Commercial</p>
            <p>Tél : 06XXXXXXXX</p>
            <p>Date: ${new Date(sale.date).toLocaleString('fr-FR')}</p>
            <p>Réf: ${sale.id}</p>
          </div>

          <div class="divider"></div>

          <div>
            <p style="font-size: 11px; margin: 2px 0;"><strong>Client:</strong> ${sale.clientName || 'Client de passage'}</p>
            <p style="font-size: 11px; margin: 2px 0;"><strong>Vendeur:</strong> ${sale.employeeName || 'Admin'}</p>
            <p style="font-size: 11px; margin: 2px 0;"><strong>Mode:</strong> ${sale.paymentMethod.toUpperCase()}</p>
          </div>

          <div class="divider"></div>

          <table>
            <thead>
              <tr>
                <th style="text-align: left;">Article</th>
                <th style="text-align: center;">Qté</th>
                <th style="text-align: right;">P.U.</th>
                <th style="text-align: right;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${itemsRows}
            </tbody>
          </table>

          <div class="divider"></div>

          <div class="totals">
            <div class="totals-row">
              <span>Sous-total:</span>
              <span dir="ltr">${formatNumber(sale.total)} DH</span>
            </div>
            ${sale.discount > 0 ? `
            <div class="totals-row">
              <span>Remise:</span>
              <span dir="ltr">-${formatNumber(sale.discount)} DH</span>
            </div>
            ` : ''}
            <div class="totals-row bold" style="font-size: 14px; margin-top: 5px; border-top: 1px dashed #000; padding-top: 5px;">
              <span>TOTAL NET:</span>
              <span dir="ltr">${formatNumber(sale.finalTotal)} DH</span>
            </div>
          </div>

          <div class="divider"></div>

          <div class="center footer">
            <p>Merci pour votre visite !</p>
            <p>À bientôt</p>
          </div>
        </body>
      </html>
    `;

    const win: any = window;
    if (win.electron && win.electron.printHtmlToPdf) {
      const filename = `Facture-${sale.id}.pdf`;
      win.electron.printHtmlToPdf(html, filename).then((success: boolean) => {
        if (success) toast.success(isRtlValue ? 'تم حفظ الفاتورة بنجاح!' : 'Facture enregistrée avec succès!');
      });
    } else {
      const printWindow = window.open('', '_blank');
      if (!printWindow) return toast.error("Impossible d'ouvrir la fenêtre d'impression");
      printWindow.document.write(html + '<script>window.onload = function(){window.print();setTimeout(function(){window.close();},500);}</script>');
      printWindow.document.close();
    }
  };

  const handlePrintPaymentReceipt = (tx: any) => {
    if (!tx) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) return toast.error("Impossible d'ouvrir la fenêtre d'impression");

    const html = `
      <html>
        <head>
          <title>Reçu de Paiement</title>
          <style>
            body { font-family: monospace; padding: 20px; width: 80mm; margin: 0 auto; color: #000; }
            .center { text-align: center; }
            .bold { font-weight: bold; }
            .header { margin-bottom: 15px; }
            .header h2 { margin: 0 0 5px 0; font-size: 16px; }
            .header p { margin: 2px 0; font-size: 11px; }
            .divider { border-bottom: 1px dashed #000; margin: 10px 0; }
            .row { display: flex; justify-content: space-between; font-size: 12px; margin: 5px 0; }
            .footer { margin-top: 25px; font-size: 10px; }
            @media print {
              body { padding: 0; width: 100%; }
            }
          </style>
        </head>
        <body>
          <div class="center header">
            <h2>\ SYSTEM</h2>
            <p>Reçu de Paiement</p>
            <p>Tél : 06XXXXXXXX</p>
            <p>Date: ${new Date(tx.date).toLocaleString('fr-FR')}</p>
            <p>Réf Tx: ${tx.id}</p>
          </div>

          <div class="divider"></div>

          <div class="row">
            <span>Client:</span>
            <span class="bold">${clientDetails?.name || '—'}</span>
          </div>
          <div class="row">
            <span>Type d'opération:</span>
            <span>${tx.type === 'charge' ? 'CRÉDIT ACCORDÉ' : 'RÈGLEMENT DETTE'}</span>
          </div>
          <div class="row">
            <span>Moyen de paiement:</span>
            <span>${tx.paymentMethod?.toUpperCase() || 'CASH'}</span>
          </div>
          ${tx.checkNumber ? `
          <div class="row">
            <span>Numéro chèque:</span>
            <span>${tx.checkNumber}</span>
          </div>
          ` : ''}

          <div class="divider"></div>

          <div class="row bold" style="font-size: 14px;">
            <span>MONTANT:</span>
            <span dir="ltr">${formatNumber(tx.amount)} DH</span>
          </div>

          ${tx.note ? `
          <div class="divider"></div>
          <div style="font-size: 11px; font-style: italic;">
            <strong>Note:</strong> ${tx.note}
          </div>
          ` : ''}

          <div class="divider"></div>

          <div class="center footer">
            <p>Reçu généré par le système offline.</p>
            <p>Merci pour votre confiance !</p>
          </div>

          <script>
            window.onload = function() {
              window.print();
              setTimeout(function() { window.close(); }, 500);
            }
          </script>
        </body>
      </html>
    `;
    printWindow.document.write(html);
    printWindow.document.close();
  };

  // Form States
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [dueDate, setDueDate] = useState('');
  
  // Stats
  const totalClients = clients.length;
  const totalClientDebt = clients.reduce((sum, c) => sum + (c.debt || 0), 0);
  
  const filteredClients = useMemo(() => {
    const list = clients.filter(c => 
      c.name?.toLowerCase().includes(searchQuery.toLowerCase()) || 
      c.phone?.includes(searchQuery)
    );
    return list.sort((a, b) => {
      const debtA = a.debt || 0;
      const debtB = b.debt || 0;
      const hasDebtA = debtA > 0;
      const hasDebtB = debtB > 0;

      // Clients who haven't paid their debt (debt > 0) come first
      if (hasDebtA && !hasDebtB) return -1;
      if (!hasDebtA && hasDebtB) return 1;
      
      // If both have unpaid debt, sort from smallest to largest debt
      if (hasDebtA && hasDebtB) return debtA - debtB;

      // Otherwise sort by name
      return (a.name || '').localeCompare(b.name || '');
    });
  }, [clients, searchQuery]);

  const handleExportExcel = () => {
    const wsData = filteredClients.map(c => {
      return {
        [isRtlValue ? 'اسم الزبون' : 'Client Name']: c.name,
        [isRtlValue ? 'الهاتف' : 'Phone']: c.phone || '',
        [isRtlValue ? 'العنوان' : 'Address']: c.address || '',
        [isRtlValue ? 'الديون المتراكمة' : 'Debt']: c.debt || 0,
        [isRtlValue ? 'ملاحظات' : 'Notes']: c.notes || ''
      };
    });

    const ws = XLSX.utils.json_to_sheet(wsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Clients");
    XLSX.writeFile(wb, `Clients_Debts_${new Date().toISOString().slice(0,10)}.xlsx`);
  };

  const openAddModal = () => {
    setEditingClient(null);
    setName(''); setPhone(''); setAddress(''); setNotes(''); setDueDate('');
    setShowAddClientModal(true);
  };

  const openEditModal = (c: any) => {
    setEditingClient(c);
    setName(c.name || ''); setPhone(c.phone || ''); 
    setAddress(c.address || ''); setNotes(c.notes || '');
    setDueDate(c.dueDate || '');
    setShowAddClientModal(true);
  };

  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return toast.error(t('enter_client_name'));
    
    const cData = { name, phone, address, notes, dueDate };
    const data = storage.getData();
    
    if (!data.clients) data.clients = [];

    if (editingClient) {
      data.clients = data.clients.map((cli: any) => cli.id === editingClient.id ? { ...cli, ...cData } : cli);
      if (clientDetails && clientDetails.id === editingClient.id) {
        // Sync open client details view
        const currentClient = data.clients.find((cli: any) => cli.id === editingClient.id);
        setClientDetails(currentClient);
      }
    } else {
      data.clients = [...data.clients, { ...cData, id: Date.now().toString(), debt: 0, transactions: [], paymentHistory: [], createdAt: new Date().toISOString() }];
    }
    storage.saveData(data);
    setShowAddClientModal(false);
    onRefresh();
  };

  const handleDeleteClient = async (id: string) => {
    setClientToDelete(id);
  };

  const confirmDeleteClient = () => {
    if (!clientToDelete) return;
    const data = storage.getData();
    data.clients = data.clients.filter((cli: any) => cli.id !== clientToDelete);
    storage.saveData(data);
    setClientToDelete(null);
    onRefresh();
  };

  const handleSaveEditedTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTransactionModal) return;
    
    const formData = new FormData(e.currentTarget as HTMLFormElement);
    const newAmount = Number(formData.get('amount'));
    const newType = formData.get('type') as 'charge' | 'payment';
    const newPaymentMethod = formData.get('paymentMethod') as string || 'cash';
    const reason = (formData.get('reason') as string)?.trim();

    if (!newAmount || newAmount <= 0) {
      toast.error(isRtlValue ? 'المرجو إدخال مبلغ صحيح' : 'Veuillez entrer un montant valide');
      return;
    }

    if (!reason) {
      toast.error(isRtlValue ? 'يجب كتابة سبب التعديل ضروري!' : 'La raison de modification est obligatoire !');
      return;
    }

    const data = storage.getData();
    const clientIndex = data.clients.findIndex((c: any) => c.id === editTransactionModal.client.id);
    if (clientIndex === -1) return;

    const oldTx = editTransactionModal.tx;
    const oldAmount = Number(oldTx.amount) || 0;
    const oldType = oldTx.type === 'charge' || oldTx.type === 'partial_charge' ? 'charge' : 'payment';

    const oldDebtEffect = oldType === 'charge' ? oldAmount : -oldAmount;
    const newDebtEffect = newType === 'charge' ? newAmount : -newAmount;
    const debtDifference = newDebtEffect - oldDebtEffect;

    data.clients[clientIndex].debt = Math.round(((Number(data.clients[clientIndex].debt) || 0) + debtDifference) * 100) / 100;

    const reasonNote = isRtlValue ? ` (تعديل: ${reason})` : ` (Modifié: ${reason})`;

    if (data.clients[clientIndex].transactions && Array.isArray(data.clients[clientIndex].transactions)) {
      data.clients[clientIndex].transactions = data.clients[clientIndex].transactions.map((t: any) => {
        if (t.id === oldTx.id) {
          const baseDesc = (t.description || t.note || '').split(' (تعديل:')[0].split(' (Modifié:')[0];
          const baseNote = (t.note || '').split(' (تعديل:')[0].split(' (Modifié:')[0];
          return {
            ...t,
            amount: newAmount,
            type: newType,
            paymentMethod: newPaymentMethod,
            description: baseDesc + reasonNote,
            note: baseNote + reasonNote
          };
        }
        return t;
      });
    }

    if (data.clients[clientIndex].paymentHistory && Array.isArray(data.clients[clientIndex].paymentHistory)) {
      data.clients[clientIndex].paymentHistory = data.clients[clientIndex].paymentHistory.map((ph: any) => {
        if (ph.id === oldTx.id || (Math.abs((ph.amount || 0) - oldAmount) < 0.01 && Math.abs(new Date(ph.date).getTime() - new Date(oldTx.date).getTime()) < 60000)) {
          const baseMethod = (ph.method || '').split(' (تعديل:')[0].split(' (Modifié:')[0];
          return {
            ...ph,
            amount: newType === 'charge' ? -newAmount : newAmount,
            method: baseMethod + reasonNote
          };
        }
        return ph;
      });
    }

    storage.logActivity(
      'CUSTOMER',
      'update',
      isRtlValue 
        ? `تعديل دفعة للزبون ${editTransactionModal.client.name} من ${oldAmount} درهم إلى ${newAmount} درهم. السبب: ${reason}` 
        : `Modification opération pour ${editTransactionModal.client.name} de ${oldAmount} DH vers ${newAmount} DH. Raison: ${reason}`
    );

    storage.saveData(data);
    const updatedClient = data.clients[clientIndex];
    setEditTransactionModal(null);
    if (clientDetails && clientDetails.id === editTransactionModal.client.id) {
      setClientDetails(updatedClient);
    }
    toast.success(isRtlValue ? 'تم تعديل العملية والدين بنجاح' : 'Opération et dette modifiées avec succès');
    onRefresh();
  };

  const handleConfirmFullPay = () => {
    if (!fullPayConfirmModal) return;
    
    const data = storage.getData();
    const clientIndex = data.clients.findIndex((c: any) => c.id === fullPayConfirmModal.client.id);
    if (clientIndex === -1) return;

    const payAmount = Number(data.clients[clientIndex].debt) || fullPayConfirmModal.amount;
    if (payAmount <= 0) {
      toast(isRtlValue ? 'هذا الزبون ليس عليه أي دين لتسديده!' : 'Ce client n’a aucune dette à payer !', { icon: 'ℹ️' });
      setFullPayConfirmModal(null);
      return;
    }

    const transaction: TransactionRecord = {
      id: Date.now().toString(),
      date: new Date().toISOString(),
      type: 'payment',
      amount: payAmount,
      description: isRtlValue ? 'تسديد كامل الدين (تصفية)' : 'Règlement total de la dette',
      note: isRtlValue ? 'تسديد كامل الدين' : 'Solder toute la dette',
      paymentMethod: 'cash'
    };

    data.clients[clientIndex].debt = 0;

    if (!data.clients[clientIndex].transactions) {
      data.clients[clientIndex].transactions = [];
    }
    data.clients[clientIndex].transactions.unshift(transaction);

    if (!data.clients[clientIndex].paymentHistory) {
      data.clients[clientIndex].paymentHistory = [];
    }
    data.clients[clientIndex].paymentHistory.unshift({
      id: transaction.id,
      amount: payAmount,
      date: transaction.date,
      method: isRtlValue ? 'تسديد كامل الدين' : 'Règlement total de la dette'
    });

    storage.logActivity(
      'CUSTOMER',
      'update',
      isRtlValue 
        ? `تسديد وتصفية كامل دين الزبون ${fullPayConfirmModal.client.name} بقيمة ${payAmount} درهم` 
        : `Règlement total pour le client ${fullPayConfirmModal.client.name}: ${payAmount} DH`
    );

    storage.saveData(data);
    const updatedClient = data.clients[clientIndex];
    setFullPayConfirmModal(null);
    setAdjustDebtModal(null);
    if (clientDetails && clientDetails.id === fullPayConfirmModal.client.id) {
      setClientDetails(updatedClient);
    }
    toast.success(isRtlValue ? 'تمت تصفية وتسديد كامل الدين بنجاح! 🎉' : 'Dette soldée avec succès ! 🎉');
    onRefresh();
  };

  const handleAdjustDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget as HTMLFormElement);
    const amount = Number(formData.get('amount'));
    const type = formData.get('type') as 'add' | 'pay';
    const note = formData.get('note') as string;
    const paymentMethod = formData.get('paymentMethod') as string || 'cash';

    if (!amount || amount <= 0) return;

    const data = storage.getData();
    const clientIndex = data.clients.findIndex((c:any) => c.id === adjustDebtModal.id);
    if (clientIndex === -1) return;

    const transaction: TransactionRecord = {
      id: Date.now().toString(),
      date: new Date().toISOString(),
      type: type === 'add' ? 'charge' : 'payment',
      amount,
      description: note,
      note,
      paymentMethod
    };

    if (type === 'add') {
      data.clients[clientIndex].debt = Math.round(((Number(data.clients[clientIndex].debt) || 0) + amount) * 100) / 100;
    } else {
      const currentDebt = Number(data.clients[clientIndex].debt) || 0;
      if (amount > currentDebt && currentDebt > 0) {
        const confirmOverpay = window.confirm(
          isRtlValue
            ? `⚠️ تنبيه: المبلغ المدفوع (${amount} د.م) أكبر من الدين الحالي (${currentDebt.toFixed(2)} د.م)!\n\nهل تريد المتابعة؟ سيصبح الرصيد سالباً (${(currentDebt - amount).toFixed(2)} د.م)`
            : `⚠️ Attention: Le montant payé (${amount} DH) dépasse la dette actuelle (${currentDebt.toFixed(2)} DH)!\n\nVoulez-vous continuer? Le solde sera négatif (${(currentDebt - amount).toFixed(2)} DH)`
        );
        if (!confirmOverpay) return;
      }
      data.clients[clientIndex].debt = Math.round(((Number(data.clients[clientIndex].debt) || 0) - amount) * 100) / 100;
    }

    if (!data.clients[clientIndex].transactions) {
      data.clients[clientIndex].transactions = [];
    }
    data.clients[clientIndex].transactions.unshift(transaction);



    const clientName = data.clients[clientIndex]?.name || "";
    storage.logActivity(
      'CUSTOMER',
      'update',
      isRtlValue 
        ? `${type === 'add' ? 'زيادة دين' : 'تسوية دين'} للزبون ${clientName} بقيمة ${amount} درهم` 
        : `${type === 'add' ? 'Added debt' : 'Paid debt'} for client ${clientName} amount ${amount} DH`
    );

    storage.saveData(data);
    setAdjustDebtModal(null);
    if (clientDetails) {
        setClientDetails(data.clients[clientIndex]);
    }
    onRefresh();
  };

  const clientPurchasedProducts = useMemo(() => {
    if (!returnProductModal) return [];
    const sales = appData.sales || [];
    const clientSales = sales.filter((s: any) => 
      s.clientId === returnProductModal.id || 
      (returnProductModal.name && s.clientName === returnProductModal.name)
    );

    const purchasedProductIds = new Set<string>();
    const purchasedProductNames = new Set<string>();

    clientSales.forEach((sale: any) => {
      (sale.items || []).forEach((item: any) => {
        if (item.productId) purchasedProductIds.add(item.productId);
        if (item.name) purchasedProductNames.add(item.name);
      });
    });

    (appData.products || []).forEach((p: any) => {
      if (p.history && Array.isArray(p.history)) {
        p.history.forEach((h: any) => {
          if (h.clientName && h.clientName === returnProductModal.name && h.reason === 'sale') {
            purchasedProductIds.add(p.id);
          }
        });
      }
    });

    return (appData.products || []).filter((p: any) => purchasedProductIds.has(p.id) || purchasedProductNames.has(p.name));
  }, [returnProductModal, appData.sales, appData.products]);

  const availableProductsForClientReturn = useMemo(() => {
    if (showOnlyPurchased && clientPurchasedProducts.length > 0) {
      return clientPurchasedProducts;
    }
    return appData.products || [];
  }, [showOnlyPurchased, clientPurchasedProducts, appData.products]);

  const handleAddItemToReturnCart = () => {
    if (!returnProductId || !returnQty || !returnPrice) {
      toast.error(isRtlValue ? 'المرجو اختيار السلعة وتحديد الكمية والثمن.' : 'Please select a product, quantity, and price.');
      return;
    }

    const qtyNum = parseFloat(returnQty);
    const priceNum = parseFloat(returnPrice);

    if (isNaN(qtyNum) || qtyNum <= 0 || isNaN(priceNum) || priceNum < 0) {
      toast.error(isRtlValue ? 'الكمية والسعر يجب أن يكونا أكبر من 0.' : 'Quantity and price must be greater than 0.');
      return;
    }

    const prod = (appData.products || []).find((p: any) => p.id === returnProductId);
    if (!prod) {
      toast.error(isRtlValue ? 'السلعة غير موجودة.' : 'Product not found.');
      return;
    }

    setReturnCart(prev => {
      const existingIndex = prev.findIndex(item => item.productId === returnProductId);
      if (existingIndex > -1) {
        const updated = [...prev];
        const newQty = updated[existingIndex].qty + qtyNum;
        updated[existingIndex] = {
          ...updated[existingIndex],
          qty: newQty,
          price: priceNum,
          total: Math.round(newQty * priceNum * 100) / 100
        };
        return updated;
      } else {
        return [...prev, {
          id: Math.random().toString(36).substring(2, 9),
          productId: prod.id,
          name: prod.name,
          qty: qtyNum,
          price: priceNum,
          total: Math.round(qtyNum * priceNum * 100) / 100
        }];
      }
    });

    setReturnProductId("");
    setReturnProductSearch("");
    setReturnQty("1");
    setReturnPrice("");
  };

  const handleRemoveItemFromReturnCart = (id: string) => {
    setReturnCart(prev => prev.filter(item => item.id !== id));
  };

  const handleAddItemToWalkInReturnCart = () => {
    if (!walkInReturnProduct || !walkInReturnQty || !walkInReturnPrice) {
      toast.error(isRtlValue ? 'المرجو اختيار السلعة وتحديد الكمية والثمن.' : 'Please select a product, quantity, and price.');
      return;
    }

    const qtyNum = parseFloat(walkInReturnQty);
    const priceNum = parseFloat(walkInReturnPrice);

    if (isNaN(qtyNum) || qtyNum <= 0 || isNaN(priceNum) || priceNum < 0) {
      toast.error(isRtlValue ? 'الكمية والسعر يجب أن يكونا أكبر من 0.' : 'Quantity and price must be greater than 0.');
      return;
    }

    const prod = (appData.products || []).find((p: any) => p.id === walkInReturnProduct);
    if (!prod) {
      toast.error(isRtlValue ? 'السلعة غير موجودة.' : 'Product not found.');
      return;
    }

    setWalkInReturnCart(prev => {
      const existingIndex = prev.findIndex(item => item.productId === walkInReturnProduct);
      if (existingIndex > -1) {
        const updated = [...prev];
        const newQty = updated[existingIndex].qty + qtyNum;
        updated[existingIndex] = {
          ...updated[existingIndex],
          qty: newQty,
          price: priceNum,
          total: Math.round(newQty * priceNum * 100) / 100
        };
        return updated;
      } else {
        return [...prev, {
          id: Math.random().toString(36).substring(2, 9),
          productId: prod.id,
          name: prod.name,
          qty: qtyNum,
          price: priceNum,
          total: Math.round(qtyNum * priceNum * 100) / 100
        }];
      }
    });

    setWalkInReturnProduct("");
    setWalkInReturnSearch("");
    setWalkInReturnQty("1");
    setWalkInReturnPrice("");
  };

  const handleRemoveItemFromWalkInReturnCart = (id: string) => {
    setWalkInReturnCart(prev => prev.filter(item => item.id !== id));
  };

  const handleConfirmReturnProduct = () => {
    let itemsToReturn = [...returnCart];
    if (itemsToReturn.length === 0 && returnProductId && returnQty && returnPrice) {
      const qtyNum = parseFloat(returnQty);
      const priceNum = parseFloat(returnPrice);
      const prod = (appData.products || []).find((p: any) => p.id === returnProductId);
      if (prod && qtyNum > 0 && priceNum >= 0) {
        itemsToReturn.push({
          id: Math.random().toString(36).substring(2, 9),
          productId: prod.id,
          name: prod.name,
          qty: qtyNum,
          price: priceNum,
          total: Math.round(qtyNum * priceNum * 100) / 100
        });
      }
    }

    if (itemsToReturn.length === 0) {
      toast.error(isRtlValue ? 'المرجو إضافة سلعة واحدة على الأقل لقائمة الإرجاع.' : 'Please add at least one product to return.');
      return;
    }

    const grandTotalReturn = Math.round(itemsToReturn.reduce((sum, item) => sum + item.total, 0) * 100) / 100;

    const data = storage.getData();
    const clientIndex = data.clients.findIndex((c: any) => c.id === returnProductModal.id);
    if (clientIndex === -1) return;

    const currentEmployee = (() => {
      try {
        const d = storage.getData();
        const aid = d.activeUserId;
        return (d.users || []).find((u: any) => u.id === aid)?.username || 'admin';
      } catch (e) {
        return 'admin';
      }
    })();

    // 1. Update Product Stock for each returned item
    itemsToReturn.forEach((item) => {
      const productIndex = (data.products || []).findIndex((p: any) => p.id === item.productId);
      if (productIndex !== -1) {
        data.products[productIndex].qty += item.qty;
        const newHistoryRecord = {
          id: Math.random().toString(36).substr(2, 9),
          date: new Date().toISOString(),
          qtyChange: item.qty,
          reason: 'return' as any,
          employeeName: currentEmployee,
          clientName: returnProductModal.name,
          note: returnNote ? `إرجاع: ${returnNote}` : undefined
        };
        data.products[productIndex].history = [newHistoryRecord, ...(data.products[productIndex].history || [])];
      }
    });

    // 2. Create Return Sale record in data.sales
    const returnSaleId = Date.now().toString();
    const returnSale: Sale = {
      id: returnSaleId,
      total: grandTotalReturn,
      discount: 0,
      finalTotal: grandTotalReturn,
      paymentMethod: returnMode === 'debt' ? 'credit' : 'cash',
      type: 'return',
      clientId: returnProductModal.id,
      clientName: returnProductModal.name,
      employeeName: currentEmployee,
      items: itemsToReturn.map(i => ({
        productId: i.productId,
        name: i.name,
        qty: i.qty,
        price: i.price,
        costPrice: ((data.products || []).find((p: any) => p.id === i.productId)?.costPrice) || 0
      })),
      date: new Date().toISOString(),
      userId: storage.getData().activeUserId || "admin",
    };
    if (!data.sales) data.sales = [];
    data.sales.unshift(returnSale);

    // 3. Update Client Debt / Transactions
    const itemsSummaryStr = itemsToReturn.map(i => `${i.name} (${i.qty})`).join(', ');
    const transaction: TransactionRecord = {
      id: Date.now().toString(),
      date: new Date().toISOString(),
      type: 'payment',
      amount: grandTotalReturn,
      description: isRtlValue ? `إرجاع سلع: ${itemsSummaryStr}` : `Products return: ${itemsSummaryStr}`,
      note: returnNote || undefined,
      paymentMethod: returnMode === 'cash' ? 'cash' : 'transfer'
    };

    if (returnMode === 'debt') {
      data.clients[clientIndex].debt = Math.round(((Number(data.clients[clientIndex].debt) || 0) - grandTotalReturn) * 100) / 100;
    } else {
      const cashRefundTransaction: TransactionRecord = {
        id: (Date.now() + 1).toString(),
        date: new Date().toISOString(),
        type: 'payment',
        amount: grandTotalReturn,
        description: isRtlValue ? `استرداد نقدي مقابل إرجاع السلع` : `Cash refund for returned products`,
        note: isRtlValue ? 'تم استرداد المبلغ نقداً - لا يؤثر على الدين' : 'Cash refunded - no debt impact',
        paymentMethod: 'cash'
      };
      if (!data.clients[clientIndex].transactions) data.clients[clientIndex].transactions = [];
      data.clients[clientIndex].transactions.unshift(cashRefundTransaction);
    }

    if (!data.clients[clientIndex].transactions) data.clients[clientIndex].transactions = [];
    data.clients[clientIndex].transactions.unshift(transaction);

    // 4. Log Activity
    storage.logActivity(
      'CUSTOMER',
      'update',
      isRtlValue 
        ? `إرجاع سلع للزبون ${returnProductModal.name}: ${grandTotalReturn} درهم (${itemsToReturn.length} سلع)` 
        : `Product return for client ${returnProductModal.name}: ${grandTotalReturn} DH (${itemsToReturn.length} items)`
    );

    storage.saveData(data);
    setReturnProductModal(null);
    setReturnCart([]);
    setReturnProductId("");
    setReturnProductSearch("");
    setReturnQty("1");
    setReturnPrice("");
    setReturnNote("");
    setReturnMode('debt');
    if (clientDetails) {
      setClientDetails(data.clients[clientIndex]);
    }
    onRefresh();
    toast.success(isRtlValue ? 'تم إرجاع السلع بنجاح!' : 'Products returned successfully!');
  };

  const handleWalkInReturn = () => {
    let itemsToReturn = [...walkInReturnCart];
    if (itemsToReturn.length === 0 && walkInReturnProduct && walkInReturnQty && walkInReturnPrice) {
      const qtyNum = parseFloat(walkInReturnQty);
      const priceNum = parseFloat(walkInReturnPrice);
      const prod = (appData.products || []).find((p: any) => p.id === walkInReturnProduct);
      if (prod && qtyNum > 0 && priceNum >= 0) {
        itemsToReturn.push({
          id: Math.random().toString(36).substring(2, 9),
          productId: prod.id,
          name: prod.name,
          qty: qtyNum,
          price: priceNum,
          total: Math.round(qtyNum * priceNum * 100) / 100
        });
      }
    }

    if (itemsToReturn.length === 0) {
      toast.error(isRtlValue ? 'المرجو إضافة سلعة واحدة على الأقل لقائمة الإرجاع.' : 'Please add at least one product.');
      return;
    }

    const grandTotalReturn = Math.round(itemsToReturn.reduce((sum, item) => sum + item.total, 0) * 100) / 100;
    const data = storage.getData();

    itemsToReturn.forEach((item) => {
      const productIndex = (data.products || []).findIndex((p: any) => p.id === item.productId);
      if (productIndex !== -1) {
        data.products[productIndex].qty += item.qty;
        const newHistoryRecord = {
          id: Math.random().toString(36).substr(2, 9),
          date: new Date().toISOString(),
          qtyChange: item.qty,
          reason: 'return' as any,
          employeeName: 'admin',
          note: `زبون عابر: ${walkInReturnNote}`
        };
        data.products[productIndex].history = [newHistoryRecord, ...(data.products[productIndex].history || [])];
      }
    });

    const returnSaleId = Date.now().toString();
    const returnSale: Sale = {
      id: returnSaleId,
      total: grandTotalReturn,
      discount: 0,
      finalTotal: grandTotalReturn,
      paymentMethod: 'cash',
      type: 'return',
      walkInClientName: isRtlValue ? 'زبون عابر' : 'Walk-in Client',
      employeeName: 'admin',
      items: itemsToReturn.map(i => ({
        productId: i.productId,
        name: i.name,
        qty: i.qty,
        price: i.price,
        costPrice: ((data.products || []).find((p: any) => p.id === i.productId)?.costPrice) || 0
      })),
      date: new Date().toISOString(),
      userId: storage.getData().activeUserId || "admin",
    };
    if (!data.sales) data.sales = [];
    data.sales.unshift(returnSale);

    storage.logActivity(
      'CUSTOMER',
      'update',
      isRtlValue 
        ? `إرجاع سلع من زبون عابر: بقيمة ${grandTotalReturn} درهم (${itemsToReturn.length} سلع)` 
        : `Product return from walk-in client: ${grandTotalReturn} DH (${itemsToReturn.length} items)`
    );

    storage.saveData(data);
    setShowWalkInReturnModal(false);
    setWalkInReturnCart([]);
    setWalkInReturnProduct("");
    setWalkInReturnSearch("");
    setWalkInReturnQty("1");
    setWalkInReturnPrice("");
    setWalkInReturnNote("");
    onRefresh();
    toast.success(isRtlValue ? 'تم إرجاع السلع بنجاح!' : 'Products returned successfully!');
  };

  const handleStartEditInvoicePrices = (sale: any) => {
    setIsEditingInvoicePrices(true);
    setEditedInvoiceItems(JSON.parse(JSON.stringify(sale.items || [])));
    setEditedDiscount(Number(sale.discount) || 0);
  };

  const handleSaveInvoicePrices = () => {
    if (!viewingInvoice) return;

    for (const item of editedInvoiceItems) {
      if (isNaN(item.price) || item.price < 0 || isNaN(item.qty) || item.qty <= 0) {
        toast.error(isRtlValue ? 'المرجو التأكد من كتابة كميات وأسعار صحيحة.' : 'Please ensure valid quantities and prices.');
        return;
      }
    }

    const data = storage.getData();
    const sales = data.sales || [];
    const saleIndex = sales.findIndex((s: any) => s.id === viewingInvoice.id);
    if (saleIndex === -1) {
      toast.error(isRtlValue ? 'الفاتورة غير موجودة في سجل المبيعات.' : 'Invoice not found in sales history.');
      return;
    }

    const oldSale = sales[saleIndex];
    const oldFinalTotal = oldSale.finalTotal ?? (oldSale.total || (oldSale.items || []).reduce((sum: number, i: any) => sum + (i.price * i.qty), 0));

    const newSubtotal = editedInvoiceItems.reduce((sum: number, item: any) => sum + (parseFloat(item.price || 0) * parseFloat(item.qty || 0)), 0);
    const newFinalTotal = Math.max(0, newSubtotal - (parseFloat(editedDiscount as any) || 0));
    const difference = Math.round((newFinalTotal - oldFinalTotal) * 100) / 100;

    // Update sale object in storage
    const updatedSale: Sale = {
      ...oldSale,
      items: editedInvoiceItems.map(item => ({
        ...item,
        price: parseFloat(item.price || 0),
        qty: parseFloat(item.qty || 0)
      })),
      total: Math.round(newSubtotal * 100) / 100,
      discount: parseFloat(editedDiscount as any) || 0,
      finalTotal: Math.round(newFinalTotal * 100) / 100
    };
    data.sales[saleIndex] = updatedSale;

    // Update Client Debt if credit sale
    const targetClientId = oldSale.clientId || (clientDetails?.id);
    let clientIndex = -1;
    if (targetClientId) {
      clientIndex = (data.clients || []).findIndex((c: any) => c.id === targetClientId);
    } else if (oldSale.clientName) {
      clientIndex = (data.clients || []).findIndex((c: any) => c.name === oldSale.clientName);
    }

    if (clientIndex !== -1 && oldSale.paymentMethod === 'credit' && difference !== 0) {
      const currentDebt = Number(data.clients[clientIndex].debt) || 0;
      data.clients[clientIndex].debt = Math.round((currentDebt + difference) * 100) / 100;

      const diffText = difference < 0 
        ? (isRtlValue ? `تخفيض ${Math.abs(difference)} درهم` : `Discount -${Math.abs(difference)} DH`)
        : (isRtlValue ? `زيادة +${difference} درهم` : `Increase +${difference} DH`);

      const adjustmentTx: TransactionRecord = {
        id: Date.now().toString(),
        date: new Date().toISOString(),
        type: 'payment',
        amount: Math.abs(difference),
        description: isRtlValue 
          ? `تعديل أثمنة الفاتورة #${getInvoiceNum(oldSale.id)} (${diffText})` 
          : `Price edit for invoice #${getInvoiceNum(oldSale.id)} (${diffText})`,
        note: isRtlValue ? 'تم إعادة حساب الدين تلقائياً' : 'Debt recalculated automatically'
      };

      if (!data.clients[clientIndex].transactions) data.clients[clientIndex].transactions = [];
      data.clients[clientIndex].transactions.unshift(adjustmentTx);
    }

    storage.logActivity(
      'CUSTOMER',
      'update',
      isRtlValue 
        ? `تعديل أثمنة الفاتورة #${getInvoiceNum(oldSale.id)}: الفرق (${difference} درهم)` 
        : `Invoice #${getInvoiceNum(oldSale.id)} prices updated: diff (${difference} DH)`
    );

    storage.saveData(data);

    setViewingInvoice(updatedSale);
    setIsEditingInvoicePrices(false);

    if (clientDetails && clientIndex !== -1) {
      setClientDetails(data.clients[clientIndex]);
    }

    onRefresh();
    toast.success(
      difference < 0 
        ? (isRtlValue ? `تم خفض الثمن وخصم ${Math.abs(difference)} درهم من دين الزبون بنجاح!` : `Prices updated! ${Math.abs(difference)} DH deducted from debt.`)
        : (isRtlValue ? 'تم حفظ التعديلات وإعادة حساب الدين بنجاح!' : 'Invoice prices updated and debt recalculated successfully!')
    );
  };

  const StatCard = ({ icon: Icon, title, value, colorClass }: any) => (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center gap-4 shadow-sm hover:shadow-md transition-shadow">
      <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center", colorClass)}>
        <Icon className="w-6 h-6" />
      </div>
      <div>
        <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mb-1">{title}</p>
        <h3 className="text-2xl font-black text-slate-900">{value}</h3>
      </div>
    </div>
  );

  return (
    <div className="p-6 max-w-[1400px] mx-auto animate-fade-in space-y-6" dir={isRtlValue ? 'rtl' : 'ltr'}>
      
      {/* Header & Stats */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 flex items-center gap-2">
            <Users className="w-7 h-7 text-primary" />{t('clients_management')}</h1>
          <p className="text-slate-500 text-sm mt-1">{t('clients_management_desc')}</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={handleExportExcel} className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 transition-all font-bold text-sm shadow-sm hover:shadow-md group">
            <Download className="w-5 h-5 text-emerald-600 group-hover:scale-110 transition-transform" />
            {isRtlValue ? 'تصدير Excel' : 'Export Excel'}
          </button>
          <button onClick={() => setShowWalkInReturnModal(true)} className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-indigo-600 text-white hover:bg-indigo-700 transition-all font-bold shadow-lg shadow-indigo-600/20 uppercase tracking-widest text-xs">
            <ArrowLeftRight className="w-4 h-4" />{isRtlValue ? "إرجاع — زبون عابر" : "RETOUR — CLIENT DE PASSAGE"}</button>
          <button onClick={openAddModal} className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary text-white hover:bg-primary/90 transition-all font-bold shadow-lg shadow-primary/20">
            <Plus className="w-4 h-4" />{t('add_client')}</button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <StatCard icon={Users} title={t('total_clients_label')} value={totalClients} colorClass="bg-emerald-500/10 text-emerald-500" />
        <StatCard icon={DollarSign} title={t('total_clients_debt_label')} value={true ? <span dir="ltr">{formatNumber(totalClientDebt)} {t('mad')}</span> : '***'} colorClass="bg-red-500/10 text-red-500" />
      </div>

      {/* Filters and Search */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row gap-4 items-center justify-between shadow-sm">
        <div className="relative w-full md:max-w-md">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
          <input 
            type="text" 
            placeholder={t('search_client')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-4 pr-12 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:border-primary outline-none font-medium"
          />
        </div>
      </div>

      {/* Clients Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {filteredClients.length === 0 ? (
          <div className="col-span-full bg-white border border-slate-200 rounded-2xl p-12 text-center flex flex-col items-center gap-3">
            <Archive className="w-16 h-16 opacity-20 text-slate-500" />
            <p className="font-bold text-xl text-slate-700">{t('no_clients_found').split('.')[0]}</p>
            <p className="text-slate-500">{t('no_clients_found')}</p>
          </div>
        ) : (
          filteredClients.map((c: any) => (
            <div key={c.id} className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm hover:shadow-xl hover:shadow-primary/5 transition-all flex flex-col h-full relative group">
              {/* Delete button (top left, visible on hover) */}
              <button onClick={() => handleDeleteClient(c.id)} className="absolute top-4 left-4 p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl opacity-0 group-hover:opacity-100 transition-all z-10 cursor-pointer">
                <Trash2 className="w-4 h-4" />
              </button>

              {/* Edit button (top left, visible on hover) */}
              <button onClick={() => openEditModal(c)} className="absolute top-4 left-12 p-2 text-slate-300 hover:text-emerald-500 hover:bg-emerald-50 rounded-xl opacity-0 group-hover:opacity-100 transition-all z-10 cursor-pointer">
                <Edit2 className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-4 mb-6">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex flex-col items-center justify-center font-black leading-tight border border-indigo-100 shrink-0 uppercase">
                  {c.name.substring(0, 2)}
                </div>
                <div>
                  <h3 className="text-xl font-black text-slate-800 line-clamp-1">{c.name}</h3>
                  <div className="flex items-center gap-3 mt-1">
                    <span className={cn(
                      "inline-flex items-center justify-center px-3 py-1.5 rounded-lg text-sm font-black uppercase tracking-wider",
                      (c.debt || 0) > 0 
                        ? "bg-red-50 text-red-600 border border-red-200 shadow-sm shadow-red-100" 
                        : "bg-emerald-50 text-emerald-600 border border-emerald-200 shadow-sm shadow-emerald-100"
                    )}>
                      <span dir="ltr" className="text-base sm:text-lg">{formatNumber(Math.abs(c.debt || 0))} {t('mad')}</span>
                    </span>
                    {(c.debt || 0) > 0 && <span className="text-xs font-black text-red-500 uppercase">{t('unpaid_credit')}</span>}
                    {(c.debt || 0) <= 0 && <span className="text-xs font-black text-emerald-600 uppercase">{isRtlValue ? 'لا يوجد دين' : 'SANS DETTE'}</span>}
                  </div>
                </div>
              </div>

              {/* Client Info */}
              <div className="space-y-3 mb-6 flex-1">
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-lg bg-slate-50 flex items-center justify-center shrink-0 mt-0.5 text-slate-400">
                    <span className="text-[10px] font-black">📞</span>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('contact_col')}</p>
                    <p className="text-sm font-bold text-slate-700 font-mono" dir="ltr">{c.phone || '—'}</p>
                  </div>
                </div>
                {c.address && (
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-lg bg-slate-50 flex items-center justify-center shrink-0 mt-0.5 text-slate-400">
                      <span className="text-[10px] font-black">📍</span>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{isRtlValue ? 'العنوان' : 'Address'}</p>
                      <p className="text-sm font-bold text-slate-700 line-clamp-2">{c.address}</p>
                    </div>
                  </div>
                )}
                {c.notes && (
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-lg bg-slate-50 flex items-center justify-center shrink-0 mt-0.5 text-slate-400">
                      <span className="text-[10px] font-black">📝</span>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{isRtlValue ? 'ملاحظات' : 'Notes'}</p>
                      <p className="text-xs font-bold text-slate-600 italic line-clamp-2">{c.notes}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Actions Grid */}
              <div className="grid grid-cols-3 gap-2 mt-auto border-t border-slate-100 pt-4">
                <button 
                  onClick={() => setAdjustDebtModal(c)}
                  className="flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl bg-amber-50 text-amber-600 hover:bg-amber-100 transition-colors border border-amber-100/50 hover:border-amber-200 w-full cursor-pointer"
                >
                  <DollarSign className="w-4 h-4" />
                  <span className="text-[9.5px] font-black uppercase tracking-wider text-center leading-tight">
                    {t('manage_debts')}
                  </span>
                </button>
                <button 
                  onClick={() => setClientDetails(c)}
                  className="flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-indigo-600 transition-colors border border-slate-200 hover:border-indigo-200 w-full cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  <span className="text-[9.5px] font-black uppercase tracking-wider text-center leading-tight">
                    {t('details_and_archive')}
                  </span>
                </button>
                <button 
                  onClick={() => setDetailedThermalClient(c)}
                  className="flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors border border-blue-200 hover:border-blue-300 w-full cursor-pointer shadow-sm group/btn"
                  title={isRtlValue ? 'كشف حساب مفصل' : 'Relevé Détaillé'}
                >
                  <FileText className="w-4 h-4 text-blue-600 group-hover/btn:scale-110 transition-transform" />
                  <span className="text-[9.5px] font-black uppercase tracking-wider text-center leading-tight">
                    {isRtlValue ? 'كشف مفصل' : 'Relevé Détaillé'}
                  </span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Client Details & History Modal */}
      <AnimatePresence>
        {clientDetails && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setClientDetails(null)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }} className="relative w-full max-w-4xl max-h-[90vh] flex flex-col bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden" dir={isRtlValue ? 'rtl' : 'ltr'}>
              
              {/* Redesigned Modal Header */}
              <div className="p-6 border-b border-slate-200 flex items-start justify-between shrink-0 bg-slate-50/30">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-indigo-600 mb-1">
                    {isRtlValue ? 'ملف الزبون' : 'PROFIL DU CLIENT'}
                  </p>
                  <h3 className="text-3xl font-black text-slate-900 leading-tight uppercase tracking-tight">
                    {clientDetails.name}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => setDetailedThermalClient(clientDetails)}
                    className="px-3 py-1.5 bg-blue-50 border border-blue-200 text-blue-600 hover:bg-blue-100 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                    title={isRtlValue ? 'كشف حساب مفصل' : 'Relevé Détaillé'}
                  >
                    <FileText className="w-4 h-4 text-blue-600" />
                    <span>{isRtlValue ? 'كشف مفصل' : 'Relevé Détaillé'}</span>
                  </button>
                  <button 
                    onClick={() => openEditModal(clientDetails)}
                    className="p-2 hover:bg-slate-200 rounded-full text-slate-500 hover:text-indigo-600 transition-colors cursor-pointer"
                    title={t('edit')}
                  >
                    <Edit2 className="w-5 h-5" />
                  </button>
                  <button onClick={() => setClientDetails(null)} className="p-2 hover:bg-slate-200 rounded-full text-slate-500 transition-colors cursor-pointer">
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Scrollable Content */}
              <div className="p-6 overflow-y-auto custom-scrollbar flex-1 space-y-8 bg-slate-50/30">
                
                {/* Stats Grid */}
                {(() => {
                  const transactions = getClientTransactions(clientDetails, appData.sales || []);
                  
                  // Total Accumulé: charges + immediate sales - immediate returns
                  const totalAccumule = transactions
                    .filter((tx: any) => tx.type === 'charge' || tx.type === 'partial_charge' || tx.type === 'immediate')
                    .reduce((sum: number, tx: any) => sum + tx.amount, 0)
                    - transactions
                    .filter((tx: any) => tx.type === 'immediate_return')
                    .reduce((sum: number, tx: any) => sum + tx.amount, 0);

                  // Total Payé: payments + immediate sales - immediate returns
                  const totalPaye = transactions
                    .filter((tx: any) => tx.type === 'payment' || tx.type === 'immediate' || tx.type === 'partial_charge')
                    .reduce((sum: number, tx: any) => sum + (tx.type === 'partial_charge' ? (tx.advance || 0) : tx.amount), 0)
                    - transactions
                    .filter((tx: any) => tx.type === 'immediate_return')
                    .reduce((sum: number, tx: any) => sum + tx.amount, 0);

                  const soldeRestant = clientDetails.debt || 0;

                  return (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                        {/* Stat Card 1 */}
                        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow">
                          <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">
                            {isRtlValue ? 'إجمالي المتراكم' : 'TOTAL ACCUMULÉ'}
                          </div>
                          <h4 className="text-2xl font-black text-slate-900">
                            <span dir="ltr">{formatNumber(totalAccumule)} DH</span>
                          </h4>
                        </div>

                        {/* Stat Card 2 */}
                        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow">
                          <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">
                            {isRtlValue ? 'إجمالي المدفوع' : 'TOTAL PAYÉ'}
                          </div>
                          <h4 className="text-2xl font-black text-emerald-500">
                            <span dir="ltr">{formatNumber(totalPaye)} DH</span>
                          </h4>
                        </div>

                        {/* Stat Card 3 */}
                        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow">
                          <div className="text-[10px] font-black text-indigo-600 uppercase tracking-widest mb-2">
                            {isRtlValue ? 'الرصيد المتبقي' : 'SOLDE RESTANT'}
                          </div>
                          <h4 className="text-2xl font-black text-red-500">
                            <span dir="ltr">{formatNumber(soldeRestant)} DH</span>
                          </h4>
                        </div>
                      </div>

                      {/* Info Cards Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow">
                          <div className="flex items-center gap-2 mb-2 text-indigo-600">
                            <Phone className="w-4 h-4" />
                            <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                              {isRtlValue ? 'رقم الهاتف' : 'TÉLÉPHONE'}
                            </div>
                          </div>
                          <div className="text-sm font-black text-slate-800 mt-1 font-mono">
                            {clientDetails.phone || '—'}
                          </div>
                        </div>

                        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow">
                          <div className="flex items-center gap-2 mb-2 text-indigo-600">
                            <MapPin className="w-4 h-4" />
                            <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                              {isRtlValue ? 'العنوان' : 'ADRESSE'}
                            </div>
                          </div>
                          <div className="text-sm font-black text-slate-800 mt-1 truncate" title={clientDetails.address}>
                            {clientDetails.address || '—'}
                          </div>
                        </div>

                        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow">
                          <div className="flex items-center gap-2 mb-2 text-indigo-600">
                            <Calendar className="w-4 h-4" />
                            <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                              {isRtlValue ? 'تاريخ الاستحقاق' : "DATE D'ÉCHÉANCE"}
                            </div>
                          </div>
                          <div className="text-sm font-black text-slate-800 mt-1">
                            {clientDetails.dueDate || '—'}
                          </div>
                        </div>
                      </div>

                      {/* Transactions History Header */}
                      <div className="flex items-center justify-between pt-4 pb-2">
                        <h4 className="font-black text-slate-500 uppercase tracking-widest text-xs">
                          {isRtlValue ? 'التاريخ المالي' : 'HISTORIQUE FINANCIER'}
                        </h4>
                      </div>

                      {/* Transactions Custom Cards List */}
                      <div className="space-y-3">
                        {transactions.length === 0 ? (
                          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-500 font-bold shadow-sm">
                            {t('no_previous_transactions')}
                          </div>
                        ) : (
                          transactions.map((tx: any) => {
                            const matchingSale = tx.sale || appData.sales?.find(s => s.id === tx.id);
                            
                            const isCharge = tx.type === 'charge' || tx.type === 'partial_charge';
                            const isPayment = tx.type === 'payment' || tx.type === 'immediate_return';
                            const isImmediateReturn = tx.type === 'immediate_return';

                            return (
                              <div 
                                key={tx.id} 
                                className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-slate-300 transition-all flex flex-col gap-4 shadow-sm"
                              >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                  <div>
                                    <div className="flex items-center gap-2 mb-2">
                                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                                        {tx.source === 'sale' ? (isRtlValue ? 'فاتورة' : 'FACTURE') : (isRtlValue ? 'إيصال' : 'REÇU')} {tx.source === 'sale' ? `#${getInvoiceNum(tx.id)}` : ''}
                                      </span>
                                    </div>
                                    <h4 className={cn(
                                      "text-2xl font-black mb-2",
                                      isCharge ? "text-red-500" : (isPayment ? "text-emerald-500" : "text-slate-800")
                                    )}>
                                      <span dir="ltr">
                                        {isCharge ? '-' : (isPayment ? '+' : '')}
                                        {formatNumber(tx.amount)} DH
                                      </span>
                                    </h4>
                                    <div className="flex items-center gap-2 text-slate-500 text-xs font-bold">
                                      <Calendar className="w-3.5 h-3.5" />
                                      <span dir="ltr">{new Date(tx.date).toLocaleString('fr-FR')}</span>
                                    </div>
                                    {(tx.description || tx.note) && (
                                      <p className="text-xs text-slate-700 font-medium mt-3 bg-slate-50 p-2 rounded-lg border border-slate-100 inline-block">
                                        {tx.description || tx.note}
                                      </p>
                                    )}
                                  </div>

                                  <div className="flex items-center sm:self-center gap-3 border-t sm:border-t-0 pt-3 sm:pt-0">
                                    {matchingSale && (
                                      <button 
                                        onClick={() => setViewingInvoice(matchingSale)}
                                        className="p-2.5 hover:bg-slate-100 text-slate-600 rounded-xl transition-all cursor-pointer"
                                        title={isRtlValue ? 'عرض الفاتورة' : 'Voir Facture'}
                                      >
                                        <Eye className="w-5 h-5" />
                                      </button>
                                    )}
                                    {!matchingSale && (
                                      <button 
                                        onClick={() => setEditTransactionModal({ tx, client: clientDetails })}
                                        className="p-2.5 hover:bg-indigo-50 text-indigo-600 rounded-xl transition-all cursor-pointer border border-transparent hover:border-indigo-200"
                                        title={isRtlValue ? 'تعديل السجل والدين' : 'Modifier le montant / opération'}
                                      >
                                        <Edit2 className="w-5 h-5" />
                                      </button>
                                    )}
                                    <button 
                                      onClick={() => {
                                        if (matchingSale) {
                                          handlePrintInvoice(matchingSale);
                                        } else {
                                          handlePrintPaymentReceipt(tx);
                                        }
                                      }}
                                      className="p-2.5 hover:bg-emerald-50 text-slate-600 hover:text-emerald-600 rounded-xl transition-all cursor-pointer border border-transparent hover:border-emerald-200"
                                      title={isRtlValue ? 'طباعة A4' : 'Imprimer A4'}
                                    >
                                      <Printer className="w-5 h-5" />
                                    </button>

                                    <button 
                                      onClick={() => {
                                        if (matchingSale) {
                                          handlePrintInvoice(matchingSale, true);
                                        } else {
                                          // Thermal for payment receipt if supported
                                          handlePrintPaymentReceipt(tx);
                                        }
                                      }}
                                      className="p-2.5 hover:bg-amber-50 text-slate-600 hover:text-amber-600 rounded-xl transition-all cursor-pointer border border-transparent hover:border-amber-200"
                                      title={isRtlValue ? 'طباعة حرارية' : 'Impression Thermique'}
                                    >
                                      <Receipt className="w-5 h-5" />
                                    </button>
                                  </div>
                                </div>
                                
                                {matchingSale && matchingSale.items && matchingSale.items.length > 0 && (
                                  <details className="mt-1 border-t border-slate-100 pt-3 group">
                                    <summary className="text-[10px] font-black text-indigo-500 hover:text-indigo-700 uppercase tracking-wider mb-2 cursor-pointer list-none flex items-center justify-between">
                                      {isRtlValue ? 'تفاصيل العملية' : 'Détails de l\'opération'}
                                      <span className="text-indigo-400 group-open:rotate-180 transition-transform duration-200">▼</span>
                                    </summary>
                                    <div className="space-y-2 pt-2">
                                      {matchingSale.items.map((item: any, idx: number) => (
                                        <div key={idx} className="flex items-center justify-between text-xs bg-slate-50 p-2 rounded-lg border border-slate-100">
                                          <span className="font-bold text-slate-700">{item.name} {item.supplier && <span className="text-[10px] text-slate-400 font-bold italic">({item.supplier})</span>}</span>
                                          <div className="flex items-center gap-3 text-slate-500 font-medium">
                                            <span>{item.qty} x <span dir="ltr">{formatNumber(item.price)} {t('mad')}</span></span>
                                            <span className="font-black text-slate-800 text-right min-w-[70px]">
                                              <span dir="ltr">{formatNumber(item.qty * item.price)} {t('mad')}</span>
                                            </span>
                                          </div>
                                        </div>
                                      ))}
                                      {/* Sous-total / Remise / Total */}
                                      <div className="border-t border-dashed border-slate-200 pt-2 mt-1 space-y-1">
                                        <div className="flex items-center justify-between text-xs text-slate-500 font-semibold px-1">
                                          <span>{isRtlValue ? 'المجموع الفرعي' : 'Sous-total'}</span>
                                          <span dir="ltr">{formatNumber(matchingSale.total > 0 ? Math.abs(matchingSale.total) : matchingSale.items.reduce((s: number, i: any) => s + i.price * i.qty, 0))} DH</span>
                                        </div>
                                        {matchingSale.discount > 0 && (
                                          <div className="flex items-center justify-between text-xs font-black px-1">
                                            <span className="text-emerald-600">{isRtlValue ? '🎁 الخصم' : '🎁 Remise'}</span>
                                            <span dir="ltr" className="text-emerald-600">-{formatNumber(matchingSale.discount)} DH</span>
                                          </div>
                                        )}
                                        <div className="flex items-center justify-between text-sm font-black text-slate-900 bg-slate-100 rounded-lg px-2 py-1.5 mt-1">
                                          <span>{isRtlValue ? 'الإجمالي النهائي' : 'TOTAL NET'}</span>
                                          <span dir="ltr">{formatNumber(Math.abs(matchingSale.finalTotal ?? matchingSale.total))} DH</span>
                                        </div>
                                      </div>
                                    </div>
                                  </details>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </>
                  );
                })()}

              </div>

              {/* Redesigned Footer Bottom buttons */}
              <div className="p-6 border-t border-slate-200 bg-white flex flex-col sm:flex-row gap-4 shrink-0">
                <button 
                  onClick={() => setDetailedThermalClient(clientDetails)}
                  className="flex-1 py-3 px-3 bg-white text-blue-700 border border-blue-200 hover:border-blue-500 hover:bg-blue-50/50 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
                  title={isRtlValue ? 'كشف حساب زبون مفصل' : 'Relevé Détaillé'}
                >
                  <FileText className="w-4 h-4 text-blue-600" />
                  <span>{isRtlValue ? 'كشف مفصل' : 'RELEVÉ DÉTAILLÉ'}</span>
                </button>

                <button 
                  onClick={() => handlePrintStatement('a4')}
                  className="flex-1 py-3 px-3 bg-white text-slate-800 border border-slate-200 hover:border-indigo-500 hover:bg-indigo-50/30 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
                  title={isRtlValue ? 'كشف حساب ورقة A4' : 'Relevé A4'}
                >
                  <Printer className="w-4 h-4 text-indigo-600" />
                  <span>{isRtlValue ? 'كشف A4' : 'RELEVÉ A4'}</span>
                </button>

                <button 
                  onClick={() => setDetailedThermalClient(clientDetails)}
                  className="flex-1 py-3 px-3 bg-white text-slate-800 border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/30 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
                  title={isRtlValue ? 'كشف حساب في التوصيل الحراري (80mm)' : 'Relevé Ticket 80mm'}
                >
                  <Receipt className="w-4 h-4 text-emerald-600" />
                  <span>{isRtlValue ? 'كشف حراري' : 'TICKET 80MM'}</span>
                </button>
                
                <button 
                  onClick={() => setReturnProductModal(clientDetails)}
                  className="flex-1 py-4 px-4 bg-indigo-600 text-white hover:bg-indigo-700 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-3 transition-all cursor-pointer shadow-md shadow-indigo-600/20"
                >
                  <ArrowLeftRight className="w-5 h-5" />
                  {isRtlValue ? 'إرجاع سلعة' : 'RETOUR DE PRODUIT'}
                </button>

                <button 
                  onClick={() => setAdjustDebtModal(clientDetails)}
                  className="flex-1 py-3 px-4 bg-primary text-white hover:bg-primary/95 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md shadow-primary/20 transition-all cursor-pointer"
                >
                  <DollarSign className="w-4 h-4" />
                  {isRtlValue ? 'تسديد الدين' : 'PAYER LA DETTE'}
                </button>

                {Number(clientDetails.debt) > 0 && (
                  <button 
                    onClick={() => setFullPayConfirmModal({ client: clientDetails, amount: Number(clientDetails.debt || 0) })}
                    className="flex-1 py-3 px-4 bg-emerald-600 text-white hover:bg-emerald-700 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition-all cursor-pointer animate-pulse"
                  >
                    <CheckCircle className="w-4 h-4" />
                    {isRtlValue ? '⚡ تصفية كامل الدين' : '⚡ SOLDER TOUT'}
                  </button>
                )}
              </div>

            </motion.div>
          </div>
        )}

        {/* Viewing / Editing Invoice Details Modal */}
        {viewingInvoice && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              onClick={() => {
                setViewingInvoice(null);
                setIsEditingInvoicePrices(false);
              }} 
              className="absolute inset-0 bg-black/60 backdrop-blur-sm" 
            />
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }} 
              animate={{ scale: 1, opacity: 1, y: 0 }} 
              exit={{ scale: 0.95, opacity: 0, y: 20 }} 
              className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]" 
              dir={isRtlValue ? 'rtl' : 'ltr'}
            >
              {/* Modal Header */}
              <div className="p-5 border-b border-slate-200 bg-slate-50/50 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
                    <FileText className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                      {isRtlValue ? 'تفاصيل الفاتورة' : 'Détails de la Facture'}
                    </h3>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">#{viewingInvoice.id}</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  {!isEditingInvoicePrices ? (
                    <button
                      type="button"
                      onClick={() => handleStartEditInvoicePrices(viewingInvoice)}
                      className="py-1.5 px-3 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      {isRtlValue ? 'تعديل الأثمنة' : 'Modifier prix'}
                    </button>
                  ) : (
                    <span className="py-1 px-3 bg-amber-500 text-white rounded-full text-[10px] font-black uppercase tracking-wider animate-pulse">
                      {isRtlValue ? 'وضع التعديل' : 'Mode édition'}
                    </span>
                  )}
                  <button 
                    onClick={() => {
                      setViewingInvoice(null);
                      setIsEditingInvoicePrices(false);
                    }} 
                    className="p-2 hover:bg-slate-200 rounded-full text-slate-500 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-6 overflow-y-auto custom-scrollbar flex-1 space-y-4">
                {/* Meta details */}
                <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50 border border-slate-100 rounded-2xl p-3.5">
                  <div>
                    <span className="text-slate-400 block font-bold">{isRtlValue ? 'الزبون' : 'Client'}</span>
                    <span className="text-slate-800 font-extrabold">{clientDetails?.name || viewingInvoice.clientName || (isRtlValue ? 'زبون عابر' : 'Client Passage')}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-bold">{isRtlValue ? 'التاريخ والوقت' : 'Date & Heure'}</span>
                    <span className="text-slate-800 font-bold" dir="ltr">{new Date(viewingInvoice.date).toLocaleString('fr-FR')}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-bold">{isRtlValue ? 'طريقة الدفع' : 'Moyen de Paiement'}</span>
                    <span className="text-slate-800 font-black uppercase flex items-center gap-1">
                      {viewingInvoice.paymentMethod}
                      {viewingInvoice.paymentMethod === 'credit' && (
                        <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                          {isRtlValue ? 'كريدي' : 'Crédit'}
                        </span>
                      )}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-bold">{isRtlValue ? 'المستخدم' : 'Vendeur'}</span>
                    <span className="text-slate-800 font-bold">{viewingInvoice.employeeName || 'Admin'}</span>
                  </div>
                </div>

                {isEditingInvoicePrices && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs font-bold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                    <span>
                      {isRtlValue 
                        ? 'يمكنك تخفيض أو تغيير ثمن أي سلعة. سيتم إعادة حساب إجمالي الفاتورة وتعديل دين الزبون تلقائياً.' 
                        : 'Change item prices. Total invoice amount and client debt will be recalculated.'}
                    </span>
                  </div>
                )}

                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-2 flex items-center justify-between">
                    <span>{isRtlValue ? 'المواد المشتراة' : 'Articles'}</span>
                    {isEditingInvoicePrices && (
                      <span className="text-[10px] text-amber-700 font-bold">
                        {isRtlValue ? 'قم بتعديل الثمن في الخانات المضيئة' : 'Edit unit prices in highlighted inputs'}
                      </span>
                    )}
                  </h4>
                  <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200">
                        <tr>
                          <th className="p-3 text-right font-black text-slate-500 uppercase">{isRtlValue ? 'المادة' : 'Désignation'}</th>
                          <th className="p-3 text-center font-black text-slate-500 uppercase">{isRtlValue ? 'الكمية' : 'Qté'}</th>
                          <th className="p-3 text-center font-black text-slate-500 uppercase">{isRtlValue ? 'الثمن للوحدة' : 'Prix Unitaire'}</th>
                          <th className="p-3 text-left font-black text-slate-500 uppercase">{isRtlValue ? 'الإجمالي' : 'Total'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {!isEditingInvoicePrices ? (
                          (viewingInvoice.items || []).map((item: any, idx: number) => (
                            <tr key={idx} className="hover:bg-slate-50/50">
                              <td className="p-3 font-bold text-slate-800 text-right">{item.name}</td>
                              <td className="p-3 text-center text-slate-800 font-bold">{item.qty}</td>
                              <td className="p-3 text-center text-slate-800 font-bold" dir="ltr">{formatNumber(item.price)} DH</td>
                              <td className="p-3 text-left text-slate-900 font-extrabold" dir="ltr">{formatNumber(item.qty * item.price)} DH</td>
                            </tr>
                          ))
                        ) : (
                          editedInvoiceItems.map((item: any, idx: number) => (
                            <tr key={idx} className="bg-amber-50/30 hover:bg-amber-50/60 transition-colors">
                              <td className="p-2.5 font-bold text-slate-800 text-right">{item.name}</td>
                              <td className="p-2.5 text-center font-bold">
                                <input
                                  type="number"
                                  value={item.qty}
                                  min="0.1"
                                  step="0.1"
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value);
                                    const updated = [...editedInvoiceItems];
                                    updated[idx].qty = isNaN(val) ? 0 : val;
                                    setEditedInvoiceItems(updated);
                                  }}
                                  className="w-16 p-1.5 bg-white border border-amber-300 rounded-lg text-xs font-bold text-center focus:outline-none focus:ring-2 focus:ring-amber-500"
                                />
                              </td>
                              <td className="p-2.5 text-center">
                                <div className="inline-flex items-center gap-1">
                                  <input
                                    type="number"
                                    value={item.price}
                                    min="0"
                                    step="0.1"
                                    onChange={(e) => {
                                      const val = parseFloat(e.target.value);
                                      const updated = [...editedInvoiceItems];
                                      updated[idx].price = isNaN(val) ? 0 : val;
                                      setEditedInvoiceItems(updated);
                                    }}
                                    className="w-24 p-1.5 bg-white border border-amber-400 rounded-lg text-xs font-black text-slate-900 text-center focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-inner"
                                  />
                                  <span className="text-[10px] font-bold text-slate-400">DH</span>
                                </div>
                              </td>
                              <td className="p-2.5 text-left font-extrabold text-amber-900" dir="ltr">
                                {formatNumber((item.qty || 0) * (item.price || 0))} DH
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      <tfoot className="bg-slate-50 border-t border-slate-200">
                        {(() => {
                          const currentSubtotal = !isEditingInvoicePrices 
                            ? (viewingInvoice.total || (viewingInvoice.items || []).reduce((sum: number, item: any) => sum + (item.price * item.qty), 0))
                            : editedInvoiceItems.reduce((sum: number, item: any) => sum + ((item.price || 0) * (item.qty || 0)), 0);
                          
                          const currentDiscount = !isEditingInvoicePrices ? (viewingInvoice.discount || 0) : (editedDiscount || 0);
                          const currentFinalTotal = Math.max(0, currentSubtotal - currentDiscount);
                          
                          const origFinalTotal = viewingInvoice.finalTotal ?? (viewingInvoice.total || (viewingInvoice.items || []).reduce((sum: number, item: any) => sum + (item.price * item.qty), 0));
                          const diff = Math.round((currentFinalTotal - origFinalTotal) * 100) / 100;

                          return (
                            <>
                              <tr>
                                <td colSpan={3} className="p-3 text-right font-bold text-slate-600 uppercase">{isRtlValue ? 'المجموع الفرعي:' : 'Sous-total:'}</td>
                                <td className="p-3 text-left font-bold text-slate-800 text-sm" dir="ltr">
                                  {formatNumber(currentSubtotal)} DH
                                </td>
                              </tr>

                              {isEditingInvoicePrices ? (
                                <tr>
                                  <td colSpan={3} className="p-3 text-right font-black text-emerald-600 uppercase">🎁 {isRtlValue ? 'الخصم (Remise):' : 'Remise:'}</td>
                                  <td className="p-3 text-left" dir="ltr">
                                    <input
                                      type="number"
                                      value={editedDiscount}
                                      min="0"
                                      step="0.5"
                                      onChange={(e) => setEditedDiscount(parseFloat(e.target.value) || 0)}
                                      className="w-24 p-1.5 bg-white border border-emerald-300 rounded-lg text-xs font-bold text-emerald-700 text-center outline-none focus:ring-2 focus:ring-emerald-500"
                                    />
                                  </td>
                                </tr>
                              ) : (
                                viewingInvoice.discount > 0 && (
                                  <tr>
                                    <td colSpan={3} className="p-3 text-right font-black text-emerald-600 uppercase">🎁 {isRtlValue ? 'الخصم (Remise):' : 'Remise:'}</td>
                                    <td className="p-3 text-left font-black text-emerald-600 text-sm" dir="ltr">
                                      -{formatNumber(viewingInvoice.discount)} DH
                                    </td>
                                  </tr>
                                )
                              )}

                              <tr className="bg-indigo-50 border-t border-indigo-100">
                                <td colSpan={3} className="p-3 text-right font-black text-indigo-900 uppercase">{isRtlValue ? 'المجموع الإجمالي:' : 'Total Général:'}</td>
                                <td className="p-3 text-left font-black text-indigo-700 text-base" dir="ltr">
                                  {formatNumber(currentFinalTotal)} DH
                                </td>
                              </tr>

                              {isEditingInvoicePrices && diff !== 0 && (
                                <tr className={diff < 0 ? "bg-emerald-100/70" : "bg-amber-100/70"}>
                                  <td colSpan={4} className="p-3 text-center font-black text-xs">
                                    {diff < 0 ? (
                                      <span className="text-emerald-800 flex items-center justify-center gap-1">
                                        <CheckCircle className="w-4 h-4 text-emerald-600" />
                                        {isRtlValue 
                                          ? `تخفيض في الفاتورة: سيتم خصم ${Math.abs(diff)} درهم تلقائياً من دين الزبون!` 
                                          : `Price lowered: ${Math.abs(diff)} DH will be deducted from debt!`}
                                      </span>
                                    ) : (
                                      <span className="text-amber-900 flex items-center justify-center gap-1">
                                        <AlertCircle className="w-4 h-4 text-amber-600" />
                                        {isRtlValue 
                                          ? `زيادة في الفاتورة: ستتم إضافة ${diff} درهم تلقائياً إلى دين الزبون!` 
                                          : `Price increased: ${diff} DH will be added to debt!`}
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              )}
                            </>
                          );
                        })()}
                      </tfoot>
                    </table>
                  </div>
                </div>

                {isEditingInvoicePrices && (
                  <div className="flex gap-3 pt-3">
                    <button
                      type="button"
                      onClick={() => setIsEditingInvoicePrices(false)}
                      className="flex-1 py-3 bg-white border border-slate-200 text-slate-600 font-black rounded-xl text-xs uppercase tracking-wider hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      {isRtlValue ? 'إلغاء التعديل' : 'Annuler'}
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveInvoicePrices}
                      className="flex-[2] py-3 bg-emerald-600 text-white font-black rounded-xl text-xs uppercase tracking-wider hover:bg-emerald-700 shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <CheckCircle className="w-4 h-4" />
                      {isRtlValue ? 'حفظ وإعادة حساب الدين' : 'Enregistrer & Solder'}
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}

        {/* Adjust Debt Modal */}
        {adjustDebtModal && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setAdjustDebtModal(null)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }} className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden" dir={isRtlValue ? 'rtl' : 'ltr'}>
              <div className="p-6 border-b border-slate-200 bg-slate-50/30">
                <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
                  <DollarSign className="w-6 h-6 text-primary" />
                  {t('manage_debt_title')}
                </h3>
                <p className="text-sm text-slate-500 mt-1 font-bold">{adjustDebtModal.name}</p>
              </div>
              <form onSubmit={handleAdjustDebt} className="p-6 space-y-5">
                <div className="flex gap-2 p-1 bg-slate-50 rounded-xl border border-slate-200">
                  <label className="flex-1 cursor-pointer">
                    <input type="radio" name="type" value="pay" defaultChecked className="peer sr-only" />
                    <div className="py-2.5 text-center rounded-lg text-sm font-bold text-slate-500 peer-checked:bg-green-500 peer-checked:text-white transition-all peer-checked:shadow-md">
                      {t('pay_amount')}
                    </div>
                  </label>
                  <label className="flex-1 cursor-pointer">
                    <input type="radio" name="type" value="add" className="peer sr-only" />
                    <div className="py-2.5 text-center rounded-lg text-sm font-bold text-slate-500 peer-checked:bg-red-500 peer-checked:text-white transition-all peer-checked:shadow-md">
                      {t('add_new_credit')}
                    </div>
                  </label>
                </div>
                
                {Number(adjustDebtModal.debt) > 0 && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setFullPayConfirmModal({ client: adjustDebtModal, amount: Number(adjustDebtModal.debt || 0) })}
                      className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm rounded-xl uppercase tracking-wider flex items-center justify-center gap-2.5 shadow-lg shadow-emerald-600/30 transition-all cursor-pointer border-2 border-emerald-400/30 animate-pulse"
                    >
                      <CheckCircle className="w-5 h-5" />
                      <span className="flex items-center justify-center gap-1">
                        <span>{isRtlValue ? '⚡ تسديد كامل الدين' : '⚡ Solder toute la dette'}</span>
                        <span dir="ltr">({formatNumber(adjustDebtModal.debt)} DH)</span>
                        <span>⚡</span>
                      </span>
                    </button>
                  </div>
                )}

                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block mb-2">{t('amount_label')}</label>
                  <div className="relative">
                    <input name="amount" required type="number" step="0.01" min="0.01" placeholder="500" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-4 text-2xl font-black text-center focus:border-primary outline-none transition-all" />
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 font-black">{t('mad')}</span>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block mb-2">{t('note_or_desc')}</label>
                  <input name="note" type="text" placeholder={t('example_note')} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:border-primary outline-none transition-all font-medium" />
                </div>

                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => setAdjustDebtModal(null)} className="flex-1 py-3 bg-slate-50 border border-slate-200 text-slate-500 rounded-xl font-bold uppercase tracking-widest hover:bg-border-subtle transition-all">{t('cancel')}</button>
                  <button type="submit" className="flex-1 py-3 bg-primary text-white rounded-xl font-bold uppercase tracking-widest shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all">{t('confirm_operation')}</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* Edit Transaction / Payment Modal */}
        {editTransactionModal && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setEditTransactionModal(null)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }} className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden" dir={isRtlValue ? 'rtl' : 'ltr'}>
              <div className="p-6 border-b border-slate-200 bg-indigo-50/50 flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-black text-indigo-900 flex items-center gap-2">
                    <Edit2 className="w-5 h-5 text-indigo-600" />
                    {isRtlValue ? 'تعديل الدفعة / العملية المادية' : 'Modifier l\'opération'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 font-bold">{editTransactionModal.client?.name}</p>
                </div>
                <button onClick={() => setEditTransactionModal(null)} className="p-2 hover:bg-indigo-100 rounded-full text-slate-500 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSaveEditedTransaction} className="p-6 space-y-5">
                <div className="flex gap-2 p-1 bg-slate-50 rounded-xl border border-slate-200">
                  <label className="flex-1 cursor-pointer">
                    <input type="radio" name="type" value="payment" defaultChecked={editTransactionModal.tx?.type !== 'charge' && editTransactionModal.tx?.type !== 'partial_charge'} className="peer sr-only" />
                    <div className="py-2.5 text-center rounded-lg text-sm font-bold text-slate-500 peer-checked:bg-emerald-500 peer-checked:text-white transition-all peer-checked:shadow-md">
                      {isRtlValue ? 'تسديد دين (دفع)' : 'Paiement (Dette)'}
                    </div>
                  </label>
                  <label className="flex-1 cursor-pointer">
                    <input type="radio" name="type" value="charge" defaultChecked={editTransactionModal.tx?.type === 'charge' || editTransactionModal.tx?.type === 'partial_charge'} className="peer sr-only" />
                    <div className="py-2.5 text-center rounded-lg text-sm font-bold text-slate-500 peer-checked:bg-rose-500 peer-checked:text-white transition-all peer-checked:shadow-md">
                      {isRtlValue ? 'زيادة دين' : 'Charge / Dette'}
                    </div>
                  </label>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block mb-2">{isRtlValue ? 'المبلغ المصحح' : 'Nouveau Montant'}</label>
                  <div className="relative">
                    <input name="amount" required type="number" step="0.01" min="0.01" defaultValue={Number(editTransactionModal.tx?.amount) || ''} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5 text-2xl font-black text-center focus:border-indigo-600 outline-none transition-all" />
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 font-black">{t('mad')}</span>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-black text-rose-600 uppercase tracking-widest flex items-center gap-1.5 mb-2">
                    <span>⚠️ {isRtlValue ? 'سبب التعديل (إجباري ضروري)' : 'Raison de modification (Obligatoire)'}</span>
                  </label>
                  <input name="reason" required type="text" placeholder={isRtlValue ? 'مثال: تصحيح خطأ في كتابة المبلغ...' : 'Ex: Correction erreur de saisie...'} className="w-full bg-rose-50/40 border border-rose-300 rounded-xl px-4 py-3 text-sm focus:border-rose-600 outline-none transition-all font-bold text-slate-800 placeholder:font-normal placeholder:text-slate-400" />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block mb-2">{t('payment_method')}</label>
                  <div className="flex gap-3">
                    <label className="flex-1 cursor-pointer">
                      <input type="radio" name="paymentMethod" value="cash" defaultChecked={!editTransactionModal.tx?.paymentMethod || editTransactionModal.tx?.paymentMethod === 'cash'} className="peer sr-only" />
                      <div className="py-2 text-center rounded-xl text-xs font-bold text-slate-500 border border-slate-200 peer-checked:bg-indigo-600 peer-checked:text-white peer-checked:border-indigo-600 transition-all">
                        {t('cash_cash')}
                      </div>
                    </label>
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => setEditTransactionModal(null)} className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-slate-200 transition-all">{t('cancel')}</button>
                  <button type="submit" className="flex-1 py-3 bg-indigo-600 text-white rounded-xl font-bold text-xs uppercase tracking-widest shadow-lg shadow-indigo-600/30 hover:bg-indigo-700 transition-all">{isRtlValue ? 'حفظ التعديل وتصحيح الدين' : 'Enregistrer'}</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* Full Debt Pay Confirmation Modal */}
        {fullPayConfirmModal && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setFullPayConfirmModal(null)} className="absolute inset-0 bg-black/65 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.9, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0, y: 20 }} className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border-2 border-emerald-500 overflow-hidden" dir={isRtlValue ? 'rtl' : 'ltr'}>
              <div className="p-6 bg-emerald-600 text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 shadow-inner">
                    <CheckCircle className="w-7 h-7" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black">{isRtlValue ? '⚠️ تأكيد تسديد كامل الدين' : '⚠️ Confirmation de règlement'}</h3>
                    <p className="text-xs text-emerald-100 font-medium mt-0.5">{fullPayConfirmModal.client?.name}</p>
                  </div>
                </div>
                <button onClick={() => setFullPayConfirmModal(null)} className="p-2 hover:bg-white/10 rounded-full text-white transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-4 bg-slate-50/50">
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-slate-800 space-y-2">
                  <p className="text-sm font-bold leading-relaxed text-slate-800">
                    {isRtlValue 
                      ? `هل أنت متأكد من أن الزبون "${fullPayConfirmModal.client?.name}" قد قام بتسديد وتصفية كل الدين المتبقي عليه بالكامل؟`
                      : `Êtes-vous sûr de vouloir solder la totalité de la dette du client "${fullPayConfirmModal.client?.name}" ?`}
                  </p>
                  <div className="flex items-center justify-between pt-2 border-t border-emerald-200/60 mt-2">
                    <span className="text-xs font-black text-slate-500 uppercase">{isRtlValue ? 'المبلغ الإجمالي المصفى:' : 'Montant à solder:'}</span>
                    <span className="text-xl font-black text-emerald-600" dir="ltr">{formatNumber(fullPayConfirmModal.amount)} DH</span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 font-medium text-center">
                  {isRtlValue ? 'سيصبح دين الزبون 0.00 درهم وسيتم تسجيل هذه الدفعة في السجل المالي فوراً.' : 'La dette deviendra 0.00 DH et le paiement sera enregistré instantanément.'}
                </p>

                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => setFullPayConfirmModal(null)} className="flex-1 py-3.5 bg-white border border-slate-300 text-slate-600 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-slate-100 transition-all cursor-pointer">{t('cancel')}</button>
                  <button type="button" onClick={handleConfirmFullPay} className="flex-1 py-3.5 bg-emerald-600 text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-emerald-600/30 hover:bg-emerald-700 transition-all cursor-pointer flex items-center justify-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    {isRtlValue ? '✔ نعم، تأكيد وتصفية الدين' : '✔ Oui, Solder la dette'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}

        {/* Add / Edit Client Modal */}
        {showAddClientModal && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowAddClientModal(false)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }} className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden" dir={isRtlValue ? 'rtl' : 'ltr'}>
              <div className="p-6 border-b border-slate-200 flex items-center justify-between bg-slate-50/30">
                <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
                  <Users className="w-6 h-6 text-primary" />
                  {editingClient ? t('edit_client_title') : t('add_client_title')}
                </h3>
                <button onClick={() => setShowAddClientModal(false)} className="p-2 hover:bg-slate-50 rounded-full text-slate-500 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleSaveClient} className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1 md:col-span-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">{t('client_name_label')}</label>
                    <input required type="text" placeholder={t('client_name_placeholder')} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all font-medium" value={name} onChange={e => setName(e.target.value)} />
                  </div>
                  
                  <div className="space-y-1 md:col-span-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">{t('phone_label')}</label>
                    <input type="text" placeholder="06..." className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all font-mono" value={phone} onChange={e => setPhone(e.target.value)} />
                  </div>

                  <div className="space-y-1 md:col-span-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">{t('address_label')}</label>
                    <input type="text" placeholder={t('address_optional')} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all" value={address} onChange={e => setAddress(e.target.value)} />
                  </div>

                  <div className="space-y-1 md:col-span-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">{isRtlValue ? 'تاريخ الاستحقاق (اختياري)' : "Date d'échéance (optionnel)"}</label>
                    <input type="date" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all" value={dueDate} onChange={e => setDueDate(e.target.value)} />
                  </div>

                  <div className="space-y-1 md:col-span-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">{t('notes_optional')}</label>
                    <textarea rows={3} placeholder={t('additional_notes')} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all resize-none" value={notes} onChange={e => setNotes(e.target.value)} />
                  </div>
                </div>

                <div className="mt-8 flex gap-3">
                  <button type="button" onClick={() => setShowAddClientModal(false)} className="flex-1 py-3.5 bg-slate-50 border border-slate-200 text-slate-500 rounded-xl font-black uppercase tracking-widest hover:border-text-secondary/30 transition-all">{t('cancel')}</button>
                  <button type="submit" className="flex-1 py-3.5 bg-primary text-white rounded-xl font-black uppercase tracking-widest shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all">{t('save_client')}</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {/* Delete Confirmation Modal */}
        {clientToDelete && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setClientToDelete(null)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }} className="relative w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden" dir={isRtlValue ? 'rtl' : 'ltr'}>
              <div className="p-6 text-center">
                <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
                  <Trash2 className="w-8 h-8 text-red-500" />
                </div>
                <h3 className="text-xl font-black text-slate-900 mb-2">{t('confirm_delete_client')}</h3>
                <p className="text-sm text-slate-500 font-medium mb-6">{isRtlValue ? 'هل أنت متأكد أنك تريد حذف هذا الزبون نهائياً؟' : 'Êtes-vous sûr de vouloir supprimer ce client ?'}</p>
                <div className="flex gap-3">
                  <button onClick={() => setClientToDelete(null)} className="flex-1 py-3 bg-slate-50 border border-slate-200 text-slate-600 rounded-xl font-bold hover:bg-slate-100 transition-all">{t('cancel')}</button>
                  <button onClick={confirmDeleteClient} className="flex-1 py-3 bg-red-500 text-white rounded-xl font-bold hover:bg-red-600 transition-all shadow-lg shadow-red-500/30">{isRtlValue ? 'حذف' : 'Supprimer'}</button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Walk-In Return Modal */}
      <AnimatePresence>
        {showWalkInReturnModal && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" 
              onClick={() => {
                setShowWalkInReturnModal(false);
                setWalkInReturnCart([]);
              }}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 10 }} 
              animate={{ opacity: 1, scale: 1, y: 0 }} 
              exit={{ opacity: 0, scale: 0.95, y: 10 }} 
              className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl relative overflow-hidden z-10 border border-slate-200 flex flex-col max-h-[90vh]"
              dir={isRtlValue ? 'rtl' : 'ltr'}
            >
              <div className="p-6 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center shrink-0">
                    <ArrowLeftRight className="w-6 h-6 text-indigo-600" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-slate-900 uppercase tracking-wide">{isRtlValue ? 'إرجاع سلع (زبون عابر)' : 'Retour de Produits (Client Passage)'}</h3>
                    <p className="text-xs font-bold text-slate-500 mt-0.5">{isRtlValue ? 'إصدار إرجاع بدون حساب زبون' : 'Retour direct au comptoir'}</p>
                  </div>
                </div>
                <button 
                  onClick={() => {
                    setShowWalkInReturnModal(false);
                    setWalkInReturnCart([]);
                  }} 
                  className="w-9 h-9 rounded-xl bg-slate-200/60 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-6 overflow-y-auto">
                {/* Form to add item to return list */}
                <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-4">
                  <p className="text-xs font-black text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                    <Plus className="w-4 h-4 text-indigo-600" />
                    {isRtlValue ? 'اختر السلعة المرجعة' : 'Sélectionner le produit'}
                  </p>

                  <div className="space-y-1.5">
                    <input
                      type="text"
                      list="products-list-walkin"
                      placeholder={isRtlValue ? 'اكتب للبحث عن السلعة بالاسم...' : 'Tapez pour chercher le produit...'}
                      value={walkInReturnSearch}
                      onChange={(e) => {
                        setWalkInReturnSearch(e.target.value);
                        const p = (appData.products || []).find((prod: any) => prod.name === e.target.value);
                        if (p) {
                          setWalkInReturnProduct(p.id);
                          setWalkInReturnPrice(p.price.toString());
                        } else {
                          setWalkInReturnProduct("");
                        }
                      }}
                      className="w-full p-3.5 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-800 focus:border-indigo-500 outline-none"
                    />
                    <datalist id="products-list-walkin">
                      {(appData.products || []).map((p: any) => (
                        <option key={p.id} value={p.name}>
                          {p.name} - ({p.price} DH)
                        </option>
                      ))}
                    </datalist>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider">{isRtlValue ? 'الكمية المرجعة' : 'Qté retournée'}</label>
                      <input 
                        type="number" 
                        value={walkInReturnQty} 
                        onChange={e => setWalkInReturnQty(e.target.value)} 
                        min="0.1" 
                        step="0.1"
                        className="w-full p-3 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:border-indigo-500 outline-none"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider">{isRtlValue ? 'ثمن الإرجاع (للوحدة)' : 'Prix de retour'}</label>
                      <input 
                        type="number" 
                        value={walkInReturnPrice} 
                        onChange={e => setWalkInReturnPrice(e.target.value)} 
                        min="0" 
                        step="0.1"
                        className="w-full p-3 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:border-indigo-500 outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddItemToWalkInReturnCart}
                      className="py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black tracking-wider transition-all flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <Plus className="w-4 h-4" />
                      {isRtlValue ? 'إضافة للقائمة' : 'Ajouter'}
                    </button>
                  </div>
                </div>

                {/* Return Items List Table */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider">
                      {isRtlValue ? 'قائمة السلع المراد إرجاعها' : 'Liste des produits à retourner'} ({walkInReturnCart.length})
                    </h4>
                    {walkInReturnCart.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setWalkInReturnCart([])}
                        className="text-[11px] font-bold text-red-500 hover:text-red-600 transition-colors"
                      >
                        {isRtlValue ? 'مسح القائمة' : 'Vider la liste'}
                      </button>
                    )}
                  </div>

                  {walkInReturnCart.length === 0 ? (
                    <div className="p-6 text-center bg-slate-50/50 border border-dashed border-slate-200 rounded-2xl text-slate-400 text-xs font-bold">
                      {isRtlValue ? 'لم تقم بإضافة أي سلعة إلى القائمة بعد.' : 'Aucun produit ajouté à la liste.'}
                    </div>
                  ) : (
                    <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100 max-h-52 overflow-y-auto">
                      {walkInReturnCart.map((item, idx) => (
                        <div key={item.id || idx} className="p-3 bg-white flex items-center justify-between gap-3 hover:bg-slate-50/50 transition-colors">
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-black text-slate-800 truncate">{item.name}</p>
                            <p className="text-[11px] font-bold text-slate-400 mt-0.5">
                              {item.qty} × {formatNumber(item.price)} DH
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs font-black text-indigo-600">
                              {formatNumber(item.total)} DH
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveItemFromWalkInReturnCart(item.id)}
                              className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider">{isRtlValue ? 'طريقة الإرجاع' : 'Mode de retour'}</label>
                  <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <button type="button" disabled className="flex-1 py-2 text.xs font-black uppercase tracking-wider rounded-lg text-slate-400 opacity-60 cursor-not-allowed">
                      {isRtlValue ? 'خصم من الدين' : 'Déduire de la dette'}
                    </button>
                    <button type="button" className="flex-1 py-2 text-xs font-black uppercase tracking-wider rounded-lg bg-indigo-600 text-white shadow-md">
                      {isRtlValue ? 'إرجاع نقداً' : 'Rembourser en espèces'}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider">{isRtlValue ? 'ملاحظة (اختياري)' : 'Note (Optionnel)'}</label>
                  <input 
                    type="text" 
                    value={walkInReturnNote} 
                    onChange={e => setWalkInReturnNote(e.target.value)} 
                    placeholder={isRtlValue ? 'مثال: إرجاع بسبب...' : 'Ex: Retour pour cause...'}
                    className="w-full p-3 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:border-indigo-500 outline-none"
                  />
                </div>

                {/* Total Return Amount Summary Card */}
                <div className="p-4 bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-2xl flex items-center justify-between shadow-lg">
                  <div>
                    <p className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                      {isRtlValue ? 'إجمالي مبلغ الإرجاع' : 'TOTAL DU RETOUR'}
                    </p>
                    <p className="text-xs font-medium text-slate-400 mt-0.5">
                      {walkInReturnCart.length} {isRtlValue ? 'سلع في القائمة' : 'produits'}
                    </p>
                  </div>
                  <div className="text-2xl font-black tracking-tight text-emerald-400">
                    {formatNumber(
                      walkInReturnCart.length > 0 
                        ? walkInReturnCart.reduce((sum, item) => sum + item.total, 0)
                        : ((parseFloat(walkInReturnQty) || 0) * (parseFloat(walkInReturnPrice) || 0))
                    )} DH
                  </div>
                </div>
              </div>

              <div className="p-6 bg-slate-50 border-t border-slate-100 flex gap-3">
                <button 
                  onClick={() => {
                    setShowWalkInReturnModal(false);
                    setWalkInReturnCart([]);
                  }} 
                  className="flex-1 py-3.5 bg-white border border-slate-200 text-slate-600 font-black rounded-xl text-xs uppercase tracking-wider hover:bg-slate-100 transition-colors"
                >
                  {t('cancel')}
                </button>
                <button 
                  onClick={handleWalkInReturn} 
                  className="flex-[2] py-3.5 bg-indigo-600 text-white font-black rounded-xl text-xs uppercase tracking-wider hover:bg-indigo-700 shadow-lg shadow-indigo-600/20 transition-all"
                >
                  {t('confirm')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Return Product Modal */}
      <AnimatePresence>
        {returnProductModal && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
              onClick={() => {
                setReturnProductModal(null);
                setReturnCart([]);
              }}
            />
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }} 
              animate={{ scale: 1, opacity: 1, y: 0 }} 
              exit={{ scale: 0.95, opacity: 0, y: 20 }} 
              className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]" 
              dir={isRtlValue ? 'rtl' : 'ltr'}
            >
              {/* Modal Header */}
              <div className="p-6 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center shrink-0">
                    <ArrowLeftRight className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-slate-800 uppercase tracking-wide">
                      {isRtlValue ? 'إرجاع سلع للزبون' : 'RETOUR DE PRODUITS'}
                    </h2>
                    <p className="text-xs font-bold text-slate-500 mt-0.5">
                      {returnProductModal.name}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => {
                    setReturnProductModal(null);
                    setReturnCart([]);
                  }}
                  className="w-9 h-9 rounded-xl bg-slate-200/60 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-6 overflow-y-auto">
                {/* Filter Tabs for product selection */}
                <div className="flex items-center justify-between bg-slate-100 p-1.5 rounded-2xl border border-slate-200/80">
                  <button
                    type="button"
                    onClick={() => setShowOnlyPurchased(true)}
                    className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${
                      showOnlyPurchased 
                        ? 'bg-white text-slate-900 shadow-sm border border-slate-200/60' 
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <span>{isRtlValue ? 'السلع المشتراة سابقاً' : 'Produits achetés'}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${showOnlyPurchased ? 'bg-primary/10 text-primary' : 'bg-slate-200 text-slate-600'}`}>
                      {clientPurchasedProducts.length}
                    </span>
                  </button>
                  
                  <button
                    type="button"
                    onClick={() => setShowOnlyPurchased(false)}
                    className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${
                      !showOnlyPurchased 
                        ? 'bg-white text-slate-900 shadow-sm border border-slate-200/60' 
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <span>{isRtlValue ? 'جميع سلع المخزون' : 'Tous les produits'}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${!showOnlyPurchased ? 'bg-primary/10 text-primary' : 'bg-slate-200 text-slate-600'}`}>
                      {(appData.products || []).length}
                    </span>
                  </button>
                </div>

                {showOnlyPurchased && clientPurchasedProducts.length === 0 && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs font-bold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                    <span>{isRtlValue ? 'لم نجد سلعاً سابقة في مبيعات هذا الزبون. يتم الآن عرض جميع المنتجات.' : 'No previous sales found for this client. Showing all products.'}</span>
                  </div>
                )}

                {/* Form to add item to return list */}
                <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-4">
                  <p className="text-xs font-black text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                    <Plus className="w-4 h-4 text-primary" />
                    {isRtlValue ? 'اختر سلعة لإضافتها لقائمة الإرجاع' : 'Sélectionner un produit à retourner'}
                  </p>

                  <div className="space-y-1.5">
                    <input
                      type="text"
                      list="products-list-client"
                      placeholder={isRtlValue ? 'ابحث عن السلعة بالاسم...' : 'Rechercher un produit...'}
                      value={returnProductSearch}
                      onChange={(e) => {
                        setReturnProductSearch(e.target.value);
                        const p = (appData.products || []).find((prod: any) => prod.name === e.target.value);
                        if (p) {
                          setReturnProductId(p.id);
                          setReturnPrice(p.price.toString());
                        } else {
                          setReturnProductId("");
                        }
                      }}
                      className="w-full p-3.5 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-800 focus:border-primary outline-none"
                    />
                    <datalist id="products-list-client">
                      {availableProductsForClientReturn.map((p: any) => (
                        <option key={p.id} value={p.name}>
                          {p.name} - ({p.price} DH)
                        </option>
                      ))}
                    </datalist>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
                        {isRtlValue ? 'الكمية المرجعة' : 'Quantité'}
                      </label>
                      <input
                        type="number"
                        value={returnQty}
                        onChange={(e) => setReturnQty(e.target.value)}
                        className="w-full p-3 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-800 focus:border-primary outline-none"
                        min="0.1"
                        step="0.1"
                      />
                    </div>
                    
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
                        {isRtlValue ? 'ثمن الإرجاع (للوحدة)' : 'Prix de retour'}
                      </label>
                      <input
                        type="number"
                        value={returnPrice}
                        onChange={(e) => setReturnPrice(e.target.value)}
                        className="w-full p-3 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-800 focus:border-primary outline-none"
                        min="0"
                        step="0.01"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleAddItemToReturnCart}
                      className="py-3 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black tracking-wider transition-all flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      {isRtlValue ? 'إضافة للقائمة' : 'Ajouter'}
                    </button>
                  </div>
                </div>

                {/* Return Items List Table */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider">
                      {isRtlValue ? 'قائمة السلع المراد إرجاعها' : 'Liste des produits à retourner'} ({returnCart.length})
                    </h4>
                    {returnCart.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setReturnCart([])}
                        className="text-[11px] font-bold text-red-500 hover:text-red-600 transition-colors"
                      >
                        {isRtlValue ? 'مسح القائمة' : 'Vider la liste'}
                      </button>
                    )}
                  </div>

                  {returnCart.length === 0 ? (
                    <div className="p-6 text-center bg-slate-50/50 border border-dashed border-slate-200 rounded-2xl text-slate-400 text-xs font-bold">
                      {isRtlValue ? 'لم تقم بإضافة أي سلعة إلى القائمة بعد.' : 'Aucun produit ajouté à la liste.'}
                    </div>
                  ) : (
                    <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100 max-h-52 overflow-y-auto">
                      {returnCart.map((item, idx) => (
                        <div key={item.id || idx} className="p-3 bg-white flex items-center justify-between gap-3 hover:bg-slate-50/50 transition-colors">
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-black text-slate-800 truncate">{item.name}</p>
                            <p className="text-[11px] font-bold text-slate-400 mt-0.5">
                              {item.qty} × {formatNumber(item.price)} DH
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs font-black text-primary">
                              {formatNumber(item.total)} DH
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveItemFromReturnCart(item.id)}
                              className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Mode & Note */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="block text-xs font-black text-slate-500 uppercase tracking-wider">
                      {isRtlValue ? 'طريقة الإرجاع' : 'MODE DE RETOUR'}
                    </label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setReturnMode('debt')}
                        className={`flex-1 py-3 px-3 rounded-xl text-xs font-black uppercase transition-all border cursor-pointer ${
                          returnMode === 'debt' 
                            ? 'bg-primary text-white border-primary shadow-sm' 
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {isRtlValue ? 'خصم من الدين' : 'DÉDUIRE DE LA DETTE'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setReturnMode('cash')}
                        className={`flex-1 py-3 px-3 rounded-xl text-xs font-black uppercase transition-all border cursor-pointer ${
                          returnMode === 'cash' 
                            ? 'bg-primary text-white border-primary shadow-sm' 
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {isRtlValue ? 'إرجاع نقداً' : 'REMBOURSER EN ESPÈCES'}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-black text-slate-500 uppercase tracking-wider">
                      {isRtlValue ? 'ملاحظة (اختياري)' : 'NOTE (OPTIONNEL)'}
                    </label>
                    <input
                      type="text"
                      value={returnNote}
                      onChange={(e) => setReturnNote(e.target.value)}
                      placeholder={isRtlValue ? 'ملاحظات حول الإرجاع...' : 'Note sur le retour...'}
                      className="w-full p-3 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-800 focus:border-primary outline-none"
                    />
                  </div>
                </div>

                {/* Total Return Amount Summary Card */}
                <div className="p-4 bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-2xl flex items-center justify-between shadow-lg">
                  <div>
                    <p className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                      {isRtlValue ? 'إجمالي مبلغ الإرجاع' : 'TOTAL DU RETOUR'}
                    </p>
                    <p className="text-xs font-medium text-slate-400 mt-0.5">
                      {returnCart.length} {isRtlValue ? 'سلع في القائمة' : 'produits'}
                    </p>
                  </div>
                  <div className="text-2xl font-black tracking-tight text-emerald-400">
                    {formatNumber(
                      returnCart.length > 0 
                        ? returnCart.reduce((sum, item) => sum + item.total, 0)
                        : ((parseFloat(returnQty) || 0) * (parseFloat(returnPrice) || 0))
                    )} DH
                  </div>
                </div>

              </div>

              {/* Actions */}
              <div className="p-6 bg-slate-50 border-t border-slate-100 flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setReturnProductModal(null);
                    setReturnCart([]);
                  }}
                  className="flex-1 py-3.5 bg-white text-slate-600 border border-slate-200 hover:bg-slate-100 rounded-xl font-black text-xs uppercase tracking-wider transition-colors cursor-pointer"
                >
                  {isRtlValue ? 'إلغاء' : 'ANNULER'}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReturnProduct}
                  className="flex-[2] py-3.5 bg-primary text-white hover:bg-primary/95 rounded-xl font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-primary/30 cursor-pointer"
                >
                  {isRtlValue ? 'تأكيد الإرجاع' : 'CONFIRMER'}
                </button>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Detailed Thermal Statement Modal */}
      <AnimatePresence>
        {detailedThermalClient && (
          <DetailedThermalClientStatementModal
            client={detailedThermalClient}
            appData={appData}
            isRtl={isRtlValue}
            onClose={() => setDetailedThermalClient(null)}
          />
        )}
      </AnimatePresence>

    </div>
  );
}
