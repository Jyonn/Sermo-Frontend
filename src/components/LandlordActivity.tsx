import {useEffect, useRef, useState} from 'react';
import {useLocation} from 'react-router-dom';
import {api, ApiError} from '../lib/api';
import {useI18n, type TranslationKey} from '../lib/language';
import {showToast} from '../lib/toast';
import {cardTableStatus} from '../lib/gameRoomStatus';
import {LANDLORD_ROOM_CODE, LANDLORD_ROOM_PARAM, type LandlordAction, type LandlordLobby, type LandlordTableView} from '../lib/landlord';
import type {ActivityCampaignDTO} from '../types';
import {TableLobby, TableGathering} from './TableClub';
import {CardPlayActions, LeadChoices, PlayType} from './CardPlayActions';
import {ChatSharePicker} from './ChatSharePicker';
import {GameLeaderboard} from './GameLeaderboard';
import {PlayingCard, PlayingCardStack, SelectableHand, playingCardRank} from './PlayingCards';
import {GameTableTools, GameSeatClock, useGameExit, type GameExitHandler} from './GameTableControls';
import {GameRoomHeader, type GameRoomHeaderTarget} from './GameRoomHeader';
import {BotAvatar, PracticeLabel, RoomSeats, OpenSeat, useBotNames} from './RoomSeats';
import {GameQuickVoiceButton, GameQuickVoiceCaption} from './GameQuickVoice';
import {GameReactionFlights, GameSeatReaction} from './GameSeatReactions';
import {useGameQuickVoice} from '../lib/useGameQuickVoice';
import {useGameTableSound} from '../lib/useGameTableSound';
import {cardMoment, GameMomentBadge, GameRoundResult} from './GameTableArt';
import {CardRuleGuide} from './GameRules';
import {classifyCardPlay} from '../lib/cardPatterns';
import {TableModePicker} from './TableModePicker';
import {SettingsDialog} from './SettingsDialog';
import {UserAvatar} from './UserAvatar';
import './LandlordActivity.css';

const icon = (name: string) => <span aria-hidden="true" className="material-symbols-outlined">{name}</span>;
const MODES = [['classic','tabletop.classic'], ['no_shuffle','landlord.noShuffle']] as const;

function Seat({table, position, self = false, side, seconds, quickVoice}: {
  table: LandlordTableView; position: number; self?: boolean; side?: 'right'; seconds: number; quickVoice: ReturnType<typeof useGameQuickVoice>;
}) {
  const {t} = useI18n();
  const seat = table.seats.find(item => item.position === position);
  if (!seat) return <OpenSeat position={position} className="landlord-seat is-empty" />;
  const bid = table.bids[position];
  const move = table.moves[position];
  const finished = table.status === 'finished';
  const isLandlord = position === table.landlord;
  const label = finished ? t(seat.ready ? 'landlord.ready' : 'landlord.notReady') : table.landlord !== null && !isLandlord ? t('landlord.farmer')
    : table.status === 'bidding' && typeof bid === 'number' ? t(bid ? 'landlord.bidPoints' : 'landlord.noBid', {points: bid}) : '';
  const active = table.status === 'doubling' ? seat.doubled === null
    : (table.status === 'playing' || table.status === 'bidding') && position === table.turn;
  return <div className={`landlord-seat game-seat${active ? ' is-turn' : ''}${isLandlord ? ' is-landlord' : ''}${seat.ready ? ' is-ready' : ''}`}
    data-offline={seat.offline || undefined} data-low={(table.status === 'playing' && seat.remaining <= 2) || undefined}>
    <GameQuickVoiceCaption message={quickVoice.messageFor(seat.member.user_id)} />
    <div className="landlord-seat-portrait">
      <GameSeatReaction player={seat.member} self={self} side={side} interaction={quickVoice}>
        {seat.member.bot ? <BotAvatar className="landlord-seat-avatar" /> :
          <UserAvatar className="landlord-seat-avatar" name={seat.member.name} uri={seat.member.avatar_uri} />}
      </GameSeatReaction>
      {isLandlord && <span className="landlord-role-seal">{icon('workspace_premium')}{t('landlord.landlord')}</span>}
    </div>
    <GameSeatClock seconds={active && !self ? seconds : null} />
    <div className="landlord-seat-copy">
      <b>{self ? t('common.you') : seat.member.name}{position === table.host && <i className="landlord-host-mark" title={t('landlord.host')} aria-label={t('landlord.host')}>{icon('key')}</i>}</b>
      <small>{[seat.offline && t('presence.offline'), seat.offline && seat.trustee && t('landlord.trustee'), seat.member.other_space && t('game.otherSpace'), label, table.status === 'playing' && t('landlord.cardCount', {count: seat.remaining}), !seat.offline && seat.trustee && t('landlord.trustee')].filter(Boolean).join(' · ')}</small>
    </div>
    {seat.doubled && ['doubling', 'playing'].includes(table.status) && <span className="landlord-passed" aria-label={t('landlord.double')}>×2</span>}
    {table.status === 'playing' && !active && move && !move.cards.length && <span className="landlord-passed">{t('landlord.pass')}</span>}
    {finished && !table.practice && seat.score !== 0 && <b className={`game-seat-score${seat.won ? ' is-victor' : ''}`}>{seat.score > 0 ? '+' : ''}{seat.score}</b>}
  </div>;
}

const actionErrors: Record<string, TranslationKey> = {
  CLOSED: 'landlord.closed', ACCOUNT: 'landlord.verifiedOnly', TABLE: 'landlord.tableUnavailable',
  IDENTITY: 'game.samePlayer',
  BUSY: 'landlord.alreadySeated', TURN: 'landlord.waitTurn', CARDS: 'landlord.invalidPlay', INVALID: 'landlord.actionFailed',
};

export function LandlordActivity({activity, exitHandler, onMinimize, headerTarget, onExitRoom}: GameRoomHeaderTarget & {
  activity: ActivityCampaignDTO; exitHandler: GameExitHandler; onMinimize: () => void;
}) {
  const {t, language} = useI18n();
  const location = useLocation();
  const invitation = new URLSearchParams(location.search).get(LANDLORD_ROOM_PARAM);
  const openedInvitation = useRef<string | null>(null);
  const [lobby, setLobby] = useState<LandlordLobby>();
  const [rawTable, setTable] = useState<LandlordTableView | null>(null);
  const table = useBotNames(rawTable);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [dialog, setDialog] = useState<'ranking' | 'rules' | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [clockOffset, setClockOffset] = useState(0);
  const tableRef = useRef<LandlordTableView | null>(null);
  const actionRequest = useRef<AbortController>();
  const pollRequest = useRef<AbortController>();
  const canPlay = activity.active && activity.verified;
  const title = language.startsWith('zh') ? activity.title : activity.title_en || activity.title;

  const receiveTable = (next: LandlordTableView | null) => {
    if (next?.code !== tableRef.current?.code || next?.status !== 'playing') setSelected([]);
    else if (next?.version !== tableRef.current?.version) setSelected(current => current.filter(id => next?.hand.includes(id)));
    tableRef.current = next;
    setTable(next);
    if (next) {
      const timestamp = Date.now();
      setNow(timestamp);
      setClockOffset(next.server_now - timestamp / 1000);
    }
  };

  useEffect(() => {
    if (!canPlay) return;
    let stopped = false;
    let timer: number | undefined;
    const refresh = async () => {
      window.clearTimeout(timer);
      if (stopped) return;
      if (!document.hidden && !pollRequest.current && !actionRequest.current) {
        const request = new AbortController();
        pollRequest.current = request;
        try {
          const response = await api.getLandlordLobby(activity.key, tableRef.current?.code, request.signal);
          if (!request.signal.aborted) {
            setLobby(response);
            receiveTable(response.table);
            setFailed(false);
          }
        } catch {
          if (!request.signal.aborted) setFailed(true);
        } finally {
          if (pollRequest.current === request) pollRequest.current = undefined;
        }
      }
      if (!stopped) {
        const status = tableRef.current?.status;
        const interval = status === 'playing' || status === 'bidding' || status === 'doubling' ? 1000 : status === 'finished' ? 1400 : status === 'waiting' ? 2200 : 5000;
        timer = window.setTimeout(refresh, interval);
      }
    };
    document.addEventListener('visibilitychange', refresh);
    void refresh();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      pollRequest.current?.abort();
      pollRequest.current = undefined;
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [activity.key, attempt, canPlay]);

  useEffect(() => () => actionRequest.current?.abort(), []);
  useEffect(() => {
    if (!table?.deadline) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [table?.deadline]);

  const perform = async (action: LandlordAction) => {
    if (!canPlay || actionRequest.current) return false;
    pollRequest.current?.abort();
    const request = new AbortController();
    actionRequest.current = request;
    setBusy(true);
    try {
      const result = await api.landlordAction(activity.key, action, request.signal);
      if (request.signal.aborted) return false;
      receiveTable(result.table);
      setSelected([]);
      if (result.changed) showToast(t('landlord.tableUpdated'), 'info');
      setFailed(false);
      return !result.changed;
    } catch (error) {
      if (request.signal.aborted) return false;
      const key = error instanceof ApiError ? actionErrors[error.identifier.split('@').pop() ?? ''] : undefined;
      showToast(t(key ?? 'landlord.actionFailed'), 'error');
      if (action.action === 'join') setAttempt(value => value + 1);
      return false;
    } finally {
      if (actionRequest.current === request) {
        actionRequest.current = undefined;
        setBusy(false);
      }
    }
  };
  const join = (code: string) => void perform({action: 'join', code});
  useEffect(() => {
    if (!invitation) openedInvitation.current = null;
    if (!canPlay || !invitation || !LANDLORD_ROOM_CODE.test(invitation) || openedInvitation.current === invitation || busy) return;
    const scheduled = window.setTimeout(() => {
      openedInvitation.current = invitation;
      join(invitation);
    }, 0);
    return () => window.clearTimeout(scheduled);
  }, [invitation, canPlay, busy]);
  const returnToLobby = () => {
    pollRequest.current?.abort();
    receiveTable(null);
    setAttempt(value => value + 1);
  };
  const turn = table?.turn === table?.your_seat;
  const remaining = table?.deadline ? Math.max(0, Math.ceil(table.deadline - now / 1000 - clockOffset)) : 0;
  const openRanking = () => setDialog('ranking');
  const self = table?.seats.find(seat => seat.position === table.your_seat);
  const playing = table?.status === 'playing';
  const bidding = table?.status === 'bidding';
  const doubling = table?.status === 'doubling';
  const live = Boolean(playing || bidding || doubling);
  const quickVoice = useGameQuickVoice(activity.key, table?.code, table?.quick_voice);
  const exit = useGameExit(Boolean(table && table.status !== 'abandoned'),live,exitHandler,
    async () => Boolean(table && await perform({action:'leave',code:table.code,round:table.round,version:table.version})));
  const lastPlay = table?.last_cards ?? (table?.last_player != null ? table.moves[table.last_player]?.cards ?? [] : []);
  const lastPlayer = table?.seats.find(seat => seat.position === table.last_player)?.member.name ?? '';
  const lastKind = classifyCardPlay(lastPlay,'landlord')?.kind;
  const lastMoment = cardMoment(lastKind);
  const myClock = live && !self?.trustee && (doubling ? self?.doubled === null : turn);
  const roomSound = useGameTableSound('landlord',{
    inRoom:Boolean(table && table.status !== 'abandoned'), round:table && table.round > 0 ? `${table.code}:${table.round}` : undefined,
    turn:myClock ? String(table?.deadline) : undefined, seconds:myClock ? remaining : undefined,
    move:lastPlay.length ? `${table?.last_player}:${lastPlay.join(',')}` : undefined,
    result:table?.status === 'finished' ? self?.won ? 'win' : 'finish' : undefined,
    reaction:quickVoice.lastReactionId,
  });
  const hand = table ? [...table.hand].sort((a, b) => playingCardRank(b) - playingCardRank(a)) : [];
  const canAct = turn && !busy && remaining > 0 && !self?.trustee;
  const canShareRoom = table?.status === 'waiting' || (table?.status === 'finished' && table.ready_count < 3);
  const canChooseMode = table && table.host === table.your_seat && (table.status === 'waiting' || table.status === 'finished');
  useEffect(() => { if (!canShareRoom) setShareOpen(false); }, [canShareRoom]);

  return <section className="landlord-activity" data-game-room={table && table.status !== 'abandoned' ? '' : undefined}>
    {!table ? <TableLobby game="landlord" activity={activity} title={title} lobby={lobby} busy={busy} failed={failed}
      create={() => void perform({action:'create'})} join={join} retry={() => setAttempt(value => value+1)}
      rules={() => setDialog('rules')} ranking={openRanking} /> : <RoomSeats table={table} busy={busy}
      send={move => void perform({...move, code:table.code, version:table.version})}>
      <div className={`landlord-room is-${table.status}`}>
      <div className="landlord-board">
        <header className="game-table-hud">
          <div className="game-table-meta">
            <strong>{t(table.mode === 'no_shuffle' ? 'landlord.noShuffle' : 'tabletop.classic')}</strong>
            {table.seats.some(s => s.member.bot) ? <PracticeLabel /> : table.round > 0 && <small>{t('landlord.round', {count:table.round})}
              {table.base ? <span title={t('landlord.tableStakes', {base:table.base,multiplier:table.multiplier})}>
                {' · '}{table.base} × {table.multiplier}
              </span> : null}</small>}
          </div>
          {(live || table.status === 'finished') && <div className="game-table-opening">
            <small>{t('landlord.bottomCards')}</small>
            <div className="game-table-opening-cards" role="group" aria-label={t('landlord.bottomCards')}>
              {Array.from({length:3}, (_, index) => <PlayingCard id={table.bottom_cards[index]} key={index} />)}
            </div>
          </div>}
          <div className="game-table-meta-actions">
            <button className="landlord-text-button" type="button" onClick={() => setDialog('rules')} aria-label={t('landlord.rules')} title={t('landlord.rules')}>{icon('menu_book')}</button>
            <button className="landlord-text-button" type="button" onClick={openRanking}
              aria-label={t('landlord.ranking')} title={t('landlord.ranking')}>{icon('emoji_events')}</button>
            <GameTableTools game="landlord" active={table.status !== 'abandoned'} cue={remaining && myClock
              ? bidding ? 'bid' : doubling ? 'double' : table.must_pass ? 'blocked' : 'play' : null}
              token={table.deadline ?? undefined} roomSound={roomSound} quickVoice={quickVoice} />
          </div>
        </header>
        <div className="landlord-arena">
          <Seat table={table} position={(table.your_seat + 2) % 3} seconds={remaining} quickVoice={quickVoice} />
        <div className="landlord-center">
          {table.status === 'waiting' ? <TableGathering count={table.seats.length} total={3}
            onInvite={() => setShareOpen(true)} /> : table.status === 'abandoned' ? <>
            {icon('door_open')}<strong>{t('landlord.abandoned')}</strong>
          </> : <>
            {table.status === 'finished' ? <GameRoundResult key={table.round} result={!self?.score ? 'draw' : self.won ? 'win' : 'loss'}
              title={t(!self?.score ? 'landlord.prepareNext' : self.won ? 'landlord.win' : 'game.roundLost')}
              detail={t(table.practice ? 'game.botPractice' : table.forfeited_position != null ? 'game.finishedByForfeit' : table.winner === table.landlord ? 'landlord.landlordWon' : 'landlord.farmersWon')}>
              {table.spring && <GameMomentBadge art="spring" label={t(table.winner === table.landlord ? 'landlord.spring' : 'game.counterSpring')} />}
            </GameRoundResult> : <div className="table-turn" data-mine={myClock || undefined}>
              <GameSeatClock seconds={myClock ? remaining : null} />
              <strong role="status">{t(table.must_pass ? 'game.mustPass' : doubling ? 'landlord.doubling' : bidding ? (turn ? 'landlord.yourBid' : 'landlord.otherBid') : (turn ? 'landlord.yourPlay' : 'landlord.otherPlay'), {name: table.seats.find(seat => seat.position === table.turn)?.member.name ?? ''})}</strong>
            </div>}
            {playing && myClock && !lastPlay.length && <LeadChoices game="landlord" hand={table.hand}
              suggested={table.suggested_cards} selected={selected} onSelect={setSelected} disabled={!canAct} />}
            {table.last_player !== null && lastPlay.length > 0 && <div key={`${table.last_player}:${lastPlay.join(',')}`} className="landlord-last-play game-played-hand">
              <div className="game-play-caption">
                <small>{t(table.status === 'finished' ? 'game.finalPlay' : 'landlord.lastPlay', {name:lastPlayer})}</small>
                {!lastMoment && <PlayType kind={lastKind} />}
                {lastMoment && <GameMomentBadge art={lastMoment.art} label={t(lastMoment.label)} />}
              </div>
              <PlayingCardStack count={lastPlay.length} compact>{lastPlay.map(id => <PlayingCard id={id} key={id} />)}</PlayingCardStack>
            </div>}
          </>}
        </div>
          <Seat table={table} position={(table.your_seat + 1) % 3} side="right" seconds={remaining} quickVoice={quickVoice} />
        </div>
      </div>
      <div className="landlord-play-controls">
        {canChooseMode && table.status === 'waiting' && <div className="landlord-mode-row"><TableModePicker choices={MODES} mode={table.mode ?? 'classic'} disabled={busy}
          onChange={mode => void perform({action:'mode', code:table.code, version:table.version, value:mode})} /></div>}
        {bidding || doubling || playing ? <>
          <SelectableHand key={`${table.code}:${table.round}`} cards={hand}
            selected={selected} disabled={!playing || busy || Boolean(self?.trustee)} onSelect={setSelected} />
          {bidding ? <div className="landlord-controls">
            {turn && table.bid_options.map(value => <button key={value} className={value ? 'landlord-primary' : 'landlord-secondary'}
              disabled={!canAct} type="button" onClick={() => void perform({action:'bid', code:table.code, version:table.version, value})}>
              {t(value ? 'landlord.bidPoints' : 'landlord.noBid', {points:value})}
            </button>)}
          </div> : doubling ? <div className="landlord-controls">
            {self?.doubled != null ? <span className="landlord-choice" role="status">{t('landlord.doubleReady')}</span>
              : [false, true].map(value => <button key={String(value)} className={value ? 'landlord-primary' : 'landlord-secondary'}
                disabled={busy || remaining <= 0} type="button" onClick={() => void perform({action:'double', code:table.code, version:table.version, value})}>
                {t(value ? 'landlord.double' : 'landlord.noDouble')}
              </button>)}
          </div> : <div className="landlord-controls">
            <CardPlayActions game="landlord" hand={hand} selected={selected} last={lastPlay} suggested={table.suggested_cards}
              enabled={canAct} canPass={table.can_pass} canSelect={!busy && !self?.trustee} onSelect={setSelected}
              onPass={() => void perform({action:'pass', code:table.code, version:table.version})}
              onPlay={() => void perform({action:'play', code:table.code, version:table.version, cards:selected})} />
          </div>}
          <div className="landlord-controls landlord-table-actions">
            <Seat table={table} position={table.your_seat} seconds={remaining} quickVoice={quickVoice} self />
            <button className="landlord-text-button table-trustee" type="button" title={t(self?.trustee ? 'landlord.stopTrustee' : 'landlord.trustee')} disabled={busy} aria-pressed={self?.trustee ?? false}
              onClick={() => void perform({action:'trustee', code:table.code, version:table.version, value:!self?.trustee})}>
              {icon('smart_toy')}{t(self?.trustee ? 'landlord.stopTrustee' : 'landlord.trustee')}
            </button>
          </div>
        </> : table.status === 'waiting' ? <div className="landlord-controls">
          <Seat table={table} position={table.your_seat} seconds={remaining} quickVoice={quickVoice} self />
        </div> : table.status === 'finished' ? <div className="landlord-rematch">
          <Seat table={table} position={table.your_seat} seconds={remaining} quickVoice={quickVoice} self />
          <div className="landlord-rematch-main">
            <span className="landlord-choice">{t('landlord.readyCount', {count:table.seats.filter(seat => seat.ready).length})}</span>
            <div className="landlord-controls">
              {canShareRoom && <button className="landlord-secondary" type="button"
                onClick={() => setShareOpen(true)}>{t('duel.invite')}</button>}
              <button className={self?.ready ? 'landlord-secondary' : 'landlord-primary'} type="button" disabled={busy} aria-pressed={self?.ready ?? false}
                onClick={() => void perform({action:'ready', code:table.code, version:table.version, round:table.round, mode:table.mode, value:!self?.ready})}>{t(self?.ready ? 'landlord.cancelReady' : 'landlord.readyUp')}</button>
              {table.your_seat === table.host && <button className="landlord-primary" type="button" disabled={busy || !table.can_start}
                onClick={() => void perform({action:'start', code:table.code, version:table.version, round:table.round})}>{t('landlord.startNext')}</button>}
            </div>
          </div>
          {canChooseMode && <TableModePicker choices={MODES} mode={table.mode ?? 'classic'} disabled={busy}
            onChange={mode => void perform({action:'mode', code:table.code, version:table.version, value:mode})} />}
        </div> : <div className="landlord-controls">
          <button className="landlord-secondary" type="button" onClick={returnToLobby}>{t('landlord.backLobby')}</button>
          <button className="landlord-primary" type="button" onClick={openRanking}>{icon('emoji_events')}{t('landlord.ranking')}</button>
        </div>}
        {failed && <p className="landlord-reconnecting" role="status">{t('landlord.reconnecting')}</p>}
      </div>
      <GameReactionFlights room={quickVoice.room} reactions={quickVoice.reactions} players={table.seats.map(seat => seat.member)} />
      <GameQuickVoiceButton game="landlord" voice={quickVoice} />
    </div></RoomSeats>}
    <SettingsDialog open={dialog === 'rules'} title={t('landlord.rules')} onClose={() => setDialog(null)}>
      <CardRuleGuide game="landlord" />
    </SettingsDialog>
    <GameLeaderboard activityKey={activity.key} open={dialog === 'ranking'} onClose={() => setDialog(null)} />
    {table && table.status !== 'abandoned' && <GameRoomHeader target={headerTarget} exit={exit} live={live} busy={busy}
      onExitRoom={onExitRoom} onMinimize={onMinimize}
      room={{activityKey:activity.key, code:table.code, game:'landlord', title:activity.title,
        titleEn:activity.title_en, status:cardTableStatus(table)}} />}
    {table && canShareRoom && <ChatSharePicker open={shareOpen} title={t('landlord.chooseChat')} onClose={() => setShareOpen(false)}
      sendToChat={(chatId, clientId) => api.sendMessage(chatId, 11, JSON.stringify({kind:'landlord_room', activity_key:activity.key,
        room_code:table.code, title}), undefined, clientId)} />}
  </section>;
}
