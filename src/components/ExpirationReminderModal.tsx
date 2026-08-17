import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, Phone, MessageCircle, Mail, CheckCircle, ShieldAlert } from 'lucide-react';

interface ExpirationReminderModalProps {
  remainingDays: number;
  onClose: () => void;
  isRtl: boolean;
}

export function ExpirationReminderModal({ remainingDays, onClose, isRtl }: ExpirationReminderModalProps) {
  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm" dir={isRtl ? 'rtl' : 'ltr'}>
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="w-full max-w-lg bg-white rounded-[24px] shadow-2xl overflow-hidden border border-red-100"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-red-500 to-rose-600 p-8 text-center relative overflow-hidden">
            <div className="absolute top-0 right-0 p-8 opacity-10">
              <ShieldAlert size={120} />
            </div>
            <motion.div 
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", delay: 0.2 }}
              className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4 backdrop-blur-md shadow-lg"
            >
              <AlertTriangle size={40} className="text-white" />
            </motion.div>
            <h2 className="text-2xl font-black text-white mb-2">
              {isRtl ? 'تنبيه: اقتراب انتهاء التفعيل' : 'Alerte: Expiration imminente'}
            </h2>
            <p className="text-red-50 font-medium px-4">
              {isRtl 
                ? 'رخصة استخدامك للنظام توشك على الانتهاء. يرجى تجديد الاشتراك لتفادي توقف البرنامج.' 
                : 'Votre licence système est sur le point d\'expirer. Veuillez renouveler pour éviter toute interruption.'}
            </p>
          </div>

          <div className="p-8">
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-red-50 border border-red-200 text-red-600 rounded-full mb-2 shadow-sm">
                <span className="font-bold text-lg">
                  {isRtl ? `متبقي ${remainingDays} أيام فقط!` : `Plus que ${remainingDays} jours !`}
                </span>
              </div>
            </div>

            <div className="space-y-4 mb-8">
              <p className="text-slate-500 text-sm font-bold uppercase tracking-widest text-center mb-4">
                {isRtl ? 'لتجديد الاشتراك، يرجى التواصل معنا عبر:' : 'Pour renouveler, contactez-nous via:'}
              </p>
              
              <div className="flex flex-col gap-3">
                <a href="tel:+212666115123" className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors group">
                  <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Phone size={20} />
                  </div>
                  <div className="flex flex-col text-left" dir="ltr">
                    <span className="text-xs text-slate-500 font-bold">الهاتف المباشر</span>
                    <span className="font-black text-slate-800 tracking-wider">+212 666 115 123</span>
                    <span className="font-black text-slate-800 tracking-wider">+212 667 927 374</span>
                  </div>
                </a>

                <a href="https://wa.me/212667927374" target="_blank" rel="noreferrer" className="flex items-center gap-4 p-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors group">
                  <div className="w-10 h-10 rounded-full bg-emerald-200 text-emerald-700 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <MessageCircle size={20} />
                  </div>
                  <div className="flex flex-col text-left" dir="ltr">
                    <span className="text-xs text-emerald-600 font-bold">واتساب (WhatsApp)</span>
                    <span className="font-black text-emerald-900 tracking-wider">+212 667 927 374</span>
                  </div>
                </a>

                <a href="mailto:gamra.mounaim@gmail.com" className="flex items-center gap-4 p-4 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 transition-colors group">
                  <div className="w-10 h-10 rounded-full bg-purple-200 text-purple-700 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Mail size={20} />
                  </div>
                  <div className="flex flex-col text-left" dir="ltr">
                    <span className="text-xs text-purple-600 font-bold">البريد الإلكتروني (Email)</span>
                    <span className="font-bold text-purple-900">gamra.mounaim@gmail.com</span>
                  </div>
                </a>
              </div>
            </div>

            <button 
              onClick={onClose}
              className="w-full flex items-center justify-center gap-2 p-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-black transition-all shadow-lg shadow-slate-900/20"
            >
              <CheckCircle size={20} />
              <span>{isRtl ? 'حسناً، الاستمرار في العمل' : 'D\'accord, continuer'}</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
