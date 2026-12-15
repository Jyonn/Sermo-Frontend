import {useEffect, useId, useRef, useState} from 'react';
import {api} from '../lib/api';
import {originalAccess, playbackSession, type ChatVideoQuality, type PlaybackSession, type VideoQualityTarget} from '../lib/chatVideoQuality';
import {formatCloudResourceBytes} from '../lib/cloudResources';
import {useI18n} from '../lib/language';
import {useModalFocus} from '../lib/modalFocus';
import './ChatVideoQualityMenu.css';

export function ChatVideoQualityMenu({target, scope, sessions, original, disabled, onSelect}: {
  target: VideoQualityTarget;
  scope: string;
  sessions: Map<string, PlaybackSession>;
  original: boolean;
  disabled: boolean;
  onSelect: (url?: string) => void;
}) {
  const {t} = useI18n();
  const key = `${scope}:${target}`;
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [info, setInfo] = useState<ChatVideoQuality>();
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController>();
  const id = useId();
  useModalFocus(panel, open, () => setOpen(false), {manageLayer: false});
  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside, true);
    setFailed(false);
    void api.getVideoQuality(target, scope, controller.signal).then(data => {
      if (!controller.signal.aborted) setInfo(data);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); })
      .finally(() => {if (!controller.signal.aborted) setLoading(false);});
    return () => {
      controller.abort();
      document.removeEventListener('pointerdown', outside, true);
    };
  }, [open, retry, target, scope]);

  const cached = sessions.get(key);
  const unlocked = Boolean(cached?.until && cached.until * 1000 > Date.now());
  const access = info ? originalAccess(info, unlocked) : 'expired';
  const select = async (raw: boolean) => {
    if (request.current) return;
    if (raw === original) {setOpen(false); return;}
    if (!raw) {onSelect(); setOpen(false); return;}
    const session = playbackSession(sessions, key);
    if (session.url) {onSelect(session.url); setOpen(false); return;}
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    try {
      const data = await api.openOriginalVideo(target, session.id, scope, controller.signal);
      if (controller.signal.aborted) return;
      setInfo(data);
      if (data.session_expired) {sessions.delete(key); setFailed(true); return;}
      if (!data.original_url || !data.valid_until) return;
      session.url = data.original_url;
      session.until = data.valid_until;
      onSelect(session.url);
      setOpen(false);
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      request.current = undefined;
      if (!controller.signal.aborted) setBusy(false);
    }
  };

  const label = t('videoQuality.title');
  const standard = info?.standard_p ? `${info.standard_p}p` : t('videoQuality.standard');
  const trigger = original ? t('videoQuality.original') : info?.standard_p ? standard : label;
  return <div className="chat-video-quality" ref={root}>
    <button type="button" className="chat-video-quality-trigger" aria-label={trigger === label ? label : `${label} · ${trigger}`}
      disabled={disabled || busy} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined}
      onClick={() => {if (!open) setLoading(true); setOpen(!open);}}>
      {trigger}<span aria-hidden="true" className="material-symbols-outlined">expand_less</span>
    </button>
    {open && <div id={id} className="chat-video-quality-panel" role="dialog" ref={panel} aria-label={label}
      tabIndex={-1} onKeyDown={event => event.stopPropagation()}>
      {failed && <button type="button" onClick={() => {setLoading(true); setRetry(n => n + 1);}}>{t('common.retry')}</button>}
      {!info ? !failed && <p role="status">{t('common.loading')}</p> : <>
          {[false, true].map(raw => {
            const size = raw ? info.original_size : info.standard_size;
            const unavailable = raw ? access === 'expired' || access === 'exhausted' : info.standard !== 'ready';
            return <button type="button" key={String(raw)} aria-pressed={raw === original}
              disabled={busy || unavailable || (raw && (failed || loading))} onClick={() => void select(raw)}>
              <span className="material-symbols-outlined" aria-hidden="true">{raw === original && 'check'}</span>
              {raw ? t('videoQuality.original') : standard}
              <small>{!raw && info.standard !== 'ready' ? t(`videoQuality.${info.standard}`)
                : size ? formatCloudResourceBytes(size) : '—'}</small>
            </button>;
          })}
          <p role="status">{busy ? t('common.loading') : access === 'remaining'
            ? t('videoQuality.remaining', {remaining: info.quota.remaining ?? 0, limit: info.quota.limit ?? 0})
            : t(`videoQuality.${access}`)}</p>
        </>}
    </div>}
  </div>;
}
