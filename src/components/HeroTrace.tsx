import { motion, useReducedMotion } from "framer-motion";
import { ease } from "../lib/motion";

/* A rising trace, drawn left to right. Purely decorative: it is a backdrop
   shape, not a chart of any real series. Coordinates are in a 1200 x 400 box
   that stretches with the hero. */
const POINTS: [number, number][] = [
  [0, 332], [60, 318], [112, 327], [170, 296], [228, 305], [290, 270],
  [342, 283], [400, 244], [458, 257], [520, 214], [578, 233], [640, 196],
  [700, 209], [760, 168], [820, 187], [880, 146], [938, 161], [1000, 122],
  [1058, 137], [1110, 104], [1160, 90],
];
const LINE = `M${POINTS.map(([x, y]) => `${x},${y}`).join(" L")}`;
const AREA = `${LINE} L1160,400 L0,400 Z`;
const [END_X, END_Y] = POINTS[POINTS.length - 1];

const DRAW = 2.6;
const DELAY = 0.7;

/** Hero backdrop: an accent trace that draws itself, ending in a live beacon. */
export default function HeroTrace() {
  const reduce = useReducedMotion();

  return (
    <div className="hero-trace" aria-hidden>
      <svg
        viewBox="0 0 1200 400"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="trace-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--color-accent)" stopOpacity="0.14" />
            <stop offset="1" stopColor="var(--color-accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <motion.path
          d={AREA}
          fill="url(#trace-fill)"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.6, delay: DELAY + DRAW * 0.6, ease }}
        />
        <motion.path
          d={LINE}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="1.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          initial={reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: DRAW, delay: DELAY, ease: "easeInOut" }}
        />
      </svg>

      {/* the latest point: a dot with a ring that keeps pinging */}
      <motion.span
        className="trace-beacon"
        style={{ left: `${(END_X / 1200) * 100}%`, top: `${(END_Y / 400) * 100}%` }}
        initial={reduce ? false : { opacity: 0, scale: 0 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, delay: DELAY + DRAW - 0.1, ease }}
      />
    </div>
  );
}
