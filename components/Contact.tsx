"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type AnimationPlaybackControlsWithThen,
} from "framer-motion";
import { useTheme } from "next-themes";
import { FaGithub, FaLinkedinIn } from "react-icons/fa";
import {
  FiCheck,
  FiCopy,
  FiCreditCard,
  FiDownload,
  FiExternalLink,
  FiFileText,
  FiImage,
  FiUserPlus,
  FiX,
} from "react-icons/fi";
import { MdEmail } from "react-icons/md";
import { useContactCard } from "@/lib/contact-card-context";
import {
  CONTACT_CARD_INFO,
  buildQrSvgPath,
  downloadVCardFile,
  type ExportFace,
  type ExportFormat,
  type ExportThemeChoice,
  type ResolvedCardTheme,
} from "@/lib/contact-card-data";
import { useInViewActive } from "@/lib/useInViewActive";

const EMAIL_ADDRESS = CONTACT_CARD_INFO.email;
const PORTFOLIO_URL = CONTACT_CARD_INFO.portfolioUrl;
const GITHUB_URL = CONTACT_CARD_INFO.githubUrl;
const LINKEDIN_URL = CONTACT_CARD_INFO.linkedinUrl;
const RESUME_PATH = CONTACT_CARD_INFO.resumePath;

const MAX_TILT_X_DEG = 8.5;
const MAX_TILT_Y_DEG = 10.5;
const DRAG_FULL_ROTATE_Y_DEG = 225;
const DRAG_FULL_ROTATE_X_DEG = 42;
const MAX_DRAG_TILT_X_DEG = 28;

function clamp(min: number, max: number, value: number): number {
  return Math.max(min, Math.min(max, value));
}

interface DragSession {
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  startRotY: number;
  startRotX: number;
  lastRotY: number;
  lastTime: number;
  velY: number;
  width: number;
  height: number;
  mode: "pending" | "drag";
}

function EngravedCodeChip() {
  return (
    <div
      className="titanium-chip w-11 h-8 sm:w-12 sm:h-9 rounded-md relative flex items-center justify-center overflow-hidden shrink-0"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 48 36"
        className="w-full h-full"
        focusable="false"
        aria-hidden="true"
      >
        <path
          d="M0 12h13M35 12h13M0 24h13M35 24h13M16 0v8M32 0v8M16 28v8M32 28v8"
          stroke="currentColor"
          strokeWidth="0.75"
          className="text-neutral-700/35 dark:text-white/20"
          fill="none"
        />
        <rect
          x="11"
          y="7"
          width="26"
          height="22"
          rx="3"
          stroke="currentColor"
          strokeWidth="0.75"
          className="text-neutral-800/30 dark:text-white/20"
          fill="none"
        />
        <path
          d="M19.5 14.5 16 18l3.5 3.5M28.5 14.5 32 18l-3.5 3.5M25.2 13.5l-2.4 9"
          stroke="currentColor"
          strokeWidth="1.45"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-neutral-800/80 dark:text-neutral-200/85"
          fill="none"
        />
      </svg>
    </div>
  );
}

function OrbBrandMark() {
  return (
    <svg
      viewBox="0 0 32 32"
      className="w-6 h-6 sm:w-7 sm:h-7 opacity-80"
      focusable="false"
      aria-hidden="true"
    >
      <circle
        cx="16"
        cy="16"
        r="14"
        fill="currentColor"
        className="text-neutral-900/90 dark:text-neutral-100/90"
      />
      <circle
        cx="16"
        cy="16"
        r="14"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.8"
        className="text-white/50 dark:text-black/40"
      />
      <rect
        x="11"
        y="12.5"
        width="2.6"
        height="7"
        rx="1.3"
        fill="currentColor"
        className="text-neutral-100 dark:text-neutral-900"
      />
      <rect
        x="18.4"
        y="12.5"
        width="2.6"
        height="7"
        rx="1.3"
        fill="currentColor"
        className="text-neutral-100 dark:text-neutral-900"
      />
    </svg>
  );
}

export default function Contact() {
  const { cardSide, setCardSide, flipCard } = useContactCard();
  const { resolvedTheme } = useTheme();
  const isFlipped = cardSide === "back";

  const [copied, setCopied] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [isDraggingUi, setIsDraggingUi] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>("png");
  const [exportFace, setExportFace] = useState<ExportFace>("both");
  const [exportTheme, setExportTheme] = useState<ExportThemeChoice>("current");
  const [isExporting, setIsExporting] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const sectionRef = useRef<HTMLElement>(null);
  const cardWrapperRef = useRef<HTMLDivElement>(null);
  const cardSurfaceRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  const dragSessionRef = useRef<DragSession | null>(null);
  const isDraggingRef = useRef(false);
  const isSettlingRef = useRef(false);
  const suppressNextClickRef = useRef(false);
  const suppressClickUntilRef = useRef(0);
  const skipNextCardSideSyncRef = useRef(false);
  const yAnimRef = useRef<AnimationPlaybackControlsWithThen | null>(null);
  const xAnimRef = useRef<AnimationPlaybackControlsWithThen | null>(null);

  const prefersReducedMotion = Boolean(useReducedMotion());
  const isInViewActive = useInViewActive(sectionRef, 0.1);

  const qr = useMemo(() => buildQrSvgPath(PORTFOLIO_URL), []);

  // Hover tilt + manual drag orientation stay on separate transform layers
  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rawLightX = useMotionValue(35);
  const rawLightY = useMotionValue(28);

  const dragRotateX = useMotionValue(0);
  const dragRotateY = useMotionValue(isFlipped ? 180 : 0);

  const springConfig = prefersReducedMotion
    ? { stiffness: 1000, damping: 100, mass: 0.1 }
    : { stiffness: 220, damping: 24, mass: 0.5 };

  const hoverRotateX = useSpring(rawRotateX, springConfig);
  const hoverRotateY = useSpring(rawRotateY, springConfig);
  const lightX = useSpring(rawLightX, {
    stiffness: 200,
    damping: 26,
    mass: 0.45,
  });
  const lightY = useSpring(rawLightY, {
    stiffness: 200,
    damping: 26,
    mass: 0.45,
  });

  // Synchronize specular reflections smoothly across continuous 360-deg rotation and vertical tilt
  const frontLightX = useTransform<number, number>(
    [lightX, dragRotateY, hoverRotateY],
    ([lx, dy, hy]) => clamp(4, 96, lx + Math.sin(((dy + hy) * Math.PI) / 180) * 46)
  );
  const backLightX = useTransform<number, number>(
    [lightX, dragRotateY, hoverRotateY],
    ([lx, dy, hy]) =>
      clamp(4, 96, 100 - lx - Math.sin(((dy + hy) * Math.PI) / 180) * 46)
  );
  const frontLightY = useTransform<number, number>(
    [lightY, dragRotateX, hoverRotateX],
    ([ly, dx, hx]) => clamp(4, 96, ly - Math.sin(((dx + hx) * Math.PI) / 180) * 38)
  );
  const backLightY = useTransform<number, number>(
    [lightY, dragRotateX, hoverRotateX],
    ([ly, dx, hx]) => clamp(4, 96, ly - Math.sin(((dx + hx) * Math.PI) / 180) * 38)
  );

  const bandPosFront = useTransform(frontLightX, [0, 100], [16, 84]);
  const bandPosBack = useTransform(backLightX, [0, 100], [16, 84]);

  const frontSheenBg = useMotionTemplate`radial-gradient(460px circle at ${frontLightX}% ${frontLightY}%, rgba(255, 255, 255, var(--specular-alpha, 0.36)), transparent 58%), linear-gradient(115deg, transparent calc(${bandPosFront}% - 18%), rgba(255, 255, 255, var(--band-alpha, 0.18)) ${bandPosFront}%, transparent calc(${bandPosFront}% + 18%))`;

  const backSheenBg = useMotionTemplate`radial-gradient(460px circle at ${backLightX}% ${backLightY}%, rgba(255, 255, 255, var(--specular-alpha, 0.36)), transparent 58%), linear-gradient(115deg, transparent calc(${bandPosBack}% - 18%), rgba(255, 255, 255, var(--band-alpha, 0.18)) ${bandPosBack}%, transparent calc(${bandPosBack}% + 18%))`;

  const frontEdgeBg = useMotionTemplate`radial-gradient(280px circle at ${frontLightX}% ${frontLightY}%, rgba(255, 255, 255, var(--edge-alpha, 0.65)), transparent 65%)`;
  const backEdgeBg = useMotionTemplate`radial-gradient(280px circle at ${backLightX}% ${backLightY}%, rgba(255, 255, 255, var(--edge-alpha, 0.65)), transparent 65%)`;

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(timer);
  }, [copied]);

  useEffect(() => {
    if (!savedFeedback) return;
    const timer = setTimeout(() => setSavedFeedback(false), 2400);
    return () => clearTimeout(timer);
  }, [savedFeedback]);

  useEffect(() => {
    if (!exportFeedback) return;
    const timer = setTimeout(() => setExportFeedback(null), 3200);
    return () => clearTimeout(timer);
  }, [exportFeedback]);

  useEffect(() => {
    if (!exportMenuOpen) return;

    const handlePointerDown = (event: globalThis.PointerEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(event.target as Node)
      ) {
        setExportMenuOpen(false);
      }
    };

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setExportMenuOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [exportMenuOpen]);

  const resetRestOrientation = useCallback(() => {
    rawRotateX.set(0);
    rawRotateY.set(0);
    rawLightX.set(35);
    rawLightY.set(28);
  }, [rawLightX, rawLightY, rawRotateX, rawRotateY]);

  // Ensure card rests neutral whenever scrolled off-screen or reduced motion turns on
  useEffect(() => {
    if (!isInViewActive || prefersReducedMotion) {
      resetRestOrientation();
      dragSessionRef.current = null;
      isDraggingRef.current = false;
      isSettlingRef.current = false;
    }
  }, [isInViewActive, prefersReducedMotion, resetRestOrientation]);

  // Synchronize external flips (Flip button, keyboard, voice assistant) onto manual rotation layer
  useEffect(() => {
    if (skipNextCardSideSyncRef.current) {
      skipNextCardSideSyncRef.current = false;
      return;
    }

    yAnimRef.current?.stop();
    xAnimRef.current?.stop();

    const targetParity = isFlipped ? 1 : 0;
    const currentY = dragRotateY.get();
    let nearestStep = Math.round(currentY / 180);
    if (((nearestStep % 2) + 2) % 2 !== targetParity) {
      nearestStep += isFlipped ? 1 : -1;
    }
    const targetY = nearestStep * 180;

    if (prefersReducedMotion) {
      dragRotateY.set(isFlipped ? 180 : 0);
      dragRotateX.set(0);
      return;
    }

    isSettlingRef.current = true;
    const yCtrl = animate(dragRotateY, targetY, {
      type: "spring",
      stiffness: 210,
      damping: 26,
      mass: 0.85,
    });
    const xCtrl = animate(dragRotateX, 0, {
      type: "spring",
      stiffness: 220,
      damping: 24,
      mass: 0.7,
    });
    yAnimRef.current = yCtrl;
    xAnimRef.current = xCtrl;

    Promise.all([yCtrl.finished, xCtrl.finished]).then(() => {
      if (!isDraggingRef.current) {
        isSettlingRef.current = false;
        const canonical = isFlipped ? 180 : 0;
        if (dragRotateY.get() !== canonical) {
          dragRotateY.set(canonical);
        }
      }
    });
  }, [dragRotateX, dragRotateY, isFlipped, prefersReducedMotion]);

  const handleHoverPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (
      prefersReducedMotion ||
      !isInViewActive ||
      event.pointerType === "touch" ||
      isDraggingRef.current ||
      isSettlingRef.current
    ) {
      return;
    }
    const rect = cardWrapperRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;

    const px = clamp(0, 1, (event.clientX - rect.left) / rect.width);
    const py = clamp(0, 1, (event.clientY - rect.top) / rect.height);
    const nx = px - 0.5;
    const ny = py - 0.5;

    rawRotateX.set(-ny * MAX_TILT_X_DEG * 2);
    rawRotateY.set(nx * MAX_TILT_Y_DEG * 2);
    rawLightX.set(px * 100);
    rawLightY.set(py * 100);
  };

  const handleHoverPointerLeave = () => {
    if (isDraggingRef.current) return;
    resetRestOrientation();
  };

  const handleDragPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    const target = event.target as HTMLElement | null;
    if (target?.closest("a, button")) return;

    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    yAnimRef.current?.stop();
    xAnimRef.current?.stop();
    isSettlingRef.current = false;

    dragSessionRef.current = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      startX: event.clientX,
      startY: event.clientY,
      startRotY: dragRotateY.get(),
      startRotX: dragRotateX.get(),
      lastRotY: dragRotateY.get(),
      lastTime: performance.now(),
      velY: 0,
      width: Math.max(240, rect.width),
      height: Math.max(160, rect.height),
      mode: "pending",
    };
  };

  const handleDragPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== event.pointerId) return;

    const dx = event.clientX - session.startX;
    const dy = event.clientY - session.startY;

    if (session.mode === "pending") {
      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);

      if (session.pointerType === "touch") {
        // Yield immediately to vertical scrolling if vertical motion initiates first
        if (absDy > 9 && absDy >= absDx) {
          dragSessionRef.current = null;
          return;
        }
        if (absDx <= 8 || absDx <= absDy * 1.18) {
          return;
        }
      } else if (Math.hypot(dx, dy) <= 4) {
        return;
      }

      session.mode = "drag";
      isDraggingRef.current = true;
      suppressNextClickRef.current = true;
      suppressClickUntilRef.current = performance.now() + 5000;
      setIsDraggingUi(true);

      // Suspend subtle hover tilt so manual rotation has sole control
      rawRotateX.set(0);
      rawRotateY.set(0);

      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
    }

    const nextRotY =
      session.startRotY + (dx / session.width) * DRAG_FULL_ROTATE_Y_DEG;
    const nextRotX = clamp(
      -MAX_DRAG_TILT_X_DEG,
      MAX_DRAG_TILT_X_DEG,
      session.startRotX - (dy / session.height) * DRAG_FULL_ROTATE_X_DEG
    );

    const now = performance.now();
    const dt = now - session.lastTime;
    if (dt >= 4 && dt < 100) {
      const instVel = clamp(
        -900,
        900,
        ((nextRotY - session.lastRotY) / dt) * 1000
      );
      session.velY = session.velY * 0.45 + instVel * 0.55;
    }

    session.lastRotY = nextRotY;
    session.lastTime = now;

    dragRotateY.set(nextRotY);
    dragRotateX.set(nextRotX);
  };

  const finishCardDrag = (event: PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== event.pointerId) return;

    dragSessionRef.current = null;
    try {
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Safe no-op if pointer capture was already released
    }

    if (session.mode !== "drag") {
      return;
    }

    isDraggingRef.current = false;
    isSettlingRef.current = true;
    setIsDraggingUi(false);
    suppressNextClickRef.current = true;
    suppressClickUntilRef.current = performance.now() + 240;

    const now = performance.now();
    const releaseVel =
      cancelled || now - session.lastTime > 90
        ? 0
        : clamp(-560, 560, session.velY);

    const currentY = dragRotateY.get();
    const projectedY = currentY + clamp(-34, 34, releaseVel * 0.08);
    const targetStep = Math.round(projectedY / 180);
    const targetY = targetStep * 180;
    const nextSide = ((targetStep % 2) + 2) % 2 === 1 ? "back" : "front";

    if (nextSide !== cardSide) {
      skipNextCardSideSyncRef.current = true;
      setCardSide(nextSide);
    }

    const yCtrl = animate(dragRotateY, targetY, {
      type: "spring",
      stiffness: 210,
      damping: 24,
      mass: 0.8,
      velocity: releaseVel,
    });
    const xCtrl = animate(dragRotateX, 0, {
      type: "spring",
      stiffness: 220,
      damping: 24,
      mass: 0.7,
    });
    yAnimRef.current = yCtrl;
    xAnimRef.current = xCtrl;

    Promise.all([yCtrl.finished, xCtrl.finished]).then(() => {
      if (!isDraggingRef.current) {
        isSettlingRef.current = false;
        const canonical = nextSide === "back" ? 180 : 0;
        if (dragRotateY.get() !== canonical) {
          dragRotateY.set(canonical);
        }
      }
    });
  };

  const handleSurfaceClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    if (
      suppressNextClickRef.current &&
      performance.now() <= suppressClickUntilRef.current
    ) {
      suppressNextClickRef.current = false;
      event.preventDefault();
      event.stopPropagation();
    } else {
      suppressNextClickRef.current = false;
    }
  };

  const handleSurfaceClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    if (target?.closest("a, button")) return;
    flipCard();
  };

  const handleCardRegionKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    if (target && target !== event.currentTarget && target.closest("a, button")) {
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      flipCard();
    } else if (event.key === "ArrowRight" && !isFlipped) {
      event.preventDefault();
      setCardSide("back");
    } else if (event.key === "ArrowLeft" && isFlipped) {
      event.preventDefault();
      setCardSide("front");
    }
  };

  const handleCopyEmail = async (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(EMAIL_ADDRESS);
        setCopied(true);
        return;
      }
      const textarea = document.createElement("textarea");
      textarea.value = EMAIL_ADDRESS;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(ok);
    } catch {
      setCopied(false);
    }
  };

  const handleSaveContact = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    downloadVCardFile("Musthaba-Contact.vcf");
    setSavedFeedback(true);
  };

  const handleCardExport = async () => {
    if (isExporting) return;
    setExportError(null);

    if (exportFormat === "vcf") {
      downloadVCardFile("Musthaba-Contact.vcf");
      setSavedFeedback(true);
      setExportFeedback("Musthaba-Contact.vcf");
      return;
    }

    setIsExporting(true);
    try {
      const targetTheme: ResolvedCardTheme =
        exportTheme === "current"
          ? resolvedTheme === "dark"
            ? "black"
            : "silver"
          : exportTheme;

      const { exportContactCardPng, exportContactCardPdf } = await import(
        "@/lib/contact-card-export"
      );

      const savedFile =
        exportFormat === "png"
          ? await exportContactCardPng({ face: exportFace, theme: targetTheme })
          : await exportContactCardPdf({ face: exportFace, theme: targetTheme });

      setExportFeedback(savedFile);
    } catch {
      setExportError("Could not generate card export in this browser.");
    } finally {
      setIsExporting(false);
    }
  };

  const stopProp = (event: MouseEvent<HTMLElement>) => {
    event.stopPropagation();
  };

  return (
    <section
      id="contact"
      ref={sectionRef}
      data-nav-target="true"
      aria-labelledby="contact-heading"
      className="section-pad-y px-4 sm:px-6 relative z-10 flex flex-col items-center justify-center"
    >
      <div className="w-full max-w-4xl mx-auto flex flex-col items-center">
        {/* Section Heading */}
        <div className="text-center mb-4 sm:mb-5">
          <h2
            id="contact-heading"
            className="text-[clamp(2rem,4.5vw,3.4rem)] font-bold tracking-tight heading-primary leading-[1.08]"
          >
            Let&apos;s Connect
          </h2>
        </div>

        {/* 3D Perspective Stage (generous clearance for tilt & 180deg flip without clipping) */}
        <div
          id="contact-card-stage"
          className="w-full flex items-center justify-center py-2 sm:py-3"
          style={{ perspective: "1200px" }}
        >
          <motion.div
            ref={cardWrapperRef}
            onPointerMove={handleHoverPointerMove}
            onPointerLeave={handleHoverPointerLeave}
            style={{
              rotateX: prefersReducedMotion ? 0 : hoverRotateX,
              rotateY: prefersReducedMotion ? 0 : hoverRotateY,
              transformStyle: "preserve-3d",
            }}
            className="w-full max-w-[560px]"
          >
            <motion.div
              ref={cardSurfaceRef}
              id="developer-card-surface"
              role="region"
              aria-label={`Interactive developer business card, currently showing ${
                isFlipped ? "back" : "front"
              } side. Grab and drag horizontally to rotate, or press Enter to flip.`}
              tabIndex={0}
              draggable={false}
              onDragStart={(e) => e.preventDefault()}
              onPointerDown={handleDragPointerDown}
              onPointerMove={handleDragPointerMove}
              onPointerUp={(e) => finishCardDrag(e, false)}
              onPointerCancel={(e) => finishCardDrag(e, true)}
              onClickCapture={handleSurfaceClickCapture}
              onClick={handleSurfaceClick}
              onKeyDown={handleCardRegionKeyDown}
              style={{
                rotateX: prefersReducedMotion ? 0 : dragRotateX,
                rotateY: prefersReducedMotion ? (isFlipped ? 180 : 0) : dragRotateY,
                transformStyle: "preserve-3d",
                touchAction: "pan-y",
              }}
              className={`relative w-full min-h-[280px] sm:min-h-0 sm:aspect-[1.586/1] rounded-[22px] sm:rounded-[26px] ${
                prefersReducedMotion
                  ? "cursor-pointer"
                  : isDraggingUi && isInViewActive
                  ? "cursor-grabbing"
                  : "cursor-grab"
              } outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-900 dark:focus-visible:outline-white select-none`}
            >
              {/* Machined Titanium Core Edge Layers for Physical Thickness */}
              <div
                aria-hidden="true"
                className="titanium-card-core pointer-events-none absolute inset-0 rounded-[22px] sm:rounded-[26px]"
                style={{ transform: "translateZ(-1px)" }}
              />
              <div
                aria-hidden="true"
                className="titanium-card-core pointer-events-none absolute inset-0 rounded-[22px] sm:rounded-[26px]"
                style={{ transform: "translateZ(0px)" }}
              />
              <div
                aria-hidden="true"
                className="titanium-card-core pointer-events-none absolute inset-0 rounded-[22px] sm:rounded-[26px]"
                style={{ transform: "translateZ(1px)" }}
              />

              {/* ================= FRONT SIDE ================= */}
              <div
                inert={isFlipped}
                aria-hidden={isFlipped}
                className="titanium-card-face absolute inset-0 rounded-[22px] sm:rounded-[26px] overflow-hidden p-5 sm:p-7 flex flex-col justify-between"
                style={{
                  backfaceVisibility: "hidden",
                  WebkitBackfaceVisibility: "hidden",
                  transform: "translateZ(2px)",
                  pointerEvents: isFlipped ? "none" : "auto",
                }}
              >
                {/* Brushed Grain + Dynamic Specular Reflections */}
                <div
                  aria-hidden="true"
                  className="titanium-grain pointer-events-none absolute inset-0"
                />
                {!prefersReducedMotion && (
                  <>
                    <motion.div
                      aria-hidden="true"
                      style={{ backgroundImage: frontSheenBg }}
                      className="pointer-events-none absolute inset-0"
                    />
                    <motion.div
                      aria-hidden="true"
                      style={{ backgroundImage: frontEdgeBg }}
                      className="titanium-edge-sheen pointer-events-none absolute inset-0 rounded-[22px] sm:rounded-[26px]"
                    />
                  </>
                )}

                {/* Top Row: MS Monogram + Availability + Orb Brand Mark */}
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    <div
                      className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg border border-black/15 dark:border-white/20 bg-black/[0.04] dark:bg-white/[0.05] font-mono text-xs sm:text-sm font-bold tracking-[0.2em] titanium-engraved"
                      aria-label="Personal monogram M S"
                    >
                      MS
                    </div>

                    <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-700 dark:text-neutral-300 titanium-engraved">
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Available for Opportunities</span>
                    </span>
                  </div>

                  <OrbBrandMark />
                </div>

                {/* Middle Row: Engraved Metallic Code Chip + Primary Identity */}
                <div className="relative z-10 my-auto py-2 sm:py-3 flex flex-col gap-3 sm:gap-3.5">
                  <div className="flex items-center justify-between">
                    <EngravedCodeChip />
                    <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-neutral-500 dark:text-neutral-400 titanium-engraved">
                      Dev · ID
                    </span>
                  </div>

                  <div>
                    <h3 className="text-xl sm:text-[1.65rem] font-bold tracking-tight leading-tight titanium-engraved text-neutral-950 dark:text-white">
                      Mohamed Musthaba S M
                    </h3>
                    <p className="mt-1 text-xs sm:text-sm font-semibold tracking-wide text-neutral-800 dark:text-neutral-200 titanium-engraved">
                      Software Developer
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] sm:text-xs text-neutral-600 dark:text-neutral-400 titanium-engraved">
                      B.Tech Information Technology · 2026
                    </p>
                  </div>
                </div>

                {/* Bottom Row: Copyable Email + Clickable Domain */}
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-black/10 dark:border-white/12">
                  <button
                    id="contact-email"
                    data-nav-target="true"
                    type="button"
                    onClick={handleCopyEmail}
                    aria-label={
                      copied
                        ? "Email address copied to clipboard"
                        : `Copy email address ${EMAIL_ADDRESS}`
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 -ml-2.5 rounded-lg font-mono text-[11px] sm:text-xs font-medium text-neutral-900 dark:text-neutral-100 hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white titanium-engraved"
                  >
                    <MdEmail className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden="true" />
                    <span className="break-all">{EMAIL_ADDRESS}</span>
                    {copied ? (
                      <span className="inline-flex items-center gap-1 ml-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                        <FiCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copied</span>
                      </span>
                    ) : (
                      <FiCopy className="w-3 h-3 ml-0.5 opacity-60 shrink-0" aria-hidden="true" />
                    )}
                  </button>

                  <a
                    href={PORTFOLIO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={stopProp}
                    aria-label="Open portfolio website musthaba.tech"
                    className="inline-flex items-center gap-1 px-2 py-1 -mr-2 rounded-lg font-mono text-[11px] sm:text-xs font-semibold tracking-wider text-neutral-800 dark:text-neutral-200 hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white titanium-engraved"
                  >
                    <span>musthaba.tech</span>
                    <FiExternalLink className="w-3 h-3 opacity-70" aria-hidden="true" />
                  </a>
                </div>
              </div>

              {/* ================= BACK SIDE ================= */}
              <div
                inert={!isFlipped}
                aria-hidden={!isFlipped}
                className="titanium-card-face absolute inset-0 rounded-[22px] sm:rounded-[26px] overflow-hidden p-4 sm:p-6 flex flex-col justify-between"
                style={{
                  backfaceVisibility: "hidden",
                  WebkitBackfaceVisibility: "hidden",
                  transform: "rotateY(180deg) translateZ(2px)",
                  pointerEvents: isFlipped ? "auto" : "none",
                }}
              >
                {/* Brushed Grain + Mirrored Dynamic Specular Reflections */}
                <div
                  aria-hidden="true"
                  className="titanium-grain pointer-events-none absolute inset-0"
                />
                {!prefersReducedMotion && (
                  <>
                    <motion.div
                      aria-hidden="true"
                      style={{ backgroundImage: backSheenBg }}
                      className="pointer-events-none absolute inset-0"
                    />
                    <motion.div
                      aria-hidden="true"
                      style={{ backgroundImage: backEdgeBg }}
                      className="titanium-edge-sheen pointer-events-none absolute inset-0 rounded-[22px] sm:rounded-[26px]"
                    />
                  </>
                )}

                {/* Machined Header Strip with ZERO TO INFINITY */}
                <div className="relative z-10 -mx-4 sm:-mx-6 px-4 sm:px-6 py-2 bg-black/[0.07] dark:bg-black/45 border-y border-black/10 dark:border-white/10 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] sm:text-[11px] font-semibold tracking-[0.26em] uppercase text-neutral-800 dark:text-neutral-200 titanium-engraved">
                    ZERO TO INFINITY
                  </span>
                  <span className="font-mono text-[10px] tracking-[0.18em] uppercase text-neutral-500 dark:text-neutral-400">
                    MS · 2026
                  </span>
                </div>

                {/* Main Back Body: Etched Callout + Tactile Actions + Real Scannable QR */}
                <div className="relative z-10 my-auto py-2 sm:py-3 grid grid-cols-[minmax(0,1fr)_auto] gap-3 sm:gap-5 items-center">
                  <div className="flex flex-col gap-2.5 min-w-0">
                    <p className="font-mono text-[11px] sm:text-xs font-bold tracking-[0.16em] uppercase text-neutral-900 dark:text-white titanium-engraved leading-snug">
                      LET&apos;S BUILD SOMETHING TOGETHER.
                    </p>

                    <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                      <a
                        id="contact-github"
                        data-nav-target="true"
                        href={GITHUB_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={stopProp}
                        aria-label="Visit GitHub profile (@MusthabaSM)"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-lg border border-black/14 dark:border-white/16 bg-black/[0.04] dark:bg-white/[0.05] hover:bg-black/[0.09] dark:hover:bg-white/[0.12] text-[11px] sm:text-xs font-medium text-neutral-900 dark:text-neutral-100 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
                      >
                        <FaGithub className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">GitHub</span>
                      </a>

                      <a
                        id="contact-linkedin"
                        data-nav-target="true"
                        href={LINKEDIN_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={stopProp}
                        aria-label="Visit LinkedIn profile (Mohamed Musthaba)"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-lg border border-black/14 dark:border-white/16 bg-black/[0.04] dark:bg-white/[0.05] hover:bg-black/[0.09] dark:hover:bg-white/[0.12] text-[11px] sm:text-xs font-medium text-neutral-900 dark:text-neutral-100 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
                      >
                        <FaLinkedinIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">LinkedIn</span>
                      </a>

                      <a
                        href={`mailto:${EMAIL_ADDRESS}`}
                        onClick={stopProp}
                        aria-label={`Send email to ${EMAIL_ADDRESS}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-lg border border-black/14 dark:border-white/16 bg-black/[0.04] dark:bg-white/[0.05] hover:bg-black/[0.09] dark:hover:bg-white/[0.12] text-[11px] sm:text-xs font-medium text-neutral-900 dark:text-neutral-100 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
                      >
                        <MdEmail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">Send Email</span>
                      </a>

                      <a
                        href={RESUME_PATH}
                        download="Musthaba_Resume.pdf"
                        onClick={stopProp}
                        aria-label="Download Mohamed Musthaba S M Resume PDF"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-lg border border-black/14 dark:border-white/16 bg-black/[0.04] dark:bg-white/[0.05] hover:bg-black/[0.09] dark:hover:bg-white/[0.12] text-[11px] sm:text-xs font-medium text-neutral-900 dark:text-neutral-100 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
                      >
                        <FiFileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">Resume</span>
                      </a>

                      <button
                        type="button"
                        onClick={handleSaveContact}
                        aria-label="Save contact vCard file (.vcf)"
                        className="col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 text-[11px] sm:text-xs font-semibold transition-opacity focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
                      >
                        {savedFeedback ? (
                          <>
                            <FiDownload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>vCard Saved</span>
                          </>
                        ) : (
                          <>
                            <FiUserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Save Contact (.vcf)</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Crisp High-Contrast QR Code Module */}
                  <div className="flex flex-col items-center gap-1.5 shrink-0">
                    <div className="bg-white p-2 sm:p-2.5 rounded-xl border border-black/15 shadow-inner">
                      <svg
                        viewBox={`0 0 ${qr.size} ${qr.size}`}
                        className="w-[74px] h-[74px] sm:w-[96px] sm:h-[96px] block"
                        shapeRendering="crispEdges"
                        role="img"
                        aria-label="QR code linking to https://musthaba.tech"
                      >
                        <rect width={qr.size} height={qr.size} fill="#ffffff" />
                        <path d={qr.pathData} fill="#0a0a0a" />
                      </svg>
                    </div>
                    <span className="font-mono text-[9px] sm:text-[10px] tracking-wider text-neutral-600 dark:text-neutral-400 titanium-engraved">
                      Scan · musthaba.tech
                    </span>
                  </div>
                </div>

                {/* Subtle Back Footer */}
                <div className="relative z-10 flex items-center justify-between gap-2 text-[10px] font-mono text-neutral-500 dark:text-neutral-400">
                  <span className="truncate">{EMAIL_ADDRESS}</span>
                  <span>@MusthabaSM</span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </div>

        {/* Centered Get My Card Collection Control */}
        <div className="mt-4 sm:mt-5 flex flex-col items-center w-full">
          <div ref={exportMenuRef} className="relative flex flex-col items-center w-full max-w-[360px]">
            <button
              type="button"
              onClick={() => {
                setExportError(null);
                setExportMenuOpen((prev) => !prev);
              }}
              aria-expanded={exportMenuOpen}
              aria-controls="contact-card-export-menu"
              className="inline-flex items-center justify-center gap-2.5 px-6 py-2.5 min-h-[44px] rounded-full text-sm font-semibold tracking-tight bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 border border-black/10 dark:border-white/15 shadow-sm hover:opacity-90 active:scale-[0.985] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
            >
              <FiCreditCard className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Get My Card</span>
            </button>

            <AnimatePresence>
              {exportMenuOpen && (
                <motion.div
                  id="contact-card-export-menu"
                  role="dialog"
                  aria-label="Export developer business card"
                  initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.98 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="mt-3 w-full rounded-2xl border border-black/12 dark:border-white/14 bg-white/95 dark:bg-[#121316]/95 backdrop-blur-xl p-4 shadow-[0_20px_50px_-14px_rgba(15,23,42,0.24)] dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85)] text-left"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500 dark:text-neutral-400">
                      Format
                    </span>
                    <button
                      type="button"
                      onClick={() => setExportMenuOpen(false)}
                      aria-label="Close card export menu"
                      className="p-1 -mr-1 rounded-lg text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                    >
                      <FiX className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Format Selector */}
                  <div className="space-y-1.5" role="radiogroup" aria-label="Export format">
                    {[
                      {
                        id: "png" as const,
                        label: "PNG Image",
                        hint: "2400px studio card",
                        icon: FiImage,
                      },
                      {
                        id: "pdf" as const,
                        label: "PDF Document",
                        hint: "Printable A4 · clickable links",
                        icon: FiFileText,
                      },
                      {
                        id: "vcf" as const,
                        label: "Digital Contact",
                        hint: ".vcf address card",
                        icon: FiUserPlus,
                      },
                    ].map((option) => {
                      const Icon = option.icon;
                      const selected = exportFormat === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setExportFormat(option.id)}
                          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl border text-left transition-colors ${
                            selected
                              ? "border-neutral-900 bg-neutral-900/[0.06] dark:border-white/70 dark:bg-white/[0.09] text-neutral-950 dark:text-white"
                              : "border-black/10 dark:border-white/10 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] text-neutral-700 dark:text-neutral-300"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon className="w-4 h-4 shrink-0 opacity-85" aria-hidden="true" />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold leading-tight">{option.label}</div>
                              <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                                {option.hint}
                              </div>
                            </div>
                          </div>
                          {selected && <FiCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>

                  {/* Side & Appearance Options (PNG and PDF only) */}
                  {exportFormat !== "vcf" && (
                    <div className="mt-3 pt-3 border-t border-black/10 dark:border-white/10 space-y-2.5">
                      <div>
                        <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500 dark:text-neutral-400 mb-1.5">
                          Sides
                        </span>
                        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05]">
                          {[
                            { id: "front" as const, label: "Front Side" },
                            { id: "back" as const, label: "Back Side" },
                            { id: "both" as const, label: "Both Sides" },
                          ].map((side) => {
                            const active = exportFace === side.id;
                            return (
                              <button
                                key={side.id}
                                type="button"
                                onClick={() => setExportFace(side.id)}
                                className={`px-2 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                                  active
                                    ? "bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs"
                                    : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
                                }`}
                              >
                                {side.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500 dark:text-neutral-400 mb-1.5">
                          Appearance
                        </span>
                        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05]">
                          {[
                            { id: "current" as const, label: "Current Theme" },
                            { id: "silver" as const, label: "Silver Titanium" },
                            { id: "black" as const, label: "Black Titanium" },
                          ].map((appearance) => {
                            const active = exportTheme === appearance.id;
                            return (
                              <button
                                key={appearance.id}
                                type="button"
                                onClick={() => setExportTheme(appearance.id)}
                                className={`px-1.5 py-1.5 rounded-lg text-[10.5px] font-medium leading-tight transition-colors ${
                                  active
                                    ? "bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs"
                                    : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
                                }`}
                              >
                                {appearance.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Contextual Action Button */}
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={handleCardExport}
                    className="mt-3.5 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] rounded-xl text-xs sm:text-sm font-semibold bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 disabled:opacity-60 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
                  >
                    <FiDownload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {isExporting
                        ? "Preparing..."
                        : exportFormat === "png"
                        ? "Get PNG"
                        : exportFormat === "pdf"
                        ? "Get PDF"
                        : "Save Contact"}
                    </span>
                  </button>

                  {exportFeedback && (
                    <p className="mt-2 text-center font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                      Saved {exportFeedback}
                    </p>
                  )}

                  {exportError && (
                    <p className="mt-2 text-center font-mono text-[11px] text-red-600 dark:text-red-400">
                      {exportError}
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <span className="sr-only" aria-live="polite">
            {copied
              ? `Copied ${EMAIL_ADDRESS} to clipboard.`
              : exportFeedback
              ? `Downloaded ${exportFeedback}.`
              : savedFeedback
              ? "Downloaded contact vCard Musthaba-Contact.vcf."
              : `Developer card showing ${isFlipped ? "back side with links and QR code" : "front side with primary contact details"}.`}
          </span>
        </div>

        {/* Screen-Reader Accessible Complete Contact Directory */}
        <div className="sr-only">
          <h3>Mohamed Musthaba S M — Contact Details</h3>
          <p>Software Developer · B.Tech Information Technology · 2026</p>
          <ul>
            <li>
              <a href={`mailto:${EMAIL_ADDRESS}`}>Email: {EMAIL_ADDRESS}</a>
            </li>
            <li>
              <a href={PORTFOLIO_URL}>Portfolio: musthaba.tech</a>
            </li>
            <li>
              <a href={GITHUB_URL}>GitHub: github.com/MusthabaSM</a>
            </li>
            <li>
              <a href={LINKEDIN_URL}>LinkedIn: linkedin.com/in/mohamed-musthaba</a>
            </li>
            <li>
              <a href={RESUME_PATH} download="Musthaba_Resume.pdf">
                Download Resume PDF
              </a>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
