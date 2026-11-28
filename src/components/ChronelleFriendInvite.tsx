import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, api } from "../lib/api";
import { useI18n } from "../lib/language";
import { agendaDay } from "../lib/chronelleAgenda";
import { meetingRangeFromFields, meetingTimeFields, newMeetingRange } from "../lib/researchMeetingTime";
import type { ChronelleFriendInviteDraft, ChronelleFriendInviteOptions } from "../lib/chronelleProfile";

export function ChronelleFriendInvite({ friendId, friendName, accountScope, day, onBusy, onSent }: {
  friendId: number;
  friendName: string;
  accountScope: string;
  day: Date;
  onBusy: (busy: boolean) => void;
  onSent: () => void;
}) {
  const { t } = useI18n();
  const [range] = useState(() => {
    const initial = newMeetingRange();
    const fields = meetingTimeFields(initial);
    if (agendaDay(day) > agendaDay()) {
      const date = meetingTimeFields({ ...initial, start: day.toISOString(), end: day.toISOString() }).from;
      return { start: `${date}T09:00`, end: `${date}T09:30`, timezone: initial.timezone };
    }
    return { start: `${fields.from}T${fields.startTime}`, end: `${fields.to}T${fields.endTime}`, timezone: initial.timezone };
  });
  const [options, setOptions] = useState<ChronelleFriendInviteOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [group, setGroup] = useState("");
  const [title, setTitle] = useState("");
  const [start, setStart] = useState(range.start);
  const [end, setEnd] = useState(range.end);
  const [otherDay, setOtherDay] = useState(range.start.slice(0, 10) !== range.end.slice(0, 10));
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState<ChronelleFriendInviteDraft | null>(null);
  const sending = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  function errorMessage(cause: unknown) {
    const code = cause instanceof ApiError ? cause.message : "";
    if (code === "binding_required" || code === "binding_superseded" || code === "binding_revoked" || code === "binding_expired") return t("chronelle.friendInvite.bindingChanged");
    if (code === "friend_unavailable" || code === "invitation_recipient_unavailable") return t("chronelle.friendInvite.unavailable");
    return t("chronelle.friendInvite.failed");
  }

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    void api.chronelleFriendInviteOptions(friendId, controller.signal).then(value => {
      if (controller.signal.aborted) return;
      setOptions(value);
      if (value.groups.length === 1) setGroup(String(value.groups[0].id));
    }).catch(cause => {
      if (!controller.signal.aborted) setError(errorMessage(cause));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [friendId, revision]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!options || sending.current || !title.trim() || !group) return;
    let body = attempt;
    if (!body) {
      try {
        const [from, startTime] = start.split("T");
        const [to, endTime] = end.split("T");
        const dates = meetingRangeFromFields({ from, to, startTime, endTime }, range.timezone, false);
        body = {
          context: options.context, command_id: crypto.randomUUID(), title: title.trim(),
          start: dates.start, end: dates.end, timezone: range.timezone, group_id: Number(group),
          location: location.trim(), description: description.trim(),
        };
      } catch {
        setError(t("chronelle.friendInvite.invalidTime"));
        return;
      }
    }
    sending.current = true;
    setBusy(true);
    onBusy(true);
    setError("");
    try {
      await api.sendChronelleFriendInvite(friendId, body, accountScope);
      if (mounted.current) onSent();
    } catch (cause) {
      if (!mounted.current) return;
      const definitive = cause instanceof ApiError && cause.status < 500;
      setAttempt(definitive ? null : body);
      setError(definitive ? errorMessage(cause) : t("chronelle.friendInvite.uncertain"));
    } finally {
      sending.current = false;
      if (mounted.current) { setBusy(false); onBusy(false); }
    }
  }

  if (loading) return <p className="chronelle-friend-invite-state" role="status">{t("common.loading")}</p>;
  if (!options) return <div className="chronelle-friend-invite-state"><p role="alert">{error}</p><button type="button" className="ghost-button" onClick={() => setRevision(value => value + 1)}>{t("common.retry")}</button></div>;
  if (!options.groups.length) return <p className="chronelle-friend-invite-state" role="status">{t("research.calendarUI.noDestination")}</p>;

  const [startDay, startTime] = start.split("T");
  const [endDay, endTime] = end.split("T");
  return <form className="chronelle-friend-invite" onSubmit={submit} onChange={() => setError("")}>
    <div className="chronelle-friend-invite-fields">
      <div className="chronelle-friend-invite-recipient">
        <span>{t("chronelle.friendInvite.friendLabel")}</span>
        <strong>{friendName}</strong>
      </div>
      <fieldset disabled={busy || Boolean(attempt)}>
        <label className="chronelle-friend-invite-title">{t("chronelle.friendInvite.subject")}<input required value={title} maxLength={160} onChange={event => setTitle(event.target.value)} /></label>
        <div className="chronelle-friend-invite-when">
          <div className="chronelle-friend-invite-date">
            <label>{t("chronelle.friendInvite.date")}<input type="date" required value={startDay} onChange={event => {
              const value = event.target.value;
              setStart(`${value}T${startTime}`);
              if (!otherDay || endDay < value) setEnd(`${value}T${endTime}`);
            }} /></label>
            <button type="button" className="ghost-button" aria-expanded={otherDay} onClick={() => {
              if (otherDay) setEnd(`${startDay}T${endTime}`);
              setOtherDay(!otherDay);
            }}>{t("chronelle.friendInvite.overnight")}</button>
          </div>
          <div className="chronelle-friend-invite-times">
            <label>{t("research.calendarUI.startTime")}<input required type="time" value={startTime} onChange={event => setStart(`${startDay}T${event.target.value}`)} /></label>
            <label>{t("research.calendarUI.endTime")}<input required type="time" value={endTime} onChange={event => setEnd(`${endDay}T${event.target.value}`)} /></label>
          </div>
          {otherDay ? <label>{t("chronelle.friendInvite.endDate")}<input required type="date" min={startDay} value={endDay} onChange={event => setEnd(`${event.target.value}T${endTime}`)} /></label> : null}
        </div>
        <label>{t("chronelle.friendInvite.destination")}<select required value={group} onChange={event => setGroup(event.target.value)}>
          <option value="" disabled>{t("chronelle.friendInvite.chooseCalendar")}</option>
          {options.groups.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <details className="chronelle-friend-invite-more">
          <summary>{t("research.calendarUI.meetingOptions")}</summary>
          <label>{t("researchChronelle.location")}<input value={location} maxLength={1000} onChange={event => setLocation(event.target.value)} /></label>
          <label>{t("researchChronelle.description")}<textarea value={description} maxLength={20000} rows={2} onChange={event => setDescription(event.target.value)} /></label>
        </details>
      </fieldset>
    </div>
    <footer className="chronelle-friend-invite-footer">
      {error ? <p className="chronelle-friend-invite-error" role="alert">{error}</p> : null}
      <small>{t("chronelle.friendInvite.hint")}</small>
      <button type="submit" className="button" disabled={busy || !title.trim() || !group}>{t(busy ? "research.calendarUI.sending" : attempt ? "common.retry" : "researchChronelle.sendInvitation")}</button>
    </footer>
  </form>;
}
