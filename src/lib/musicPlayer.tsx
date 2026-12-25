import { createContext, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode, type RefObject } from "react";
import type { MusicProviderDataDTO } from "../types";
import {letterCover, letterSongId} from "./letterSoundtrack";
import {flushSync} from "react-dom";
import { musicBrand, sameMusic } from "./musicBrand";
import {useListeningPresence} from './friendActivities';
import {useInterfacePreferences} from './interfacePreferences';
import {claimMediaPlayback} from './mediaPlaybackFocus';
import { useI18n } from "./language";
import {MusicPlayerDrawer} from '../components/MusicPlayerDrawer';
import { usePlaybackWait } from "../components/MediaWaitFeedback";
import {SongSession,isPockloSong,songLyrics,songPresentation,SongError,type SongMetadata} from './pockloSong';
import {ListeningLibrary, friendSongInfo, libraryReference, sharedSong, type FriendSong} from './friendSong';
import {showToast} from './toast';
import {fetchSong,useSongMetadata} from './pockloSongResource';
import {musicLyrics} from './musicLyrics';
import {startRecordShopPlayback,type MusicSource} from './recordShopPlayback';

type Player = {
  audioRef: RefObject<HTMLAudioElement>;
  music: MusicProviderDataDTO | null;
  playing: boolean;
  time: number;
  duration: number;
  unavailable: boolean;
  loading: boolean;
  songError: number;
  play: (music: MusicProviderDataDTO, source?:MusicSource) => void;
  playSoundtrack: (file: Blob | string) => void;
  openPlayer: () => void;
  repeatOne: boolean;
  toggleRepeat: () => void;
  toggle: () => void;
  seek: (time: number) => void;
  close: () => void;
};

const Context = createContext<Player | null>(null);
// Keep the header independent of player progress updates.
const NowPlayingContext = createContext<MusicProviderDataDTO | null | undefined>(undefined);
export const useNowPlaying = () => useContext(NowPlayingContext);
// Keep presence badges independent of the audio element's timeupdate renders.
const ListenContext = createContext<((song: FriendSong) => void) | null>(null);
export function useListenTogether() {
  const listen = useContext(ListenContext);
  if (!listen) throw new Error('MusicPlayerProvider is missing');
  return listen;
}
const PLAYER_MARGIN = 12;

function playerWidth(compact: boolean) {
  return compact ? 68 : Math.min(360, window.innerWidth - PLAYER_MARGIN * 2);
}

function playerTop(top: number) {
  return Math.min(Math.max(PLAYER_MARGIN, top), Math.max(PLAYER_MARGIN, window.innerHeight - 80));
}

export function useMusicPlayer() {
  const value = useContext(Context);
  if (!value) throw new Error("MusicPlayerProvider is missing");
  return value;
}

export function MusicPlayerProvider({ children }: { children: ReactNode }) {
  const { t, language } = useI18n();
  const audio = useRef<HTMLAudioElement>(null);
  const credit=useRef<ReturnType<typeof startRecordShopPlayback>>(null);
  const pendingPlay = useRef(false);
  const [track, setMusic] = useState<MusicProviderDataDTO | null>(null);
  const [repeatOne, setRepeatOne] = useState(true);
  const toggleRepeat = () => setRepeatOne(value => !value);
  const letterInfo = useMemo(() => ({
    song_id: letterSongId, title: t("letter.songTitle"), artists: ["Frienden"],
    album: t("letter.holidayAlbum"), cover_url: letterCover(language),
  }), [language, t]);
  // Relocalize the playing album without changing the audio element or its position.
  const music = useMemo(() => track?.provider === "frienden_music" ? {...track, ...letterInfo} : track, [track, letterInfo]);
  const [playing, setPlaying] = useState(false);
  const {scope} = useInterfacePreferences();
  const library = useMemo(() => new ListeningLibrary(), [scope]);
  const [request, setRequest] = useState<MusicProviderDataDTO | null>(null);
  const [together, setTogether] = useState(false);
  const owner = useRef(scope);
  const soundtrackUrl = music?.provider === "frienden_music" ? music.audio_url : undefined;
  useEffect(() => () => {
    if (soundtrackUrl?.startsWith("blob:")) URL.revokeObjectURL(soundtrackUrl);
  }, [soundtrackUrl]);
  useListeningPresence(playing && owner.current === scope ? music : null);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [unavailable, setUnavailable] = useState(false);
  const [songError,setSongError]=useState(0);
  const songSession=useRef<SongSession|null>(null);
  const currentMusic=useRef(music);currentMusic.current=music;
  const playbackWait = usePlaybackWait();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const metadata=useSongMetadata(isPockloSong(music)?music:null,drawerOpen && !request && !together);
  useEffect(()=>{
    if(metadata.song)setMusic(current=>isPockloSong(current)&&current.song_id===metadata.song!.song_id?{...current,...songPresentation(metadata.song!)}:current);
  },[metadata.song]);
  const [compact, setCompact] = useState(true);
  const [edge, setEdge] = useState<"left" | "right">("right");
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const drag = useRef<{ pointerId: number; offsetX: number; offsetY: number } | null>(null);
  const pendingDrag = useRef<{ pointerId: number; x: number; y: number; left: number; top: number; target: HTMLElement } | null>(null);
  const suppressClick = useRef(false);
  const [dragging, setDragging] = useState(false);
  const lyrics = useMemo(() => musicLyrics(music?.lyrics), [music?.lyrics]);
  useEffect(()=>{
    const element=audio.current;if(!element)return;
    const session=new SongSession(element,fetchSong,(song,media)=>{setMusic(current=>current&&current.provider==='pocklo_music'&&current.song_id===song.song_id?{...current,title:song.title,artists:song.artists,album:song.album,duration_ms:song.duration_ms??undefined,version:song.version,cover_url:media.cover?.url,lyrics:songLyrics(song)}:current)},(loading,error)=>{setSongError(error);setUnavailable(!!error);if(loading)playbackWait.start();else if(error)playbackWait.fail();else playbackWait.ready()});
    songSession.current=session;return()=>{session.stop();songSession.current=null};
  },[]);
  const activeLyricIndex = useMemo(() => {
    for (let index = lyrics.length - 1; index >= 0; index -= 1) {
      if (time + .08 >= lyrics[index].time) return index;
    }
    return -1;
  }, [lyrics, time]);
  const activeLyric = activeLyricIndex >= 0 ? lyrics[activeLyricIndex].text : "";

  useEffect(() => {
    const reposition = () => setPosition((current) => ({
      left: edge === "left" ? PLAYER_MARGIN : window.innerWidth - playerWidth(compact) - PLAYER_MARGIN,
      top: playerTop(current?.top ?? window.innerHeight - (window.innerWidth <= 520 ? 165 : 100)),
    }));
    reposition();
    window.addEventListener("resize", reposition);
    return () => window.removeEventListener("resize", reposition);
  }, [compact, edge]);

  const startDrag = (event: PointerEvent<HTMLElement>) => {
    if (!position) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    pendingDrag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, left: position.left, top: position.top, target: event.currentTarget };
  };
  const moveDrag = (event: PointerEvent<HTMLElement>) => {
    const pending = pendingDrag.current;
    if (pending?.pointerId === event.pointerId && !drag.current && Math.hypot(event.clientX - pending.x, event.clientY - pending.y) > 5) {
      drag.current = { pointerId: pending.pointerId, offsetX: pending.x - pending.left, offsetY: pending.y - pending.top };
      pending.target.setPointerCapture(pending.pointerId);
      pendingDrag.current = null;
      suppressClick.current = true;
      setDragging(true);
    }
    if (drag.current?.pointerId !== event.pointerId) return;
    setPosition({
      left: Math.min(Math.max(0, event.clientX - drag.current.offsetX), window.innerWidth - playerWidth(compact)),
      top: playerTop(event.clientY - drag.current.offsetY),
    });
  };
  const endDrag = (event: PointerEvent<HTMLElement>) => {
    if (pendingDrag.current?.pointerId === event.pointerId) {
      pendingDrag.current = null;
    }
    if (drag.current?.pointerId !== event.pointerId) return;
    const releasedLeft = Math.min(Math.max(0, event.clientX - drag.current.offsetX), window.innerWidth - playerWidth(compact));
    drag.current = null;
    setDragging(false);
    const nextEdge = releasedLeft + playerWidth(compact) / 2 < window.innerWidth / 2 ? "left" : "right";
    setEdge(nextEdge);
    setPosition((current) => ({
      left: nextEdge === "left" ? PLAYER_MARGIN : window.innerWidth - playerWidth(compact) - PLAYER_MARGIN,
      top: playerTop(current?.top ?? PLAYER_MARGIN),
    }));
    window.setTimeout(() => { suppressClick.current = false; }, 0);
  };

  useEffect(() => {
    if (!music || !pendingPlay.current) return;
    pendingPlay.current = false;
    playbackWait.start();
    void audio.current?.play().catch(() => { playbackWait.fail(); setUnavailable(true); setPlaying(false); });
  }, [music]);

  const toggle = () => {
    if (!audio.current) return;
    if(isPockloSong(currentMusic.current)){
      if(songError===404||songError===410)return;
      if(!audio.current.paused&&!unavailable){songSession.current?.pause();return}
      songSession.current?.resume();return;
    }
    if (audio.current.paused || unavailable) {
      if (unavailable) { setUnavailable(false); audio.current.load(); }
      playbackWait.start();
      void audio.current.play().catch(() => { playbackWait.fail(); setUnavailable(true); setPlaying(false); });
    }
    else audio.current.pause();
  };
  const play = (next: MusicProviderDataDTO, source?:MusicSource, joining = false, initial?:SongMetadata) => {
    setRequest(null);
    setTogether(joining);
    const same = owner.current === scope && sameMusic(music, next);
    owner.current = scope;
    if (same && (!joining || (music?.canonical_url === next.canonical_url && music.audio_url === next.audio_url && !songError))) {
      if (joining && (!audio.current?.paused || pendingPlay.current || playbackWait.phase === 'loading')) return;
      if (!credit.current && (audio.current?.currentTime ?? 0) === 0) credit.current=startRecordShopPlayback(source,next);
      toggle();
      return;
    }
    credit.current?.stop();
    audio.current?.pause();
    setPlaying(false);
    songSession.current?.stop();setSongError(0);
    credit.current=startRecordShopPlayback(source,next);
    setTime(0);
    setDuration((next.duration_ms || 0) / 1000);
    setUnavailable(false);
    playbackWait.start();
    pendingPlay.current = !isPockloSong(next);
    setCompact(true);
    setMusic(next);
    currentMusic.current=next;
    if(isPockloSong(next))songSession.current?.start(next, initial);
  };
  const playSoundtrack: Player["playSoundtrack"] = file => {
    const media = audio.current;
    if (!media) return;
    if (owner.current === scope && soundtrackUrl) {
      // Reopening a letter must resume a paused song and leave a playing one alone.
      if (media.paused || unavailable) toggle();
      return;
    }
    const url = typeof file === "string" ? file : URL.createObjectURL(file);
    flushSync(() => {
      play({...letterInfo, provider: "frienden_music", canonical_url: "", audio_url: url});
      pendingPlay.current = false;
      setCompact(false);
    });
    // Stay inside the user gesture for mobile Safari.
    void media.play().catch(error => {
      if (media.src !== url || error.name === "AbortError") return;
      playbackWait.fail();
      setUnavailable(true);
    });
  };
  // Native loop suppresses ended. Shared songs must settle the original listen
  // and revalidate expiring Pocklo playback URLs before replaying.
  const finishTrack = (media: HTMLAudioElement) => {
    if (!media.ended || !currentMusic.current || owner.current !== scope) return;
    void credit.current?.complete(media);
    setPlaying(false);
    playbackWait.ready();
    if (!repeatOne || unavailable) return;
    if (isPockloSong(currentMusic.current)) {
      songSession.current?.resume();
      return;
    }
    media.currentTime = 0;
    toggle();
  };
  const seek = (next: number) => {
    if (!audio.current) return;
    if(isPockloSong(currentMusic.current)){songSession.current?.seek(next);return}
    audio.current.currentTime = next;
    setTime(next);
  };
  const close = () => { setRequest(null);setTogether(false);credit.current?.stop();credit.current=null;songSession.current?.stop();setSongError(0);audio.current?.pause(); playbackWait.ready(); setMusic(null); setTime(0); setDrawerOpen(false); };
  useEffect(() => () => library.clear(), [library]);
  useEffect(() => {
    if (owner.current !== scope && (together || soundtrackUrl || music?.audio_url?.startsWith('blob:'))) close();
    setDrawerOpen(false);
    setRequest(null);
  }, [scope]);
  useEffect(() => {
    if (music && music.provider !== "frienden_music" && owner.current === scope) {
      if (playing) library.remember(music);
      else if (unavailable) library.remove(music.canonical_url);
    }
  }, [music, playing, unavailable, library, scope]);

  const soundtrackPlayer = useRef(playSoundtrack);
  soundtrackPlayer.current = playSoundtrack;
  const playTrack = useRef(play);
  playTrack.current = play;
  const listen = useMemo(() => (song: FriendSong) => {
    try {
      const info = friendSongInfo(song);
      const active = owner.current === scope ? currentMusic.current : null;
      const available = libraryReference(song) ?? library.find(info);
      if (info.provider === 'frienden_music') {
        soundtrackPlayer.current(info.audio_url);
        setRequest(null);
        setTogether(true);
      } else if (active && (active.canonical_url === info.canonical_url ||
          (info.provider !== 'pocklo_music' && sameMusic(active, info))) && !audio.current?.paused) {
        setTogether(true);
        setRequest(null);
      } else if (available) {
        // Same player and SongSession as the share card, inside the tap gesture.
        playTrack.current(available, undefined, true);
      } else {
        setRequest(info);
      }
      setDrawerOpen(true);
    } catch {
      showToast(t('music.audioUnavailable'), 'error');
    }
  }, [scope, t, library]);

  useEffect(() => {
    if (!request || !drawerOpen || !scope) return;
    // Legacy Pocklo presence records have a share token but no file identifier.
    if (request.provider !== 'pocklo_music') return;
    const controller = new AbortController();
    const {signal} = controller;
    // The presence URL identifies a share. Only its library can supply the song ID.
    void fetchSong<SongMetadata>(`/users/pocklo/shares/${request.song_id}/song`, signal).then(song => {
      if (!signal.aborted) play(sharedSong(request, song), undefined, true, song);
    }).catch(error => {
      if (signal.aborted) return;
      const status = error instanceof SongError ? error.status : 503;
      showToast(t(status === 404 ? 'pocklo.songRevoked' : status === 410 ? 'pocklo.songMissing' : 'pocklo.songFailed'), 'error');
      setRequest(null);
      setDrawerOpen(false);
    });
    return () => controller.abort();
  }, [request, drawerOpen, scope]);
  const drawerMusic = request ?? music;
  const localTarget = request?.provider === 'pocklo_music' ? null : request ??
    (unavailable && !soundtrackUrl && music?.audio_url?.startsWith('blob:') ? music : null);
  const progress = duration > 0 ? Math.min(100, Math.max(0, time / duration * 100)) : 0;
  const brand = music ? musicBrand(music.provider) : null;

  return <Context.Provider value={{ audioRef: audio, music, playing, time, duration, unavailable, songError, loading:playbackWait.visible&&playbackWait.phase!=='error', play, playSoundtrack, toggle, seek, close, repeatOne, toggleRepeat, openPlayer: () => setDrawerOpen(true) }}>
    <NowPlayingContext.Provider value={owner.current === scope && music ? (playing ? music : null) : undefined}>
      <ListenContext.Provider value={listen}>{children}</ListenContext.Provider>
    </NowPlayingContext.Provider>
    <audio ref={audio} loop={repeatOne && !!soundtrackUrl} src={music?.provider==='pocklo_music'?undefined:music?.audio_url || undefined} crossOrigin={music?.provider==='pocklo_music'?'anonymous':undefined} preload={music?.provider==='pocklo_music'?'metadata':'none'}
      onPlay={event => {claimMediaPlayback(event.currentTarget);setUnavailable(false)}} onPlaying={() => { setPlaying(true); playbackWait.ready(); }}
      onPause={event => { credit.current?.collect(event.currentTarget);setPlaying(false); playbackWait.stop(); }} onWaiting={playbackWait.waiting} onStalled={playbackWait.waiting}
      onEnded={event => finishTrack(event.currentTarget)} onError={() => { setPlaying(false);if(isPockloSong(currentMusic.current)){songSession.current?.mediaError();return}playbackWait.fail(); setUnavailable(true); }}
      onDurationChange={(event) => { if (Number.isFinite(event.currentTarget.duration)) setDuration(event.currentTarget.duration); }}
      onTimeUpdate={(event) => {credit.current?.collect(event.currentTarget);setTime(event.currentTarget.currentTime);}} />
    {music ? <aside className={`music-mini-player${compact ? " is-compact" : ""}${dragging ? " is-dragging" : ""}`} aria-label={brand?.name} style={{ ...(position || {}), "--music-progress": `${progress}%`, "--music-angle": `${progress * 3.6}deg`, "--netease-red": brand?.color } as CSSProperties}
      onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}
      onClickCapture={(event) => { if (suppressClick.current) { event.preventDefault(); event.stopPropagation(); suppressClick.current = false; } }}
      onContextMenu={(event) => event.preventDefault()}>
      {compact ? <button className="music-mini-compact" type="button" onClick={() => setCompact(false)} aria-label={t("music.expandPlayer")}>
        <span className={`music-mini-disc${playing && playbackWait.phase === "idle" ? " is-playing" : ""}`}>{music.cover_url ? <img src={music.cover_url} alt="" /> : <span className="material-symbols-outlined">music_note</span>}</span>
        {playbackWait.visible && playbackWait.phase !== "error" ? <span aria-hidden="true" className="media-wait-spinner music-mini-wait" /> : null}
      </button> : <>
      <button className="music-mini-cover" type="button" onClick={toggle} aria-label={unavailable ? t("common.retry") : playing ? t("music.pause") : t("music.play")}>
        <span className={`music-mini-disc${playing && playbackWait.phase === "idle" ? " is-playing" : ""}`}>{music.cover_url ? <img src={music.cover_url} alt="" /> : <span className="material-symbols-outlined">music_note</span>}</span>
        {playbackWait.visible && playbackWait.phase !== "error" ? <span className="media-wait-spinner music-mini-play-icon" aria-hidden="true" /> : <span className="music-mini-play-icon material-symbols-outlined">{playing ? "pause" : "play_arrow"}</span>}
      </button>
      <button className="music-mini-copy" type="button" onClick={() => setDrawerOpen(true)}><strong><img alt="" src={brand?.logo} style={{ width: 14, height: 14, marginRight: 5, borderRadius: "50%", verticalAlign: "-2px" }} />{music.title}<span> · {music.artists.join(" / ")}</span></strong><small>{playbackWait.visible && playbackWait.phase !== "error" ? t("media.buffering") : soundtrackUrl ? music.album : activeLyric || t("music.noLyrics")}</small></button>
      <button className="music-mini-collapse" type="button" onClick={() => setCompact(true)} aria-label={t("music.collapsePlayer")}><span className="material-symbols-outlined">close_fullscreen</span></button>
      <button className="music-mini-close" type="button" onClick={close} aria-label={t("music.closePlayer")}><span className="material-symbols-outlined">close</span></button>
      </>}
    </aside> : null}
    {drawerMusic ? <MusicPlayerDrawer audio={audio} music={drawerMusic} repeatOne={repeatOne} onToggleRepeat={toggleRepeat} historyKey="global-music" onClose={() => {setDrawerOpen(false); setRequest(null);}} onRouteOpen={() => setDrawerOpen(true)} open={drawerOpen}
      together={together || !!request} preparing={request?.provider === 'pocklo_music'}
      onLocalFile={localTarget ? file => {
        const local = {...localTarget, audio_url: URL.createObjectURL(file)};
        library.remember(local);
        play(local, undefined, true);
      } : undefined}
      playing={!request && playing} time={request ? 0 : time} duration={request ? 0 : duration} loading={playbackWait.visible && playbackWait.phase !== 'error'} unavailable={!request && unavailable} songError={request ? 0 : songError}
      metadataLoading={metadata.loading} metadataError={metadata.error ?? undefined} onToggle={toggle} onSeek={seek}/> : null}
  </Context.Provider>;
}
