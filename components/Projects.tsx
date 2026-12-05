"use client";

import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";
import Image from "next/image";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type AnimationPlaybackControls,
  type MotionValue,
} from "framer-motion";
import { FaGithub } from "react-icons/fa";
import {
  FiArrowDown,
  FiArrowUp,
  FiCheck,
  FiExternalLink,
  FiGitBranch,
} from "react-icons/fi";
import { projectsData, type ProjectItem } from "@/data/projects";
import { getProjectArchitecture } from "@/data/project-architectures";
import { useProjectArchitecture } from "@/lib/project-architecture-context";
import { useProjectGallery } from "@/lib/project-gallery-context";
import { useInViewActive } from "@/lib/useInViewActive";
import {
  recordDiagEvent,
  setActiveScrollController,
} from "@/lib/perf-diagnostics";
import ProjectArchitecturePortal from "@/components/ui/project-architecture-portal";

const COMPACT_TITLE_MQ = "(max-width: 1023px), (max-height: 799px)";
const SHORT_DESC_MQ = "(max-width: 639px), (max-height: 719px)";

// Compact sticky runway (~34vh per step): responsive transitions while still easy to scroll past natively
const STEP_RUNWAY_VH = 34;
const THRESHOLD_HYSTERESIS = 0.02;

// Time-driven transition settings (within 450-600ms target budget)
const TRANSITION_DURATION_S = 0.5;
const TRANSITION_EASE: readonly [number, number, number, number] = [0.22, 1, 0.36, 1];

interface OutgoingLayerState {
  index: number;
  direction: 1 | -1;
  token: number;
}

interface ProgrammaticScrollTarget {
  index: number;
  startY: number;
  targetY: number;
  expiresAt: number;
}

function getBandTargetProgress(index: number, total: number): number {
  if (total <= 1) return 0;
  const clamped = Math.max(0, Math.min(total - 1, index));
  if (clamped === 0) return 0;
  if (clamped === total - 1) return Math.min(0.92, (clamped + 0.5) / total);
  return (clamped + 0.5) / total;
}

function resolveProjectIndexFromProgress(
  progress: number,
  currentIndex: number,
  total: number
): number {
  if (total <= 1) return 0;
  const clamped = Math.max(0, Math.min(1, progress));
  const raw = Math.min(total - 1, Math.max(0, Math.floor(clamped * total)));
  if (raw === currentIndex) return currentIndex;

  // Apply a small symmetric hysteresis around threshold lines to avoid subpixel flicker
  if (raw > currentIndex) {
    const boundary = (currentIndex + 1) / total;
    if (clamped < boundary + THRESHOLD_HYSTERESIS * 0.25 && currentIndex > 0) {
      return currentIndex;
    }
    return raw;
  }

  const boundary = currentIndex / total;
  if (clamped > boundary - THRESHOLD_HYSTERESIS) {
    return currentIndex;
  }
  return raw;
}

function subscribeMedia(query: string, callback: () => void) {
  const mq = window.matchMedia(query);
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function useMediaFlag(query: string): boolean {
  return useSyncExternalStore(
    useCallback((cb: () => void) => subscribeMedia(query, cb), [query]),
    () => window.matchMedia(query).matches,
    () => false
  );
}

const ArchitecturePreviewSurface = memo(function ArchitecturePreviewSurface({
  project,
  projectIndex,
}: {
  project: ProjectItem;
  projectIndex: number;
}) {
  const highlights = project.highlights ?? [];
  const hasArch = Boolean(getProjectArchitecture(project.id));

  return (
    <div className="w-full h-full flex flex-col justify-between p-4 sm:p-7 lg:p-9 bg-neutral-100 dark:bg-[#121212] text-neutral-900 dark:text-neutral-100">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-black/10 dark:border-white/10">
        <span className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.2em] text-neutral-500 dark:text-neutral-400">
          System Blueprint · {String(projectIndex + 1).padStart(2, "0")}
        </span>
        <span className="font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
          {project.status}
        </span>
      </div>

      <div className="my-auto py-2 sm:py-4 space-y-2 sm:space-y-3">
        {highlights.length > 0 ? (
          highlights.slice(0, 3).map((item, idx) => (
            <div
              key={item}
              className="flex items-start gap-3 rounded-xl border border-black/10 dark:border-white/10 bg-white/75 dark:bg-white/[0.03] px-3.5 py-2.5 sm:px-4 sm:py-3"
            >
              <span className="font-mono text-[11px] text-neutral-400 dark:text-neutral-500 mt-0.5 shrink-0 tabular-nums">
                {String(idx + 1).padStart(2, "0")}
              </span>
              <p className="text-xs sm:text-sm font-medium leading-snug text-neutral-800 dark:text-neutral-200">
                {item}
              </p>
            </div>
          ))
        ) : (
          <p className="text-sm sm:text-base font-medium text-neutral-700 dark:text-neutral-300">
            {project.name}
          </p>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-black/10 dark:border-white/10 text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
        <span>{hasArch ? "Architecture Diagram" : "Summary"}</span>
        <FiGitBranch className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      </div>
    </div>
  );
});

const VerticalTitleItem = memo(function VerticalTitleItem({
  project,
  index,
  isActive,
  titlePos,
  stepPx,
  prefersReducedMotion,
  onSelect,
}: {
  project: ProjectItem;
  index: number;
  isActive: boolean;
  titlePos: MotionValue<number>;
  stepPx: number;
  prefersReducedMotion: boolean;
  onSelect: (index: number) => void;
}) {
  const y = useTransform(titlePos, (pos) => (index - pos) * stepPx);

  const opacity = useTransform(titlePos, (pos) => {
    const dist = Math.min(2, Math.abs(index - pos));
    return Math.max(0.32, 1 - dist * 0.36);
  });

  const scale = useTransform(titlePos, (pos) => {
    if (prefersReducedMotion) return 1;
    const dist = Math.min(2, Math.abs(index - pos));
    return 1 - dist * 0.03;
  });

  return (
    <motion.div
      style={{
        y,
        opacity,
        scale,
        transformOrigin: "left center",
      }}
      className="absolute inset-x-0 top-1/2 -translate-y-1/2"
    >
      <button
        type="button"
        onClick={() => onSelect(index)}
        aria-current={isActive ? "step" : undefined}
        aria-label={`Project ${index + 1}: ${project.name}`}
        className={`group w-full text-left flex items-baseline gap-2.5 sm:gap-3 py-1 rounded-lg transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white ${
          isActive
            ? "text-neutral-950 dark:text-white"
            : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
        }`}
      >
        <span className="font-mono text-[11px] sm:text-xs tracking-wider text-neutral-400 dark:text-neutral-500 shrink-0 tabular-nums">
          {String(index + 1).padStart(2, "0")}
        </span>
        {isActive ? (
          <h3 className="text-lg sm:text-xl lg:text-[1.45rem] xl:text-[1.7rem] font-semibold tracking-tight leading-[1.16] line-clamp-2">
            {project.name}
          </h3>
        ) : (
          <span className="text-lg sm:text-xl lg:text-[1.45rem] xl:text-[1.7rem] font-semibold tracking-tight leading-[1.16] line-clamp-2">
            {project.name}
          </span>
        )}
      </button>
    </motion.div>
  );
});

const GalleryMediaLayer = memo(function GalleryMediaLayer({
  project,
  projectIndex,
  role,
  direction,
  isInteractive,
  transitionProgress,
  prefersReducedMotion,
}: {
  project: ProjectItem;
  projectIndex: number;
  role: "solo" | "outgoing" | "incoming" | "hidden";
  direction: 1 | -1;
  isInteractive: boolean;
  transitionProgress: MotionValue<number>;
  prefersReducedMotion: boolean;
}) {
  const primaryImage = project.images[0];

  const isTopLayer =
    role === "solo" ||
    (role === "outgoing" && direction === 1) ||
    (role === "incoming" && direction === -1);

  const scale = useTransform(transitionProgress, (raw) => {
    const p = Math.max(0, Math.min(1, raw));
    if (prefersReducedMotion || role === "solo" || role === "hidden") return 1;

    if (direction === 1) {
      // Forward: outgoing shrinks on top (1 -> 0.56); incoming settles behind (1.03 -> 1)
      return role === "outgoing" ? 1 - p * 0.44 : 1 + (1 - p) * 0.03;
    }

    // Backward: incoming expands on top (0.56 -> 1); outgoing steps back (1 -> 1.03)
    return role === "incoming" ? 1 - (1 - p) * 0.44 : 1 + p * 0.03;
  });

  const opacity = useTransform(transitionProgress, (raw) => {
    const p = Math.max(0, Math.min(1, raw));
    if (role === "hidden") return 0;
    if (role === "solo") return 1;

    if (direction === 1) {
      if (role === "incoming") return 1;
      if (prefersReducedMotion) return p < 0.5 ? 1 : 0;
      if (p <= 0.35) return 1;
      return Math.max(0, 1 - (p - 0.35) / 0.55);
    }

    if (role === "outgoing") return 1;
    if (prefersReducedMotion) return p >= 0.5 ? 1 : 0;
    const d = 1 - p;
    if (d <= 0.35) return 1;
    return Math.max(0, 1 - (d - 0.35) / 0.55);
  });

  return (
    <motion.div
      aria-hidden={role === "hidden" ? true : undefined}
      style={{
        zIndex: isTopLayer ? 2 : role === "hidden" ? 0 : 1,
        scale,
        opacity,
        visibility: role === "hidden" ? "hidden" : "visible",
        transformOrigin: "center center",
        pointerEvents: isInteractive ? "auto" : "none",
      }}
      className="absolute inset-0 rounded-2xl overflow-hidden border border-black/12 dark:border-white/15 bg-neutral-100 dark:bg-[#111111]"
    >
      {primaryImage ? (
        <div className="relative w-full h-full bg-neutral-100 dark:bg-[#111111]">
          <Image
            src={primaryImage}
            alt={`${project.name} primary interface screenshot`}
            fill
            sizes="(max-width: 1023px) 92vw, (max-width: 1400px) 56vw, 800px"
            className="object-contain object-center p-1.5 sm:p-2.5"
            decoding="async"
            priority={projectIndex === 0}
            loading={projectIndex === 0 ? undefined : "eager"}
          />
        </div>
      ) : (
        <ArchitecturePreviewSurface
          project={project}
          projectIndex={projectIndex}
        />
      )}
    </motion.div>
  );
});

export default function Projects() {
  const totalProjects = projectsData.length;
  const prefersReducedMotion = Boolean(useReducedMotion());
  const useCompactTitles = useMediaFlag(COMPACT_TITLE_MQ);
  const useShortDescription = useMediaFlag(SHORT_DESC_MQ);

  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const isInViewActive = useInViewActive(stageRef, 0.15);

  const { openProjectId, openArchitecture, closeArchitecture } =
    useProjectArchitecture();
  const { registerScrollController, notifyGalleryState } = useProjectGallery();

  // Single authoritative active index for all UI, media, controls, and voice context
  const [activeIndex, setActiveIndex] = useState(0);
  const [outgoingState, setOutgoingState] = useState<OutgoingLayerState | null>(
    null
  );

  const activeIndexRef = useRef(0);
  const transitionTokenRef = useRef(0);
  const programmaticScrollRef = useRef<ProgrammaticScrollTarget | null>(null);
  const scrollRafRef = useRef<number | null>(null);
  const boundsRef = useRef<{ sectionTop: number; maxScroll: number }>({
    sectionTop: 0,
    maxScroll: 1,
  });
  const lastBoundsKeyRef = useRef("");

  const measureSectionBounds = useCallback(() => {
    const el = sectionRef.current;
    if (!el) return;
    const stageHeight = stageRef.current
      ? stageRef.current.offsetHeight
      : window.innerHeight;
    const sectionTop = el.getBoundingClientRect().top + window.scrollY;
    const maxScroll = Math.max(1, el.offsetHeight - stageHeight);
    const key = `${Math.round(sectionTop)}:${maxScroll}`;
    if (key === lastBoundsKeyRef.current) return;
    lastBoundsKeyRef.current = key;
    boundsRef.current = {
      sectionTop,
      maxScroll,
    };
  }, []);

  const titleAnimRef = useRef<AnimationPlaybackControls | null>(null);
  const mediaAnimRef = useRef<AnimationPlaybackControls | null>(null);

  const titlePos = useMotionValue(0);
  const transitionProgress = useMotionValue(1);

  const stopActiveAnimations = useCallback(() => {
    titleAnimRef.current?.stop();
    mediaAnimRef.current?.stop();
    titleAnimRef.current = null;
    mediaAnimRef.current = null;
  }, []);

  const activateProject = useCallback(
    (
      targetIndex: number,
      options?: {
        instant?: boolean;
        syncScroll?: boolean;
      }
    ): boolean => {
      if (targetIndex < 0 || targetIndex >= totalProjects) {
        return false;
      }

      const useInstant = Boolean(options?.instant) || prefersReducedMotion;

      if (options?.syncScroll && sectionRef.current) {
        measureSectionBounds();
        const { sectionTop, maxScroll } = boundsRef.current;
        const targetProgress = getBandTargetProgress(targetIndex, totalProjects);
        const targetY = Math.round(sectionTop + targetProgress * maxScroll);
        const startY = window.scrollY;

        programmaticScrollRef.current = useInstant
          ? null
          : {
              index: targetIndex,
              startY,
              targetY,
              expiresAt: performance.now() + 900,
            };

        if (Math.abs(startY - targetY) > 2) {
          if (process.env.NODE_ENV === "development" && !useInstant) {
            setActiveScrollController("projects-programmatic");
          }
          window.scrollTo({
            top: targetY,
            behavior: useInstant ? "instant" : "smooth",
          });
        }
      }

      const prevIndex = activeIndexRef.current;
      if (prevIndex === targetIndex) {
        return true;
      }

      stopActiveAnimations();
      transitionTokenRef.current += 1;
      const nextToken = transitionTokenRef.current;

      activeIndexRef.current = targetIndex;
      setActiveIndex(targetIndex);
      if (process.env.NODE_ENV === "development") {
        recordDiagEvent(
          "project-activate",
          `idx=${targetIndex} from=${prevIndex} instant=${useInstant} syncScroll=${Boolean(options?.syncScroll)}`
        );
      }

      const proj = projectsData[targetIndex];
      if (proj) {
        notifyGalleryState(proj.id, targetIndex, true);
      }

      if (useInstant) {
        titlePos.jump(targetIndex);
        transitionProgress.jump(1);
        setOutgoingState(null);
        return true;
      }

      setOutgoingState({
        index: prevIndex,
        direction: targetIndex > prevIndex ? 1 : -1,
        token: nextToken,
      });
      return true;
    },
    [
      measureSectionBounds,
      notifyGalleryState,
      prefersReducedMotion,
      stopActiveAnimations,
      titlePos,
      totalProjects,
      transitionProgress,
    ]
  );

  // Trigger synchronized time-driven animation on transition changes; ignores stale callbacks
  useLayoutEffect(() => {
    const targetIdx = activeIndexRef.current;

    if (!outgoingState) {
      titlePos.jump(targetIdx);
      transitionProgress.jump(1);
      return;
    }

    const { token } = outgoingState;
    const duration = prefersReducedMotion ? 0 : TRANSITION_DURATION_S;

    transitionProgress.jump(0);

    let mediaDone = false;
    let titleDone = false;
    const completeIfCurrent = () => {
      if (token !== transitionTokenRef.current) return;
      if (!mediaDone || !titleDone) return;
      if (process.env.NODE_ENV === "development") {
        recordDiagEvent("project-anim-complete", `idx=${targetIdx}`);
      }
      setOutgoingState(null);
    };

    if (process.env.NODE_ENV === "development") {
      recordDiagEvent("project-anim-start", `idx=${targetIdx} dir=${outgoingState.direction}`);
    }

    mediaAnimRef.current = animate(transitionProgress, 1, {
      duration,
      ease: TRANSITION_EASE,
      onComplete: () => {
        mediaDone = true;
        completeIfCurrent();
      },
    });

    titleAnimRef.current = animate(titlePos, targetIdx, {
      duration,
      ease: TRANSITION_EASE,
      onComplete: () => {
        titleDone = true;
        completeIfCurrent();
      },
    });

    return () => {
      mediaAnimRef.current?.stop();
      titleAnimRef.current?.stop();
    };
  }, [outgoingState, prefersReducedMotion, titlePos, transitionProgress]);

  useEffect(() => stopActiveAnimations, [stopActiveAnimations]);

  const scrollToProject = useCallback(
    (
      projectIdOrIndex: string | number,
      options?: { instant?: boolean }
    ): boolean => {
      const targetIndex =
        typeof projectIdOrIndex === "number"
          ? projectIdOrIndex
          : projectsData.findIndex((p) => p.id === projectIdOrIndex);

      if (targetIndex < 0 || targetIndex >= totalProjects) {
        return false;
      }

      return activateProject(targetIndex, {
        instant: options?.instant,
        syncScroll: true,
      });
    },
    [activateProject, totalProjects]
  );

  useEffect(() => {
    registerScrollController(scrollToProject);
    return () => registerScrollController(null);
  }, [registerScrollController, scrollToProject]);

  // Native scroll-position threshold listener (passive, RAF-coalesced, zero wheel hijacking)
  useEffect(() => {
    if (totalProjects <= 1) return;

    const evaluateScrollThreshold = () => {
      scrollRafRef.current = null;
      if (openProjectId) return;

      const { sectionTop, maxScroll } = boundsRef.current;
      const rawProgress = (window.scrollY - sectionTop) / maxScroll;

      // Outside section bounds (exiting upward into Hero or downward into Skills):
      // never intercept or correct scroll, and clear any active programmatic target immediately.
      if (rawProgress <= 0) {
        programmaticScrollRef.current = null;
        if (activeIndexRef.current !== 0) {
          activateProject(0, { instant: true });
        }
        if (process.env.NODE_ENV === "development") {
          setActiveScrollController("native");
        }
        return;
      }

      if (rawProgress >= 1) {
        programmaticScrollRef.current = null;
        const lastIndex = totalProjects - 1;
        if (activeIndexRef.current !== lastIndex) {
          activateProject(lastIndex, { instant: true });
        }
        if (process.env.NODE_ENV === "development") {
          setActiveScrollController("native");
        }
        return;
      }

      const nextIndex = resolveProjectIndexFromProgress(
        rawProgress,
        activeIndexRef.current,
        totalProjects
      );

      const progTarget = programmaticScrollRef.current;
      if (progTarget) {
        const y = window.scrollY;
        const movingDownTarget = progTarget.targetY >= progTarget.startY;
        const movedOpposite = movingDownTarget
          ? y < progTarget.startY - 12
          : y > progTarget.startY + 12;
        const overshotTarget = movingDownTarget
          ? y > progTarget.targetY + 16
          : y < progTarget.targetY - 16;
        const reachedBand = nextIndex === progTarget.index;
        const arrivedNearY = Math.abs(y - progTarget.targetY) <= 16;

        if (
          movedOpposite ||
          overshotTarget ||
          reachedBand ||
          arrivedNearY ||
          performance.now() >= progTarget.expiresAt
        ) {
          programmaticScrollRef.current = null;
        } else {
          if (process.env.NODE_ENV === "development") {
            setActiveScrollController("projects-programmatic");
          }
          return;
        }
      }

      if (process.env.NODE_ENV === "development") {
        setActiveScrollController("projects-gallery");
      }
      if (nextIndex !== activeIndexRef.current) {
        activateProject(nextIndex);
      }
    };

    const cancelProgrammaticTracking = () => {
      programmaticScrollRef.current = null;
    };

    const onScroll = () => {
      if (scrollRafRef.current !== null) return;
      scrollRafRef.current = requestAnimationFrame(evaluateScrollThreshold);
    };

    measureSectionBounds();
    const el = sectionRef.current;
    const stageEl = stageRef.current;
    const mainEl = document.getElementById("main-content");
    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => measureSectionBounds())
        : null;
    if (resizeObserver && el) {
      resizeObserver.observe(el);
      if (stageEl) resizeObserver.observe(stageEl);
      if (mainEl) resizeObserver.observe(mainEl);
    }

    // Sync restored scroll position on mount without synchronous setState in effect body
    scrollRafRef.current = requestAnimationFrame(evaluateScrollThreshold);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measureSectionBounds, { passive: true });
    window.addEventListener("wheel", cancelProgrammaticTracking, {
      passive: true,
    });
    window.addEventListener("touchstart", cancelProgrammaticTracking, {
      passive: true,
    });
    return () => {
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
      resizeObserver?.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measureSectionBounds);
      window.removeEventListener("wheel", cancelProgrammaticTracking);
      window.removeEventListener("touchstart", cancelProgrammaticTracking);
    };
  }, [activateProject, measureSectionBounds, openProjectId, totalProjects]);

  // Keep deep-link hashes (#projects, #decentralized-voting, etc.) synchronized on load and hashchange
  useEffect(() => {
    const syncHash = (instant: boolean) => {
      const hash = window.location.hash.replace(/^#/, "");
      if (!hash) return;
      if (hash === "projects") {
        if (instant) {
          scrollToProject(0, { instant: true });
        } else {
          // Native anchor navigation already scrolls to #projects; sync index without competing scrollTo.
          activateProject(0, { instant: true });
        }
        return;
      }
      const idx = projectsData.findIndex((p) => p.id === hash);
      if (idx >= 0) {
        scrollToProject(idx, { instant });
      }
    };

    const raf1 = requestAnimationFrame(() => {
      requestAnimationFrame(() => syncHash(true));
    });
    const onHashChange = () => syncHash(false);
    window.addEventListener("hashchange", onHashChange);
    return () => {
      cancelAnimationFrame(raf1);
      window.removeEventListener("hashchange", onHashChange);
    };
  }, [activateProject, scrollToProject]);

  // Synchronize context visibility status with the active project
  useEffect(() => {
    const proj = projectsData[activeIndexRef.current];
    if (proj) {
      notifyGalleryState(proj.id, activeIndexRef.current, isInViewActive);
    }
  }, [isInViewActive, notifyGalleryState]);

  const activeProject = projectsData[activeIndex] ?? projectsData[0];
  const architecture = activeProject
    ? getProjectArchitecture(activeProject.id)
    : undefined;
  const isArchitectureOpen = Boolean(
    architecture && activeProject && openProjectId === activeProject.id
  );

  // Keep all project media layers persistently mounted so transitions avoid Image remount/decode spikes
  const renderedLayers = useMemo(() => {
    const hasOutgoing = Boolean(outgoingState && outgoingState.index !== activeIndex);
    const direction = outgoingState?.direction ?? (1 as const);
    return projectsData.map((_, index) => {
      if (!hasOutgoing) {
        return {
          index,
          role: index === activeIndex ? ("solo" as const) : ("hidden" as const),
          direction,
        };
      }
      if (index === outgoingState!.index) {
        return { index, role: "outgoing" as const, direction };
      }
      if (index === activeIndex) {
        return { index, role: "incoming" as const, direction };
      }
      return { index, role: "hidden" as const, direction };
    });
  }, [activeIndex, outgoingState]);

  const handleStep = useCallback(
    (delta: 1 | -1) => {
      const next = activeIndexRef.current + delta;
      if (next < 0 || next >= totalProjects) return false;
      return activateProject(next, { syncScroll: true });
    },
    [activateProject, totalProjects]
  );

  const handleGalleryKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target as HTMLElement | null;
    const insideTitleCarousel = Boolean(
      target?.closest("[data-title-carousel]")
    );

    if (event.key === "ArrowLeft") {
      if (activeIndexRef.current > 0) {
        event.preventDefault();
        handleStep(-1);
      }
      return;
    }
    if (event.key === "ArrowRight") {
      if (activeIndexRef.current < totalProjects - 1) {
        event.preventDefault();
        handleStep(1);
      }
      return;
    }

    if (!insideTitleCarousel) return;

    if (event.key === "ArrowUp" && activeIndexRef.current > 0) {
      event.preventDefault();
      handleStep(-1);
    } else if (
      event.key === "ArrowDown" &&
      activeIndexRef.current < totalProjects - 1
    ) {
      event.preventDefault();
      handleStep(1);
    }
  };

  if (!activeProject) {
    return null;
  }

  const scrollRunwayVh = Math.max(
    0,
    Math.round((totalProjects - 1) * STEP_RUNWAY_VH)
  );
  const titleStepPx = useCompactTitles ? 56 : 68;

  return (
    <section
      id="projects"
      ref={sectionRef}
      aria-label="Selected Works Gallery"
      style={
        totalProjects > 1
          ? { height: `calc(100dvh + ${scrollRunwayVh}dvh)` }
          : undefined
      }
      className="relative z-10 [overflow-anchor:none]"
    >
      {/* Discrete scroll-band anchors preserving per-project IDs and direct hash links */}
      {projectsData.map((project, index) => {
        const targetProgress = getBandTargetProgress(index, totalProjects);
        return (
          <div
            key={`anchor-${project.id}`}
            id={project.id}
            data-nav-target="true"
            aria-hidden="true"
            className="pointer-events-none absolute left-0 right-0 h-[100dvh]"
            style={{
              top:
                totalProjects > 1
                  ? `calc(${targetProgress} * (100% - 100dvh))`
                  : "0px",
            }}
          />
        );
      })}

      {/* Sticky Exhibition Viewport */}
      <div
        id="projects-gallery-stage"
        ref={stageRef}
        data-nav-target="true"
        tabIndex={-1}
        onKeyDown={handleGalleryKeyDown}
        className="sticky top-0 h-[100dvh] w-full flex flex-col pt-12 sm:pt-14 pb-4 sm:pb-6 px-4 sm:px-6 lg:px-10 max-w-[1380px] mx-auto outline-none overflow-hidden [overflow-anchor:none]"
      >
        <div className="w-full flex-1 flex flex-col gap-3 sm:gap-4 lg:gap-5 max-h-full min-h-0">
          {/* Integrated Exhibition Label & Counter/Arrow Navigation */}
          <div className="flex items-center justify-between gap-4 pb-2.5 border-b border-black/10 dark:border-white/10 shrink-0">
            <div className="flex items-center gap-2.5">
              <span
                className="w-1.5 h-1.5 rounded-full bg-neutral-900 dark:bg-white"
                aria-hidden="true"
              />
              <h2 className="text-[11px] sm:text-xs font-mono uppercase tracking-[0.22em] text-neutral-600 dark:text-neutral-400">
                Selected Works
              </h2>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3">
              <span
                className="font-mono text-xs sm:text-sm tracking-wider text-neutral-800 dark:text-neutral-200 tabular-nums"
                aria-live="polite"
                aria-label={`Project ${activeIndex + 1} of ${totalProjects}`}
              >
                {String(activeIndex + 1).padStart(2, "0")}{" "}
                <span className="text-neutral-400 dark:text-neutral-600">/</span>{" "}
                {String(totalProjects).padStart(2, "0")}
              </span>

              <div
                className="inline-flex items-center gap-1"
                role="group"
                aria-label="Project gallery controls"
              >
                <button
                  type="button"
                  onClick={() => handleStep(-1)}
                  disabled={activeIndex <= 0}
                  aria-label="Previous project"
                  title="Previous project"
                  className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-black/15 dark:border-white/20 bg-white/80 dark:bg-neutral-900/80 text-neutral-900 dark:text-white hover:bg-neutral-100 dark:hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
                >
                  <FiArrowUp className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStep(1)}
                  disabled={activeIndex >= totalProjects - 1}
                  aria-label="Next project"
                  title="Next project"
                  className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-black/15 dark:border-white/20 bg-white/80 dark:bg-neutral-900/80 text-neutral-900 dark:text-white hover:bg-neutral-100 dark:hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
                >
                  <FiArrowDown className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Vertically Balanced Two-Column Composition */}
          <div className="my-auto grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-5 lg:gap-10 items-center min-h-0">
            {/* Left Group: Finite Vertical Title Carousel + Synchronized Supporting Info */}
            <div className="lg:col-span-5 flex flex-col justify-center min-w-0">
              <div
                data-title-carousel="true"
                role="region"
                aria-label="Project title selector"
                className="relative h-[112px] sm:h-[126px] lg:h-[clamp(132px,20dvh,168px)] overflow-hidden"
              >
                {projectsData.map((project, index) => (
                  <VerticalTitleItem
                    key={project.id}
                    project={project}
                    index={index}
                    isActive={index === activeIndex}
                    titlePos={titlePos}
                    stepPx={titleStepPx}
                    prefersReducedMotion={prefersReducedMotion}
                    onSelect={(idx) => activateProject(idx, { syncScroll: true })}
                  />
                ))}
              </div>

              {/* Synchronized Description, Tech & Actions derived from single activeIndex */}
              <div className="mt-2.5 sm:mt-3.5 pt-2.5 sm:pt-3.5 border-t border-black/10 dark:border-white/10 flex flex-col items-start text-left">
                {activeProject.badge && (
                  <span className="inline-block px-2.5 py-0.5 rounded-full border border-black/12 dark:border-white/15 bg-black/[0.04] dark:bg-white/[0.06] text-[10px] sm:text-[11px] font-mono uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-2">
                    {activeProject.badge}
                  </span>
                )}

                <p className="text-xs sm:text-sm lg:text-[15px] text-neutral-600 dark:text-neutral-300 leading-relaxed max-w-[54ch]">
                  {useShortDescription
                    ? activeProject.shortDescription
                    : activeProject.detailedDescription}
                </p>

                {activeProject.highlights &&
                  activeProject.highlights.length > 0 && (
                    <ul className="hidden [@media(min-width:1024px)_and_(min-height:800px)]:block mt-2.5 space-y-1 text-xs text-neutral-600 dark:text-neutral-400">
                      {activeProject.highlights.slice(0, 3).map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <FiCheck
                            className="w-3.5 h-3.5 text-neutral-800 dark:text-neutral-200 mt-0.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                <div className="flex flex-wrap gap-1.5 mt-2.5 sm:mt-3">
                  {activeProject.tech
                    .slice(0, useShortDescription ? 4 : undefined)
                    .map((item) => (
                      <span
                        key={item}
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-mono border border-black/10 dark:border-white/12 bg-white/80 dark:bg-white/[0.05] text-neutral-700 dark:text-neutral-300"
                      >
                        {item}
                      </span>
                    ))}
                  {useShortDescription && activeProject.tech.length > 4 && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                      +{activeProject.tech.length - 4}
                    </span>
                  )}
                </div>

                {(activeProject.github || activeProject.liveDemo || architecture) && (
                  <div className="mt-3 sm:mt-4 flex flex-wrap gap-2">
                    {activeProject.github && (
                      <a
                        href={activeProject.github}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`View ${activeProject.name} repository on GitHub`}
                        className="inline-flex items-center gap-2 px-4 py-2 min-h-[38px] sm:min-h-[40px] text-xs sm:text-sm font-medium text-neutral-900 bg-white dark:bg-neutral-900 dark:text-white border border-black/15 dark:border-white/20 hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
                      >
                        <FaGithub className="w-4 h-4" aria-hidden="true" />
                        <span>View Repository</span>
                      </a>
                    )}

                    {activeProject.liveDemo && (
                      <a
                        href={activeProject.liveDemo}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${activeProject.name} live demo`}
                        className="inline-flex items-center gap-2 px-4 py-2 min-h-[38px] sm:min-h-[40px] text-xs sm:text-sm font-medium text-white bg-neutral-900 dark:bg-white dark:text-neutral-900 hover:opacity-90 transition-opacity rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
                      >
                        <FiExternalLink className="w-4 h-4" aria-hidden="true" />
                        <span>Live Demo</span>
                      </a>
                    )}

                    {architecture && (
                      <button
                        type="button"
                        onClick={(event) => {
                          if (isArchitectureOpen) {
                            closeArchitecture(false);
                          } else {
                            openArchitecture(activeProject.id, {
                              opener: event.currentTarget,
                            });
                          }
                        }}
                        aria-expanded={isArchitectureOpen}
                        aria-controls={`architecture-panel-${activeProject.id}`}
                        aria-label={`${isArchitectureOpen ? "Hide" : "Explore"} how ${activeProject.name} works`}
                        className={`inline-flex items-center gap-2 px-4 py-2 min-h-[38px] sm:min-h-[40px] text-xs sm:text-sm font-medium rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white ${
                          isArchitectureOpen
                            ? "bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-neutral-900 dark:border-white"
                            : "text-neutral-900 bg-white dark:bg-neutral-900 dark:text-white border-black/15 dark:border-white/20 hover:bg-neutral-100 dark:hover:bg-white/10"
                        }`}
                      >
                        <FiGitBranch className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {isArchitectureOpen ? "Hide Architecture" : "How It Works"}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right Group: Discrete Time-Driven Layered Shrinking-Image Preview Stage */}
            <div className="lg:col-span-7 flex items-center justify-center min-w-0">
              <div
                id="projects-media-frame"
                className="relative w-full max-w-[min(100%,52dvh)] sm:max-w-[min(100%,64dvh)] lg:max-w-[min(100%,800px,104dvh)] aspect-[16/10] rounded-2xl"
              >
                {renderedLayers.map(({ index: projectIdx, role, direction }) => {
                  const proj = projectsData[projectIdx];
                  if (!proj) return null;
                  return (
                    <GalleryMediaLayer
                      key={proj.id}
                      project={proj}
                      projectIndex={projectIdx}
                      role={role}
                      direction={direction}
                      isInteractive={projectIdx === activeIndex && isInViewActive}
                      transitionProgress={transitionProgress}
                      prefersReducedMotion={prefersReducedMotion}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Screen-Reader & Search-Engine Complete Project Catalog */}
      <div className="sr-only">
        {projectsData.map((project) => (
          <article key={`sr-${project.id}`}>
            <h3>{project.name}</h3>
            <p>{project.detailedDescription}</p>
            {project.highlights && (
              <ul>
                {project.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            )}
            <p>Technologies: {project.tech.join(", ")}</p>
            {project.github && <a href={project.github}>GitHub Repository</a>}
            {project.liveDemo && <a href={project.liveDemo}>Live Demo</a>}
          </article>
        ))}
      </div>

      <ProjectArchitecturePortal />
    </section>
  );
}
