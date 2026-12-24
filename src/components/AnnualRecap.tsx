import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ApiError, api } from "../lib/api";
import {
  lastRecapDay, letterArt, letterChapters, letterScenes, preloadLetterImages, waitForLetterAsset, recapCalendarDay, RECAP_TIME_ZONE,
  type AnnualRecapData, type LetterPage, type LetterSticker, type LetterPortrait, type LetterPortraits, type SharedLetter,
} from "../lib/annualRecap";
import { loadAvatarSource } from "../lib/avatarCache";
import { PlainAvatar } from "./UserAvatar";
import { markLetterRead } from "../lib/letterDiscovery";
import { letterCover, letterSongId, loadLetterSpectrum, loadSoundtrack } from "../lib/letterSoundtrack";
import { LetterSpectrum } from "./LetterSpectrum";
import { useMusicPlayer } from "../lib/musicPlayer";
import { getActiveLanguage, useI18n, type TranslationKey } from "../lib/language";
import { showToast } from "../lib/toast";
import { LetterRecipientPicker } from "./LetterRecipientPicker";
import "./AnnualRecap.css";

type Book = ReturnType<typeof letterChapters> & {
  portraits: LetterPortraits;
  name: string; year: number; date: Date; report?: AnnualRecapData; assets: Map<string, HTMLImageElement>;
  soundtrack?: Awaited<ReturnType<typeof loadSoundtrack>>;
};

const brand = {name: "Frienden", avatar_uri: "/icons/frienden-512.png?v=2"};

function Portrait({person, group}: {person: LetterPortrait; group?: LetterPortrait[]}) {
  return <PlainAvatar className="letter-portrait" name={person.name} uri={person.avatar_uri}
    cacheKey={person.avatar_cache_key} groupMembers={group?.map(p => ({
      name: p.name, uri: p.avatar_uri, cacheKey: p.avatar_cache_key,
    }))} />;
}

function Icon({ name }: { name: string }) {
  return <span aria-hidden="true" className="material-symbols-outlined">{name}</span>;
}

async function loadBook(scope: string, name: string, token: string | undefined, signal: AbortSignal,
  progress: (value: number) => void): Promise<Book> {
  const result: AnnualRecapData | SharedLetter = token
    ? await api.getLetterPage(token, scope, signal) : await api.getAnnualRecap(scope, signal);
  const chapters = "page" in result ? { main: [result.page], space: [], site: [] } : letterChapters(result);
  const report = "page" in result ? undefined : result;
  const portraits: LetterPortraits = "page" in result ? {self: result} : result.portraits ?? {self: {name}};
  const faces = [portraits.self, portraits.space, portraits.peer, ...(portraits.group ?? []),
    ...(portraits.friends ?? []), token ? null : brand].filter((p): p is LetterPortrait => !!p?.avatar_uri);
  const all = [...chapters.main, ...chapters.space, ...chapters.site];
  const sources = new Set(all.map(p => letterArt[Math.floor(letterScenes[p.id] / 4)]).filter(Boolean));
  for (const page of all) page.stickers?.forEach(item => { if (item.uri) sources.add(item.uri); });
  const withMusic = !token;
  const total = sources.size + (withMusic ? 3 : 0) + faces.length;
  let ready = 0;
  const advance = () => { if (!signal.aborted) progress(++ready / total); };
  const images = preloadLetterImages(sources, signal, advance);
  const audio = withMusic ? loadSoundtrack(signal).then(file => { advance(); return file; }) : undefined;
  // Optional portraits, sleeve and spectrum may fall back without blocking the letter.
  const optionalAssets: Promise<unknown>[] = faces.map(p => loadAvatarSource(p.avatar_uri, p.avatar_cache_key));
  if (withMusic) {
    const image = new Image();
    image.src = letterCover(getActiveLanguage());
    optionalAssets.push(image.decode(), loadLetterSpectrum());
  }
  const artworkReady = Promise.all(optionalAssets.map(async pending => {
    await waitForLetterAsset(pending, signal);
    advance();
  }));
  const [assets, soundtrack] = await Promise.all([images, audio, artworkReady]);
  return { ...chapters, assets, soundtrack, portraits, name: portraits.self.name, year: result.year, date: lastRecapDay(result), report };
}

function LetterImage({assets, src, alt, style}: {
  assets: Book["assets"]; src: string; alt: string; style?: CSSProperties;
}) {
  const {t} = useI18n();
  const [failed, setFailed] = useState(false);
  if (!assets.has(src) || failed) {
    return alt ? <span className="letter-stamp-missing" role="img" aria-label={alt + " · " + t("resources.loadFailed")}>
      <Icon name="image_not_supported" />
    </span> : <span className="letter-scene-missing" aria-hidden="true"><Icon name="local_post_office" /></span>;
  }
  return <img src={src} alt={alt} style={style} onError={() => {
    // A signed thumbnail can expire between preload and opening this page.
    assets.delete(src);
    setFailed(true);
  }} />;
}

function StickerStamps({items, scope, assets}: {
  items: LetterSticker[]; scope: "personal" | "space" | "site"; assets: Book["assets"];
}) {
  const {t, locale} = useI18n();
  const personal = scope === "personal";
  return <div className={personal ? "letter-stamps" : "letter-winner"}>
    {items.map(({uri, count}, i) => <figure key={uri}>
      <LetterImage assets={assets} src={uri} alt={personal ? t("letter.stickerRank", {rank: i + 1}) : t("recap.sticker")} />
      <figcaption>{personal ? <i>#{i + 1}</i> : <span>{t(scope === "site" ? "letter.siteFavorite" : "letter.spaceFavorite")}</span>}
        <strong>{t("letter.uses", {value: count.toLocaleString(locale)})}</strong>
      </figcaption>
    </figure>)}
  </div>;
}

function Lines({ page }: { page: LetterPage }) {
  const { locale, t } = useI18n();
  const number = new Intl.NumberFormat(locale);
  const date = new Intl.DateTimeFormat(locale, { month: "long", day: "numeric", timeZone: RECAP_TIME_ZONE });
  return <div className="letter-lines">{Object.entries(page.fields).map(([key, raw]) => {
    let value = typeof raw === "number" ? number.format(raw) : raw;
    if (["first", "busiest", "sharedDate"].includes(key)) value = date.format(recapCalendarDay(String(raw)));
    if (["seconds", "longest", "groupSeconds"].includes(key)) {
      const seconds = Number(raw);
      const unit = (n: number, u: string) => n ? new Intl.NumberFormat(locale, {
        style: "unit", unit: u, unitDisplay: "short",
      }).format(n) : "";
      value = [unit(Math.floor(seconds / 3600), "hour"), unit(Math.floor(seconds % 3600 / 60), "minute"),
        unit(seconds % 60, "second")].filter(Boolean).join(" ");
    }
    const line = t(`letter.field.${key}` as Extract<TranslationKey, `letter.field.${string}`>, { value: "§" + value + "§" });
    return <p key={key}>{line.split("§").map((part, i) => i % 2 ? <strong key={i}>{part}</strong> : part)}</p>;
  })}</div>;
}

export function AnnualRecap({ name, spaceName, scope, onClose, token }: {
  name: string; spaceName?: string; scope: string; onClose: () => void; token?: string;
}) {
  const { t, locale, language } = useI18n();
  const [book, setBook] = useState<Book>();
  const player = useMusicPlayer();
  const active = player.music?.provider === "frienden_music" && player.music.song_id === letterSongId;
  const songPlaying = active && player.playing;
  const songAction = t(active && player.unavailable ? "common.retry" : songPlaying ? "music.pause" : "music.play");
  const startSong = () => { if (book?.soundtrack) player.playSoundtrack(book.soundtrack); };
  const [failedArt, setFailedArt] = useState<string>();
  const coverUrl = letterCover(language);
  const [progress, setProgress] = useState(0);
  const [failure, setFailure] = useState<"retry" | "unavailable">();
  const [attempt, setAttempt] = useState(0);
  const [index, setIndex] = useState(0);
  const [part, setPart] = useState<"main" | "space" | "site">("main");
  const [contents, setContents] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(!document.hidden);
  const [bookmark, setBookmark] = useState("");
  const start = useRef<Pick<Touch, "clientX" | "clientY"> | null>(null);
  const storageKey = "frienden:letter-progress:2026:" + scope;
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => { controller.abort(); setFailure("retry"); }, 45000);
    loadBook(scope, name, token, controller.signal, setProgress).then(value => {
      if (controller.signal.aborted) return;
      if (!token) {
        markLetterRead(scope);
        try { setBookmark(sessionStorage.getItem(storageKey) ?? ""); } catch { /* optional */ }
      }
      setBook(value);
    }).catch(error => {
      if (!controller.signal.aborted) setFailure(error instanceof ApiError && error.status === 403 ? "unavailable" : "retry");
      controller.abort();
    }).finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); controller.abort(); };
  }, [attempt, name, scope, storageKey, token]);

  const extra = part !== "main";
  const pages = book?.[part] ?? [];
  const page = pages[index];
  const last = index === pages.length - 1;
  const cover = page?.id === "cover";
  const closing = page?.id === "closing";
  const playingNow = playing && visible && !contents && !sharing && !last;
  const saved = pages.findIndex(p => p.id === bookmark);
  const shareable = !token && !extra && (page?.id === "favorites" || book?.report?.pages?.some(p => p.id === page?.id));
  useEffect(() => {
    const change = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, []);
  useEffect(() => {
    if (!playingNow) return;
    const timer = window.setTimeout(() => setIndex(i => i + 1), 10500);
    return () => clearTimeout(timer);
  }, [playingNow, index]);
  useEffect(() => {
    if (last) setPlaying(false);
    if (!page || token || extra || cover) return;
    try {
      if (closing) sessionStorage.removeItem(storageKey);
      else sessionStorage.setItem(storageKey, page.id);
    } catch { /* optional */ }
  }, [page, last, cover, closing, token, extra, storageKey]);

  const go = (next: number) => {
    if (next < 0 || next >= pages.length) return;
    if (cover && next > 0) {
      // Start inside the opening gesture so mobile Safari can play the preloaded track.
      startSong();
      setPlaying(!matchMedia("(prefers-reduced-motion: reduce)").matches);
    }
    if (next === 0) setPlaying(false);
    setIndex(next);
    setContents(false);
  };
  const switchPart = (target: typeof part) => {
    setPlaying(false);
    setPart(target);
    setIndex(target === "main" ? (book?.main.length ?? 1) - 1 : 0);
  };
  const scene = letterScenes[page?.id ?? "cover"] ?? 0;
  const date = book && new Intl.DateTimeFormat(locale, { month: "long", day: "numeric", timeZone: RECAP_TIME_ZONE }).format(book.date);
  const period = t("recap.through", { date });
  const title = (id: string) => t(id === "cover" ? "recap.title" : id === "closing" ? "recap.untilNext" :
    `letter.page.${id}` as Extract<TranslationKey, `letter.page.${string}`>);
  const isSite = part === "site" || page?.id === "site";
  const isSpace = part === "space" || page?.id === "space";
  const faces = book?.portraits;
  const writer = isSite || closing ? brand : isSpace ? faces?.space ?? {name: spaceName || t("recap.spaceSection")} : faces?.self;
  const favorite = page?.id === "company" && book?.report?.favorite_chat;
  const favoriteName = favorite && (favorite.name || (faces?.group?.length ? t("chat.group") : null));

  async function saveKeepsake(report: AnnualRecapData) {
    setSaving(true);
    try {
      const { saveRecapKeepsake } = await import("../lib/annualRecapKeepsake");
      const file = await saveRecapKeepsake({ year: report.year, title: t("recap.title"), period,
        stats: [
          { label: t("recap.myMessages"), value: report.personal_message_count.toLocaleString(locale) },
          { label: t("recap.activeDays"), value: report.active_days.toLocaleString(locale) },
        ],
      });
      const { saveMediaFile } = await import("../lib/downloadMedia");
      saveMediaFile(file);
      showToast(t("recap.keepsakeSaved"));
    } catch { showToast(t("media.downloadFailed"), "error"); }
    finally { setSaving(false); }
  }

  return <section className="annual-recap" aria-label={t("recap.title")} onKeyDown={e => {
    if (sharing || contents || token) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      go(index + (e.key === "ArrowLeft" ? -1 : 1));
    }
  }}>
    <header>
      <button type="button" aria-label={t("common.close")} onClick={onClose}><Icon name="arrow_back" /></button>
      <span>Frienden <svg className="letter-star" aria-hidden="true" viewBox="0 0 16 16">
        <path d="M8 1v14M1 8h14M3 3l10 10M3 13 13 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg> 2026</span>
      {book?.soundtrack && !cover && active && <button type="button" className="letter-wave" aria-label={t("music.expandPlayer")}
        title={t("music.expandPlayer")} onClick={() => { setPlaying(false); player.openPlayer(); }}>
        <LetterSpectrum audio={player.audioRef} active={songPlaying && !player.loading && !player.unavailable} />
      </button>}
      {book?.soundtrack && !cover && <button type="button" aria-label={songAction + " · " + t("letter.songTitle")}
        title={songAction} onClick={active ? player.toggle : startSong}><Icon name={active && player.unavailable ? "refresh" : songPlaying ? "volume_up" : "volume_off"} /></button>}
      {book && !token && <button type="button" aria-label={t("recap.contents")} aria-expanded={contents}
        onClick={() => setContents(!contents)}><Icon name={contents ? "close" : "list_alt"} /></button>}
    </header>
    {!book || !page ? <div className="letter-loading" role="status">
      <Icon name={failure ? "mark_email_unread" : "local_post_office"} />
      <p>{failure ? t(failure === "retry" ? "recap.loadError" : token ? "letter.denied" : "recap.unavailable") : t("letter.loading")}</p>
      {failure === "retry" && <button type="button" onClick={() => { setProgress(0); setFailure(undefined); setAttempt(a => a + 1); }}>{t("common.retry")}</button>}
      {!failure && <progress value={progress} max={1} />}
    </div> : contents ? <nav className="letter-index" aria-label={t("recap.contents")}>
      {pages.map((p, i) => <button key={p.id} type="button" aria-current={i === index ? "page" : undefined} onClick={() => go(i)}>
        <i>{String(i + 1).padStart(2, "0")}</i>{title(p.id)}<Icon name="chevron_right" /></button>)}
    </nav> : <>
      <article key={page.id} className="letter-leaf" data-scene={scene} data-ending={closing || undefined}
        onTouchStart={e => { start.current = e.touches.length === 1 ? e.touches[0] : null; }}
        onTouchCancel={() => { start.current = null; }}
        onTouchEnd={e => {
          if (e.target instanceof Element && e.target.closest("button")) return;
          const first = start.current;
          start.current = null;
          if (!first || token) return;
          const dx = e.changedTouches[0].clientX - first.clientX;
          const dy = e.changedTouches[0].clientY - first.clientY;
          if (Math.abs(dx) > Math.max(48, Math.abs(dy) * 1.5)) go(index + (dx < 0 ? 1 : -1));
        }}>
        <div className="letter-scene">
          <LetterImage assets={book.assets} alt="" src={letterArt[Math.floor(scene / 4)]} style={{translate: `${scene % 2 ? -75 : -25}% ${scene % 4 > 1 ? -75 : -25}%`}} />
          <span className="letter-snow" aria-hidden="true" />
          {cover && book.soundtrack && <div className="letter-song">
            {failedArt !== coverUrl ? <img src={coverUrl} alt="" onError={() => setFailedArt(coverUrl)}/> : <Icon name="music_note" />}
            <span>
              <small>{t("letter.holidayAlbum")}</small>
              <strong>{t("letter.songTitle")}</strong>
              <span>Frienden</span>
            </span>
          </div>}
        </div>
        <div className="letter-paper" onScroll={e => { if (e.currentTarget.scrollTop > 2) setPlaying(false); }}>
          <div aria-live="polite">
            <div className="letter-salutation">
              {writer && <Portrait person={writer} />}
              <small>{token ? t("letter.from", {name: book.name}) : isSpace ? spaceName || writer?.name :
                isSite ? brand.name : closing ? t("recap.from") : t("recap.to", {name: book.name})}</small>
            </div>
            <h1>{title(page.id)}</h1>
            {cover || closing ? <p>{t(cover ? "letter.opening" : "recap.closing")}</p> : page.id !== "favorites" && <Lines page={page} />}
            {page.stickers?.length ? <StickerStamps assets={book.assets} items={page.stickers}
              scope={page.id === "favorites" ? "personal" : isSite ? "site" : "space"} /> : null}
            {closing && (book.space.length > 0 || book.site.length > 0) && <div className="letter-options">
              {(["space", "site"] as const).map(key => book[key].length > 0 &&
                <button type="button" key={key} className="letter-cta" onClick={() => switchPart(key)}>
                  <Icon name={key === "space" ? "cottage" : "public"} />
                  {t(key === "space" ? "letter.fullSpace" : "letter.fullSite")}
                </button>)}
            </div>}
            {favoriteName && <div className="letter-aside">
              <Portrait person={faces?.peer ?? {name: favoriteName}} group={faces?.group} />
              <span>{favoriteName}</span>
            </div>}
            {page.id === "friends" && !!faces?.friends?.length && <div className="letter-friends">
              {faces.friends.map((friend, i) => <div key={i} title={friend.name}><Portrait person={friend} /></div>)}
              {Number(page.fields.friends) > faces.friends.length && <span>+{Number(page.fields.friends) - faces.friends.length}</span>}
            </div>}
            {closing && book.report && book.report.personal_message_count > 0 && <button type="button" disabled={saving}
              title={t("recap.keepsakeHint")} onClick={() => void saveKeepsake(book.report!)}><Icon name="download" />{t("recap.saveKeepsake")}</button>}
            {closing && <button type="button" onClick={() => go(0)}><Icon name="replay" />{t("letter.replay")}</button>}
          </div>
          {(cover || token || extra || page.id === "site" || page.id === "space") &&
            <small className="letter-date">{period} · {t("recap.statsTimezone")}</small>}
        </div>
      </article>
      <footer>
        {!token && index > 0 && <button type="button" aria-label={t("recap.previous")} onClick={() => go(index - 1)}><Icon name="chevron_left" /></button>}
        {extra && !index && !last && <button type="button" onClick={() => switchPart("main")}><Icon name="undo" />{t("letter.mine")}</button>}
        {cover && saved > 0 && <button type="button" onClick={() => go(saved)}>{t("recap.resume")}</button>}
        {!token && !cover && !closing && <span aria-label={t("recap.pageNumber", { page: index + 1, total: pages.length })}>{index + 1} / {pages.length}</span>}
        {!token && !last && !cover && <button type="button" aria-label={t(playing ? "letter.pause" : "letter.play")}
          onClick={() => setPlaying(!playing)}><Icon name={playing ? "pause" : "play_arrow"} /></button>}
        {shareable && <button type="button" onClick={() => setSharing(true)}><Icon name="share" />{t("letter.share")}</button>}
        {token || (closing && !book.space.length && !book.site.length) ? <button type="button" className="letter-cta" onClick={onClose}>{t("common.close")}</button> :
          closing ? null :
          last ? <button type="button" className="letter-cta" onClick={() => switchPart("main")}>{t("letter.mine")}<Icon name="undo" /></button> :
          <button type="button" className="letter-cta" aria-label={t(cover ? "recap.open" : "recap.next")} onClick={() => go(index + 1)}>
            {cover && t("recap.open")}<Icon name="arrow_forward" /></button>}
        {playingNow && <i key={index} className="letter-timer" />}
      </footer>
      {sharing && <LetterRecipientPicker scope={scope} page={page.id} onClose={() => setSharing(false)} />}
    </>}
  </section>;
}
