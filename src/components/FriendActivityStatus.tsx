import {useRef, useState, useSyncExternalStore} from 'react';
import type {FriendActivities} from '../types';
import {chatActivities, subscribeChatActivities} from '../lib/chatActivities';
import {useInterfacePreferences} from '../lib/interfacePreferences';
import type {SongReference} from '../lib/pockloSong';
import {useSongResource} from '../lib/pockloSongResource';
import {libraryReference, type FriendSong} from '../lib/friendSong';
import {letterCover} from '../lib/letterSoundtrack';
import {useActivityOverlay} from '../lib/activityOverlay';
import {useFriendActivities} from '../lib/friendActivities';
import {useI18n} from '../lib/language';
import {MusicShareCard} from './MusicShareCard';
import {useListenTogether} from '../lib/musicPlayer';
import {ComposerActionsPopover} from './ComposerActionsPopover';
import './FriendActivityStatus.css';

export function FriendActivityStatus({userId, compact = false}: {userId: number; compact?: boolean}) {
  const {scope} = useInterfacePreferences();
  const live = useSyncExternalStore(subscribeChatActivities, () => chatActivities(scope, userId));
  if (live) return <StatusItems activities={live} compact={compact}/>;
  // Profiles can be opened for friends who have no direct conversation.
  return compact ? null : <ProfileActivities userId={userId}/>;
}

function ProfileActivities({userId}: {userId: number}) {
  return <StatusItems activities={useFriendActivities(userId)} compact={false}/>;
}

function StatusItems({activities: {game, music}, compact}: {activities: FriendActivities; compact: boolean}) {
  const {language, t} = useI18n();
  const openActivity = useActivityOverlay();
  const listen = useListenTogether();
  if (!game && !music) return null;
  return <span className={compact ? 'friend-status-icons' : 'friend-status-list'}>
    {game && <ActivityItem key={game.key} compact={compact} kind="game"
      title={language.startsWith('zh') ? game.title : game.title_en || game.title}
      detail={t('presence.gaming')} onOpen={() => openActivity(game.key)} />}
    {music && <ActivityItem key={music.url} compact={compact} kind="music" music={music}
      title={music.provider === 'frienden_music' ? t('letter.songTitle') : music.title}
      onOpen={() => listen(music)} />}
  </span>;
}

function LibraryCard({song, onOpen}: {song: SongReference; onOpen: () => void}) {
  const {cover} = useSongResource(song);
  return <MusicShareCard music={{...song, cover_url: cover}} onOpen={onOpen} together/>;
}

function ListeningCard({music, onOpen}: {music: FriendSong; onOpen: () => void}) {
  const {language, t} = useI18n();
  const song = libraryReference(music);
  if (song) return <LibraryCard song={song} onOpen={onOpen}/>;
  const track = music.provider === 'frienden_music'
    ? {...music, title: t('letter.songTitle'), cover_url: letterCover(language)} : music;
  return <MusicShareCard music={track} onOpen={onOpen} together/>;
}

function ActivityItem({compact, kind, title, detail, onOpen, music}: {
  music?: FriendSong;
  compact: boolean; kind: 'game' | 'music'; title: string; detail?: string;
  onOpen: () => void;
}) {
  const {t} = useI18n();
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const game = kind === 'game';
  const label = t(game ? 'presence.gaming' : 'presence.listening');
  const icon = <span aria-hidden="true" className="material-symbols-outlined">{game ? 'sports_esports' : 'headphones'}</span>;
  const openItem = () => { setOpen(false); onOpen(); };
  const row = music ? <ListeningCard music={music} onOpen={openItem}/> :
    <button className="friend-status-item is-game" type="button" onClick={openItem}>
      {icon}
      <span className="friend-status-copy"><strong dir="auto">{title}</strong><small dir="auto">{detail}</small></span>
      <span className="friend-status-action">{t('composer.gameLobby')}<span aria-hidden="true" className="material-symbols-outlined">chevron_right</span></span>
    </button>;
  if (!compact) return row;
  return <>
    <button type="button" className={`friend-status-icon is-${kind}`} ref={anchor}
      aria-label={`${label} · ${title}`} title={title} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(!open)}>{icon}</button>
    <ComposerActionsPopover open={open} anchor={anchor} onClose={() => setOpen(false)} label={label}
      className="friend-status-popover" centered fitViewport preferBelow layered>
      {open && row}
    </ComposerActionsPopover>
  </>;
}
