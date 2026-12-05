"use client";

import { useEffect, useState, useSyncExternalStore, RefObject } from "react";

const visibilityListeners = new Set<() => void>();

function handleGlobalVisibilityChange() {
  visibilityListeners.forEach((listener) => listener());
}

function subscribeVisibility(callback: () => void) {
  if (visibilityListeners.size === 0 && typeof document !== "undefined") {
    document.addEventListener("visibilitychange", handleGlobalVisibilityChange);
  }
  visibilityListeners.add(callback);

  return () => {
    visibilityListeners.delete(callback);
    if (visibilityListeners.size === 0 && typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", handleGlobalVisibilityChange);
    }
  };
}

function getVisibilitySnapshot(): boolean {
  return document.visibilityState === "visible";
}

function getVisibilityServerSnapshot(): boolean {
  return true;
}

/**
 * Tracks whether the browser tab is currently visible via a shared singleton listener.
 */
export function useDocumentVisible(): boolean {
  return useSyncExternalStore(
    subscribeVisibility,
    getVisibilitySnapshot,
    getVisibilityServerSnapshot
  );
}

/**
 * Tracks whether a referenced element is intersecting the viewport while the tab is active.
 */
export function useInViewActive(ref: RefObject<HTMLElement | null>, threshold = 0.15): boolean {
  const [inView, setInView] = useState(false);
  const docVisible = useDocumentVisible();

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        const next = entry.isIntersecting;
        setInView((prev) => (prev === next ? prev : next));
      },
      { threshold }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, threshold]);

  return inView && docVisible;
}
