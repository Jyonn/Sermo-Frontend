import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { api, ApiError } from "../lib/api";
import { useI18n, type TranslationKey } from "../lib/language";
import { audiences, localMinute, tomorrowAt, previewBubble, reservationInput, scheduledSeconds,
  type Audience, type Reservation, type ScheduleAction, type ScheduleReport, type ScheduleDraft } from "../lib/scheduledChat";
import { cacheSchedule, cachedSchedule } from "../lib/scheduledCache";
import { uploadMessageMedia, toMessageUploadError } from "../lib/messageUpload";
import { resolveStableResourceUri } from "../lib/stableResource";
import { showToast } from "../lib/toast";
import type { ChatMessage } from "../types";
import { BottomSheet } from "./BottomSheet";
import { ContentLoader } from "./BoundaryState";
import { ConfirmDialog } from "./ConfirmDialog";
import { DatePickerField } from "./DatePickerField";
import { SettingSwitch } from "./SettingRow";
import { UserAvatar } from "./UserAvatar";
import "./ChatSchedule.css";

export interface ScheduleHandle {
  open: () => void;
  configure: (drafts: ScheduleDraft[], consumeText?: boolean) => boolean;
}
interface ScheduleProps {
  chatId: number;
  scope: string;
  active: boolean;
  showInThread: boolean;
  renderBubble: (message: ChatMessage) => ReactNode;
  onResize: () => void;
  onScheduled: (consumeText: boolean) => void;
  onCompose: () => void;
}

const audienceIcon = { private: "lock", visible: "visibility", reveal: "mail" };
const errors: Record<string, TranslationKey> = {
  "SCHEDULE@STALE": "schedule.stale", "SCHEDULE@VIP": "schedule.vip",
  "SCHEDULE@LIMIT": "schedule.limit", "SCHEDULE@TIME": "schedule.timeError",
};

function icon(name: string) {
  return <span className="material-symbols-outlined" aria-hidden="true">{name}</span>;
}

function Summary({ item, draft }: { item?: Reservation; draft?: ScheduleDraft }) {
  const { t } = useI18n();
  const [source, setSource] = useState<string>();
  const file = draft?.file;
  useEffect(() => {
    if (!file || !["video", "image"].includes(draft?.kind ?? "")) return;
    const url = URL.createObjectURL(file);
    setSource(url);
    return () => URL.revokeObjectURL(url);
  }, [file, draft?.kind]);
  const bubble = item && previewBubble(item, t("schedule.sealed"));
  const payload = bubble?.payload;
  const thumbnail = resolveStableResourceUri(draft?.thumbnail || payload?.thumbnail_uri ||
    (payload?.kind === "sticker" ? payload.uri : undefined));
  const kind = payload?.kind;
  const label = draft?.label || bubble?.text || payload?.file_name || payload?.address ||
    (kind === "sticker" ? t("sticker.messagePlaceholder") :
      kind === "location" ? t("media.location") : kind === "audio" ? t("media.audio") :
      kind === "video" ? t("media.video") : kind === "image" ? t("media.image") : t("media.file"));
  return <span className="chat-schedule-summary">
    {source && draft?.kind === "video" ? <video src={source} muted playsInline preload="metadata" /> :
      (source || thumbnail) && <img alt="" src={source || thumbnail || undefined} />}
    <span>{label}</span>
  </span>;
}

function useSchedule(active: boolean, chatId: number, scope: string) {
  const [report, setReport] = useState<ScheduleReport | undefined>(() => cachedSchedule(scope, chatId));
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<TranslationKey>();
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(n => n + 1), []);
  const reading = useRef<AbortController>();
  const writing = useRef(false);
  const clock = useRef(report ? report.now * 1000 - Date.now() : 0);
  const now = () => Math.floor((Date.now() + clock.current) / 1000);

  function receive(data: ScheduleReport) {
    cacheSchedule(scope, chatId, data);
    clock.current = data.now * 1000 - Date.now();
    setReport(data);
    setFailed(false);
  }

  useEffect(() => {
    if (!active) return;
    const changed = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (detail.scope === scope && detail.chatId === chatId) refresh();
    };
    window.addEventListener("sermo:scheduled-changed", changed);
    window.addEventListener("online", refresh);
    const resume = () => { if (!document.hidden) refresh(); };
    document.addEventListener("visibilitychange", resume);
    return () => {
      window.removeEventListener("sermo:scheduled-changed", changed);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [active, chatId, scope, refresh]);

  useEffect(() => {
    if (!active || busy) return;
    const controller = new AbortController();
    reading.current = controller;
    let timer: number | undefined;
    api.scheduledMessages(chatId, scope, controller.signal).then(data => {
      if (controller.signal.aborted) return;
      receive(data);
      // State sync normally invalidates the queue. Also recheck at the
      // deadline in case the device missed an event while backgrounded.
      const next = data.items.find(item => item.status === "pending");
      if (next) timer = window.setTimeout(refresh,
        Math.min(86400000, next.scheduled_at > data.now ? (next.scheduled_at - data.now) * 1000 + 800 : 10000));
    }).catch(cause => {
      if (controller.signal.aborted) return;
      setFailed(true);
      if (cause instanceof ApiError && [400, 401, 403, 404].includes(cause.status)) {
        cacheSchedule(scope, chatId, null);
        setReport(undefined);
      }
      else timer = window.setTimeout(refresh, 30000);
    });
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [chatId, scope, revision, active, busy, refresh]);

  async function update(action: ScheduleAction) {
    if (writing.current) return false;
    writing.current = true;
    reading.current?.abort();
    setBusy(true);
    setError(undefined);
    try {
      receive(await api.changeScheduledMessages(chatId, scope, action));
      return true;
    } catch (cause) {
      setError((cause instanceof ApiError && errors[cause.identifier]) || "schedule.error");
      return false;
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }
  return { report, failed, refresh, update, error, setError, busy, now };
}

// Mounted per account and conversation, outside the virtual list. No schedule
// response can change the message cursor, selection range or unread target.
export const ChatSchedule = forwardRef<ScheduleHandle, ScheduleProps>(function ChatSchedule(
  { chatId, scope, active, showInThread, renderBubble, onResize, onScheduled, onCompose }, ref,
) {
  const { t, locale } = useI18n();
  const { report, failed, refresh, update, error, setError, busy: updating, now } = useSchedule(active, chatId, scope);
  const [page, setPage] = useState<"new" | "list" | "edit" | null>(null);
  const [editing, setEditing] = useState<Reservation>();
  const [confirmation, setConfirmation] = useState<"cancel" | "send">();
  const [text, setText] = useState("");
  const [visibility, setVisibility] = useState<Audience>("private");
  const [minute, setMinute] = useState("");
  const [drafts, setDrafts] = useState<(ScheduleDraft & { requestId: string })[]>([]);
  const [consumeText, setConsumeText] = useState(false);
  const [progress, setProgress] = useState<number>();
  const [uploadError, setUploadError] = useState("");
  const busy = updating || progress !== undefined;
  const uploading = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const anchor = useRef<HTMLDivElement>(null);
  const items = report?.items ?? [];
  const quota = report?.quota;
  const first = showInThread && !report?.hidden ? items[0] : undefined;
  const list = page === "list" || (page === "new" && !quota?.vip);
  const isText = !(editing?.type ?? drafts[0]?.type);
  const overQuota = !editing && !!quota && drafts.length > quota.remaining;
  const seconds = scheduledSeconds(minute);
  const validTime = quota && seconds > now() && seconds <= quota.latest;
  const length = Array.from(text.trim()).length;
  const invalidContent = isText && (!length || length > (quota?.max_length ?? 0));
  const stale = editing && !items.some(item => item.id === editing.id && item.version === editing.version);

  function open(item?: Reservation, incoming?: ScheduleDraft[], consume = false) {
    if (busy) return;
    setEditing(item);
    setDrafts((incoming ?? []).map(draft => ({...draft, requestId: crypto.randomUUID()})));
    setConsumeText(consume);
    setText(item?.content ?? incoming?.[0]?.content ?? "");
    setVisibility(item?.visibility ?? "private");
    setMinute(localMinute(item?.scheduled_at ?? now() + 3600));
    setUploadError("");
    setError(undefined);
    setPage(item ? "edit" : incoming ? "new" : "list");
    refresh();
  }
  useImperativeHandle(ref, () => ({
    open: () => open(),
    configure: (incoming, consume) => {
      if (!incoming.length || busy || page !== null) return false;
      open(undefined, incoming, consume);
      return true;
    },
  }));
  const resize = useRef(onResize);
  resize.current = onResize;
  useLayoutEffect(() => {
    if (!anchor.current) return;
    resize.current();
    const observer = new ResizeObserver(() => resize.current());
    observer.observe(anchor.current);
    return () => observer.disconnect();
  }, [first?.id, first?.version]);

  function stamp(item: Reservation) {
    const date = new Date(item.scheduled_at * 1000);
    return date.toLocaleString(locale, {
      year: date.getFullYear() !== new Date(now() * 1000).getFullYear() ? "numeric" : undefined,
      month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    });
  }
  function close() {
    if (busy) return;
    setPage(null);
    setEditing(undefined);
    setConfirmation(undefined);
    setText("");
    setDrafts([]);
  }
  async function save() {
    if (!validTime || !quota?.vip || invalidContent || stale || busy || uploading.current || overQuota) return;
    const timing = { scheduled_at: seconds, visibility };
    uploading.current = true;
    setUploadError("");
    setError(undefined);
    try {
      let action: ScheduleAction;
      if (editing) {
        action = { ...timing, action: "edit", id: editing.id, version: editing.version, content: isText ? text.trim() : undefined };
      } else {
        const parts = [];
        for (const [index, draft] of drafts.entries()) {
          let resource_id = draft.resource_id;
          if (draft.file && draft.kind && !resource_id) {
            setProgress(index / drafts.length);
            const upload = await uploadMessageMedia(draft.file, draft.kind,
              value => setProgress((index + value) / drafts.length), draft.duration, scope, draft.requestId);
            if (!mounted.current) return;
            resource_id = upload.resource.resource_id;
            // Reuse successful uploads if another part or the final POST fails.
            setDrafts(current => current.map(d => d.requestId === draft.requestId ? {...d, resource_id} : d));
          }
          parts.push(reservationInput({...draft, resource_id}, draft.requestId));
        }
        if (seconds <= now()) { setError("schedule.timeError"); return; }
        action = parts.length === 1 ? {...timing, ...parts[0], action: "create"} :
          {...timing, items: parts, action: "batch"};
      }
      const ok = await update(action);
      if (ok && mounted.current) {
        close();
        if (!editing) onScheduled(consumeText);
        showToast(t(editing ? "schedule.saved" : "schedule.created"));
      }
    } catch (cause) {
      setUploadError(toMessageUploadError(cause).message);
    } finally {
      uploading.current = false;
      setProgress(undefined);
    }
  }
  async function confirm() {
    if (!editing || !confirmation) return;
    const ok = await update({ action: confirmation, id: editing.id, version: editing.version });
    setConfirmation(undefined);
    if (ok) {
      close();
      showToast(t(confirmation === "cancel" ? "schedule.cancelled" : "schedule.sent"));
    }
  }

  return <>
    {first && <div ref={anchor} className="chat-schedule-tail">
      <button className="chat-schedule-stamp" type="button" aria-haspopup="dialog" onClick={() => open()}>
        {icon(first.status === "failed" ? "error" : "schedule")}<time dateTime={new Date(first.scheduled_at * 1000).toISOString()}>{stamp(first)}</time>
        <span>{t(first.status === "failed" ? "schedule.failed" : `schedule.${first.visibility}`)}</span>
        {items.length > 1 && <b>+{items.length - 1}</b>}{icon("chevron_right")}
      </button>
      <div className="chat-schedule-preview">
        {first.payload ? renderBubble(previewBubble(first, t("schedule.sealed"))) : <>
        <div ref={node => { if (node) node.inert = true; }} aria-hidden="true">{renderBubble(previewBubble(first, t("schedule.sealed")))}</div>
        <button type="button" className="chat-schedule-hit" aria-haspopup="dialog"
          aria-label={`${first.author.name} · ${first.content ?? t("schedule.sealed")} · ${t(first.mine ? "common.edit" : "schedule.title")}`}
          onClick={() => open(first.mine ? first : undefined)} />
        </>}
      </div>
    </div>}
    <BottomSheet open={page !== null} title={t(editing ? "schedule.edit" : "schedule.title")}
      className="chat-schedule-sheet" onClose={close}
      titleAccessory={quota?.vip && <small className="chat-schedule-quota">{t("schedule.quota", { remaining: quota.remaining, limit: quota.limit })}</small>}>
      {!report || !quota ? (failed
        ? <button type="button" className="button secondary" onClick={refresh}>{t("common.retry")}</button>
        : <ContentLoader label={t("common.loading")} variant="compact" />)
        : <>
          {list ? <>
            <div className="chat-schedule-list-head">
              <strong>{t("schedule.queue")} · {items.length}</strong>
              {quota.vip && <button disabled={busy || !quota.remaining} type="button" onClick={() => { close(); onCompose(); }}>
                {icon("add")}{t("schedule.new")}
              </button>}
            </div>
            {!quota.vip && <p className="chat-schedule-hint">{t("schedule.vip")}</p>}
            <div className="chat-schedule-queue">
              {!items.length && <div className="chat-schedule-empty">{icon("schedule")}{t("schedule.empty")}</div>}
              {items.map(item => {
                const body = <>
                  <UserAvatar className="avatar" userId={item.author.user_id} name={item.author.name} uri={item.author.avatar_uri} />
                  <div><strong>{item.author.name}</strong><time>{stamp(item)}</time>
                    <Summary item={item} />
                    <small>{icon(audienceIcon[item.visibility])}{t(`schedule.${item.visibility}`)}
                      {item.status === "failed" && <b>{t("schedule.failed")}</b>}</small>
                  </div>
                </>;
                return item.mine ? <button type="button" className="chat-schedule-row" key={item.id} onClick={() => open(item)} disabled={busy}>
                  {body}{icon("chevron_right")}
                </button> : <div key={item.id} className="chat-schedule-row">{body}</div>;
              })}
            </div>
          </> : <>
            {editing?.status === "failed" && <p className="chat-schedule-error">{t("schedule.failed")}</p>}
            {editing && isText ? <div className="chat-schedule-writing">
              <textarea aria-label={t("schedule.placeholder")} placeholder={t("schedule.placeholder")} value={text}
                disabled={busy || !quota.vip} onChange={e => setText(e.target.value)} rows={3} />
              <small className={length > quota.max_length ? "is-error" : undefined}>{length} / {quota.max_length}</small>
            </div> : <div className="chat-schedule-content">
              {editing ? <Summary item={editing} /> : drafts.map(draft => <Summary key={draft.requestId} draft={draft} />)}
            </div>}
            <fieldset disabled={busy} className="chat-schedule-controls">
            <div className="chat-schedule-date">
              <DatePickerField label={t("schedule.date")} required min={localMinute(now()).slice(0, 10)} max={localMinute(quota.latest).slice(0, 10)}
                value={minute.slice(0, 10)} onChange={date => setMinute(date + minute.slice(10))} />
              <label>{t("schedule.time")}<input type="time" value={minute.slice(11)} onChange={e => setMinute(minute.slice(0, 11) + e.target.value)} /></label>
            </div>
            <div className="chat-schedule-presets">
              <button type="button" onClick={() => setMinute(localMinute(now() + 3600))}>{t("schedule.hour")}</button>
              <button type="button" onClick={() => setMinute(localMinute(tomorrowAt(now())))}>{t("schedule.midnight")}</button>
              <button type="button" onClick={() => setMinute(localMinute(tomorrowAt(now(), 9)))}>{t("schedule.morning")}</button>
            </div>
            <div>
              <div className="chat-schedule-tabs chat-schedule-visibility" role="group" aria-label={t("schedule.before")}>
                {audiences.map(value => <button key={value} type="button" aria-pressed={visibility === value}
                  onClick={() => setVisibility(value)} disabled={busy}>{icon(audienceIcon[value])}{t(`schedule.${value}`)}</button>)}
              </div>
              <p className="chat-schedule-hint" aria-live="polite">{t(`schedule.${visibility}Hint`)}</p>
            </div>
            </fieldset>
            <button type="button" className="button primary chat-schedule-submit"
              disabled={busy || !quota.vip || !validTime || invalidContent || overQuota || stale}
              onClick={() => void save()}>{progress !== undefined
                ? t("message.sendProgress", { progress: Math.round(progress * 100) })
                : editing ? t("common.save") : drafts.length > 1 ? t("schedule.batch", {count: drafts.length}) : t("schedule.submit")}</button>
            {uploadError && <p role="alert" className="chat-schedule-error">{uploadError}</p>}
            {!editing && invalidContent && <p className="chat-schedule-error">{length} / {quota.max_length}</p>}
            {editing && <div className="chat-schedule-edit-actions">
              <button type="button" disabled={busy || stale} onClick={() => setConfirmation("cancel")}>{t("schedule.cancel")}</button>
              <button type="button" disabled={busy || stale || !quota.vip} onClick={() => setConfirmation("send")}>{t("schedule.send")}</button>
            </div>}
          </>}
          {(error || stale || (!list && (!validTime || overQuota)) || (list && quota.vip && !quota.remaining)) &&
            <p role="alert" className="chat-schedule-error">{t(error || (stale ? "schedule.stale" : !validTime ? "schedule.timeError" : "schedule.limit"))}</p>}
          {list && <div className="chat-schedule-display">
            <span>{t("schedule.display")}</span>
            <SettingSwitch checked={!report.hidden} disabled={busy} label={t("schedule.display")}
              onChange={show => void update({ action: "hide", hidden: !show })} />
          </div>}
        </>}
    </BottomSheet>
    <ConfirmDialog open={!!confirmation} busy={busy} danger={confirmation === "cancel"}
      title={t(confirmation === "send" ? "schedule.confirmSend" : "schedule.confirmCancel")}
      description={t(confirmation === "send" ? "schedule.deliver" : "schedule.refund")}
      confirmLabel={t(confirmation === "send" ? "schedule.send" : "common.confirm")}
      onConfirm={() => void confirm()} onClose={() => setConfirmation(undefined)} />
  </>;
});
