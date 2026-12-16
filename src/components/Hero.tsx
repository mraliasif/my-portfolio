import { motion } from "framer-motion";
import { ArrowUpRight, Download } from "lucide-react";
import { education, profile } from "../data/content";
import { drawLine, fadeUp, lineReveal, stagger } from "../lib/motion";

export default function Hero() {
  return (
    <section id="top" className="relative overflow-hidden">
      <div className="hero-texture" aria-hidden />

      <motion.div
        variants={stagger(0.11, 0.15)}
        initial="hidden"
        animate="show"
        className="relative mx-auto flex min-h-[calc(100svh-9.5rem)] max-w-6xl flex-col justify-center px-6 pb-16 pt-36 sm:px-10 sm:pb-20 sm:pt-40"
      >
        <motion.div
          variants={fadeUp}
          className="flex flex-wrap items-center gap-x-4 gap-y-2"
        >
          <span className="eyebrow text-accent">{profile.kicker}</span>
          <motion.span
            variants={drawLine}
            className="hidden h-px w-10 origin-left bg-line-strong sm:block"
            aria-hidden
          />
          <span className="eyebrow">{profile.location}</span>
        </motion.div>

        {/* each line sits in a clipping mask and rises into place; the padding
            keeps ascenders and the italic overhang from being cut off */}
        <motion.h1
          variants={stagger(0.14)}
          aria-label={profile.name}
          className="display mt-8 text-[clamp(3.1rem,14.5vw,8.75rem)] leading-[0.98] tracking-[-0.03em]"
        >
          <span
            className="-mt-[0.12em] -ml-[0.08em] block overflow-hidden pt-[0.12em] pb-[0.06em] pl-[0.08em]"
            aria-hidden
          >
            <motion.span variants={lineReveal} className="block">
              {profile.firstName}
            </motion.span>
          </span>
          <span
            className="-mt-[0.12em] -mb-[0.2em] -ml-[0.08em] block overflow-hidden pt-[0.12em] pb-[0.2em] pl-[0.08em]"
            aria-hidden
          >
            <motion.em variants={lineReveal} className="block">
              {profile.lastName}
            </motion.em>
          </span>
        </motion.h1>

        <motion.div
          variants={fadeUp}
          className="mt-10 grid gap-8 lg:grid-cols-[1.25fr_1fr] lg:items-end lg:gap-16"
        >
          <p className="max-w-xl text-lg leading-relaxed text-ink-2 sm:text-xl sm:leading-relaxed">
            {profile.intro}
          </p>

          <div className="flex flex-wrap items-center gap-3 lg:justify-end">
            <a
              href={profile.indicatorsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
            >
              PSX Indicators
              <ArrowUpRight className="h-4 w-4" aria-hidden />
            </a>
            <a
              href={profile.resumeHref}
              download={profile.resumeFileName}
              className="btn btn-secondary"
            >
              <Download className="h-4 w-4" aria-hidden />
              Résumé
            </a>
          </div>
        </motion.div>

        <motion.p
          variants={fadeUp}
          className="eyebrow mt-12 border-t border-line pt-5 leading-relaxed"
        >
          {education.degree} · IBA Karachi · {education.designation}
        </motion.p>
      </motion.div>
    </section>
  );
}
