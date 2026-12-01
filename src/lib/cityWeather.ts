export const weatherStyles = ["weather-ink", "weather-print", "weather-paper", "weather-pixel"] as const;
export type WeatherStyle = typeof weatherStyles[number];
export const weatherKinds = ["clear", "cloudy", "rain", "snow", "fog", "storm"] as const;
export type WeatherKind = typeof weatherKinds[number];

export interface WeatherCondition {
  kind: WeatherKind;
  daylight: boolean;
  expires_at: number;
}

export interface HomeCity {
  id: string;
  country_code: string;
  country: string;
  region: string;
  city?: string;
}

export function isWeatherStyle(value: unknown): value is WeatherStyle {
  return weatherStyles.some(style => style === value);
}

export function currentWeather(value: unknown): WeatherCondition | null {
  if (!value || typeof value !== "object") return null;
  const { kind, daylight, expires_at } = value as WeatherCondition;
  return weatherKinds.includes(kind) && typeof daylight === "boolean" && Number.isFinite(expires_at)
    && expires_at * 1000 > Date.now() ? { kind, daylight, expires_at } : null;
}

export function homeCityLabel(place: HomeCity, language: string) {
  if (place.city) return place.region === place.city ? place.city : `${place.region} · ${place.city}`;
  const country = new Intl.DisplayNames([language], { type: "region", fallback: "none" }).of(place.country_code) ?? place.country;
  return place.region === country || place.region === place.country || ["HK", "MO", "SG"].includes(place.country_code)
    ? place.region : `${place.region} · ${country}`;
}
