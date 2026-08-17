import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Store, 
  PackageCheck, 
  Users, 
  Banknote, 
  ShieldCheck, 
  Sparkles,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Gift
} from 'lucide-react';

interface OnboardingModalProps {
  onComplete: () => void;
}

export function OnboardingModal({ onComplete }: OnboardingModalProps) {
  const [step, setStep] = useState(0);

  const features = [
    {
      icon: <Gift size={64} className="text-pink-500" />,
      title: "هدية الانضمام: 7 أيام تجريبية مجانية 🎁",
      desc: "لقد تم تفعيل فترة تجريبية كاملة لمدة 7 أيام! استمتع بكافة خصائص النظام بدون أي قيود واكتشف كيف يمكن لـ GAMRA Vétérinaire تطوير تجارتك."
    },
    {
      icon: <Store size={64} className="text-emerald-500" />,
      title: "مرحباً بك في GAMRA Vétérinaire",
      desc: "نظامك المتكامل والحديث لإدارة المبيعات والمخزون بكل احترافية وسهولة."
    },
    {
      icon: <PackageCheck size={64} className="text-emerald-500" />,
      title: "إدارة المخزون بذكاء",
      desc: "تتبع سلعك بدقة، احصل على تنبيهات عند نفاد المخزون، وقم بتنظيم منتجاتك عبر تصنيفات مرنة."
    },
    {
      icon: <Users size={64} className="text-purple-500" />,
      title: "إدارة الزبناء والموردين والديون",
      desc: "احتفظ بسجل كامل للزبناء والموردين، وتتبع الديون (الكريدي) والدفعات المستحقة بسهولة تامة."
    },
    {
      icon: <Banknote size={64} className="text-amber-500" />,
      title: "إدارة الشيكات البنكية",
      desc: "سجل شيكات الزبناء والموردين، وتابع تواريخ استحقاقها لتجنب أي تأخير في التحصيل."
    },
    {
      icon: <Sparkles size={64} className="text-rose-500" />,
      title: "تحليلات ذكية (Gemini AI)",
      desc: "احصل على قراءة ذكية لبيانات متجرك عبر الذكاء الاصطناعي لتحسين مبيعاتك واتخاذ قرارات أفضل."
    },
    {
      icon: <ShieldCheck size={64} className="text-slate-700" />,
      title: "أمان تام وبدون إنترنت",
      desc: "بياناتك مشفرة ومحفوظة محلياً في حاسوبك فقط. النظام لا يحتاج لإنترنت لكي يعمل، مما يضمن لك خصوصية مطلقة."
    }
  ];

  const handleNext = () => {
    if (step < features.length - 1) {
      setStep(step + 1);
    } else {
      onComplete();
    }
  };

  const handlePrev = () => {
    if (step > 0) {
      setStep(step - 1);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white rounded-3xl shadow-2xl overflow-hidden w-full max-w-2xl relative"
        dir="rtl"
      >
        {/* Background Decorative Elements */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-50 rounded-full blur-3xl -mr-32 -mt-32 opacity-50"></div>
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-emerald-50 rounded-full blur-3xl -ml-32 -mb-32 opacity-50"></div>

        <div className="relative p-8 md:p-12">
          
          {/* Progress Indicators */}
          <div className="flex items-center justify-center gap-2 mb-12">
            {features.map((_, idx) => (
              <div 
                key={idx}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx === step ? 'w-8 bg-emerald-600' : 'w-2 bg-slate-200'
                }`}
              />
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col items-center text-center"
            >
              <div className="mb-8 p-6 bg-slate-50 rounded-full shadow-inner">
                {features[step].icon}
              </div>
              <h2 className="text-3xl font-black text-slate-800 mb-4">{features[step].title}</h2>
              <p className="text-lg text-slate-500 leading-relaxed max-w-lg">
                {features[step].desc}
              </p>
            </motion.div>
          </AnimatePresence>

          <div className="mt-12 flex items-center justify-between">
            <button
              onClick={handlePrev}
              className={`p-3 rounded-xl flex items-center gap-2 text-slate-500 hover:bg-slate-100 transition-colors ${
                step === 0 ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
            >
              <ChevronRight size={20} />
              <span className="font-bold">السابق</span>
            </button>

            <button
              onClick={handleNext}
              className="px-8 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-2 transition-colors shadow-lg shadow-emerald-200"
            >
              {step === features.length - 1 ? (
                <>
                  <span>ابدأ الاستخدام الآن</span>
                  <CheckCircle2 size={20} />
                </>
              ) : (
                <>
                  <span>التالي</span>
                  <ChevronLeft size={20} />
                </>
              )}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
