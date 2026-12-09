import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { currentWeather, isWeatherStyle, type WeatherBackgroundStyle, type WeatherCondition, type WeatherStyle } from "../../lib/cityWeather";
import { useI18n } from "../../lib/language";
import { WeatherArtwork } from "../WeatherArtwork";
import { rgba } from "../weatherPainting";
import { cityWeatherStyles } from "./cityWeatherStyles";
import { WeatherMural } from "./murals/WeatherMural";
import { muralArtwork } from "./murals/artwork.js";
import { loadMuralSource, muralAssetSource, warmMuralTheme } from "./murals/muralCache";
import type { MuralArt, MuralTheme } from "./murals/types";
import { muralMaterial, weatherMuralProfile } from "./murals/weatherMuralProfile";
import { scenarioArtwork } from "./weatherScenarioArt";
import { cityWeatherScenario, scenarioPalette, type WeatherScenario } from "./weatherScenarios";

type Theme = WeatherBackgroundStyle | WeatherStyle;
const weatherTransitionMs = 1200;

const muralPaper: Record<MuralTheme, Record<MuralArt, string>> = {
  dunhuang: { fog: "#b5b696", night: "#305e5d", rain: "#b2b395", snow: "#bdbac2", storm: "#3f3f51", sun: "#dfbc8d" },
  mosaic: { fog: "#9b9c88", night: "#113e49", rain: "#94977c", snow: "#959a9b", storm: "#1f242a", sun: "#c8a481" },
  persian: { fog: "#b9bb7b", night: "#024261", rain: "#b7b984", snow: "#d1d8e1", storm: "#282f5b", sun: "#f5c984" },
};

function weatherScene(theme: Theme, code: number | undefined, kind: WeatherCondition["kind"], daylight: boolean, sample: boolean, preview?: WeatherScenario) {
  const scenario = preview ?? cityWeatherScenario({ code, kind }, sample);
  const palette = scenarioPalette(scenario, daylight);
  const recipe = isWeatherStyle(theme) ? undefined : cityWeatherStyles[theme];
  const material = muralMaterial(theme);
  const profile = material && weatherMuralProfile(scenario, daylight);
  let mural;
  if (profile && material) {
    const source = muralAssetSource(material.theme, profile.art);
    if (source) {
      const scene = muralArtwork[material.theme][profile.art];
      mural = {
        profile, scene, source,
        material: material.material,
        emitter: scene.weather,
        night: !daylight && profile.art !== "storm",
        paper: muralPaper[material.theme][profile.art],
      };
    }
  }
  return {
    key: `${theme}:${preview?.id ?? code ?? kind ?? (sample ? "sample" : "unknown")}:${daylight}`,
    style: recipe ? scenarioArtwork(recipe.style, recipe.material, scenario) : theme as WeatherStyle,
    kind: scenario.family,
    daylight,
    palette,
    hasArt: scenario.figure.type !== "unavailable",
    mural,
  };
}

type WeatherScene = ReturnType<typeof weatherScene>;

export function CityWeatherWallpaper({ theme, weather, cityLabel, sample = false, animate = true, preview, preloadWeather = false }: {
  theme: Theme;
  weather?: WeatherCondition | null;
  cityLabel?: string;
  sample?: boolean;
  animate?: boolean;
  preview?: { scenario: WeatherScenario; daylight: boolean };
  preloadWeather?: boolean;
}) {
  const { language } = useI18n();
  const { code, kind, daylight = preview?.daylight ?? true } = weather ?? {};
  const previewScenario = preview?.scenario;
  const scene = useMemo(() => weatherScene(theme, code, kind, daylight, sample, previewScenario), [theme, code, kind, daylight, sample, previewScenario]);
  const [transition, setTransition] = useState<{ current?: WeatherScene; previous?: WeatherScene }>(() => ({
    current: animate && scene.mural ? undefined : scene,
  }));
  const display = scene.hasArt ? transition : { current: scene };
  const { current, previous } = display;
  useEffect(() => {
    if (transition.current?.key === scene.key) return;
    let cancelled = false;
    const commit = (next: WeatherScene) => {
      if (!cancelled) setTransition(value => ({
        current: next,
        previous: animate && next.hasArt && value.current?.hasArt ? value.current : undefined,
      }));
    };
    if (animate && scene.mural) {
      const mural = scene.mural;
      void loadMuralSource(mural.source).then(
        source => commit({ ...scene, mural: { ...mural, source } }),
        () => commit({ ...scene, mural: undefined }),
      );
    } else commit(scene);
    return () => { cancelled = true; };
  }, [animate, scene, transition.current?.key]);
  useEffect(() => {
    if (!previous || !current) return;
    const clear = window.setTimeout(() => setTransition(value => value.current === current ? { current } : value), weatherTransitionMs);
    return () => window.clearTimeout(clear);
  }, [previous, current]);
  const activeTheme = preloadWeather && current?.mural && current.key.startsWith(`${theme}:`)
    ? muralMaterial(theme)?.theme : undefined;
  useEffect(() => {
    if (activeTheme) warmMuralTheme(activeTheme);
  }, [activeTheme]);

  const displayedScene = current ?? scene;
  const celsius = cityLabel ? currentWeather(weather)?.temperature_celsius : undefined;
  const temperature = celsius === undefined ? undefined : new Intl.NumberFormat(language, {
    style: "unit", unit: "celsius", unitDisplay: "narrow",
  }).format(Math.round(celsius) || 0);

  return (
    <div
      aria-hidden={!cityLabel || undefined}
      className={`city-weather-wallpaper${animate ? "" : " is-still"}`}
      data-weather-code={code}
      data-weather-night={!displayedScene.daylight || undefined}
      data-weather-mural={Boolean(displayedScene.mural) || undefined}
      style={{
        "--weather-paper": displayedScene.mural?.paper ?? rgba(displayedScene.palette.paper, 1),
        "--weather-transition": `${weatherTransitionMs}ms`,
      } as CSSProperties}
    >
      {(previous ? [previous, current] : [current]).map(layer => {
        if (!layer?.hasArt) return null;
        const layerClass = layer === previous ? "city-weather-exiting" : "city-weather-entering";
        return layer.mural
          ? <WeatherMural key={layer.key} {...layer.mural} animate={animate} className={layerClass} />
          : <WeatherArtwork key={layer.key} style={layer.style} kind={layer.kind} daylight={layer.daylight}
            palette={layer.palette} animate={animate} transparent className={layerClass} />;
      })}
      {cityLabel && <span className="city-weather-caption">
        <span className="city-weather-caption-city">{cityLabel}</span>
        {temperature && <><span aria-hidden="true">·</span><span className="city-weather-caption-temperature">{temperature}</span></>}
      </span>}
    </div>
  );
}
