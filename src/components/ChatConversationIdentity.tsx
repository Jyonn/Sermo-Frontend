import type { Chat } from '../types';
import { UserAvatar } from './UserAvatar';
import { useI18n } from '../lib/language';
import { avatarPresenceClass } from '../lib/chatPresence';
import './ChatConversationIdentity.css';

export function ChatConversationIdentity({chat,submissionStatus,inlineAvatar=false}:{chat:Chat;submissionStatus:string;inlineAvatar?:boolean}) {
  const {t}=useI18n();
  const direct=chat.type==='direct'&&chat.purpose!=='submission';
  const status = chat.presence ?? (chat.online ? 'online' : 'offline');
  const presence = t(`presence.${status}`);
  const group = chat.type === 'group' && chat.purpose !== 'submission';
  const presenceDot = direct && <span className={`chat-inline-presence is-${status}`} role="img" aria-label={presence} title={presence}/>;
  const avatar = <div className="avatar-wrap chat-identity-avatar">
    <UserAvatar userId={direct ? chat.detail.members.find(member => !member.isSelf)?.userId : undefined}
      className={`avatar${!inlineAvatar && direct ? avatarPresenceClass(status) : ''}`}
      groupMembers={group ? chat.detail.members.map(member => ({name:member.name,uri:member.avatarUri})) : undefined}
      name={chat.title} uri={chat.avatarUri} cacheKey={chat.avatarCacheKey} frame={chat.avatarFrameStyle}/>
    {inlineAvatar && presenceDot}
  </div>;
  return <>
    {!inlineAvatar && avatar}
    <div className={`chat-topbar-meta${inlineAvatar ? ' has-inline-avatar' : ''}`}>
      {inlineAvatar && avatar}
      <strong className="chat-topbar-name">
        {!inlineAvatar && presenceDot}
        <span className="chat-topbar-title-text">{chat.title}</span>
        {group && <span className="chat-topbar-title-count">({chat.members})</span>}
      </strong>
      {chat.purpose==='submission'?<div className="chat-topbar-status">{submissionStatus}</div>:direct&&chat.signature?<div className="chat-topbar-status chat-topbar-signature" title={chat.signature}>{chat.signature}</div>:null}
    </div>
  </>;
}
