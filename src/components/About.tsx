import { motion } from "framer-motion";
import { education } from "../data/content";
import { fadeUp, inView, stagger } from "../lib/motion";
import SectionHeader from "./SectionHeader";

export default function About() {
  return (
    <section id="about" className="scroll-mt-20 py-24 sm:py-36">
      <div className="mx-auto max-w-6xl px-6 sm:px-10">
        <div className="grid items-start gap-14 lg:grid-cols-[1fr_1.05fr] lg:gap-20">
          <div>
            <SectionHeader index="01" label="About & Education">
              Foundations in <em>finance</em>, trained to question numbers.
            </SectionHeader>
            <motion.p
              variants={fadeUp}
              initial="hidden"
              whileInView="show"
              viewport={inView}
              className="mt-8 max-w-lg text-lg leading-relaxed text-ink-2"
            >
              I study accounting and finance at IBA Karachi and am charting a
              path into equity research through the CFA program. Coursework in
              modelling, M&amp;A, security analysis and reporting sits
              alongside hands-on leadership in the campus finance community.
            </motion.p>
          </div>

          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="show"
            viewport={inView}
            className="card p-7 sm:p-10"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="eyebrow">Education</span>
              <span className="rounded-full bg-accent-soft px-3 py-1.5 font-mono text-[0.6875rem] font-medium uppercase tracking-[0.12em] text-accent">
                {education.designation}
              </span>
            </div>

            <h3 className="display mt-6 text-2xl leading-[1.15] sm:text-3xl">
              {education.school}
            </h3>
            <p className="mt-3 text-ink-2">{education.degree}</p>

            <dl className="mt-7 grid grid-cols-2 border-y border-line">
              <div className="py-4 pr-4">
                <dt className="eyebrow">Period</dt>
                <dd className="mt-1.5 text-sm text-ink">{education.period}</dd>
              </div>
              <div className="border-l border-line py-4 pl-5">
                <dt className="eyebrow">Graduating</dt>
                <dd className="mt-1.5 text-sm text-ink">May 2027 (expected)</dd>
              </div>
            </dl>

            <p className="eyebrow mt-8">Coursework</p>
            <motion.ul
              variants={stagger(0.05, 0.3)}
              className="mt-4 flex flex-wrap gap-2"
            >
              {education.coursework.map((course) => (
                <motion.li key={course} variants={fadeUp} className="tag">
                  {course}
                </motion.li>
              ))}
            </motion.ul>

            <p className="eyebrow mt-8">Activities</p>
            <ul className="mt-2">
              {education.activities.map((activity) => (
                <li
                  key={activity.org}
                  className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-line py-3.5 last:border-b-0 last:pb-0"
                >
                  <span className="text-[0.95rem] text-ink">{activity.role}</span>
                  <span className="text-sm text-ink-3">{activity.org}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
