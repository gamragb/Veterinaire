import { useState } from 'react';
import { Key, ShieldAlert, Copy, Check, MessageCircle } from 'lucide-react';

export function LicenseScreen({ 
  machineId,
  onActivate, 
  error,
  status,
  isRtl,
  t
}: { 
  machineId: string;
  onActivate: (key: string) => void;
  error?: string;
  status: 'expired' | 'no_key';
  isRtl: boolean;
  t: any;
}) {
  const [licenseKey, setLicenseKey] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCopyId = () => {
    if (machineId) {
      navigator.clipboard.writeText(machineId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const whatsappMessage = encodeURIComponent(
    isRtl 
      ? `السلام عليكم، أود تفعيل برنامج GAMRA Vétérinaire.\nرقم الجهاز الخاص بي هو: ${machineId}`
      : `Bonjour, je souhaite activer GAMRA Vétérinaire.\nMon ID appareil est: ${machineId}`
  );
  const whatsappUrl = `https://wa.me/212667927374?text=${whatsappMessage}`;

  return (
    <div className="flex h-screen w-full items-center justify-center" dir={isRtl ? 'rtl' : 'ltr'} style={{background: "linear-gradient(135deg, #0f172a 0%, #0c1a2e 50%, #0f1f1a 100%)"}}>
      <div className="absolute inset-0" style={{background: "radial-gradient(ellipse at center, rgba(13,148,136,0.15) 0%, rgba(79,70,229,0.08) 40%, transparent 70%)"}}></div>
      
      <div className="relative w-full max-w-md p-8 backdrop-blur-xl rounded-[32px] shadow-2xl text-center" style={{background: "rgba(255,255,255,0.06)", border: "1px solid rgba(13,148,136,0.25)"}}>
        {/* Teal top accent line */}
        <div className="absolute top-0 left-0 w-full h-[3px] rounded-t-[32px]" style={{background: "linear-gradient(to right, #0D9488, #4F46E5, #16A34A)"}} />
        <div className="mx-auto w-20 h-20 rounded-full flex items-center justify-center mb-6" style={{background: "rgba(239,68,68,0.15)", color: "#f87171"}}>
          <ShieldAlert size={40} />
        </div>
        
        <h1 className="text-3xl font-black text-white tracking-tight mb-2">
          {status === 'expired' 
            ? (isRtl ? 'انتهت مدة الاشتراك' : 'Subscription Expired')
            : (isRtl ? 'تفعيل النظام' : 'System Activation')}
        </h1>
        
        <p className="text-slate-400 text-sm mb-6">
          {status === 'expired'
            ? (isRtl ? 'لقد انتهت فترة صلاحية هذا البرنامج. يرجى إدخال كود تفعيل جديد للاستمرار.' : 'Your subscription has expired. Please enter a new activation key to continue.')
            : (isRtl ? 'يرجى إدخال كود التفعيل الخاص بك لفتح النظام.' : 'Please enter your activation key to unlock the system.')}
        </p>

        <div className="mb-6 p-4 rounded-2xl shadow-inner" style={{background: "rgba(13,148,136,0.1)", border: "1px solid rgba(13,148,136,0.25)"}}>
          <p className="text-xs font-bold mb-2 uppercase tracking-widest" style={{color: "#2dd4bf"}}>
            {isRtl ? 'رقم الجهاز الخاص بك (أرسله للمسؤول):' : 'Votre ID Appareil (À envoyer à l\'admin):'}
          </p>
          <div className="flex items-center justify-center gap-2 mb-3">
            <span className="text-lg font-black font-mono tracking-wider px-3 py-1.5 rounded-xl border select-all" style={{color: "#2dd4bf", background: "rgba(0,0,0,0.3)", borderColor: "rgba(13,148,136,0.3)"}}>

              {machineId}
            </span>
            <button
              type="button"
              onClick={handleCopyId}
              className={`p-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                copied 
                  ? 'bg-teal-500 text-white' 
                  : 'bg-teal-600 hover:bg-teal-500 text-white shadow-sm'
              }`}
              title={isRtl ? 'نسخ رقم الجهاز' : 'Copier l\'ID'}
            >
              {copied ? <Check size={18} /> : <Copy size={18} />}
            </button>
          </div>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs transition-all shadow-sm"
          >
            <MessageCircle size={16} />
            <span>{isRtl ? 'إرسال الرقم عبر الواتساب' : 'Envoyer l\'ID via WhatsApp'}</span>
          </a>
        </div>

        {error && (
          <div className="mb-6 p-3 bg-red-500/20 border border-red-500/50 rounded-xl text-red-200 text-xs font-bold">
            {error === 'invalid_format' || error === 'corrupted_key' ? (isRtl ? 'صيغة الكود غير صحيحة' : 'Invalid key format') :
             error === 'invalid_machine' ? (isRtl ? 'هذا الكود غير مخصص لهذا الجهاز' : 'Key is not valid for this device') :
             error === 'tampered_key' ? (isRtl ? 'كود مزيف أو غير صالح' : 'Invalid or tampered key') :
             error === 'expired' ? (isRtl ? 'هذا الكود منتهي الصلاحية' : 'This key is already expired') :
             (isRtl ? 'حدث خطأ في التفعيل' : 'Activation error')}
          </div>
        )}

        <form onSubmit={(e) => { e.preventDefault(); onActivate(licenseKey); }}>
          <div className="relative mb-6">
            <div className="absolute top-1/2 left-4 -translate-y-1/2 text-slate-400">
              <Key size={20} />
            </div>
            <input 
              type="text" 
              value={licenseKey}
              onChange={(e) => setLicenseKey(e.target.value)}
              placeholder={isRtl ? 'GAMRA-XXXX-XXXX-XXXX' : 'GAMRA-XXXX-XXXX-XXXX'}
              className="w-full rounded-2xl py-4 px-12 text-center text-white font-mono text-lg tracking-widest focus:outline-none transition-all uppercase" style={{background: "rgba(13,148,136,0.1)", border: "1px solid rgba(13,148,136,0.3)"}}
            />
          </div>

          <button 
            type="submit"
            className="w-full py-4 rounded-2xl text-white font-black uppercase tracking-widest transition-all cursor-pointer"
            style={{background: "linear-gradient(135deg, #0D9488, #4F46E5)", boxShadow: "0 8px 24px rgba(13,148,136,0.35)"}}
          >
            {isRtl ? 'تفعيل الآن' : 'Activer Maintenant'}
          </button>
        </form>
        
        <div className="mt-8 text-[10px] text-slate-500 uppercase tracking-widest">
          Developed by GAMRA © 2026
        </div>
      </div>
    </div>
  );
}
