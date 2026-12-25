import {useRef, useState, useSyncExternalStore} from 'react';
import type {FriendActivities} from '../types';
import {chatActivities, subscribeChatActivities} from '../lib/chatActivities';
import {useInterfacePreferences} from '../lib/interfacePreferences';
import {isPockloSong, type SongReference} from '../lib/pockloSong';
import {useSongResource} from '../lib/pockloSongResource';
import type {FriendSong} from '../lib/friendSong';
import {letterCover} from '../lib/letterSoundtrack';
import {useActivityOverlay} from '../lib/activityOverlay';
import {useFriendActivities} from '../lib/friendActivities';
import {useI18n} from '../lib/language';
import {musicBrand} from '../lib/musicBrand';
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
      detail={music.artists.join(' / ') || musicBrand(music.provider).name} onOpen={() => listen(music)} />}
  </span>;
}

function Artwork({music, src}: {music: FriendSong; src?: string}) {
  const [failed, setFailed] = useState<string>();
  const cover = src && src !== failed ? src : undefined;
  return <img className={`friend-track-art${cover ? '' : ' is-placeholder'}`} alt=""
    referrerPolicy="no-referrer" src={cover || musicBrand(music.provider).logo}
    onError={() => { if (cover) setFailed(cover); }} />;
}

function SharedArtwork({music, song}: {music: FriendSong; song: SongReference}) {
  const {cover} = useSongResource(song);
  return <Artwork music={music} src={cover}/>;
}

function TrackArt({music}: {music: FriendSong}) {
  const {language} = useI18n();
  if (music.provider === 'frienden_music') return <Artwork music={music} src={letterCover(language)}/>;
  const song = {...music, canonical_url: music.url, schema: 'pocklo.song.v1', audio_url: ''};
  return isPockloSong(song) ? <SharedArtwork music={music} song={song}/> : <Artwork music={music} src={music.cover_url}/>;
}

function ActivityItem({compact, kind, title, detail, onOpen, music}: {
  music?: FriendSong;
  compact: boolean; kind: 'game' | 'music'; title: string; detail: string;
  onOpen: () => void;
}) {
  const {t} = useI18n();
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const game = kind === 'game';
  const label = t(game ? 'presence.gaming' : 'presence.listening');
  const action = t(game ? 'composer.gameLobby' : 'presence.listenTogether');
  const icon = <span aria-hidden="true" className="material-symbols-outlined">{game ? 'sports_esports' : 'headphones'}</span>;
  const content = <>
    {music ? <TrackArt music={music}/> : icon}
    <span className="friend-status-copy"><strong dir="auto">{title}</strong><small dir="auto">{detail}</small></span>
    <span className="friend-status-action">{game && action}<span aria-hidden="true" className="material-symbols-outlined">{game ? 'chevron_right' : 'play_arrow'}</span></span>
  </>;
  const className = `friend-status-item is-${kind}`;
  const row = <button className={className} type="button" aria-label={`${action} · ${title} · ${detail}`} title={action}
    onClick={() => {setOpen(false); onOpen();}}>{content}</button>;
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
