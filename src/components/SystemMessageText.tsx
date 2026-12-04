import type { ChatMessage } from "../types";
import { systemMessageParts, type SystemMessageContext } from "../lib/systemMessage";
import { useI18n } from "../lib/language";
import type { TranslationKey } from "../lib/i18n";
import "./SystemMessageText.css";

export function SystemMessageText({ message, context = {}, onOpenUser, onJumpToMessage, onOpenWeatherRequest }: {
  message: ChatMessage;
  context?: SystemMessageContext;
  onOpenUser?: (userId: number) => void;
  onJumpToMessage?: (messageId: number) => void;
  onOpenWeatherRequest?: (messageId: number) => void;
}) {
  const { t } = useI18n();
  const parts = systemMessageParts(message, context, (key, values) => t(key as TranslationKey, values));
  const payload = message.payload;
  const canOpenFootprints = payload?.event === "travel_map_shared" || payload?.kind === "map_access" && payload.chat_grant;
  const cityStatus = payload?.event === "weather_city_request" ? payload.weather_city_status : undefined;
  const messageId = message.id;

  return <span className="system-message-copy">
    {parts.map((part, index) => {
      if (typeof part === "string") return part;
      const messageLink = "messageId" in part;
      const label = messageLink ? part.label : part.name;
      const title = messageLink ? t("messageSearch.jumpToMessage") : part.self ? t("message.system.selfIdentity") : undefined;
      const data = messageLink ? {} : { "data-user-id": part.userId };
      const className = `message-system-reference${!messageLink && part.self ? " message-system-self" : ""}`;
      const action = messageLink ? onJumpToMessage : onOpenUser;
      const id = messageLink ? part.messageId : part.userId;
      return action ? (
        <button className={className} key={index} {...data} title={title} type="button" onClick={(event) => {
          event.stopPropagation();
          action(id);
        }}>{label}</button>
      ) : <span className={className} key={index} {...data} title={title}>{label}</span>;
    })}
    {cityStatus === "pending" && typeof messageId === "number" && payload?.weather_city_recipient_id === context.viewerId && onOpenWeatherRequest ? (
      <button type="button" className="message-system-reference message-system-city-action" onClick={event => {
        event.stopPropagation();
        onOpenWeatherRequest(messageId);
      }}>{t("weather.chat.goSet")}</button>
    ) : cityStatus ? <span className="message-system-city-status">{t(`weather.chat.${cityStatus}`)}</span> : null}
    {canOpenFootprints ? (
      <button
        aria-label={t("message.system.openFootprints")}
        className="message-system-view"
        title={t("message.system.openFootprints")}
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          window.dispatchEvent(new CustomEvent("sermo:travel-map-message", { detail: { messageId: message.id, chatGrant: true, from: message.from } }));
        }}
      >
        <span aria-hidden="true" className="material-symbols-outlined">north_east</span>
      </button>
    ) : null}
  </span>;
}
