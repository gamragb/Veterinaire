const fs = require('fs');

const missingTranslations = {
  cheques_title: { ar: "إدارة الشيكات", fr: "Gestion des chèques", en: "Cheques Management" },
  cheques_desc: { ar: "إدارة ومتابعة الشيكات البنكية الخاصة بالزبناء والموردين بكل سهولة.", fr: "Gérer et suivre facilement les chèques bancaires des clients et fournisseurs.", en: "Manage and track client and supplier bank cheques easily." },
  add_cheque: { ar: "إضافة شيك جديد", fr: "Ajouter un chèque", en: "Add Cheque" },
  bank_name: { ar: "اسم البنك", fr: "Nom de la banque", en: "Bank Name" },
  bounced: { ar: "مرفوض / بدون رصيد", fr: "Rejeté / Sans provision", en: "Bounced / NSF" },
  checkDueDate: { ar: "تاريخ الدفع", fr: "Date d'échéance", en: "Due Date" },
  checkNumber: { ar: "رقم الشيك", fr: "Numéro du chèque", en: "Cheque Number" },
  checkOwner: { ar: "صاحب الشيك", fr: "Propriétaire du chèque", en: "Cheque Owner" },
  cheque_number: { ar: "رقم الشيك", fr: "Numéro de chèque", en: "Cheque Number" },
  confirm: { ar: "تأكيد", fr: "Confirmer", en: "Confirm" },
  confirm_delete: { ar: "تأكيد الحذف", fr: "Confirmer la suppression", en: "Confirm Deletion" },
  costPrice: { ar: "سعر التكلفة", fr: "Prix de revient", en: "Cost Price" },
  due_date: { ar: "تاريخ الاستحقاق", fr: "Date d'échéance", en: "Due Date" },
  due_today: { ar: "يستحق اليوم", fr: "À encaisser aujourd'hui", en: "Due Today" },
  incoming: { ar: "مداخيل (شيكات الزبناء)", fr: "Recettes (Chèques clients)", en: "Incoming (Client Cheques)" },
  name: { ar: "الاسم", fr: "Nom", en: "Name" },
  note: { ar: "ملاحظة", fr: "Note", en: "Note" },
  outgoing: { ar: "مصاريف (شيكات للموردين)", fr: "Dépenses (Chèques fournisseurs)", en: "Outgoing (Supplier Cheques)" },
  overdue: { ar: "متأخر الدفع", fr: "En retard / Dépassé", en: "Overdue" },
  paid: { ar: "مدفوع / تم صرفه", fr: "Encaissé / Payé", en: "Paid / Cashed" },
  party_name: { ar: "اسم الطرف (الزبون/المورد)", fr: "Nom de la partie (Client/Frs)", en: "Party Name" },
  paymentMethod: { ar: "طريقة الدفع", fr: "Moyen de paiement", en: "Payment Method" },
  pending: { ar: "في الانتظار", fr: "En attente", en: "Pending" },
  price: { ar: "السعر", fr: "Prix", en: "Price" },
  qty: { ar: "الكمية", fr: "Quantité (Qté)", en: "Qty" },
  search_placeholder: { ar: "البحث هنا...", fr: "Rechercher ici...", en: "Search here..." },
  select_bank: { ar: "اختر البنك...", fr: "Sélectionnez la banque...", en: "Select Bank..." },
  total_incoming: { ar: "إجمالي المداخيل", fr: "Total des recettes", en: "Total Incoming" },
  total_outgoing: { ar: "إجمالي المصاريف", fr: "Total des dépenses", en: "Total Outgoing" }
};

let content = fs.readFileSync('c:/Users/HP/Downloads/GAMRA/src/i18n.ts', 'utf8');

for (const lang of ['ar', 'fr', 'en']) {
  let injection = '';
  for (const [key, trans] of Object.entries(missingTranslations)) {
    injection += `\n    ${key}: "${trans[lang]}",`;
  }
  
  // Regex to find the end of the language block
  const regex = new RegExp(`(${lang}: \\{[\\s\\S]*?)(  \\}(,|\\n))`);
  content = content.replace(regex, `$1${injection}\n$2`);
}

fs.writeFileSync('c:/Users/HP/Downloads/GAMRA/src/i18n.ts', content, 'utf8');
console.log('Translations updated successfully.');
