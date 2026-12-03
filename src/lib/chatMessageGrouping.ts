import type { ChatMessage } from "../types.ts";

const groupingIntervalSeconds = 5 * 60;

export function shouldGroupMessages(current: ChatMessage, previous: ChatMessage) {
  if (current.kind === "system" || previous.kind === "system"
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
