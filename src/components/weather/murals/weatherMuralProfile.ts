import { isWeatherStyle, type WeatherBackgroundStyle, type WeatherStyle } from "../../../lib/cityWeather";
import type { WeatherScenario } from "../weatherScenarios";
import type { MuralMaterial, MuralProfile, MuralTheme } from "./types";

const materials: Record<WeatherBackgroundStyle, { theme: MuralTheme; material: MuralMaterial }> = {
  "weather-mosaic": { theme: "mosaic", material: 0 },
  "weather-dunhuang": { theme: "dunhuang", material: 1 },
  "weather-persian": { theme: "persian", material: 2 },
};

export function muralMaterial(theme: WeatherBackgroundStyle | WeatherStyle) {
  return isWeatherStyle(theme) ? null : materials[theme];
}

export function weatherMuralProfile({ figure, family }: WeatherScenario, daylight: boolean): MuralProfile | null {
  switch (figure.type) {
    case "unavailable":
    case "vortex":
      return null;
    case "sky":
      return {
        art: figure.cover < 4 ? daylight ? "sun" : "night" : "fog",
        sun: daylight && figure.cover < 4 ? figure.cover === 1 ? .76 : .43 : undefined,
        moon: !daylight && figure.cover < 4,
        air: figure.cover > 1 ? { kind: "mist", amount: figure.cover === 4 ? .35 : .24 } : undefined,
      };
    case "fall": {
      const { particles, amount, wind, passing, frost, background } = figure;
      const thunder = background === "thunder";
      const sun = daylight && background === "sun" ? .67 : undefined;
      const snowy = particles.some(particle => particle === "flake" || particle === "snow-grain");
      const mixed = snowy && particles.includes("rain");
      const art = thunder ? "storm" : sun ? "sun" : frost || mixed || particles.includes("drizzle") ? "fog" :
        snowy ? "snow" : family === "storm" ? "fog" : "rain";
      return {
        art, sun, thunder,
        fall: { kinds: particles, amount, wind, passing, frost },
        air: frost ? { kind: "mist", amount: .32, frost: true } : undefined,
      };
    }
    case "air":
      return {
        art: "fog",
        air: {
          kind: figure.particles === "dust" ? "dust" : figure.band === "smoke" ? "smoke" : figure.band === "fog" ? "fog" : "mist",
          amount: figure.amount,
          frost: figure.frost,
        },
        fall: figure.particles ? { kinds: [figure.particles], amount: figure.amount, wind: figure.wind } : undefined,
      };
    case "thunder":
      return { art: "storm", thunder: true };
    case "temperature":
      return figure.frozen
        ? { art: "fog", air: { kind: "mist", amount: .58, frost: true }, fall: { kinds: ["ice"], amount: .51 } }
        : { art: daylight ? "sun" : "night", sun: daylight ? 1.16 : undefined, moon: !daylight };
    case "original":
      switch (family) {
        case "clear": return daylight ? { art: "sun", sun: 1 } : { art: "night", moon: true };
        case "cloudy": return { art: "fog", air: { kind: "mist", amount: .32 } };
        case "rain": return { art: "rain", fall: { kinds: ["rain"], amount: 1 } };
        case "snow": return { art: "snow", fall: { kinds: ["flake"], amount: 1 } };
        case "fog": return { art: "fog", air: { kind: "fog", amount: 1.19 } };
        case "storm": return { art: "storm", thunder: true, fall: { kinds: ["rain"], amount: 1.15 } };
      }
  }
}
