import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Clock, Key, ShieldCheck, ChevronRight, AlertCircle, Copy, Check, MessageCircle, Laptop } from 'lucide-react';
import toast from 'react-hot-toast';

interface TrialModalProps {
  expiresAt: number;
  machineId?: string;
  onActivate: (key: string) => void;
  onClose: () => void;
  isRtl: boolean;
  t: (key: string) => string;
}

export function TrialModal({ expiresAt, machineId, onActivate, onClose, isRtl, t }: TrialModalProps) {
  const [keyInput, setKeyInput] = useState('');
  const [copied, setCopied] = useState(false);
  
  const remainingDays = Math.max(0, Math.ceil((expiresAt - Date.now()) / (1000 * 60 * 60 * 24)));
  const displayMachineId = machineId || 'GAMRA-DEVICE';

  const handleCopyId = () => {
    if (displayMachineId) {
      navigator.clipboard.writeText(displayMachineId);
      setCopied(true);
      toast.success(isRtl ? 'تم نسخ رقم الجهاز بنجاح!' : 'ID appareil copié !');
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const whatsappMessage = encodeURIComponent(
    isRtl 
      ? `السلام عليكم، أود تفعيل برنامج GAMRA Vétérinaire.\nرقم الجهاز الخاص بي هو: ${displayMachineId}`
      : `Bonjour, je souhaite activer GAMRA Vétérinaire.\nMon ID appareil est: ${displayMachineId}`
  );
  const whatsappUrl = `https://wa.me/212667927374?text=${whatsappMessage}`;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm" dir={isRtl ? 'rtl' : 'ltr'}>
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="w-full max-w-xl bg-white rounded-[28px] shadow-2xl overflow-hidden border border-slate-100 max-h-[90vh] flex flex-col"
        >
          {/* Header Banner */}
          <div className="p-6 text-center relative overflow-hidden shrink-0" style={{background: "linear-gradient(135deg, #0D9488 0%, #4F46E5 100%)"}}>
            <div className="absolute top-0 right-0 p-8 opacity-10">
              <Clock size={120} />
            </div>
            <motion.div 
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", delay: 0.2 }}
              className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3 backdrop-blur-md"
            >
              <Clock size={32} className="text-white" />
            </motion.div>
            <h2 className="text-2xl font-black text-white mb-1">
              {isRtl ? 'الفترة التجريبية للبرنامج' : 'Période d\'essai du programme'}
            </h2>
            <p className="text-amber-100 font-medium text-xs">
              {isRtl ? 'مرحباً بك في نظام GAMRA Vétérinaire (نسخة تجريبية 7 أيام)' : 'Bienvenue sur GAMRA Vétérinaire (Version d\'essai 7 jours)'}
            </p>
          </div>

          <div className="p-6 overflow-y-auto space-y-5">
            <div className="text-center">
              <div className="inline-flex items-center justify-center gap-2 px-4 py-1.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-full mb-3 shadow-xs">
                <AlertCircle size={18} />
                <span className="font-black text-sm">
                  {isRtl ? `متبقي ${remainingDays} أيام تجريبية` : `Il reste ${remainingDays} jours d'essai`}
                </span>
              </div>
              <p className="text-slate-600 leading-relaxed text-xs">
                {isRtl 
                  ? 'يمكنك استخدام جميع ميزات البرنامج بحرية تامة خلال فترة التجريب. للتفعيل الدائم، يرجى إرسال رقم جهازك للمسؤول.'
                  : 'Profitez de toutes les fonctionnalités. Pour une activation permanente, envoyez votre ID appareil à l\'administrateur.'
                }
              </p>
            </div>

            {/* Device ID Display Box */}
            <div className="bg-slate-900 rounded-2xl p-4 text-white shadow-md relative overflow-hidden border border-slate-800">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 text-amber-400 font-bold text-xs">
                  <Laptop size={16} />
                  <span>{isRtl ? 'رقم الجهاز الخاص بك (Device ID):' : 'Votre ID Appareil (Device ID) :'}</span>
                </div>
                <span className="text-[10px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded-md">
                  {isRtl ? 'مطلوب للتفعيل' : 'Requis pour activation'}
                </span>
              </div>

              <div className="flex items-center justify-between bg-slate-950/80 p-3 rounded-xl border border-slate-800 gap-3">
                <span className="font-mono text-lg font-black text-amber-400 tracking-wider select-all truncate">
                  {displayMachineId}
                </span>

                <button
                  type="button"
                  onClick={handleCopyId}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg font-bold text-xs transition-all cursor-pointer shrink-0 ${
                    copied 
                      ? 'bg-emerald-500 text-white' 
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-sm'
                  }`}
                >
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  <span>{copied ? (isRtl ? 'تم النسخ' : 'Copié') : (isRtl ? 'نسخ الرقم' : 'Copier')}</span>
                </button>
              </div>

              {/* Quick WhatsApp Share Option */}
              <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between">
                <span className="text-[11px] text-slate-400">
                  {isRtl ? 'أرسل رقم الجهاز مباشرة للمسؤول:' : 'Envoyer directement par WhatsApp :'}
                </span>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold text-xs transition-all shadow-sm"
                >
                  <MessageCircle size={15} />
                  <span>{isRtl ? 'إرسال عبر الواتساب' : 'Envoyer via WhatsApp'}</span>
                </a>
              </div>
            </div>

            {/* Activation Code Input Box */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                {isRtl ? 'هل حصلت على كود التفعيل؟' : 'Avez-vous votre code d\'activation ?'}
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Key className="absolute top-1/2 -translate-y-1/2 rtl:right-3.5 ltr:left-3.5 text-slate-400" size={18} />
                  <input 
                    type="text" 
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value.toUpperCase())}
                    placeholder="GAMRA-XXXX-XXXX-XXXX"
                    className="w-full pl-10 rtl:pr-10 rtl:pl-3 pr-3 py-3 bg-white border border-slate-300 rounded-xl text-center font-mono font-bold text-sm tracking-wider focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 outline-none transition-all uppercase"
                  />
                </div>
                <button 
                  type="button"
                  onClick={() => onActivate(keyInput)}
                  disabled={!keyInput || keyInput.length < 10}
                  className="px-5 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white rounded-xl font-bold hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2 whitespace-nowrap text-xs cursor-pointer"
                >
                  <ShieldCheck size={18} />
                  <span>{isRtl ? 'تفعيل الآن' : 'Activer'}</span>
                </button>
              </div>
            </div>

            {/* Continue Button */}
            <button 
              type="button"
              onClick={onClose}
              className="w-full flex items-center justify-center gap-2 p-3.5 bg-slate-900 text-white hover:bg-slate-800 rounded-xl font-bold transition-all group shadow-sm text-sm cursor-pointer"
            >
              <span>{isRtl ? 'متابعة التجريب مجاناً' : 'Continuer l\'essai gratuit'}</span>
              {isRtl ? <ChevronRight className="w-5 h-5 group-hover:-translate-x-1 transition-transform" /> : <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
