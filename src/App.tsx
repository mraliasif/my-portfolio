import { SpeedInsights } from "@vercel/speed-insights/react";
import { MotionConfig } from "framer-motion";
import About from "./components/About";
import Contact from "./components/Contact";
import Experience from "./components/Experience";
import Hero from "./components/Hero";
import Nav from "./components/Nav";
import Projects from "./components/Projects";
import ScrollProgress from "./components/ScrollProgress";
import Skills from "./components/Skills";
import Stats from "./components/Stats";
import { useSpotlight } from "./lib/spotlight";

export default function App() {
  useSpotlight();

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen bg-obsidian text-ink">
        {/* low accent glows behind everything */}
        <div className="ambient" aria-hidden>
          <span className="ambient-a" />
          <span className="ambient-b" />
          <span className="ambient-c" />
        </div>

        <ScrollProgress />
        <Nav />

        <main className="relative z-10">
          <Hero />
          <Stats />
          <About />
          <Projects />
          <Experience />
          <Skills />
          <Contact />
        </main>

        <SpeedInsights />
      </div>
    </MotionConfig>
  );
}
