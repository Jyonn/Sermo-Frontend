import {useRef, useState} from 'react';
import type {FriendActivities} from '../types';
import {useActivityOverlay} from '../lib/activityOverlay';
import {useFriendActivities} from '../lib/friendActivities';
import {useI18n} from '../lib/language';
import {musicBrand} from '../lib/musicBrand';
import {ComposerActionsPopover} from './ComposerActionsPopover';
import './FriendActivityStatus.css';

export function FriendActivityStatus({userId, compact = false}: {userId: number; compact?: boolean}) {
  const {game, music} = useFriendActivities(userId);
  const {language, t} = useI18n();
  const openActivity = useActivityOverlay();
  if (!game && !music) return null;
  return <span className={compact ? 'friend-status-icons' : 'friend-status-list'}>
    {game && <ActivityItem key={game.key} compact={compact} kind="game"
      title={language.startsWith('zh') ? game.title : game.title_en || game.title}
      detail={t('presence.gaming')} onOpen={() => openActivity(game.key)} />}
    {music && <ActivityItem key={music.url} compact={compact} kind="music" title={music.title}
      detail={music.artists.join(' / ') || musicBrand(music.provider).name} href={music.url} />}
  </span>;
}

function ActivityItem({compact, kind, title, detail, onOpen, href}: {
  compact: boolean; kind: 'game' | 'music'; title: string; detail: string;
  onOpen?: () => void; href?: string;
}) {
  const {t} = useI18n();
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const game = kind === 'game';
  const label = t(game ? 'presence.gaming' : 'presence.listening');
  const action = t(game ? 'composer.gameLobby' : 'presence.listenTogether');
  const icon = <span aria-hidden="true" className="material-symbols-outlined">{game ? 'sports_esports' : 'headphones'}</span>;
  const content = <>
    {icon}
    <span className="friend-status-copy"><strong dir="auto">{title}</strong><small dir="auto">{detail}</small></span>
    <span className="friend-status-action">{action}<span aria-hidden="true" className="material-symbols-outlined">{game ? 'chevron_right' : 'north_east'}</span></span>
  </>;
  const className = `friend-status-item is-${kind}`;
  const row = href
    ? <a className={className} href={href} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>{content}</a>
    : <button className={className} type="button" onClick={() => {setOpen(false); onOpen?.();}}>{content}</button>;
  if (!compact) return row;
  return <>
    <button type="button" className={`friend-status-icon is-${kind}`} ref={anchor}
      aria-label={label} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(!open)}>{icon}</button>
    <ComposerActionsPopover open={open} anchor={anchor} onClose={() => setOpen(false)} label={label}
      className="friend-status-popover" centered fitViewport preferBelow layered>
      {row}
    </ComposerActionsPopover>
  </>;
}
