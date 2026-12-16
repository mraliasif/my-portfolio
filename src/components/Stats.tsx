import { motion } from "framer-motion";
import { stats } from "../data/content";
import { drawLine, fadeUp, inView, stagger } from "../lib/motion";
import CountUp from "./CountUp";

export default function Stats() {
  return (
    <section aria-label="Key numbers" className="border-y border-line bg-card/60">
      <motion.dl
        variants={stagger(0.1)}
        initial="hidden"
        whileInView="show"
        viewport={inView}
        className="mx-auto grid max-w-6xl grid-cols-2 px-6 sm:px-10 lg:grid-cols-4"
      >
        {stats.map((stat, index) => (
          <motion.div
            key={stat.label}
            variants={fadeUp}
            className={`flex flex-col-reverse gap-3 py-9 sm:py-11 ${
              index % 2 === 1 ? "border-l border-line pl-6 sm:pl-10" : ""
            } ${index >= 2 ? "border-t border-line lg:border-t-0" : ""} ${
              index === 2 ? "lg:border-l lg:pl-10" : ""
            }`}
          >
            <dt className="eyebrow">{stat.label}</dt>
            <dd className="display text-4xl lining-nums tabular-nums sm:text-5xl">
              <CountUp
                value={stat.value}
                prefix={stat.prefix}
                suffix={stat.suffix}
                decimals={stat.decimals ?? 0}
              />
              {/* accent tick that draws in under each figure */}
              <motion.span
                variants={drawLine}
                className="mt-5 block h-px w-10 origin-left bg-accent"
                aria-hidden
              />
            </dd>
          </motion.div>
        ))}
      </motion.dl>
    </section>
  );
}
