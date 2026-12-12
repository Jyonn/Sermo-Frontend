import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ApiError, api } from "../lib/api";
import { lastRecapDay, recapCounts, recapMonth, RECAP_TIME_ZONE, type AnnualRecapData } from "../lib/annualRecap";
import { useI18n } from "../lib/language";
import { RecapFormats, RecapRhythm } from "./AnnualRecapStats";
import "./AnnualRecap.css";

type Chapter = { id: string; title: string; section?: string; content: ReactNode };
type Report = { recap: AnnualRecapData; through: Date };

function Icon({ name }: { name: string }) {
  return <span className="material-symbols-outlined" aria-hidden="true">{name}</span>;
}

function Totals({ entries }: { entries: { value: string; label: string }[] }) {
  return <dl className="annual-recap-totals">{entries.map(({ value, label }) => (
    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
  ))}</dl>;
}

function MonthlyChart({ counts, year, through }: { counts: number[]; year: number; through: Date }) {
  const { t, locale } = useI18n();
  const lastMonth = recapMonth(through) - 1;
  const max = Math.max(1, ...counts.slice(0, lastMonth + 1));
  const [selected, select] = useState(Math.max(0, counts.slice(0, lastMonth + 1).indexOf(max)));
  const monthFormat = new Intl.DateTimeFormat(locale, { month: "long", timeZone: RECAP_TIME_ZONE });
  const number = new Intl.NumberFormat(locale);
  const label = (month: number) => {
    const name = monthFormat.format(new Date(Date.UTC(year, month, 15)));
    return month > lastMonth ? t("recap.pendingMonth", { month: name })
      : t("recap.monthTotal", { month: name, count: number.format(counts[month]) });
  };
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);

  return <figure className="annual-recap-chart">
    <figcaption>{t("recap.monthly")}<span aria-live="polite">{label(selected)}</span></figcaption>
    <ol onKeyDown={(event) => {
      const next = { ArrowLeft: selected - 1, ArrowRight: selected + 1, Home: 0, End: counts.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      const month = Math.max(0, Math.min(counts.length - 1, next));
      select(month);
      buttons.current[month]?.focus();
    }}>{counts.map((count, month) => (
      <li key={month}>
        <button type="button" className="annual-recap-month" aria-label={label(month)}
          aria-pressed={selected === month} tabIndex={selected === month ? 0 : -1}
          onClick={() => select(month)} ref={(element) => { buttons.current[month] = element; }}
          data-pending={month > lastMonth || undefined}>
          <span className="annual-recap-month-bar" aria-hidden="true">
            <span style={{ blockSize: `${month > lastMonth ? 0 : count / max * 100}%` }} />
          </span>
          <span aria-hidden="true">{number.format(month + 1)}</span>
        </button>
      </li>
    ))}</ol>
  </figure>;
}

function Sticker({ sticker, count }: { sticker: NonNullable<AnnualRecapData["favorite_public_sticker"]>; count: string }) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  return <figure className="annual-recap-sticker">
    <div>{failed ? <Icon name="mood" /> : <img src={sticker.uri} alt={t("recap.sticker")} onError={() => setFailed(true)} />}</div>
    <figcaption><strong>{t("recap.sticker")}</strong>{t("recap.stickerBody", { count })}</figcaption>
  </figure>;
}

function progressKey(scope: string, year: number) {
  return `frienden:annual-recap:${scope}:${year}`;
}

export function AnnualRecap({ name, spaceName, scope, onClose }: {
  name: string; spaceName?: string; scope: string; onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const [report, setReport] = useState<Report>();
  const [failure, setFailure] = useState<"unavailable" | "retry">();
  const [attempt, setAttempt] = useState(0);
  const [chapterId, setChapterId] = useState("cover");
  const [bookmark, setBookmark] = useState<string | null>(null);
  const [contentsOpen, setContentsOpen] = useState(false);
  const [download, setDownload] = useState<"saving" | "saved" | "error">();
  const readingPane = useRef<HTMLDivElement | null>(null);
  const heading = useRef<HTMLHeadingElement | null>(null);
  const gestureStart = useRef<{ x: number; y: number } | null>(null);
  const moved = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void api.getAnnualRecap(scope, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setReport({ recap: result, through: lastRecapDay(result) });
      try { setBookmark(sessionStorage.getItem(progressKey(scope, result.year))); } catch { /* Optional reading position. */ }
    }).catch((error) => {
      if (!controller.signal.aborted) setFailure(error instanceof ApiError && error.status === 403 ? "unavailable" : "retry");
    });
    return () => controller.abort();
  }, [attempt, scope]);

  useLayoutEffect(() => {
    if (readingPane.current) readingPane.current.scrollTop = 0;
    if (moved.current) heading.current?.focus({ preventScroll: true });
  }, [chapterId, contentsOpen]);

  const recap = report?.recap;
  const through = report?.through;
  const counts = recapCounts(recap?.monthly_message_counts);
  const number = (value: number) => new Intl.NumberFormat(locale).format(value);
  const end = through && new Intl.DateTimeFormat(locale, {
    month: "long", day: "numeric", timeZone: RECAP_TIME_ZONE,
  }).format(through);
  const period = end ? t("recap.through", { date: end }) : "";
  const lateDate = recap?.latest_local_time && new Date(recap.latest_local_time);
  const lateTime = lateDate && Number.isFinite(lateDate.getTime()) && new Intl.DateTimeFormat(locale, {
    hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: RECAP_TIME_ZONE,
  }).format(lateDate);

  async function saveKeepsake() {
    if (!recap || download === "saving") return;
    setDownload("saving");
    try {
      const { saveRecapKeepsake } = await import("../lib/annualRecapKeepsake");
      const file = await saveRecapKeepsake({
        year: recap.year, title: t("recap.title"), period,
        stats: [
          { label: t("recap.myMessages"), value: number(recap.personal_message_count) },
          { label: t("recap.activeDays"), value: number(recap.active_days) },
        ],
      });
      if (!alive.current) return;
      const { saveMediaFile } = await import("../lib/downloadMedia");
      if (!alive.current) return;
      saveMediaFile(file);
      setDownload("saved");
    } catch {
      if (alive.current) setDownload("error");
    }
  }

  const chapters: Chapter[] = [{
    id: "cover", section: t("recap.to", { name }), title: t("recap.title"),
    content: <p className="annual-recap-letter">{t("recap.opening")}</p>,
  }];
  if (recap && through) {
    const { favorite_chat: favorite, favorite_public_sticker: sticker, square, chat_activity: activity } = recap;
    chapters.push({
      id: "chat", section: t("recap.chatsSection"), title: t("recap.chatTitle"),
      content: recap.personal_message_count > 0 ? <>
        <Totals entries={[
          { label: t("recap.myMessages"), value: number(recap.personal_message_count) },
          { label: t("recap.activeDays"), value: number(recap.active_days) },
          ...(recap.conversation_count === undefined ? [] : [{ label: t("recap.conversationCount"), value: number(recap.conversation_count) }]),
        ]} />
        {counts && <MonthlyChart counts={counts} year={recap.year} through={through} />}
      </> : <p className="annual-recap-empty"><Icon name="forum" />{t("recap.noChats")}</p>,
    });
    if (activity && recap.personal_message_count > 0) chapters.push(
      {
        id: "rhythm", section: t("recap.chatsSection"), title: t("recap.rhythmTitle"),
        content: <RecapRhythm activity={activity} />,
      },
      {
        id: "formats", section: t("recap.chatsSection"), title: t("recap.formatsTitle"),
        content: <RecapFormats activity={activity} />,
      },
    );
    if (favorite || lateTime) chapters.push({
      id: "conversations", section: t("recap.chatsSection"), title: t(favorite ? "recap.favorite" : "recap.lateLabel"),
      content: <>
        {favorite && <div className="annual-recap-favorite">
          <Icon name="forum" />
          <div><strong>{favorite.name || t("recap.untitledChat")}</strong>
            <p>{t("recap.chatSent", { count: number(favorite.count) })}</p></div>
        </div>}
        {lateTime && <dl className="annual-recap-late"><dt>{t("recap.lateLabel")}</dt><dd>{lateTime}</dd></dl>}
      </>,
    });
    if (square && (square.posts || square.comments || square.received_likes)) chapters.push({
      id: "square", section: t("recap.squareSection"), title: t("recap.squareTitle"),
      content: <Totals entries={[
        { label: t("recap.squarePosts"), value: number(square.posts) },
        { label: t("recap.squareComments"), value: number(square.comments) },
        { label: t("recap.squareLikes"), value: number(square.received_likes) },
      ]} />,
    });
    if (recap.space_message_count > 0 || sticker) chapters.push({
      id: "space", section: spaceName || t("recap.spaceSection"), title: t("recap.togetherTitle"),
      content: <>
        {recap.space_message_count > 0 && <Totals entries={[{ label: t("recap.spaceMessages"), value: number(recap.space_message_count) }]} />}
        {sticker && <Sticker sticker={sticker} count={number(sticker.count)} />}
      </>,
    });
    chapters.push({
      id: "closing", section: t("recap.from"), title: t("recap.untilNext"),
      content: <>
        <p className="annual-recap-letter">{t("recap.closing")}</p>
        <div className="annual-recap-keepsake">
          <button type="button" className="annual-recap-secondary" disabled={download === "saving"}
            onClick={() => void saveKeepsake()}>
            <Icon name="download" />{t(download === "saving" ? "common.processing" : "recap.saveKeepsake")}
          </button>
          <small role={download === "error" ? "alert" : "status"}>
            {t(download === "error" ? "media.downloadFailed" : download === "saved" ? "recap.keepsakeSaved" : "recap.keepsakeHint")}
          </small>
        </div>
      </>,
    });
  }

  const index = Math.max(0, chapters.findIndex(chapter => chapter.id === chapterId));
  const current = chapters[index];
  const saved = chapters.findIndex(chapter => chapter.id === bookmark);
  const last = Boolean(report && index === chapters.length - 1);
  const go = (next: number) => {
    if (!recap || next < 0 || next >= chapters.length) return;
    moved.current = true;
    setContentsOpen(false);
    setChapterId(chapters[next].id);
    if (next === 0) return;
    try { sessionStorage.setItem(progressKey(scope, recap.year), chapters[next].id); } catch { /* Optional reading position. */ }
    setBookmark(chapters[next].id);
  };

  const advance = () => {
    if (contentsOpen) return go(index);
    if (last || failure === "unavailable") return onClose();
    if (failure === "retry") {
      setFailure(undefined);
      setAttempt(value => value + 1);
      return;
    }
    go(index + 1);
  };
  const primaryLabel = contentsOpen ? "recap.backToLetter" : last || failure === "unavailable" ? "common.close"
    : report ? index === 0 ? "recap.open" : "recap.next" : failure ? "common.retry" : "common.loading";

  return <div className="annual-recap" onKeyDown={(event) => {
    if (!report || contentsOpen || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      go(index + (event.key === "ArrowLeft" ? -1 : 1));
    }
  }}>
    <div className="annual-recap-frame" data-chapter={contentsOpen ? "contents" : current.id}>
      <div className="annual-recap-art" aria-hidden="true">
        <span>Frienden</span>{recap && <strong>{recap.year}</strong>}
      </div>
      <header className="annual-recap-header">
        <button aria-label={t("common.close")} className="annual-recap-icon-button" onClick={onClose} type="button">
          <Icon name="arrow_back" />
        </button>
        {current.id !== "cover" || contentsOpen ? <strong>{t("recap.title")}</strong> : null}
        {report && <button className="annual-recap-index" aria-expanded={contentsOpen}
          aria-controls={contentsOpen ? "annual-recap-contents" : undefined}
          onClick={() => { moved.current = true; setContentsOpen(!contentsOpen); }} type="button">
          <Icon name={contentsOpen ? "close" : "list_alt"} /><span>{t("recap.contents")}</span>
        </button>}
      </header>
      <div className="annual-recap-scroll" ref={readingPane}
        onTouchStart={({ touches, target }) => {
          const finger = touches.length === 1 && !contentsOpen && !(target instanceof Element && target.closest("button, a")) ? touches[0] : null;
          gestureStart.current = finger ? { x: finger.clientX, y: finger.clientY } : null;
        }}
        onTouchCancel={() => { gestureStart.current = null; }}
        onTouchEnd={({ changedTouches }) => {
          const start = gestureStart.current;
          gestureStart.current = null;
          const finger = changedTouches[0];
          if (!start || !finger) return;
          const x = finger.clientX - start.x;
          const y = finger.clientY - start.y;
          if (Math.abs(x) >= 56 && Math.abs(x) >= Math.abs(y) * 1.5) go(index + (x < 0 ? 1 : -1));
        }}>
        {contentsOpen ? <section id="annual-recap-contents" className="annual-recap-paper">
          <h1 ref={heading} tabIndex={-1}>{t("recap.contents")}</h1>
          <ol className="annual-recap-chapters">{chapters.map((chapter, position) => (
            <li key={chapter.id}><button type="button" aria-current={index === position ? "step" : undefined} onClick={() => go(position)}>
              <span>{String(position + 1).padStart(2, "0")}</span><strong>{chapter.title}</strong><Icon name="chevron_right" />
            </button></li>
          ))}</ol>
        </section> : <article className="annual-recap-paper" key={current.id} aria-busy={!report && !failure}>
          {current.section && <p className="annual-recap-kicker">{current.section}</p>}
          <h1 ref={heading} tabIndex={-1}>{current.title}</h1>
          {current.content}
          {failure && <p className="annual-recap-error" role="alert">
            <Icon name="info" />{t(failure === "unavailable" ? "recap.unavailable" : "recap.loadError")}
          </p>}
        </article>}
      </div>
      <footer className="annual-recap-footer">
        {report && <div className="annual-recap-meta">
          <span>{spaceName ? `${spaceName} · ${period}` : period}</span>
          <span aria-live="polite" aria-label={t("recap.pageNumber", { page: index + 1, total: chapters.length })}>{index + 1} / {chapters.length}</span>
        </div>}
        {report && <div className="annual-recap-progress" aria-hidden="true">
          {chapters.map(({ id }, position) => <span key={id} data-progress={position < index ? "past" : position === index ? "current" : "next"} />)}
        </div>}
        <div className="annual-recap-controls">
          {index > 0 && !contentsOpen && <button type="button" className="annual-recap-secondary" onClick={() => go(index - 1)}>
            <Icon name="arrow_back" />{t("recap.previous")}
          </button>}
          {index === 0 && saved > 0 && saved < chapters.length - 1 && !contentsOpen
            && <button type="button" className="annual-recap-secondary" onClick={() => go(saved)}>{t("recap.resume")}</button>}
          <button type="button" className="annual-recap-primary" disabled={!report && !failure} onClick={advance}>
            {t(primaryLabel)}{report && <Icon name={last && !contentsOpen ? "check" : "arrow_forward"} />}
          </button>
        </div>
      </footer>
    </div>
  </div>;
}
