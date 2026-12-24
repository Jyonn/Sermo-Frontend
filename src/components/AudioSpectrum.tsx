import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { AUDIO_SPECTRUM_WINDOW_SIZE, tapPlaybackSpectrum } from "../lib/audioSpectrum";
import { createSpectrumAnalyzer } from "../vendor/apple-like-waves/analyzer";
import { CapsuleMetrics } from "../vendor/apple-like-waves/geometry";
import { CapsuleSpringFollower } from "../vendor/apple-like-waves/spring";
import "./AudioSpectrum.css";

export function AudioSpectrum({ analyser, active, bands = 12, sample }: {
  analyser: AnalyserNode | null;
  active: boolean;
  bands?: number;
  sample?: (levels: number[]) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const spring = useMemo(() => new CapsuleSpringFollower(bands), [bands]);
  const idle = useMemo(() => Array<number>(bands).fill(0), [bands]);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;

    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const pcm = new Float32Array(AUDIO_SPECTRUM_WINDOW_SIZE);
    const sampled = Array<number>(bands).fill(0);
    const spectrum = analyser ? createSpectrumAnalyzer({ bandCount: bands, sampleRate: analyser.context.sampleRate }) : null;
    let pending = 0;
    let previous = 0;
    let width = 0;
    let height = 0;
    let metrics = CapsuleMetrics.centered(0, 0, bands);

    function draw(levels: readonly number[]) {
      if (!context || !element || !width || !height) return;
      context.clearRect(0, 0, width, height);
      context.fillStyle = getComputedStyle(element).color;
      context.beginPath();
      for (let index = 0; index < bands; index++) {
        const bar = metrics.frame(index, levels[index]);
        const radius = Math.min(bar.width, bar.height) / 2;
        context.roundRect(bar.x, bar.y, bar.width, bar.height, radius);
      }
      context.fill();
    }

    function frame(timestamp: number) {
      pending = 0;
      if (document.hidden || reduced.matches) {
        spring.reset();
        draw(idle);
        previous = 0;
        return;
      }
      const dt = previous ? Math.min((timestamp - previous) / 1000, 1 / 30) : 1 / 60;
      previous = timestamp;
      const live = active && analyser?.context.state === "running" && spectrum;
      let levels = idle;
      if (active && sample) {
        sample(sampled);
        levels = sampled;
      } else if (live) {
        analyser.getFloatTimeDomainData(pcm);
        live.pushSamples(pcm);
        levels = live.step(dt);
      }
      draw(spring.step(levels, dt));
      if ((active && sample) || live || !spring.isSettled(idle)) wake();
      else previous = 0;
    }

    function wake() {
      if (!pending && width && height) pending = requestAnimationFrame(frame);
    }

    function resize() {
      if (!context || !element) return;
      width = element.clientWidth;
      height = element.clientHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const slot = Math.min(width / bands, 9);
      metrics = CapsuleMetrics.centered(width, height, bands, slot * 0.48, slot * 0.52);
      draw(reduced.matches ? idle : spring.positions);
      if (width && height) wake();
    }

    const observer = new ResizeObserver(resize);
    observer.observe(element);
    reduced.addEventListener("change", wake);
    document.addEventListener("visibilitychange", wake);
    analyser?.context.addEventListener("statechange", wake);
    resize();
    return () => {
      cancelAnimationFrame(pending);
      observer.disconnect();
      reduced.removeEventListener("change", wake);
      document.removeEventListener("visibilitychange", wake);
      analyser?.context.removeEventListener("statechange", wake);
    };
  }, [active, analyser, bands, idle, sample, spring]);

  return <canvas aria-hidden="true" className="audio-spectrum" ref={canvas} />;
}

export function PlaybackSpectrum({ audio, active }: {
  audio: RefObject<HTMLAudioElement> | undefined;
  active: boolean;
}) {
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  useEffect(() => {
    const element = audio?.current;
    if (!active || !element) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let stop: ReturnType<typeof tapPlaybackSpectrum>;
    function updateCapture() {
      if (document.hidden || reduced.matches) {
        stop?.();
        stop = undefined;
        setAnalyser(null);
      } else if (!stop && element) {
        stop = tapPlaybackSpectrum(element, setAnalyser);
      }
    }
    updateCapture();
    reduced.addEventListener("change", updateCapture);
    document.addEventListener("visibilitychange", updateCapture);
    return () => {
      reduced.removeEventListener("change", updateCapture);
      document.removeEventListener("visibilitychange", updateCapture);
      stop?.();
      setAnalyser(null);
    };
  }, [active, audio]);
  return <AudioSpectrum analyser={analyser} active={active} bands={8} />;
}
