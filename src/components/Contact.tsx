import { motion } from "framer-motion";
import { ArrowUp, ArrowUpRight, Download } from "lucide-react";
import { profile } from "../data/content";
import { drawLine, fadeUp, inView, stagger } from "../lib/motion";

const channels = [
  { label: "Email", action: "Write to me", href: `mailto:${profile.email}` },
  { label: "Phone", action: "Call", href: profile.phoneHref },
  {
    label: "LinkedIn",
    action: "Connect",
    href: profile.linkedinHref,
    external: true,
  },
  {
    label: "Resume",
    action: "Download PDF",
    href: profile.resumeHref,
    download: profile.resumeFileName,
  },
];

export default function Contact() {
  return (
    <section
      id="contact"
      className="scroll-mt-20 border-t border-line bg-card/60 pt-24 sm:pt-36"
    >
      <div className="mx-auto max-w-6xl px-6 sm:px-10">
        <motion.div
          variants={stagger(0.1)}
          initial="hidden"
          whileInView="show"
          viewport={inView}
          className="grid gap-14 lg:grid-cols-[1.15fr_1fr] lg:items-end lg:gap-20"
        >
          <div>
            <motion.div variants={fadeUp} className="flex items-center gap-4">
              <span className="eyebrow text-accent">05</span>
              <motion.span
                variants={drawLine}
                className="h-px w-10 origin-left bg-line-strong"
                aria-hidden
              />
              <span className="eyebrow">Contact</span>
            </motion.div>
            <motion.h2
              variants={fadeUp}
              className="display mt-6 text-5xl sm:text-7xl"
            >
              Let’s talk <em>numbers</em>.
            </motion.h2>
            <motion.p
              variants={fadeUp}
              className="mt-8 max-w-md text-lg leading-relaxed text-ink-2"
            >
              Open to conversations about equity research, finance and
              modelling. Reach out any time.
            </motion.p>
          </div>

          <motion.ul variants={fadeUp} className="border-b border-line">
            {channels.map((channel) => (
              <li key={channel.label}>
                <a
                  href={channel.href}
                  download={channel.download}
                  {...(channel.external
                    ? { target: "_blank", rel: "noopener noreferrer" }
                    : {})}
                  className="group flex items-center justify-between gap-6 border-t border-line py-5 transition-[padding] duration-300 ease-out hover:pl-2"
                >
                  <span className="display text-2xl sm:text-3xl">
                    {channel.label}
                  </span>
                  <span className="flex items-center gap-2 text-sm text-ink-2 transition-colors duration-300 group-hover:text-accent">
                    {channel.action}
                    {channel.download ? (
                      <Download className="h-4 w-4" aria-hidden />
                    ) : (
                      <ArrowUpRight
                        className="h-4 w-4 transition-transform duration-300 ease-out group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                        aria-hidden
                      />
                    )}
                  </span>
                </a>
              </li>
            ))}
          </motion.ul>
        </motion.div>

        <footer className="mt-24 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-line py-7 sm:mt-32">
          <p className="text-sm text-ink-3">
            © {new Date().getFullYear()} {profile.name}
          </p>
          <p className="eyebrow">IBA Karachi · CFA Candidate · PSX Research</p>
          <a
            href="#top"
            className="group inline-flex items-center gap-1.5 text-sm text-ink-2 transition-colors hover:text-ink"
          >
            Back to top
            <ArrowUp
              className="h-3.5 w-3.5 transition-transform duration-300 ease-out group-hover:-translate-y-0.5"
              aria-hidden
            />
          </a>
        </footer>
      </div>
    </section>
  );
}
