import { ContentLoader } from './BoundaryState';
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, api } from "../lib/api";
import { useI18n } from "../lib/language";
import { agendaDay } from "../lib/chronelleAgenda";
import { meetingRangeFromLocalTimes, meetingTimeFields, newMeetingRange } from "../lib/researchMeetingTime";
import type { ChronelleFriendInviteDraft, ChronelleFriendInviteOptions } from "../lib/chronelleProfile";
import { ChronelleInviteSchedule } from "./ChronelleInviteSchedule";
import { SelectControl } from "./SettingRow";

export function ChronelleFriendInvite({ target, accountScope, day, onBusy, onSent, onBind }: {
  target: { kind: "friend"; id: number; name: string } | { kind: "open"; id: number; name: string };
  accountScope: string;
  day: Date;
  onBusy: (busy: boolean) => void;
  onSent: (messageId: number) => void;
  onBind?: () => void;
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
  const [bindingRequired, setBindingRequired] = useState(false);
  const [group, setGroup] = useState("");
  const [title, setTitle] = useState("");
  const [dates, setDates] = useState({ start: range.start, end: range.end });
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
    if (["binding_required", "binding_superseded", "binding_revoked", "binding_expired"].includes(code)) {
      if (target.kind === "open") setBindingRequired(true);
      return t(target.kind === "open" ? "chronelle.openInvite.bindToSend" : "chronelle.friendInvite.bindingChanged");
    }
    if (code === "friend_unavailable" || code === "invitation_recipient_unavailable") return t("chronelle.friendInvite.unavailable");
    return t("chronelle.friendInvite.failed");
  }

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setBindingRequired(false);
    setOptions(null);
    const request = target.kind === "open" ? api.chronelleOpenInvitationOptions(target.id, accountScope, controller.signal)
      : api.chronelleFriendInviteOptions(target.id, controller.signal);
    void request.then(value => {
      if (controller.signal.aborted) return;
      setOptions(value);
      setGroup(value.groups.length === 1 ? String(value.groups[0].id) : "");
    }).catch(cause => {
      if (!controller.signal.aborted) setError(errorMessage(cause));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [target.id, target.kind, accountScope, revision]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!options || sending.current || !title.trim() || !group) return;
    let body = attempt;
    if (!body) {
      try {
        const period = meetingRangeFromLocalTimes(dates, range.timezone);
        body = {
          context: options.context, command_id: crypto.randomUUID(), title: title.trim(),
          start: period.start, end: period.end, timezone: range.timezone, group_id: Number(group),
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
      const result = await (target.kind === "open" ? api.sendChronelleOpenInvitation(target.id, body, accountScope)
        : api.sendChronelleFriendInvite(target.id, body, accountScope));
      if (mounted.current) onSent(result.message_id);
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

  if (loading) return <ContentLoader label={t('common.loading')} variant="compact" />;
  if (bindingRequired && onBind) return <div className="chronelle-friend-invite-state">
    <p>{error}</p><button type="button" className="button" onClick={onBind}>{t("research.calendarUI.bind")}</button>
  </div>;
  if (!options) return <div className="chronelle-friend-invite-state"><p role="alert">{error}</p><button type="button" className="ghost-button" onClick={() => setRevision(value => value + 1)}>{t("common.retry")}</button></div>;
  if (!options.groups.length) return <p className="chronelle-friend-invite-state" role="status">{t("research.calendarUI.noDestination")}</p>;

  const disabled = busy || Boolean(attempt);
  return <form className="chronelle-friend-invite" onSubmit={submit} onChange={() => setError("")}>
    <div className="chronelle-friend-invite-fields">
      <div className="chronelle-friend-invite-recipient">
        <span>{t(target.kind === "open" ? "chronelle.openInvite.chat" : "chronelle.friendInvite.friendLabel")}</span>
        <strong>{target.name}</strong>
      </div>
      <fieldset disabled={disabled}>
        <label className="chronelle-friend-invite-title">{t("chronelle.friendInvite.subject")}<input required value={title} maxLength={160} onChange={event => setTitle(event.target.value)} /></label>
        <ChronelleInviteSchedule value={dates} timezone={range.timezone} disabled={disabled} onChange={value => {
          setDates(value);
          setError("");
        }} />
        <SelectControl label={t("chronelle.friendInvite.destination")} disabled={disabled} value={group}
          triggerLabel={group ? undefined : t("chronelle.friendInvite.chooseCalendar")}
          options={options.groups.map(item => ({ label: item.name, value: String(item.id) }))}
          onChange={value => { setGroup(value); setError(""); }} />
        <details className="chronelle-friend-invite-more">
          <summary>{t("research.calendarUI.meetingOptions")}</summary>
          <label>{t("researchChronelle.location")}<input value={location} maxLength={1000} onChange={event => setLocation(event.target.value)} /></label>
          <label>{t("researchChronelle.description")}<textarea value={description} maxLength={20000} rows={2} onChange={event => setDescription(event.target.value)} /></label>
        </details>
      </fieldset>
    </div>
    <footer className="chronelle-friend-invite-footer">
      {error ? <p className="chronelle-friend-invite-error" role="alert">{error}</p> : null}
      <small>{t(target.kind === "open" ? "chronelle.openInvite.hint" : "chronelle.friendInvite.hint")}</small>
      <button type="submit" className="button" disabled={busy || !title.trim() || !group}>{t(busy ? "research.calendarUI.sending" : attempt ? "common.retry" : "researchChronelle.sendInvitation")}</button>
    </footer>
  </form>;
}
