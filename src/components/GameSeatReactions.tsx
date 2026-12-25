import {useContext, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import {SeatContext} from './RoomSeats';
import {ROOM_REACTIONS, type RoomReaction} from '../lib/gameQuickVoice';
import {useI18n} from '../lib/language';
import type {RoomReactionClip, useGameQuickVoice} from '../lib/useGameQuickVoice';
import {GameTableArt} from './GameTableArt';
import './GameSeatReactions.css';

type Interaction = ReturnType<typeof useGameQuickVoice>;
type Player = {user_id: number; name: string; bot?: boolean};

export function GameSeatReaction({player, children, self, side, interaction}: {
  player: Player; children: ReactNode; self: boolean; side?: 'right' | 'north'; interaction: Interaction;
}) {
  const {t} = useI18n();
  const id = useId();
  const anchor = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!anchor.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener('pointerdown', dismiss);
    anchor.current?.addEventListener('keydown', onKey);
    const element = anchor.current;
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      element?.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function react(reaction: RoomReaction) {
    setError(false);
    try {
      if (await interaction.sendReaction(reaction, player.user_id)) {
        setOpen(false);
        trigger.current?.focus({preventScroll:true});
      }
    } catch {
      setError(true);
    }
  }

  const controls = useContext(SeatContext);
  const seat = controls?.table.seats.find(item => item.member.user_id === player.user_id);
  if (controls && seat) {
    const label = player.bot ? t('game.removeBot',{count:seat.position+1}) : t('game.swapWith',{name:player.name});
    return <span className="game-reaction-anchor" data-game-player={player.user_id}>
      {self ? children : <button type="button" className="game-reaction-trigger" title={label} aria-label={label}
        disabled={controls.busy || Boolean(controls.table.swap) || seat.offline}
        aria-expanded={player.bot ? controls.selected === seat.position : undefined}
        onClick={event => player.bot ? controls.choose(seat.position, event.currentTarget) : controls.send({action:'seat',value:seat.position})}>{children}</button>}
      <small className="room-seat-no">{seat.position+1}</small>
    </span>;
  }
  return <span ref={anchor} className="game-reaction-anchor" data-game-player={player.user_id} data-side={side}>
    {self || player.bot || !interaction.enabled ? children : <>
      <button ref={trigger} type="button" className="game-reaction-trigger"
        aria-label={t('game.reaction.to', {name:player.name})} aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => {setError(false); setOpen(value => !value);}}>{children}
        <span className="game-reaction-mark material-symbols-outlined" aria-hidden="true">add_reaction</span>
      </button>
      {open && <span id={id} className="game-reaction-picker" role="group" aria-label={t('game.reaction.to', {name:player.name})}>
        <strong>{player.name}</strong>
        <span className="game-reaction-options">
          {ROOM_REACTIONS.map(reaction => <button key={reaction} type="button" disabled={interaction.sending || interaction.cooling}
            onClick={() => void react(reaction)}><GameTableArt art={reaction} />{t(`game.reaction.${reaction}`)}</button>)}
        </span>
        {(error || interaction.cooling) && <small role="status">{t(error ? 'game.reaction.failed' : 'game.quickVoice.cooldown')}</small>}
      </span>}
    </>}
  </span>;
}

export function GameReactionFlights({room, reactions, players}: {
  room: string; reactions: RoomReactionClip[]; players: readonly Player[];
}) {
  const {t} = useI18n();
  const layer = useRef<HTMLDivElement>(null);
  const latest = useRef({room, id:0});
  const [flights, setFlights] = useState<Array<{event: RoomReactionClip; style: CSSProperties}>>([]);

  useEffect(() => {
    if (!room) return;
    for (const atlas of ['round-results','table-moments','table-reactions']) {
      const image = new Image();
      image.src = `/activity/table-art/${atlas}.webp`;
    }
  }, [room]);

  useLayoutEffect(() => {
    if (latest.current.room === room) return;
    latest.current = {room, id:0};
    setFlights([]);
  }, [room]);

  useLayoutEffect(() => {
    const canvas = layer.current;
    if (!canvas || !reactions.length) return;
    const events = reactions.filter(event => event.id > latest.current.id);
    if (!events.length) return;
    latest.current.id = Math.max(...events.map(event => event.id));
    const bounds = canvas.getBoundingClientRect();
    const rotated = Boolean(canvas.closest('.game-table-drawer, .game-table-screen') &&
      matchMedia('(any-pointer: coarse) and (max-width: 980px) and (orientation: portrait)').matches);
    const position = (id: number) => {
      const seat = canvas.parentElement?.querySelector(`[data-game-player="${id}"]`);
      if (!seat) return null;
      const rectangle = seat.getBoundingClientRect();
      const x = rectangle.left + rectangle.width / 2 - bounds.left;
      const y = rectangle.top + rectangle.height / 2 - bounds.top;
      return rotated ? {x:y, y:bounds.width-x} : {x,y};
    };
    setFlights(previous => [...previous, ...events.flatMap(event => {
      const start = position(event.user_id);
      const end = position(event.target_user_id);
      if (!start || !end) return [];
      return [{event, style:{
        '--flight-x':`${start.x}px`, '--flight-y':`${start.y}px`,
        '--flight-dx':`${end.x-start.x}px`, '--flight-dy':`${end.y-start.y}px`,
      } as CSSProperties}];
    })]);
  }, [reactions]);

  const last = flights[flights.length - 1]?.event;
  const name = (id: number) => players.find(player => player.user_id === id)?.name ?? '';
  return <div className="game-reaction-flights" ref={layer}>
    <span className="game-reaction-announcer" role="status">
      {last && t('game.reaction.received', {sender:name(last.user_id), receiver:name(last.target_user_id), reaction:t(`game.reaction.${last.reaction}`)})}
    </span>
    {flights.map(({event,style}) => <span key={event.id} style={style} className={`game-reaction-flight is-${event.reaction}`}
      aria-hidden="true" onAnimationEnd={animation => {
        if (animation.target === animation.currentTarget) setFlights(previous => previous.filter(item => item.event.id !== event.id));
      }}>
      <span className="game-reaction-item"><GameTableArt art={event.reaction} /></span>
      <span className="game-reaction-impact"><GameTableArt art={event.reaction === 'egg' ? 'egg-impact' : event.reaction} /></span>
    </span>)}
  </div>;
}
