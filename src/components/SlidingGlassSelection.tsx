import { useLayoutEffect, useRef } from "react";
import { usePersonalTheme } from "../lib/personalTheme";

export function SlidingGlassSelection({ activeKey }: { activeKey: string | null }) {
  const { theme } = usePersonalTheme();
  const marker = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const surface = marker.current;
    const track = surface?.parentElement;
    if (!surface || !track) return;
    const control = track.querySelector<HTMLElement>('[aria-selected="true"], [aria-current="page"]');
    const selected = control?.closest<HTMLElement>(".square-feed-user-tab") ?? control;
    if (!selected) {
      delete surface.dataset.positioned;
      return;
    }

    const position = () => {
      surface.style.setProperty("--glass-selection-x", `${selected.offsetLeft}px`);
      surface.style.setProperty("--glass-selection-y", `${selected.offsetTop}px`);
      surface.style.setProperty("--glass-selection-width", `${selected.offsetWidth}px`);
      surface.style.setProperty("--glass-selection-height", `${selected.offsetHeight}px`);
      surface.dataset.positioned = "";
    };
    position();
    const observer = new ResizeObserver(position);
    observer.observe(track);
    observer.observe(selected);
    return () => observer.disconnect();
  }, [activeKey, theme]);

  return theme === "liquid-glass" ? <span aria-hidden="true" className="sliding-glass-selection" ref={marker} /> : null;
}
