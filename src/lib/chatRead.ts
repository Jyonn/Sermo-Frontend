import type {Chat, ChatMessage, ChatSyncStateDTO} from '../types';

export function readFields(chat: Chat, state?: ChatSyncStateDTO) {
  if (!state || state.chat_id !== chat.id) return {};
  const at = state.last_read_at ?? 0;
  if (at < (chat.readAt ?? 0) || (at === chat.readAt && state.last_read_message_id != null
    && state.last_read_message_id < (chat.readThrough ?? 0))) return {};
  return {
    readAt: state.last_read_at, readThrough: state.last_read_message_id,
    unread: state.unread_count, hasUnreadMention: state.has_unread_mention ?? chat.hasUnreadMention,
  };
}

export function latestReceiptTarget(messages: Pick<ChatMessage,'id'|'from'>[]) {
  for (let i = messages.length - 1; i >= 0; i--) {
    const {id,from} = messages[i];
    if (typeof id === 'number' && id > 0 && from === 'other') return id;
  }
  return null;
}

// The virtual list renders neighbours outside the viewport. Only acknowledge
// a message that is actually exposed, including when a drawer covers the chat.
export function canReadMessage(scroller: HTMLElement, row: HTMLElement) {
  if (document.visibilityState !== 'visible' || !scroller.clientHeight ||
    scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight > 12) return false;
  const view = scroller.getBoundingClientRect();
  const box = row.getBoundingClientRect();
  const top = Math.max(view.top,box.top,0);
  const bottom = Math.min(view.bottom,box.bottom,window.innerHeight);
  if (bottom <= top || !box.width) return false;
  const hit = document.elementFromPoint((box.left + box.right) / 2,(top + bottom) / 2);
  return !!hit && scroller.contains(hit);
}
