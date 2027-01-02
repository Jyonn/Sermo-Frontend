import type { Chat } from '../types';
import { UserAvatar } from './UserAvatar';
import {FriendActivityStatus} from './FriendActivityStatus';
import { useI18n } from '../lib/language';
import { avatarPresenceClass } from '../lib/chatPresence';
import './ChatConversationIdentity.css';

export function ChatConversationIdentity({chat,submissionStatus,inlineAvatar=false,onOpenProfile}:{
  chat:Chat;
  submissionStatus:string;
  inlineAvatar?:boolean;
  onOpenProfile?:(userId:number)=>void;
}) {
  const {t}=useI18n();
  const direct=chat.type==='direct'&&chat.purpose!=='submission';
  const peerId = direct ? chat.detail.members.find(member => !member.isSelf)?.userId : undefined;
  const status = chat.presence ?? (chat.online ? 'online' : 'offline');
  const presence = t(`presence.${status}`);
  const group = chat.type === 'group' && chat.purpose !== 'submission';
  const presenceDot = direct && <span className={`chat-inline-presence is-${status}`} role="img" aria-label={presence} title={presence}/>;
  const avatar = <div className="avatar-wrap chat-identity-avatar">
    <UserAvatar userId={peerId}
      className={`avatar${!inlineAvatar && direct ? avatarPresenceClass(status) : ''}`}
      groupMembers={group ? chat.detail.members.map(member => ({name:member.name,uri:member.avatarUri,cacheKey:member.avatarCacheKey})) : undefined}
      name={chat.title} uri={chat.avatarUri} cacheKey={chat.avatarCacheKey} frame={direct ? undefined : chat.avatarFrameStyle}/>
    {inlineAvatar && presenceDot}
  </div>;
  const profileAction = peerId && onOpenProfile ? (
    <button
      aria-haspopup="dialog"
      aria-label={`${t("profile.viewCardInfo")} · ${chat.title}`}
      className="chat-identity-profile-action"
      onClick={() => onOpenProfile(peerId)}
      title={chat.signature || t("profile.viewCardInfo")}
      type="button"
    />
  ) : null;
  const identity = <>
    {!inlineAvatar && avatar}
    <div className={`chat-topbar-meta${inlineAvatar ? ' has-inline-avatar' : ''}`}>
      {inlineAvatar && avatar}
      <strong className="chat-topbar-name">
        {!inlineAvatar && presenceDot}
        <span className="chat-topbar-title-text">{chat.title}</span>
        {peerId && <FriendActivityStatus key={peerId} userId={peerId} compact />}
        {group && <span className="chat-topbar-title-count">({chat.members})</span>}
      </strong>
      {chat.purpose==='submission'?<div className="chat-topbar-status">{submissionStatus}</div>:direct&&chat.signature?<div className="chat-topbar-status chat-topbar-signature" title={chat.signature}>{chat.signature}</div>:null}
      {inlineAvatar && profileAction}
    </div>
  </>;
  return !inlineAvatar && profileAction
    ? <div className="chat-conversation-profile">{identity}{profileAction}</div>
    : identity;
}
