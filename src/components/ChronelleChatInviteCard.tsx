import { useEffect, useRef, useState } from "react";
import { ApiError, api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useI18n } from "../lib/language";
import { calendarTimezone, eventDateRange } from "../lib/researchChronelle";
import { buildTabCacheScope } from "../lib/tabCache";
import type { ChronelleChatInvitation, ChronelleChatInvitationDetails, ChronelleChatInvitationResponse } from "../lib/chronelleProfile";
import { SettingsDialog } from "./SettingsDialog";
import "./ChronelleChatInviteCard.css";

const statusKey = {
  pending: "chronelle.friendInvite.pending",
  accepted: "chronelle.friendInvite.accepted",
  declined: "chronelle.friendInvite.declined",
  cancelled: "chronelle.friendInvite.cancelled",
  withdrawn: "chronelle.friendInvite.withdrawn",
} as const;

export function ChronelleChatInviteCard({ messageId, invitation }: { messageId: number; invitation: ChronelleChatInvitation }) {
  const { t, language } = useI18n();
  const { session } = useAuth();
  const scope = buildTabCacheScope(session?.user.space_id, session?.user.user_id);
  const isResponse = invitation.response_to !== undefined;
  const invitationId = invitation.response_to ?? messageId;
  const [open, setOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState<ChronelleChatInvitationDetails | null>(null);
  const [group, setGroup] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState<ChronelleChatInvitationResponse | null>(null);
  const sending = useRef(false);

  useEffect(() => {
    if (!open || !scope) return;
    const controller = new AbortController();
    setLoading(true);
    setDetail(null);
    setGroup("");
    setAttempt(null);
    setError("");
    void api.chronelleChatInvitation(invitationId, scope, controller.signal).then(value => {
      if (controller.signal.aborted) return;
      setDetail(value);
      if (value.groups?.length === 1) setGroup(String(value.groups[0].id));
    }).catch(() => {
      if (!controller.signal.aborted) setError(t("chronelle.friendInvite.detailsFailed"));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [open, revision, invitationId, scope]);

  async function respond(action: ChronelleChatInvitationResponse["action"]) {
    if (!detail?.can_respond || !scope || sending.current || (action === "accept" && !group)) return;
    const body = attempt ?? {
      action,
      proposal_version: detail.proposal_version,
      request_key: crypto.randomUUID(),
      ...(action === "accept" ? { group_id: Number(group) } : {}),
    };
    sending.current = true;
    setBusy(true);
    setError("");
    try {
      setDetail(await api.respondToChronelleChatInvitation(messageId, body, scope));
      setAttempt(null);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status < 500) {
        setAttempt(null);
        setError(t("chronelle.friendInvite.respondFailed"));
      } else {
        setAttempt(body);
        setError(t("chronelle.friendInvite.respondUncertain"));
      }
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  function status(value: string) {
    return t(statusKey[value as keyof typeof statusKey] ?? "chronelle.friendInvite.detailsFailed");
  }
  function range(value: ChronelleChatInvitation) {
    if (!Number.isFinite(Date.parse(value.start)) || !Number.isFinite(Date.parse(value.end))) return "";
    return eventDateRange({ ...value, id: String(messageId), all_day: Boolean(value.all_day) }, language);
  }
  const schedule = detail ?? invitation;
  const card = isResponse ? invitation : schedule;
  const date = new Date(card.start);
  const zone = calendarTimezone(schedule.timezone);
  const dateOptions = { timeZone: card.all_day ? "UTC" : calendarTimezone(card.timezone) };
  const calendarDate = Number.isFinite(date.getTime());
  return <>
    <button type="button" className={`message-chronelle-invite-card${isResponse ? " is-response" : ""}`}
      data-invitation-status={card.status} onClick={event => { event.stopPropagation(); setOpen(true); }}>
      <span className="message-chronelle-invite-day" aria-hidden="true">
        {isResponse ? <span className="material-symbols-outlined">{card.status === "accepted" ? "event_available" : "event_busy"}</span> : <>
          <small>{calendarDate ? date.toLocaleDateString(language, { ...dateOptions, month: "short" }) : ""}</small>
          <strong>{calendarDate ? date.toLocaleDateString(language, { ...dateOptions, day: "numeric" }) : ""}</strong>
        </>}
      </span>
      <span className="message-chronelle-invite-copy">
        <small>{t(isResponse ? "chronelle.friendInvite.responseCard" : "chronelle.friendInvite.card")} · {status(card.status)}</small>
        <strong>{card.title}</strong>
        <time>{range(card)}</time>
      </span>
      <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
    </button>
    <SettingsDialog open={open} title={t("chronelle.friendInvite.card")} onClose={() => { if (!sending.current) setOpen(false); }}>
      <div className="chronelle-chat-invite-detail">
        <div className="chronelle-chat-invite-overview">
          <strong>{schedule.title}</strong>
          <time>{range(schedule)}{!schedule.all_day && zone !== Intl.DateTimeFormat().resolvedOptions().timeZone ? ` · ${zone}` : ""}</time>
          <small role="status">{status(schedule.status)}</small>
        </div>
        {detail?.location ? <div className="chronelle-chat-invite-line"><span className="material-symbols-outlined" aria-hidden="true">location_on</span>{detail.location}</div> : null}
        {detail?.description ? <p className="chronelle-chat-invite-notes">{detail.description}</p> : null}
        {loading ? <p role="status">{t("common.loading")}</p> : null}
        {error ? <p className="chronelle-friend-invite-error" role="alert">{error}</p> : null}
        {detail?.can_respond && !isResponse ? <>
          <label className="chronelle-chat-invite-destination">{t("chronelle.friendInvite.destination")}
            <select value={group} disabled={busy || Boolean(attempt)} onChange={event => setGroup(event.target.value)}>
              <option disabled value="">{t(detail.groups?.length ? "chronelle.friendInvite.chooseCalendar" : "chronelle.permissions.noGroups")}</option>
              {detail.groups?.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <div className="chronelle-chat-invite-actions">
            {attempt ? <button type="button" className="button" disabled={busy} onClick={() => void respond(attempt.action)}>{t("common.retry")}</button> : <>
              <button type="button" className="ghost-button" disabled={busy} onClick={() => void respond("decline")}>{t("researchChronelle.respond.decline")}</button>
              <button type="button" className="button" disabled={busy || !group} onClick={() => void respond("accept")}>{t("researchChronelle.respond.accept")}</button>
            </>}
          </div>
        </> : null}
        {error && !attempt && !busy ? <button type="button" className="ghost-button" onClick={() => setRevision(value => value + 1)}>{t("chronelle.friendInvite.refresh")}</button> : null}
      </div>
    </SettingsDialog>
  </>;
}
