import { useState } from "react";
import { createRoot } from "react-dom/client";
import { WeatherArtwork } from "../components/WeatherArtwork";
import { weatherKinds, weatherStyles, type WeatherKind, type WeatherStyle } from "../lib/cityWeather";
import "./weatherPreview.css";

const kinds: Record<WeatherKind, string> = {
  clear: "晴", cloudy: "多云", rain: "雨", snow: "雪", fog: "雾", storm: "雷雨",
};
const scenes: Record<WeatherStyle, { name: string; kind: WeatherKind; sample: string }> = {
  "weather-ink": { name: "云山 · 淡墨", kind: "clear", sample: "云开了，出去走走？" },
  "weather-print": { name: "碧水 · 青绿", kind: "rain", sample: "舟刚过江心。" },
  "weather-paper": { name: "风竹 · 白描", kind: "snow", sample: "竹叶上落了雪。" },
  "weather-pixel": { name: "长瀑 · 飞白", kind: "fog", sample: "在这里能听见瀑声。" },
};

function WeatherPreview() {
  const [weather, setWeather] = useState<WeatherKind | "mixed">("mixed");
  const [daylight, setDaylight] = useState(true);
  const [animate, setAnimate] = useState(true);
  return (
    <main className="weather-studio" data-night={!daylight || undefined}>
      <header className="weather-studio-head">
        <div>
          <p className="weather-studio-brand">Frienden 友间</p>
          <h1>山水天气</h1>
          <p>聊天背景与头像框</p>
        </div>
        <div className="weather-studio-time">
          <button aria-pressed={!daylight} onClick={() => setDaylight(value => !value)} type="button">{daylight ? "切换夜间" : "切换白天"}</button>
          <button aria-pressed={!animate} onClick={() => setAnimate(value => !value)} type="button">{animate ? "暂停动效" : "播放动效"}</button>
        </div>
      </header>
      <div aria-label="预览天气" className="weather-studio-kinds" role="group">
        <button aria-pressed={weather === "mixed"} onClick={() => setWeather("mixed")} type="button">天气一览</button>
        {weatherKinds.map(kind => <button aria-pressed={weather === kind} key={kind} onClick={() => setWeather(kind)} type="button">{kinds[kind]}</button>)}
      </div>
      <div className="weather-studio-scenes">
        {weatherStyles.map(style => {
          const scene = scenes[style];
          const kind = weather === "mixed" ? scene.kind : weather;
          return (
            <article className="weather-studio-scene" data-weather-style={style} key={style}>
              <div className="weather-studio-illustration">
                <WeatherArtwork style={style} kind={kind} daylight={daylight} animate={animate} />
                <div className="weather-studio-message">
                  <div className="weather-studio-portrait">
                    <span aria-hidden="true">友</span>
                    <WeatherArtwork style={style} kind={kind} daylight={daylight} mode="frame" animate={animate} />
                  </div>
                  <span>{scene.sample}</span>
                </div>
              </div>
              <header className="weather-studio-caption">
                <h2>{scene.name}</h2><span>{kinds[kind]}</span>
              </header>
            </article>
          );
        })}
      </div>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<WeatherPreview />);
