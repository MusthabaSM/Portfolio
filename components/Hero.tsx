"use client";

import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "framer-motion";
import { FaGithub, FaLinkedinIn } from "react-icons/fa";
import { FiFileText } from "react-icons/fi";
import { Fragment, useSyncExternalStore, type CSSProperties } from "react";
import AppleHelloGreeting from "@/components/ui/apple-hello-greeting";
import { useIrisDiagnostics } from "@/lib/perf-diagnostics";

const HangingDeveloperCard = dynamic(
  () => import("@/components/ui/hanging-developer-card"),
  { ssr: false }
);

const REVEAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const IRIS_REVEAL_SCROLL_RATIO = 0.85;

const INTRO_PRIMARY =
  "I'm an Information Technology graduate with a curiosity for how things work and a passion for turning ideas into software.";
const INTRO_SECONDARY =
  "I enjoy experimenting with technology, solving real-world problems and building things from scratch. I'm currently seeking opportunities to contribute as a software developer and grow as an engineer.";

function subscribeToIrisReveal(callback: () => void) {
  if (typeof document === "undefined") {
    return () => {};
  }
  const irisHost = document.getElementById("top");
  if (!irisHost || typeof MutationObserver === "undefined") {
    return () => {};
  }
  const observer = new MutationObserver(() => callback());
  observer.observe(irisHost, {
    attributes: true,
    attributeFilter: [
      "data-revealed",
      "data-arrived",
      "data-enhanced",
      "data-card-revealed",
      "data-intro-revealed",
      "data-opening-hidden",
      "data-replay-seq",
    ],
  });
  return () => observer.disconnect();
}

function getHeroIrisStateSnapshot(): string {
  if (typeof document === "undefined") return "0000:0";
  const irisHost = document.getElementById("top");
  if (!irisHost) return "0000:0";
  const replaySeq = irisHost.dataset.replaySeq ?? "0";
  if (irisHost.dataset.enhanced === "false" || irisHost.dataset.arrived === "true") {
    return `1111:${replaySeq}`;
  }
  const revealed =
    irisHost.dataset.revealed === "true" ||
    window.scrollY > window.innerHeight * IRIS_REVEAL_SCROLL_RATIO;
  const cardRevealed = irisHost.dataset.cardRevealed === "true";
  const introRevealed = irisHost.dataset.introRevealed === "true";
  const openingHidden = irisHost.dataset.openingHidden === "true";
  return `${revealed ? "1" : "0"}${cardRevealed ? "1" : "0"}${introRevealed ? "1" : "0"}${openingHidden ? "1" : "0"}:${replaySeq}`;
}

function MaskedWord({
  word,
  direction,
  baseDelay = 0,
  charStagger = 0.036,
  duration = 0.44,
  isRevealed,
  prefersReducedMotion,
  className = "",
}: {
  word: string;
  direction: "up" | "down";
  baseDelay?: number;
  charStagger?: number;
  duration?: number;
  isRevealed: boolean;
  prefersReducedMotion: boolean;
  className?: string;
}) {
  const letters = Array.from(word);
  const initialY = direction === "up" ? "112%" : "-112%";

  return (
    <span className={`inline-flex items-baseline whitespace-nowrap ${className}`}>
      {letters.map((char, idx) => (
        <span
          key={`${word}-${idx}`}
          className="inline-block overflow-hidden align-top py-[0.04em]"
        >
          <motion.span
            initial={prefersReducedMotion ? { y: "0%" } : { y: initialY }}
            animate={
              prefersReducedMotion || isRevealed
                ? { y: "0%" }
                : { y: initialY }
            }
            transition={
              prefersReducedMotion || !isRevealed
                ? { duration: 0 }
                : {
                    duration,
                    delay: baseDelay + idx * charStagger,
                    ease: REVEAL_EASE,
                  }
            }
            className="inline-block"
          >
            {char}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

function WordsStagger({
  text,
  baseDelay,
  wordStagger = 0.014,
  duration = 0.3,
  isRevealed,
  prefersReducedMotion,
  className = "",
}: {
  text: string;
  baseDelay: number;
  wordStagger?: number;
  duration?: number;
  isRevealed: boolean;
  prefersReducedMotion: boolean;
  className?: string;
}) {
  if (prefersReducedMotion) {
    return <p className={className}>{text}</p>;
  }

  const words = text.split(" ");

  return (
    <p className={`${className} ${isRevealed ? "hero-words-revealed" : ""}`}>
      {words.map((word, idx) => (
        <Fragment key={`${idx}-${word}`}>
          <span
            className="hero-word"
            style={
              {
                "--word-delay": `${(baseDelay + idx * wordStagger).toFixed(3)}s`,
                "--word-duration": `${duration}s`,
              } as CSSProperties
            }
          >
            {word}
          </span>
          {idx < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </p>
  );
}

export default function Hero() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const { disableHeroAnimations } = useIrisDiagnostics();
  const irisState = useSyncExternalStore(
    subscribeToIrisReveal,
    getHeroIrisStateSnapshot,
    () => "0000:0"
  );

  const isIrisRevealed = irisState[0] === "1";
  const isCardRevealed = irisState[1] === "1";
  const isIntroRevealed = irisState[2] === "1";
  const isOpeningHidden = irisState[3] === "1";
  const replaySeq = irisState.slice(5) || "0";

  const skipHeroAnimations = prefersReducedMotion || disableHeroAnimations;
  const shouldShowContent = skipHeroAnimations || isIrisRevealed;
  const shouldAllowCardInteraction =
    prefersReducedMotion || (isCardRevealed && isOpeningHidden);
  const shouldAllowIntroInteraction = shouldShowContent && isIntroRevealed;

  return (
    <section
      id="hero"
      data-nav-target="true"
      className="relative flex flex-col justify-center min-h-svh pt-20 pb-12 sm:py-16 lg:py-12 px-6 sm:px-8 overflow-x-clip bg-transparent"
    >
      <div className="max-w-6xl mx-auto w-full relative z-10">
        {/* Two-Column Hero Composition (~60% Intro Left / ~40% Interactive ID Card Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.48fr_1fr] gap-8 lg:gap-10 items-center">
          {/* Left Column (~60%): Meta Strip + Greeting + Name + Bio + Actions */}
          <div
            key={skipHeroAnimations ? "reduced" : replaySeq}
            data-iris-intro="true"
            inert={!shouldAllowIntroInteraction}
            className="flex flex-col items-start min-w-0"
          >
            <motion.div
              initial={skipHeroAnimations ? false : { opacity: 0, y: 8 }}
              animate={
                shouldShowContent ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }
              }
              transition={
                skipHeroAnimations || !shouldShowContent
                  ? { duration: 0 }
                  : { duration: 0.36, delay: 0.05, ease: REVEAL_EASE }
              }
              className="mb-4 flex flex-wrap items-center gap-x-3.5 gap-y-1.5"
            >
              <span className="inline-flex items-center gap-2 font-mono text-[11px] sm:text-xs tracking-[0.14em] uppercase text-neutral-700 dark:text-neutral-300">
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-400 shrink-0"
                />
                <span>Available for new opportunities</span>
              </span>

              <span
                aria-hidden="true"
                className="w-px h-3 bg-neutral-300 dark:bg-neutral-700 shrink-0"
              />

              <span className="font-mono text-[11px] sm:text-xs tracking-[0.18em] uppercase text-blue-700 dark:text-blue-400 font-semibold">
                Software Developer
              </span>
            </motion.div>

            <h1 className="w-full relative z-10 select-none">
              <span className="sr-only">Hey, I&apos;m Mohamed Musthaba S M</span>

              <span
                aria-hidden="true"
                className="flex flex-col items-start text-neutral-950 dark:text-white"
              >
                {/* 0–1100ms: Progressive Caveat handwriting greeting aligned left above MOHAMED */}
                <AppleHelloGreeting
                  isRevealed={shouldShowContent}
                  prefersReducedMotion={skipHeroAnimations}
                />

                {/* 550–1550ms: MOHAMED sequential character reveal (80ms stagger) */}
                <span className="block text-left font-extrabold uppercase tracking-[-0.04em] leading-[0.92] text-[2.625rem] sm:text-6xl lg:text-[4.625rem] xl:text-[5rem]">
                  <MaskedWord
                    word="MOHAMED"
                    direction="up"
                    baseDelay={0.55}
                    charStagger={0.08}
                    duration={0.52}
                    isRevealed={shouldShowContent}
                    prefersReducedMotion={skipHeroAnimations}
                  />
                </span>

                {/* 850–1910ms MUSTHABA + 1490–1930ms S M initials (80ms stagger) */}
                <span className="mt-1 pl-3 sm:pl-4 flex items-baseline gap-2 sm:gap-3 font-extrabold uppercase tracking-[-0.04em] leading-[0.92] text-[2.125rem] sm:text-[3.25rem] lg:text-[4.125rem] xl:text-[4.45rem]">
                  <MaskedWord
                    word="MUSTHABA"
                    direction="down"
                    baseDelay={0.85}
                    charStagger={0.08}
                    duration={0.5}
                    isRevealed={shouldShowContent}
                    prefersReducedMotion={skipHeroAnimations}
                  />
                  <span className="text-[0.36em] font-bold tracking-[0.16em] text-blue-700 dark:text-blue-400 inline-flex gap-1.5 overflow-hidden py-0.5">
                    <motion.span
                      initial={
                        skipHeroAnimations ? { y: "0%" } : { y: "-115%" }
                      }
                      animate={
                        shouldShowContent ? { y: "0%" } : { y: "-115%" }
                      }
                      transition={
                        skipHeroAnimations || !shouldShowContent
                          ? { duration: 0 }
                          : { duration: 0.36, delay: 1.49, ease: REVEAL_EASE }
                      }
                      className="inline-block whitespace-nowrap"
                    >
                      S
                    </motion.span>
                    <motion.span
                      initial={
                        skipHeroAnimations ? { y: "0%" } : { y: "-115%" }
                      }
                      animate={
                        shouldShowContent ? { y: "0%" } : { y: "-115%" }
                      }
                      transition={
                        skipHeroAnimations || !shouldShowContent
                          ? { duration: 0 }
                          : { duration: 0.36, delay: 1.57, ease: REVEAL_EASE }
                      }
                      className="inline-block whitespace-nowrap"
                    >
                      M
                    </motion.span>
                  </span>
                </span>
              </span>
            </h1>

            {/* Personal Introduction */}
            <div
              id="about"
              data-nav-target="true"
              className="mt-3.5 sm:mt-4 scroll-mt-24 w-full rounded-2xl"
            >
              <div
                id="about-bio"
                data-nav-target="true"
                className="space-y-4 sm:space-y-[18px] text-left tracking-normal rounded-xl"
              >
                <WordsStagger
                  text={INTRO_PRIMARY}
                  baseDelay={1.15}
                  wordStagger={0.042}
                  duration={0.42}
                  isRevealed={shouldShowContent}
                  prefersReducedMotion={skipHeroAnimations}
                  className="max-w-[820px] text-[17px] sm:text-[18.5px] lg:text-[20px] font-medium leading-[1.6] tracking-normal text-neutral-900 dark:text-neutral-100"
                />
                <WordsStagger
                  text={INTRO_SECONDARY}
                  baseDelay={1.4}
                  wordStagger={0.04}
                  duration={0.38}
                  isRevealed={shouldShowContent}
                  prefersReducedMotion={skipHeroAnimations}
                  className="max-w-[640px] text-[15.5px] sm:text-[17px] lg:text-[18px] font-normal leading-[1.7] tracking-normal text-neutral-600 dark:text-neutral-400"
                />
              </div>
            </div>

            {/* 2250–2700ms Action Controls */}
            <motion.div
              initial={skipHeroAnimations ? false : { opacity: 0, y: 8 }}
              animate={
                shouldShowContent ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }
              }
              transition={
                skipHeroAnimations || !shouldShowContent
                  ? { duration: 0 }
                  : { duration: 0.45, delay: 2.25, ease: REVEAL_EASE }
              }
              className="mt-6 flex flex-nowrap items-center justify-start gap-3"
            >
              <a
                id="resume-download"
                data-nav-target="true"
                href="/Musthaba_Resume.pdf"
                download="Musthaba_Resume.pdf"
                aria-label="Download Mohamed Musthaba S M Resume (PDF)"
                className="inline-flex items-center justify-center gap-2 px-5 h-11 bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold rounded-full shadow-sm hover:scale-[1.02] transition-transform whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
              >
                <FiFileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Download CV</span>
              </a>

              <a
                href="https://github.com/MusthabaSM"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Visit Mohamed Musthaba GitHub Profile"
                className="w-11 h-11 shrink-0 bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 rounded-full hover:scale-105 transition-transform shadow-sm flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
              >
                <FaGithub size={19} aria-hidden="true" />
              </a>

              <a
                href="https://linkedin.com/in/mohamed-musthaba"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Visit Mohamed Musthaba LinkedIn Profile"
                className="w-11 h-11 shrink-0 bg-[#0A66C2] text-white rounded-full hover:scale-105 transition-transform shadow-sm flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
              >
                <FaLinkedinIn size={19} aria-hidden="true" />
              </a>
            </motion.div>
          </div>

          {/* Right Column (~40%): Physics-Driven Hanging Developer ID Card */}
          <div
            data-iris-card="true"
            className="flex w-full min-w-0 min-h-[390px] lg:min-h-[520px] items-start justify-center lg:self-start"
          >
            <HangingDeveloperCard
              frontImage="/id-card-photo.png"
              active={shouldAllowCardInteraction}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
