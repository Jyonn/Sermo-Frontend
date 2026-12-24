export const RECAP_TIME_ZONE = "Asia/Shanghai";

export const RECAP_MESSAGE_FORMATS = ["text", "image", "video", "audio", "sticker", "file", "location", "share"] as const;

export interface RecapChatActivity {
  first_day: string | null;
  busiest_day: { date: string; count: number } | null;
  longest_streak: { days: number; start: string; end: string } | null;
  peak_hour: { hour: number; count: number } | null;
  night_count: number;
  direct_count: number;
  group_count: number;
  formats: Record<(typeof RECAP_MESSAGE_FORMATS)[number], number>;
}

export interface LetterPortrait { name: string; avatar_uri?: string | null; avatar_cache_key?: string | null }
export interface LetterPortraits {
  self: LetterPortrait;
  space?: LetterPortrait | null;
  peer?: LetterPortrait | null;
  group?: LetterPortrait[];
  friends?: LetterPortrait[];
}
export interface AnnualRecapData {
  portraits?: LetterPortraits;
  pages?: LetterPage[];
  space_pages?: LetterPage[];
  site_pages?: LetterPage[];
  space_totals?: { messages: number; speakers: number; chats: number };
  site_totals?: { messages: number; spaces: number };
  year: number;
  through: string;
  space_message_count: number;
  personal_message_count: number;
  active_days: number;
  favorite_chat: { chat_id: number; count: number; name: string | null } | null;
  favorite_public_sticker: LetterSticker | null;
  site_favorite_public_sticker?: LetterSticker | null;
  top_stickers?: LetterSticker[];
  latest_local_time: string | null;
  monthly_message_counts?: number[];
  conversation_count?: number;
  chat_activity?: RecapChatActivity;
  square?: { posts: number; comments: number; received_likes: number } | null;
}

export interface LetterSticker { uri: string; count: number }
export interface LetterPage { id: string; fields: Record<string, number | string>; stickers?: LetterSticker[] }
export type SharedLetter = Pick<AnnualRecapData, "year" | "through"> & LetterPortrait & { page: LetterPage };
export const letterScenes: Record<string, number> = {
  cover: 0, flight: 1, days: 4, clock: 2, album: 8, words: 11, company: 3,
  friends: 10, voice: 5, square: 6, games: 9, travel: 4, closing: 11, space: 6, site: 7,
  calendar: 12, postbag: 13, souvenirs: 14, gathering: 15, favorites: 14,
};
export const letterArt = [
  "/activity/year-end-letter/post-26.webp?activity_rev=9aa5e4fa6f2aa812",
  "/activity/year-end-letter/town-26.webp?activity_rev=377cdedbf81fa7a3",
  "/activity/year-end-letter/home-26.webp?activity_rev=ac8a7965a6aa9270",
  "/activity/year-end-letter/collective-26.webp?activity_rev=6e138827a904fae2",
];

// Loading the letter must not depend on every CDN request settling.
export async function waitForLetterAsset<T>(pending: Promise<T>, signal: AbortSignal, limit = 4500) {
  if (signal.aborted) return;
  let stop!: () => void;
  const stopped = new Promise<undefined>(resolve => { stop = () => resolve(undefined); });
  const timer = setTimeout(stop, limit);
  signal.addEventListener("abort", stop, {once: true});
  try {
    return await Promise.race([pending, stopped]);
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", stop);
  }
}

// A sticker can still have a valid ranking after its backing image disappears.
export async function preloadLetterImages(sources: Set<string>, signal: AbortSignal, advance: () => void) {
  const loaded = new Map<string, HTMLImageElement>();
  await Promise.all([...sources].map(async src => {
    if (signal.aborted) return;
    const image = new Image();
    const decoded = await waitForLetterAsset((async () => {
      image.src = src;
      await image.decode();
      return image;
    })(), signal);
    if (decoded && !signal.aborted) loaded.set(src, decoded);
    else image.removeAttribute("src");
    if (!signal.aborted) advance();
  }));
  return loaded;
}

// During a rolling release the old API has totals but no shareable page IDs.
function legacyPages(data: AnnualRecapData): LetterPage[] {
  const a = data.chat_activity;
  const formats = a?.formats;
  return [
    {id: "flight", fields: { first: a?.first_day ?? "", messages: data.personal_message_count, chats: data.conversation_count ?? 0 }},
    {id: "days", fields: { days: data.active_days, streak: a?.longest_streak?.days ?? 0,
      busiest: a?.busiest_day?.date ?? "", peak: a?.busiest_day?.count ?? 0 }},
    {id: "clock", fields: { hour: a?.peak_hour ? String(a.peak_hour.hour).padStart(2, "0") + ":00" : "",
      nights: a?.night_count ?? 0, late: a?.night_count ? data.latest_local_time?.slice(11, 16) ?? "" : "" }},
    {id: "album", fields: { image: formats?.image ?? 0, video: formats?.video ?? 0,
      sticker: formats?.sticker ?? 0, share: formats?.share ?? 0 }},
    {id: "words", fields: { text: formats?.text ?? 0, audio: formats?.audio ?? 0,
      file: formats?.file ?? 0, location: formats?.location ?? 0 }},
    {id: "company", fields: { direct: a?.direct_count ?? 0, group: a?.group_count ?? 0, favorite: data.favorite_chat?.count ?? 0 }},
    {id: "square", fields: data.square ?? {}},
  ];
}

function populated(pages: LetterPage[]): LetterPage[] {
  return pages.map(({ fields, ...page }) => ({
    ...page, fields: Object.fromEntries(Object.entries(fields).filter(([, v]) => typeof v === "number" ? v > 0 : Boolean(v))),
  })).filter(p => Object.keys(p.fields).length > 0 || p.stickers?.length);
}

export function letterChapters(data: AnnualRecapData) {
  const space = data.space_totals ?? {messages: data.space_message_count, speakers: 0, chats: 0};
  const site = data.site_totals;
  const opening = populated([
    { id: "site", fields: { siteMessages: site?.messages ?? 0, spaces: site?.spaces ?? 0 } },
    { id: "space", fields: {
      spaceMessages: space.messages, speakers: space.speakers, conversations: space.chats,
    } },
  ]);
  const personal = populated(data.pages ?? legacyPages(data));
  const favorites = data.top_stickers?.filter(s => s.uri && s.count > 0).slice(0, 3);
  if (favorites?.length) {
    const afterAlbum = personal.findIndex(p => p.id === "album") + 1;
    personal.splice(afterAlbum || personal.length, 0, { id: "favorites", fields: {}, stickers: favorites });
  }
  const spacePages = populated(data.space_pages ?? []);
  const sitePages = populated(data.site_pages ?? []);
  for (const [id, winner, pages] of [
    ["site", data.site_favorite_public_sticker, sitePages],
    ["space", data.favorite_public_sticker, spacePages],
  ] as const) {
    if (!winner?.uri || !(winner.count > 0)) continue;
    for (const p of [opening.find(p => p.id === id), pages.find(p => p.id === "souvenirs")]) {
      if (p) p.stickers = [winner];
    }
  }
  const main: LetterPage[] = [{ id: "cover", fields: {} }, ...opening, ...personal,
    { id: "closing", fields: {} }];
  return { main, space: spacePages, site: sitePages };
}

export function letterKey(url: string) {
  return /^https:\/\/(?:frienden|sermo)\.(?:jyonn\.space|6-79\.cn)\/app\/menu\?letter=([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/.exec(url)?.[1];
}

export function letterUrl(key: string, origin: string) {
  const path = "/app/menu?letter=" + key;
  return (letterKey(origin + path) ? origin : "https://frienden.jyonn.space") + path;
}

export function lastRecapDay(recap: Pick<AnnualRecapData, "year" | "through">): Date {
  // The reporting interval ends immediately before `through`.
  const through = new Date(Date.parse(recap.through) - 1);
  if (!Number.isInteger(recap.year) || !Number.isFinite(through.getTime())) {
    throw new Error("invalid_recap_period");
  }
  return through;
}

export function recapMonth(date: Date): number {
  return Number(new Intl.DateTimeFormat("en", { month: "numeric", timeZone: RECAP_TIME_ZONE }).format(date));
}

export function recapCalendarDay(day: string): Date {
  // The API sends a Shanghai calendar day, not a timestamp.
  return new Date(`${day}T00:00:00+08:00`);
}

export function recapCounts(counts: number[] | undefined): number[] | null {
  if (!Array.isArray(counts) || counts.length !== 12 || counts.some(count => !Number.isSafeInteger(count) || count < 0)) return null;
  return counts;
}
