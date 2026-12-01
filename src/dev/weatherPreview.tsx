import { useState } from "react";
import { createRoot } from "react-dom/client";
import { WeatherArtwork } from "../components/WeatherArtwork";
import { weatherKinds, type WeatherKind, type WeatherStyle } from "../lib/cityWeather";
import "./weatherPreview.css";

const kinds: Record<WeatherKind, string> = {
  clear: "晴", cloudy: "多云", rain: "雨", snow: "雪", fog: "雾", storm: "雷雨",
};
const scenes: { style: WeatherStyle; name: string; angle: string }[] = [
  { style: "weather-ink", name: "水墨", angle: "平视远空" },
  { style: "weather-paper", name: "工笔", angle: "仰望天顶" },
  { style: "weather-print", name: "木刻", angle: "俯看云层" },
  { style: "weather-pixel", name: "剪纸", angle: "近看积云" },
];
const messages: Record<WeatherKind, string> = {
  clear: "天晴了。", cloudy: "抬头看云。", rain: "听，下雨了。",
  snow: "外面飘雪了。", fog: "今早起了雾。", storm: "远处在打雷。",
};

function WeatherPreview() {
  const [weather, setWeather] = useState<WeatherKind>("cloudy");
  const [daylight, setDaylight] = useState(true);
  const [animate, setAnimate] = useState(true);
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
      <div aria-label="预览天气" className="weather-studio-kinds" role="group">
        {weatherKinds.map(kind => <button aria-pressed={weather === kind} key={kind} onClick={() => setWeather(kind)} type="button">{kinds[kind]}</button>)}
      </div>
      <div className="weather-studio-scenes">
        {scenes.map(({ style, name, angle }) => (
          <article className="weather-studio-scene" data-weather-style={style} key={style}>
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
              <h2>{name}</h2><span>{angle}</span>
            </header>
          </article>
        ))}
      </div>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<WeatherPreview />);
