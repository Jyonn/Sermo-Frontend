import {createContext, useContext, type ReactNode} from 'react';
import {useI18n} from '../lib/language';
import type {LandlordTableView, SeatMove} from '../lib/landlord';
import type {FourPlayerTable} from '../lib/tabletop';
import {ConfirmDialog} from './ConfirmDialog';

type Table = LandlordTableView | FourPlayerTable;
type Controls = {table: Table; busy: boolean; send: (move: SeatMove) => void};
export const SeatContext = createContext<Controls | null>(null);

export function RoomSeats({table, busy, send, children}: Controls & {children: ReactNode}) {
  const {t} = useI18n();
  const enabled = table.status === 'waiting' || table.status === 'finished';
  const request = enabled && table.swap;
  const name = (pos: number) => table.seats.find(s => s.position === pos)?.member.name ?? '';
  const respond = (value: boolean) => send({action:'swap',value});
  return <SeatContext.Provider value={enabled ? {table, busy, send} : null}>
    {children}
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

export function OpenSeat({position,className}: {position:number; className:string}) {
  const {t} = useI18n();
  const controls = useContext(SeatContext);
  if (!controls) return <div className={className}>{t('landlord.openSeat')}</div>;
  const label = t('game.takeSeat',{count:position+1});
  return <button type="button" className={className} title={label} aria-label={label}
    disabled={controls.busy} onClick={() => controls.send({action:'seat',value:position})}>
    <span className="material-symbols-outlined" aria-hidden="true">event_seat</span>
    <small>{t('game.seatNumber',{count:position+1})}</small>
  </button>;
}
