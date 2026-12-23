import { useEffect, type RefObject } from "react";

/**
 * Slowly moves a horizontal scroll-snap track by one item every `interval` ms, to the right then back
 * to the left (ping-pong), so visitors see the photos move by themselves.
 * Only runs when the track actually overflows (phones: on desktop the rows are grids), while it is on
 * screen and the tab is visible. It stops while the visitor touches, hovers or focuses it and restarts
 * a few seconds later. Nothing runs with « reduce motion » or during the pre-render (effect only).
 */
export function useAutoScroll(ref: RefObject<HTMLElement>, { interval = 3500, resumeAfter = 6000, enabled = true } = {}) {
  useEffect(() => {
    const track = ref.current;
    if (!enabled || !track || typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    let direction = 1;
    let visible = false;
    let pausedUntil = 0;

    const step = () => {
      const first = track.firstElementChild as HTMLElement | null;
      if (!first) return 0;
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      return first.offsetWidth + gap;
    };

    const tick = () => {
      if (!visible || document.hidden || Date.now() < pausedUntil) return;
      const max = track.scrollWidth - track.clientWidth;
      const width = step();
      if (max <= 4 || !width) return; // not a carousel at this screen size
      if (direction > 0 && track.scrollLeft >= max - 4) direction = -1;
      else if (direction < 0 && track.scrollLeft <= 4) direction = 1;
      track.scrollBy({ left: direction * width, behavior: "smooth" });
    };

    const pause = () => { pausedUntil = Date.now() + resumeAfter; };
    const events = ["pointerdown", "touchstart", "wheel", "mouseenter", "focusin"] as const;
    events.forEach((name) => track.addEventListener(name, pause, { passive: true }));

    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { threshold: 0.5 });
    observer.observe(track);
    const timer = window.setInterval(tick, interval);

    return () => {
      window.clearInterval(timer);
      observer.disconnect();
      events.forEach((name) => track.removeEventListener(name, pause));
    };
  }, [ref, interval, resumeAfter, enabled]);
}
