"use client";

import { useSyncExternalStore } from "react";

export type ScrollControllerId =
  | "native"
  | "iris"
  | "projects-gallery"
  | "projects-programmatic";

export type IrisDiagnosticFlags = {
  disableThree: boolean;
  disablePhysics: boolean;
  disableIrisMask: boolean;
  disableHeroAnimations: boolean;
  telemetryEnabled: boolean;
};

export type ScrollDiagSample = {
  t: number;
  wheelDeltaY: number;
  wheelPrevented: boolean;
  scrollY: number;
  irisProgress: number;
  irisRadius: number;
  activeController: ScrollControllerId;
  frameDurationMs: number;
};

export type WheelDiagEntry = {
  t: number;
  deltaY: number;
  prevented: boolean;
  scrollY: number;
};

export type LongTaskEntry = {
  t: number;
  durationMs: number;
  scrollY: number;
  activeController: ScrollControllerId;
  lastEvent: string;
};

export type ProgrammaticScrollEntry = {
  t: number;
  api: string;
  fromY: number;
  toY: number | string;
};

export type ResizeDiagEntry = {
  t: number;
  target: string;
  width: number;
  height: number;
};

export type DiagEventEntry = {
  t: number;
  type: string;
  detail: string;
};

const DEFAULT_FLAGS: IrisDiagnosticFlags = {
  disableThree: false,
  disablePhysics: false,
  disableIrisMask: false,
  disableHeroAnimations: false,
  telemetryEnabled: false,
};

let currentFlags: IrisDiagnosticFlags = DEFAULT_FLAGS;
const listeners = new Set<() => void>();

const MAX_SAMPLES = 240;
const sampleRing: ScrollDiagSample[] = [];
const wheelRing: WheelDiagEntry[] = [];
const longTaskRing: LongTaskEntry[] = [];
const topLongTasks: LongTaskEntry[] = [];
const programmaticRing: ProgrammaticScrollEntry[] = [];
const resizeRing: ResizeDiagEntry[] = [];
const eventRing: DiagEventEntry[] = [];
const frameGapRing: Array<{ t: number; dtMs: number; scrollY: number }> = [];
let lastDiagEventStr = "none";

let totalRafFrames = 0;
let jankFrames33 = 0;
let jankFrames50 = 0;
let maxFrameGapMs = 0;
let wheelPreventedCount = 0;
let wheelStallCount = 0;
let lastWheelScrollCheck: { t: number; scrollY: number; deltaY: number } | null =
  null;

const liveTelemetry: Omit<ScrollDiagSample, "t"> = {
  wheelDeltaY: 0,
  wheelPrevented: false,
  scrollY: 0,
  irisProgress: 0,
  irisRadius: 0,
  activeController: "native",
  frameDurationMs: 0,
};

function pushBounded<T>(ring: T[], item: T, max = MAX_SAMPLES): void {
  if (ring.length >= max) {
    ring.shift();
  }
  ring.push(item);
}

export function getIrisDiagnosticsSnapshot(): IrisDiagnosticFlags {
  if (process.env.NODE_ENV !== "development") {
    return DEFAULT_FLAGS;
  }
  return currentFlags;
}

export function subscribeIrisDiagnostics(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setIrisDiagnosticFlag(
  key: keyof IrisDiagnosticFlags,
  value: boolean
): void {
  if (process.env.NODE_ENV !== "development") return;
  if (currentFlags[key] === value) return;
  currentFlags = {
    ...currentFlags,
    [key]: value,
  };
  listeners.forEach((listener) => listener());
}

export function toggleIrisDiagnostic(key: keyof IrisDiagnosticFlags): void {
  if (process.env.NODE_ENV !== "development") return;
  currentFlags = {
    ...currentFlags,
    [key]: !currentFlags[key],
  };
  listeners.forEach((listener) => listener());
}

export function resetIrisDiagnostics(): void {
  if (process.env.NODE_ENV !== "development") return;
  currentFlags = DEFAULT_FLAGS;
  listeners.forEach((listener) => listener());
}

export function useIrisDiagnostics(): IrisDiagnosticFlags {
  return useSyncExternalStore(
    subscribeIrisDiagnostics,
    getIrisDiagnosticsSnapshot,
    () => DEFAULT_FLAGS
  );
}

export function isTelemetryActive(): boolean {
  return (
    process.env.NODE_ENV === "development" && currentFlags.telemetryEnabled
  );
}

export function recordWheelTelemetry(
  deltaY: number,
  prevented: boolean
): void {
  if (!isTelemetryActive()) return;
  const now = Math.round(performance.now());
  const y = Math.round(window.scrollY);
  liveTelemetry.wheelDeltaY = deltaY;
  liveTelemetry.wheelPrevented = prevented;
  liveTelemetry.scrollY = y;
  if (prevented) wheelPreventedCount += 1;

  if (
    lastWheelScrollCheck &&
    Math.abs(deltaY) >= 10 &&
    now - lastWheelScrollCheck.t >= 60 &&
    Math.abs(y - lastWheelScrollCheck.scrollY) === 0
  ) {
    // Only count mid-page wheel stalls when deltaY tries to scroll into scrollable range
    const atTop = y <= 0 && deltaY < 0;
    const maxY = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const atBottom = y >= maxY - 2 && deltaY > 0;
    if (!atTop && !atBottom) {
      wheelStallCount += 1;
    }
  }
  lastWheelScrollCheck = { t: now, scrollY: y, deltaY };

  pushBounded(wheelRing, { t: now, deltaY, prevented, scrollY: y });
}

export function recordIrisTelemetry(
  irisProgress: number,
  irisRadius: number,
  frameDurationMs: number
): void {
  if (!isTelemetryActive()) return;
  liveTelemetry.scrollY = Math.round(window.scrollY);
  liveTelemetry.irisProgress = irisProgress;
  liveTelemetry.irisRadius = irisRadius;
  liveTelemetry.frameDurationMs = frameDurationMs;
  if (irisProgress > 0 && irisProgress < 1) {
    liveTelemetry.activeController = "iris";
  } else if (
    liveTelemetry.activeController === "iris" &&
    (irisProgress <= 0 || irisProgress >= 1)
  ) {
    liveTelemetry.activeController = "native";
  }
  pushTelemetrySample();
}

export function setActiveScrollController(controller: ScrollControllerId): void {
  if (!isTelemetryActive()) return;
  liveTelemetry.activeController = controller;
}

export function recordScrollFrameTelemetry(frameDurationMs: number): void {
  if (!isTelemetryActive()) return;
  liveTelemetry.scrollY = Math.round(window.scrollY);
  liveTelemetry.frameDurationMs = frameDurationMs;
  pushTelemetrySample();
}

export function recordRafGapTelemetry(dtMs: number): void {
  if (!isTelemetryActive()) return;
  totalRafFrames += 1;
  if (dtMs > maxFrameGapMs) maxFrameGapMs = dtMs;
  if (dtMs >= 33) jankFrames33 += 1;
  if (dtMs >= 50) jankFrames50 += 1;
  if (dtMs >= 28) {
    pushBounded(frameGapRing, {
      t: Math.round(performance.now()),
      dtMs: Number(dtMs.toFixed(1)),
      scrollY: Math.round(window.scrollY),
    });
  }
}

export function recordLongTaskTelemetry(durationMs: number): void {
  if (!isTelemetryActive()) return;
  const entry: LongTaskEntry = {
    t: Math.round(performance.now()),
    durationMs: Number(durationMs.toFixed(1)),
    scrollY: Math.round(window.scrollY),
    activeController: liveTelemetry.activeController,
    lastEvent: lastDiagEventStr,
  };
  pushBounded(longTaskRing, entry);
  topLongTasks.push(entry);
  topLongTasks.sort((a, b) => b.durationMs - a.durationMs);
  if (topLongTasks.length > 10) {
    topLongTasks.length = 10;
  }
}

export function recordProgrammaticScrollTelemetry(
  api: string,
  fromY: number,
  toY: number | string
): void {
  if (!isTelemetryActive()) return;
  pushBounded(programmaticRing, {
    t: Math.round(performance.now()),
    api,
    fromY: Math.round(fromY),
    toY: typeof toY === "number" ? Math.round(toY) : toY,
  });
}

export function recordResizeDiagTelemetry(
  target: string,
  width: number,
  height: number
): void {
  if (!isTelemetryActive()) return;
  pushBounded(resizeRing, {
    t: Math.round(performance.now()),
    target,
    width: Math.round(width),
    height: Math.round(height),
  });
}

export function recordDiagEvent(type: string, detail: string): void {
  if (!isTelemetryActive()) return;
  const t = Math.round(performance.now());
  lastDiagEventStr = `${t}:${type}(${detail})`;
  pushBounded(eventRing, {
    t,
    type,
    detail,
  });
}

function pushTelemetrySample(): void {
  pushBounded(sampleRing, {
    t: Math.round(performance.now()),
    ...liveTelemetry,
  });
}

export function getTelemetrySnapshot() {
  return {
    flags: { ...currentFlags },
    latest: { ...liveTelemetry },
    summary: {
      totalRafFrames,
      jankFrames33,
      jankFrames50,
      maxFrameGapMs: Number(maxFrameGapMs.toFixed(1)),
      wheelEventsCount: wheelRing.length,
      wheelPreventedCount,
      wheelStallCount,
      longTasksCount: longTaskRing.length,
      maxLongTaskMs: longTaskRing.reduce(
        (m, x) => Math.max(m, x.durationMs),
        0
      ),
      programmaticScrollCount: programmaticRing.length,
      resizeCallbackCount: resizeRing.length,
      eventCount: eventRing.length,
    },
    samples: sampleRing,
    wheelLog: wheelRing,
    frameGaps: frameGapRing,
    longTasks: longTaskRing,
    topLongTasks,
    programmaticScrolls: programmaticRing,
    resizes: resizeRing,
    events: eventRing,
  };
}

export function clearTelemetrySamples(): void {
  sampleRing.length = 0;
  wheelRing.length = 0;
  longTaskRing.length = 0;
  topLongTasks.length = 0;
  programmaticRing.length = 0;
  resizeRing.length = 0;
  eventRing.length = 0;
  frameGapRing.length = 0;
  lastDiagEventStr = "none";
  totalRafFrames = 0;
  jankFrames33 = 0;
  jankFrames50 = 0;
  maxFrameGapMs = 0;
  wheelPreventedCount = 0;
  wheelStallCount = 0;
  lastWheelScrollCheck = null;
}
