import { motion, AnimatePresence } from "framer-motion";
import { Download, Zap, CheckCircle, Package, Settings, Sparkles, MonitorPlay } from "lucide-react";
import React, { useState, useEffect } from "react";

interface AutoUpdaterModalProps {
  updateInfo: any;
  updateReady: boolean;
  isRtl: boolean;
  setUpdateInfo: (info: any) => void;
  progressData?: any;
}

export function AutoUpdaterModal({
  updateInfo,
  updateReady,
  isRtl,
  setUpdateInfo,
  progressData: externalProgressData,
}: AutoUpdaterModalProps) {
  const [localProgressData, setLocalProgressData] = useState<any>(null);
  const progressData = externalProgressData || localProgressData;
  const [updateError, setUpdateError] = useState<string | null>(null);
  
  // Custom Installer States
  const [isInstalling, setIsInstalling] = useState(false);
  const [installProgress, setInstallProgress] = useState(0);
  const [installFinished, setInstallFinished] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    if ((window as any).electron?.onDownloadProgress) {
      (window as any).electron.onDownloadProgress((progressObj: any) => {
        setLocalProgressData(progressObj);
      });
    }
    if ((window as any).electron?.onUpdateError) {
      (window as any).electron.onUpdateError((err: any) => {
        setUpdateError(err ? err.toString() : "Unknown error");
      });
    }
  }, []);

  // Automatically start installation simulation when download is ready
  useEffect(() => {
    if (updateReady && !isInstalling) {
      setIsInstalling(true);
    }
  }, [updateReady, isInstalling]);

  // Handle the fake installation progress
  useEffect(() => {
    if (isInstalling && installProgress < 100) {
      const timer = setTimeout(() => {
        setInstallProgress((prev) => {
          const next = prev + Math.random() * 8 + 2; // Random increment
          return next >= 100 ? 100 : next;
        });
      }, 300); // Update every 300ms
      return () => clearTimeout(timer);
    } else if (isInstalling && installProgress >= 100) {
      setTimeout(() => {
        setInstallFinished(true);
      }, 500);
    }
  }, [isInstalling, installProgress]);

  // Determine current step based on progress
  useEffect(() => {
    if (installProgress < 30) setCurrentStep(0);
    else if (installProgress < 60) setCurrentStep(1);
    else if (installProgress < 90) setCurrentStep(2);
    else setCurrentStep(3);
  }, [installProgress]);

  const stepsAr = [
    "جاري إغلاق الخدمات واستخراج ملفات النظام...",
    "جاري تحديث قاعدة البيانات وهيكلة الملفات...",
    "جاري تحسين الأداء وتطبيق بروتوكولات الأمان...",
    "اكتمل التثبيت بنجاح! النظام جاهز."
  ];
  const stepsFr = [
    "Arrêt des services et extraction des fichiers système...",
    "Mise à jour de la base de données et restructuration...",
    "Optimisation des performances et application de la sécurité...",
    "Installation terminée avec succès ! Le système est prêt."
  ];
  const steps = isRtl ? stepsAr : stepsFr;

  const handleOpenApp = () => {
    if ((window as any).electron?.installUpdate) {
      (window as any).electron.installUpdate(); // Triggers silent install and restart
    }
  };

  if (!updateInfo) return null;

  // --- FULL SCREEN CUSTOM INSTALLER ---
  if (isInstalling) {
    return (
      <div className="fixed inset-0 z-[99999] flex items-center justify-center overflow-hidden bg-slate-900" dir={isRtl ? "rtl" : "ltr"}>
        {/* Background Effects */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#4f4f4f2e_1px,transparent_1px),linear-gradient(to_bottom,#4f4f4f2e_1px,transparent_1px)] bg-[size:14px_24px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]"></div>
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-emerald-600/20 blur-[120px] pointer-events-none animate-pulse" style={{ animationDuration: "8s" }} />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-emerald-600/20 blur-[120px] pointer-events-none animate-pulse" style={{ animationDuration: "10s" }} />

        <div className="relative z-10 w-full max-w-2xl px-8 flex flex-col items-center">
          
          <motion.div 
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="mb-12 relative"
          >
            <div className="absolute inset-0 bg-emerald-500 blur-2xl opacity-20 rounded-full animate-pulse"></div>
            <div className="relative bg-slate-800 p-6 rounded-3xl border border-slate-700 shadow-2xl">
              {installFinished ? (
                <CheckCircle className="w-20 h-20 text-emerald-400" />
              ) : (
                <MonitorPlay className="w-20 h-20 text-emerald-400 animate-pulse" />
              )}
            </div>
          </motion.div>

          <motion.h1 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="text-4xl font-black text-white mb-2 text-center"
          >
            {isRtl ? "تحديث وتثبيت نظام GAMRA Vétérinaire" : "GAMRA Vétérinaire System Installation"}
          </motion.h1>
          
          <motion.p 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="text-slate-400 font-bold mb-16 text-lg"
          >
            {isRtl ? `تثبيت الإصدار ${updateInfo.version}` : `Installing Version ${updateInfo.version}`}
          </motion.p>

          <div className="w-full max-w-lg mb-8">
            <div className="flex justify-between items-end mb-4 px-2">
              <motion.span 
                key={currentStep}
                initial={{ opacity: 0, x: isRtl ? 20 : -20 }}
                animate={{ opacity: 1, x: 0 }}
                className={`text-lg font-bold flex items-center gap-2 ${installFinished ? "text-emerald-400" : "text-emerald-400"}`}
              >
                {!installFinished && <Settings className="w-5 h-5 animate-spin" />}
                {steps[currentStep]}
              </motion.span>
              <span className="text-slate-300 font-black text-2xl tabular-nums">
                {Math.floor(installProgress)}%
              </span>
            </div>
            
            {/* Progress Bar Container */}
            <div className="h-4 w-full bg-slate-800 rounded-full overflow-hidden border border-slate-700 p-0.5">
              <motion.div 
                className={`h-full rounded-full relative overflow-hidden ${installFinished ? "bg-emerald-500" : "bg-emerald-500"}`}
                initial={{ width: "0%" }}
                animate={{ width: `${installProgress}%` }}
                transition={{ ease: "linear", duration: 0.3 }}
              >
                {/* Shine effect */}
                <div className="absolute top-0 left-0 bottom-0 w-full bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full animate-[shimmer_2s_infinite]"></div>
              </motion.div>
            </div>
          </div>

          <AnimatePresence>
            {installFinished && (
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2, type: "spring" }}
                className="mt-8"
              >
                <button 
                  onClick={handleOpenApp}
                  className="group relative px-12 py-5 bg-white rounded-2xl font-black text-slate-900 text-xl shadow-[0_0_40px_rgba(255,255,255,0.3)] hover:shadow-[0_0_60px_rgba(255,255,255,0.5)] hover:scale-105 transition-all overflow-hidden flex items-center gap-3"
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-emerald-100 to-blue-100 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                  <Sparkles className="w-6 h-6 text-emerald-600 relative z-10" />
                  <span className="relative z-10">{isRtl ? "فتح البرنامج الآن" : "Ouvrir l'application"}</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>

        </div>
      </div>
    );
  }

  // --- DOWNLOADING MODAL (Before update is ready) ---
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
      <motion.div initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} className="relative bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md border border-slate-200" dir={isRtl ? "rtl" : "ltr"}>
        <div className="flex items-start gap-4 mb-4">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <Download className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <h3 className="text-xl font-bold text-slate-900 mb-1">
              {isRtl ? "تحديث جديد متوفر" : "New Update Available"}
            </h3>
            <p className="text-sm font-bold text-slate-500">
              {isRtl ? "الإصدار:" : "Version:"} <span className="text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md ml-1">{updateInfo.version}</span>
            </p>
          </div>
        </div>
        
        {updateInfo.releaseNotes && (() => {
          const notes = updateInfo.releaseNotes;
          return (
          <div className="bg-slate-50 rounded-xl p-4 mb-6 border border-slate-100 max-h-[30vh] overflow-y-auto custom-scrollbar">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">{isRtl ? "ما الجديد؟" : "What's new?"}</h4>
            <div className="text-sm font-medium text-slate-700 prose prose-sm prose-slate">
              {typeof notes === 'string' ? (
                <div dangerouslySetInnerHTML={{ __html: notes }} />
              ) : Array.isArray(notes) ? (
                notes.map((note: any, i: number) => (
                  <div key={i} dangerouslySetInnerHTML={{ __html: note.note || '' }} />
                ))
              ) : null}
            </div>
          </div>
          );
        })()}

        <div className="flex gap-3 mt-6">
          <button onClick={() => setUpdateInfo(null)} className="flex-1 py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold transition-colors">
            {isRtl ? "تجاهل" : "Dismiss"}
          </button>
          {updateError ? (
            <div className="flex-1 py-3 px-4 bg-red-50 text-red-600 rounded-xl font-bold text-center border border-red-100 flex items-center justify-center">
              {isRtl ? "فشل التحميل! تأكد من الملف" : "Download Failed! Check file"}
            </div>
          ) : (
            <div className="flex-1 flex flex-col gap-2">
              <button disabled className="w-full py-3 px-4 bg-emerald-600/50 text-white rounded-xl font-bold flex items-center justify-center gap-2 cursor-wait">
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                {progressData 
                  ? (isRtl ? `جاري التحميل... ${Math.round(progressData.percent)}%` : `Downloading... ${Math.round(progressData.percent)}%`)
                  : (isRtl ? "جاري التحميل..." : "Downloading...")}
              </button>
              {progressData && (
                <div className="text-center text-xs font-bold text-slate-500 mt-1">
                  {isRtl 
                    ? `${(progressData.transferred / 1048576).toFixed(1)} ميغابايت / ${(progressData.total / 1048576).toFixed(1)} ميغابايت`
                    : `${(progressData.transferred / 1048576).toFixed(1)} MB / ${(progressData.total / 1048576).toFixed(1)} MB`}
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
