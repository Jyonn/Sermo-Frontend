import type { WeatherCondition } from "../lib/cityWeather";
import { useI18n } from "../lib/language";

const samples = {
  sunny: { code: 0, daylight: true, icon: "sunny" },
  night: { code: 0, daylight: false, icon: "dark_mode" },
  cloudy: { code: 3, daylight: true, icon: "cloud" },
  fog: { code: 45, daylight: true, icon: "foggy" },
  rain: { code: 63, daylight: true, icon: "rainy" },
  snow: { code: 73, daylight: true, icon: "ac_unit" },
  storm: { code: 95, daylight: true, icon: "thunderstorm" },
} as const;

export type ChatWeatherSample = keyof typeof samples | "live";
const choices = ["live", ...Object.keys(samples) as Array<keyof typeof samples>] as const;

export function chatWeatherSample(sample: ChatWeatherSample): WeatherCondition | null {
  if (sample === "live") return null;
  const { code, daylight } = samples[sample];
  return { code, daylight, expires_at: Number.MAX_SAFE_INTEGER };
}

export function ChatWeatherOptions({ sample, onSample }: {
  sample: ChatWeatherSample;
  onSample: (sample: ChatWeatherSample) => void;
}) {
  const { t } = useI18n();
  return <div className="chat-weather-options">
    <fieldset>
      <legend>{t("weather.previewTitle")}</legend>
      <div className="chat-weather-samples">
        {choices.map(choice => <button type="button" key={choice} aria-pressed={sample === choice} onClick={() => onSample(choice)}>
          <span className="material-symbols-outlined" aria-hidden="true">{choice === "live" ? "my_location" : samples[choice].icon}</span>
          {t(`weather.sample.${choice}`)}
        </button>)}
      </div>
    </fieldset>
  </div>;
}
