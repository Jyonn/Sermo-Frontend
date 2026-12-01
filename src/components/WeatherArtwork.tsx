import { useEffect, useRef } from "react";
import type { WeatherKind, WeatherStyle } from "../lib/cityWeather";
import {
  paintWeatherFrame, paintWeatherMotion, paintWeatherScene, weatherArt, weatherCanvasSize, weatherFrameSize,
  type WeatherArtRecipe,
} from "./weatherPainting";
import "./WeatherArtwork.css";

const stills = new Map<string, HTMLCanvasElement>();

function weatherStill(style: WeatherArtRecipe, kind: WeatherKind, daylight: boolean, frame: boolean) {
  const key = `${frame ? style.id : "paper"}:${kind}:${daylight}`;
  const warmed = stills.get(key);
  if (warmed) return warmed;
  const { width, height } = weatherCanvasSize;
  const canvas = document.createElement("canvas");
  canvas.width = frame ? weatherFrameSize : width;
  canvas.height = frame ? weatherFrameSize : height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  if (frame) paintWeatherFrame(ctx, style, kind, daylight);
  else paintWeatherScene(ctx, kind, daylight);
  if (stills.size >= 20) {
    const oldest = stills.keys().next().value;
    if (oldest) stills.delete(oldest);
  }
  stills.set(key, canvas);
  return canvas;
}

export function WeatherArtwork({ style, kind = "cloudy", daylight = true, mode = "wallpaper", animate = true }: {
  style: WeatherStyle | WeatherArtRecipe;
  kind?: WeatherKind;
  daylight?: boolean;
  mode?: "frame" | "wallpaper";
  animate?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playhead = useRef(2);
  const artwork = weatherArt(style);
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const frame = mode === "frame";
    const still = weatherStill(artwork, kind, daylight, frame);
    if (!still) return;
    canvas.width = still.width;
    canvas.height = still.height;
    const render = (seconds: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(still, 0, 0);
      paintWeatherMotion(ctx, artwork, kind, daylight, seconds, frame);
    };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let timer = 0;
    let last: number | null = null;
    const tick = (timestamp: number) => {
      if (last === null || timestamp - last >= (frame ? 84 : 41)) {
        if (last !== null) playhead.current += Math.min(timestamp - last, 125) / 1000;
        last = timestamp;
        render(playhead.current);
      }
      timer = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(timer);
      last = null;
      if (animate && visible && !reduced.matches && !document.hidden) timer = requestAnimationFrame(tick);
      else render(playhead.current);
    };
    render(playhead.current);
    if (!animate) return;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(canvas);
    reduced.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      cancelAnimationFrame(timer);
      observer.disconnect();
      reduced.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [artwork, kind, daylight, mode, animate]);
  return <canvas aria-hidden="true" className={`weather-artwork weather-artwork-${mode}`} data-weather-style={artwork.id} data-weather-night={!daylight || undefined} ref={canvasRef} />;
}
