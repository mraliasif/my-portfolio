import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { projects, type Project } from "../data/content";
import { fadeUp, inView, slideIn, stagger } from "../lib/motion";
import ProjectDeck from "./ProjectDeck";
import SectionHeader from "./SectionHeader";

/** Flagship product: full-width obsidian panel with an accent beam circling its edge. */
function FeaturedProject({ project }: { project: Project }) {
  return (
    <motion.article
      variants={fadeUp}
      initial="hidden"
      whileInView="show"
      viewport={inView}
      className="beam spot overflow-hidden rounded-3xl bg-card text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_50px_100px_-60px_color-mix(in_srgb,var(--color-accent)_55%,transparent)]"
    >
      <div className="panel-glow" aria-hidden />
      <div
        className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-accent/70 to-transparent"
        aria-hidden
      />

      <div className="relative grid gap-12 p-7 sm:p-12 lg:grid-cols-[1fr_1.1fr] lg:gap-16 lg:p-14">
        <div className="flex flex-col">
          <div className="flex flex-wrap items-center gap-3">
            <span className="eyebrow">{project.tag}</span>
            <span className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent-soft px-2.5 py-1 text-accent">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75 motion-reduce:animate-none" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
              </span>
              <span className="text-[0.625rem] font-semibold uppercase tracking-[0.16em]">
                Live
              </span>
            </span>
          </div>

          <h3 className="display mt-7 text-[2.5rem] sm:text-6xl">{project.title}</h3>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-ink-2">
            {project.summary}
          </p>

          <div className="mt-9">
            <a
              href={project.href}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
            >
              {project.cta}
              <ArrowUpRight className="h-4 w-4" aria-hidden />
            </a>
          </div>

          {project.metrics && (
            <dl className="mt-12 grid grid-cols-3 gap-y-6 border-t border-line pt-7 lg:mt-auto">
              {project.metrics.map((metric) => (
                <div key={metric.label} className="pr-3">
                  <dd className="font-display text-xl leading-none sm:text-2xl">
                    {metric.value}
                  </dd>
                  <dt className="mt-2 text-[0.625rem] font-semibold uppercase leading-snug tracking-[0.12em] text-ink-3">
                    {metric.label}
                  </dt>
                </div>
              ))}
            </dl>
          )}
        </div>

        {project.features && (
          <motion.ul variants={stagger(0.08, 0.25)} className="self-start">
            {project.features.map((feature, index) => (
              <motion.li
                variants={slideIn}
                key={feature.label}
                className="grid grid-cols-[2.25rem_1fr] gap-x-2 border-t border-line py-5 first:border-t-0 first:pt-0 last:pb-0"
              >
                <span className="pt-1 text-[0.6875rem] font-semibold tabular-nums text-accent">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <p className="font-display text-xl leading-tight">
                    {feature.label}
                  </p>
                  <p className="mt-1.5 text-[0.95rem] leading-relaxed text-ink-2">
                    {feature.text}
                  </p>
                </div>
              </motion.li>
            ))}
          </motion.ul>
        )}
      </div>
    </motion.article>
  );
}

// Newest first. `date` is "YYYY-MM", so comparing the strings orders by time;
// the sort is stable, so undated or same-month entries keep their content.ts order.
const featured = projects.filter((project) => project.wide);
const research = projects
  .filter((project) => !project.wide)
  .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));

export default function Projects() {
  return (
    <section id="projects" className="scroll-mt-20 py-24 sm:py-36">
      <div className="mx-auto max-w-6xl px-6 sm:px-10">
        <SectionHeader index="02" label="Research & Projects">
          Work that reads like a <em>sell-side note</em>.
        </SectionHeader>

        <div className="mt-14 space-y-6 sm:mt-16">
          {featured.map((project) => (
            <FeaturedProject key={project.title} project={project} />
          ))}
        </div>

        <div className="mt-16 sm:mt-24">
          <ProjectDeck projects={research} />
        </div>
      </div>
    </section>
  );
}
