import { useState } from "react";
import { createRoot } from "react-dom/client";
import { WeatherArtwork } from "../components/WeatherArtwork";
import type { WeatherArtRecipe } from "../components/weatherPainting";
import { weatherKinds, type WeatherKind, type WeatherStyle } from "../lib/cityWeather";
import { eastWeatherStyles } from "./weatherEastStyles";
import { historicWeatherStyles } from "./weatherHistoricStyles";
import { modernWeatherStyles } from "./weatherModernStyles";
import { satelliteWeatherStyle } from "./weatherSatelliteStyle";
import "./weatherPreview.css";

const kinds: Record<WeatherKind, string> = {
  clear: "晴", cloudy: "多云", rain: "雨", snow: "雪", fog: "雾", storm: "雷雨",
};
type Scene = { style: WeatherStyle | WeatherArtRecipe; name: string; detail: string };

const originalScenes: Scene[] = [
  { style: "weather-ink", name: "水墨", detail: "晕染 · 平视远空" },
  { style: "weather-paper", name: "工笔", detail: "细线 · 仰望天顶" },
  { style: "weather-print", name: "木刻", detail: "刀痕 · 俯看云层" },
  { style: "weather-pixel", name: "剪纸", detail: "纸层 · 近看积云" },
];
const newScenes: Scene[] = [
  ...eastWeatherStyles, ...historicWeatherStyles, ...modernWeatherStyles, satelliteWeatherStyle,
].map(style => ({ style, name: style.name, detail: style.detail }));

const galleries = [
  { id: "new", label: "新增十种", scenes: newScenes },
  { id: "original", label: "原有四种", scenes: originalScenes },
  { id: "all", label: "全部画法", scenes: [...newScenes, ...originalScenes] },
];
const messages: Record<WeatherKind, string> = {
  clear: "天晴了。", cloudy: "抬头看云。", rain: "听，下雨了。",
  snow: "外面飘雪了。", fog: "今早起了雾。", storm: "远处在打雷。",
};

function WeatherPreview() {
  const [weather, setWeather] = useState<WeatherKind>("cloudy");
  const [daylight, setDaylight] = useState(true);
  const [animate, setAnimate] = useState(true);
  const [gallery, setGallery] = useState(0);
  return (
    <main className="weather-studio" data-night={!daylight || undefined}>
      <header className="weather-studio-head">
        <div>
          <p className="weather-studio-brand">Frienden 友间</p>
          <h1>纸上天气</h1>
          <p>聊天背景与头像框</p>
        </div>
        <div className="weather-studio-time">
          <button aria-pressed={!daylight} onClick={() => setDaylight(value => !value)} type="button">{daylight ? "切换夜间" : "切换白天"}</button>
          <button aria-pressed={!animate} onClick={() => setAnimate(value => !value)} type="button">{animate ? "暂停动效" : "播放动效"}</button>
        </div>
      </header>
      <div className="weather-studio-toolbar">
        <div aria-label="预览天气" className="weather-studio-kinds" role="group">
          {weatherKinds.map(kind => <button aria-pressed={weather === kind} key={kind} onClick={() => setWeather(kind)} type="button">{kinds[kind]}</button>)}
        </div>
        <div aria-label="画法分组" className="weather-studio-gallery" role="group">
          {galleries.map(({ label }, index) => <button aria-pressed={gallery === index} key={label} onClick={() => setGallery(index)} type="button">{label}</button>)}
        </div>
      </div>
      <div className="weather-studio-scenes" data-gallery={galleries[gallery].id}>
        {galleries[gallery].scenes.map(({ style, name, detail }) => (
          <article className="weather-studio-scene" key={typeof style === "string" ? style : style.id}>
            <div className="weather-studio-illustration">
              <WeatherArtwork style={style} kind={weather} daylight={daylight} animate={animate} />
              <div className="weather-studio-message">
                <div className="weather-studio-portrait">
                  <span aria-hidden="true">友</span>
                  <WeatherArtwork style={style} kind={weather} daylight={daylight} mode="frame" animate={animate} />
                </div>
                <span>{messages[weather]}</span>
              </div>
            </div>
            <header className="weather-studio-caption">
              <h2>{name}</h2><span>{detail}</span>
            </header>
          </article>
        ))}
      </div>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<WeatherPreview />);
