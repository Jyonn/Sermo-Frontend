import {useState} from 'react';
import {useI18n, type TranslationKey} from '../lib/language';
import type {ActivityCampaignDTO} from '../types';
import {LANDLORD_ART, type LandlordLobby} from '../lib/landlord';
import type {FourPlayerGame, FourPlayerLobby, FourPlayerMode} from '../lib/tabletop';
import {ActivityTitle} from './ActivityCampaignCard';
import {UserAvatar} from './UserAvatar';
import {PlayingCard} from './PlayingCards';
import {MahjongTile} from './MahjongTile';
import {RelayCard} from './RelayTable';
import './TableClub.css';

export const MODE_NAMES: Record<FourPlayerMode,TranslationKey> = {
  holdem:'holdem.mode',
  classic:'tabletop.classicShuangkou', firefight:'tabletop.firefight', standard:'tabletop.standard', relay:'relay.mode', single:'relay.single',
};
const icon = (name: string) => <span aria-hidden="true" className="material-symbols-outlined">{name}</span>;

function Places({count,total}: {count:number;total:number}) {
  return <span className="table-places" aria-hidden="true">{Array.from({length:total},(_,i) =>
    <i key={i} className={i<count ? 'is-taken' : undefined} />)}</span>;
}

export function TableLobby({game, activity, title, lobby, failed, busy, retry, create, join, rules, ranking}: {
  game: 'landlord' | FourPlayerGame; activity: ActivityCampaignDTO; title: string;
  lobby?: LandlordLobby | FourPlayerLobby; failed: boolean; busy: boolean;
  retry: () => void; create: () => void; join: (code:string) => void; rules: () => void; ranking: () => void;
}) {
  const {t} = useI18n();
  const landlord = game === 'landlord';
  const [roomCode,setRoomCode] = useState('');
  const total = landlord ? 3 : game === 'relay' || game === 'holdem' ? 6 : 4;
  const canPlay = activity.active && activity.verified;
  return <div className="table-lobby">
    <div className="table-poster">
      <div className="table-poster-copy">
        <small>{total === 6 ? t('relay.players') : t('club.players',{count:total})}</small>
        <ActivityTitle activity={activity} title={title} />
        <p>{t(landlord ? 'landlord.heroCopy' : game === 'holdem' ? 'holdem.intro' : game === 'relay' ? 'relay.intro' : game === 'shuangkou' ? 'tabletop.shuangkouIntro' : 'tabletop.mahjongIntro')}</p>
      </div>
      <div className="table-fan" aria-hidden="true">{landlord ? <img src={LANDLORD_ART} alt="" draggable={false} />
        : game === 'relay' ? [1,73,20].map(card => <RelayCard key={card} card={card} />)
        : game === 'mahjong' ? [52,124,20].map(tile => <MahjongTile key={tile} tile={tile} />)
          : (game === 'holdem' ? [40,45,44] : [43,44,45]).map(id => <PlayingCard key={id} id={id} />)}</div>
    </div>
    <div className="table-directory">
      <div className="table-directory-tools">
        <button type="button" onClick={rules}>{icon('menu_book')}{t('landlord.rules')}</button>
        {activity.active && <button type="button" onClick={ranking}>{icon('emoji_events')}{t('landlord.ranking')}</button>}
      </div>
      {canPlay ? <>
        <button className="landlord-primary table-create" disabled={busy} type="button" onClick={create}>
          {icon('add_circle')}{t('landlord.create')}{icon('arrow_forward')}
        </button>
        <form className="table-join-code" onSubmit={event => {event.preventDefault(); if (!busy && /^[2-9A-HJ-NP-Z]{8}$/.test(roomCode)) join(roomCode);}}>
          <input aria-label={t('game.roomCode')} placeholder={t('game.roomCode')} value={roomCode} maxLength={8} autoCapitalize="characters" autoComplete="off" onChange={event => setRoomCode(event.target.value.toUpperCase().replace(/[^2-9A-HJ-NP-Z]/g,''))} />
          <button className="landlord-secondary" type="submit" disabled={busy || !/^[2-9A-HJ-NP-Z]{8}$/.test(roomCode)}>{t('landlord.join')}</button>
        </form>
        <h3>{t('landlord.openTables')}{lobby && !failed && <span>{lobby.rooms.length}</span>}</h3>
        <div className="table-room-list">
          {failed ? <p role="alert">{t('landlord.lobbyFailed')} <button type="button" className="landlord-text-button" onClick={retry}>{t('common.retry')}</button></p>
            : !lobby ? <p role="status">{t('common.loading')}</p>
            : lobby.rooms.length ? <ul>{lobby.rooms.map(room => <li key={room.code}>
              <UserAvatar className="table-room-avatar" name={room.host.name} uri={room.host.avatar_uri} />
              <div><b>{t('landlord.hostTable',{name:room.host.name})}</b>
                <small><Places count={room.count} total={total} />{!landlord && 'mode' in room && <span>{t(MODE_NAMES[room.mode])} · </span>}
                  {t(landlord ? 'landlord.seated' : total === 6 ? 'relay.seated' : 'tabletop.seated',{count:room.count})}</small>
              </div>
              <button className="landlord-secondary" type="button" disabled={busy} onClick={() => join(room.code)}>{t('landlord.join')}{icon('chevron_right')}</button>
            </li>)}</ul> : <p className="table-empty">{icon('chair')}{t('landlord.noTables')}</p>}
        </div>
      </> : <p>{t(activity.active ? 'landlord.verifiedOnly' : 'landlord.closed')}</p>}
    </div>
  </div>;
}

export function TableGathering({total,minimum=total,count,ready,onInvite}: {
  total: number; minimum?: number; count: number; ready?: number; onInvite: () => void;
}) {
  const {t} = useI18n();
  return <div className="table-gathering">
    <Places count={count} total={total} />
    <strong>{t(count < minimum ? 'landlord.waiting' : ready === count ? 'game.roomStart' : 'tabletop.waitingReady')}</strong>
    <span>{t(total === 3 ? 'landlord.seated' : total === 6 ? 'relay.seated' : 'tabletop.seated',{count})}
      {ready != null && <> · {t('club.ready',{count:ready})}</>}</span>
    {count < total && <button type="button" className="landlord-primary" onClick={onInvite}>{icon('person_add')}{t('club.invite')}</button>}
  </div>;
}
