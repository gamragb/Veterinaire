import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { Sale } from '../storage';
import toast from 'react-hot-toast';

export const handleSaveAsPDF = async (sale: Sale, isRtl: boolean, onStart?: () => void, onEnd?: () => void) => {
  const element = document.querySelector('.printable-only') as HTMLElement;
  if (!element) {
    toast.error(isRtl ? "لم يتم العثور على الفاتورة. يرجى المحاولة مرة أخرى." : "Invoice not found. Please try again.");
    return;
  }
  
  if (onStart) onStart();

  try {
    const canvas = await html2canvas(element, {
      scale: 2, // Higher scale for better quality
      useCORS: true,
      logging: false,
    });
    
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
    pdf.save(`Invoice-${sale.id || 'draft'}.pdf`);
    toast.success(isRtl ? "تم حفظ الفاتورة بنجاح" : "Invoice saved successfully!");
  } catch (err) {
    console.error("Failed to export PDF", err);
    toast.error(isRtl ? "فشل حفظ الفاتورة" : "Failed to save invoice");
  } finally {
    if (onEnd) onEnd();
  }
};

export const handleSendWhatsApp = (sale: Sale, isRtl: boolean, clientPhone?: string) => {
  const currency = "DH";
  let message = isRtl
    ? `*ملخص الفاتورة*\n\n` +
      `التاريخ: ${new Date(sale.date).toLocaleDateString()}\n` +
      `المجموع: ${sale.finalTotal.toFixed(2)} ${currency}\n\n` +
      `*المنتجات:*\n`
    : `*Invoice Summary*\n\n` +
      `Date: ${new Date(sale.date).toLocaleDateString()}\n` +
      `Total: ${sale.finalTotal.toFixed(2)} ${currency}\n\n` +
      `*Items:*\n`;

  sale.items.forEach((item) => {
    message += `- ${item.name} x${item.qty} (${(item.price * item.qty).toFixed(2)} ${currency})\n`;
  });

  message += isRtl ? `\nشكراً لتعاملكم معنا!` : `\nThank you for your business!`;

  const encodedMessage = encodeURIComponent(message);
  let whatsappUrl = `https://wa.me/?text=${encodedMessage}`;
  
  if (clientPhone) {
    const cleanPhone = clientPhone.replace(/\D/g, '');
    whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodedMessage}`;
  }

  window.open(whatsappUrl, '_blank');
};
