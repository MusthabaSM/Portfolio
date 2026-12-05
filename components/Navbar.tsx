"use client";

import { useEffect, useState, useRef, useSyncExternalStore, type MouseEvent } from "react";
import { useTheme } from "next-themes";
import { FaGithub, FaLinkedinIn } from "react-icons/fa";
import { FiMenu, FiX } from "react-icons/fi";
import { LuMoon, LuSun } from "react-icons/lu";

const navItems = [
  { id: "projects", label: "Projects", href: "#projects" },
  { id: "skills", label: "Skills", href: "#skills" },
  { id: "journey", label: "Journey", href: "#journey" },
  { id: "contact", label: "Contact", href: "#contact" },
];

const OBSERVER_SECTION_IDS = [
  "hero",
  "projects",
  "skills",
  "journey",
  "contact",
] as const;

const emptySubscribe = () => () => {};

function useHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

export default function Navbar() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useHydrated();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [hasFocusInside, setHasFocusInside] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("");

  const lastScrollY = useRef(0);
  const scrollRafRef = useRef<number | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const wasMobileMenuOpen = useRef(false);

  // Scroll-direction visibility (RAF-coalesced; updates state only when visibility flips)
  useEffect(() => {
    lastScrollY.current = window.scrollY;

    const updateFromScroll = () => {
      scrollRafRef.current = null;
      const currentScrollY = window.scrollY;

      if (currentScrollY < 50 || currentScrollY < lastScrollY.current) {
        setIsVisible((prev) => (prev ? prev : true));
      } else if (currentScrollY > lastScrollY.current + 8) {
        setIsVisible((prev) => (prev ? false : prev));
        setIsMobileMenuOpen((prev) => (prev ? false : prev));
      }

      if (currentScrollY < 80) {
        setActiveSection((prev) => (prev === "" ? prev : ""));
      }

      lastScrollY.current = currentScrollY;
    };

    const handleScroll = () => {
      if (scrollRafRef.current !== null) return;
      scrollRafRef.current = requestAnimationFrame(updateFromScroll);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  const handleSectionNavClick = (
    event: MouseEvent<HTMLAnchorElement>,
    item: (typeof navItems)[number]
  ) => {
    event.preventDefault();
    setIsMobileMenuOpen(false);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(item.id)?.scrollIntoView({
      behavior: reducedMotion ? "instant" : "smooth",
      block: "start",
    });
    if (window.location.hash !== item.href) {
      window.history.pushState(null, "", item.href);
    }
  };

  // Active section tracking via single IntersectionObserver
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;

    const elements = OBSERVER_SECTION_IDS.map((id) =>
      document.getElementById(id)
    ).filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const nextId = entry.target.id === "hero" ? "" : entry.target.id;
            setActiveSection((prev) => (prev === nextId ? prev : nextId));
            break;
          }
        }
      },
      {
        rootMargin: "-25% 0px -50% 0px",
        threshold: 0,
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Escape key dismissal and focus restoration for mobile menu
  useEffect(() => {
    if (wasMobileMenuOpen.current && !isMobileMenuOpen) {
      menuButtonRef.current?.focus();
    }
    wasMobileMenuOpen.current = isMobileMenuOpen;

    if (!isMobileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMobileMenuOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileMenuOpen]);

  const shouldShow = isVisible || isMobileMenuOpen || hasFocusInside;

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  const renderThemeButton = () => {
    if (!mounted) {
      return (
        <span
          aria-hidden="true"
          className="w-9 h-9 rounded-full inline-block shrink-0"
        />
      );
    }

    const isDark = resolvedTheme === "dark";
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        className="w-9 h-9 rounded-full flex items-center justify-center text-black dark:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
      >
        {isDark ? (
          <LuSun size={22} strokeWidth={1.8} aria-hidden="true" />
        ) : (
          <LuMoon size={22} strokeWidth={1.8} aria-hidden="true" />
        )}
      </button>
    );
  };

  return (
    <header
      inert={!shouldShow}
      onFocusCapture={() => setHasFocusInside(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setHasFocusInside(false);
        }
      }}
      className={`fixed top-4 sm:top-6 left-1/2 -translate-x-1/2 z-50 w-full max-w-[860px] px-4 md:px-6 transition-[transform,opacity] duration-300 ease-in-out ${
        shouldShow
          ? "translate-y-0 opacity-100"
          : "-translate-y-28 opacity-0 pointer-events-none"
      }`}
    >
      <div className="bg-white/95 dark:bg-[#101010] rounded-full px-5 sm:px-6 py-2.5 mx-auto shadow-lg dark:shadow-[0_12px_32px_rgba(0,0,0,0.75)] border border-black/5 dark:border-[#262626] relative z-50">
        <div className="flex items-center justify-between gap-4">
          <a
            href="#hero"
            onClick={(event) => {
              event.preventDefault();
              setIsMobileMenuOpen(false);
              setActiveSection("");
              const reducedMotion = window.matchMedia(
                "(prefers-reduced-motion: reduce)"
              ).matches;
              const behavior = reducedMotion ? "instant" : "smooth";
              const irisHost = document.getElementById("top");
              if (irisHost?.dataset.enhanced === "true") {
                irisHost.dispatchEvent(
                  new CustomEvent("iris:reveal-hero", {
                    detail: { behavior, replay: true },
                  })
                );
              } else {
                document.getElementById("hero")?.scrollIntoView({
                  behavior,
                  block: "start",
                });
              }
              if (window.location.hash !== "#hero") {
                window.history.pushState(null, "", "#hero");
              }
            }}
            aria-label="Mohamed Musthaba S M — Return to landing section"
            className="font-bold text-sm md:text-base tracking-widest text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-white transition-colors rounded-md px-1 py-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:focus-visible:outline-white"
          >
            MUSTHABA
          </a>

          <nav
            aria-label="Main Navigation"
            className="hidden md:flex items-center gap-1 lg:gap-2 text-sm font-medium"
          >
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={(event) => handleSectionNavClick(event, item)}
                  aria-current={isActive ? "location" : undefined}
                  className={`px-3 py-1.5 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:focus-visible:outline-white ${
                    isActive
                      ? "bg-blue-50 dark:bg-[#1C1C1C] text-blue-700 dark:text-white font-semibold"
                      : "text-slate-600 dark:text-[#D4D4D4] hover:text-blue-600 dark:hover:text-white"
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center gap-2">
            <a
              href="https://github.com/MusthabaSM"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub Profile"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#171717] dark:text-[#E5E5E5] hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
            >
              <FaGithub size={22} aria-hidden="true" />
            </a>
            <a
              href="https://linkedin.com/in/mohamed-musthaba"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn Profile"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#171717] dark:text-[#E5E5E5] hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
            >
              <FaLinkedinIn size={22} aria-hidden="true" />
            </a>
            {renderThemeButton()}
          </div>

          {/* Mobile Toggle & Theme */}
          <div className="flex md:hidden items-center gap-2">
            {renderThemeButton()}
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              aria-label={
                isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"
              }
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-nav-menu"
              className="text-slate-700 dark:text-[#D4D4D4] hover:text-blue-600 dark:hover:text-white p-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:focus-visible:outline-white"
            >
              {isMobileMenuOpen ? (
                <FiX size={22} aria-hidden="true" />
              ) : (
                <FiMenu size={22} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {isMobileMenuOpen && (
        <nav
          id="mobile-nav-menu"
          aria-label="Mobile Navigation"
          className="absolute top-[115%] left-4 right-4 bg-white dark:bg-[#101010] rounded-3xl p-5 shadow-2xl dark:shadow-[0_20px_44px_rgba(0,0,0,0.85)] border border-black/5 dark:border-[#262626] flex flex-col gap-2 md:hidden"
        >
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                onClick={(event) => handleSectionNavClick(event, item)}
                aria-current={isActive ? "location" : undefined}
                className={`px-3 py-2.5 rounded-xl text-base font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:focus-visible:outline-white ${
                  isActive
                    ? "bg-blue-50 dark:bg-[#1C1C1C] text-blue-700 dark:text-white font-semibold"
                    : "text-slate-800 dark:text-[#D4D4D4] hover:text-blue-600 dark:hover:text-white"
                }`}
              >
                {item.label}
              </a>
            );
          })}

          <div className="h-px w-full bg-black/5 dark:bg-[#262626] my-1.5" />

          <div className="flex gap-2 items-center px-2 pt-1">
            <a
              href="https://github.com/MusthabaSM"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub Profile"
              className="w-11 h-11 rounded-full flex items-center justify-center text-[#171717] dark:text-[#E5E5E5] hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
            >
              <FaGithub size={22} aria-hidden="true" />
            </a>
            <a
              href="https://linkedin.com/in/mohamed-musthaba"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn Profile"
              className="w-11 h-11 rounded-full flex items-center justify-center text-[#171717] dark:text-[#E5E5E5] hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
            >
              <FaLinkedinIn size={22} aria-hidden="true" />
            </a>
          </div>
        </nav>
      )}
    </header>
  );
}
