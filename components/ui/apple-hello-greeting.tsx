"use client";

import { motion } from "framer-motion";

const WRITING_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Renders the greeting "Hey, I'm" using the Caveat handwriting typeface
 * revealed progressively from left to right via a directional clip mask.
 */
export default function AppleHelloGreeting({
  isRevealed,
  prefersReducedMotion,
}: {
  isRevealed: boolean;
  prefersReducedMotion: boolean;
}) {
  const show = prefersReducedMotion || isRevealed;

  return (
    <div className="mb-1.5 sm:mb-2 select-none">
      <motion.span
        initial={
          prefersReducedMotion
            ? { clipPath: "inset(-12% -6% -12% 0%)", opacity: 1 }
            : { clipPath: "inset(-12% 100% -12% 0%)", opacity: 0.2 }
        }
        animate={
          show
            ? { clipPath: "inset(-12% -6% -12% 0%)", opacity: 1 }
            : { clipPath: "inset(-12% 100% -12% 0%)", opacity: 0.2 }
        }
        transition={
          prefersReducedMotion || !show
            ? { duration: 0 }
            : {
                clipPath: { duration: 1.1, delay: 0, ease: WRITING_EASE },
                opacity: { duration: 0.28, delay: 0, ease: "easeOut" },
              }
        }
        style={{ fontFamily: "var(--font-caveat), cursive" }}
        className="inline-block text-[clamp(1.7rem,2.65vw,2.45rem)] font-medium leading-none tracking-[0.01em] text-neutral-950 dark:text-white pr-1"
      >
        Hey, I&apos;m
      </motion.span>
    </div>
  );
}
