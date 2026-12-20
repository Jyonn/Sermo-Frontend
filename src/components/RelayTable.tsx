import {useI18n} from '../lib/language';
import type {FourPlayerTable, GameMove, RelayBoard} from '../lib/tabletop';
import './RelayTable.css';

const suits = ['●', '◆', '▲', '✦'];
const colors = ['relay.coral', 'relay.gold', 'relay.mint', 'relay.violet'] as const;
const suit = (card: number) => card < 64 ? Math.floor((card % 32) / 8) : card % 4;
const rank = (card: number) => card < 64 ? card % 8 + 1 : card < 72 ? '⊘' : card < 80 ? '+2' : '◈';
function describe(card: number, t: ReturnType<typeof useI18n>['t']) {
  if (card < 64) return card % 8 === 7 ? t('relay.reverse') : String(rank(card));
  return t(card < 72 ? 'relay.skip' : card < 80 ? 'relay.plus' : 'relay.prism');
}

export function RelayCard({card}: {card: number}) {
  return <span className="relay-card" data-suit={suit(card)} aria-hidden="true">
    <i>{suits[suit(card)]}</i>
    <b className={card >= 72 && card < 80 ? 'relay-plus' : undefined}>{rank(card)}</b>
    <i>{rank(card) === 8 ? '↶' : suits[suit(card)]}</i>
  </span>;
}

type RelaySelection = {
  board: RelayBoard;
  selected?: number;
};

export function RelayTracks({board, table, selected, onPlay}: RelaySelection & {
  table: FourPlayerTable;
  onPlay?: (action: GameMove) => void;
}) {
  const {t} = useI18n();
  const {previous, direction} = board;
  const lastName = table.seats.find(seat => seat.position === previous?.seat)?.member.name;
  const count = table.seats.length;
  const nextPosition = board.turn == null ? null : (board.turn + direction + count) % count;
  const next = table.seats.find(s => s.position === nextPosition);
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
        aria-label={t(colors[suit(card)]) + ' ' + describe(card,t) + (bridge ? ' · ' + t('relay.bonus') : '')}
        title={describe(card,t)}
        onClick={() => onSelect(card)}>
        <RelayCard card={card} />
      </button>;
    })}
  </div>;
}

export function RelayActions({board, selected, enabled, onMove}: RelaySelection & {
  enabled: boolean; onMove: (move: GameMove) => void;
}) {
  const {t} = useI18n();
  if (!Object.keys(board.options).length) return <button className="landlord-primary" type="button"
    disabled={!enabled} onClick={() => onMove({action:'relay_draw'})}>{t('relay.draw')}</button>;
  if (selected === undefined || !board.options[selected]) return <small>{t('relay.pick')}</small>;
  return <>{board.options[selected].map(lane => <button key={lane} type="button" className="landlord-primary"
    disabled={!enabled} onClick={() => onMove({action:'relay_play', card:selected, lane})}>
    {t(lane ? 'relay.right' : 'relay.left')}
  </button>)}</>;
}
