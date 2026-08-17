import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BookOpen, Search, ShoppingCart, BarChart3, Users, Boxes, Store,
  CreditCard, Archive, AlertTriangle, ShieldCheck, Keyboard, Sparkles,
  ChevronDown, ChevronUp, CheckCircle2, HelpCircle, Lightbulb, Printer,
  FileText, ArrowRight, ArrowLeft, Layers, Zap, Check, Share2, RefreshCw
} from 'lucide-react';
import { cn } from '../utils';

interface GuideSection {
  id: string;
  titleAr: string;
  titleFr: string;
  category: 'pos' | 'dashboard' | 'clients_debt' | 'stock_suppliers' | 'cheques_returns' | 'archive_logs' | 'staff_settings' | 'shortcuts';
  icon: any;
  summaryAr: string;
  summaryFr: string;
  features: {
    titleAr: string;
    titleFr: string;
    descAr: string;
    descFr: string;
  }[];
  steps?: {
    step: number;
    titleAr: string;
    titleFr: string;
    descAr: string;
    descFr: string;
  }[];
  proTipAr?: string;
  proTipFr?: string;
}

export default function GuideView({ language = 'ar' }: { language?: string }) {
  const isRtl = language === 'ar';
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [expandedCardId, setExpandedCardId] = useState<string | null>('pos_main');

  const categories = [
    { id: 'all', labelAr: 'جميع الدلائل والشروحات', labelFr: 'Tous les modules', icon: BookOpen },
    { id: 'pos', labelAr: 'نقطة البيع (الكاشير)', labelFr: 'POS & Ventes', icon: ShoppingCart },
    { id: 'dashboard', labelAr: 'التقارير والأرباح', labelFr: 'Statistiques & KPI', icon: BarChart3 },
    { id: 'clients_debt', labelAr: 'الزبناء والديون', labelFr: 'Clients & Crédits', icon: Users },
    { id: 'stock_suppliers', labelAr: 'المخزون والموردون', labelFr: 'Stock & Fournisseurs', icon: Boxes },
    { id: 'cheques_returns', labelAr: 'الشيكات والتالف', labelFr: 'Chèques & Pertes', icon: CreditCard },
    { id: 'archive_logs', labelAr: 'الأرشيف والتعديل', labelFr: 'Archives & Historique', icon: Archive },
    { id: 'staff_settings', labelAr: 'الموظفون والمزامنة', labelFr: 'Personnel & Cloud', icon: ShieldCheck },
    { id: 'shortcuts', labelAr: 'اختصارات لوحة المفاتيح', labelFr: 'Raccourcis Clavier', icon: Keyboard },
  ];

  const guideSections: GuideSection[] = [
    {
      id: 'pos_main',
      titleAr: 'شاشة نقطة البيع (POS - الكاشير السريع)',
      titleFr: 'Point de Vente (POS - Caisse Rapide)',
      category: 'pos',
      icon: ShoppingCart,
      summaryAr: 'القلب النابض للبرنامج؛ تتيح لك إتمام المبيعات بسرعة فائقة بالباركود أو بالبحث، مع دعم البيع النقدي، الكريدي، والدفع المختلط.',
      summaryFr: 'Le cœur du système ; permet de réaliser des ventes ultra-rapides par code-barres ou recherche, avec gestion du cash, crédit et paiement mixte.',
      features: [
        {
          titleAr: 'البحث وقراءة الباركود الفوري',
          titleFr: 'Recherche & Code-barres instantané',
          descAr: 'بمجرد تمرير السلعة على قارئ الباركود تُضاف فوراً للسلة. يمكنك أيضاً كتابة أي حرف من اسم السلعة في مربع البحث.',
          descFr: 'Scannez un code-barres pour ajouter l\'article immédiatement ou tapez son nom dans la barre de recherche rapide.'
        },
        {
          titleAr: 'طرق الدفع المتعددة (نقداً، كريدي، شيك، بطاقة)',
          titleFr: 'Modes de paiement multiples (Cash, Crédit, Chèque)',
          descAr: 'اختر طريقة الدفع بمرونة تامة. عند اختيار الكريدي (الدين)، يطلب النظام تحديد الزبون لإضافة المبلغ إلى ذمته تلقائياً.',
          descFr: 'Sélectionnez le mode de règlement en un clic. En mode Crédit, le montant s\'ajoute automatiquement au solde du client sélectionné.'
        },
        {
          titleAr: 'نظام إرجاع السلع (Return Mode)',
          titleFr: 'Mode Retour d\'articles (Return Mode)',
          descAr: 'زر مخصص بقلب الشاشة باللون البرتقالي (إرجاع سلعة). عند تفعيله تصبح الكميات والمبالغ سالبة لتخصم من الفاتورة أو الدين وتعود للمخزون.',
          descFr: 'Bouton dédié (Mode Retour). Une fois activé, les quantités deviennent négatives afin de réintégrer le stock et déduire la dette.'
        },
        {
          titleAr: 'الفواتير المعلقة (Draft / Hold)',
          titleFr: 'Mise en attente de factures (Drafts)',
          descAr: 'إذا أراد الزبون إضافة سلعة أخرى أثناء وجوده عند الكاشير، اضغط على "تعليق الفاتورة" لخدمة زبون آخر ثم استدعاء الفاتورة بضغطة زر.',
          descFr: 'Mettez une vente en attente pour servir un autre client, puis reprenez la facture à tout moment en un seul clic.'
        },
        {
          titleAr: 'التخفيض المباشر والباك (العلبة)',
          titleFr: 'Remises directes & Vente par Carton (Pack)',
          descAr: 'إمكانية إدخال خصم (تخفيض) على مستوى الفاتورة، أو التبديل بين البيع بالقطعة أو البيع بالباك (العلبة الكاملة) بسعر مختلف.',
          descFr: 'Appliquez une remise globale ou basculez entre la vente à l\'unité et la vente par carton (pack) avec un prix spécial.'
        }
      ],
      steps: [
        {
          step: 1,
          titleAr: 'إضافة المنتجات للسلة',
          titleFr: 'Ajouter les produits au panier',
          descAr: 'استخدم قارئ الباركود أو اضغط على السلعة من الشبكة لزيادة الكمية.',
          descFr: 'Scannez le code-barres ou cliquez sur la carte du produit.'
        },
        {
          step: 2,
          titleAr: 'تحديد الزبون والخصم (إن وجد)',
          titleFr: 'Sélectionner le client & la remise',
          descAr: 'اختر اسم الزبون من القائمة العلوية إذا كانت الفاتورة بالدين أو شيك.',
          descFr: 'Sélectionnez le client en haut si la vente est à crédit ou par chèque.'
        },
        {
          step: 3,
          titleAr: 'الضغط على زر الدفع وطباعة التذكرة',
          titleFr: 'Valider le paiement et imprimer',
          descAr: 'اختر طريقة الدفع (Enter) لتسجيل المبيعات وطباعة التذكرة الحرارية أو A4.',
          descFr: 'Validez le mode de paiement pour enregistrer la vente et imprimer le ticket.'
        }
      ],
      proTipAr: 'نصيحة ذهبية: يمكنك استخدام زر F2 في الكاشير لإنشاء سلعة جديدة بسرعة فائقة دون مغادرة شاشة البيع!',
      proTipFr: 'Astuce Pro : Utilisez la touche F2 dans le POS pour créer un nouvel article instantanément sans quitter la caisse !'
    },
    {
      id: 'dashboard_profit',
      titleAr: 'لوحة التحكم وتحليلات الأرباح (النقدي vs الآجل)',
      titleFr: 'Tableau de Bord & Analyses des Profits (Cash vs Crédit)',
      category: 'dashboard',
      icon: BarChart3,
      summaryAr: 'مركز القيادة المالي؛ يعرض مؤشرات المبيعات، الأرباح الصافية، وتفصيل دقيق بين الربح المقبوض نقداً والربح المسجل في ديون الزبناء.',
      summaryFr: 'Centre de commandement financier ; affiche les KPI de vente, bénéfices nets et la ventilation précise entre profit cash et profit à crédit.',
      features: [
        {
          titleAr: 'الربح النقدي الصافي (Profit Cash)',
          titleFr: 'Profit Cash Net (Encaissé)',
          descAr: 'الأرباح الحقيقية التي دخلت الصندوق بالفعل (المبيعات النقدية + الدفعات والأقساط المستلمة من الزبناء مخصوماً منها المرتجعات والنفقات).',
          descFr: 'Les bénéfices réellement encaissés dans la caisse (Ventes cash + Règlements de dettes - Retours et dépenses).'
        },
        {
          titleAr: 'الربح الآجل / الكريدي (Profit Credit)',
          titleFr: 'Profit à Crédit (En dettes)',
          descAr: 'الأرباح المحتجزة داخل ديون الزبناء ومستحقاتهم. عند سداد الزبون لدينه، يتحول هذا الربح تلقائياً من آجل إلى نقدي في نفس اللحظة.',
          descFr: 'Les bénéfices rattachés aux créances clients. Lorsqu\'un client paye sa dette, ce profit bascule immédiatement en Profit Cash.'
        },
        {
          titleAr: 'الرسوم البيانية وتصدير Excel',
          titleFr: 'Graphiques & Exportation Excel',
          descAr: 'تتبع المبيعات اليومية والشهرية عبر الرسوم البيانية التفاعلية، مع إمكانية استخراج كافة التقارير الشاملة في ملف Excel بضغطة واحدة.',
          descFr: 'Suivez l\'évolution quotidienne et mensuelle sur des graphiques interactifs et exportez tous les rapports en Excel en un clic.'
        },
        {
          titleAr: 'التحليل الذكي عبر بالذكاء الاصطناعي (AI)',
          titleFr: 'Analyse Intelligente par IA (Gemini)',
          descAr: 'محرك ذكاء اصطناعي مدمج يحلل أداء متجرك، يعطيك نصائح لزيادة الأرباح، وينبهك للسلع الأكثر ركوداً والسلع الأكثر مبيعاً.',
          descFr: 'Moteur d\'IA intégré qui analyse les performances de votre boutique, offre des recommandations et identifie les articles à fort potentiel.'
        }
      ],
      proTipAr: 'معلومة هامة: مجموع (الربح النقدي + الربح الآجل) يساوي دائماً الربح الصافي الإجمالي للمتجر في تلك الفترة الزمنية الدقيقة.',
      proTipFr: 'Important : La somme (Profit Cash + Profit Crédit) est toujours égale au bénéfice net total de la boutique pour la période sélectionnée.'
    },
    {
      id: 'clients_management',
      titleAr: 'إدارة الزبناء وتسوية الديون وكشوفات الحساب',
      titleFr: 'Gestion des Clients, Règlements & Relevés de Compte',
      category: 'clients_debt',
      icon: Users,
      summaryAr: 'نظام متكامل لتتبع ديون الزبناء (الكريدي)، تسجيل الدفعات النقدية والشيكات، وإصدار كشوفات حساب مفصلة وحرارية في ثوانٍ.',
      summaryFr: 'Système complet pour suivre les créances clients, enregistrer les règlements et imprimer des relevés détaillés ou thermiques en quelques secondes.',
      features: [
        {
          titleAr: 'تسوية الديون ودفع الأقساط (Paiement)',
          titleFr: 'Règlement des dettes & acomptes',
          descAr: 'من بطاقة الزبون، اضغط على "إدارة الديون" لاختيار "تسوية دفعة حساب" سواء كانت نقداً أو بشيك بانكي مع تسجيل البيان أو الملاحظة.',
          descFr: 'Depuis la carte du client, cliquez sur "Gérer les dettes" pour enregistrer un versement en espèces ou par chèque avec observation.'
        },
        {
          titleAr: 'طباعة كشف الحساب (Relevé A4 & Ticket 80mm)',
          titleFr: 'Impression du relevé (A4 & Ticket 80mm)',
          descAr: 'إمكانية طباعة كشف حساب شامل يعرض جميع المعاملات، المبيعات السابقة، المبالغ المدفوعة، والمتبقي التراكمي في ورقة A4 أو في التذكرة الحرارية.',
          descFr: 'Imprimez un relevé complet affichant toutes les transactions, ventes passées, versements et solde cumulé sur A4 ou ticket thermique.'
        },
        {
          titleAr: 'تنبيهات استحقاق الديون المتأخرة',
          titleFr: 'Alertes des échéances de paiement',
          descAr: 'يقوم النظام تلقائياً بمراقبة تواريخ استحقاق الديون (`Due Date`) وإرسال إشعارات حمراء وصفراء في الجرس العلوي للزبناء المتأخرين عن السداد.',
          descFr: 'Le système surveille automatiquement les dates d\'échéance et envoie des alertes visuelles pour les clients en retard de paiement.'
        },
        {
          titleAr: 'إرجاع السلع للزبون (Walk-In Return)',
          titleFr: 'Retour direct d\'articles (Walk-In Return)',
          descAr: 'يمكنك أيضاً إرجاع سلعة للزبون مباشرة من شاشته لخصم ثمنها من دينه دون الحاجة للبحث عن رقم الفاتورة القديمة.',
          descFr: 'Vous pouvez retourner un article directement depuis le profil client pour déduire sa valeur de la dette sans chercher l\'ancienne facture.'
        }
      ],
      steps: [
        {
          step: 1,
          titleAr: 'فتح ملف الزبون أو إضافة زبون جديد',
          titleFr: 'Ouvrir le profil ou ajouter un client',
          descAr: 'ابحث باسم الزبون أو اضغط على "إضافة زبون جديد" مع تسجيل رقم الهاتف.',
          descFr: 'Recherchez le client par nom ou cliquez sur "Ajouter" avec ses coordonnées.'
        },
        {
          step: 2,
          titleAr: 'إجراء تسوية أو إضافة دين يدوي',
          titleFr: 'Enregistrer un versement ou une dette',
          descAr: 'اضغط على "إدارة الديون" ثم أدخل المبلغ وطريقة الدفع (نقداً / شيك).',
          descFr: 'Cliquez sur "Gérer les dettes", saisissez le montant et le mode (Cash / Chèque).'
        },
        {
          step: 3,
          titleAr: 'طباعة التقرير للزبون',
          titleFr: 'Imprimer le relevé pour le client',
          descAr: 'اختر "كشف A4" للشركات والمؤسسات أو "كشف حراري" للأفراد لتقديم إثبات المعاملات.',
          descFr: 'Choisissez "Relevé A4" ou "Ticket thermique" pour remettre le justificatif au client.'
        }
      ],
      proTipAr: 'نصيحة: عند إدخال شيك لزبون أثناء تسوية دينه، ينتقل الشيك تلقائياً إلى قسم "إدارة الشيكات" ليتم تتبعه وتنبيهك بتاريخ استحقاقه الصرف!',
      proTipFr: 'Astuce : En enregistrant un chèque lors d\'un règlement, il bascule automatiquement dans le module "Chèques" pour le suivi des échéances !'
    },
    {
      id: 'stock_management',
      titleAr: 'إدارة المخزون والسلع والتصنيفات الذكية',
      titleFr: 'Gestion des Stocks, Articles & Catégories Intelligentes',
      category: 'stock_suppliers',
      icon: Boxes,
      summaryAr: 'التحكم الكامل في المنتجات والتصنيفات، مراقبة الكميات وأسعار الشراء والبيع، مع تنبيهات ذكية لحماية المخزون من النفاد أو الخسارة.',
      summaryFr: 'Contrôle total des produits et catégories, suivi des quantités, coûts d\'achat et prix de vente, avec alertes anti-rupture et anti-erreur.',
      features: [
        {
          titleAr: 'تنبيهات نقص المخزون (Low Stock Alerts)',
          titleFr: 'Alertes de rupture de stock (Low Stock)',
          descAr: 'عندما تنخفض كمية أي سلعة عن الحد الأدنى المحدد لها (`Min Qty`)، تظهر السلعة فوراً باللون البرتقالي في قائمة التنبيهات بقسم المخزون.',
          descFr: 'Dès qu\'un article passe sous le seuil d\'alerte (Min Qty), il est signalé en orange dans le centre d\'alertes pour un réapprovisionnement rapide.'
        },
        {
          titleAr: 'حماية أخطاء التسعير (Price Error Alert)',
          titleFr: 'Détection des erreurs de prix (Price Error)',
          descAr: 'نظام حماية مدمج ينبهك باللون الأحمر في حال قمت بإدخال سعر بيع أقل من سعر الشراء أو التكلفة، لضمان عدم البيع بخسارة أبداً.',
          descFr: 'Protection intégrée signalant en rouge tout article dont le prix de vente est inférieur au coût d\'achat afin d\'éviter toute perte financière.'
        },
        {
          titleAr: 'تعديل كمية المخزون يدوياً (Stock Adjustment)',
          titleFr: 'Ajustement manuel du stock (Stock Adjustment)',
          descAr: 'يمكنك إضافة مخزون جديد (`in`)، سحب مخزون (`out`)، أو إرجاع للسلع التالفة والموردين (`return`) مع تحديث ديون المورد تلقائياً.',
          descFr: 'Ajustez le stock en entrée (in), sortie (out) ou retour fournisseur (return) avec mise à jour automatique de la dette fournisseur.'
        },
        {
          titleAr: 'استيراد وتصدير الجداول عبر Excel',
          titleFr: 'Importation et Exportation via Excel',
          descAr: 'يمكنك إدخال مئات المنتجات دفعة واحدة عبر استيراد ملف Excel، أو تصدير كافة بيانات المخزون الحالي لجرد المستودع.',
          descFr: 'Importez des centaines d\'articles en un coup via fichier Excel, ou exportez l\'état complet du stock pour vos inventaires.'
        }
      ],
      proTipAr: 'تذكر: قيمة المخزون الإجمالية المعروضة في البطاقة الزرقاء تُحسب بضرب (سعر شراء كل سلعة × كميتها المتوفرة في المخزن حالياً).',
      proTipFr: 'Rappel : La valeur totale du stock affichée en haut est calculée en multipliant (Prix d\'achat × Quantité disponible de chaque article).'
    },
    {
      id: 'suppliers_management',
      titleAr: 'إدارة الموردين والشركات ومتابعة المستحقات',
      titleFr: 'Gestion des Fournisseurs & Suivi des Dettes',
      category: 'stock_suppliers',
      icon: Store,
      summaryAr: 'تنظيم العلاقة مع الموردين وشركات التوزيع، تتبع قيم السلع المشتراة والمباعة لكل مورد، وإدارة الدفاتر المالية بسهولة.',
      summaryFr: 'Organisation des relations fournisseurs, suivi des valeurs de stock et vendues par fournisseur, et gestion simplifiée des règlements.',
      features: [
        {
          titleAr: 'إحصائيات "في المخزون" و "المباع" لكل مورد',
          titleFr: 'Statistiques "En Stock" et "Vendu" par fournisseur',
          descAr: 'تعرض بطاقة المورد قيمتين هامتين: قيمة السلع التابعة له والمتوفرة حالياً في المخزن، وقيمة السلع التي تم بيعها بالفعل للزبناء.',
          descFr: 'Chaque carte fournisseur affiche la valeur des marchandises en stock et la valeur totale des marchandises déjà vendues à vos clients.'
        },
        {
          titleAr: 'تسجيل دين جديد أو دفع دفعة للمورد',
          titleFr: 'Enregistrement de dettes et règlements fournisseurs',
          descAr: 'يمكنك تسجيل فاتورة مشتريات جديدة كدين للمورد، أو إدخال دفعة نقدية/شيك لسداد مستحقات المورد مع طباعة كشف حسابه الكامل.',
          descFr: 'Ajoutez une nouvelle dette d\'achat ou enregistrez un paiement (Cash / Chèque) avec impression immédiate du relevé fournisseur.'
        }
      ]
    },
    {
      id: 'cheques_module',
      titleAr: 'إدارة الشيكات البنكية (الواردة والصادرة)',
      titleFr: 'Gestion des Chèques Bancaires (Reçus & Émis)',
      category: 'cheques_returns',
      icon: CreditCard,
      summaryAr: 'وحدة رقابة شاملة على الشيكات البنكية، تتيح لك تصنيف الشيكات وتتبع تواريخ استحقاقها ومعالجة الشيكات المرتجعة بذكاء.',
      summaryFr: 'Module de contrôle complet des chèques, permettant de suivre les échéances et de gérer les impayés avec réintégration automatique des dettes.',
      features: [
        {
          titleAr: 'تتبع تواريخ الاستحقاق والتنبيهات',
          titleFr: 'Suivi des dates d\'échéance & alertes',
          descAr: 'يفرز النظام الشيكات تلقائياً إلى: "يستحق اليوم"، "متأخر الدفع" أو تواريخ مستقبلية، ليضمن لك عدم تفويت أي موعد صرف في البنك.',
          descFr: 'Le système classe automatiquement les chèques en : "Échéance aujourd\'hui", "En retard" ou à venir pour ne jamais rater un encaissement.'
        },
        {
          titleAr: 'معالجة الشيكات المرتجعة (Bounced Cheque)',
          titleFr: 'Gestion des chèques impayés / rejetés (Bounced)',
          descAr: 'ميزة ذكية جداً: عند تغيير حالة الشيك إلى "بدون رصيد (Bounced)"، يقوم النظام تلقائياً بإعادة مبلغ الشيك بالكامل إلى دين الزبون في كشف حسابه!',
          descFr: 'Fonctionnalité intelligente : si vous passez un chèque en "Rejeté / Impayé", le système réintègre automatiquement le montant dans la dette du client !'
        },
        {
          titleAr: 'تصنيف الشيكات (وارد من زبون / صادر لمورد)',
          titleFr: 'Classification (Reçus clients / Émis fournisseurs)',
          descAr: 'الفصل الواضح بين مداخيل الشيكات والمصاريف البنكية مع إمكانية إضافة شيك يدوي وتحديد البنك المغربي المناسب في ثوانٍ.',
          descFr: 'Séparation nette entre les chèques clients et chèques fournisseurs avec possibilité de saisie manuelle et sélection des banques marocaines.'
        }
      ]
    },
    {
      id: 'archive_module',
      titleAr: 'أرشيف الفواتير الشامل وتعديل أو إلغاء المبيعات',
      titleFr: 'Archives des Factures, Modification & Annulation (Void)',
      category: 'archive_logs',
      icon: Archive,
      summaryAr: 'السجل الكامل لجميع المعاملات السابقة؛ يتيح لك البحث في أي فاتورة، طباعتها، تعديل بياناتها، أو إلغائها مع تعديل المخزون والديون تلقائياً.',
      summaryFr: 'L\'historique complet de toutes les ventes ; permet de rechercher, imprimer, modifier ou annuler une facture avec ajustement automatique du stock et des crédits.',
      features: [
        {
          titleAr: 'تعديل الفاتورة (طريقة الدفع أو تغيير الزبون)',
          titleFr: 'Modification de facture (Mode de paiement ou Client)',
          descAr: 'إذا أخطأت في اختيار الزبون أو طريقة الدفع (مثلاً تحويل من نقد إلى كريدي)، اضغط على "تعديل الفاتورة" ليقوم النظام بضبط ديون الزبونين تلقائياً.',
          descFr: 'Si vous vous êtes trompé de client ou de mode de règlement, cliquez sur "Modifier" pour que le système recalcule automatiquement les soldes.'
        },
        {
          titleAr: 'إلغاء الفاتورة بالكامل (Void Invoice)',
          titleFr: 'Annulation complète de facture (Void)',
          descAr: 'زر إلغاء الفاتورة يمسح الفاتورة من الأرباح ويعيد كافة المنتجات والكميات للمخزون فوراً، ويخصم المبلغ من دين الزبون إذا كانت كريدي.',
          descFr: 'L\'annulation d\'une facture retire les montants des bénéfices, remet les articles en stock immédiatement et supprime la dette si elle était à crédit.'
        },
        {
          titleAr: 'إعادة طباعة الفواتير بأي مقاس',
          titleFr: 'Réimpression des factures en tout format',
          descAr: 'بإمكانك إعادة طباعة أي فاتورة قديمة سواء بالمقاس الحراري 80mm أو الورقة الرسمية A4 للشركات.',
          descFr: 'Réimprimez à tout moment une facture archivée en format ticket thermique 80mm ou sur papier officiel A4.'
        }
      ]
    },
    {
      id: 'damaged_products',
      titleAr: 'تقرير السلع التالفة وحساب الخسائر وإرجاعها للمورد',
      titleFr: 'Rapport des Produits Endommagés & Pertes',
      category: 'cheques_returns',
      icon: AlertTriangle,
      summaryAr: 'وحدة مخصصة لتوثيق السلع التالفة أو المكسورة، حساب الخسائر المالية بدقة، وتصدير التقارير لتصفية الحسابات أو إرجاعها للمورد.',
      summaryFr: 'Module dédié pour documenter la casse et les articles défectueux, calculer le coût exact des pertes et les déduire des fournisseurs.',
      features: [
        {
          titleAr: 'حساب الخسائر بناءً على سعر التكلفة الفعلي',
          titleFr: 'Calcul des pertes selon le coût réel d\'achat',
          descAr: 'يتم احتساب خسائر المنتجات التالفة بضرب (سعر الشراء × الكمية التالفة) ليعطيك الرقم الحقيقي للخسائر في تقريرك المالي.',
          descFr: 'Les pertes sont calculées en multipliant (Prix d\'achat × Quantité endommagée) pour refléter le coût exact sur vos bilans.'
        },
        {
          titleAr: 'تصدير تقرير السلع التالفة إلى Excel',
          titleFr: 'Exportation du rapport de casse en Excel',
          descAr: 'قم بفلترة التالف حسب الشهر الحالي أو الشهر الماضي ثم اضغط على زر "تصدير Excel" لتقديمه لشركة التأمين أو الجرد.',
          descFr: 'Filtrez par période et exportez le rapport complet en Excel pour vos inventaires ou déclarations.'
        }
      ]
    },
    {
      id: 'staff_permissions',
      titleAr: 'إدارة الموظفين والصلاحيات وحماية الأرباح',
      titleFr: 'Gestion du Personnel, Droits d\'accès & Sécurité',
      category: 'staff_settings',
      icon: ShieldCheck,
      summaryAr: 'التحكم التام في صلاحيات البائعين والموظفين؛ يمكنك إنشاء حسابات مخصصة ومنع وصول البائع لبيانات الأرباح أو حذف الفواتير.',
      summaryFr: 'Contrôle granulaire des accès employés ; créez des comptes vendeurs et restreignez l\'accès aux marges bénéficiaires ou aux suppressions.',
      features: [
        {
          titleAr: 'تخصيص الصلاحيات لكل بائع أو موظف',
          titleFr: 'Personnalisation des permissions par utilisateur',
          descAr: 'حدد بدقة ما يحق للموظف القيام به: (الوصول للمخزون، إضافة زبون، رؤية الأرباح، الحذف، تعديل الأسعار، الإعدادات).',
          descFr: 'Définissez précisément les droits de chaque employé : (Accès au stock, clients, affichage des profits, suppressions, réglages).'
        },
        {
          titleAr: 'سجل النشاط والرقابة (Activity Logs)',
          titleFr: 'Journal d\'Audit et Surveillance (Activity Logs)',
          descAr: 'مراقبة دقيقة لكل خطوة في النظام: (من قام بتسجيل الدخول، من أضاف سلعة، من قام بتعديل السعر، ومتى تم ذلك بالضبط).',
          descFr: 'Surveillance complète de chaque action dans le système : (Qui s\'est connecté, qui a modifié un prix ou supprimé un article, avec date et heure).'
        }
      ]
    },
    {
      id: 'settings_cloud',
      titleAr: 'الإعدادات، المظهر، والمزامنة السحابية (Google Drive)',
      titleFr: 'Paramètres, Thèmes & Synchronisation Cloud (Google Drive)',
      category: 'staff_settings',
      icon: Zap,
      summaryAr: 'تخصيص اسم المتجر، الهاتف، الألوان، والميزة الأهم: المزامنة التلقائية والنسخ الاحتياطي السحابي مع حساب Google Drive بضغطة زر.',
      summaryFr: 'Personnalisation de la boutique, couleurs et la fonctionnalité clé : la synchronisation cloud et sauvegarde automatique sur Google Drive.',
      features: [
        {
          titleAr: 'النسخ الاحتياطي السحابي التلقائي والآمن',
          titleFr: 'Sauvegarde Cloud automatique et sécurisée',
          descAr: 'قم بتسجيل الدخول بحساب Google الخاص بك في الإعدادات، وسيتم حفظ نسخة احتياطية من جميع بياناتك محلياً وسحابياً بانتظام لحمايتك من تلف الحاسوب.',
          descFr: 'Connectez votre compte Google dans les paramètres pour sauvegarder automatiquement toute votre base de données sur le Cloud et en local.'
        },
        {
          titleAr: 'استعادة البيانات في ثوانٍ عند تغيير الحاسوب',
          titleFr: 'Restauration instantanée en cas de changement de PC',
          descAr: 'إذا قمت بتغيير حاسوبك أو عمل فرمتة (Formate)، فقط اضغط على "استعادة من السحاب" لتسترجع كل المنتجات والديون والفواتير بضغطة واحدة.',
          descFr: 'En cas de formatage ou changement d\'ordinateur, cliquez sur "Restaurer depuis le Cloud" pour retrouver 100% de vos données intactes.'
        },
        {
          titleAr: 'تغيير المظهر والألوان (Themes)',
          titleFr: 'Thèmes de couleurs et personnalisation visuelle',
          descAr: 'اختر اللون الرئيسي والفرعي المفضل لمتجرك ليظهر الكاشير وباقي الشاشات بالهوية البصرية الجميلة التي تناسب ذوقك.',
          descFr: 'Personnalisez les couleurs principales et secondaires du logiciel selon l\'identité visuelle et le style de votre commerce.'
        }
      ]
    },
    {
      id: 'keyboard_shortcuts',
      titleAr: 'اختصارات لوحة المفاتيح والسرعة القصوى',
      titleFr: 'Raccourcis Clavier & Productivité Maximale',
      category: 'shortcuts',
      icon: Keyboard,
      summaryAr: 'قائمة بالمفاتيح السريعة التي تجعل البائع يعمل بسرعة البرق دون الحاجة لاستخدام الماوس في كل صغيرة وكبيرة.',
      summaryFr: 'Liste des raccourcis clavier conçus pour permettre au caissier de travailler à la vitesse de l\'éclair sans toucher à la souris.',
      features: [
        {
          titleAr: 'مفتاح [F2] : إنشاء سلعة جديدة سريعاً',
          titleFr: 'Touche [F2] : Créer un produit instantanément',
          descAr: 'يفتح نافذة إضافة سلعة جديدة من داخل شاشة الكاشير مباشرة دون الحاجة للذهاب لقسم المخزون.',
          descFr: 'Ouvre la fenêtre d\'ajout de produit directement depuis le POS sans avoir à naviguer vers l\'inventaire.'
        },
        {
          titleAr: 'مفتاح [Enter] : إتمام فاتورة البيع والطباعة',
          titleFr: 'Touche [Enter] : Valider la vente et imprimer',
          descAr: 'عند الانتهاء من إدخال المنتجات، اضغط Enter مرتين لتأكيد الدفع وطباعة التذكرة فوراً.',
          descFr: 'Une fois le panier prêt, appuyez sur Enter pour valider le règlement et lancer l\'impression immédiatement.'
        },
        {
          titleAr: 'مفتاح [Escape / Esc] : إغلاق النوافذ والمربعات',
          titleFr: 'Touche [Escape / Esc] : Fermer les fenêtres',
          descAr: 'لإغلاق أي نافذة منبثقة أو إلغاء تحديد سريع دون النقر على زر الخروج بالمؤشر.',
          descFr: 'Ferme instantanément toute boîte de dialogue ou modale ouverte à l\'écran.'
        }
      ]
    }
  ];

  const filteredSections = useMemo(() => {
    return guideSections.filter(sec => {
      const matchCat = selectedCategory === 'all' || sec.category === selectedCategory;
      const q = searchQuery.toLowerCase();
      const matchSearch = sec.titleAr.toLowerCase().includes(q) ||
                          sec.titleFr.toLowerCase().includes(q) ||
                          sec.summaryAr.toLowerCase().includes(q) ||
                          sec.summaryFr.toLowerCase().includes(q) ||
                          sec.features.some(f => f.titleAr.toLowerCase().includes(q) || f.descAr.toLowerCase().includes(q));
      return matchCat && matchSearch;
    });
  }, [guideSections, selectedCategory, searchQuery]);

  const handlePrintGuide = () => {
    window.print();
  };

  return (
    <div className="space-y-8 max-w-[1400px] mx-auto p-2 sm:p-6 animate-fade-in" dir={isRtl ? 'rtl' : 'ltr'}>
      
      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-[36px] bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-8 sm:p-12 text-white shadow-2xl border border-slate-800">
        <div className="absolute top-0 right-0 -mt-12 -mr-12 w-96 h-96 rounded-full bg-primary/20 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 -mb-12 -ml-12 w-96 h-96 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/20 border border-primary/30 text-primary-light text-xs font-black uppercase tracking-widest backdrop-blur-md">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>{isRtl ? 'الدليل الشامل والمفصل' : 'Guide Complet & Manuel d\'utilisation'}</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
              {isRtl ? 'دليل الاستخدام والتشغيل للنظام' : 'Manuel et Guide d\'Utilisation Professionnel'}
            </h1>
            <p className="text-slate-300 text-sm sm:text-base font-bold leading-relaxed">
              {isRtl
                ? 'مرحباً بك في دليلك التفاعلي الشامل! هنا ستجد شرحاً مبسطاً ومفصلاً لكل صغيرة وكبيرة في برنامج GAMRA Vétérinaire، لتتقن إدارة متجرك ومبيعاتك وحساباتك باحترافية وسرعة فائقة.'
                : 'Bienvenue sur votre guide interactif complet ! Découvrez en détail toutes les fonctionnalités de GAMRA Vétérinaire pour optimiser la gestion de votre commerce, vos ventes et vos bilans.'}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 self-start md:self-center">
            <button
              onClick={handlePrintGuide}
              className="flex items-center gap-2.5 px-6 py-4 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white transition-all font-black text-xs uppercase tracking-widest shadow-lg cursor-pointer backdrop-blur-md hover:scale-105"
            >
              <Printer className="w-5 h-5 text-amber-400" />
              <span>{isRtl ? 'طباعة / حفظ PDF' : 'Imprimer / PDF'}</span>
            </button>
          </div>
        </div>

        {/* Search Bar inside Hero */}
        <div className="relative mt-8 max-w-2xl">
          <Search className={`absolute ${isRtl ? 'right-5' : 'left-5'} top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400`} />
          <input
            type="text"
            placeholder={isRtl ? 'ابحث في الدليل عن أي ميزة، زر، أو استفسار (مثال: إرجاع، شيك، ديون، ذكاء اصطناعي)...' : 'Rechercher une fonction (ex: retour, chèque, crédit, IA)...'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`w-full ${isRtl ? 'pr-14 pl-6' : 'pl-14 pr-6'} py-4.5 bg-white/10 border border-white/20 rounded-2xl text-sm sm:text-base text-white placeholder-slate-400 focus:bg-white/15 focus:border-primary outline-none transition-all font-bold backdrop-blur-md shadow-inner`}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className={`absolute ${isRtl ? 'left-4' : 'right-4'} top-1/2 -translate-y-1/2 px-3 py-1 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold transition-colors`}
            >
              {isRtl ? 'مسح' : 'Effacer'}
            </button>
          )}
        </div>
      </div>

      {/* Categories Horizontal Tabs */}
      <div className="flex items-center gap-2.5 overflow-x-auto pb-2 custom-scrollbar">
        {categories.map((cat) => {
          const Icon = cat.icon;
          const isActive = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={cn(
                "flex items-center gap-2.5 px-5 py-3.5 rounded-2xl font-black text-xs uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer border shadow-sm",
                isActive
                  ? "bg-primary text-white border-primary shadow-lg shadow-primary/25 scale-105"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-slate-300"
              )}
            >
              <Icon className={cn("w-4 h-4", isActive ? "text-white" : "text-primary")} />
              <span>{isRtl ? cat.labelAr : cat.labelFr}</span>
            </button>
          );
        })}
      </div>

      {/* Sections Accordion Grid */}
      <div className="grid grid-cols-1 gap-6">
        {filteredSections.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-[32px] p-16 text-center flex flex-col items-center gap-4 shadow-sm">
            <HelpCircle className="w-16 h-16 text-slate-300 animate-bounce" />
            <h3 className="text-xl font-black text-slate-800">
              {isRtl ? 'لم يتم العثور على نتائج في الدليل' : 'Aucun résultat dans le guide'}
            </h3>
            <p className="text-slate-500 text-sm max-w-md font-medium">
              {isRtl ? 'جرب البحث بكلمات أخرى أو اضغط على تصنيف "جميع الدلائل والشروحات" لعرض كل الأقسام.' : 'Essayez avec d\'autres mots-clés ou sélectionnez "Tous les modules".'}
            </p>
            <button
              onClick={() => { setSearchQuery(''); setSelectedCategory('all'); }}
              className="mt-2 px-6 py-3 bg-primary text-white font-black text-xs rounded-xl hover:bg-primary/90 transition-all shadow-md"
            >
              {isRtl ? 'عرض كل الشروحات' : 'Afficher tout le guide'}
            </button>
          </div>
        ) : (
          filteredSections.map((sec) => {
            const Icon = sec.icon;
            const isExpanded = expandedCardId === sec.id;
            return (
              <motion.div
                key={sec.id}
                layout
                className={cn(
                  "bg-white border rounded-[32px] overflow-hidden shadow-sm transition-all duration-300",
                  isExpanded ? "border-primary/40 ring-2 ring-primary/10 shadow-xl" : "border-slate-200 hover:border-slate-300 hover:shadow-md"
                )}
              >
                {/* Section Header */}
                <div
                  onClick={() => setExpandedCardId(isExpanded ? null : sec.id)}
                  className="p-6 sm:p-8 flex items-center justify-between gap-4 cursor-pointer bg-slate-50/50 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-start gap-4 sm:gap-6">
                    <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0 shadow-inner border border-primary/20">
                      <Icon className="w-7 h-7" />
                    </div>
                    <div>
                      <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-snug">
                        {isRtl ? sec.titleAr : sec.titleFr}
                      </h2>
                      <p className="text-slate-500 text-sm font-bold mt-1 max-w-4xl leading-relaxed">
                        {isRtl ? sec.summaryAr : sec.summaryFr}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="hidden md:inline-block text-xs font-black text-primary bg-primary/10 px-3.5 py-1.5 rounded-full uppercase tracking-wider">
                      {isExpanded ? (isRtl ? 'إخفاء التفاصيل' : 'Masquer') : (isRtl ? 'عرض التفاصيل والخطوات' : 'Détails & Étapes')}
                    </span>
                    <div className={cn(
                      "w-10 h-10 rounded-full flex items-center justify-center transition-transform duration-300 bg-white border border-slate-200 text-slate-700 shadow-sm",
                      isExpanded ? "rotate-180 bg-primary text-white border-primary" : ""
                    )}>
                      <ChevronDown className="w-5 h-5" />
                    </div>
                  </div>
                </div>

                {/* Expanded Detailed Content */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="border-t border-slate-100 bg-white p-6 sm:p-8 space-y-8"
                    >
                      {/* Features Check Grid */}
                      <div>
                        <h3 className="text-base font-black text-slate-900 uppercase tracking-wider flex items-center gap-2 mb-5">
                          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                          <span>{isRtl ? 'الخصائص والمميزات التفصيلية:' : 'Fonctionnalités détaillées :'}</span>
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {sec.features.map((feat, idx) => (
                            <div key={idx} className="p-5 rounded-2xl bg-slate-50/80 border border-slate-200/80 hover:bg-slate-50 transition-colors space-y-2">
                              <h4 className="font-black text-slate-900 text-sm sm:text-base flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                                <span>{isRtl ? feat.titleAr : feat.titleFr}</span>
                              </h4>
                              <p className="text-slate-600 text-xs sm:text-sm font-medium leading-relaxed pl-4 rtl:pl-0 rtl:pr-4">
                                {isRtl ? feat.descAr : feat.descFr}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Visual Steps if exist */}
                      {sec.steps && sec.steps.length > 0 && (
                        <div className="pt-4">
                          <h3 className="text-base font-black text-slate-900 uppercase tracking-wider flex items-center gap-2 mb-5">
                            <Layers className="w-5 h-5 text-indigo-600" />
                            <span>{isRtl ? 'خطوات العمل السريعة (Workflow):' : 'Étapes d\'utilisation rapides :'}</span>
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {sec.steps.map((st, i) => (
                              <div key={i} className="relative p-6 rounded-2xl bg-gradient-to-br from-indigo-50/50 via-white to-slate-50 border border-indigo-100 shadow-sm flex flex-col justify-between">
                                <div className="space-y-3">
                                  <span className="w-8 h-8 rounded-xl bg-indigo-600 text-white font-black text-xs flex items-center justify-center shadow-md shadow-indigo-500/20">
                                    {st.step}
                                  </span>
                                  <h4 className="font-black text-slate-900 text-sm sm:text-base">
                                    {isRtl ? st.titleAr : st.titleFr}
                                  </h4>
                                  <p className="text-slate-600 text-xs sm:text-sm font-medium leading-relaxed">
                                    {isRtl ? st.descAr : st.descFr}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Pro Tip Box */}
                      {(sec.proTipAr || sec.proTipFr) && (
                        <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-amber-500/10 via-yellow-500/10 to-amber-500/5 border-2 border-amber-400/40 flex items-start gap-4">
                          <div className="w-12 h-12 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-amber-500/25">
                            <Lightbulb className="w-6 h-6 animate-pulse" />
                          </div>
                          <div>
                            <h4 className="text-sm font-black text-amber-900 uppercase tracking-wider mb-1">
                              {isRtl ? '💡 نصيحة ذهبية من خبير التسيير:' : '💡 Astuce Pro d\'expert :'}
                            </h4>
                            <p className="text-amber-950 font-extrabold text-xs sm:text-sm leading-relaxed">
                              {isRtl ? sec.proTipAr : sec.proTipFr}
                            </p>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })
        )}
      </div>

      {/* Footer Support Info */}
      <div className="bg-slate-900 text-white rounded-[32px] p-8 text-center flex flex-col items-center gap-4 shadow-xl border border-slate-800">
        <Sparkles className="w-8 h-8 text-amber-400 animate-spin" style={{ animationDuration: '6s' }} />
        <h3 className="text-xl font-black">
          {isRtl ? 'هل تحتاج إلى استفسار إضافي أو مساعدة مخصصة؟' : 'Besoin d\'assistance supplémentaire ?'}
        </h3>
        <p className="text-slate-400 text-sm max-w-xl font-bold">
          {isRtl
            ? 'نظام GAMRA Vétérinaire صمم خصيصاً ليكون الأسهل والأقوى في السوق المغربي. جميع بياناتك محمية، وكافة شاشات التسيير تعمل بسلاسة تامة.'
            : 'GAMRA Vétérinaire est conçu pour offrir la meilleure performance et simplicité sur le marché. Toutes vos données sont hautement sécurisées.'}
        </p>
        <div className="pt-2">
          <button
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="px-6 py-3 bg-primary hover:bg-primary/90 text-white font-black text-xs rounded-xl uppercase tracking-widest transition-all shadow-lg cursor-pointer"
          >
            {isRtl ? 'العودة لأعلى الدليل ↑' : 'Retour en haut ↑'}
          </button>
        </div>
      </div>
    </div>
  );
}
