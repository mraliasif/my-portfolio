import { useRef, useState, type KeyboardEvent } from "react";
import {
  animate,
  motion,
  motionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
  type PanInfo,
} from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  MoveHorizontal,
} from "lucide-react";
import type { Project } from "../data/content";
import { ease, fadeUp, inView } from "../lib/motion";

/** How many cards of the pile are drawn; the rest wait unseen underneath. */
const VISIBLE = 3;
/** Horizontal distance a thrown card travels before it is gone. */
const FLY = 480;
/** How far each card down the pile sits below the one above it. */
const PEEK = 16;
/** Print each project's month and year on its card and in the index. Off
    until the dates in content.ts are the real ones; they still set the order. */
const SHOW_DATES = false;

const monthYear = new Intl.DateTimeFormat("en", {
  month: "short",
  year: "numeric",
});

/** "2026-10" becomes "Oct 2026"; nothing while dates are switched off. */
function formatDate(date?: string) {
  if (!SHOW_DATES || !date) return null;
  const [year, month] = date.split("-").map(Number);
  if (!year || !month) return null;
  return monthYear.format(new Date(year, month - 1));
}

const pad = (n: number) => String(n).padStart(2, "0");

interface DeckCardProps {
  project: Project;
  /** Depth in the pile: 0 is the top card. */
  pos: number;
  count: number;
  x: MotionValue<number>;
  flying: boolean;
  latest: boolean;
  onRelease: (info: PanInfo) => void;
}

function DeckCard({
  project,
  pos,
  count,
  x,
  flying,
  latest,
  onRelease,
}: DeckCardProps) {
  const isTop = pos === 0;
  // a thrown card keeps its place on top until it has left
  const depth = flying ? 0 : Math.min(pos, VISIBLE - 1);
  const date = formatDate(project.date);

  // the card tilts into the throw and fades as it leaves
  const rotate = useTransform(x, [-FLY, 0, FLY], [-14, 0, 14]);
  const opacity = useTransform(
    x,
    [-FLY, -FLY * 0.5, 0, FLY * 0.5, FLY],
    [0, 1, 1, 1, 0],
  );

  // a drag ends with a click on whatever is under the pointer; swallow it
  const dragged = useRef(false);

  return (
    <motion.div
      className="col-start-1 row-start-1 origin-bottom"
      style={{ zIndex: flying ? count + 1 : count - pos }}
      initial={false}
      animate={{
        y: depth * PEEK,
        scale: 1 - depth * 0.045,
        opacity: flying || pos < VISIBLE ? 1 : 0,
      }}
      transition={{ duration: 0.55, ease, opacity: { duration: 0.3 } }}
      aria-hidden={!isTop}
      inert={!isTop}
    >
      <motion.article
        style={{ x, rotate, opacity }}
        drag={isTop ? "x" : false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.9}
        onDragStart={() => {
          dragged.current = true;
        }}
        onDragEnd={(_, info) => {
          window.setTimeout(() => {
            dragged.current = false;
          }, 60);
          onRelease(info);
        }}
        onClickCapture={(event) => {
          if (dragged.current) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
        className={`card card-hover spot flex h-full touch-pan-y flex-col p-7 select-none sm:p-9 ${
          isTop ? "cursor-grab active:cursor-grabbing" : ""
        }`}
      >
        <div className="flex items-center justify-between gap-4">
          <span className="eyebrow">{project.tag}</span>
          <span className="flex shrink-0 items-center gap-2.5">
            {latest && (
              <span className="rounded-full border border-accent/30 bg-accent-soft px-2 py-0.5 text-[0.625rem] font-semibold uppercase tracking-[0.16em] text-accent">
                Latest
              </span>
            )}
            {date && <time className="eyebrow">{date}</time>}
          </span>
        </div>

        <h3 className="display mt-6 text-2xl leading-[1.15] sm:text-[1.75rem]">
          {project.title}
        </h3>

        <p className="mt-4 text-[0.95rem] leading-relaxed text-ink-2">
          {project.summary}
        </p>

        {/* pinned to the card's foot so figures sit level from card to card */}
        <div className="mt-auto pt-8">
          {project.metrics && (
            <dl className="grid grid-cols-3 border-t border-line pt-6">
              {project.metrics.map((metric, i) => (
                <div
                  key={metric.label}
                  className={
                    i > 0 ? "border-l border-line pl-4 sm:pl-5" : "pr-2"
                  }
                >
                  <dd className="font-display text-xl leading-none text-ink sm:text-2xl">
                    {metric.value}
                  </dd>
                  <dt className="mt-2 min-h-[2.4em] text-[0.625rem] font-semibold uppercase leading-snug tracking-[0.12em] text-ink-3">
                    {metric.label}
                  </dt>
                </div>
              ))}
            </dl>
          )}

          <a
            href={project.href}
            target="_blank"
            rel="noopener noreferrer"
            draggable={false}
            className="group mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-accent"
          >
            <span className="link-underline pb-0.5">
              {project.cta ?? "Read the report"}
            </span>
            <ArrowUpRight
              className="h-4 w-4 transition-transform duration-300 ease-out group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              aria-hidden
            />
          </a>
        </div>

        {/* cards lower in the pile sit in shadow */}
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[inherit] bg-obsidian"
          initial={false}
          animate={{ opacity: depth * 0.32 }}
          transition={{ duration: 0.55, ease }}
        />
      </motion.article>
    </motion.div>
  );
}

/**
 * Research write-ups as a pile of cards, in the order given (newest first).
 * Drag or flick the top card away to bring up the next; the arrows, the arrow
 * keys and the index beside the pile do the same.
 */
export default function ProjectDeck({ projects }: { projects: Project[] }) {
  const count = projects.length;
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const [flying, setFlying] = useState<number | null>(null);
  // one horizontal offset per card, owned here so the buttons can throw cards too
  const [xs] = useState(() => projects.map(() => motionValue(0)));
  const exitDirs = useRef<number[]>([]);
  const busy = useRef(false);

  if (count === 0) return null;

  /** Throw the top card off to one side and bring `target` to the top. */
  const throwTop = (dir: 1 | -1, target = (active + 1) % count) => {
    if (count < 2 || busy.current || target === active) return;
    const index = active;
    const x = xs[index];
    exitDirs.current[index] = dir;
    setActive(target);
    if (reduced) return;

    busy.current = true;
    setFlying(index);
    // where the thrown card lands in the pile once `target` is on top
    const lands = (index - target + count) % count;
    animate(x, dir * FLY, {
      duration: 0.4,
      ease: "easeOut",
      onComplete: () => {
        busy.current = false;
        setFlying(null);
        if (lands < VISIBLE) {
          // still in view: slide back in underneath the pile
          animate(x, 0, { duration: 0.5, ease });
        } else {
          x.set(0);
        }
      },
    });
  };

  /** Bring the previous card back on top, from the side it left by. */
  const back = () => {
    if (count < 2 || busy.current) return;
    const index = (active - 1 + count) % count;
    const x = xs[index];
    setActive(index);
    if (reduced) return;
    x.set((exitDirs.current[index] ?? -1) * FLY);
    animate(x, 0, { duration: 0.6, ease });
  };

  const onRelease = (info: PanInfo) => {
    const distance = Math.abs(info.offset.x);
    const flicked = Math.abs(info.velocity.x) > 480 && distance > 24;
    if (distance > 110 || flicked) throwTop(info.offset.x < 0 ? -1 : 1);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      throwTop(-1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      back();
    }
  };

  /** The first time the pile scrolls into view, the top card shifts to show it moves. */
  const nudge = () => {
    if (reduced || count < 2 || busy.current) return;
    animate(xs[active], [0, -34, 0], {
      duration: 0.9,
      delay: 0.7,
      ease: "easeInOut",
    });
  };

  const current = projects[active];
  const roundButton =
    "grid h-11 w-11 place-items-center rounded-full border border-line-strong text-ink transition-colors duration-300 hover:border-accent hover:text-accent";

  return (
    <motion.div
      variants={fadeUp}
      initial="hidden"
      whileInView="show"
      viewport={inView}
      onViewportEnter={nudge}
      onKeyDown={onKeyDown}
      role="group"
      aria-roledescription="carousel"
      aria-label="Research projects, newest first"
      className="grid items-start gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-16"
    >
      <div className="mx-auto w-full max-w-xl lg:max-w-none">
        {/* every card shares one grid cell, so the pile is as tall as its tallest card */}
        <div className="grid" style={{ paddingBottom: (VISIBLE - 1) * PEEK }}>
          {projects.map((project, index) => (
            <DeckCard
              key={project.title}
              project={project}
              pos={(index - active + count) % count}
              count={count}
              x={xs[index]}
              flying={flying === index}
              latest={index === 0}
              onRelease={onRelease}
            />
          ))}
        </div>

        {count > 1 && (
          <div className="mt-7 flex items-center gap-4">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={back}
                aria-label="Previous project"
                className={roundButton}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => throwTop(-1)}
                aria-label="Next project"
                className={roundButton}
              >
                <ArrowRight className="h-4 w-4" aria-hidden />
              </button>
            </div>

            <p
              className="font-display text-sm tabular-nums text-ink"
              aria-hidden
            >
              {pad(active + 1)}
              <span className="text-ink-3"> / {pad(count)}</span>
            </p>

            <div className="flex min-w-0 flex-1 gap-1.5" aria-hidden>
              {projects.map((project, index) => (
                <span
                  key={project.title}
                  className={`h-0.5 max-w-8 flex-1 rounded-full transition-colors duration-500 ${
                    index === active ? "bg-accent" : "bg-line-strong"
                  }`}
                />
              ))}
            </div>

            <p
              className="eyebrow hidden items-center gap-2 sm:flex"
              aria-hidden
            >
              <MoveHorizontal className="h-3.5 w-3.5" />
              Drag or swipe
            </p>
          </div>
        )}

        <p className="sr-only" aria-live="polite">
          Project {active + 1} of {count}: {current.title}
        </p>
      </div>

      {/* index of the whole pile, for jumping straight to a card */}
      <div className="hidden lg:block">
        <p className="eyebrow border-b border-line pb-4">
          All research · newest first
        </p>
        <ol>
          {projects.map((project, index) => {
            const isActive = index === active;
            return (
              <li key={project.title} className="border-b border-line">
                <button
                  type="button"
                  onClick={() => throwTop(-1, index)}
                  aria-current={isActive ? "true" : undefined}
                  className="group grid w-full grid-cols-[2.25rem_1fr_auto] items-baseline gap-x-2 py-4 text-left"
                >
                  <span
                    className={`text-[0.6875rem] font-semibold tabular-nums transition-colors duration-300 ${
                      isActive ? "text-accent" : "text-ink-3"
                    }`}
                  >
                    {pad(index + 1)}
                  </span>
                  <span className="min-w-0">
                    <span
                      className={`block font-display text-lg leading-tight transition-colors duration-300 ${
                        isActive
                          ? "text-ink"
                          : "text-ink-3 group-hover:text-ink-2"
                      }`}
                    >
                      {project.title}
                    </span>
                    <span className="eyebrow mt-1.5 block">{project.tag}</span>
                  </span>
                  <span className="eyebrow whitespace-nowrap">
                    {formatDate(project.date)}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </motion.div>
  );
}
