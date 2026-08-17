import React from 'react';
import { Sale, Client } from '../storage';
import { Receipt } from 'lucide-react';
import { useInvoiceMap } from '../utils';

// --- Printable Invoice Component ---
export function PrintableInvoice({
  sale,
  t,
  isRtl,
  clients,
  settings,
  salesList = [],
}: {
  sale: Sale;
  t: any;
  isRtl: boolean;
  clients: Client[];
  settings: any;
  salesList?: any[];
}) {
  const client = sale.clientId
    ? clients.find((c) => c.id === sale.clientId)
    : null;
  // Fallback name if client record was deleted
  const displayClientName = client?.name || sale.clientName || sale.walkInClientName || null;
  const displayClientPhone = client?.phone || null;
  const displayClientAddress = client?.address || null;

  const invoiceMap = useInvoiceMap(salesList || []);
  const getInvoiceNumber = (saleId: string) => {
    if (!saleId) return "000001";
    if (saleId.startsWith("DRAFT-")) return "000000";
    return invoiceMap.get(saleId) || String(salesList.length + 1).padStart(6, "0");
  };

  let paymentStr = "";
  if (sale.paymentMethod === "cash") {
    paymentStr = isRtl ? "نقداً (كاش)" : "Cash";
  } else if (sale.paymentMethod === "card") {
    paymentStr = isRtl ? "بطاقة بنكية" : "Bank Card";
  } else if (sale.paymentMethod === "wallet") {
    paymentStr = isRtl ? "محفظة مادية" : "Digital Wallet";
  } else if (sale.paymentMethod === "credit") {
    paymentStr = isRtl ? "كريدي (ديون)" : "Credit (Debt)";
  } else {
    paymentStr = String(sale.paymentMethod || "");
  }

  const format = settings?.invoiceFormat || 'ticket';
  const shopName = settings?.invoiceName || settings?.shopName || "GAMRA Vétérinaire";
  const shopPhone = settings?.invoicePhone || settings?.shopPhone || "";

  if (format === 'a4') {
    return (
      <div
        className="p-8 sm:p-12 font-sans text-sm max-w-[800px] w-full mx-auto bg-white text-black min-h-[1000px] flex flex-col print:p-0 print:shadow-none"
        dir={isRtl ? "rtl" : "ltr"}
      >
        {/* A4 Header */}
        <div className="flex justify-between items-start border-b-2 border-slate-800 pb-8 mb-8">
          <div className="space-y-2">
            <h1 className="text-4xl font-black tracking-tighter uppercase text-slate-900">
              {shopName}
            </h1>
            <p className="text-sm font-bold text-slate-500">
              {settings?.shopAddress || "Casablanca, Morocco"}
            </p>
            {shopPhone && (
              <p className="text-sm font-bold text-slate-500">
                {isRtl ? "الهاتف: " : "Phone: "}<span dir="ltr">{shopPhone}</span>
              </p>
            )}
          </div>
          <div className={`text-2xl font-black text-slate-300 uppercase tracking-widest ${isRtl ? "text-left" : "text-right"}`}>
            {isRtl ? "فاتورة" : "INVOICE"}
          </div>
        </div>

        {/* Invoice Info & Client */}
        <div className="grid grid-cols-2 gap-8 mb-12">
          <div className="space-y-3 p-6 bg-slate-50 rounded-2xl border border-slate-100">
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-4">
              {isRtl ? "معلومات الفاتورة" : "Invoice Info"}
            </h3>
            <div className="flex justify-between">
              <span className="font-bold text-slate-500">{isRtl ? "رقم الفاتورة:" : "Invoice No:"}</span>
              <span className="font-black font-mono text-slate-900">#{getInvoiceNumber(sale.id)}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-bold text-slate-500">{isRtl ? "التاريخ:" : "Date:"}</span>
              <span className="font-black text-slate-900">{new Date(sale.date).toLocaleDateString(isRtl ? "ar-MA" : "en-US")}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-bold text-slate-500">{isRtl ? "طريقة الدفع:" : "Payment:"}</span>
              <span className="font-black text-slate-900">{paymentStr}</span>
            </div>
          </div>

          <div className="space-y-3 p-6 bg-slate-50 rounded-2xl border border-slate-100">
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-4">
              {isRtl ? "الزبون" : "Bill To"}
            </h3>
            {displayClientName ? (
              <>
                <div className="font-black text-lg text-slate-900">{displayClientName}</div>
                {displayClientPhone && <div className="font-bold text-slate-500">{displayClientPhone}</div>}
                {displayClientAddress && <div className="font-bold text-slate-500 mt-2">{displayClientAddress}</div>}
              </>
            ) : (
              <div className="font-black text-slate-400 italic">
                {isRtl ? "زبون عابر" : "Walk-in Customer"}
              </div>
            )}
          </div>
        </div>

        {/* Items Table */}
        <div className="flex-1">
          <table className="w-full text-left border-collapse" dir={isRtl ? "rtl" : "ltr"}>
            <thead>
              <tr className="border-b-2 border-slate-800 text-sm">
                <th className={`pb-4 font-black text-slate-400 uppercase tracking-wider ${isRtl ? "text-right" : "text-left"}`}>
                  {isRtl ? "المنتج" : "Description"}
                </th>
                <th className="pb-4 font-black text-slate-400 uppercase tracking-wider text-center">
                  {isRtl ? "الكمية" : "Qty"}
                </th>
                <th className="pb-4 font-black text-slate-400 uppercase tracking-wider text-center">
                  {isRtl ? "الثمن بالدرهم" : "Unit Price (DH)"}
                </th>
                <th className={`pb-4 font-black text-slate-400 uppercase tracking-wider ${isRtl ? "text-left" : "text-right"}`}>
                  {isRtl ? "المجموع بالدرهم" : "Total (DH)"}
                </th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {sale.items.map((item, idx) => (
                <tr key={item.productId || idx} className="border-b border-slate-100">
                  <td className={`py-4 text-lg font-black text-slate-900 ${isRtl ? "text-right" : "text-left"}`}>
                    {item.name}
                  </td>
                  <td className="py-4 text-lg font-black text-slate-900 text-center">
                    {item.qty}
                  </td>
                  <td className="py-4 text-lg font-black text-slate-900 text-center">
                    {item.price.toFixed(2)}
                  </td>
                  <td className={`py-4 text-lg font-black text-slate-900 ${isRtl ? "text-left" : "text-right"}`}>
                    {(item.price * (item.qty || 0)).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="mt-12 flex justify-end">
          <div className="w-full sm:w-1/2 md:w-5/12 lg:w-1/3 space-y-4">
            <div className="flex justify-between text-sm font-bold text-slate-500">
              <span>{t("subtotal")}</span>
              <span dir="ltr">{sale.total.toFixed(2)} DH</span>
            </div>
            {sale.discount > 0 && (
              <div className="flex justify-between text-sm font-black text-slate-900">
                <span>{t("discount")}</span>
                <span dir="ltr">-{sale.discount.toFixed(2)} DH</span>
              </div>
            )}
            <div className="flex justify-between items-end gap-4 text-2xl font-black text-slate-900 border-t-2 border-slate-800 pt-4 mt-4">
              <span className="shrink-0">{t("total")}</span>
              <span dir="ltr" className="text-right whitespace-nowrap"><span dir="ltr">{sale.finalTotal.toFixed(2)} DH</span></span>
            </div>
            {sale.paymentMethod === "check" && sale.checkAmount !== undefined && sale.checkAmount > 0 && sale.checkAmount < sale.finalTotal && (
              <>
                <div className="flex justify-between gap-4 text-sm font-black text-emerald-600 bg-emerald-50 p-4 rounded-xl mt-4">
                  <span className="shrink-0">
                    {isRtl ? "المدفوع بالشيك:" : "Paid by Check:"}
                  </span>
                  <span dir="ltr" className="text-right whitespace-nowrap"><span dir="ltr">{sale.checkAmount.toFixed(2)} DH</span></span>
                </div>
                <div className="flex justify-between gap-4 text-sm font-black text-rose-600 bg-rose-50 p-4 rounded-xl mt-4">
                  <span className="shrink-0">
                    {isRtl ? "الباقي (كريدي):" : "Remaining Debt:"}
                  </span>
                  <span dir="ltr" className="text-right whitespace-nowrap"><span dir="ltr">{(sale.finalTotal - sale.checkAmount).toFixed(2)} DH</span></span>
                </div>
              </>
            )}
            {sale.paymentMethod === "credit" && sale.paidAmount !== undefined && sale.paidAmount > 0 && (
              <>
                <div className="flex justify-between gap-4 text-sm font-black text-emerald-600 bg-emerald-50 p-4 rounded-xl mt-4">
                  <span className="shrink-0">
                    {isRtl ? "التسبيق:" : "Paid Upfront (Avance):"}
                  </span>
                  <span dir="ltr" className="text-right whitespace-nowrap"><span dir="ltr">{sale.paidAmount.toFixed(2)} DH</span></span>
                </div>
                <div className="flex justify-between gap-4 text-sm font-black text-rose-600 bg-rose-50 p-4 rounded-xl mt-4">
                  <span className="shrink-0">
                    {isRtl ? "الباقي (كريدي):" : "Remaining Debt:"}
                  </span>
                  <span dir="ltr" className="text-right whitespace-nowrap"><span dir="ltr">{(sale.finalTotal - sale.paidAmount).toFixed(2)} DH</span></span>
                </div>
              </>
            )}
            {sale.paymentMethod === "credit" && client && (
              <div className="flex justify-between gap-4 text-sm font-black text-rose-600 bg-rose-50 p-4 rounded-xl mt-4">
                <span className="shrink-0">
                  {isRtl ? "مجموع الديون الحالي:" : "Total Current Debt:"}
                </span>
                <span dir="ltr" className="text-right whitespace-nowrap"><span dir="ltr">{client.debt.toFixed(2)} DH</span></span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="mt-auto pt-16 border-t border-slate-200 text-center space-y-2">
          {settings?.invoiceTerms && (
            <p className="text-sm font-bold text-slate-500 whitespace-pre-wrap mb-6 pb-6 border-b border-slate-100">
              {settings.invoiceTerms}
            </p>
          )}
          <h2 className="text-xl font-black text-slate-800 italic">
            {shopName}
          </h2>
          <p className="text-sm font-bold text-slate-400">
            {isRtl ? "شكراً لتعاملكم معنا" : "Thank you for your business!"}
          </p>
        </div>
      </div>
    );
  }

  // Fallback to Thermal Receipt Format
  return (
    <div
      className="p-4 sm:p-6 font-sans text-xs max-w-[380px] mx-auto bg-white text-black border border-dashed border-slate-300 print:border-none print:px-2 print:py-2 print:max-w-full print:w-full print:mx-0 print:shadow-none"
      dir={isRtl ? "rtl" : "ltr"}
    >
      <div className="text-center mb-6 space-y-1.5">
        <h1 className="text-2xl font-black tracking-tighter uppercase italic">
          {shopName}
        </h1>
        <p className="text-[11px] font-bold">
          {settings?.shopAddress || "Casablanca, Morocco"}
        </p>
        {shopPhone && (
          <p className="text-[11px] font-bold">
            {isRtl ? "الهاتف: " : "Phone: "}<span dir="ltr">{shopPhone}</span>
          </p>
        )}
      </div>

      <div
        className={`border-y border-black py-3 mb-6 space-y-1.5 text-[11px] font-bold ${isRtl ? "text-right" : "text-left"}`}
      >
        <div className="flex justify-between">
          <span>{isRtl ? "رقم الفاتورة:" : "Invoice No:"}</span>
          <span className="font-black font-mono">
            {getInvoiceNumber(sale.id)}
          </span>
        </div>
        <div className="flex justify-between">
          <span>{isRtl ? "التاريخ:" : "Date:"}</span>
          <span dir="ltr">
            {new Date(sale.date).toLocaleString(isRtl ? "ar-MA" : "en-US")}
          </span>
        </div>
        <div className="flex justify-between">
          <span>{isRtl ? "طريقة الدفع:" : "Payment:"}</span>
          <span className="font-black underline">{paymentStr}</span>
        </div>
        {displayClientName && (
          <div className="flex justify-between border-t border-dashed border-slate-300 pt-1.5 mt-1.5">
            <span>{isRtl ? "الزبون:" : "Customer:"}</span>
            <span className="font-black">{displayClientName}</span>
          </div>
        )}
        {displayClientPhone && (
          <div className="flex justify-between">
            <span>{isRtl ? "الهاتف:" : "Phone:"}</span>
            <span dir="ltr">{displayClientPhone}</span>
          </div>
        )}

      </div>

      <div className="mb-6 w-full overflow-hidden">
        <table className="w-full border-collapse border border-slate-400 text-center text-xs font-black text-black table-fixed" dir={isRtl ? "rtl" : "ltr"}>
          <thead>
            <tr className="bg-slate-200 print:bg-slate-200 border-b border-slate-400" style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
              <th className="border-x border-slate-400 py-1 px-0.5 w-[12%]">{isRtl ? "العدد" : "Qty"}</th>
              <th className="border-x border-slate-400 py-1 px-1 w-[46%]">{isRtl ? "البضاعة" : "Product"}</th>
              <th className="border-x border-slate-400 py-1 px-0.5 w-[21%]">{isRtl ? "الثمن" : "Price"}</th>
              <th className="border-x border-slate-400 py-1 px-0.5 w-[21%]">{isRtl ? "المجموع" : "Total"}</th>
            </tr>
          </thead>
          <tbody>
            {sale.items.map((item, idx) => {
              const qty = parseFloat(item.qty as any) || 0;
              const price = parseFloat(item.price as any) || 0;
              const total = qty * price;
              return (
                <tr key={item.productId || idx} className="border-b border-slate-300 text-xs font-bold">
                  <td className="border-x border-slate-400 py-1 px-0.5"><span dir="ltr">{qty}</span></td>
                  <td className={`border-x border-slate-400 py-1 px-1 ${isRtl ? "text-right" : "text-left"} leading-tight break-words`}>
                    {item.name}
                  </td>
                  <td className="border-x border-slate-400 py-1 px-0.5"><span dir="ltr">{price.toFixed(2)}</span></td>
                  <td className="border-x border-slate-400 py-1 px-0.5 font-black"><span dir="ltr">{total.toFixed(2)}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="border-t border-black pt-4 space-y-2">
        <div className="flex justify-between text-xs font-bold">
          <span>{t("subtotal")}</span>
          <span dir="ltr">{(parseFloat(sale.total as any) || 0).toFixed(2)} DH</span>
        </div>
        {sale.discount > 0 && (
          <div className="flex justify-between text-xs font-black text-black">
            <span>{t("discount")}</span>
            <span dir="ltr">-{(parseFloat(sale.discount as any) || 0).toFixed(2)} DH</span>
          </div>
        )}
        <div className="flex justify-between text-lg font-black border-t border-black pt-2">
          <span>{t("total")}</span>
          <span dir="ltr">{(parseFloat(sale.finalTotal as any) || 0).toFixed(2)} DH</span>
        </div>
        {sale.paymentMethod === "check" && sale.checkAmount !== undefined && sale.checkAmount > 0 && sale.checkAmount < sale.finalTotal && (
          <>
            <div className="flex justify-between text-xs font-black text-emerald-600 pt-1.5 mt-1.5">
              <span>{isRtl ? "المدفوع بالشيك:" : "Paid by Check:"}</span>
              <span dir="ltr">{(parseFloat(sale.checkAmount as any) || 0).toFixed(2)} DH</span>
            </div>
            <div className="flex justify-between text-xs font-black border-t border-dashed border-red-200 text-red-600 pt-1.5 mt-1.5">
              <span>{isRtl ? "الباقي (كريدي):" : "Remaining Debt:"}</span>
              <span dir="ltr">{(sale.finalTotal - sale.checkAmount).toFixed(2)} DH</span>
            </div>
          </>
        )}
        {sale.paymentMethod === "credit" && sale.paidAmount !== undefined && sale.paidAmount > 0 && (
          <>
            <div className="flex justify-between text-xs font-black text-emerald-600 pt-1.5 mt-1.5">
              <span>{isRtl ? "التسبيق:" : "Paid Upfront:"}</span>
              <span dir="ltr">{(parseFloat(sale.paidAmount as any) || 0).toFixed(2)} DH</span>
            </div>
            <div className="flex justify-between text-xs font-black border-t border-dashed border-black text-black pt-1.5 mt-1.5">
              <span>{isRtl ? "الباقي (كريدي):" : "Remaining Debt:"}</span>
              <span dir="ltr">{(sale.finalTotal - sale.paidAmount).toFixed(2)} DH</span>
            </div>
          </>
        )}
        {sale.paymentMethod === "credit" && (client || displayClientName) && (
          <div className="flex justify-between text-xs font-black border-t border-dashed border-black text-black pt-1.5 mt-1.5">
            <span>
              {isRtl ? "مجموع الكريدي الحالي:" : "Current Client Debt:"}
            </span>
            <span dir="ltr">{(client?.debt || 0).toFixed(2)} DH</span>
          </div>
        )}
      </div>

      <div className="mt-10 text-center space-y-4">
        {settings?.invoiceTerms && (
          <p className="text-[10px] font-bold text-black whitespace-pre-wrap pb-3 border-b border-slate-200">
            {settings.invoiceTerms}
          </p>
        )}
        <p className="text-[10px] font-bold italic opacity-60">
          {isRtl ? "شكراً لزيارتكم" : "Thank you for your visit"}
        </p>
      </div>
    </div>
  );
}