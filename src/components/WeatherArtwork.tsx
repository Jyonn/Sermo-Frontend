import { useEffect, useRef } from "react";
import type { WeatherKind, WeatherStyle } from "../lib/cityWeather";
import { finishWeatherFrame, paintWeatherMotion, paintWeatherScene, weatherCanvasSize } from "./weatherPainting";
import "./WeatherArtwork.css";

const stills = new Map<string, HTMLCanvasElement>();

function weatherStill(style: WeatherStyle, kind: WeatherKind, daylight: boolean, frame: boolean) {
  const key = `${style}:${kind}:${daylight}:${frame}`;
  const warmed = stills.get(key);
  if (warmed) return warmed;
  const { width, height } = weatherCanvasSize;
  const canvas = document.createElement("canvas");
  canvas.width = frame ? 160 : width;
  canvas.height = frame ? 160 : height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.scale(canvas.width / width, canvas.height / height);
  paintWeatherScene(ctx, style, kind, daylight);
  if (stills.size >= 16) {
    const oldest = stills.keys().next().value;
    if (oldest) stills.delete(oldest);
  }
  stills.set(key, canvas);
  return canvas;
}

export function WeatherArtwork({ style, kind = "cloudy", daylight = true, mode = "wallpaper", animate = true }: {
  style: WeatherStyle;
  kind?: WeatherKind;
  daylight?: boolean;
  mode?: "frame" | "wallpaper";
  animate?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const frame = mode === "frame";
    const { width, height } = weatherCanvasSize;
    const still = weatherStill(style, kind, daylight, frame);
    if (!still) return;
    const scaleX = still.width / width;
    const scaleY = still.height / height;
    canvas.width = still.width;
    canvas.height = still.height;
    const render = (seconds: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(still, 0, 0);
      ctx.save();
      ctx.scale(scaleX, scaleY);
      paintWeatherMotion(ctx, style, kind, daylight, seconds, frame);
      if (frame) finishWeatherFrame(ctx, style, kind, daylight);
      ctx.restore();
    };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let timer = 0;
    let last = 0;
    const tick = (timestamp: number) => {
      if (timestamp - last >= (frame ? 84 : 41)) {
        last = timestamp;
        render(timestamp / 1000);
      }
      timer = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(timer);
      if (animate && visible && !reduced.matches && !document.hidden) timer = requestAnimationFrame(tick);
      else render(2);
    };
    render(2);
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
  }, [style, kind, daylight, mode, animate]);
  return <canvas aria-hidden="true" className={`weather-artwork weather-artwork-${mode}`} ref={canvasRef} />;
}
