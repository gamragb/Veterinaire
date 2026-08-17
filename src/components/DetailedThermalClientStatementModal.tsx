import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Printer, X } from 'lucide-react';
import { formatNumber, useInvoiceMap } from '../utils';
import { Client, Sale, AppData } from '../storage';

interface DetailedThermalClientStatementModalProps {
  client: Client | null;
  appData: AppData;
  isRtl: boolean;
  onClose: () => void;
}

export function DetailedThermalClientStatementModal({
  client,
  appData,
  isRtl,
  onClose
}: DetailedThermalClientStatementModalProps) {
  const [isPrinting, setIsPrinting] = useState(false);

  const invoiceMap = useInvoiceMap(appData.sales || []);
  const getInvoiceNum = (saleId: string) => {
    if (!saleId) return '000001';
    if (saleId.startsWith('DRAFT-')) return '000000';
    return invoiceMap.get(saleId) || String((appData.sales || []).length + 1).padStart(6, '0');
  };

  if (!client) return null;

  const shopName = appData.settings?.invoiceName || appData.settings?.shopName || 'GAMRA Vétérinaire';
  const shopPhone = appData.settings?.invoicePhone || appData.settings?.shopPhone || '';
  const currency = appData.settings?.currency || 'DH';
  const printTimeStr = new Date().toLocaleString(isRtl ? 'ar-MA' : 'fr-FR', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });

  // Client Sales
  const clientSales: Sale[] = (appData.sales || [])
    .filter(s => s.clientId === client.id)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Manual Transactions (payments / adjustments)
  const manualTransactions = (client.transactions || [])
    .filter(tx => tx.type === 'payment' || tx.type === 'charge')
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Calculations
  let totalSalesAmount = 0;
  let totalReturnsAmount = 0;
  let salesCount = 0;
  let returnCount = 0;
  let cashPaid = 0;
  let cardPaid = 0;
  let checkPaid = 0;
  let walletPaid = 0;

  clientSales.forEach(s => {
    const rawTotal = parseFloat(s.finalTotal as any) || 0;
    const isReturn = s.type === 'return' || rawTotal < 0;
    const absTotal = Math.abs(rawTotal);

    if (isReturn) {
      totalReturnsAmount += absTotal;
      returnCount++;
    } else {
      totalSalesAmount += absTotal;
      salesCount++;
    }

    if (s.paymentMethod === 'cash') {
      cashPaid += isReturn ? -absTotal : absTotal;
    } else if (s.paymentMethod === 'card') {
      cardPaid += isReturn ? -absTotal : absTotal;
    } else if (s.paymentMethod === 'check') {
      const checkVal = Math.abs((s.checkAmount !== undefined && s.checkAmount > 0) ? s.checkAmount : absTotal);
      checkPaid += isReturn ? -checkVal : checkVal;
    } else if (s.paymentMethod === 'wallet') {
      walletPaid += isReturn ? -absTotal : absTotal;
    } else if (s.paymentMethod === 'credit') {
      const advance = Math.abs(s.paidAmount || 0);
      cashPaid += isReturn ? -advance : advance;
    } else {
      cashPaid += isReturn ? -absTotal : absTotal;
    }
  });

  // Also include manual payments in cash/checks
  manualTransactions.forEach(tx => {
    if (tx.type === 'payment') {
      if (tx.paymentMethod === 'check') {
        checkPaid += Math.abs(tx.amount || 0);
      } else if (tx.paymentMethod === 'card') {
        cardPaid += Math.abs(tx.amount || 0);
      } else {
        cashPaid += Math.abs(tx.amount || 0);
      }
    }
  });

  const netSalesAmount = totalSalesAmount - totalReturnsAmount;
  const clientDebt = Number(client.debt || 0);

  const handlePrint = () => {
    setIsPrinting(true);
    setTimeout(() => {
      window.focus();
      window.print();
      setTimeout(() => {
        setIsPrinting(false);
      }, 3000);
    }, 300);
  };

  const renderReceiptContent = () => (
    <div
      className="bg-white text-black p-4 sm:p-6 w-full max-w-[380px] mx-auto text-xs font-mono select-text"
      dir={isRtl ? 'rtl' : 'ltr'}
      style={{ fontFamily: "monospace, 'Segoe UI', Tahoma, sans-serif" }}
    >
      {/* Top Phone Info */}
      <div className="text-center text-[11px] mb-2 font-bold tracking-tight">
        {client.phone ? (
          <span>{isRtl ? `الهاتف: ${client.phone}` : `Tél: ${client.phone}`}</span>
        ) : shopPhone ? (
          <span>{isRtl ? `الهاتف: ${shopPhone}` : `Tél: ${shopPhone}`}</span>
        ) : null}
      </div>

      {/* Black Badge Header */}
      <div className="text-center my-2">
        <span className="inline-block bg-black text-white px-4 py-1.5 rounded font-black text-xs sm:text-sm tracking-wider">
          {isRtl ? 'كشف حساب زبون مفصل' : 'RELEVÉ DÉTAILLÉ DU CLIENT'}
        </span>
      </div>

      {/* Client Name */}
      <div className="text-center font-black text-base sm:text-lg my-1 uppercase">
        {client.name}
      </div>

      {/* Solid Line Divider */}
      <div className="border-t-2 border-black my-2.5"></div>

      {/* Section Title */}
      <div className="text-center font-black text-[13px] tracking-wide my-1">
        {isRtl ? 'تفاصيل العمليات والفواتير' : 'DÉTAIL DES TRANSACTIONS & FACTURES'}
      </div>

      {/* Solid Line Divider */}
      <div className="border-t border-black my-2"></div>

      {/* Transactions & Invoices List */}
      <div className="space-y-4 my-3">
        {clientSales.length === 0 && manualTransactions.length === 0 ? (
          <div className="text-center py-4 text-gray-500 font-bold">
            {isRtl ? 'لا توجد فواتير أو معاملات مسجلة لهذا الزبون' : 'Aucune opération enregistrée'}
          </div>
        ) : (
          clientSales.map(sale => {
            const isReturn = sale.type === 'return' || (parseFloat(sale.finalTotal as any) || 0) < 0;
            const saleDate = new Date(sale.date);
            const dateFormatted = `${String(saleDate.getMonth() + 1).padStart(2, '0')}/${String(saleDate.getDate()).padStart(2, '0')} ${String(saleDate.getHours()).padStart(2, '0')}:${String(saleDate.getMinutes()).padStart(2, '0')}`;
            const invNumberStr = `#${getInvoiceNum(sale.id)}`;
            const rawTotal = parseFloat(sale.finalTotal as any) || 0;

            return (
              <div key={sale.id} className="text-[11.5px] leading-relaxed">
                {/* Header Bar */}
                <div className="flex justify-between items-center font-black text-[12px] pb-1">
                  <span>{isReturn ? (isRtl ? `⚠️ إرجاع ${invNumberStr}` : `⚠️ RETOUR ${invNumberStr}`) : invNumberStr}</span>
                  <span dir="ltr">{dateFormatted}</span>
                </div>

                {/* Table */}
                <table className="w-full border-collapse my-1">
                  <thead>
                    <tr className="border-b border-black text-[10.5px]">
                      <th className="text-right py-1 font-bold">{isRtl ? 'السلعة / البيان' : 'Article'}</th>
                      <th className="text-center py-1 font-bold w-12">{isRtl ? 'الكمية' : 'Qté'}</th>
                      <th className="text-left py-1 font-bold w-20">{isRtl ? 'المجموع' : 'Total'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(sale.items || []).map((item, idx) => {
                      const qty = Math.abs(parseFloat(item.qty as any) || 0);
                      const price = parseFloat(item.price as any) || 0;
                      const subtotal = qty * price;
                      return (
                        <tr key={idx} className="border-b border-gray-200">
                          <td className="text-right py-1.5 align-top">
                            <div className="font-bold">{item.name}</div>
                            <div className="text-[10px] text-gray-600">
                              <span dir="ltr">DH {formatNumber(price)} @</span>
                            </div>
                          </td>
                          <td className="text-center py-1.5 align-top font-bold" dir="ltr">
                            {qty}
                          </td>
                          <td className="text-left py-1.5 align-top font-bold" dir="ltr">
                            {isReturn ? '-' : ''}DH {formatNumber(subtotal)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {/* Invoice Total */}
                <div className="flex justify-between items-center font-black text-[12px] pt-1.5">
                  <span>{isReturn ? (isRtl ? 'إجمالي الإرجاع:' : 'Total Retour:') : (isRtl ? 'إجمالي الفاتورة:' : 'Total Facture:')}</span>
                  <span dir="ltr" className="text-[13px]">{isReturn ? '-' : ''}{formatNumber(Math.abs(rawTotal))} {currency}</span>
                </div>

                {/* Dotted Divider */}
                <div className="border-b border-dotted border-gray-400 my-2.5"></div>
              </div>
            );
          })
        )}

        {/* Manual Payments if any */}
        {manualTransactions.map(tx => {
          const txDate = new Date(tx.date);
          const dateFormatted = `${String(txDate.getMonth() + 1).padStart(2, '0')}/${String(txDate.getDate()).padStart(2, '0')} ${String(txDate.getHours()).padStart(2, '0')}:${String(txDate.getMinutes()).padStart(2, '0')}`;
          const isPay = tx.type === 'payment';

          return (
            <div key={tx.id} className="text-[11.5px] leading-relaxed pb-2 border-b border-dotted border-gray-400">
              <div className="flex justify-between items-center font-bold text-[11.5px]">
                <span className={isPay ? 'text-emerald-700 font-black' : 'text-blue-700 font-black'}>
                  {isPay
                    ? (isRtl ? '💵 دفعة نقدية / تسديد دين' : '💵 Règlement / Paiement')
                    : (isRtl ? '➕ إضافة دين يدوي' : '➕ Dette manuelle')}
                </span>
                <span dir="ltr">{dateFormatted}</span>
              </div>
              {tx.description && <div className="text-[10px] text-gray-600 mt-0.5">{tx.description}</div>}
              <div className="flex justify-between items-center font-black text-[12px] mt-1">
                <span>{isRtl ? 'المبلغ المدفوع:' : 'Montant:'}</span>
                <span dir="ltr">{isPay ? '-' : '+'}{formatNumber(tx.amount)} {currency}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Summary Section */}
      <div className="border-t-2 border-black my-2"></div>
      <div className="text-center font-black text-[12px] my-1">
        {isRtl ? 'ملخص إجمالي للفترة' : 'RÉSUMÉ DE LA PÉRIODE'}
      </div>
      <div className="border-t border-black my-1.5"></div>

      <div className="space-y-1 my-2 text-[11.5px]">
        <div className="flex justify-between items-center">
          <span>{isRtl ? 'عدد المبيعات:' : 'Nombre de ventes:'}</span>
          <span className="font-bold" dir="ltr">{salesCount}</span>
        </div>
        <div className="flex justify-between items-center">
          <span>{isRtl ? 'عدد الإرجاعات:' : 'Nombre de retours:'}</span>
          <span className="font-bold" dir="ltr">{returnCount}</span>
        </div>
        <div className="flex justify-between items-center">
          <span>{isRtl ? 'إجمالي المبيعات:' : 'Total brut:'}</span>
          <span className="font-bold" dir="ltr">{formatNumber(totalSalesAmount)} {currency}</span>
        </div>
        {totalReturnsAmount > 0 && (
          <div className="flex justify-between items-center">
            <span>{isRtl ? 'إجمالي الإرجاعات:' : 'Total retours:'}</span>
            <span className="font-bold" dir="ltr">-{formatNumber(totalReturnsAmount)} {currency}</span>
          </div>
        )}
        <div className="border-t border-black my-1.5"></div>
        <div className="flex justify-between items-center font-black text-[13px]">
          <span>{isRtl ? 'المجموع الصافي:' : 'Chiffre net:'}</span>
          <span dir="ltr">{formatNumber(netSalesAmount)} {currency}</span>
        </div>
      </div>

      {/* Payment Methods Breakdown */}
      <div className="border-t-2 border-black my-2"></div>
      <div className="text-center font-black text-[12px] my-1">
        {isRtl ? 'توزيع طرق الدفع' : 'RÉPARTITION PAIEMENTS'}
      </div>
      <div className="border-t border-black my-1.5"></div>

      <div className="space-y-1 my-2 text-[11.5px]">
        <div className="flex justify-between items-center">
          <span>{isRtl ? 'نقداً (كاش):' : 'Espèces (Cash):'}</span>
          <span className="font-bold" dir="ltr">{formatNumber(cashPaid)} {currency}</span>
        </div>
        <div className="flex justify-between items-center">
          <span>{isRtl ? 'كريدي (ديون):' : 'Crédit (Dettes):'}</span>
          <span className="font-bold" dir="ltr">{formatNumber(clientDebt)} {currency}</span>
        </div>
        {checkPaid > 0 && (
          <div className="flex justify-between items-center">
            <span>{isRtl ? 'شيك بنكي:' : 'Chèque:'}</span>
            <span className="font-bold" dir="ltr">{formatNumber(checkPaid)} {currency}</span>
          </div>
        )}
        {cardPaid > 0 && (
          <div className="flex justify-between items-center">
            <span>{isRtl ? 'بطاقة بنكية:' : 'Carte:'}</span>
            <span className="font-bold" dir="ltr">{formatNumber(cardPaid)} {currency}</span>
          </div>
        )}
        {walletPaid > 0 && (
          <div className="flex justify-between items-center">
            <span>{isRtl ? 'محفظة رقمية:' : 'Portefeuille:'}</span>
            <span className="font-bold" dir="ltr">{formatNumber(walletPaid)} {currency}</span>
          </div>
        )}
      </div>

      {/* Remaining Balance Box (Image 2 style) */}
      <div className="border-2 border-black rounded p-2.5 text-center my-4">
        <div className="font-black text-sm sm:text-base flex justify-between items-center px-2">
          <span>{isRtl ? 'الباقي (الرصيد):' : 'Solde Restant:'}</span>
          <span dir="ltr" className="text-base sm:text-lg">{formatNumber(clientDebt)} {currency}</span>
        </div>
      </div>

      {/* Print Date & Footer */}
      <div className="text-center text-[10px] text-gray-700 my-2">
        <span>{isRtl ? 'تاريخ وساعة الطباعة :' : 'Date d\'impression :'} </span>
        <span dir="ltr">{printTimeStr}</span>
      </div>
      <div className="text-center text-[9px] text-gray-500 font-bold uppercase tracking-wider mt-1">
        — GAMRA POS THERMAL DETAILED REPORT —
      </div>
    </div>
  );

  return (
    <>
      {/* Printable Hidden Portal for direct thermal printing */}
      {isPrinting &&
        createPortal(
          <div className="printable-only">
            {renderReceiptContent()}
          </div>,
          document.body
        )}

      {/* Main Modal UI */}
      <div className="fixed inset-0 z-[80] flex items-center justify-center p-2 sm:p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        />

        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 15 }}
          className="relative w-full max-w-lg max-h-[92vh] flex flex-col bg-slate-100 rounded-2xl shadow-2xl border border-slate-300 overflow-hidden z-10"
        >
          {/* Top Actions Bar (Image 2 style: Blue Print & Red Close buttons) */}
          <div className="p-4 bg-slate-200/90 border-b border-slate-300 flex items-center justify-center gap-3 shrink-0">
            <button
              onClick={handlePrint}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-sm flex items-center gap-2 shadow transition-all cursor-pointer hover:scale-105 active:scale-95"
            >
              <Printer className="w-4 h-4" />
              <span>{isRtl ? 'طباعة / Imprimer' : 'Imprimer / طباعة'}</span>
            </button>

            <button
              onClick={onClose}
              className="px-6 py-2.5 bg-rose-500 hover:bg-rose-600 text-white rounded-lg font-bold text-sm flex items-center gap-2 shadow transition-all cursor-pointer hover:scale-105 active:scale-95"
            >
              <X className="w-4 h-4" />
              <span>{isRtl ? 'إغلاق / Fermer' : 'Fermer / إغلاق'}</span>
            </button>
          </div>

          {/* Scrollable Receipt Area */}
          <div className="p-4 sm:p-6 overflow-y-auto custom-scrollbar flex-1 flex justify-center bg-slate-100">
            <div className="bg-white shadow-md border border-slate-300 rounded-lg overflow-hidden w-full max-w-[390px]">
              {renderReceiptContent()}
            </div>
          </div>
        </motion.div>
      </div>
    </>
  );
}
