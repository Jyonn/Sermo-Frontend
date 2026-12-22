import type { FourPlayerGame } from '../lib/tabletop';
import {useCallback, useEffect, useRef, useState, type MutableRefObject} from 'react';
import {useLocation} from 'react-router-dom';
import {GAME_NAVIGATION_EVENT, guardGameHistory} from '../lib/gameNavigation';
import {useI18n} from '../lib/language';
import type {useGameQuickVoice} from '../lib/useGameQuickVoice';
import {useGameSpeech} from '../lib/useGameSpeech';
import {gameMusicUrl} from '../lib/gameSpeech';
import {gameAudioEnabled, setGameAudioEnabled, type useGameTableSound} from '../lib/useGameTableSound';
import './GameTableControls.css';

export type GameExitHandler = MutableRefObject<((after?: () => void) => void) | undefined>;

export function useGameExit(inRoom: boolean, live: boolean, handler: GameExitHandler | undefined, onLeave: () => Promise<boolean>) {
  const [open,setOpen] = useState(false);
  const next = useRef<() => void>();
  const beforeLeave = useRef(onLeave);
  const allowBack = useRef(false);
  const confirming = useRef(false);
  const location = useLocation();
  beforeLeave.current = onLeave;
  const request = useCallback((after?: () => void) => {
    if (confirming.current) return;
    next.current = after;
    setOpen(true);
  }, []);
  useEffect(() => {
    if (!inRoom) {
      setOpen(false);
      return;
    }
    if (handler) handler.current = request;
    const redirect = (event: Event) => {
      const action = (event as CustomEvent<() => void>).detail;
      event.preventDefault();
      request(action);
    };
    const leavePage = (event: BeforeUnloadEvent) => {
      if (!live || allowBack.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    const current = window.location.href;
    const state = window.history.state;
    const pop = (event: PopStateEvent) => {
      if (!live || window.location.href === current || allowBack.current) return;
      const target = window.location.href;
      const before = new URL(current);
      const after = new URL(target);
      const sameGame = before.pathname === after.pathname &&
        before.searchParams.get('activity') === after.searchParams.get('activity') &&
        before.searchParams.get('table_room') === after.searchParams.get('table_room') &&
        before.searchParams.get('landlord_room') === after.searchParams.get('landlord_room');
      if (sameGame) return;
      event.stopImmediatePropagation();
      const backward = (event.state?.idx ?? 0) < (state?.idx ?? 0);
      if (backward) window.history.pushState(state,'',current);
      else window.history.replaceState(state,'',current);
      request(() => {
        if (backward) {window.history.back(); return;}
        window.history.replaceState(event.state,'',target);
        window.dispatchEvent(new PopStateEvent('popstate',{state:event.state}));
      });
    };
    window.addEventListener(GAME_NAVIGATION_EVENT,redirect);
    window.addEventListener('beforeunload',leavePage);
    const releaseHistory = guardGameHistory(pop);
    return () => {
      if (handler?.current === request) handler.current = undefined;
      window.removeEventListener(GAME_NAVIGATION_EVENT,redirect);
      window.removeEventListener('beforeunload',leavePage);
      releaseHistory();
    };
  }, [inRoom,live,location.key,handler,request]);

  return {
    open: inRoom && open,
    request,
    close: () => {
      if (confirming.current) return;
      next.current = undefined;
      setOpen(false);
    },
    confirm: async () => {
      if (confirming.current) return;
      confirming.current = true;
      try {
        if (!await beforeLeave.current()) return;
        setOpen(false);
        const after = next.current;
        next.current = undefined;
        if (!after) return;
        allowBack.current = true;
        after();
      } finally {
        confirming.current = false;
      }
    },
  };
}

export function GameSeatClock({seconds}: {seconds: number | null}) {
  const {t} = useI18n();
  if (seconds === null) return null;
  return <time className={`game-seat-clock${seconds <= 5 ? ' is-urgent' : ''}`}
    aria-label={t('landlord.seconds', {count:seconds})}>{seconds >= 60 ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2,'0')}` : seconds}</time>;
}

type Game = 'landlord' | FourPlayerGame | 'duel';
type Cue = 'bid' | 'double' | 'play' | 'blocked' | 'discard' | 'claim' | 'guess' | 'secret';
const NO_VOICE_MESSAGES: ReturnType<typeof useGameQuickVoice>['messages'] = [];
export function GameTableTools({game, active, cue, token, quickVoice, roomSound}: {
  game: Game; active: boolean; cue: Cue | null; token?: string | number;
  quickVoice: ReturnType<typeof useGameQuickVoice>;
  roomSound?: ReturnType<typeof useGameTableSound>;
}) {
  const {t,language} = useI18n();
  const [legacyMusic,setMusic] = useState(() => gameAudioEnabled('music'));
  const [voice,setVoice] = useState(() => gameAudioEnabled('voice'));
  const music = roomSound?.music ?? legacyMusic;
  const externalMusic = Boolean(roomSound);
  const musicLabel = t(roomSound?.needsActivation ? 'game.startSound' : 'game.music');
  const background = useRef<HTMLAudioElement>();
  const cueKey = active && cue ? `${token}:${cue}` : '';
  useGameSpeech(quickVoice.room, voice && active, language,
    quickVoice.enabled ? quickVoice.messages : NO_VOICE_MESSAGES,
    phrase => t(`game.quickVoice.${phrase}`),
    cue && cueKey ? {key: cueKey, text: t(`game.cue.${cue}`)} : undefined);

  useEffect(() => {
    if (!active || !music || externalMusic) return;
    const audio = new Audio(gameMusicUrl(game));
    background.current = audio;
    audio.loop = true;
    audio.volume = .20;
    const resume = () => {
      if (document.hidden) audio.pause();
      else void audio.play().catch(() => undefined);
    };
    resume();
    window.addEventListener('pointerup',resume,true);
    window.addEventListener('keydown',resume,true);
    document.addEventListener('visibilitychange',resume);
    return () => {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      window.removeEventListener('pointerup',resume,true);
      window.removeEventListener('keydown',resume,true);
      document.removeEventListener('visibilitychange',resume);
      background.current = undefined;
    };
  }, [active,game,music,externalMusic]);

  function toggle(key: 'music' | 'voice', value: boolean) {
    if (key === 'music' && roomSound) {roomSound.toggle(); return;}
    setGameAudioEnabled(key,value);
    if (key === 'music') {
      if (!value) background.current?.pause();
      setMusic(value);
    } else {
      setVoice(value);
    }
  }
  return <span className="game-table-tools">
    <button type="button" aria-label={musicLabel} title={musicLabel} aria-pressed={music}
      data-game-audio-activation={roomSound?.needsActivation ? '' : undefined} onClick={() => toggle('music',!music)}>
      <span className="material-symbols-outlined" aria-hidden="true">{music ? 'music_note' : 'music_off'}</span>
    </button>
    <button type="button" aria-label={t('game.voice')} title={t('game.voice')} aria-pressed={voice} onClick={() => toggle('voice',!voice)}>
      <span className="material-symbols-outlined" aria-hidden="true">{voice ? 'volume_up' : 'volume_off'}</span>
    </button>
  </span>;
}
