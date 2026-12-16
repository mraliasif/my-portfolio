import { motion } from "framer-motion";
import { skillGroups } from "../data/content";
import { ease, slideIn, stagger } from "../lib/motion";
import SectionHeader from "./SectionHeader";

export default function Skills() {
  return (
    <section id="skills" className="scroll-mt-20 py-24 sm:py-36">
      <div className="mx-auto max-w-6xl px-6 sm:px-10">
        <SectionHeader index="04" label="Skills">
          The <em>toolkit</em> behind the research.
        </SectionHeader>

        <div className="mt-14 grid gap-x-10 gap-y-14 sm:mt-16 sm:grid-cols-2 lg:grid-cols-4">
          {skillGroups.map((group, index) => (
            <motion.div
              key={group.group}
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "0px 0px -60px 0px" }}
              transition={{ duration: 0.8, delay: index * 0.08, ease }}
              className="border-t border-line-strong pt-5"
            >
              <p className="eyebrow text-accent">
                {String(index + 1).padStart(2, "0")}
              </p>
              <h3 className="display mt-3 text-[1.4rem] leading-[1.2]">
                {group.group}
              </h3>
              <motion.ul
                variants={stagger(0.045, 0.2 + index * 0.08)}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true, margin: "0px 0px -60px 0px" }}
                className="mt-5"
              >
                {group.skills.map((skill) => (
                  <motion.li
                    variants={slideIn}
                    key={skill}
                    className="relative border-b border-line py-3 text-[0.925rem] leading-snug text-ink-2 transition-[color,padding] duration-300 ease-out before:absolute before:left-0 before:top-1/2 before:h-px before:w-2.5 before:origin-left before:scale-x-0 before:bg-accent before:transition-transform before:duration-300 before:ease-out last:border-b-0 hover:pl-4.5 hover:text-accent hover:before:scale-x-100"
                  >
                    {skill}
                  </motion.li>
                ))}
              </motion.ul>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
