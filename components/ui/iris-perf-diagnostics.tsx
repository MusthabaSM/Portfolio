"use client";

import { useEffect, useState } from "react";
import {
  clearTelemetrySamples,
  getTelemetrySnapshot,
  recordLongTaskTelemetry,
  recordProgrammaticScrollTelemetry,
  recordRafGapTelemetry,
  recordResizeDiagTelemetry,
  recordScrollFrameTelemetry,
  recordWheelTelemetry,
  resetIrisDiagnostics,
  setIrisDiagnosticFlag,
  toggleIrisDiagnostic,
  useIrisDiagnostics,
  type IrisDiagnosticFlags,
} from "@/lib/perf-diagnostics";

const CONTROLS: Array<{ key: keyof IrisDiagnosticFlags; label: string }> = [
  { key: "disableThree", label: "Disable Three.js" },
  { key: "disablePhysics", label: "Disable Rapier" },
  { key: "disableIrisMask", label: "Disable Iris Mask" },
  { key: "disableHeroAnimations", label: "Disable Hero Anim" },
  { key: "telemetryEnabled", label: "Telemetry Trace" },
];

type AuditWindow = Window & {
  __scrollAudit?: {
    getSnapshot: typeof getTelemetrySnapshot;
    clear: typeof clearTelemetrySamples;
    toggleFlag: typeof toggleIrisDiagnostic;
    setFlag: typeof setIrisDiagnosticFlag;
    resetFlags: typeof resetIrisDiagnostics;
  };
};

/**
 * Development-only diagnostic controls and buffered scroll/perf telemetry.
 * Disabled by default; renders null outside NODE_ENV === "development".
 */
export default function IrisPerfDiagnostics() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [snapshot, setSnapshot] = useState<ReturnType<
    typeof getTelemetrySnapshot
  > | null>(null);
  const flags = useIrisDiagnostics();

  // Auto-enable diagnostics & telemetry when ?perfAudit=1 is passed in dev URL
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("perfAudit") === "1") {
      setIrisDiagnosticFlag("telemetryEnabled", true);
      const id = requestAnimationFrame(() => setOpen(true));
      return () => cancelAnimationFrame(id);
    }
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "development" || !flags.telemetryEnabled) {
      return;
    }

    let lastScrollRaf = performance.now();
    let scrollRafId = 0;
    let loopRafId = 0;
    let lastLoopTime = performance.now();
    let lastActivity = performance.now();

    const loopTick = (now: number) => {
      const dt = now - lastLoopTime;
      lastLoopTime = now;
      if (!document.hidden && dt > 0 && dt < 2000) {
        recordRafGapTelemetry(dt);
      }
      loopRafId = requestAnimationFrame(loopTick);
    };
    loopRafId = requestAnimationFrame(loopTick);

    const onWheel = (event: WheelEvent) => {
      lastActivity = performance.now();
      // Read defaultPrevented in bubble phase after any wheel listeners run.
      recordWheelTelemetry(Math.round(event.deltaY), event.defaultPrevented);
    };

    const onScroll = () => {
      lastActivity = performance.now();
      if (scrollRafId) return;
      scrollRafId = requestAnimationFrame((now) => {
        scrollRafId = 0;
        const dt = now - lastScrollRaf;
        lastScrollRaf = now;
        recordScrollFrameTelemetry(Number(dt.toFixed(1)));
      });
    };

    // Observe Long Tasks (>50ms) when supported by browser
    let longTaskObs: PerformanceObserver | null = null;
    if (
      typeof PerformanceObserver !== "undefined" &&
      PerformanceObserver.supportedEntryTypes?.includes("longtask")
    ) {
      longTaskObs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          recordLongTaskTelemetry(entry.duration);
        }
      });
      longTaskObs.observe({ type: "longtask", buffered: false });
    }

    // Track unexpected ResizeObserver triggers on main page sections
    let resizeObs: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObs = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const el = entry.target as HTMLElement;
          const label = el.id || el.tagName.toLowerCase();
          recordResizeDiagTelemetry(
            label,
            entry.contentRect.width,
            entry.contentRect.height
          );
        }
      });
      for (const id of ["top", "projects", "main-content"]) {
        const node = document.getElementById(id);
        if (node) resizeObs.observe(node);
      }
    }

    // Intercept programmatic scroll API calls cleanly during telemetry session
    const origScrollTo = window.scrollTo.bind(window);
    const wrappedScrollTo: typeof window.scrollTo = ((
      ...args: [ScrollToOptions?] | [number, number]
    ) => {
      const fromY = window.scrollY;
      let toY: number | string = "unknown";
      if (typeof args[0] === "object" && args[0] !== null) {
        toY = typeof args[0].top === "number" ? args[0].top : "unset";
      } else if (typeof args[1] === "number") {
        toY = args[1];
      }
      recordProgrammaticScrollTelemetry("window.scrollTo", fromY, toY);
      return origScrollTo(...(args as [ScrollToOptions]));
    }) as typeof window.scrollTo;
    window.scrollTo = wrappedScrollTo;

    const origScrollIntoView = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (
      arg?: boolean | ScrollIntoViewOptions
    ) {
      const targetId = (this as HTMLElement).id || this.tagName;
      recordProgrammaticScrollTelemetry(
        `scrollIntoView(#${targetId})`,
        window.scrollY,
        typeof arg === "object" && arg?.behavior ? arg.behavior : "auto"
      );
      return origScrollIntoView.call(this, arg as ScrollIntoViewOptions);
    };

    // Refresh DOM readout only when idle (>=350ms since last wheel/scroll)
    const hudTimer = window.setInterval(() => {
      if (performance.now() - lastActivity >= 350) {
        setSnapshot(getTelemetrySnapshot());
      }
    }, 500);

    (window as AuditWindow).__scrollAudit = {
      getSnapshot: getTelemetrySnapshot,
      clear: () => {
        clearTelemetrySamples();
        setSnapshot(getTelemetrySnapshot());
      },
      toggleFlag: toggleIrisDiagnostic,
      setFlag: setIrisDiagnosticFlag,
      resetFlags: resetIrisDiagnostics,
    };

    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(loopRafId);
      if (scrollRafId) cancelAnimationFrame(scrollRafId);
      window.clearInterval(hudTimer);
      longTaskObs?.disconnect();
      resizeObs?.disconnect();
      window.scrollTo = origScrollTo;
      Element.prototype.scrollIntoView = origScrollIntoView;
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onScroll);
      delete (window as AuditWindow).__scrollAudit;
    };
  }, [flags.telemetryEnabled]);

  if (process.env.NODE_ENV !== "development") {
    return null;
  }

  const activeCount = [
    flags.disableThree,
    flags.disablePhysics,
    flags.disableIrisMask,
    flags.disableHeroAnimations,
  ].filter(Boolean).length;

  const copyTelemetry = async () => {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(getTelemetrySnapshot(), null, 2)
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      // Clipboard may be blocked in non-HTTPS contexts; keep window.__scrollAudit available.
    }
  };

  return (
    <aside
      aria-label="Development performance diagnostics"
      className="fixed bottom-4 left-4 z-[90] font-mono text-[11px] select-none"
    >
      {open ? (
        <div className="w-72 rounded-xl border border-black/15 bg-white/95 p-3 text-neutral-900 shadow-lg backdrop-blur-sm dark:border-white/15 dark:bg-neutral-950/95 dark:text-neutral-100">
          <div className="mb-2 flex items-center justify-between border-b border-black/10 pb-1.5 dark:border-white/10">
            <span className="font-semibold tracking-wider uppercase text-[10px]">
              Scroll &amp; Perf Diagnostics
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded px-1.5 py-0.5 text-neutral-500 hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white"
            >
              ×
            </button>
          </div>

          <div className="space-y-1.5">
            {CONTROLS.map(({ key, label }) => {
              const active = flags[key];
              const stateText =
                key === "telemetryEnabled"
                  ? active
                    ? "ON"
                    : "OFF"
                  : active
                    ? "OFF"
                    : "ON";
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleIrisDiagnostic(key)}
                  aria-pressed={active}
                  className={`flex w-full items-center justify-between rounded-md px-2 py-1 text-left transition-colors ${
                    active
                      ? "bg-amber-500/20 text-amber-800 dark:bg-amber-400/20 dark:text-amber-300"
                      : "bg-black/[0.04] text-neutral-700 hover:bg-black/[0.08] dark:bg-white/[0.06] dark:text-neutral-300 dark:hover:bg-white/[0.12]"
                  }`}
                >
                  <span>{label}</span>
                  <span className="text-[10px] font-bold">{stateText}</span>
                </button>
              );
            })}
          </div>

          {flags.telemetryEnabled ? (
            <div className="mt-2.5 rounded-lg border border-black/10 bg-black/[0.03] p-2 text-[10px] leading-relaxed tabular-nums dark:border-white/10 dark:bg-white/[0.04]">
              {snapshot ? (
                <pre
                  id="perf-audit-summary"
                  className="max-h-36 overflow-auto whitespace-pre-wrap break-words text-[9.5px]"
                >
                  {JSON.stringify(
                    {
                      latest: snapshot.latest,
                      summary: snapshot.summary,
                      topLongTasks: snapshot.topLongTasks,
                      recentFrameGaps: snapshot.frameGaps.slice(-4),
                      recentLongTasks: snapshot.longTasks.slice(-4),
                      recentProgrammatic: snapshot.programmaticScrolls.slice(-4),
                      recentResizes: snapshot.resizes.slice(-4),
                      recentEvents: snapshot.events.slice(-8),
                    },
                    null,
                    2
                  )}
                </pre>
              ) : (
                <div>Waiting for idle snapshot…</div>
              )}
              <div className="mt-1.5 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setSnapshot(getTelemetrySnapshot())}
                  className="rounded border border-black/15 px-2 py-0.5 font-semibold hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
                >
                  Refresh
                </button>
                <button
                  type="button"
                  onClick={copyTelemetry}
                  className="flex-1 rounded border border-black/15 py-0.5 text-center font-semibold hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
                >
                  {copied ? "Copied" : "Copy Log"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearTelemetrySamples();
                    setSnapshot(getTelemetrySnapshot());
                  }}
                  className="rounded border border-black/15 px-2 py-0.5 font-semibold hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
                >
                  Clear
                </button>
              </div>
            </div>
          ) : null}

          {activeCount > 0 || flags.telemetryEnabled ? (
            <button
              type="button"
              onClick={resetIrisDiagnostics}
              className="mt-2 w-full rounded-md border border-black/10 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-neutral-600 hover:bg-black/5 dark:border-white/10 dark:text-neutral-400 dark:hover:bg-white/10"
            >
              Reset All ({activeCount})
            </button>
          ) : null}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-full border border-black/15 bg-white/90 px-3 py-1.5 font-semibold text-neutral-800 shadow-sm hover:bg-white dark:border-white/15 dark:bg-neutral-900/90 dark:text-neutral-200 dark:hover:bg-neutral-900"
        >
          Perf
          {activeCount > 0 || flags.telemetryEnabled
            ? ` (${activeCount}${flags.telemetryEnabled ? "+T" : ""})`
            : ""}
        </button>
      )}
    </aside>
  );
}
