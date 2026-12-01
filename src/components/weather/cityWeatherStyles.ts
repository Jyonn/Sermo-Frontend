import type { WeatherBackgroundStyle } from "../../lib/cityWeather";
import { dunhuangWeatherStyle, persianWeatherStyle } from "./weatherEastStyles";
import { mosaicWeatherStyle } from "./weatherRomanMosaic";
import { scenarioArtwork } from "./weatherScenarioArt";

export const cityWeatherStyles = {
  "weather-dunhuang": { style: dunhuangWeatherStyle, material: "mural" },
  "weather-persian": { style: persianWeatherStyle, material: "miniature" },
  "weather-mosaic": { style: mosaicWeatherStyle, material: "mosaic" },
} as const satisfies Record<WeatherBackgroundStyle, {
  style: Parameters<typeof scenarioArtwork>[0];
  material: Parameters<typeof scenarioArtwork>[1];
}>;
