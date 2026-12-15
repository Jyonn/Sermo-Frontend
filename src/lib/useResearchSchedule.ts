import { useEffect, useState } from 'react';
import { api } from './api';
import type { CalendarDisplays } from './researchCalendar';
import { calendarSlot, fetchMergedSchedule, sharedSchedule } from './researchSchedule';

// Restricted calendars are projected by Frienden one day at a time. Never
// exchange those for a broader Chronelle display token, even when switching views.
export function useResearchSchedule(project: number, members: number[], day: string, zone: string,
  week: {start:string; end:string}, revision: number) {
  const [retry, setRetry] = useState(0);
  const ids = members.join(',');
  const scope = [project, ids, retry].join(':');
  const [grant, setGrant] = useState<{scope:string; value?:CalendarDisplays; error?:unknown}>();
  const [result, setResult] = useState<{key:string; value?:ReturnType<typeof sharedSchedule>; error?:unknown}>();
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    setGrant(undefined);
    if (!ids) return;
    const controller = new AbortController();
    const memberIds = ids.split(',').map(Number);
    let timer: number;
    async function renew() {
      try {
        const value = await api.researchCalendarAction<CalendarDisplays>(project,
          {action:'display', members:memberIds}, controller.signal);
        if (controller.signal.aborted) return;
        if (!value.filtered && (value.displays.length !== memberIds.length ||
          !memberIds.every(id => value.displays.some(d => d.member_id === id)))) throw new Error('Incomplete selection');
        setGrant({scope, value});
        if (value.renew_after) timer = window.setTimeout(renew, value.renew_after * 1000);
      } catch (error) {
        if (!controller.signal.aborted) setGrant({scope, error});
      }
    }
    void renew();
    return () => {controller.abort(); window.clearTimeout(timer);};
  }, [project, ids, scope]);

  const current = grant?.scope === scope ? grant : undefined;
  const access = current?.value;
  const filtered = !!access?.filtered;
  const {start, end} = filtered ? calendarSlot(day, 0, 0, zone, true) : week;
  const key = [scope, start, end, filtered, revision, refresh].join(':');
  useEffect(() => {
    setResult(previous => access && previous?.key === key ? previous : undefined);
    if (!access) return;
    const {displays} = access;
    const controller = new AbortController();
    const {signal} = controller;
    let timer: number;
    async function read() {
      const timeout = window.setTimeout(() => {
        if (signal.aborted) return;
        controller.abort();
        setResult({key, error:new Error('Calendar timed out')});
      }, 20000);
      try {
        const value = filtered
          ? sharedSchedule(await api.researchCalendarAction(project,
            {action:'agenda', members:ids.split(',').map(Number), start, end}, signal), true)
          : await fetchMergedSchedule(displays, start, end, signal);
        if (signal.aborted) return;
        setResult({key, value});
        timer = window.setTimeout(() => {if (!document.hidden) void read();}, 30000);
      } catch (error) {
        if (!signal.aborted) setResult({key, error});
      } finally {window.clearTimeout(timeout);}
    }
    const resume = () => {if (!document.hidden) setRefresh(n => n+1);};
    document.addEventListener('visibilitychange', resume);
    void read();
    return () => {
      controller.abort(); window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [project, ids, key, start, end, access, filtered]);
  const match = access && result?.key === key ? result : undefined;
  return {
    filtered, value:match?.value, error:current?.error ?? match?.error,
    retry: () => setRetry(n => n+1),
    refresh: () => setRefresh(n => n+1),
    // Legacy embed still works in browsers which block cross-origin fetch.
    fallback: !filtered && match?.error instanceof TypeError ? access?.displays : undefined,
  };
}
