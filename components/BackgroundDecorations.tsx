export default function BackgroundDecorations() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[-1] overflow-hidden pointer-events-none opacity-25 dark:hidden"
    >
      {/* Top Left: Tech Dots Pattern */}
      <div className="hidden sm:block absolute top-14 left-10 w-56 h-56 opacity-45">
        <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern
              id="dot-pattern-1"
              x="0"
              y="0"
              width="24"
              height="24"
              patternUnits="userSpaceOnUse"
            >
              <circle
                cx="2"
                cy="2"
                r="1.5"
                className="fill-slate-600 dark:fill-slate-400"
              />
            </pattern>
          </defs>
          <rect x="0" y="0" width="100%" height="100%" fill="url(#dot-pattern-1)" />
        </svg>
      </div>

      {/* Top Right: Code Brackets */}
      <div className="absolute top-32 right-8 md:right-24 opacity-35 select-none">
        <div className="text-5xl md:text-7xl font-mono text-blue-500/45 font-black rotate-[4deg]">
          {"{ }"}
        </div>
      </div>

      {/* Center Left: Subtle Crosshair */}
      <div className="hidden md:block absolute top-1/2 left-10 lg:left-20 opacity-25">
        <div className="text-4xl lg:text-5xl font-mono text-slate-500 font-light">
          +
        </div>
      </div>

      {/* Bottom Right: Abstract Node Network */}
      <div className="hidden sm:block absolute -bottom-10 -right-10 w-72 h-72 md:w-80 md:h-80 opacity-35">
        <svg
          viewBox="0 0 200 200"
          xmlns="http://www.w3.org/2000/svg"
          className="stroke-slate-500 dark:stroke-slate-400"
        >
          <circle cx="50" cy="50" r="4" className="fill-blue-500 stroke-none" />
          <circle cx="150" cy="70" r="6" className="fill-blue-500 stroke-none" />
          <circle cx="100" cy="150" r="5" className="fill-blue-500 stroke-none" />
          <circle cx="30" cy="130" r="3" className="fill-blue-500 stroke-none" />

          <line x1="50" y1="50" x2="150" y2="70" strokeWidth="1" strokeDasharray="4 4" />
          <line x1="150" y1="70" x2="100" y2="150" strokeWidth="1" strokeDasharray="4 4" />
          <line x1="100" y1="150" x2="50" y2="50" strokeWidth="1" strokeDasharray="4 4" />
          <line x1="50" y1="50" x2="30" y2="130" strokeWidth="1" strokeDasharray="4 4" />
          <line x1="30" y1="130" x2="100" y2="150" strokeWidth="1" strokeDasharray="4 4" />
        </svg>
      </div>

      {/* Bottom Left: Hexagon Blockchain Symbol */}
      <div className="hidden lg:block absolute bottom-20 left-24 opacity-25">
        <div>
          <svg width="88" height="88" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
            <polygon
              points="50,5 90,25 90,75 50,95 10,75 10,25"
              fill="none"
              strokeWidth="2"
              className="stroke-slate-600 dark:stroke-slate-400"
            />
            <polygon
              points="50,15 80,30 80,70 50,85 20,70 20,30"
              fill="none"
              strokeWidth="1.5"
              strokeDasharray="6 4"
              className="stroke-blue-500"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
