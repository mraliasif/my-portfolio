import { motion } from "framer-motion";
import { experience } from "../data/content";
import { drawLine, fadeUp } from "../lib/motion";
import SectionHeader from "./SectionHeader";

export default function Experience() {
  return (
    <section
      id="experience"
      className="scroll-mt-20 border-y border-line bg-card/60 py-24 sm:py-36"
    >
      <div className="mx-auto max-w-6xl px-6 sm:px-10">
        <SectionHeader index="03" label="Experience">
          Where the training has been put to <em>work</em>.
        </SectionHeader>

        <ol className="mt-14 sm:mt-16">
          {experience.map((entry) => (
            <motion.li
              key={`${entry.role}-${entry.org}`}
              variants={fadeUp}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: "0px 0px -60px 0px" }}
              className="group relative grid gap-x-12 gap-y-4 border-t border-line py-9 transition-colors duration-500 last:pb-0 hover:border-accent/50 sm:py-11 md:grid-cols-[13rem_1fr]"
            >
              {/* accent head that draws along the rule as the entry arrives,
                  and runs further on hover */}
              <motion.span
                variants={drawLine}
                className="absolute -top-px left-0 h-px w-14 origin-left bg-accent transition-[width] duration-500 ease-out group-hover:w-40"
                aria-hidden
              />
              <div>
                <p className="text-[0.8rem] font-semibold tabular-nums text-ink transition-colors duration-300 group-hover:text-accent">
                  {entry.period}
                </p>
                <p className="mt-1.5 text-sm text-ink-3">{entry.location}</p>
              </div>

              <div>
                <h3 className="display text-2xl leading-[1.15] transition-transform duration-500 ease-out group-hover:translate-x-1.5 sm:text-[1.7rem]">
                  {entry.role}
                </h3>
                <p className="mt-2 text-[0.95rem] font-medium text-accent">
                  {entry.org}
                </p>
                <ul className="mt-5 max-w-2xl space-y-3">
                  {entry.bullets.map((bullet) => (
                    <li
                      key={bullet}
                      className="grid grid-cols-[1.25rem_1fr] text-[0.95rem] leading-relaxed text-ink-2"
                    >
                      <span
                        className="mt-[0.8em] h-px w-2.5 bg-line-strong"
                        aria-hidden
                      />
                      {bullet}
                    </li>
                  ))}
                </ul>
              </div>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}
