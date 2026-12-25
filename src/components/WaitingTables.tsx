import { ContentLoader } from './BoundaryState';
import {useI18n, type TranslationKey} from '../lib/language';
import type {LandlordMember} from '../lib/landlord';
import type {FourPlayerMode} from '../lib/tabletop';
import {UserAvatar} from './UserAvatar';
import './TableClub.css';

export const MODE_NAMES: Record<FourPlayerMode,TranslationKey> = {
  holdem:'holdem.mode',
  hongzhong:'tabletop.hongzhong',
  classic:'tabletop.classicShuangkou', firefight:'tabletop.firefight', standard:'tabletop.standard', relay:'relay.mode', single:'relay.single',
};
const icon = (name: string) => <span aria-hidden="true" className="material-symbols-outlined">{name}</span>;

export function Places({count,total}: {count:number;total:number}) {
  return <span className="table-places" aria-hidden="true">{Array.from({length:total},(_,i) =>
    <i key={i} className={i<count ? 'is-taken' : undefined} />)}</span>;
}

export function WaitingTables({rooms, total, failed, busy, join, retry}: {
  rooms?: Array<{code: string; host: LandlordMember; count: number; mode?: FourPlayerMode; bots?:number}>;
  total: number; failed?: boolean; busy: boolean;
  join: (code:string) => void; retry: () => void;
}) {
  const {t} = useI18n();
  return <>
    <h3 className="table-waiting-title">{t('landlord.openTables')}{rooms && !failed && <span>{rooms.length}</span>}</h3>
    <div className="table-room-list">
      {failed ? <p role="alert">{t('landlord.lobbyFailed')} <button type="button" className="landlord-text-button" onClick={retry}>{t('common.retry')}</button></p>
        : !rooms ? <ContentLoader label={t('common.loading')} rows={2} />
        : rooms.length ? <ul>{rooms.map(room => <li key={room.code}>
          <UserAvatar className="table-room-avatar" name={room.host.name} uri={room.host.avatar_uri} />
          <div>
            <b>{t('landlord.hostTable',{name:room.host.name})}</b>
            <small>
              <Places count={room.count} total={total} />
              {room.mode && <span>{t(MODE_NAMES[room.mode])} · </span>}
              {total === 2 ? `${room.count} / 2` : t(total === 3 ? 'landlord.seated' : total === 6 ? 'relay.seated' : 'tabletop.seated',{count:room.count})}
            </small>
            {room.host.other_space && <small className="table-room-origin">{t('game.otherSpace')}</small>}
            {!!room.bots && <small className="room-practice">{t('game.botPractice')}</small>}
          </div>
          <button className="landlord-secondary" type="button" disabled={busy} onClick={() => join(room.code)}>
            {t('landlord.join')}{icon('chevron_right')}
          </button>
        </li>)}</ul> : <p className="table-empty">{icon('chair')}{t('landlord.noTables')}</p>}
    </div>
  </>;
}
