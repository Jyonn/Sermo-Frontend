import { useEffect, useRef, useState } from "react";
import { ApiError, api } from "../lib/api";
import {
  lastRecapDay, letterArt, letterChapters, letterScenes, recapCalendarDay, RECAP_TIME_ZONE,
  type AnnualRecapData, type LetterPage, type LetterSticker, type SharedLetter,
} from "../lib/annualRecap";
import { markLetterRead } from "../lib/letterDiscovery";
import { loadSoundtrack, useLetterSoundtrack } from "../lib/letterSoundtrack";
import { useI18n, type TranslationKey } from "../lib/language";
import { showToast } from "../lib/toast";
import { LetterRecipientPicker } from "./LetterRecipientPicker";
import "./AnnualRecap.css";

type Book = ReturnType<typeof letterChapters> & {
  name: string; year: number; date: Date; report?: AnnualRecapData; assets: HTMLImageElement[]; soundtrack?: Blob;
};

function Icon({ name }: { name: string }) {
  return <span aria-hidden="true" className="material-symbols-outlined">{name}</span>;
}

async function loadBook(scope: string, name: string, token: string | undefined, signal: AbortSignal,
  progress: (value: number) => void, silent: boolean): Promise<Book> {
  const result: AnnualRecapData | SharedLetter = token
    ? await api.getLetterPage(token, scope, signal) : await api.getAnnualRecap(scope, signal);
  const chapters = "page" in result ? { main: [result.page], space: [], site: [] } : letterChapters(result);
  const report = "page" in result ? undefined : result;
  const all = [...chapters.main, ...chapters.space, ...chapters.site];
  const sources = new Set(all.map(p => letterArt[Math.floor(letterScenes[p.id] / 4)]));
  for (const page of all) page.stickers?.forEach(item => sources.add(item.uri));
  const withMusic = !token && !silent;
  const total = sources.size + Number(withMusic);
  let ready = 0;
  const advance = () => { if (!signal.aborted) progress(++ready / total); };
  const images = Promise.all([...sources].map(async src => {
    const image = new Image();
    image.src = src;
    await image.decode();
    advance();
    return image;
  }));
  const audio = withMusic ? loadSoundtrack(signal).then(file => { advance(); return file; })
    .catch(() => { throw new Error("letter_audio"); }) : undefined;
  const [assets, soundtrack] = await Promise.all([images, audio, document.fonts.ready]);
  return { ...chapters, assets, soundtrack, name: "page" in result ? result.name : name, year: result.year, date: lastRecapDay(result), report };
}

function StickerStamps({items, personal}: {items: LetterSticker[]; personal: boolean}) {
  const {t, locale} = useI18n();
  return <div className={personal ? "letter-stamps" : "letter-winner"}>
    {items.map(({uri, count}, i) => <figure key={uri}>
      <img src={uri} alt={personal ? t("letter.stickerRank", {rank: i + 1}) : t("recap.sticker")} />
      <figcaption>{personal ? <i>#{i + 1}</i> : <span>{t("letter.publicFavorite")}</span>}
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
  const { t, locale } = useI18n();
  const [book, setBook] = useState<Book>();
  const [silent, setSilent] = useState(false);
  const music = useLetterSoundtrack(book?.soundtrack);
  const [progress, setProgress] = useState(0);
  const [failure, setFailure] = useState<"retry" | "audio" | "unavailable">();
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
    loadBook(scope, name, token, controller.signal, setProgress, silent).then(value => {
      if (controller.signal.aborted) return;
      if (!token) {
        markLetterRead(scope);
        try { setBookmark(sessionStorage.getItem(storageKey) ?? ""); } catch { /* optional */ }
      }
      setBook(value);
    }).catch(error => {
      if (!controller.signal.aborted) setFailure(error instanceof ApiError && error.status === 403 ? "unavailable" :
        error instanceof Error && error.message === "letter_audio" ? "audio" : "retry");
      controller.abort();
    }).finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); controller.abort(); };
  }, [attempt, name, scope, storageKey, token, silent]);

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
      music.start();
      setPlaying(!matchMedia("(prefers-reduced-motion: reduce)").matches);
    }
    if (next === 0) {
      if (!extra) music.rewind();
      setPlaying(false);
    }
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
  const favorite = page?.id === "company" && book?.report?.favorite_chat?.name;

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
      <span>Frienden <i>✳</i> 2026</span>
      {book?.soundtrack && <button type="button" aria-label={t("letter.music")} aria-pressed={music.enabled}
        title={t("letter.music")} onClick={music.toggle}>
        {music.blocked && <small>{t("music.play")}</small>}
        <Icon name={music.enabled ? "volume_up" : "volume_off"} />
      </button>}
      {book && !token && <button type="button" aria-label={t("recap.contents")} aria-expanded={contents}
        onClick={() => setContents(!contents)}><Icon name={contents ? "close" : "list_alt"} /></button>}
    </header>
    {!book || !page ? <div className="letter-loading" role="status">
      <Icon name={failure ? "mark_email_unread" : "local_post_office"} />
      <p>{failure ? t(failure === "audio" ? "music.audioUnavailable" : failure === "retry" ? "recap.loadError" : token ? "letter.denied" : "recap.unavailable") : t("letter.loading")}</p>
      {(failure === "retry" || failure === "audio") && <button type="button" onClick={() => { setProgress(0); setFailure(undefined); setAttempt(a => a + 1); }}>{t("common.retry")}</button>}
      {failure === "audio" && <button type="button" onClick={() => { setProgress(0); setFailure(undefined); setSilent(true); }}>{t("letter.silent")}</button>}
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
        <div className="letter-scene" aria-hidden="true">
          <img alt="" src={letterArt[Math.floor(scene / 4)]} style={{translate: `${scene % 2 ? -75 : -25}% ${scene % 4 > 1 ? -75 : -25}%`}} />
          <span className="letter-snow" />
        </div>
        <div className="letter-paper" onScroll={e => { if (e.currentTarget.scrollTop > 2) setPlaying(false); }}>
          <div aria-live="polite">
            <small>{token ? t("letter.from", {name: book.name}) : page.id === "space" || part === "space" ? spaceName || t("recap.spaceSection") :
              page.id === "site" || part === "site" ? "Frienden" :
              closing ? t("recap.from") : t("recap.to", {name: book.name})}</small>
            <h1>{title(page.id)}</h1>
            {cover || closing ? <p>{t(cover ? "letter.opening" : "recap.closing")}</p> : page.id !== "favorites" && <Lines page={page} />}
            {page.stickers?.length ? <StickerStamps items={page.stickers} personal={page.id === "favorites"} /> : null}
            {closing && (book.space.length > 0 || book.site.length > 0) && <div className="letter-options">
              {(["space", "site"] as const).map(key => book[key].length > 0 &&
                <button type="button" key={key} className="letter-cta" onClick={() => switchPart(key)}>
                  <Icon name={key === "space" ? "cottage" : "public"} />
                  {t(key === "space" ? "letter.fullSpace" : "letter.fullSite")}
                </button>)}
            </div>}
            {favorite && <p className="letter-aside">{favorite}</p>}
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
