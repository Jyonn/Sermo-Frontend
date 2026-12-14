import { useEffect, useState } from "react";
import { useI18n, type TranslationKey } from "../lib/language";
import { useChronelleCopy } from "../lib/researchChronelle";
import type { ResearchProject } from "../lib/research";
import type { ResearchMeeting } from "../lib/researchCalendar";
import { meetingHistory } from "../lib/researchMeetingHistory";
import { meetingLocalTime, meetingTimeFields, shiftMeetingDay } from "../lib/researchMeetingTime";
import { QuietState } from "./BoundaryState";

export function ResearchMeetings({ meetings, project, userId, view, resume, schedule }: {
  meetings: ResearchMeeting[]; project: ResearchProject; userId: number;
  view: (id: string) => void; resume: (item: ResearchMeeting) => void; schedule: () => void;
}) {
  const { t, language } = useI18n();
  const { copy } = useChronelleCopy();
  const tr = (key: string) => t(("research.calendarUI." + key) as TranslationKey);
  const [keyword, setKeyword] = useState("");
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const refresh = () => { if (!document.hidden) setNow(Date.now()); };
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const { ongoing, unresolved, past } = meetingHistory(meetings, project.members, keyword, now);
  const writable = project.status === "active";
  const homeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const names = new Map(project.members.map(member => [member.id, member.name]));
  function when(item: ResearchMeeting) {
    const fields = meetingTimeFields(item);
    const today = meetingLocalTime(new Date(now).toISOString(), item.timezone).slice(0, 10);
    const format = (date: string) => {
      if (date === today) return copy("today");
      if (date === shiftMeetingDay(today, 1)) return t("lab.meetingTomorrow");
      return new Intl.DateTimeFormat(language, {
        month: "short", day: "numeric", weekday: "short", timeZone: "UTC",
        year: date.slice(0, 4) !== today.slice(0, 4) ? "numeric" : undefined,
      }).format(new Date(date + "T00:00Z"));
    };
    const start = format(fields.from);
    const end = fields.from === fields.to ? "" : format(fields.to);
    if (item.all_day) return [start, end].filter(Boolean).join(" – ") + " · " + tr("allDay");
    const zone = item.timezone === homeZone ? "" : " · " + item.timezone;
    return start + " · " + fields.startTime + " – " + (end && end + " ") + fields.endTime + zone;
  }
  function renderMeeting(item: ResearchMeeting) {
    const sent = item.creator_id === userId;
    const current = item.invitation_id && Date.parse(item.start) <= now && now < Date.parse(item.end);
    const guests = item.members.filter(id => id !== item.creator_id).map(id => names.get(id)).filter(Boolean);
    return <article key={item.id} className="lab-meeting" data-live={current || undefined}>
      <div>
        <time dateTime={item.start}>{when(item)}</time>
        <strong>{item.title}</strong>
        <p>{copy("organizer")} · {sent ? tr("self") : names.get(item.creator_id) || "—"}</p>
        {item.location && <p>{item.location}</p>}
        <div className="lab-meeting-meta">
        {guests.length > 0 && <details>
          <summary>{t("lab.othersCount", { count: item.members.length })}</summary>
          <p>{tr("invitees")} · {guests.join(" · ")}</p>
        </details>}
        <small>{current ? t("lab.meetingLive") : item.invitation_id
          ? t(sent ? "lab.meetingSent" : "lab.meetingReceived") : item.status === "unknown" ? t("lab.meetingPending") : tr("meetingStatus." + item.status)}</small>
        </div>
      </div>
      {item.invitation_id && item.members.includes(userId) ?
        <button type="button" className="ghost-button" onClick={() => view(item.invitation_id!)}
          aria-label={t("lab.meetingAgenda") + " · " + item.title}>{t("lab.meetingPreview")}</button>
        : writable && sent && !item.invitation_id && <button type="button" className="ghost-button"
          onClick={() => resume(item)}>{t(item.status === "failed" ? "lab.meetingEdit" : "lab.meetingCheck")}</button>}
    </article>;
  }
  const searching = Boolean(keyword.trim());
  return <section className="research-meetings">
    {meetings.length > 0 && <label className="research-task-search">
      <span className="material-symbols-outlined" aria-hidden="true">search</span>
      <input type="search" placeholder={t("lab.meetingSearch")} aria-label={t("lab.meetingSearch")}
        value={keyword} onChange={event => setKeyword(event.target.value)}/>
    </label>}
    {unresolved.length > 0 && <section className="lab-meeting-check">
      <h3>{t("lab.meetingAlert")}</h3>{unresolved.map(renderMeeting)}
    </section>}
    {ongoing.map(renderMeeting)}
    {!ongoing.length && !unresolved.length && (!searching || !past.length) && <QuietState icon="event_available"
      title={searching ? t("lab.meetingNoResults") : tr("noMeetings")}
      description={!searching && writable ? tr("meetingHint") : undefined}
      action={<button type="button" className="ghost-button" onClick={searching ? () => setKeyword("") : schedule}>
        {searching ? t("lab.clearFilters") : tr("schedule")}
      </button>} />}
    {past.length > 0 && <details key={String(searching)} className="research-meetings-history" open={searching}>
      <summary>{copy("pastMeetings")} <small>{past.length}</small></summary>
      {past.map(renderMeeting)}
    </details>}
  </section>;
}
