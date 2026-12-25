import {useState, type CSSProperties, type ReactNode} from 'react';
import {useI18n} from '../lib/language';
import {musicBrand} from '../lib/musicBrand';
import type {MusicProviderDataDTO} from '../types';

type Props = {
  music: Pick<MusicProviderDataDTO, 'provider' | 'title' | 'artists' | 'cover_url'>;
  onOpen: () => void;
  onPlay?: () => void;
  onSummary?: () => void;
  active?: boolean;
  playing?: boolean;
  disabled?: boolean;
  feed?: boolean;
  together?: boolean;
  children?: ReactNode;
};

export function MusicShareCard({music, onOpen, onPlay = onOpen, onSummary = onOpen,
  active, playing, disabled, feed, together, children}: Props) {
  const {t} = useI18n();
  const [failedCover, setFailedCover] = useState<string>();
  const brand = musicBrand(music.provider);
  const artists = music.artists.join(' / ') || (music.provider === 'pocklo_music' ? t('pocklo.unknownArtist') : '');
  const cover = music.cover_url && failedCover !== music.cover_url ? music.cover_url : undefined;
  const action = together ? t('presence.listenTogether') : t(playing ? 'music.pause' : 'music.play');
  return <article className={`netease-music-card${together ? ' is-together' : ''}`}
    style={{'--netease-red': brand.color} as CSSProperties} onClick={event => {
      event.stopPropagation();
      if (event.target === event.currentTarget && (together || (feed && !playing))) onSummary();
    }}>
    <button type="button" className="netease-music-play" disabled={disabled} aria-label={action} onClick={onPlay}>
      <span className={`netease-music-cover music-disc${active ? ' is-active' : ''}${playing ? ' is-playing' : ''}`}>
        {cover ? <img alt="" src={cover} referrerPolicy={together ? 'no-referrer' : undefined}
          onError={() => setFailedCover(cover)}/> : <span className="material-symbols-outlined">music_note</span>}
      </span>
      <span className="netease-music-play-icon material-symbols-outlined">{playing ? (together ? 'graphic_eq' : 'pause') : 'play_arrow'}</span>
    </button>
    <button type="button" className="netease-music-summary" onClick={onSummary}>
      <strong title={music.title}>{music.title}</strong>
      {artists && <><i aria-hidden="true">·</i><span title={artists}>{artists}</span></>}
    </button>
    <button type="button" className="netease-music-source" onClick={onOpen}>
      <img alt="" src={brand.logo}/>
      <span>{music.provider === 'pocklo_music' ? t('pocklo.musicCardSource') : brand.name}</span>
      {together && <span>{action}</span>}
      {(feed || together) && <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>}
    </button>
    {children}
  </article>;
}
