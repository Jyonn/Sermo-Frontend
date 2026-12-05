import { useRef, useState, type ReactNode } from "react";
import { ApiError } from "../lib/api";
import { useI18n } from "../lib/language";
import { showToast } from "../lib/toast";
import type { ChatMessage } from "../types";
import "./ChatRequestCard.css";

type RequestKind = "calendar" | "research" | "submission" | "city";

const kindIcons: Record<RequestKind, string> = {
  calendar: "calendar_month",
  research: "science",
  submission: "description",
  city: "location_on",
};

const statusIcons: Record<string, string> = {
  pending: "schedule",
  accepted: "check",
  shared: "check",
  declined: "close",
  expired: "timer_off",
  cancelled: "event_busy",
  withdrawn: "undo",
  conflict: "info",
};

export function RequestIcon({ name, className }: { name: string; className?: string }) {
  return <span className={`material-symbols-outlined${className ? ` ${className}` : ""}`} aria-hidden="true">{name}</span>;
}

export function ChatRequestCard({
  kind, label, title, status, statusLabel, detail, className, onOpen, actions,
}: {
  kind: RequestKind;
  label: string;
  title: string;
  status: string;
  statusLabel: string;
  detail?: ReactNode;
  className?: string;
  onOpen?: () => void;
  actions?: ReactNode;
}) {
  const classes = `chat-request-card${className ? ` ${className}` : ""}`;
  const content = <>
    <span className="chat-request-main">
      <span className="chat-request-mark"><RequestIcon name={kindIcons[kind]} /></span>
      <span className="chat-request-copy">
        <span className="chat-request-label">{label}</span>
        <strong>{title}</strong>
        {detail ? <span className="chat-request-detail">{detail}</span> : null}
      </span>
    </span>
    <span className="chat-request-footer">
      <span className="chat-request-status">
        <RequestIcon name={statusIcons[status] ?? "info"} /><span>{statusLabel}</span>
      </span>
      {onOpen ? <RequestIcon className="chat-request-open" name="chevron_right" /> : null}
    </span>
  </>;
  return onOpen ? (
    <button type="button" className={classes} data-request-kind={kind} data-request-status={status} onClick={event => {
      event.stopPropagation();
      onOpen();
    }}>{content}</button>
  ) : (
    <article className={classes} data-request-kind={kind} data-request-status={status}>
      {content}
      {actions ? <div className="chat-request-actions">{actions}</div> : null}
    </article>
  );
}

export function WeatherCityRequestCard({ message, canRespond, onChoose, onDecline }: {
  message: ChatMessage;
  canRespond: boolean;
  onChoose?: () => void;
  onDecline?: () => Promise<void>;
}) {
  const { t } = useI18n();
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [alreadyAnswered, setAlreadyAnswered] = useState(false);
  const status = message.payload?.weather_city_status ?? "pending";
  const actionable = canRespond && status === "pending" && !alreadyAnswered && onChoose && onDecline;
  const statusLabel = alreadyAnswered && status === "pending" ? t("weather.chat.answered")
    : status === "pending" && canRespond ? t("chat.request.awaitingYou") : t(`weather.chat.${status}`);

  async function decline() {
    if (!onDecline || sending.current) return;
    sending.current = true;
    setBusy(true);
    try {
      await onDecline();
    } catch (cause) {
      const answered = cause instanceof ApiError && cause.message === "weather_request_answered";
      setAlreadyAnswered(answered);
      showToast(t(answered ? "weather.chat.answered" : "weather.chat.actionFailed"), "error");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return <ChatRequestCard kind="city" label={t("weather.chat.title")} title={t("weather.chat.requestCardTitle")}
    status={status} statusLabel={statusLabel}
    actions={actionable ? <>
      <button type="button" disabled={busy} className="chat-request-decline" onClick={() => void decline()}>{t("weather.chat.decline")}</button>
      <button type="button" disabled={busy} className="chat-request-choose" onClick={onChoose}>{t("weather.chat.chooseCity")}</button>
    </> : undefined} />;
}
