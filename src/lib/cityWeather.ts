export const weatherStyles = ["weather-ink", "weather-print", "weather-paper", "weather-pixel"] as const;
export type WeatherStyle = typeof weatherStyles[number];
export const weatherBackgroundStyles = ["weather-dunhuang", "weather-persian", "weather-mosaic"] as const;
export type WeatherBackgroundStyle = typeof weatherBackgroundStyles[number];
export const weatherKinds = ["clear", "cloudy", "rain", "snow", "fog", "storm"] as const;
export type WeatherKind = typeof weatherKinds[number];

export type WeatherCondition = {
  daylight: boolean;
  expires_at: number;
} & ({ code: number; kind?: never } | { kind: WeatherKind; code?: never });

export interface HomeCity {
  id: string;
  country_code: string;
  country: string;
  region: string;
  city?: string;
}

export interface ChatWeatherCity {
  source: "self" | "custom" | "shared";
  city: HomeCity | null;
  shared_city: HomeCity | null;
  pending_request_id: number | null;
  weather: WeatherCondition | null;
}

export type ChatWeatherReply = { action: "decline" } | { action: "home" | "location"; city_id: string };

export function isWeatherStyle(value: unknown): value is WeatherStyle {
  return weatherStyles.some(style => style === value);
}

export function isWeatherBackgroundStyle(value: unknown): value is WeatherBackgroundStyle | WeatherStyle {
  return isWeatherStyle(value) || weatherBackgroundStyles.some(style => style === value);
}

export function currentWeather(value: unknown): WeatherCondition | null {
  if (!value || typeof value !== "object") return null;
  const { code, kind, daylight, expires_at } = value as Partial<WeatherCondition>;
  if (typeof daylight !== "boolean" || typeof expires_at !== "number" || !Number.isFinite(expires_at)
    || expires_at * 1000 <= Date.now()) return null;
  if (typeof code === "number" && Number.isInteger(code) && code >= 0 && code <= 99) return { code, daylight, expires_at };
  return code === undefined && kind && weatherKinds.includes(kind) ? { kind, daylight, expires_at } : null;
}

export function homeCityLabel(place: HomeCity, language: string) {
  if (place.city) return place.region === place.city ? place.city : `${place.region} · ${place.city}`;
  const country = new Intl.DisplayNames([language], { type: "region", fallback: "none" }).of(place.country_code) ?? place.country;
  return place.region === country || place.region === place.country || ["HK", "MO", "SG"].includes(place.country_code)
    ? place.region : `${place.region} · ${country}`;
}
