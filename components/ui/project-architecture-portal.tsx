"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { getProjectArchitecture } from "@/data/project-architectures";
import { useProjectArchitecture } from "@/lib/project-architecture-context";

const ProjectArchitectureView = dynamic(
  () => import("@/components/ui/project-architecture"),
  {
    ssr: false,
    loading: () => (
      <div className="h-full w-full flex items-center justify-center bg-white dark:bg-[#0a0a0a] text-xs sm:text-sm text-neutral-600 dark:text-neutral-400">
        Loading system architecture explorer...
      </div>
    ),
  }
);

const emptySubscribe = () => () => {};

export default function ProjectArchitecturePortal() {
  const { openProjectId, closeArchitecture } = useProjectArchitecture();
  const prefersReducedMotion = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);

  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const architecture = openProjectId
    ? getProjectArchitecture(openProjectId) ?? null
    : null;
  const isOpen = Boolean(architecture);

  // Lock background scroll cleanly without altering window.scrollY or shifting layout,
  // and mark underlying portfolio landmarks inert while keeping CursorOrb interactive.
  useEffect(() => {
    if (!isOpen) return;

    const savedScrollY = window.scrollY;
    const scrollbarWidth = Math.max(
      0,
      window.innerWidth - document.documentElement.clientWidth
    );

    const htmlStyle = document.documentElement.style;
    const bodyStyle = document.body.style;
    const prevHtmlOverflow = htmlStyle.overflow;
    const prevBodyOverflow = bodyStyle.overflow;
    const prevBodyOverscroll = bodyStyle.overscrollBehavior;
    const prevBodyPaddingRight = bodyStyle.paddingRight;

    htmlStyle.overflow = "hidden";
    bodyStyle.overflow = "hidden";
    bodyStyle.overscrollBehavior = "none";
    if (scrollbarWidth > 0) {
      bodyStyle.paddingRight = `${scrollbarWidth}px`;
    }

    const backgroundNodes = Array.from(
      document.querySelectorAll<HTMLElement>(
        "header, #main-content, footer"
      )
    );
    const savedNodeStates = backgroundNodes.map((el) => ({
      el,
      prevInert: el.inert,
      prevAriaHidden: el.getAttribute("aria-hidden"),
    }));

    for (const el of backgroundNodes) {
      el.inert = true;
      el.setAttribute("aria-hidden", "true");
    }

    // Move focus inside workspace unless the visitor is actively using the orb panel
    const activeEl = document.activeElement as HTMLElement | null;
    if (!activeEl?.closest(".cursor-orb-root")) {
      requestAnimationFrame(() => {
        dialogRef.current?.focus({ preventScroll: true });
      });
    }

    return () => {
      htmlStyle.overflow = prevHtmlOverflow;
      bodyStyle.overflow = prevBodyOverflow;
      bodyStyle.overscrollBehavior = prevBodyOverscroll;
      bodyStyle.paddingRight = prevBodyPaddingRight;

      for (const item of savedNodeStates) {
        item.el.inert = item.prevInert;
        if (item.prevAriaHidden === null) {
          item.el.removeAttribute("aria-hidden");
        } else {
          item.el.setAttribute("aria-hidden", item.prevAriaHidden);
        }
      }

      if (Math.abs(window.scrollY - savedScrollY) > 1) {
        window.scrollTo({ top: savedScrollY, behavior: "instant" });
      }
    };
  }, [isOpen]);

  // Escape closes the full-screen architecture explorer when assistant dialog isn't handling it
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (event.defaultPrevented) return;
      if (document.querySelector(".voice-assistant-panel")) return;
      closeArchitecture(true);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeArchitecture, isOpen]);

  if (!isClient) return null;

  return createPortal(
    <AnimatePresence>
      {architecture && (
        <motion.div
          key={architecture.projectId}
          ref={dialogRef}
          id={`architecture-panel-${architecture.projectId}`}
          role="dialog"
          aria-modal="true"
          aria-label={`${architecture.title} System Architecture Explorer`}
          tabIndex={-1}
          initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: prefersReducedMotion ? 0 : 14 }}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.24,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="fixed inset-0 w-full h-[100dvh] z-[70] bg-white dark:bg-[#0a0a0a] outline-none overflow-hidden"
        >
          <ProjectArchitectureView architecture={architecture} />
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
