export default function Footer() {
  return (
    <footer className="py-7 sm:py-9 px-4 sm:px-6 relative z-10 border-t border-black/5 dark:border-white/5 bg-slate-50/50 dark:bg-black/20 backdrop-blur-md">
      <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 sm:gap-6">
        
        <div className="text-center md:text-left">
          <p className="text-lg font-bold tracking-widest text-slate-900 dark:text-white uppercase">
            Musthaba
          </p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 font-medium">
            Software Developer
          </p>
        </div>

        <div className="text-center md:text-right">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            © {new Date().getFullYear()} Mohamed Musthaba S M. All rights reserved.
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Orb assistant uses an AI-generated voice synthesized offline via Kyutai Pocket TTS (MIT License).
          </p>
        </div>

      </div>
    </footer>
  );
}