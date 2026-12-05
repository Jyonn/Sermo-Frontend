import { useEffect, useRef, useState } from "react";
import { ApiError, api } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { ChronelleChatInvitation, ChronelleOpenInvitationDetails, ChronelleOpenInvitationSignup } from "../lib/chronelleProfile";
import { useI18n } from "../lib/language";
import { eventDateRange } from "../lib/researchChronelle";
import { buildTabCacheScope } from "../lib/tabCache";
import { showToast } from "../lib/toast";
import { ChatRequestCard } from "./ChatRequestCard";
import { ChronelleFriendInvite } from "./ChronelleFriendInvite";
import { ChronellePluginDialog } from "./ChronellePluginDialog";
import { SelectControl } from "./SettingRow";
import { SettingsDialog } from "./SettingsDialog";
import { SideDrawer } from "./SideDrawer";
import "./ChatCalendarAvailability.css";
import "./ChronelleChatInviteCard.css";

export function ChronelleOpenInviteComposer({ chat, accountScope, userId, onClose, onSent }: {
  chat: { id: number; title: string };
  accountScope: string;
  userId: number;
  onClose: () => void;
  onSent: (messageId: number) => void;
}) {
  const { t } = useI18n();
  const [bind, setBind] = useState(false);
  const [busy, setBusy] = useState(false);
  return <>
    <SideDrawer open={!bind} title={t("chronelle.openInvite.title")} showTitle trapFocus historyMode="route"
      className="chronelle-friend-invite-drawer" onClose={() => { if (!busy) onClose(); }}>
      <ChronelleFriendInvite target={{ kind: "open", id: chat.id, name: chat.title }} accountScope={accountScope}
        day={new Date()} onBusy={setBusy} onSent={onSent} onBind={() => setBind(true)} />
    </SideDrawer>
    {bind ? <ChronellePluginDialog open userId={userId} context={{ entry: "chat", chat: chat.id }}
      onClose={() => setBind(false)} onChange={() => setBind(false)} /> : null}
  </>;
}

function scheduleRange(schedule: ChronelleChatInvitation, messageId: number, language: string) {
  return eventDateRange({ ...schedule, id: String(messageId), all_day: Boolean(schedule.all_day) }, language);
}

export function ChronelleOpenInviteCard({ messageId, invitation }: { messageId: number; invitation: ChronelleChatInvitation }) {
  const { t, language } = useI18n();
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<ChronelleOpenInvitationDetails | null>(null);
  const schedule = detail ?? invitation;
  const status = signupStatus(schedule, detail);
  const range = scheduleRange(schedule, messageId, language);
  return <>
    <ChatRequestCard kind="calendar" label={t("chronelle.openInvite.card")} title={schedule.title}
      detail={<time dateTime={schedule.start}>{range}</time>} status={detail?.joined ? "accepted" : schedule.status}
      statusLabel={t(status)}
      className="message-chronelle-invite-card" onOpen={() => setOpen(true)} />
    {open ? <ChronelleOpenInviteDialog messageId={messageId} preview={schedule} onDetails={setDetail} onClose={() => setOpen(false)} /> : null}
  </>;
}

function signupStatus(schedule?: ChronelleChatInvitation, detail?: ChronelleOpenInvitationDetails | null) {
  if (detail?.status === "cancelled") return "chronelle.friendInvite.cancelled";
  if (detail?.joined) return "chronelle.openInvite.joined";
  if (detail?.status === "closed" || (schedule && Date.parse(schedule.end) <= Date.now())) return "chronelle.openInvite.closed";
  return detail?.organizer ? "chronelle.openInvite.organizer" : "chronelle.openInvite.open";
}

export function ChronelleOpenInviteDialog({ messageId, preview, onDetails, onClose }: {
  messageId: number;
  preview?: ChronelleChatInvitation;
  onDetails?: (detail: ChronelleOpenInvitationDetails) => void;
  onClose: () => void;
}) {
  const { t, language } = useI18n();
  const { session } = useAuth();
  const scope = buildTabCacheScope(session?.user.space_id, session?.user.user_id);
  const [detail, setDetail] = useState<ChronelleOpenInvitationDetails | null>(null);
  const [group, setGroup] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [attempt, setAttempt] = useState<ChronelleOpenInvitationSignup | null>(null);
  const [bind, setBind] = useState(false);
  const sending = useRef(false);

  useEffect(() => {
    if (!scope || bind) return;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    void api.chronelleOpenInvitation(messageId, scope, controller.signal).then(value => {
      if (controller.signal.aborted) return;
      setDetail(value);
      onDetails?.(value);
      setGroup(value.groups?.length ? String(value.groups[0].id) : "");
    }).catch(() => {
      if (!controller.signal.aborted) setError(t("chronelle.friendInvite.detailsFailed"));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [messageId, scope, revision, bind, onDetails]);

  async function join() {
    if (!scope || !detail?.can_join || !detail.proposal_version || !group || sending.current) return;
    const body = attempt ?? { group_id: Number(group), proposal_version: detail.proposal_version, request_key: crypto.randomUUID() };
    sending.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await api.joinChronelleOpenInvitation(messageId, body, scope);
      setDetail(result);
      onDetails?.(result);
      setAttempt(null);
      showToast(t("chronelle.openInvite.joined"));
    } catch (cause) {
      const definitive = cause instanceof ApiError && cause.status < 500;
      setAttempt(definitive ? null : body);
      setError(t(definitive ? "chronelle.friendInvite.respondFailed" : "chronelle.friendInvite.respondUncertain"));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  const schedule = detail ?? preview;
  const status = signupStatus(schedule, detail);
  return <>
    <SettingsDialog open={!bind} title={t("chronelle.openInvite.card")} onClose={() => { if (!sending.current) onClose(); }}>
      <div className="chronelle-chat-invite-detail">
        {schedule ? <div className="chronelle-chat-invite-overview">
          <strong>{schedule.title}</strong>
          <time dateTime={schedule.start}>{scheduleRange(schedule, messageId, language)}</time>
          <small role="status">{t(status)}</small>
        </div> : null}
        {detail?.location ? <div className="chronelle-chat-invite-line"><span className="material-symbols-outlined" aria-hidden="true">location_on</span>{detail.location}</div> : null}
        {detail?.description ? <p className="chronelle-chat-invite-notes">{detail.description}</p> : null}
        {loading ? <p role="status">{t("common.loading")}</p> : null}
        {error ? <p className="chronelle-friend-invite-error" role="alert">{error}</p> : null}
        {!loading && detail?.binding_required && status !== "chronelle.openInvite.closed" ? <>
          <p>{t("chronelle.openInvite.bindToJoin")}</p>
          <button type="button" className="button" onClick={() => setBind(true)}>{t("research.calendarUI.bind")}</button>
        </> : null}
        {!loading && detail?.can_join ? <>
          <SelectControl label={t("chronelle.friendInvite.destination")} value={group} disabled={busy || Boolean(attempt)}
            triggerLabel={group ? undefined : t("chronelle.permissions.noGroups")}
            options={(detail.groups ?? []).map(item => ({ value: String(item.id), label: item.name }))} onChange={setGroup} />
          <button type="button" className="button" disabled={!group || busy || Boolean(error && !attempt)}
            onClick={() => void join()}>{t(attempt ? "common.retry" : "chronelle.openInvite.join")}</button>
        </> : null}
        {error && !attempt && !busy ? <button type="button" className="ghost-button"
          onClick={() => setRevision(value => value + 1)}>{t("chronelle.friendInvite.refresh")}</button> : null}
      </div>
    </SettingsDialog>
    {bind && detail && session ? <ChronellePluginDialog open userId={session.user.user_id}
      context={{ entry: "chat", chat: detail.chat_id, invitation: messageId }}
      onClose={() => setBind(false)} onChange={() => setBind(false)} /> : null}
  </>;
}
