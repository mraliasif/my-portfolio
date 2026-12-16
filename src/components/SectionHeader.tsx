import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { drawLine, fadeUp, inView, stagger } from "../lib/motion";

interface SectionHeaderProps {
  index: string;
  label: string;
  children: ReactNode;
  className?: string;
}

/** Numbered eyebrow over a hairline, then the serif section headline. */
export default function SectionHeader({
  index,
  label,
  children,
  className = "",
}: SectionHeaderProps) {
  return (
    <motion.div
      variants={stagger()}
      initial="hidden"
      whileInView="show"
      viewport={inView}
      className={className}
    >
      <motion.div variants={fadeUp} className="flex items-center gap-4">
        <span className="eyebrow text-accent">{index}</span>
        <motion.span
          variants={drawLine}
          className="h-px w-10 origin-left bg-line-strong"
          aria-hidden
        />
        <span className="eyebrow">{label}</span>
      </motion.div>
      <motion.h2
        variants={fadeUp}
        className="display mt-6 max-w-3xl text-[2.1rem] sm:text-5xl"
      >
        {children}
      </motion.h2>
    </motion.div>
  );
}
