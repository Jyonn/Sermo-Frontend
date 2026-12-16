import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useI18n } from "../lib/language";
import { agendaWindowStart, agendaCenteredDays, agendaDayDistance, agendaDay, agendaTimeRange, agendaEventsOn, type AgendaEvent } from "../lib/chronelleAgenda";
import { CalendarAvailabilityBar } from "./CalendarAvailabilityBar";
import chronelleIcon from "../assets/chronelle-icon.png";
import "./ChronelleCalendar.css";
import { chronelleOrigin } from "../lib/chronelleOrigin";
import { api } from "../lib/api";
import { profileAgenda, profileCalendarParams } from "../lib/chronelleProfile";

export function ChronelleCalendar({ ownerId, previewAudience, previewFriendId, onPreviewFriendChange, initialDay, popover }: {
  ownerId: number;
  previewAudience?: 'friend' | 'stranger';
  previewFriendId?: number;
  onPreviewFriendChange?: (id?: number) => void;
  initialDay?: Date;
  popover?: { back: ReactNode; close: ReactNode; invite?: (day: Date) => void };
}) {
  const { t, language } = useI18n();
  const [selectedDay, setSelectedDay] = useState(() => initialDay ?? agendaDay());
  const [queue, setQueue] = useState<(number | Date)[]>([]);
  const [phase, setPhase] = useState<"idle" | "select" | "slide">("idle");
  const [step, setStep] = useState(0);
  const viewport = useRef<HTMLDivElement>(null);
  const scrollTimer = useRef<number | undefined>(undefined);
  const [hidden,setHidden] = useState(false);
  const [known,setKnown] = useState(true);
  useEffect(()=>{
    const refresh=()=>{setHidden(false);setEvents([]);setLoadedKey(null);setReload(value=>value+1);};
    window.addEventListener('chronelle:bound',refresh);
    window.addEventListener('chronelle:permissions-saved',refresh);
    return()=>{window.removeEventListener('chronelle:bound',refresh);window.removeEventListener('chronelle:permissions-saved',refresh);};
  },[]);
  const keyboardFocus = useRef(false);
  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const center = () => { element.scrollLeft = element.clientWidth / 7 * 17; };
    center();
    const observer = new ResizeObserver(center);
    observer.observe(element);
    if (keyboardFocus.current) {
      element.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
      keyboardFocus.current = false;
    }
    return () => observer.disconnect();
  }, [selectedDay, ownerId, hidden]);
  useEffect(() => () => window.clearTimeout(scrollTimer.current), []);
  const scrollDates = () => {
    const element = viewport.current;
    if (!element) return;
    window.clearTimeout(scrollTimer.current);
    const delta = Math.round(element.scrollLeft / (element.clientWidth / 7) - 17);
    if (!delta) return;
    if (phase !== "idle") { setQueue([]); setPhase("idle"); }
    scrollTimer.current = window.setTimeout(() => {
      setQueue([]);
      setPhase("idle");
      setSelectedDay(value => agendaDay(value, delta));
    }, Math.abs(delta) >= 14 ? 0 : 100);
  };
  const navigate = (target: number | Date) => {
    window.clearTimeout(scrollTimer.current);
    setQueue(value => [...value, target]);
  };
  const returnToday = () => {
    window.clearTimeout(scrollTimer.current);
    keyboardFocus.current = false;
    setQueue([]);
    setPhase("idle");
    setSelectedDay(agendaDay());
    setReload(value => value + 1);
  };
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (phase !== "idle" || !queue.length) return;
    const next = queue[0];
    const delta = typeof next === "number" ? next : agendaDayDistance(selectedDay, next);
    if (reducedMotion || Math.abs(delta) > 3 || delta === 0) {
      setSelectedDay(agendaDay(selectedDay, delta));
      setQueue(value => value.slice(1));
    } else {
      setStep(delta);
      setPhase("select");
    }
  }, [phase, queue, selectedDay, reducedMotion]);
  useEffect(() => {
    if (phase === "idle") return;
    const timer = window.setTimeout(() => {
      if (phase === "select") setPhase("slide");
      else {
        setSelectedDay(value => agendaDay(value, step));
        setQueue(value => value.slice(1));
        setPhase("idle");
      }
    }, reducedMotion ? 0 : phase === "select" ? 170 : 230);
    return () => window.clearTimeout(timer);
  }, [phase, step, reducedMotion]);
  const [events, setEvents] = useState<AgendaEvent[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [reload, setReload] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const days = agendaCenteredDays(selectedDay, 20);
  const start = agendaWindowStart(selectedDay).getTime();
  const requestKey = `${ownerId}:${previewAudience||''}:${previewFriendId ?? ''}:${start}`;
  const valid = Number.isInteger(ownerId) && ownerId > 0;
  useEffect(() => {
    if (!valid) return;
    const controller = new AbortController();
    let active = true;
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    setState("loading");
    setEvents([]);
    const end = new Date(start);
    end.setDate(end.getDate() + 28);
    const params = profileCalendarParams(new Date(start), end, previewAudience, previewFriendId);
    const debounce = window.setTimeout(() => {
      void api.chronelleProfile(ownerId, params, controller.signal)
      .then(data => {
        if (active && previewAudience === "friend" && previewFriendId) {
          onPreviewFriendChange?.(data.preview_friend_id === previewFriendId ? previewFriendId : undefined);
        }
        return data;
      })
      .then(profileAgenda)
      .then((result) => { if (active) {
        setHidden(result.hidden);
        setKnown(result.known);
        setEvents(result.events);
        setLoadedKey(requestKey);
        setState("ready");
      } })
      .catch(() => { if (active) setState("error"); })
      .finally(() => window.clearTimeout(timeout)); }, 150);
    return () => { active = false; controller.abort(); window.clearTimeout(timeout); window.clearTimeout(debounce); };
  }, [ownerId, previewAudience, previewFriendId, onPreviewFriendChange, valid, start, requestKey, reload]);
  if (!valid || hidden && !popover) return null;
  const shareUrl = `${chronelleOrigin()}/#/`;
  const displayState = loadedKey !== requestKey && state !== "error" ? "loading" : state;
  const items = loadedKey === requestKey ? agendaEventsOn(events, selectedDay) : [];
  return <section className="chronelle-calendar" aria-label={t("chronelle.title")}>
    <div className={`chronelle-calendar-heading${popover ? " is-popover" : ""}`}>
      {popover?.back}
      <a className="chronelle-calendar-brand" href={shareUrl} target="_blank" rel="noopener noreferrer" aria-label={`${t("chronelle.title")} · ${t("chronelle.open")}`}><img src={chronelleIcon} alt="" /><strong>{t("chronelle.title")}</strong><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10" /></svg></a>
      <div className="chronelle-calendar-navigation">
      <button type="button" aria-label={t("chronelle.previousDay")} onClick={() => navigate(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg></button>
      <button className="chronelle-selected-date" type="button" title={`${selectedDay.toLocaleDateString(language, { dateStyle: "full" })} · ${t("chronelle.returnToday")}`} aria-label={`${selectedDay.toLocaleDateString(language, { dateStyle: "full" })} · ${t("chronelle.returnToday")}`} onClick={returnToday}><strong aria-live="polite"><span className="chronelle-date-full">{selectedDay.toLocaleDateString(language, { year: "numeric", month: "long", day: "numeric" })}</span><span className="chronelle-date-compact">{selectedDay.toLocaleDateString(language, { month: "short", day: "numeric" })}</span></strong></button>
      <button type="button" aria-label={t("chronelle.nextDay")} onClick={() => navigate(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 6 6 6-6 6" /></svg></button>
      </div>
      {popover?.close}
    </div>
    {hidden ? <p className="chat-calendar-unavailable">{t("chronelle.friendInvite.notShared")}</p> : <>
    <div ref={viewport} className="chronelle-strip-viewport" role="group" aria-label={t("chronelle.chooseDay")} onScroll={scrollDates} onKeyDown={event => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); keyboardFocus.current = true; navigate(event.key === "ArrowRight" ? 1 : -1); }
    }}>
      <div className={`chronelle-week-strip chronelle-strip-${phase}`} style={{ transform: `translateX(${-(phase === "slide" ? step : 0) * 100 / 41}%)` }}>
        <span className="chronelle-day-highlight" aria-hidden="true" style={{left: `${(20 + (phase === "idle" ? 0 : step)) * 100 / 41}%`}} />
        {days.map((day) => <button type="button" className={day.getTime() < agendaDay().getTime() ? "chronelle-past-day" : undefined} key={day.getTime()} tabIndex={day.getTime() === selectedDay.getTime() ? 0 : -1} aria-pressed={day.getTime() === selectedDay.getTime()} aria-label={day.toLocaleDateString(language, { dateStyle: "full" })} onClick={() => navigate(day)}><small>{day.toLocaleDateString(language, { weekday: "narrow" })}</small><strong>{day.getDate()}</strong><i className={loadedKey === requestKey && day.getTime() >= start && day.getTime() < agendaDay(new Date(start), 28).getTime() && agendaEventsOn(events, day).length ? "has-events" : ""} /></button>)}
      </div>
    </div>
    <div className="chronelle-agenda" aria-busy={displayState === "loading"}>
      {displayState === "ready" && known ? <div className="chronelle-availability">
        <CalendarAvailabilityBar events={events} day={selectedDay} upcoming />
      </div> : null}
      {displayState === "loading" ? <p role="status">{t("chronelle.loading")}</p> : displayState === "error" ? <div className="chronelle-agenda-state"><p>{t("chronelle.loadFailed")}</p><button type="button" onClick={() => { setReload((value) => value + 1); }}>{t("common.retry")}</button></div> : !items.length ? <p>{t(known?"chronelle.noEvents":"chronelle.limitedVisibility")}</p> : <ol>{items.map((event) => <li key={`${event.id}:${event.start}`}><time>{event.all_day ? t("chronelle.allDay") : agendaTimeRange(event, selectedDay, language)}</time><div><strong>{event.locked ? t("chronelle.busy") : event.title || t("chronelle.untitled")}</strong>{event.location ? <small>{event.location}</small> : null}{event.description ? <small className="chronelle-event-notes">{event.description}</small> : null}</div></li>)}</ol>}
    </div>
    </>}
    {popover?.invite ? <button type="button" className="chat-calendar-invite-action" onClick={() => popover.invite?.(selectedDay)}><span className="material-symbols-outlined" aria-hidden="true">event_available</span>{t("chronelle.friendInvite.title")}</button> : null}
  </section>;
}
