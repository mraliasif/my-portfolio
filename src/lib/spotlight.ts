import { useEffect } from "react";

/**
 * Cursor spotlight for `.spot` surfaces: one page-wide pointer listener writes
 * the cursor's position inside the hovered card to `--mx` / `--my`, and the
 * `.spot::after` glow in index.css is drawn at that point.
 * Mouse and pen only; touch has no hover to follow.
 */
export function useSpotlight() {
  useEffect(() => {
    if (!window.matchMedia?.("(hover: hover) and (pointer: fine)").matches) {
      return;
    }

    let frame = 0;
    let last: PointerEvent | null = null;

    const paint = () => {
      frame = 0;
      if (!last) return;
      const target = last.target;
      if (!(target instanceof Element)) return;
      const card = target.closest<HTMLElement>(".spot");
      if (!card) return;
      const box = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${last.clientX - box.left}px`);
      card.style.setProperty("--my", `${last.clientY - box.top}px`);
    };

    const onMove = (event: PointerEvent) => {
      last = event;
      if (!frame) frame = requestAnimationFrame(paint);
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      document.removeEventListener("pointermove", onMove);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
}
