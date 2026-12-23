import {useState} from 'react';
import {useI18n} from '../lib/language';
import type {FourPlayerTable, GameMove, RelayBoard} from '../lib/tabletop';
import './RelayTable.css';

const suits = ['●', '◆', '▲', '✦'];
const colors = ['relay.coral', 'relay.gold', 'relay.mint', 'relay.violet'] as const;
const suit = (card: number) => card < 64 ? Math.floor((card % 32) / 8) : card % 4;
const rank = (card: number) => card < 64 ? card % 8 + 1 : card < 72 ? '⊘' : card < 80 ? '+2' : card < 84 ? '◈' : '+4';
function describe(card: number, t: ReturnType<typeof useI18n>['t']) {
  if (card < 64) return card % 8 === 7 ? t('relay.reverse') : String(rank(card));
  return t(card < 72 ? 'relay.skip' : card < 80 ? 'relay.plus' : card < 84 ? 'relay.prism' : 'relay.four');
}

export function relayCardLabel(card: number, single: boolean, t: ReturnType<typeof useI18n>['t']) {
  return (single && card >= 80 ? '' : t(colors[suit(card)]) + ' ') + describe(card,t);
}

export function RelayCard({card, wild, color}: {card: number; wild?: boolean; color?: number | null}) {
  const mark = wild && color == null ? '✧' : suits[color ?? suit(card)];
  return <span className="relay-card" data-suit={wild && color == null ? 'wild' : color ?? suit(card)} aria-hidden="true">
    <i>{mark}</i>
    <b className={rank(card).toString().startsWith('+') ? 'relay-plus' : undefined}>{rank(card)}</b>
    <i>{rank(card) === 8 ? '↶' : mark}</i>
  </span>;
}

type RelaySelection = {
  board: RelayBoard;
  selected?: number;
};

export function RelayTracks({board, table, selected, onPlay, onCall}: RelaySelection & {
  table: FourPlayerTable;
  onPlay?: (action: GameMove) => void;
  onCall?: (action: GameMove) => void;
}) {
  const {t} = useI18n();
  const {previous, direction} = board;
  const lastName = table.seats.find(seat => seat.position === previous?.seat)?.member.name;
  const count = table.seats.length;
  const nextPosition = board.turn == null ? null : (board.turn + direction + count) % count;
  const next = table.seats.find(s => s.position === nextPosition);
  if (board.tracks.length === 1) {
    const card = board.tracks[0];
    const color = board.color ?? suit(card);
    const mine = board.uncalled === table.your_seat;
    const player = table.seats.find(s => s.position === (board.uncalled ?? board.called ?? board.caught));
    return <div className="relay-stage relay-single">
      <div className="relay-hub" aria-live="polite">
        <strong>{direction === 1 ? '↺' : '↻'} {suits[color]} {t(colors[color])}</strong>
        {previous && lastName && <span>{t(previous.card == null ? 'relay.drew' : 'relay.played',
          {name:lastName, number:previous.card == null ? '' : describe(previous.card,t)})}</span>}
        {next && <span>{t('relay.next',{name:next.member.name})}</span>}
      </div>
      <RelayCard key={card} card={card} wild={card >= 80} color={color} />
      <div className="relay-signal" aria-live="polite">
        {player ? <><span>{player.member.name}</span>
          {board.uncalled != null && table.status === 'playing'
            ? <button className="landlord-primary" disabled={!onCall} type="button"
                onClick={() => onCall?.({action:mine ? 'relay_call' : 'relay_catch'})}>{t(mine ? 'relay.call' : 'relay.catch')}</button>
            : <b>{t(board.caught != null ? 'relay.caught' : 'relay.called')}</b>}
        </> : <span>{selected != null && selected >= 80 ? t('relay.choose') : t('relay.stock',{count:board.stock_count})}</span>}
      </div>
    </div>;
  }
  return <div className="relay-stage">
    {board.tracks.map((card, lane) => {
      const playable = onPlay && selected !== undefined && board.options[selected]?.includes(lane);
      const label = t(lane ? 'relay.right' : 'relay.left');
      return <button type="button" className="relay-track" key={lane} disabled={!playable}
        data-latest={previous?.lane === lane || undefined}
        aria-label={label + ' · ' + t(colors[suit(card)]) + ' ' + describe(card,t)}
        onClick={() => { if (playable) onPlay({action:'relay_play', card:selected, lane}); }}>
        <RelayCard key={card} card={card} />
        <small>{label}</small>
      </button>;
    })}
    <div className="relay-hub" aria-live="polite">
      <strong aria-hidden="true">{direction === 1 ? '↺' : '↻'}</strong>
      {board.bonus && <b>{t('relay.bonus')}</b>}
      {previous && lastName && <span>{t(previous.card === null ? 'relay.drew' : 'relay.played',
        {name:lastName, number:previous.card === null ? '' : describe(previous.card,t)})}</span>}
      {selected !== undefined && (selected >= 64 || rank(selected) === 8)
        ? <b>{describe(selected,t)}</b>
        : next && <span>{t('relay.next', {name:next.member.name})}</span>}
    </div>
  </div>;
}

export function RelayHand({board, selected, enabled, onSelect}: RelaySelection & {
  enabled: boolean; onSelect: (card: number) => void;
}) {
  const {t} = useI18n();
  return <div className="relay-hand" role="group" aria-label={t('landlord.yourHand')}>
    {board.hand.map(card => {
      const count = board.options[card]?.length ?? 0;
      const bridge = card < 64 && count === 2 && !board.bonus && board.hand.length > 1;
      return <button key={card} type="button" disabled={!enabled || !count} aria-pressed={selected === card}
        data-match={enabled && count > 0 || undefined} data-bridge={enabled && bridge || undefined}
        aria-label={relayCardLabel(card, board.tracks.length === 1, t) + (bridge ? ' · ' + t('relay.bonus') : '')}
        title={describe(card,t)}
        onClick={() => onSelect(card)}>
        <RelayCard card={card} wild={board.tracks.length === 1 && card >= 80} />
      </button>;
    })}
  </div>;
}

export function RelayActions({board, selected, enabled, onMove}: RelaySelection & {
  enabled: boolean; onMove: (move: GameMove) => void;
}) {
  const {t} = useI18n();
  const [declare,setDeclare] = useState(false);
  if (!Object.keys(board.options).length) return <button className="landlord-primary" type="button"
    disabled={!enabled} onClick={() => onMove({action:'relay_draw'})}>{t('relay.draw')}</button>;
  if (board.tracks.length === 1) {
    const card = selected ?? (board.just_drew ? Number(Object.keys(board.options)[0]) : undefined);
    const play = (color?: number) => card != null && onMove({action:'relay_play',card,lane:0,color,declare});
    return <>
      {board.hand.length === 2 && <button type="button" className={declare ? 'landlord-primary' : 'landlord-secondary'}
        disabled={!enabled} aria-pressed={declare} onClick={() => setDeclare(!declare)}>{declare && '✓ '}{t('relay.call')}</button>}
      {card == null ? <small>{t('relay.pick')}</small> : card >= 80
        ? <div className="relay-colors" aria-label={t('relay.choose')}>{colors.map((key,i) =>
          <button key={key} type="button" title={t(key)} aria-label={t(key)} disabled={!enabled} onClick={() => play(i)}>{suits[i]}</button>)}</div>
        : <button type="button" className="landlord-primary" disabled={!enabled} onClick={() => play()}>{t('relay.play')}</button>}
      {board.just_drew && <button type="button" className="landlord-secondary" disabled={!enabled}
        onClick={() => onMove({action:'relay_pass'})}>{t('relay.pass')}</button>}
    </>;
  }
  if (selected === undefined || !board.options[selected]) return <small>{t('relay.pick')}</small>;
  return <>{board.options[selected].map(lane => <button key={lane} type="button" className="landlord-primary"
    disabled={!enabled} onClick={() => onMove({action:'relay_play', card:selected, lane})}>
    {t(lane ? 'relay.right' : 'relay.left')}
  </button>)}</>;
}
