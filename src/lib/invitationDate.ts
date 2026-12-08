import { meetingLocalTime, shiftMeetingDay } from "./researchMeetingTime.ts";

type RelativeLabel = (key: "today" | "tomorrow" | "thisWeek", weekday?: string) => string;
type InvitationDates = { start: string; end: string; all_day?: boolean };

export function invitationDayLabel(day: string, locale: string, nowDay: string, label: RelativeLabel) {
  if (day === nowDay) return label("today");
  if (day === shiftMeetingDay(nowDay, 1)) return label("tomorrow");
  const date = new Date(day + "T12:00Z");
  const weekdayIndex = new Date(nowDay + "T12:00Z").getUTCDay();
  const weekEnd = shiftMeetingDay(nowDay, (7 - weekdayIndex) % 7);
  if (day > nowDay && day <= weekEnd) {
    const weekday = new Intl.DateTimeFormat(locale, { weekday: locale.startsWith("zh") ? "short" : "long", timeZone: "UTC" }).format(date);
    return label("thisWeek", weekday);
  }
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

export function invitationDateRange(schedule: InvitationDates, locale: string, zone: string, label: RelativeLabel, now = new Date()) {
  if (!Number.isFinite(Date.parse(schedule.start)) || !Number.isFinite(Date.parse(schedule.end))) return "";
  const dayOf = (value: string) => schedule.all_day ? value.slice(0, 10) : meetingLocalTime(value, zone).slice(0, 10);
  const today = meetingLocalTime(now.toISOString(), zone).slice(0, 10);
  const first = dayOf(schedule.start);
  const last = schedule.all_day ? shiftMeetingDay(dayOf(schedule.end), -1) : dayOf(schedule.end);
  const formatDay = (day: string) => invitationDayLabel(day, locale, today, label);
  const date = formatDay(first);
  if (schedule.all_day) return first === last ? date : `${date} – ${formatDay(last)}`;

  const clock = new Intl.DateTimeFormat(locale, { timeStyle: "short", timeZone: zone });
  const start = clock.format(new Date(schedule.start));
  const end = clock.format(new Date(schedule.end));
  return first === last ? `${date} · ${start}–${end}` : `${date} · ${start} – ${formatDay(last)} · ${end}`;
}
