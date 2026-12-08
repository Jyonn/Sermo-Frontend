import type { ChatMessage } from "../types.ts";
import { isRecordShopReferenceArtist } from "./recordShopReferenceTheme.ts";

const groupingIntervalSeconds = 5 * 60;

export function isWeatherCityRequest(message: ChatMessage) {
  return message.kind === "system" && message.payload?.event === "weather_city_request";
}

export function shouldGroupMessages(current: ChatMessage, previous: ChatMessage) {
  if ((current.kind === "system" && !isWeatherCityRequest(current)) || (previous.kind === "system" && !isWeatherCityRequest(previous))
    || current.kind === "official_notice" || previous.kind === "official_notice") return false;
  if (current.from !== previous.from || Math.abs(current.createdAt - previous.createdAt) >= groupingIntervalSeconds) return false;
  if ((current.submissionRound ?? null) !== (previous.submissionRound ?? null)
    || (current.submissionVisible === false) !== (previous.submissionVisible === false)) return false;

  if (current.anonymous || previous.anonymous) {
    // Group nicknames can be reassigned. Only ownership can disambiguate those messages.
    return Boolean(current.from === "self" && current.anonymous && previous.anonymous && current.anonymousPersona?.id
      && current.anonymousPersona.id === previous.anonymousPersona?.id);
  }
  if (current.userId && previous.userId) return current.userId === previous.userId;
  if (current.from === "self") return true;
  return current.name === previous.name && current.avatarUri === previous.avatarUri;
}

function isUnstyledLegacyText(message: ChatMessage) {
  return message.kind === "text" && message.status === "sent" && !message.recordShop && !message.replyTo
    && !message.anonymous && typeof message.id === "number" && message.clientId === `server:${message.id}`;
}

export function restoreLegacyFeltForwards(messages: ChatMessage[]): ChatMessage[] {
  let restored = messages;
  for (let index = 1; index < messages.length - 1; index += 1) {
    const earlier = messages[index - 1];
    const decoration = earlier.recordShop;
    if (!decoration || !isRecordShopReferenceArtist(decoration.artist) || !isUnstyledLegacyText(messages[index])) continue;

    const start = index;
    const baseStyle = earlier.chatBubbleStyle ?? "default";
    do {
      index += 1;
    } while (index < messages.length && isUnstyledLegacyText(messages[index]));

    const later = messages[index];
    if (later?.recordShop?.artist !== decoration.artist || (later.chatBubbleStyle ?? "default") !== baseStyle) continue;
    if (decoration.series_start_id != null && later.recordShop.series_start_id != null
      && decoration.series_start_id !== later.recordShop.series_start_id) continue;
    const missing = messages.slice(start, index);
    if (!missing.every((message, offset) => (message.chatBubbleStyle ?? "default") === baseStyle
      && shouldGroupMessages(message, messages[start + offset - 1]))) continue;
    if (!shouldGroupMessages(later, messages[index - 1])) continue;

    if (restored === messages) restored = [...messages];
    const { artist, portrait } = decoration;
    for (let row = start; row < index; row += 1) {
      restored[row] = { ...messages[row], recordShop: { artist, portrait } };
    }
  }
  return restored;
}
