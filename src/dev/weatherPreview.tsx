import { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { WeatherArtwork } from "../components/WeatherArtwork";
import { dunhuangWeatherStyle, persianWeatherStyle } from "./weatherEastStyles";
import { mosaicWeatherStyle } from "./weatherHistoricStyles";
import { scenarioArtwork } from "./weatherScenarioArt";
import { scenarioPalette, weatherGroups, weatherScenarios } from "./weatherScenarios";
import "./weatherPreview.css";

const styles = [
  { style: dunhuangWeatherStyle, material: "mural" },
  { style: persianWeatherStyle, material: "miniature" },
  { style: mosaicWeatherStyle, material: "mosaic" },
] as const;

const sources = [
  { name: "和风天气", href: "https://dev.qweather.com/docs/api/weather/weather-conditions/" },
  { name: "Open-Meteo", href: "https://open-meteo.com/en/docs#weather_variable_documentation" },
  { name: "Apple WeatherKit", href: "https://developer.apple.com/documentation/weatherkit/weathercondition" },
  { name: "OpenWeather", href: "https://openweathermap.org/api/weather-conditions" },
  { name: "WeatherAPI", href: "https://www.weatherapi.com/docs/weather-icons/" },
];

function WeatherPreview() {
  const [groupIndex, setGroupIndex] = useState(0);
  const [remembered, setRemembered] = useState<Record<string, string>>({ sky: "cloudy" });
  const [daylight, setDaylight] = useState(true);
  const [animate, setAnimate] = useState(true);
  const group = weatherGroups[groupIndex];
  const weather = group.choices.find(choice => choice.id === remembered[group.id]) ?? group.choices[0];
  const selectWeather = (id: string) => setRemembered(value => ({ ...value, [group.id]: id }));
  const palette = scenarioPalette(weather, daylight);
  const scenes = useMemo(() => styles.map(({ style, material }) => scenarioArtwork(style, material, weather)), [weather]);
  const playWeather = animate && weather.figure.type !== "unavailable";

  return (
    <main className="weather-studio" data-night={!daylight || undefined}>
      <header className="weather-studio-head">
        <div>
          <p className="weather-studio-brand">Frienden 友间</p>
          <h1>纸上天气</h1>
          <p>{weatherScenarios.length} 种天气场景 · 聊天背景与头像框</p>
        </div>
        <div className="weather-studio-time">
          <button aria-pressed={!daylight} onClick={() => setDaylight(value => !value)} type="button">{daylight ? "切换夜间" : "切换白天"}</button>
          <button aria-pressed={!animate} onClick={() => setAnimate(value => !value)} type="button">{animate ? "暂停动效" : "播放动效"}</button>
        </div>
      </header>
      <div className="weather-studio-toolbar">
        <div aria-label="天气分类" className="weather-studio-categories" role="group">
          {weatherGroups.map(({ id, label }, index) => (
            <button aria-pressed={groupIndex === index} key={id} onClick={() => setGroupIndex(index)} type="button">{label}</button>
          ))}
        </div>
        <div aria-label="天气现象" className="weather-studio-kinds" role="group">
          {group.choices.map(choice => (
            <button aria-pressed={weather.id === choice.id} key={choice.id} onClick={() => selectWeather(choice.id)} type="button">{choice.label}</button>
          ))}
        </div>
        <label className="weather-studio-mobile-choice">
          <span>天气现象</span>
          <select value={weather.id} onChange={event => selectWeather(event.target.value)}>
            {group.choices.map(choice => <option key={choice.id} value={choice.id}>{choice.label}</option>)}
          </select>
        </label>
      </div>
      <div className="weather-studio-scenes">
        {scenes.map(style => (
          <article className="weather-studio-scene" key={style.id}>
            <div className="weather-studio-illustration">
              <WeatherArtwork style={style} kind={weather.family} palette={palette} daylight={daylight} animate={playWeather} />
              <div className="weather-studio-message">
                <div className="weather-studio-portrait">
                  <span aria-hidden="true">友</span>
                  <WeatherArtwork style={style} kind={weather.family} palette={palette} daylight={daylight} mode="frame" animate={playWeather} />
                </div>
                <span>{weather.label}</span>
              </div>
            </div>
            <header className="weather-studio-caption">
              <h2>{style.name}</h2><span>{style.detail}</span>
            </header>
          </article>
        ))}
      </div>
      <footer className="weather-studio-sources">
        <details>
          <summary>天气分类来源</summary>
          <p>各平台的近义描述和强度区间合并为可对照的场景，昼夜使用同一场景的两套配色。现有城市实况由 Open-Meteo 提供，接口当前返回六类。预览可手动查看其余场景。</p>
          <div>{sources.map(source => <a key={source.name} href={source.href} target="_blank" rel="noreferrer">{source.name}</a>)}</div>
        </details>
      </footer>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<WeatherPreview />);
