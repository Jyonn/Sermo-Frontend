import { displayURL } from './chronelleBridge.ts';
import type { CalendarDisplays } from './researchCalendar.ts';
import { meetingLocalTime, meetingRangeFromFields, shiftMeetingDay } from './researchMeetingTime.ts';
import { normalizeAgenda } from './chronelleAgenda.ts';

export function calendarWeek(day: string, weekStart: number) {
  const offset = (new Date(day + 'T12:00Z').getUTCDay() - weekStart + 7) % 7;
  return Array.from({length: 7}, (_, i) => shiftMeetingDay(day, i - offset));
}

export const clockLabel = (minutes: number) =>
  [Math.floor(minutes / 60), minutes % 60].map(n => String(n).padStart(2, '0')).join(':');

export function calendarSlot(date: string, first: number, last: number, zone: string, allDay = false) {
  const start = Math.min(first, last) * 30;
  const end = (Math.max(first, last) + 1) * 30;
  if (start < 0 || end > 1440) throw new RangeError('Invalid slot');
  return meetingRangeFromFields({
    from: date, to: !allDay && end === 1440 ? shiftMeetingDay(date, 1) : date,
    startTime: clockLabel(start), endTime: clockLabel(end % 1440),
  }, zone, allDay);
}

type Entry = { start: string; end: string; all_day: boolean };
type Placed<T> = { event: T; start: number; end: number; until: number; lane: number; lanes: number };

// All-day dates are floating. Timed entries use the calendar's wall clock,
// including portions carried across midnight. Each overlap group has its own lane count.
export function calendarColumns<T extends Entry>(rows: T[], days: string[], zone: string) {
  const entries = rows.map(event => ({
    event,
    from: event.all_day ? event.start.slice(0, 10) : meetingLocalTime(event.start, zone),
    to: event.all_day ? event.end.slice(0, 10) : meetingLocalTime(event.end, zone),
  }));
  const minute = (time: string) => Number(time.slice(11,13)) * 60 + Number(time.slice(14,16));
  return days.map(date => {
    const allDay: T[] = [];
    const timed: Placed<T>[] = [];
    for (const {event, from, to} of entries) {
      if (event.all_day) {
        if (from <= date && date < to) allDay.push(event);
        continue;
      }
      if (from.slice(0,10) > date || to <= date + 'T00:00') continue;
      const start = from.slice(0,10) < date ? 0 : minute(from);
      const end = to.slice(0,10) > date ? 1440 : minute(to);
      timed.push({event, start, end: Math.min(1440, Math.max(start + 24, end)), until: end, lane: 0, lanes: 1});
    }
    timed.sort((a,b) => a.start - b.start || b.end - a.end);
    const ends: number[] = [];
    let group = 0;
    function finish(until: number) {
      while (group < until) timed[group++].lanes = ends.length;
      ends.length = 0;
    }
    timed.forEach((item, i) => {
      if (ends.every(end => end <= item.start)) finish(i);
      const free = ends.findIndex(end => end <= item.start);
      item.lane = free < 0 ? ends.length : free;
      ends[item.lane] = item.end;
    });
    finish(timed.length);
    return {date, allDay, timed};
  });
}

export function sharedSchedule(value: unknown, filtered: boolean) {
  const body = value as {events: Record<string,unknown>[]; coverage?: string; availability?: string};
  if (!Array.isArray(body?.events) || body.events.length > 10000) throw new Error('Invalid calendar data');
  const rows = body.events.map((row, index) => {
    const locked = filtered ? row.locked : row.visibility === 'busy';
    if (typeof locked !== 'boolean' || (!filtered && !locked && row.visibility !== 'details') ||
        typeof row.start !== 'string' || typeof row.end !== 'string' || !(Date.parse(row.end) > Date.parse(row.start))) {
      throw new Error('Invalid calendar entry');
    }
    return {...row, id: String(index), locked};
  });
  const events = normalizeAgenda(rows).map(event => {
    const color = body.events[Number(event.id)].color;
    return !event.locked && typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? {...event, color} : event;
  });
  if (events.length !== rows.length) throw new Error('Incomplete calendar');
  return {events, known: body.availability === 'known' && (filtered || body.coverage === 'complete')};
}

export async function fetchMergedSchedule(displays: CalendarDisplays['displays'], start: string, end: string, signal: AbortSignal) {
  const target = displays.length && displayURL(displays[0].url);
  if (!target || displays.some(d => d.url !== target.url || !d.token)) throw new Error('Invalid calendar provider');
  const response = await fetch(target.origin + '/api/oauth/display/merged/', {
    method: 'POST', credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
    headers: {'Content-Type':'application/json'}, signal,
    body: JSON.stringify({tokens: displays.map(d => d.token), start, end, parent_origin: location.origin}),
  });
  if (!response.ok) throw new Error('Calendar unavailable');
  return sharedSchedule(await response.json(), false);
}
