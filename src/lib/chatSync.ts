import type { ChatMessage, ChatSyncStateDTO } from "../types";

export const CHAT_SYNC_EVENT = "sermo:messages-sync";

export interface SyncedChatMessageItem {
  chatId: number;
  message: ChatMessage;
  updated?: boolean;
  restored?: boolean;
}

export function newestChatActivity(items: SyncedChatMessageItem[], lastActivity: number) {
  return items.filter(item => !item.updated && item.message.createdAt >= lastActivity
    && (item.message.kind !== "system" || item.message.payload?.event === "weather_city_request"
      || item.message.payload?.event === "invitation_response"))
    .reduce<ChatMessage|undefined>((latest,item)=>!latest||item.message.createdAt>=latest.createdAt?item.message:latest,undefined);
}

export interface ChatSyncEventDetail {
  afterMessageId: number;
  scope?: string;
  items: SyncedChatMessageItem[];
  removed: Array<{ chatId: number; messageId: number }>;
  chatStates: ChatSyncStateDTO[];
  threadWindows?: Array<{ chatId: number; messages: ChatMessage[]; hasOlderMessages: boolean }>;
}

export function emitChatSync(detail: ChatSyncEventDetail) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ChatSyncEventDetail>(CHAT_SYNC_EVENT, { detail }));
}
