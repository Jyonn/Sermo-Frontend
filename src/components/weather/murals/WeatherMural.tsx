import { useEffect, useRef, type CSSProperties } from "react";
import { isIosDevice } from "../../../lib/pwaInstall";
import { CYCLE, createPath, IMAGE_SIZE } from "./paths.js";
import { createAtmosphere } from "./effects.js";
import type { MuralEmitter, MuralMaterial, MuralProfile, MuralScene, View } from "./types";
import { createRenderer } from "./renderer.js";

const view: View = [0, 0, ...IMAGE_SIZE];

export function WeatherMural({ source, scene, profile, emitter, material, night, paper, animate, className }: {
  source: string;
  scene: MuralScene;
  profile: MuralProfile;
  emitter?: MuralEmitter | null;
  material: MuralMaterial;
  night: boolean;
  paper: string;
  animate: boolean;
  className: string;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const cloud = useRef<HTMLCanvasElement>(null);
  const weather = useRef<HTMLCanvasElement>(null);
  // Avoid compositing an animated WebGL surface beneath the chat's glass controls on iOS.
  const usePoster = isIosDevice();

  useEffect(() => {
    if (!animate || !stage.current || !weather.current) return;
    const element = stage.current;
    const cloudCanvas = cloud.current;
    const weatherCanvas = weather.current;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const atmosphere = createAtmosphere(weatherCanvas);
    atmosphere.setScene(material, profile, emitter, scene.moon);
    let renderer: ReturnType<typeof createRenderer> | undefined;
    let disposed = false;
    let visible = true;
    let frame = 0;
    let last = 0;
    let time = 0;
    let image: HTMLImageElement | undefined;
    let attempted = false;

    const startRolling = () => {
      if (disposed || attempted || !cloudCanvas || !image || reduced.matches || !visible || document.hidden) return;
      attempted = true;
      try {
        renderer = createRenderer(cloudCanvas);
        renderer.setScene(image, scene.courses.map(createPath), material, profile.art === "snow");
        paint();
        element.setAttribute("data-rolling", "");
      } catch {
        // Keep the poster and the separately rendered weather available.
      }
    };

    const paint = () => {
      if (weatherCanvas.width < 2) return;
      renderer?.draw(view, time);
      atmosphere.draw(view, time);
    };
    const tick = (now: number) => {
      if (!last) last = now;
      const elapsed = now - last;
      if (elapsed >= 31) {
        time = (time + Math.min(elapsed, 100) / 1000) % CYCLE;
        last = now;
        paint();
      }
      frame = requestAnimationFrame(tick);
    };
    const playback = () => {
      cancelAnimationFrame(frame);
      last = 0;
      startRolling();
      if (visible && !document.hidden && !reduced.matches) frame = requestAnimationFrame(tick);
      else if (reduced.matches) {
        time = 0;
        paint();
      }
    };
    const resize = () => {
      const width = Math.max(1, Math.min(1120, Math.round(element.clientWidth * Math.min(1.75, devicePixelRatio || 1))));
      if (weatherCanvas.width === width) return;
      const height = Math.round(width * IMAGE_SIZE[1] / IMAGE_SIZE[0]);
      weatherCanvas.width = width;
      weatherCanvas.height = height;
      if (cloudCanvas) {
        cloudCanvas.width = width;
        cloudCanvas.height = height;
      }
      paint();
    };
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      playback();
    });
    const dimensions = new ResizeObserver(resize);
    const restorePoster = () => {
      renderer = undefined;
      element.removeAttribute("data-rolling");
    };
    cloudCanvas?.addEventListener("webglcontextlost", restorePoster);
    viewport.observe(element);
    dimensions.observe(element);
    document.addEventListener("visibilitychange", playback);
    reduced.addEventListener("change", playback);
    resize();
    playback();

    if (cloudCanvas) {
      const artwork = new Image();
      artwork.crossOrigin = "anonymous";
      artwork.src = source;
      void artwork.decode().then(() => {
        image = artwork;
        startRolling();
      }).catch(() => {
        // The poster and the separate 2D weather effect stay available.
      });
    }
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      dimensions.disconnect();
      viewport.disconnect();
      document.removeEventListener("visibilitychange", playback);
      reduced.removeEventListener("change", playback);
      cloudCanvas?.removeEventListener("webglcontextlost", restorePoster);
      renderer?.dispose();
      element.removeAttribute("data-rolling");
    };
  }, [animate, emitter, material, profile, scene, source, usePoster]);

  return (
    <div className={`city-weather-mural ${className}`} data-weather-art={profile.art}
      data-mural-night={night || undefined}>
      <div className="city-weather-mural-stage" ref={stage}
        data-mural-renderer={usePoster ? "canvas2d" : undefined}
        style={usePoster ? { "--mural-paper": paper } as CSSProperties : undefined}>
        <img className="city-weather-mural-poster" src={source} alt="" draggable={false} decoding="async" crossOrigin="anonymous" loading={animate ? "eager" : "lazy"} />
        {animate && <>
          {!usePoster && <canvas className="city-weather-mural-cloud" ref={cloud} />}
          <canvas className="city-weather-mural-fx" ref={weather} />
        </>}
      </div>
    </div>
  );
}
