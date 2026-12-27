import type { Chat, PublicPresence } from "../types";

export function avatarPresenceClass(status?: PublicPresence, online = false) {
  if (status === "busy") return " status-busy";
  if (status === "gaming") return " status-online status-gaming";
  return (status ?? (online ? "online" : "offline")) === "online" ? " status-online" : "";
}

export function applyChatMetadata(chats: Chat[], snapshot: Chat[]): Chat[] {
  const byChat = new Map(snapshot.map((chat) => [chat.id, chat]));
  let changed = false;
  const next = chats.map((chat) => {
    const fresh = byChat.get(chat.id);
    if (!fresh) return chat;
    const onlineByMember = new Map(fresh.detail.members.map((member) => [member.userId, member.online]));
    let membersChanged = false;
    const members = chat.detail.members.map((member) => {
      const online = onlineByMember.get(member.userId);
      if (online === undefined || online === member.online) return member;
      membersChanged = true;
      return { ...member, online };
    });
    const subtitle = chat.type === "direct" ? fresh.subtitle : chat.subtitle;
    const signature = chat.type === "direct" ? fresh.signature ?? chat.signature : chat.signature;
    if (!membersChanged && chat.online === fresh.online && chat.presence === fresh.presence && chat.subtitle === subtitle && chat.signature === signature &&
      chat.pinned===fresh.pinned && JSON.stringify(chat.organizer)===JSON.stringify(fresh.organizer)) return chat;
    changed = true;
    return {
      ...chat,
      online: fresh.online,
      organizer:fresh.organizer,
      pinned:fresh.pinned,
      presence: fresh.presence,
      subtitle,
      signature,
      detail: membersChanged ? { ...chat.detail, members } : chat.detail,
    };
  });
  return changed ? next : chats;
}
