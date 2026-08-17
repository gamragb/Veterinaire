import { Sale, AppData } from './storage';
import { formatNumber } from './utils';

interface DetailedThermalReportOptions {
  sales: Sale[];
  appData: AppData;
  isRtl: boolean;
  periodLabel?: string;
  reportTitle?: string;
}

export function printDetailedThermalReport({
  sales,
  appData,
  isRtl,
  periodLabel,
  reportTitle,
}: DetailedThermalReportOptions) {
  const shopName = appData.settings?.shopName || 'GAMRA Vétérinaire';
  const shopPhone = appData.settings?.shopPhone || appData.settings?.invoicePhone || '';
  const currency = appData.settings?.currency || 'DH';
  const printTime = new Date().toLocaleString(isRtl ? 'ar-MA' : 'fr-FR');
  const title = reportTitle || (isRtl ? 'كشف حراري مفصل للفواتير والسلع' : 'Rapport Détaillé (Ventes & Articles)');
  const period = periodLabel || new Date().toLocaleDateString(isRtl ? 'ar-MA' : 'fr-FR', {
    year: 'numeric', month: 'long', day: 'numeric'
  });

  // Sort sales chronologically ascending for the report so the user reads from morning to evening
  const sortedSales = [...(sales || [])].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  let totalRevenue = 0;
  let totalReturns = 0;
  let totalDiscount = 0;
  let cash = 0;
  let card = 0;
  let check = 0;
  let debt = 0;
  let wallet = 0;
  let salesCount = 0;
  let returnCount = 0;

  sortedSales.forEach(s => {
    const rawTotal = parseFloat(s.finalTotal as any) || 0;
    const isReturn = s.type === 'return' || rawTotal < 0;
    const absTotal = Math.abs(rawTotal);
    const pDiscount = Math.abs(parseFloat(s.discount as any) || 0);

    if (isReturn) {
      totalReturns += absTotal;
      returnCount++;
    } else {
      totalRevenue += absTotal;
      salesCount++;
    }
    totalDiscount += pDiscount;

    const pm = s.paymentMethod;
    if (pm === 'cash') {
      cash += isReturn ? -absTotal : absTotal;
    } else if (pm === 'card') {
      card += isReturn ? -absTotal : absTotal;
    } else if (pm === 'wallet') {
      wallet += isReturn ? -absTotal : absTotal;
    } else if (pm === 'check') {
      const checkVal = Math.abs((s.checkAmount !== undefined && s.checkAmount > 0) ? s.checkAmount : absTotal);
      check += isReturn ? -checkVal : checkVal;
      const debtPart = (isReturn ? -absTotal : absTotal) - (isReturn ? -checkVal : checkVal);
      debt += debtPart;
    } else if (pm === 'credit') {
      const cashPaid = Math.abs(s.paidAmount || 0);
      cash += isReturn ? -cashPaid : cashPaid;
      const debtPart = (isReturn ? -absTotal : absTotal) - (isReturn ? -cashPaid : cashPaid);
      debt += debtPart;
    } else {
      cash += isReturn ? -absTotal : absTotal;
    }
  });

  const netRevenue = totalRevenue - totalReturns;

  const pmMap: Record<string, string> = {
    cash: isRtl ? 'كاش (نقداً)' : 'Espèces',
    card: isRtl ? 'بطاقة بنكية' : 'Carte',
    check: isRtl ? 'شيك بنكي' : 'Chèque',
    credit: isRtl ? 'كريدي (ديون)' : 'Crédit',
    wallet: isRtl ? 'محفظة رقمية' : 'Portefeuille',
  };

  const salesHtml = sortedSales.length === 0
    ? `<div class="center" style="padding: 20px 0; font-weight: bold; opacity: 0.6;">${isRtl ? 'لا توجد فواتير في هذه الفترة' : 'Aucune vente pour cette période'}</div>`
    : sortedSales.map(sale => {
        const rawTotal = parseFloat(sale.finalTotal as any) || 0;
        const isReturn = sale.type === 'return' || rawTotal < 0;
        const dateObj = new Date(sale.date);
        const timeStr = dateObj.toLocaleTimeString(isRtl ? 'ar-MA' : 'fr-FR', { hour: '2-digit', minute: '2-digit' }) + ' ' +
                        dateObj.toLocaleDateString(isRtl ? 'ar-MA' : 'fr-FR', { day: '2-digit', month: '2-digit' });
        const clientObj = sale.clientId ? appData.clients?.find(c => c.id === sale.clientId) : null;
        const clientName = clientObj?.name || sale.clientName || sale.walkInClientName || (isRtl ? 'زبون عابر' : 'Client de passage');
        const pmText = pmMap[sale.paymentMethod] || sale.paymentMethod;
        const discountVal = Math.abs(parseFloat(sale.discount as any) || 0);

        const itemsHtml = (sale.items || []).map(item => {
          const qty = Math.abs(parseFloat(item.qty as any) || 0);
          const price = parseFloat(item.price as any) || 0;
          const subtotal = qty * price;
          return `
            <tr>
              <td class="text-start item-name">
                <div class="bold">${item.name}</div>
                <div class="item-price">@ <span dir="ltr">${formatNumber(price)} ${currency}</span></div>
              </td>
              <td class="text-center bold" style="padding-top: 3px;"><span dir="ltr">${qty}</span></td>
              <td class="text-end bold" style="padding-top: 3px;"><span dir="ltr">${isReturn ? '-' : ''}${formatNumber(subtotal)} ${currency}</span></td>
            </tr>
          `;
        }).join('');

        return `
          <div class="inv-block">
            <div class="inv-header ${isReturn ? 'inv-header-return' : ''}">
              <div><span>${isReturn ? (isRtl ? '⚠️ إرجاع #' : '⚠️ RETOUR #') : '#'}</span><span dir="ltr">${sale.id}</span></div>
              <div><span dir="ltr">${timeStr}</span></div>
            </div>
            <div class="inv-meta">
              <div><span>${isRtl ? 'الزبون:' : 'Client:'}</span> <span class="bold">${clientName}</span></div>
              <div><span>${isRtl ? 'الدفع:' : 'Paiement:'}</span> <span class="bold">${pmText}</span></div>
            </div>
            <table class="items-table">
              <thead>
                <tr>
                  <th class="text-start">${isRtl ? 'السلعة / البيان' : 'Article'}</th>
                  <th class="text-center" style="width: 12mm;">${isRtl ? 'الكمية' : 'Qté'}</th>
                  <th class="text-end" style="width: 18mm;">${isRtl ? 'المجموع' : 'Total'}</th>
                </tr>
              </thead>
              <tbody>
                ${itemsHtml}
              </tbody>
            </table>
            ${discountVal > 0 ? `
              <div class="inv-summary">
                <span>${isRtl ? 'الخصم:' : 'Remise:'}</span>
                <span dir="ltr">-${formatNumber(discountVal)} ${currency}</span>
              </div>
            ` : ''}
            <div class="inv-total ${isReturn ? 'red' : 'green'}">
              <span>${isRtl ? 'إجمالي الفاتورة:' : 'Total Facture:'}</span>
              <span class="bold" dir="ltr">${isReturn ? '-' : ''}${formatNumber(Math.abs(rawTotal))} ${currency}</span>
            </div>
          </div>
          <div class="dashed-divider"></div>
        `;
      }).join('');

  const html = `
    <!DOCTYPE html>
    <html dir="${isRtl ? 'rtl' : 'ltr'}">
      <head>
        <meta charset="UTF-8"/>
        <title>${title} — ${period}</title>
        <style>
          @page { size: 80mm auto; margin: 0; }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body {
            font-family: monospace, 'Courier New', sans-serif;
            width: 68mm; max-width: 68mm;
            margin: 0 auto; padding: 10px 14px;
            color: #000; font-size: 11.5px;
            line-height: 1.4;
            direction: ${isRtl ? 'rtl' : 'ltr'};
          }
          .center { text-align: center; }
          .text-start { text-align: ${isRtl ? 'right' : 'left'}; }
          .text-center { text-align: center; }
          .text-end { text-align: ${isRtl ? 'left' : 'right'}; }
          .bold { font-weight: bold; }
          .green { color: #000; font-weight: bold; }
          .red { color: #000; font-weight: bold; }
          .divider { border-bottom: 2px solid #000; margin: 8px 0; }
          .dashed-divider { border-bottom: 1px dashed #9ca3af; margin: 10px 0; }
          .row { display: flex; justify-content: space-between; padding: 2px 0; font-size: 11px; }
          .row-lg { display: flex; justify-content: space-between; padding: 4px 0; font-size: 13px; font-weight: bold; }
          .section-title { font-size: 11px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.05em; margin: 10px 0 4px; border-bottom: 1px solid #000; padding-bottom: 2px; }
          .mt-2 { margin-top: 10px; }
          .inv-block { margin: 8px 0 4px; }
          .inv-header { display: flex; justify-content: space-between; font-size: 11.5px; font-weight: 900; margin-bottom: 4px; background: #f3f4f6; padding: 4px 5px; border-radius: 3px; }
          .inv-header-return { background: transparent; border-bottom: 2px dashed #000; color: #000; }
          .inv-meta { display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 5px; padding: 0 2px; }
          .items-table { width: 100%; border-collapse: collapse; margin: 4px 0; font-size: 11px; }
          .items-table th { border-bottom: 1px solid #000; padding: 3px 0; font-weight: bold; font-size: 10px; opacity: 0.8; }
          .items-table td { padding: 4px 0; vertical-align: top; border-bottom: 1px dotted #e5e7eb; }
          .item-name { max-width: 44mm; word-break: break-word; }
          .item-price { font-size: 9.5px; color: #4b5563; margin-top: 1px; font-weight: normal; }
          .inv-summary { display: flex; justify-content: space-between; font-size: 10.5px; padding: 2px; color: #6b7280; }
          .inv-total { display: flex; justify-content: space-between; font-size: 12px; font-weight: bold; margin-top: 4px; border-top: 1px solid #000; padding: 4px 2px 0; }
        </style>
      </head>
      <body>
        <div class="center">
          <div style="font-size:18px; font-weight:900;">${shopName}</div>
          ${shopPhone ? `<div style="font-size:10px; margin-top:2px;">${isRtl ? 'الهاتف:' : 'Tél:'} ${shopPhone}</div>` : ''}
          <div style="font-size:12px; font-weight:900; margin-top:6px; background: #000; color: #fff; padding: 3px 6px; border-radius: 3px; display: inline-block;">${title}</div>
          <div style="font-size:11px; font-weight:bold; margin-top:5px;">${period}</div>
        </div>

        <div class="divider"></div>

        <div class="section-title">${isRtl ? 'تفاصيل العمليات والفواتير' : 'DÉTAIL DES TRANSACTIONS'}</div>
        ${salesHtml}

        <div class="divider"></div>

        <div class="section-title">${isRtl ? 'ملخص إجمالي للفترة' : 'RÉSUMÉ DE LA PÉRIODE'}</div>
        <div class="row"><span>${isRtl ? 'عدد المبيعات:' : 'Nombre de ventes:'}</span><span class="bold" dir="ltr">${salesCount}</span></div>
        <div class="row"><span>${isRtl ? 'عدد الإرجاعات:' : 'Nombre de retours:'}</span><span class="bold red" dir="ltr">${returnCount}</span></div>
        <div class="row"><span>${isRtl ? 'إجمالي المبيعات:' : 'Total brut:'}</span><span class="bold green" dir="ltr">${formatNumber(totalRevenue)} ${currency}</span></div>
        ${totalReturns > 0 ? `<div class="row red"><span>${isRtl ? 'إجمالي الإرجاعات:' : 'Total retours:'}</span><span class="bold" dir="ltr">-${formatNumber(totalReturns)} ${currency}</span></div>` : ''}
        ${totalDiscount > 0 ? `<div class="row"><span>${isRtl ? 'إجمالي الخصومات:' : 'Remises accordées:'}</span><span class="bold" dir="ltr">-${formatNumber(totalDiscount)} ${currency}</span></div>` : ''}
        <div class="divider" style="margin: 4px 0;"></div>
        <div class="row-lg"><span>${isRtl ? 'المجموع الصافي:' : 'Chiffre net:'}</span><span dir="ltr">${formatNumber(netRevenue)} ${currency}</span></div>

        <div class="section-title mt-2">${isRtl ? 'توزيع طرق الدفع' : 'RÉPARTITION PAIEMENTS'}</div>
        <div class="row"><span>${isRtl ? 'نقداً (كاش):' : 'Espèces:'}</span><span class="bold" dir="ltr">${formatNumber(cash)} ${currency}</span></div>
        ${card !== 0 ? `<div class="row"><span>${isRtl ? 'بطاقة بنكية:' : 'Carte:'}</span><span class="bold" dir="ltr">${formatNumber(card)} ${currency}</span></div>` : ''}
        ${check !== 0 ? `<div class="row"><span>${isRtl ? 'شيك بنكي:' : 'Chèque:'}</span><span class="bold" dir="ltr">${formatNumber(check)} ${currency}</span></div>` : ''}
        ${debt !== 0 ? `<div class="row red"><span>${isRtl ? 'كريدي (ديون):' : 'Crédit:'}</span><span class="bold" dir="ltr">${formatNumber(debt)} ${currency}</span></div>` : ''}
        ${wallet !== 0 ? `<div class="row"><span>${isRtl ? 'محفظة رقمية:' : 'Portefeuille:'}</span><span class="bold" dir="ltr">${formatNumber(wallet)} ${currency}</span></div>` : ''}

        <div class="divider"></div>
        <div class="center" style="font-size:10px; opacity:0.7; margin-top:8px;">
          ${isRtl ? 'تاريخ وساعة الطباعة:' : 'Imprimé le:'} <span dir="ltr">${printTime}</span>
        </div>
        <div class="center" style="font-size:9px; opacity:0.4; margin-top:4px;">— GAMRA Vétérinaire THERMAL DETAILED REPORT —</div>
      </body>
    </html>
  `;

  const w = window.open('', '_blank');
  if (!w) return;
  w.document.write(html);
  w.document.close();
  setTimeout(() => { w.print(); }, 300);
}
