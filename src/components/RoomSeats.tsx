import {createPortal} from 'react-dom';
import {createContext, useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {useI18n} from '../lib/language';
import {useModalFocus} from '../lib/modalFocus';
import type {LandlordTableView, SeatMove} from '../lib/landlord';
import type {FourPlayerTable} from '../lib/tabletop';
import {ConfirmDialog} from './ConfirmDialog';

type Table = LandlordTableView | FourPlayerTable;
type Controls = {table: Table; busy: boolean; send: (move: SeatMove) => void};
type Choice = {position:number; version:number; anchor:HTMLButtonElement; room:HTMLElement};
export const SeatContext = createContext<(Controls & {
  selected?: number; choose: (position:number, anchor:HTMLButtonElement) => void;
}) | null>(null);

export function useBotNames<T extends Table>(table: T | null) {
  const {t} = useI18n();
  return useMemo(() => {
    if (!table?.seats.some(s => s.member.bot)) return table;
    return {...table, seats:table.seats.map(s => s.member.bot
      ? {...s, member:{...s.member, name:t('game.botNumber',{count:s.position+1})}} : s)} as T;
  }, [table, t]);
}

export function BotAvatar({className}: {className:string}) {
  return <span className={className+' room-bot-avatar'} aria-hidden="true">
    <span className="material-symbols-outlined">smart_toy</span>
  </span>;
}

export function PracticeLabel() {
  const {t} = useI18n();
  return <small className="room-practice">{t('game.botPractice')}</small>;
}

export function RoomSeats({table, busy, send, children}: Controls & {children: ReactNode}) {
  const {t} = useI18n();
  const enabled = table.status === 'waiting' || table.status === 'finished';
  const request = enabled && table.swap;
  const [choice, setChoice] = useState<Choice | null>(null);
  const active = enabled && choice?.version === table.version ? choice : null;
  function choose(position:number, anchor:HTMLButtonElement) {
    const room = anchor.closest<HTMLElement>('.landlord-room, .four-player-room');
    if (room) setChoice(active?.position === position ? null : {position, version:table.version, anchor, room});
  }
  const name = (pos: number) => table.seats.find(s => s.position === pos)?.member.name ?? '';
  const respond = (value: boolean) => send({action:'swap',value});
  return <SeatContext.Provider value={enabled ? {table, busy, send, choose, selected:active?.position} : null}>
    {children}
    {active && createPortal(<SeatPopover choice={active} busy={busy} send={send}
      bot={!!table.seats.find(s => s.position === active.position)?.member.bot}
      onClose={setChoice} />, active.room)}
    {request && request.source === table.your_seat &&
      <button className="room-swap-pending" type="button" disabled={busy} onClick={() => respond(false)}>
        <span role="status">{t('game.swapWaiting',{name:name(request.target)})}</span>
        <b>{t('common.cancel')}</b>
      </button>}
    {request && request.target === table.your_seat &&
      <ConfirmDialog open className="room-swap-dialog" title={t('game.swapRequest',{name:name(request.source)})} busy={busy}
        confirmLabel={t('common.accept')} cancelLabel={t('common.reject')}
        onClose={() => respond(false)} onConfirm={() => respond(true)} />}
  </SeatContext.Provider>;
}

function SeatPopover({choice, busy, send, bot, onClose}: Pick<Controls, 'busy' | 'send'> & {
  choice:Choice; bot:boolean; onClose:(value:null) => void;
}) {
  const {t} = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const {anchor, room, position} = choice;
  useModalFocus(ref, true, () => {
    onClose(null);
    anchor.focus({preventScroll:true});
  }, {manageLayer:false, restoreFocus:false});
  useLayoutEffect(() => {
    const el = ref.current!;
    // Table-local offsets stay aligned when portrait mode rotates the entire room.
    function place() {
      let x = anchor.offsetWidth / 2, y = 0;
      for (let node:HTMLElement | null = anchor; node && node !== room; node = node.offsetParent as HTMLElement | null) {
        x += node.offsetLeft;
        y += node.offsetTop;
      }
      const left = Math.max(8, Math.min(x - el.offsetWidth / 2, room.clientWidth - el.offsetWidth - 8));
      const above = y > el.offsetHeight + 14 && y + anchor.offsetHeight / 2 >= room.clientHeight / 2;
      el.style.left = left + 'px';
      el.style.top = (above ? y - el.offsetHeight - 8 : y + anchor.offsetHeight + 8) + 'px';
      el.style.setProperty('--tip', Math.max(16, Math.min(el.offsetWidth-16, x-left)) + 'px');
      el.dataset.above = String(above);
    }
    function dismiss(event:Event) {
      if (!el.contains(event.target as Node) && !anchor.contains(event.target as Node)) onClose(null);
    }
    place();
    const observer = new ResizeObserver(place);
    [room, anchor, el].forEach(node => observer.observe(node));
    document.addEventListener('pointerdown', dismiss, true);
    return () => {
      observer.disconnect();
      document.removeEventListener('pointerdown', dismiss, true);
    };
  }, [choice, onClose]);
  function act(action:'seat'|'add_bot'|'remove_bot') {
    onClose(null);
    send({action, value:position});
  }
  return <div className="room-seat-options" ref={ref} role="group" aria-label={t('game.seatNumber',{count:position+1})}>
    {bot ? <button type="button" disabled={busy} onClick={() => act('remove_bot')}>
      <span className="material-symbols-outlined" aria-hidden="true">person_remove</span>{t('common.remove')}
    </button> : <>
      <button type="button" disabled={busy} onClick={() => act('seat')}>
        <span className="material-symbols-outlined" aria-hidden="true">event_seat</span>{t('game.moveSeat')}
      </button>
      <button type="button" disabled={busy} onClick={() => act('add_bot')}>
        <span className="material-symbols-outlined" aria-hidden="true">smart_toy</span>
        <span>{t('game.addBot')}<small>{t('game.unranked')}</small></span>
      </button>
    </>}
  </div>;
}

export function OpenSeat({position,className}: {position:number; className:string}) {
  const {t} = useI18n();
  const controls = useContext(SeatContext);
  if (!controls) return <div className={className}>{t('landlord.openSeat')}</div>;
  const label = t('game.seatNumber',{count:position+1});
  return <button type="button" className={className} title={label} aria-label={label}
    aria-expanded={controls.selected === position} disabled={controls.busy} onClick={event => controls.choose(position, event.currentTarget)}>
    <span className="material-symbols-outlined" aria-hidden="true">event_seat</span>
    <small>{t('game.seatNumber',{count:position+1})}</small>
  </button>;
}
