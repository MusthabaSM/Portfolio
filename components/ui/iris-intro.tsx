"use client";

import {
  useEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import {
  isTelemetryActive,
  recordDiagEvent,
  recordIrisTelemetry,
  useIrisDiagnostics,
} from "@/lib/perf-diagnostics";

const IrisPerfDiagnostics = dynamic(
  () => import("@/components/ui/iris-perf-diagnostics"),
  { ssr: false }
);

type IrisIntroProps = {
  children: ReactNode;
  length?: number;
  className?: string;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const smooth = (t: number) => t * t * (3 - 2 * t);

type StageBox = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

function isStageBoxRevealed(
  box: StageBox,
  x: number,
  y: number,
  radius: number,
  counterScale: number,
  originX: number,
  originY: number,
  minDepthPx = 24
) {
  const left = originX + (box.left - originX) * counterScale;
  const right = originX + (box.right - originX) * counterScale;
  const top = originY + (box.top - originY) * counterScale;
  const bottom = originY + (box.bottom - originY) * counterScale;
  const closestX = clamp(x, left, right);
  const closestY = clamp(y, top, bottom);
  return radius - Math.hypot(x - closestX, y - closestY) >= minDepthPx;
}

function StatementCopy({
  dotRef,
  variant,
}: {
  dotRef?: React.RefObject<HTMLSpanElement | null>;
  variant: "outer" | "inner";
}) {
  const isOuter = variant === "outer";
  return (
    <p
      className={`iris-statement ${
        isOuter ? "iris-statement-outer" : "iris-statement-inner"
      }`}
      aria-label={isOuter ? "Zero to Infinity." : undefined}
      aria-hidden={isOuter ? undefined : true}
    >
      <span className="iris-word" style={{ animationDelay: "0ms" }}>
        Zero
      </span>
      <span className="iris-word" style={{ animationDelay: "110ms" }}>
        to
      </span>
      <span
        ref={dotRef}
        className={`iris-dot ${
          isOuter ? "iris-dot-outer" : "iris-dot-inner"
        }`}
        aria-hidden="true"
      />
      <span className="iris-word" style={{ animationDelay: "220ms" }}>
        Infinity.
      </span>
    </p>
  );
}

export default function IrisIntro({
  children,
  length = 1,
  className = "",
}: IrisIntroProps) {
  const { disableIrisMask } = useIrisDiagnostics();
  const hostRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  const outerOpeningRef = useRef<HTMLDivElement>(null);
  const innerOpeningRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLSpanElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const heroBodyRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);

  const skipActionRef = useRef<() => void>(() => {});

  useEffect(() => {
    const host = hostRef.current;
    const stage = stageRef.current;
    const cover = coverRef.current;
    const outerOpening = outerOpeningRef.current;
    const innerOpening = innerOpeningRef.current;
    const dot = dotRef.current;
    const hero = heroRef.current;
    const heroBody = heroBodyRef.current;
    const skip = skipRef.current;

    if (!host || !stage || !cover || !dot || !hero || !heroBody) {
      return;
    }

    const reducedMotionMedia = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    let frame = 0;
    let enabled = false;
    let arrived = false;
    let isHeroRevealed = false;
    let replayArmed = true;
    let replaySeq = 0;
    let didInitialHashSync = false;

    let start = 0;
    let distance = 1;
    let width = 0;
    let height = 0;
    let stageHeight = 0;
    let bodyWidth = 0;
    let bodyHeight = 0;

    let cardBox: StageBox | null = null;
    let introBox: StageBox | null = null;

    let x0 = 0;
    let y0 = 0;
    let r0 = 1;
    let rEnd = 1;

    let lastProgress = -1;
    let lastMeasureKey = "";
    let lastTextOpacity = "";
    let lastHintOpacity = "";
    let lastFrameTime = performance.now();

    function setArrived(value: boolean) {
      if (arrived === value) return;

      arrived = value;
      host!.dataset.arrived = String(value);
      if (process.env.NODE_ENV === "development") {
        recordDiagEvent("iris-arrived", String(value));
      }

      if (value) {
        cover!.style.removeProperty("mask-image");
        cover!.style.removeProperty("-webkit-mask-image");
      }
    }

    function setHeroAccessible(value: boolean) {
      if (!value && hero!.contains(document.activeElement)) {
        if (skip && !skip.inert) {
          skip.focus({ preventScroll: true });
        } else {
          (document.activeElement as HTMLElement | null)?.blur?.();
        }
      }

      if (hero!.inert === value) {
        hero!.inert = !value;
      }
    }

    function draw() {
      frame = 0;

      if (!enabled) return;

      const p = clamp((window.scrollY - start) / distance, 0, 1);

      if (p === lastProgress) return;

      lastProgress = p;

      const k = clamp(p / 0.92, 0, 1);
      const isArrived = k >= 1;
      const m = isArrived ? 1 : smooth(k);

      const x = x0 + (width / 2 - x0) * m;
      const y = y0 + (height / 2 - y0) * m;
      // Balanced continuous progression without an abrupt tail spike near completion.
      const radius = isArrived
        ? rEnd
        : r0 + (rEnd - r0) * Math.pow(k, 1.55);

      if (!isArrived) {
        const maskValue = `radial-gradient(circle at ${x.toFixed(1)}px ${y.toFixed(1)}px, transparent ${radius.toFixed(1)}px, #000 ${(radius + 1.5).toFixed(1)}px)`;
        cover!.style.maskImage = maskValue;
        cover!.style.webkitMaskImage = maskValue;
      }

      const textOpacityValue = 1 - clamp((k - 0.2) / 0.45, 0, 1);
      const textOpacityStr =
        textOpacityValue <= 0
          ? "0"
          : textOpacityValue >= 1
            ? "1"
            : textOpacityValue.toFixed(3);
      if (textOpacityStr !== lastTextOpacity) {
        lastTextOpacity = textOpacityStr;
        if (outerOpening) outerOpening.style.opacity = textOpacityStr;
        if (innerOpening) innerOpening.style.opacity = textOpacityStr;
      }

      const openingHidden = textOpacityValue <= 0;
      const nextOpeningHidden = String(openingHidden);
      if (host!.dataset.openingHidden !== nextOpeningHidden) {
        host!.dataset.openingHidden = nextOpeningHidden;
      }

      const hintOpacityValue = 1 - clamp(p / 0.15, 0, 1);
      const hintOpacityStr =
        hintOpacityValue <= 0
          ? "0"
          : hintOpacityValue >= 1
            ? "1"
            : hintOpacityValue.toFixed(3);
      if (hintOpacityStr !== lastHintOpacity && skip) {
        lastHintOpacity = hintOpacityStr;
        skip.style.opacity = hintOpacityStr;
      }

      const hintHidden = p >= 0.12;
      const nextHintHidden = String(hintHidden);
      if (host!.dataset.hintHidden !== nextHintHidden) {
        host!.dataset.hintHidden = nextHintHidden;
      }
      if (skip && skip.inert !== hintHidden) {
        skip.inert = hintHidden;
      }

      const originX = bodyWidth / 2;
      const originY = bodyHeight / 2;

      const cardRevealedNow =
        isArrived ||
        (cardBox
          ? isStageBoxRevealed(
              cardBox,
              x,
              y,
              radius,
              1,
              originX,
              originY
            )
          : p >= 0.5);

      const introRevealedNow =
        isArrived ||
        (introBox
          ? isStageBoxRevealed(
              introBox,
              x,
              y,
              radius,
              1,
              originX,
              originY
            )
          : p >= 0.6);

      const nextCardRevealed = String(cardRevealedNow);
      if (host!.dataset.cardRevealed !== nextCardRevealed) {
        host!.dataset.cardRevealed = nextCardRevealed;
      }

      const nextIntroRevealed = String(introRevealedNow);
      if (host!.dataset.introRevealed !== nextIntroRevealed) {
        host!.dataset.introRevealed = nextIntroRevealed;
      }

      // Independent replay state machine: re-arm cleanly in Zero to Infinity (p <= 0.22)
      // and fire the Hero replay once upon crossing p >= 0.78.
      if (p <= 0.22) {
        replayArmed = true;
        isHeroRevealed = false;
      } else if (p >= 0.78 && replayArmed) {
        replayArmed = false;
        isHeroRevealed = true;
        triggerHeroReplay();
      }
      const nextRevealed = isHeroRevealed ? "true" : "false";
      if (host!.dataset.revealed !== nextRevealed) {
        host!.dataset.revealed = nextRevealed;
      }

      // Keep Hero accessible once opened past the initial dot; Hero itself gates intro controls by visibility.
      setHeroAccessible(p >= 0.08);
      setArrived(isArrived);

      if (process.env.NODE_ENV === "development" && isTelemetryActive()) {
        const now = performance.now();
        recordIrisTelemetry(p, radius, Number((now - lastFrameTime).toFixed(1)));
        lastFrameTime = now;
      }
    }

    function requestDraw() {
      if (!enabled || frame || document.hidden) {
        return;
      }

      frame = requestAnimationFrame(draw);
    }

    function measure(force = false) {
      if (!enabled) return;

      const nextWidth = window.innerWidth;
      const nextHeight = window.innerHeight;
      const heroHeight = heroBody!.offsetHeight;
      const cardEl = heroBody!.querySelector<HTMLElement>("[data-iris-card]");
      const introEl = heroBody!.querySelector<HTMLElement>("[data-iris-intro]");
      const nextStageHeight = Math.max(nextHeight, heroHeight);
      const nextStart = host!.getBoundingClientRect().top + window.scrollY;
      const nextKey = `${nextWidth}|${nextHeight}|${heroHeight}|${cardEl?.offsetHeight ?? 0}|${Math.round(nextStart)}`;

      if (!force && nextKey === lastMeasureKey) {
        return;
      }
      lastMeasureKey = nextKey;

      cancelAnimationFrame(frame);
      frame = 0;

      width = nextWidth;
      height = nextHeight;
      stageHeight = nextStageHeight;

      distance = Math.max(1, Math.round(height * length));
      start = nextStart;

      // Keep host - stage === distance so sticky pins smoothly through p = 1.0 without jumps
      host!.style.setProperty("--iris-stage-height", `${stageHeight}px`);
      host!.style.setProperty(
        "--iris-total-height",
        `${distance + stageHeight}px`
      );
      if (process.env.NODE_ENV === "development") {
        recordDiagEvent(
          "iris-measure",
          `w=${nextWidth} h=${nextHeight} stage=${stageHeight} dist=${distance}`
        );
      }

      const stageRect = stage!.getBoundingClientRect();
      const dotRect = dot!.getBoundingClientRect();

      bodyWidth = heroBody!.offsetWidth;
      bodyHeight = heroBody!.offsetHeight;

      const toStageBox = (el: HTMLElement | null): StageBox | null => {
        if (!el) return null;
        const rect = el.getBoundingClientRect();
        return {
          left: rect.left - stageRect.left,
          top: rect.top - stageRect.top,
          right: rect.right - stageRect.left,
          bottom: rect.bottom - stageRect.top,
        };
      };

      cardBox = toStageBox(cardEl);
      introBox = toStageBox(introEl);

      r0 = Math.max(10, dotRect.width / 2);
      x0 = dotRect.left - stageRect.left + dotRect.width / 2;
      y0 = dotRect.top - stageRect.top + dotRect.height / 2;
      rEnd =
        Math.hypot(width / 2, Math.max(height / 2, stageHeight - height / 2)) + 8;

      lastProgress = -1;
      draw();
    }

    function triggerHeroReplay() {
      replaySeq += 1;
      host!.dataset.replaySeq = String(replaySeq);
    }

    function revealHero(behavior: ScrollBehavior = "instant") {
      if (!enabled) return;

      window.scrollTo({
        top: start + distance,
        behavior,
      });

      draw();
    }

    function syncToCurrentHash(behavior: ScrollBehavior = "instant") {
      const hash = window.location.hash;
      if (!hash) return;

      const id = hash.slice(1);
      if (id === "top") {
        window.scrollTo({ top: 0, behavior });
        draw();
        return;
      }

      if (id === "hero" && enabled) {
        revealHero(behavior);
        return;
      }

      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({ behavior, block: "start" });
        draw();
      }
    }

    function configure() {
      enabled = false;

      cancelAnimationFrame(frame);
      frame = 0;

      delete host!.dataset.enhanced;
      delete host!.dataset.arrived;
      delete host!.dataset.revealed;
      delete host!.dataset.cardRevealed;
      delete host!.dataset.introRevealed;
      delete host!.dataset.hintHidden;
      delete host!.dataset.openingHidden;
      delete host!.dataset.replaySeq;
      lastMeasureKey = "";
      lastTextOpacity = "";
      lastHintOpacity = "";
      host!.style.removeProperty("--iris-stage-height");
      host!.style.removeProperty("--iris-total-height");

      hero!.inert = false;
      if (skip) {
        skip.inert = false;
        skip.style.removeProperty("opacity");
      }
      arrived = false;

      cover!.style.removeProperty("mask-image");
      cover!.style.removeProperty("-webkit-mask-image");
      if (outerOpening) outerOpening.style.removeProperty("opacity");
      if (innerOpening) innerOpening.style.removeProperty("opacity");

      if (reducedMotionMedia.matches || disableIrisMask) {
        host!.dataset.enhanced = "false";
        host!.dataset.revealed = "true";
        host!.dataset.arrived = "true";
        host!.dataset.cardRevealed = "true";
        host!.dataset.introRevealed = "true";
        host!.dataset.hintHidden = "true";
        host!.dataset.openingHidden = "true";
        return;
      }

      enabled = true;

      host!.dataset.enhanced = "true";
      host!.dataset.arrived = "false";
      host!.dataset.revealed = isHeroRevealed ? "true" : "false";
      host!.dataset.cardRevealed = "false";
      host!.dataset.introRevealed = "false";
      host!.dataset.hintHidden = "false";
      host!.dataset.openingHidden = "false";

      hero!.inert = true;

      if (!didInitialHashSync && (!window.location.hash || window.location.hash === "#top")) {
        didInitialHashSync = true;
        if (window.scrollY !== 0) {
          window.scrollTo({ top: 0, behavior: "instant" });
        }
      }

      measure(true);

      // Re-align initial deep link (e.g. /#projects) after sticky height is applied
      if (!didInitialHashSync) {
        didInitialHashSync = true;
        if (window.location.hash && window.location.hash !== "#top") {
          requestAnimationFrame(() => syncToCurrentHash("instant"));
        }
      }
    }

    skipActionRef.current = () => {
      if (!enabled) return;

      revealHero("instant");

      hero!.focus({
        preventScroll: true,
      });
    };

    const handleRevealHeroEvent = (event: Event) => {
      if (!enabled) return;
      const customEvent = event as CustomEvent<{
        behavior?: ScrollBehavior;
        replay?: boolean;
      }>;
      const behavior: ScrollBehavior =
        customEvent.detail?.behavior === "instant" ? "instant" : "smooth";
      revealHero(behavior);
      if (customEvent.detail?.replay && !replayArmed) {
        triggerHeroReplay();
      }
    };

    const handleResize = () => {
      if (!enabled) {
        configure();
        return;
      }
      measure(true);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else {
        requestDraw();
      }
    };

    const handlePopState = () => {
      const behavior: ScrollBehavior = reducedMotionMedia.matches
        ? "instant"
        : "smooth";
      if (!window.location.hash) {
        window.scrollTo({ top: 0, behavior });
        draw();
        return;
      }
      syncToCurrentHash(behavior);
    };

    // Observe only heroBody and dot (never stage) to prevent feedback loops
    const observer = new ResizeObserver(() => {
      if (!enabled) return;
      measure();
    });

    observer.observe(heroBody);
    observer.observe(dot);

    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (enabled) measure(true);
      });
    }

    window.addEventListener("scroll", requestDraw, { passive: true });
    window.addEventListener("resize", handleResize);
    window.addEventListener("popstate", handlePopState);
    document.addEventListener("visibilitychange", handleVisibility);
    reducedMotionMedia.addEventListener("change", configure);
    host.addEventListener("iris:reveal-hero", handleRevealHeroEvent);

    configure();

    return () => {
      enabled = false;

      cancelAnimationFrame(frame);

      observer.disconnect();

      window.removeEventListener("scroll", requestDraw);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("popstate", handlePopState);
      document.removeEventListener("visibilitychange", handleVisibility);
      reducedMotionMedia.removeEventListener("change", configure);
      host.removeEventListener("iris:reveal-hero", handleRevealHeroEvent);

      hero.inert = false;
      if (skip) {
        skip.inert = false;
        skip.style.removeProperty("opacity");
      }

      cover.style.removeProperty("mask-image");
      cover.style.removeProperty("-webkit-mask-image");
      if (outerOpening) outerOpening.style.removeProperty("opacity");
      if (innerOpening) innerOpening.style.removeProperty("opacity");

      delete host.dataset.enhanced;
      delete host.dataset.arrived;
      delete host.dataset.revealed;
      delete host.dataset.cardRevealed;
      delete host.dataset.introRevealed;
      delete host.dataset.hintHidden;
      delete host.dataset.openingHidden;
      delete host.dataset.replaySeq;
      host.style.removeProperty("--iris-stage-height");
      host.style.removeProperty("--iris-total-height");

      skipActionRef.current = () => {};
    };
  }, [length, disableIrisMask]);

  return (
    <section
      id="top"
      ref={hostRef}
      className={`iris-intro ${className}`}
      aria-label="Portfolio introduction"
      style={
        {
          "--iris-length": `${length * 100}svh`,
        } as CSSProperties
      }
    >
      <div ref={stageRef} className="iris-stage">
        {/* Stable Geometric Hero Base Layer (never scaled or clip-pathed) */}
        <div ref={heroRef} className="iris-reveal" tabIndex={-1}>
          <div ref={heroBodyRef} className="iris-reveal-body">
            {children}
          </div>

          {/* Contrasting inner typography inside the opening; hidden once faded */}
          <div
            ref={innerOpeningRef}
            className="iris-opening iris-opening-inner"
            aria-hidden="true"
          >
            <StatementCopy variant="inner" />
          </div>
        </div>

        {/* Lightweight Foreground Cover with Radial Opening */}
        <div ref={coverRef} className="iris-cover" aria-hidden="true">
          <div ref={outerOpeningRef} className="iris-opening">
            <StatementCopy dotRef={dotRef} variant="outer" />
          </div>
        </div>

        <button
          ref={skipRef}
          type="button"
          className="iris-scroll-hint"
          onClick={() => {
            skipActionRef.current();
          }}
        >
          <span>Scroll to explore</span>
          <span className="iris-scroll-arrow" aria-hidden="true">
            ↓
          </span>
        </button>
      </div>
      {process.env.NODE_ENV === "development" ? <IrisPerfDiagnostics /> : null}
    </section>
  );
}
