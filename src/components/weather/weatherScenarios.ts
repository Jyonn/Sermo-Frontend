import { weatherPalette, type SkyPalette } from "../weatherPainting";
import type { WeatherCondition, WeatherKind } from "../../lib/cityWeather";

export type Particle = "rain" | "drizzle" | "flake" | "snow-grain" | "ice" | "hail" | "dust" | "ash";
export type Band = "mist" | "fog" | "haze" | "smoke" | "wind" | "heat";
type PaletteName = "frozen" | "sand" | "smoke" | "wind" | "heat" | "mixed" | "sunshower" | "neutral";

export type WeatherFigure =
  | { type: "original" }
  | { type: "sky"; cover: 1 | 2 | 4 }
  | { type: "fall"; particles: readonly Particle[]; amount: number; wind?: number; background?: "sun" | "cloud" | "thunder"; passing?: boolean; frost?: boolean }
  | { type: "air"; band: Band; amount: number; wind?: number; particles?: "dust" | "ash"; frost?: boolean }
  | { type: "thunder" }
  | { type: "vortex"; shape: "tropical" | "hurricane" | "tornado" }
  | { type: "temperature"; frozen: boolean }
  | { type: "unavailable" };

type WeatherChoice = {
  id: string;
  label: string;
  family: WeatherKind;
  figure: WeatherFigure;
  palette?: PaletteName;
};

function original(id: WeatherKind, label: string): WeatherChoice {
  return { id, label, family: id, figure: { type: "original" } };
}

function fall(id: string, label: string, family: WeatherKind, particles: readonly Particle[], amount: number,
  details: Omit<Extract<WeatherFigure, { type: "fall" }>, "type" | "particles" | "amount"> = {}, palette?: PaletteName): WeatherChoice {
  return { id, label, family, figure: { type: "fall", particles, amount, ...details }, palette };
}

function air(id: string, label: string, band: Band, amount: number, palette?: PaletteName,
  details: Omit<Extract<WeatherFigure, { type: "air" }>, "type" | "band" | "amount"> = {}): WeatherChoice {
  return { id, label, family: "fog", figure: { type: "air", band, amount, ...details }, palette };
}

// Compare conditions, not provider-specific wording. Severity ranges and localized
// shower probabilities share the closest strength or shower pattern in this atlas.
export const weatherGroups: { id: string; label: string; choices: WeatherChoice[] }[] = [
  {
    id: "sky", label: "晴与云", choices: [
      original("clear", "晴"),
      { id: "few-clouds", label: "少云", family: "clear", figure: { type: "sky", cover: 1 } },
      { id: "partly-cloudy", label: "晴间多云", family: "cloudy", figure: { type: "sky", cover: 2 } },
      original("cloudy", "多云"),
      { id: "overcast", label: "阴", family: "cloudy", figure: { type: "sky", cover: 4 } },
    ],
  },
  {
    id: "rain", label: "雨", choices: [
      fall("drizzle", "毛毛雨", "rain", ["drizzle"], .76),
      fall("light-rain", "小雨", "rain", ["rain"], .60),
      original("rain", "中雨"),
      fall("heavy-rain", "大雨", "rain", ["rain"], 1.52, { background: "cloud", wind: .33 }),
      fall("downpour", "暴雨", "rain", ["rain"], 2.05, { background: "cloud", wind: .61 }),
      fall("showers", "阵雨", "rain", ["rain"], 1.04, { background: "cloud", passing: true }),
      fall("strong-showers", "强阵雨", "rain", ["rain"], 1.82, { background: "cloud", passing: true, wind: .42 }),
      fall("sun-showers", "太阳雨", "rain", ["drizzle", "rain"], .82, { background: "sun", passing: true }, "sunshower"),
    ],
  },
  {
    id: "snow", label: "雪", choices: [
      fall("flurries", "小雪", "snow", ["flake"], .60),
      original("snow", "中雪"),
      fall("heavy-snow", "大雪", "snow", ["flake"], 1.60, { background: "cloud" }),
      fall("snowstorm", "暴雪", "snow", ["flake", "snow-grain"], 2.04, { background: "cloud", wind: .30 }),
      fall("snow-showers", "阵雪", "snow", ["flake"], 1.18, { background: "cloud", passing: true }),
      fall("sun-flurries", "晴时阵雪", "snow", ["flake"], .80, { background: "sun", passing: true }, "sunshower"),
      fall("snow-grains", "雪粒", "snow", ["snow-grain"], .93),
      fall("blowing-snow", "吹雪", "snow", ["flake", "snow-grain"], 1.18, { wind: 1.55 }),
      fall("blizzard", "暴风雪", "snow", ["flake", "snow-grain"], 2.1, { background: "cloud", wind: 2.15 }),
    ],
  },
  {
    id: "ice", label: "冰与混合降水", choices: [
      fall("sleet", "雨夹雪", "snow", ["rain", "flake"], 1.18, {}, "mixed"),
      fall("sleet-showers", "阵雨夹雪", "snow", ["rain", "flake"], 1.32, { background: "cloud", passing: true }, "mixed"),
      fall("freezing-drizzle", "冻毛毛雨", "rain", ["drizzle"], .78, { frost: true }, "frozen"),
      fall("freezing-rain", "冻雨", "rain", ["rain"], 1.15, { frost: true }, "frozen"),
      fall("ice-pellets", "冰粒", "snow", ["ice"], 1.07, {}, "frozen"),
      fall("ice-pellet-showers", "阵冰粒", "snow", ["ice"], 1.39, { background: "cloud", passing: true }, "frozen"),
      fall("hail", "冰雹", "storm", ["hail"], .96, { background: "cloud" }, "frozen"),
    ],
  },
  {
    id: "air", label: "雾、霾与沙尘", choices: [
      air("mist", "薄雾", "mist", .60),
      original("fog", "雾"),
      air("dense-fog", "浓雾", "fog", 1.62),
      air("freezing-fog", "冻雾", "fog", 1.05, "frozen", { frost: true }),
      air("haze", "霾", "haze", 1.07, "smoke"),
      air("smoke", "烟雾", "smoke", 1.26, "smoke", { particles: "ash", wind: .26 }),
      air("dust", "浮尘", "haze", .89, "sand", { particles: "dust" }),
      air("blowing-dust", "扬沙", "wind", 1.04, "sand", { particles: "dust", wind: 1.18 }),
      air("sandstorm", "沙尘暴", "wind", 1.9, "sand", { particles: "dust", wind: 2.18 }),
      air("ash", "火山灰", "smoke", .98, "smoke", { particles: "ash", wind: .70 }),
    ],
  },
  {
    id: "storms", label: "风与雷暴", choices: [
      air("breeze", "有风", "wind", .58, "wind", { wind: .58 }),
      air("windy", "大风", "wind", 1.20, "wind", { wind: 1.42 }),
      air("squall", "飑", "wind", 1.82, "wind", { wind: 2.36 }),
      { id: "thunder", label: "雷暴", family: "storm", figure: { type: "thunder" } },
      original("storm", "雷阵雨"),
      fall("severe-storm", "强雷暴", "storm", ["rain"], 1.85, { background: "thunder", wind: .87 }),
      fall("thunder-hail", "雷暴伴冰雹", "storm", ["rain", "hail"], 1.48, { background: "thunder", wind: .5 }),
      fall("thunder-snow", "雷雪", "snow", ["flake", "snow-grain"], 1.58, { background: "thunder", wind: .72 }),
      { id: "tropical-storm", label: "热带风暴", family: "storm", figure: { type: "vortex", shape: "tropical" } },
      { id: "hurricane", label: "台风／飓风", family: "storm", figure: { type: "vortex", shape: "hurricane" } },
      { id: "tornado", label: "龙卷风", family: "storm", figure: { type: "vortex", shape: "tornado" } },
    ],
  },
  {
    id: "other", label: "其他", choices: [
      { id: "hot", label: "高温", family: "clear", palette: "heat", figure: { type: "temperature", frozen: false } },
      { id: "frigid", label: "严寒", family: "snow", palette: "frozen", figure: { type: "temperature", frozen: true } },
      { id: "unavailable", label: "天气未知", family: "cloudy", palette: "neutral", figure: { type: "unavailable" } },
    ],
  },
];

export type WeatherScenario = WeatherChoice;
export const weatherScenarios = weatherGroups.flatMap(group => group.choices);
const byId = new Map(weatherScenarios.map(scenario => [scenario.id, scenario]));
const unavailable = byId.get("unavailable")!;

function withAmount(id: string, amount: number): WeatherScenario {
  const scenario = byId.get(id)!;
  if (scenario.figure.type !== "fall") throw new Error(`Invalid precipitation scenario: ${id}`);
  return { ...scenario, figure: { ...scenario.figure, amount } };
}

// Open-Meteo's WMO code table. Keep the source codes separate from the palette
// family, including different strengths of otherwise similar weather.
const providerScenarios: ReadonlyMap<number, WeatherScenario> = new Map([
  [0, byId.get("clear")!],
  [1, byId.get("few-clouds")!],
  [2, byId.get("partly-cloudy")!],
  [3, byId.get("overcast")!],
  [45, byId.get("fog")!],
  [48, byId.get("freezing-fog")!],
  [51, withAmount("drizzle", .55)],
  [53, byId.get("drizzle")!],
  [55, withAmount("drizzle", 1.28)],
  [56, byId.get("freezing-drizzle")!],
  [57, withAmount("freezing-drizzle", 1.34)],
  [61, byId.get("light-rain")!],
  [63, byId.get("rain")!],
  [65, byId.get("heavy-rain")!],
  [66, withAmount("freezing-rain", .72)],
  [67, withAmount("freezing-rain", 1.6)],
  [71, byId.get("flurries")!],
  [73, byId.get("snow")!],
  [75, byId.get("heavy-snow")!],
  [77, byId.get("snow-grains")!],
  [80, withAmount("showers", .71)],
  [81, byId.get("showers")!],
  [82, byId.get("strong-showers")!],
  [85, byId.get("snow-showers")!],
  [86, withAmount("snow-showers", 1.78)],
  [95, byId.get("storm")!],
  [96, withAmount("thunder-hail", 1.06)],
  [97, byId.get("severe-storm")!],
  [99, withAmount("thunder-hail", 1.93)],
]);

export function cityWeatherScenario(weather: Pick<WeatherCondition, "code" | "kind"> | null | undefined, sample = false) {
  if (weather?.code !== undefined) return providerScenarios.get(weather.code) ?? unavailable;
  if (weather?.kind) return byId.get(weather.kind) ?? unavailable;
  return sample ? byId.get("cloudy")! : unavailable;
}

const extraPalettes: Record<PaletteName, [SkyPalette, SkyPalette]> = {
  frozen: [
    { paper: [230, 243, 246], ink: [42, 95, 116], glaze: [161, 210, 221], accent: [93, 151, 180] },
    { paper: [29, 51, 66], ink: [174, 216, 232], glaze: [61, 117, 138], accent: [111, 190, 211] },
  ],
  sand: [
    { paper: [246, 229, 196], ink: [120, 76, 41], glaze: [213, 170, 103], accent: [170, 110, 57] },
    { paper: [58, 43, 35], ink: [226, 190, 140], glaze: [124, 88, 59], accent: [206, 148, 91] },
  ],
  smoke: [
    { paper: [231, 229, 224], ink: [77, 76, 82], glaze: [181, 177, 174], accent: [120, 115, 124] },
    { paper: [42, 41, 46], ink: [199, 194, 198], glaze: [99, 94, 105], accent: [154, 147, 161] },
  ],
  wind: [
    { paper: [231, 240, 230], ink: [68, 103, 86], glaze: [174, 205, 183], accent: [107, 145, 119] },
    { paper: [32, 49, 44], ink: [176, 209, 186], glaze: [70, 112, 98], accent: [126, 177, 152] },
  ],
  heat: [
    { paper: [251, 228, 202], ink: [140, 64, 39], glaze: [239, 174, 112], accent: [195, 83, 51] },
    { paper: [57, 37, 43], ink: [225, 172, 144], glaze: [116, 78, 78], accent: [222, 126, 91] },
  ],
  mixed: [
    { paper: [228, 238, 243], ink: [63, 87, 127], glaze: [177, 200, 222], accent: [115, 134, 180] },
    { paper: [37, 47, 64], ink: [174, 197, 228], glaze: [75, 105, 138], accent: [147, 163, 217] },
  ],
  sunshower: [
    { paper: [247, 240, 219], ink: [57, 99, 94], glaze: [166, 191, 173], accent: [186, 101, 50] },
    { paper: [39, 48, 49], ink: [171, 200, 184], glaze: [85, 122, 111], accent: [239, 214, 162] },
  ],
  neutral: [
    { paper: [238, 235, 231], ink: [83, 79, 77], glaze: [193, 186, 176], accent: [139, 125, 115] },
    { paper: [46, 43, 43], ink: [201, 193, 183], glaze: [107, 99, 96], accent: [166, 151, 144] },
  ],
};

export function scenarioPalette(scenario: WeatherScenario, daylight: boolean) {
  return scenario.palette ? extraPalettes[scenario.palette][daylight ? 0 : 1] : weatherPalette(scenario.family, daylight);
}
