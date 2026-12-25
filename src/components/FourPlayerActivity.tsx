import {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {useLocation} from 'react-router-dom';
import {api} from '../lib/api';
import {useI18n, type TranslationKey} from '../lib/language';
import {useFourPlayerRoom} from '../lib/useFourPlayerRoom';
import {cardTableStatus} from '../lib/gameRoomStatus';
import {TABLE_ROOM_PARAM, type FourPlayerGame, type FourPlayerMode, type FourPlayerTable, type GameMove,
  type MahjongBoard, type MahjongChoice, type ShuangkouBoard} from '../lib/tabletop';
import type {ActivityCampaignDTO} from '../types';
import {TableLobby, TableGathering, MODE_NAMES} from './TableClub';
import {CardPlayActions, LeadChoices, PlayType} from './CardPlayActions';
import {ChatSharePicker} from './ChatSharePicker';
import {MahjongTile} from './MahjongTile';
import {PlayingCard, PlayingCardStack, SelectableHand, playingCardRank} from './PlayingCards';
import {GameTableTools, GameSeatClock, useGameExit, type GameExitHandler} from './GameTableControls';
import {GameRoomHeader, type GameRoomHeaderTarget} from './GameRoomHeader';
import {BotAvatar, PracticeLabel, RoomSeats, OpenSeat, useBotNames} from './RoomSeats';
import {GameQuickVoiceButton, GameQuickVoiceCaption} from './GameQuickVoice';
import {GameReactionFlights, GameSeatReaction} from './GameSeatReactions';
import {useGameQuickVoice} from '../lib/useGameQuickVoice';
import {useGameTableSound} from '../lib/useGameTableSound';
import {GameLeaderboard} from './GameLeaderboard';
import {CardRuleGuide, MahjongRuleGuide} from './GameRules';
import {mahjongWaits} from '../lib/mahjongWaits';
import {cardMoment, GameMomentBadge, GameRoundResult} from './GameTableArt';
import {SettingsDialog} from './SettingsDialog';
import {TableModePicker} from './TableModePicker';
import {UserAvatar} from './UserAvatar';
import {RelayHand, RelayTracks, RelayActions} from './RelayTable';
import {HoldemCenter, HoldemActions, HoldemHand, useHoldemHint} from './HoldemTable';
import {HoldemRules, RelayRules} from './TableRuleGuides';
import './FourPlayerActivity.css';

const CARD_MODES: ReadonlyArray<readonly [FourPlayerMode, TranslationKey]> = [['classic',MODE_NAMES.classic], ['firefight',MODE_NAMES.firefight]];
const MAHJONG_MODES: typeof CARD_MODES = [['standard', MODE_NAMES.standard], ['hongzhong', MODE_NAMES.hongzhong]];
const OUTCOMES: Record<string, TranslationKey> = {double:'tabletop.double', single:'tabletop.single', even:'tabletop.even',
  relay_finish:'relay.finish', draw:'tabletop.draw', self_draw:'tabletop.selfDraw', discard_win:'tabletop.discardWin', rob_kong:'tabletop.robKong', forfeit:'game.finishedByForfeit'};
const CALLS = {chi:'tabletop.chi', pong:'tabletop.pong', kong:'tabletop.kong', hu:'tabletop.hu',
  concealed_kong:'tabletop.concealedKong', added_kong:'tabletop.addedKong'} as const;
const WINDS = ['tabletop.east','tabletop.south','tabletop.west','tabletop.north'] as const;
const icon = (name: string) => <span className="material-symbols-outlined" aria-hidden="true">{name}</span>;

function TableSeat({table, position, game, side, seconds, quickVoice}: {
  table: FourPlayerTable; position: number; game: FourPlayerGame; side: string; seconds: number; quickVoice: ReturnType<typeof useGameQuickVoice>;
}) {
  const {t} = useI18n();
  const seat = table.seats.find(item => item.position === position);
  if (!seat) return <OpenSeat position={position} className={`four-player-seat is-${side} is-empty`} />;
  const self = position === table.your_seat;
  const board = table.board;
  const poker = board && 'community' in board && table.status === 'playing' ? board : null;
  const mark = poker && (position === poker.button ? 'D' : position === poker.small ? 'SB' : position === poker.big ? 'BB' : null);
  const placing = board && 'placements' in board ? board.placements.indexOf(position) : -1;
  const role = game === 'shuangkou' ? (position + 2) % 4 === table.your_seat ? t('tabletop.partner') : null
    : board && 'dealer' in board ? t(WINDS[(position - board.dealer + 4) % 4]) : null;
  const status = seat.offline ? [t('presence.offline'), seat.trustee && t('landlord.trustee')].filter(Boolean).join(' · ')
    : poker ? poker.eliminated.includes(position) ? t('holdem.out')
    : poker.turn == null ? '● ' + poker.chips[position] + (seat.score ? ' (' + (seat.score > 0 ? '+' : '') + seat.score + ')' : '')
    : poker.folded.includes(position) ? t('holdem.fold') + ' · ' + poker.chips[position]
    : !poker.chips[position] ? t('holdem.all')
    : (seat.trustee ? '⚙ ' : '') + '● ' + poker.chips[position] + (poker.bets[position] ? ' · ' + poker.bets[position] : '')
    : table.status === 'playing' ? seat.trustee && !seat.member.bot ? t('landlord.trustee') : placing >= 0 ? t('tabletop.place', {count:placing + 1})
    : t('landlord.cardCount', {count:seat.remaining}) : t(seat.ready ? 'landlord.ready' : 'landlord.notReady');
  const pending = board && 'pending' in board ? board.pending : null;
  const active = table.status === 'playing' && (pending ? self && Boolean(pending.choices?.length) : position === board?.turn);
  return <div className={`four-player-seat game-seat is-${side}${active ? ' is-turn' : ''}${seat.ready ? ' is-ready' : ''}`}
    data-folded={poker?.eliminated.includes(position) || (poker?.turn != null && poker.folded.includes(position)) || undefined}
    data-offline={seat.offline || undefined} data-low={(!poker && game !== 'mahjong' && table.status === 'playing' && seat.remaining > 0 && seat.remaining <= 2) || undefined}>
    {mark && <b className="holdem-mark">{mark}</b>}
    <GameQuickVoiceCaption message={quickVoice.messageFor(seat.member.user_id)} />
    <GameSeatReaction player={seat.member} self={self} side={side === 'north' || side === 'right' ? side : undefined} interaction={quickVoice}>
      {seat.member.bot ? <BotAvatar className="four-player-avatar" /> :
        <UserAvatar className="four-player-avatar" name={seat.member.name} uri={seat.member.avatar_uri} />}
    </GameSeatReaction>
    <div className="table-player-copy"><strong>{self ? t('common.you') : seat.member.name}{position === table.host && <small title={t('landlord.host')}>{icon('key')}</small>}</strong>
      <span>{!seat.offline && seat.member.other_space && `${t('game.otherSpace')} · `}{!seat.offline && role && `${role} · `}{status}</span></div>
    {table.status === 'playing' && board && 'passed' in board && board.passed.includes(position) &&
      <span className="landlord-passed">{t('landlord.pass')}</span>}
    {table.status === 'finished' && !table.practice && seat.score !== null && <b className={`game-seat-score${board?.winners.includes(position) ? ' is-victor' : ''}`}>{seat.score > 0 ? '+' : ''}{seat.score}</b>}
    <GameSeatClock seconds={active && !self ? seconds : null} />
  </div>;
}

function MahjongMeldMoment({board, table}: {board: MahjongBoard; table: FourPlayerTable}) {
  const {t} = useI18n();
  const previous = useRef<MahjongBoard['melds']>();
  const [moment, setMoment] = useState<{position: number; kind: MahjongChoice['kind']; key: string}>();
  useEffect(() => {
    const before = previous.current;
    previous.current = board.melds;
    if (!before) return;
    for (const [position, melds] of board.melds.entries()) {
      const index = melds.findIndex((meld, slot) => before[position][slot]?.kind !== meld.kind);
      if (index < 0) continue;
      const {kind} = melds[index];
      setMoment({position,kind,key:`${position}:${index}:${kind}`});
      break;
    }
  }, [board.melds]);
  useEffect(() => {
    if (!moment) return;
    const timer = window.setTimeout(() => setMoment(undefined), 1650);
    return () => window.clearTimeout(timer);
  }, [moment]);
  if (!moment) return null;
  const name = table.seats.find(seat => seat.position === moment.position)?.member.name ?? '';
  return <GameMomentBadge key={moment.key} art={moment.kind === 'chi' || moment.kind === 'pong' ? 'claim' : 'kong'}
    label={`${name} · ${t(CALLS[moment.kind])}`} />;
}

function MahjongRiver({tiles, last, face}: {tiles: number[]; last?: number; face?: number}) {
  const lane = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = lane.current;
    if (node) node.scrollLeft = node.scrollWidth;
  },[tiles.length]);
  return <div className="mahjong-discarded" tabIndex={0} ref={lane}>{tiles.map(tile =>
    <MahjongTile key={tile} tile={tile} highlighted={tile === last} matching={Math.floor(tile/4) === face} />)}</div>;
}

function MahjongCenter({board, table, face}: {board: MahjongBoard; table: FourPlayerTable; face?: number}) {
  const {t} = useI18n();
  return <div className="mahjong-board">
    {table.status === 'playing' && <MahjongMeldMoment key={`${table.code}:${table.round}`} board={board} table={table} />}
    <div className="mahjong-rivers">
      {[2,3,1,0].map(relative => {
        const position = (table.your_seat + relative) % 4;
        return <div key={position} className="mahjong-river" data-latest={position === board.last_discard?.source || undefined}>
          <small>{t(WINDS[(position - board.dealer + 4) % 4])}</small>
          <MahjongRiver tiles={board.rivers[position]} last={board.last_discard?.tile} face={face} />
          {!!board.melds[position].length && <div className="mahjong-melds">{board.melds[position].map((meld,index) => <span key={index} aria-label={t(CALLS[meld.kind])}>
            {meld.tiles.map((tile, slot) => <MahjongTile key={slot} tile={tile} matching={tile !== null && Math.floor(tile/4) === face} />)}
          </span>)}</div>}
        </div>;
      })}
    </div>
  </div>;
}

function MahjongFinish({board, table}: {board: MahjongBoard; table: FourPlayerTable}) {
  const {t} = useI18n();
  const win = board.win;
  const name = (position: number) => table.seats.find(seat => seat.position === position)?.member.name ?? '';
  if (!win) {
    return board.last_discard ? <div className="mahjong-winning">
      <small>{t('game.finalPlay', {name:name(board.last_discard.source)})}</small>
      <MahjongTile tile={board.last_discard.tile} highlighted />
    </div> : null;
  }
  return <div className="mahjong-winning game-played-hand">
    <small>{win.source === null ? t('game.mahjongSelfDraw', {name:name(win.position)})
      : t('game.mahjongWinningFrom', {name:name(win.position), source:name(win.source)})}</small>
    <div className="mahjong-winning-tiles" role="group" aria-label={t('game.mahjongWinningHand')}>
      {board.melds[win.position].map((meld,index) => <span className="mahjong-winning-meld" key={index}>
        {meld.tiles.map((tile,slot) => <MahjongTile key={slot} tile={tile} />)}
      </span>)}
      {win.hand.filter(tile => tile !== win.tile).map(tile => <MahjongTile key={tile} tile={tile} />)}
      <MahjongTile tile={win.tile} drawn highlighted />
    </div>
    {win.birds && <div className="mahjong-birds">
      <span>{t('tabletop.birdHits', {value:win.hits?.length ?? 0})}</span>
      {win.birds.map(tile => <MahjongTile key={tile} tile={tile} highlighted={win.hits?.includes(tile)} />)}
      {win.reds === 0 && <b>{t('tabletop.noRed')}</b>}
      {win.reds === 4 && <b>{t('tabletop.fourRed')}</b>}
      <span>{t('tabletop.winPoints', {value:3 * (win.unit ?? 1)})}</span>
      {Boolean(win.kongs?.[table.your_seat]) && table.seats.find(s => s.position === table.your_seat)?.score != null &&
        <span>{t('tabletop.myKongs', {value:win.kongs?.[table.your_seat]})}</span>}
    </div>}
  </div>;
}

function MahjongChoiceButton({choice, disabled, onClick}: {choice: MahjongChoice; disabled: boolean; onClick: () => void}) {
  const {t} = useI18n();
  const faces = choice.kind === 'chi' ? choice.faces ?? [] : choice.face === undefined ? [] : [choice.face];
  return <button className={choice.kind === 'hu' ? 'landlord-primary' : 'landlord-secondary'} type="button" disabled={disabled} onClick={onClick}>
    {t(CALLS[choice.kind])}{faces.map((face,index) => <MahjongTile key={index} tile={face * 4} />)}
  </button>;
}

export function FourPlayerActivity({activity, game, exitHandler, onMinimize, headerTarget, onExitRoom}: GameRoomHeaderTarget & {
  activity: ActivityCampaignDTO; game: FourPlayerGame; exitHandler: GameExitHandler; onMinimize: () => void;
}) {
  const {t, language} = useI18n();
  const {search} = useLocation();
  const invitation = new URLSearchParams(search).get(TABLE_ROOM_PARAM);
  const canPlay = activity.active && activity.verified;
  const {lobby, table:rawTable, failed, busy, seconds, closeExpired, move, perform, retry} = useFourPlayerRoom(activity.key, canPlay, invitation);
  const table = useBotNames(rawTable);
  const quickVoice = useGameQuickVoice(activity.key, table?.code, table?.quick_voice);
  const [selected, setSelected] = useState<number[]>([]);
  const [showRivers, setShowRivers] = useState(false);
  const [panel, setPanel] = useState<'rules' | 'share' | 'ranking' | null>(null);
  const board = table?.board;
  const meld = board && 'melds' in board ? board : null;
  const relay = board && 'tracks' in board ? board : null;
  const poker = board && 'community' in board ? board : null;
  const cards = board && 'last' in board ? board : null;
  const self = table?.seats.find(seat => seat.position === table.your_seat);
  const state = table?.status;
  const playing = state === 'playing';
  const hint = useHoldemHint(playing ? poker : null,poker ? self?.member.user_id : undefined,table?.your_seat);
  const myTurn = Boolean(board && board.turn === table?.your_seat);
  const canAct = playing && !busy && !self?.trustee && seconds > 0;
  const cardGame = table?.mode === 'firefight' ? 'firefight' : 'classic';
  const selectedCards = cards ? selected.filter(id => cards.hand.includes(id)) : [];
  const competing = playing && !(poker && table && poker.eliminated.includes(table.your_seat));
  const exit = useGameExit(Boolean(table && state !== 'abandoned'),competing,exitHandler,async () => Boolean(await move({action:'leave'})));
  const capacity = game === 'relay' || game === 'holdem' ? 6 : 4;
  const canShare = table && (state === 'waiting' || state === 'finished') && table.seats.length < capacity;
  const opponents = capacity === 6 && table ? (playing ? table.seats.map(s => s.position) : [0,1,2,3,4,5])
    .filter(position => position !== table.your_seat)
    .sort((a,b) => (a - table.your_seat + capacity) % capacity - (b - table.your_seat + capacity) % capacity) : [];
  const title = language.startsWith('zh') ? activity.title : activity.title_en || activity.title;
  const hand = cards ? [...cards.hand].sort((a,b) => playingCardRank(b) - playingCardRank(a)) : meld?.hand ?? [];
  const latest = meld?.pending ?? meld?.last_discard;
  const focusFace = meld && selected.length ? Math.floor(selected[0]/4) : undefined;
  const waits = useMemo(() => {
    if (!meld || !playing || meld.pending || !table) return;
    if (table.mode === 'hongzhong') {
      return new Map(Object.entries(meld.waits ?? {}).map(([discard, faces]) => [Number(discard), faces]));
    }
    const publicTiles = meld.melds.flatMap(row => row.flatMap(group => group.tiles));
    return mahjongWaits(meld.hand, meld.melds[table.your_seat].length, [...meld.rivers.flat(),...publicTiles]);
  },[meld, playing, table?.your_seat, table?.mode]);
  const winningFaces = waits?.get(focusFace ?? -1);
  const outcome = poker?.champion != null
    ? t('holdem.champion', {name:table?.seats.find(s => s.position === poker.champion && s.score != null)?.member.name ?? t('holdem.left')})
    : poker ? t(poker.outcome === 'showdown' ? 'holdem.showdown' : 'holdem.uncontested')
    : board?.outcome && OUTCOMES[board.outcome] ? t(OUTCOMES[board.outcome]) : t('landlord.loss');
  const won = Boolean(table && self?.score != null && board?.winners.includes(table.your_seat));
  const tied = board?.outcome === 'draw' || board?.outcome === 'even' || Boolean(poker && poker.champion == null && won && self?.score === 0);
  const neutralResult = tied || self?.score == null || (!won && self.score === 0 && poker?.champion == null);
  const myClock = playing && !self?.trustee && (myTurn || Boolean(meld?.pending?.choices?.length));
  const roomSound = useGameTableSound(game,{
    inRoom:Boolean(table && state !== 'abandoned'), round:table && table.round > 0 ? `${table.code}:${table.round}` : undefined,
    turn:myClock ? String(table?.deadline) : undefined, seconds:myClock ? seconds : undefined,
    move:poker?.moves ? `holdem:${poker.moves}` : relay?.moves ? `relay:${relay.moves}` : meld?.last_discard ? `tile:${meld.last_discard.tile}`
      : cards?.last.length ? `${cards.last_player}:${cards.last.join(',')}` : undefined,
    result:state === 'finished' ? board?.winners.includes(table!.your_seat) ? 'win' : 'finish' : undefined,
    reaction:quickVoice.lastReactionId,
  });

  useEffect(() => {setSelected([]);}, [table?.code, table?.round, relay?.moves, meld?.turn, meld?.pending?.decision]);
  useEffect(() => {setShowRivers(false);}, [table?.code, table?.round]);
  useEffect(() => {if (!canShare && panel === 'share') setPanel(null);}, [canShare, panel]);

  async function send(moveToSend: GameMove) {
    if (await move(moveToSend) && ['relay_play','relay_draw','play','discard','claim','mahjong_action','pass'].includes(moveToSend.action)) setSelected([]);
  }

  return <section className={`four-player game-${game}`} data-game-room={table && state !== 'abandoned' ? '' : undefined}>
    {!table ? <TableLobby activity={activity} game={game} title={title} lobby={lobby} busy={busy} failed={failed}
      retry={retry} create={() => void perform({action:'create'})} join={code => void perform({action:'join',code})}
      rules={() => setPanel('rules')} ranking={() => setPanel('ranking')} /> : <RoomSeats table={table} busy={busy}
      send={send}>
      <div className={`four-player-room is-${state}`}>
      <header className="game-table-hud">
        <div className="game-table-meta"><strong>{t(MODE_NAMES[table.mode])}</strong>
          {table.seats.some(s => s.member.bot) ? <PracticeLabel /> :
            table.round > 0 && <small>{t('landlord.round', {count:table.round})}</small>}
        </div>
        {((cards && cards.opening !== null) || meld) && <div className="game-table-opening">
          {cards && cards.opening !== null && <><small>{t('tabletop.opening')}</small>
            <div className="game-table-opening-cards"><PlayingCard id={cards.opening} /></div>
          </>}
          {meld && <span>{icon('splitscreen')}{t('tabletop.wall', {count:meld.wall_count})}</span>}
        </div>}
        <div className="game-table-meta-actions">
          <button className="landlord-text-button" type="button" onClick={() => setPanel('rules')} aria-label={t('landlord.rules')} title={t('landlord.rules')}>{icon('menu_book')}</button>
          <button className="landlord-text-button" type="button" onClick={() => setPanel('ranking')}
            aria-label={t('landlord.ranking')} title={t('landlord.ranking')}>{icon('emoji_events')}</button>
          <GameTableTools game={game} active={state !== 'abandoned'} cue={seconds && myClock
            ? meld?.pending ? 'claim' : meld ? 'discard' : cards?.must_pass ? 'blocked' : 'play' : null}
            token={table.deadline ?? undefined} roomSound={roomSound} quickVoice={quickVoice} />
        </div>
      </header>
      <div className="four-player-arena">
        {capacity === 6 ? <>
          {opponents.length >= 2 && <>
            <TableSeat table={table} game={game} side="right" position={opponents[0]} seconds={seconds} quickVoice={quickVoice} />
            <TableSeat table={table} game={game} side="left" position={opponents[opponents.length - 1]} seconds={seconds} quickVoice={quickVoice} />
          </>}
          <div className="relay-north">
            {(opponents.length === 1 ? opponents : opponents.slice(1,-1)).map(position =>
              <TableSeat key={position} table={table} game={game} side="north" position={position} seconds={seconds} quickVoice={quickVoice} />)}
          </div>
        </> : (['right','north','left'] as const).map((side,index) => <TableSeat key={side} table={table} game={game} side={side} seconds={seconds} quickVoice={quickVoice}
          position={(table.your_seat + index + 1) % 4} />)}
        <div className="four-player-center">
          {state === 'waiting' ? <TableGathering total={capacity} minimum={capacity === 6 ? 2 : 4} count={table.seats.length} ready={table.seats.filter(s => s.ready).length}
            onInvite={() => setPanel('share')} />
            : state === 'abandoned' ? <div className="four-player-announcement"><strong>{t('landlord.abandoned')}</strong></div>
            : state === 'finished' ? <>
              <GameRoundResult key={table.round} result={neutralResult ? 'draw' : won ? 'win' : 'loss'}
                title={tied ? outcome : t(neutralResult ? 'landlord.prepareNext' : won ? 'landlord.win' : 'game.roundLost')}
                detail={table.practice ? t('game.botPractice') : tied ? undefined : outcome}>
                {meld?.win && <GameMomentBadge art="hu" label={t('tabletop.hu')} />}
              </GameRoundResult>
              {meld && (showRivers ? <MahjongCenter board={meld} table={table} /> : <MahjongFinish board={meld} table={table} />)}
              {meld && <button type="button" className="landlord-text-button mahjong-result-view" aria-pressed={showRivers}
                onClick={() => setShowRivers(value => !value)}>{t(showRivers ? meld.win ? 'game.mahjongWinningHand' : 'game.roundSummary' : 'game.mahjongViewRivers')}</button>}
              {cards && <ShuangkouCenter board={cards} table={table} finished />}
              {relay && <RelayTracks board={relay} table={table} />}
              {poker && <HoldemCenter board={poker} table={table} />}
            </>
            : <><div className="table-turn" data-mine={myClock || undefined}>
                <GameSeatClock seconds={myClock ? seconds : null} />
                <strong role="status">{poker && poker.turn == null ? t('holdem.next', {count:seconds})
                  : t(cards?.must_pass ? 'game.mustPass' : meld?.pending ? meld.pending.choices?.length ? 'game.mahjongYourCall'
                    : table.mode === 'hongzhong' ? 'tabletop.redCall' : 'tabletop.waitingCall' : myTurn ? 'landlord.yourPlay' : 'landlord.otherPlay',
                {name:table.seats.find(seat => seat.position === board?.turn)?.member.name ?? ''})}</strong>
                {latest && <span className="mahjong-latest" key={latest.tile}>
                  {t(meld?.pending?.kind === 'added_kong' ? 'tabletop.addedKong' : 'tabletop.lastDiscard')}
                  <MahjongTile tile={latest.tile} />
                </span>}
              </div>
              {cards && myClock && !cards.last.length && <LeadChoices game={cardGame} hand={cards.hand}
                suggested={cards.suggested} selected={selectedCards} onSelect={setSelected} disabled={!canAct} />}
              {relay && <RelayTracks board={relay} table={table} selected={selected[0]} onCall={canAct ? send : undefined} onPlay={canAct && myTurn ? send : undefined} />}
              {poker && <HoldemCenter board={poker} table={table} best={hint.best} />}
              {meld ? <MahjongCenter board={meld} table={table} face={focusFace} /> : cards && <ShuangkouCenter board={cards} table={table} />}
            </>}
        </div>
      </div>
      <div className="four-player-controls">
        {playing ? <>
          {poker && <HoldemHand board={poker} seat={table.your_seat} net={self?.score ?? 0} hint={hint} />}
          {relay && <RelayHand board={relay} selected={selected[0]} enabled={canAct && myTurn}
            onSelect={card => setSelected(selected[0] === card ? [] : [card])} />}
          {meld ? <div className="mahjong-hand" role="group" aria-label={t('landlord.yourHand')}>
            {hand.map(tile => <MahjongTile key={tile} tile={tile} selected={selected.includes(tile)} drawn={tile === meld.drawn}
              ready={waits?.has(Math.floor(tile/4))} matching={Math.floor(tile/4) === focusFace}
              disabled={!myTurn || !canAct || Boolean(meld.pending)} onClick={() => {
                if (selected[0] === tile) void send({action:'discard', tile});
                else setSelected([tile]);
              }} />)}
          </div> : cards && <SelectableHand key={`${table.code}:${table.round}`} cards={hand}
            selected={selectedCards} disabled={busy || Boolean(self?.trustee)} onSelect={setSelected} />}
          <div className="four-player-actions">
            {poker && myTurn && !self?.trustee && <HoldemActions key={poker.hand_no + ':' + poker.moves} board={poker} enabled={canAct} send={send} />}
            {relay && myTurn && !self?.trustee && <RelayActions key={relay.moves} board={relay} enabled={canAct} selected={selected[0]} onMove={send} />}
            {winningFaces && <div className="mahjong-waits" role="status">
              <b>{t(focusFace == null ? 'club.wait' : 'club.afterDiscard')}</b>
              <span>{winningFaces.map(face => <MahjongTile key={face} tile={face*4} />)}</span>
            </div>}
            {meld?.pending ? meld.pending.choices && <>
              <button type="button" className="landlord-secondary" disabled={!canAct}
                onClick={() => send({action:'claim', index:-1, decision:meld.pending!.decision})}>{t('tabletop.skipCall')}</button>
              {meld.pending.choices.map((choice,index) => <MahjongChoiceButton key={index} choice={choice} disabled={!canAct}
                onClick={() => send({action:'claim', index, decision:meld.pending!.decision})} />)}
            </> : meld ? <>
              {meld.own_choices.map((choice,index) => <MahjongChoiceButton key={index} choice={choice} disabled={!canAct || !myTurn}
                onClick={() => send({action:'mahjong_action', index})} />)}
              <button className="landlord-primary" type="button" disabled={!canAct || !myTurn || selected.length !== 1}
                onClick={() => send({action:'discard', tile:selected[0]})}>{t('tabletop.discard')}</button>
            </> : cards && <>
              <CardPlayActions game={cardGame} hand={hand} selected={selectedCards} last={cards.last} suggested={cards.suggested}
                enabled={canAct && myTurn} canPass={cards.can_pass} canSelect={!busy && !self?.trustee} onSelect={setSelected}
                onPass={() => void send({action:'pass'})} onPlay={() => void send({action:'play',cards:selectedCards})} />
            </>}
            {(!poker || poker.turn != null && !poker.eliminated.includes(table.your_seat)) &&
              <button className="landlord-text-button table-trustee" title={t(self?.trustee ? 'landlord.stopTrustee' : 'landlord.trustee')} type="button" disabled={busy} aria-pressed={self?.trustee ?? false}
                onClick={() => send({action:'trustee', value:!self?.trustee})}>{icon('smart_toy')}{t(self?.trustee ? 'landlord.stopTrustee' : 'landlord.trustee')}</button>}
          </div>
        </> : state === 'abandoned' ? <div className="four-player-actions"><button className="landlord-secondary" type="button" onClick={closeExpired}>{t('landlord.backLobby')}</button></div>
          : <div className="four-player-management">
            {game === 'relay' && table.host === table.your_seat && <TableModePicker choices={[['single','relay.single'], ['relay','relay.mode']]} mode={table.mode} disabled={busy}
              onChange={value => send({action:'mode',value})} />}
            {(game === 'shuangkou' || (game === 'mahjong' && table.supported_modes?.includes('hongzhong'))) &&
              table.host === table.your_seat && <TableModePicker choices={game === 'mahjong' ? MAHJONG_MODES : CARD_MODES} mode={table.mode} disabled={busy}
              onChange={value => send({action:'mode',value})} />}
            <div className="four-player-actions">
              {canShare && state === 'finished' && <button className="landlord-secondary" type="button"
                onClick={() => setPanel('share')}>{t('duel.invite')}</button>}
              <button className={self?.ready ? 'landlord-secondary' : 'landlord-primary'} type="button" disabled={busy}
                onClick={() => send({action:'ready',value:!self?.ready})}>{t(self?.ready ? 'landlord.cancelReady' : 'landlord.readyUp')}</button>
              {table.host === table.your_seat && <button className="landlord-primary" type="button" disabled={busy || !table.can_start}
                onClick={() => send({action:'start'})}>{t(state === 'finished' ? 'landlord.startNext' : 'tabletop.start')}</button>}
            </div>
          </div>}
        <GameQuickVoiceButton game={game} voice={quickVoice} />
        {state !== 'abandoned' && <TableSeat table={table} game={game} side="south" seconds={seconds}
          quickVoice={quickVoice} position={table.your_seat} />}
        {failed && <p className="four-player-placeholder" role="status">{t('landlord.reconnecting')}</p>}
      </div>
      <GameReactionFlights room={quickVoice.room} reactions={quickVoice.reactions} players={table.seats.map(seat => seat.member)} />
    </div></RoomSeats>}

    <SettingsDialog open={panel === 'rules'} title={t('landlord.rules')} onClose={() => setPanel(null)}>
      {game === 'holdem' ? <HoldemRules /> : game === 'relay' ? <RelayRules initialMode={table?.mode === 'relay' ? 'relay' : 'single'} />
        : game === 'shuangkou' ? <CardRuleGuide game={cardGame} /> : <MahjongRuleGuide key={table?.mode} hongzhong={table?.mode === 'hongzhong'} />}
    </SettingsDialog>
    <GameLeaderboard activityKey={activity.key} open={panel === 'ranking'} onClose={() => setPanel(null)} />
    {table && state !== 'abandoned' && <GameRoomHeader target={headerTarget} exit={exit} live={competing} busy={busy}
      onExitRoom={onExitRoom} onMinimize={onMinimize}
      room={{activityKey:activity.key, code:table.code, game, title:activity.title,
        titleEn:activity.title_en, status:cardTableStatus(table)}} />}
    {table && canShare && <ChatSharePicker open={panel === 'share'} title={t('landlord.chooseChat')} onClose={() => setPanel(null)}
      sendToChat={(chatId,clientId) => api.sendMessage(chatId, 11, JSON.stringify({kind:'table_room', activity_key:activity.key, room_code:table.code, title}), undefined, clientId)} />}
  </section>;
}

function ShuangkouCenter({board, table, finished = false}: {board: ShuangkouBoard; table: FourPlayerTable; finished?: boolean}) {
  const {t} = useI18n();
  if (!board.last.length) return null;
  const moment = cardMoment(board.last_pattern?.kind);
  return <div key={`${board.last_player}:${board.last.join(',')}`} className="four-player-last game-played-hand">
    <div className="game-play-caption">
      <small>{t(finished ? 'game.finalPlay' : 'landlord.lastPlay', {name:table.seats.find(seat => seat.position === board.last_player)?.member.name ?? ''})}</small>
      {!moment && <PlayType kind={board.last_pattern?.kind} />}
      {moment && <GameMomentBadge art={moment.art} label={`${t(moment.label)}${table.mode === 'firefight' && board.last_pattern?.stars ? ` · ${t('tabletop.stars', {count:board.last_pattern.stars})}` : ''}`} />}
    </div>
    <PlayingCardStack count={board.last.length} compact>{board.last.map((id,index) =>
      <PlayingCard id={id} key={id} resolvedRank={board.last_pattern?.ranks[index]} />)}</PlayingCardStack>
    {board.contributions[table.your_seat] !== 0 && <small>{t('tabletop.contribution', {score:board.contributions[table.your_seat]})}</small>}
  </div>;
}
