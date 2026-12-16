import type { Variants } from "framer-motion";

/** One easing curve for the whole site: quick start, long soft settle. */
export const ease = [0.22, 1, 0.36, 1] as const;

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.8, ease } },
};

export const stagger = (step = 0.09, delay = 0): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: step, delayChildren: delay } },
});

/** A line of display type rising out of a clipping mask. */
export const lineReveal: Variants = {
  hidden: { y: "112%" },
  show: { y: 0, transition: { duration: 1.1, ease } },
};

/** Hairline that draws in from the left. */
export const drawLine: Variants = {
  hidden: { scaleX: 0 },
  show: { scaleX: 1, transition: { duration: 0.9, ease } },
};

/** Small item sliding in from the left, for staggered lists. */
export const slideIn: Variants = {
  hidden: { opacity: 0, x: -10 },
  show: { opacity: 1, x: 0, transition: { duration: 0.55, ease } },
};

/** Shared scroll-reveal trigger. */
export const inView = { once: true, margin: "0px 0px -80px 0px" } as const;
