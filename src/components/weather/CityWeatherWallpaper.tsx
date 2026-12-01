import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { isWeatherStyle, type WeatherBackgroundStyle, type WeatherCondition, type WeatherStyle } from "../../lib/cityWeather";
import { WeatherArtwork } from "../WeatherArtwork";
import { rgba } from "../weatherPainting";
import { cityWeatherStyles } from "./cityWeatherStyles";
import { scenarioArtwork } from "./weatherScenarioArt";
import { cityWeatherScenario, scenarioPalette } from "./weatherScenarios";

type Theme = WeatherBackgroundStyle | WeatherStyle;
const weatherTransitionMs = 1200;

function weatherScene(theme: Theme, code: number | undefined, kind: WeatherCondition["kind"], daylight: boolean, sample: boolean) {
  const scenario = cityWeatherScenario({ code, kind }, sample);
  const palette = scenarioPalette(scenario, daylight);
  const recipe = isWeatherStyle(theme) ? undefined : cityWeatherStyles[theme];
  return {
    key: `${theme}:${code ?? kind ?? (sample ? "sample" : "unknown")}:${daylight}`,
    style: recipe ? scenarioArtwork(recipe.style, recipe.material, scenario) : theme as WeatherStyle,
    kind: scenario.family,
    daylight,
    palette,
    hasArt: scenario.figure.type !== "unavailable",
  };
}

type WeatherScene = ReturnType<typeof weatherScene>;

export function CityWeatherWallpaper({ theme, weather, sample = false, animate = true }: {
  theme: Theme;
  weather?: WeatherCondition | null;
  sample?: boolean;
  animate?: boolean;
}) {
  const { code, kind, daylight = true } = weather ?? {};
  const scene = useMemo(() => weatherScene(theme, code, kind, daylight, sample), [theme, code, kind, daylight, sample]);
  const [transition, setTransition] = useState<{ current: WeatherScene; previous?: WeatherScene }>({ current: scene });
  if (transition.current.key !== scene.key) {
    setTransition({
      current: scene,
      // Missing data can mean the current account or its selected city changed.
      // Only fade old artwork out when a new report is actually available.
      previous: animate && (weather || sample) && transition.current.hasArt ? transition.current : undefined,
    });
  }
  const { current, previous } = transition;
  useEffect(() => {
    if (!previous) return;
    const clear = window.setTimeout(() => setTransition(value => value.current === current ? { current } : value), weatherTransitionMs);
    return () => window.clearTimeout(clear);
  }, [previous, current]);

  return (
    <div
      aria-hidden="true"
      className={`city-weather-wallpaper${animate ? "" : " is-still"}`}
      data-weather-code={code}
      data-weather-night={!current.daylight || undefined}
      style={{
        "--weather-paper": rgba(current.palette.paper, 1),
        "--weather-transition": `${weatherTransitionMs}ms`,
      } as CSSProperties}
    >
      {(previous ? [previous, current] : [current]).map(layer => layer.hasArt && (
        <WeatherArtwork
          key={layer.key}
          style={layer.style}
          kind={layer.kind}
          daylight={layer.daylight}
          palette={layer.palette}
          animate={animate}
          transparent
          className={layer === previous ? "city-weather-exiting" : "city-weather-entering"}
        />
      ))}
    </div>
  );
}
