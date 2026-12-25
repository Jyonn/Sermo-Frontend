import { useContext, useId, useLayoutEffect, useMemo, useState, type CSSProperties } from "react";
import {MusicShareCard} from './MusicShareCard';
import { useMusicPlayer } from "../lib/musicPlayer";
import { sameMusic } from "../lib/musicBrand";
import type { MusicProviderDataDTO } from "../types";
import {MusicPlayerDrawer} from './MusicPlayerDrawer';
import {isPockloSong,songPresentation} from '../lib/pockloSong';
import {useSongMetadata} from '../lib/pockloSongResource';
import type {MusicSource} from '../lib/recordShopPlayback';
import {FeedMusicFocus, FeedPlaybackPosition, useFeedExpansion} from './SquareFeedAttachment';

interface NeteaseMusicPreviewProps {
  music: MusicProviderDataDTO;
  source?: MusicSource;
  onPlayerOpen?: () => void;
}

export function isMusicData(value: unknown, status = false): value is MusicProviderDataDTO {
  if(isPockloSong(value))return true;
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<MusicProviderDataDTO>;
  const statusTrack = status && (candidate.provider === 'frienden_music' || candidate.provider === 'pocklo_music');
  return (statusTrack || ["netease_music", "qq_music", "kugou_music", "qishui_music", "apple_music", "kuwo_music"].includes(String(candidate.provider)))
    && ["number", "string"].includes(typeof candidate.song_id)
    && typeof candidate.title === "string"
    && typeof candidate.audio_url === "string"
    && typeof candidate.canonical_url === "string"
    && Array.isArray(candidate.artists);
}

export function MusicPreview({ music: supplied, source, onPlayerOpen }: NeteaseMusicPreviewProps) {
  const player = useMusicPlayer();
  const expansion = useFeedExpansion();
  const feed = onPlayerOpen ? null : expansion;
  const cardId = useId();
  const focus = useContext(FeedMusicFocus);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const metadata=useSongMetadata(isPockloSong(supplied)?supplied:null,drawerOpen);
  const baseMusic=sameMusic(player.music,supplied)&&player.music?.provider==='pocklo_music'?player.music:supplied;
  const music:MusicProviderDataDTO=useMemo(()=>metadata.song?{...baseMusic,...songPresentation(metadata.song)}:baseMusic,[baseMusic,metadata.song]);

  const active = sameMusic(player.music, music);
  const selected = !feed || focus?.id === cardId;
  const playing = active && player.playing && selected;
  const setExpanded = feed?.setExpanded;
  useLayoutEffect(() => {
    setExpanded?.(playing);
    return () => setExpanded?.(false);
  }, [playing, setExpanded]);
  const currentTime = active && selected ? player.time : 0;
  const duration = active ? player.duration : (music.duration_ms || 0) / 1000;
  const audioUnavailable = music.provider==='pocklo_music'?(active&&(player.songError===404||player.songError===410)):!music.audio_url || (active && player.unavailable);

  const togglePlayback = () => {
    if (feed) focus?.select(cardId);
    // Move the active controls between duplicate posts without pausing the song.
    if (!selected && active && player.playing) return;
    player.play(music, source, !!onPlayerOpen);
    onPlayerOpen?.();
  };
  const showSong = () => {
    if (onPlayerOpen || (feed && !playing && !audioUnavailable)) togglePlayback();
    else setDrawerOpen(true);
  };
  const seek = (value: number) => { if (!active) player.play(music,source); player.seek(value); };

  return (
    <>
      <MusicShareCard music={music} active={active} playing={playing} disabled={!onPlayerOpen && audioUnavailable}
        feed={!!feed} together={!!onPlayerOpen}
        onPlay={togglePlayback} onSummary={showSong} onOpen={onPlayerOpen ? showSong : () => setDrawerOpen(true)}>
        {feed && <FeedPlaybackPosition duration={duration} time={currentTime} onSeek={seek}
          disabled={!active || player.loading} error={audioUnavailable || (active && player.unavailable)}/>}
        <span className="netease-music-card-progress" style={{ "--music-progress": `${duration ? (currentTime / duration) * 100 : 0}%` } as CSSProperties} />
      </MusicShareCard>
      {!onPlayerOpen && <MusicPlayerDrawer
        audio={active ? player.audioRef : undefined}
        music={music}
        repeatOne={player.repeatOne} onToggleRepeat={player.toggleRepeat}
        historyKey={`${music.provider}-song-${music.song_id}`}
        onClose={() => setDrawerOpen(false)}
        onRouteOpen={() => setDrawerOpen(true)}
        open={drawerOpen}
        playing={playing} time={currentTime} duration={duration} loading={active && player.loading}
        unavailable={audioUnavailable || (active && player.unavailable)} songError={active ? player.songError : 0}
        metadataLoading={metadata.loading} metadataError={metadata.error ?? undefined}
        onToggle={togglePlayback} onSeek={seek}
      />}
    </>
  );
}
