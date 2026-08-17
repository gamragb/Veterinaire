import { useState } from "react";
import { version } from "../../package.json";
import { motion } from "motion/react";
import {
  Pill,
  Stethoscope,
  Syringe,
  ShieldCheck,
  Lock,
  User,
  HeartPulse,
} from "lucide-react";

export function Login({
  onLogin,
  error,
  t,
  isRtl,
}: {
  onLogin: (username: string, pass: string) => void;
  error: string | null;
  t: any;
  isRtl: boolean;
}) {
  const [username, setUsername] = useState("admin");
  const [pass, setPass] = useState("");
  return (
    <div
      className="relative flex h-screen items-center justify-center font-sans select-none overflow-hidden"
      dir={isRtl ? "rtl" : "ltr"}
      style={{
        backgroundImage: `
          linear-gradient(rgba(244, 250, 244, 0.65), rgba(244, 250, 244, 0.75)),
          url('/farm_bg.jpg')
        `,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      {/* Soft grass green glow — top left */}
      <div
        className="absolute top-[-15%] left-[-10%] w-[55%] h-[55%] rounded-full pointer-events-none"
        style={{
          background: "radial-gradient(circle, rgba(22,163,74,0.18) 0%, transparent 70%)",
          filter: "blur(60px)",
          animation: "pulse 8s ease-in-out infinite",
        }}
      />
      {/* Soft earthy brown/gold glow — bottom right */}
      <div
        className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full pointer-events-none"
        style={{
          background: "radial-gradient(circle, rgba(180,83,9,0.15) 0%, transparent 70%)",
          filter: "blur(70px)",
          animation: "pulse 11s ease-in-out infinite",
        }}
      />
      {/* Soft farm green glow — center right */}
      <div
        className="absolute top-[35%] right-[5%] w-[35%] h-[35%] rounded-full pointer-events-none"
        style={{
          background: "radial-gradient(circle, rgba(132,204,22,0.15) 0%, transparent 70%)",
          filter: "blur(50px)",
          animation: "pulse 9s ease-in-out infinite 1s",
        }}
      />

      {/* Subtle dot grid pattern (earthy) */}
      <div
        className="absolute inset-0 pointer-events-none opacity-40"
        style={{
          backgroundImage: "radial-gradient(circle, rgba(180,83,9,0.15) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
      />

      {/* Organic biology/pasture-inspired SVG paths */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ opacity: 0.15 }}
      >
        {/* خطوط توحي بالتلال الرعوية والأعشاب */}
        <path
          d="M -50 300 C 200 150 400 450 700 300 S 1100 100 1400 280"
          fill="none"
          stroke="#16A34A"
          strokeWidth="2.5"
          strokeDasharray="10 8"
        />
        <path
          d="M 100 0 C 200 300 500 200 600 500 S 800 700 1000 400"
          fill="none"
          stroke="#B45309"
          strokeWidth="2"
          strokeDasharray="6 10"
        />
        <path
          d="M 0 600 C 300 500 600 700 900 550 S 1300 350 1600 500"
          fill="none"
          stroke="#84CC16"
          strokeWidth="1.5"
          strokeDasharray="8 6"
        />
        {/* Small natural accent circles */}
        <circle cx="120" cy="180" r="4" fill="#16A34A" opacity="0.4" />
        <circle cx="1400" cy="150" r="5" fill="#B45309" opacity="0.3" />
        <circle cx="850" cy="650" r="3" fill="#84CC16" opacity="0.5" />
      </svg>

      {/* Animal paw print decorations */}
      <div className="absolute top-8 right-12 opacity-10 pointer-events-none rotate-12">
        <svg width="60" height="60" viewBox="0 0 100 100" fill="#0D9488">
          <ellipse cx="50" cy="70" rx="22" ry="18" />
          <ellipse cx="25" cy="45" rx="10" ry="13" />
          <ellipse cx="75" cy="45" rx="10" ry="13" />
          <ellipse cx="35" cy="28" rx="8" ry="10" />
          <ellipse cx="65" cy="28" rx="8" ry="10" />
        </svg>
      </div>
      <div className="absolute bottom-16 left-8 opacity-8 pointer-events-none -rotate-12">
        <svg width="45" height="45" viewBox="0 0 100 100" fill="#16A34A">
          <ellipse cx="50" cy="70" rx="22" ry="18" />
          <ellipse cx="25" cy="45" rx="10" ry="13" />
          <ellipse cx="75" cy="45" rx="10" ry="13" />
          <ellipse cx="35" cy="28" rx="8" ry="10" />
          <ellipse cx="65" cy="28" rx="8" ry="10" />
        </svg>
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-lg mx-4 p-8 md:p-12 rounded-[48px] overflow-hidden text-center"
        style={{
          background: "rgba(255,255,255,0.92)",
          backdropFilter: "blur(24px)",
          border: "1px solid rgba(13,148,136,0.15)",
          boxShadow: "0 30px 80px -10px rgba(13,148,136,0.12), 0 10px 30px -5px rgba(0,0,0,0.06)",
        }}
      >
        {/* Teal top border gradient */}
        <div className="absolute top-0 left-0 w-full h-[5px]" style={{
          background: "linear-gradient(to right, #0D9488, #4F46E5, #16A34A)",
        }} />

        {/* 3 Veterinary Service Badges */}
        <div className="grid grid-cols-3 gap-3 mb-10">
          {/* Médicaments Badge */}
          <motion.div
            whileHover={{ y: -4, scale: 1.03 }}
            className="flex flex-col items-center justify-center p-3 rounded-2xl border transition-all group cursor-default"
            style={{
              background: "rgba(13,148,136,0.06)",
              borderColor: "rgba(13,148,136,0.15)",
            }}
          >
            <div
              className="relative h-14 w-14 rounded-2xl flex items-center justify-center transition-all"
              style={{
                background: "white",
                boxShadow: "0 4px 14px rgba(13,148,136,0.18)",
              }}
            >
              <Pill
                size={26}
                className="text-teal-600 group-hover:scale-110 transition-transform"
              />
              <HeartPulse
                size={12}
                className="absolute -bottom-1 -right-1 text-teal-500 fill-teal-400 animate-pulse"
              />
            </div>
            <span className="text-[10px] font-black text-teal-800 mt-3 tracking-wider uppercase">
              {isRtl ? "الأدوية" : "Médicaments"}
            </span>
          </motion.div>

          {/* Consultations Badge */}
          <motion.div
            whileHover={{ y: -4, scale: 1.03 }}
            className="flex flex-col items-center justify-center p-3 rounded-2xl border transition-all group cursor-default"
            style={{
              background: "rgba(79,70,229,0.05)",
              borderColor: "rgba(79,70,229,0.15)",
            }}
          >
            <div
              className="relative h-14 w-14 rounded-2xl flex items-center justify-center transition-all"
              style={{
                background: "white",
                boxShadow: "0 4px 14px rgba(79,70,229,0.16)",
              }}
            >
              <Stethoscope
                size={24}
                className="text-indigo-500 group-hover:rotate-12 transition-transform"
                style={{ transitionDuration: "0.4s" }}
              />
              <div className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-indigo-500 animate-ping opacity-60" />
            </div>
            <span className="text-[10px] font-black text-indigo-800 mt-3 tracking-wider uppercase">
              {isRtl ? "الاستشارات" : "Consultations"}
            </span>
          </motion.div>

          {/* Vaccins Badge */}
          <motion.div
            whileHover={{ y: -4, scale: 1.03 }}
            className="flex flex-col items-center justify-center p-3 rounded-2xl border transition-all group cursor-default"
            style={{
              background: "rgba(22,163,74,0.06)",
              borderColor: "rgba(22,163,74,0.15)",
            }}
          >
            <div
              className="relative h-14 w-14 rounded-2xl flex items-center justify-center transition-all"
              style={{
                background: "white",
                boxShadow: "0 4px 14px rgba(22,163,74,0.18)",
              }}
            >
              <Syringe
                size={24}
                className="text-green-600 group-hover:-rotate-12 transition-transform"
              />
              <div
                className="absolute -top-1 -left-1 h-2.5 w-2.5 rounded-full bg-green-400 animate-pulse"
              />
            </div>
            <span className="text-[10px] font-black text-green-800 mt-3 tracking-wider uppercase">
              {isRtl ? "التلقيح" : "Vaccins"}
            </span>
          </motion.div>
        </div>

        {/* Logo + Branding */}
        <div className="mb-10 text-center">
          <div className="relative inline-block mb-4">
            <div
              className="absolute inset-0 rounded-3xl blur-lg"
              style={{ background: "rgba(13,148,136,0.15)" }}
            />
            <img
              src="logo.png"
              alt="GAMRA Vétérinaire"
              className="relative w-28 h-28 mx-auto object-contain"
            />
          </div>
          <h2
            className="text-3xl md:text-4xl font-black tracking-tight leading-normal mb-2 font-sans"
            style={{
              background: "linear-gradient(135deg, #0D9488 0%, #4F46E5 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}
          >
            {isRtl ? "صيدلية بيطرية" : "Pharmacie Vétérinaire"}
          </h2>
          <div className="flex items-center justify-center gap-2 mb-4">
            <span className="h-2 w-2 rounded-full bg-teal-500 animate-pulse" />
            <p className="text-[10px] font-black tracking-[0.3em] text-slate-400 uppercase">
              {isRtl
                ? "نظام إدارة متكامل للبيطرة"
                : "Système de Gestion Vétérinaire"}
            </p>
            <span className="h-2 w-2 rounded-full bg-teal-500 animate-pulse" />
          </div>
          <div className="h-px w-32 mx-auto" style={{
            background: "linear-gradient(to right, transparent, rgba(13,148,136,0.4), transparent)"
          }} />
        </div>

        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 rounded-2xl p-4 text-xs font-black uppercase tracking-widest"
            style={{
              background: "rgba(239,68,68,0.06)",
              border: "1px solid rgba(239,68,68,0.15)",
              color: "#DC2626",
            }}
          >
            {error}
          </motion.div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onLogin(username, pass);
          }}
          className="space-y-5"
        >
          {/* Username field */}
          <div
            className="relative transition-all rounded-[28px] p-2 pr-6 pl-6"
            style={{
              background: "rgba(240,253,250,0.8)",
              border: "2px solid rgba(13,148,136,0.2)",
            }}
            onFocus={(e) => (e.currentTarget.style.borderColor = "rgba(13,148,136,0.55)")}
            onBlur={(e) => (e.currentTarget.style.borderColor = "rgba(13,148,136,0.2)")}
          >
            <div className="absolute left-6 top-1/2 -translate-y-1/2 text-teal-400">
              <User size={20} />
            </div>
            <input
              type="text"
              placeholder={isRtl ? t('username') : "Nom d'utilisateur"}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full h-16 bg-transparent text-center text-2xl font-black text-slate-900 placeholder-slate-300 outline-none tracking-[0.1em]"
            />
          </div>

          {/* Password field */}
          <div
            className="relative transition-all rounded-[28px] p-2 pr-6 pl-6"
            style={{
              background: "rgba(240,253,250,0.8)",
              border: "2px solid rgba(13,148,136,0.2)",
            }}
            onFocus={(e) => (e.currentTarget.style.borderColor = "rgba(13,148,136,0.55)")}
            onBlur={(e) => (e.currentTarget.style.borderColor = "rgba(13,148,136,0.2)")}
          >
            <div className="absolute left-6 top-1/2 -translate-y-1/2 text-teal-400">
              <Lock size={20} />
            </div>
            <input
              type="password"
              placeholder={`${t("admin_pass")}...`}
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              className="w-full h-16 bg-transparent text-center text-3xl font-black text-slate-900 placeholder-slate-300 outline-none tracking-[0.2em]"
            />
          </div>

          {/* Login button */}
          <button
            type="submit"
            className="w-full h-20 rounded-[28px] text-white font-black uppercase tracking-[0.2em] transition-all active:scale-[0.98] cursor-pointer"
            style={{
              background: "linear-gradient(135deg, #0D9488 0%, #4F46E5 60%, #16A34A 100%)",
              boxShadow: "0 10px 30px -5px rgba(13,148,136,0.35)",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLButtonElement).style.boxShadow = "0 14px 40px -5px rgba(13,148,136,0.5)";
              (e.currentTarget as HTMLButtonElement).style.transform = "translateY(-1px)";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLButtonElement).style.boxShadow = "0 10px 30px -5px rgba(13,148,136,0.35)";
              (e.currentTarget as HTMLButtonElement).style.transform = "translateY(0)";
            }}
          >
            {t("login")}
          </button>
        </form>

        {/* Footer */}
        <div className="mt-8 flex flex-col items-center justify-center gap-1">
          <div className="flex items-center justify-center gap-2 text-[9px] font-black text-slate-400 tracking-[0.2em] uppercase">
            <ShieldCheck size={14} className="text-teal-500 animate-pulse" />
            <span>
              {isRtl ? "حماية تامة • معالجة محلية آمنة" : "Instance Sécurisée"} • v{version}
            </span>
          </div>
          <div className="text-[10px] font-black text-slate-400 mt-2">
            Developed by GAMRA © 2026
          </div>
        </div>
      </motion.div>
    </div>
  );
}
