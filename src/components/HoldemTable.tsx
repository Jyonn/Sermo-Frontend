import {useMemo, useState} from 'react';
import type {FourPlayerTable, GameMove, HoldemBoard, HoldemSettlement} from '../lib/tabletop';
import {useI18n} from '../lib/language';
import {PlayingCard} from './PlayingCards';
import {bestVisibleHand, showdownRows} from '../lib/holdemShowdown';
import {SettingsDialog} from './SettingsDialog';
import './HoldemTable.css';

import {holdemHands, streets} from '../lib/tableRuleExamples';

const levels = holdemHands.map(([label]) => label);
const actions = {fold:'holdem.fold',call:'holdem.call',check:'holdem.check',raise:'holdem.raise'} as const;

function BestFive({row}: {row:HoldemSettlement['showdown'][number]}) {
  return <span className="holdem-five">{row.five.map(card =>
    <span key={card} data-hole={row.cards.includes(card) || undefined}><PlayingCard id={card} /></span>)}</span>;
}

export function useHoldemHint(board:HoldemBoard|null,userId?:number,seat?:number) {
  const key = userId == null ? null : `frienden.games.holdem.hint.${userId}`;
  const [choice,setChoice] = useState<{key:string;enabled:boolean}>();
  const enabled = useMemo(() => {
    if (!key) return false;
    if (choice?.key === key) return choice.enabled;
    try { return localStorage.getItem(key) === 'on'; } catch { return false; }
  },[key,choice]);
  const toggle = () => {
    if (!key) return;
    setChoice({key,enabled:!enabled});
    try { localStorage.setItem(key,enabled ? 'off' : 'on'); } catch { /* Play without storage. */ }
  };
  const best = useMemo(() => {
    if (!enabled || board?.turn == null || seat == null || board.folded.includes(seat) || board.eliminated.includes(seat)) return null;
    return bestVisibleHand(board.hand,board.community);
  },[enabled,board,seat]);
  return {enabled,toggle,best};
}

type Hint = ReturnType<typeof useHoldemHint>;

function TableCard({id,best}: {id:number;best?:Hint['best']}) {
  return <span className="holdem-face" data-best={best?.cards.includes(id)}><PlayingCard id={id} /></span>;
}

export function HoldemCenter({board:b,table,best}: {board:HoldemBoard;table:FourPlayerTable;best?:Hint['best']}) {
  const {t} = useI18n();
  const [history,setHistory] = useState<number|null>(null);
  const previous = history === b.previous?.hand_no;
  const record:HoldemSettlement = previous && b.previous ? b.previous : b;
  const blinds = t('holdem.blinds', {small:b.blind / 2, big:b.blind});
  const potName = (i:number) => i ? t('holdem.sidePot', {count:i}) : t('holdem.mainPot');
  const name = (seat:number) => table.seats.find(s => s.position === seat && (b.turn != null || s.score != null))?.member.name ?? t('holdem.left');
  const last = b.log[b.log.length - 1];
  const main = b.pots[0]?.awards.map(a => a.seat) ?? [];
  const rows = b.turn == null ? showdownRows(b) : [];
  const awards = (wins:number[]) => wins.map(potName).join(' · ');
  const summary = b.pots.length > 1 ? b.pots.map((p,i) => potName(i) + ' ' + p.amount).join(' · ')
    : t('holdem.pot') + ' ' + b.pot;
  const describe = (row:HoldemBoard['log'][number]) => [
    name(row.seat), t(row.all_in ? 'holdem.all' : actions[row.action]), row.amount ? row.total : '',
  ].join(' ');
  return <>
    <button className="holdem-center" data-showdown={rows.length || undefined} type="button" onClick={() => setHistory(b.hand_no)} title={t('holdem.history')}>
      <span className="holdem-pot"><span>#{b.hand_no} · {t(rows.length ? 'holdem.showdown' : streets[b.street])}</span><i />
        <span className="holdem-total">{summary}</span>
        <span className="material-symbols-outlined" aria-label={t('holdem.history')}>history</span></span>
      <span className="holdem-board">{Array.from({length:5},(_,i) => b.community[i] == null
        ? <i key={i}>♠</i> : <TableCard key={i} id={b.community[i]} best={best} />)}</span>
      {rows.length ? <span className="holdem-comparison" aria-live="polite">
        {rows.map(row => <span className="holdem-result" key={row.seat} data-win={row.wins.length > 0 || undefined}>
          <span className="holdem-result-label">
            {!!row.wins.length && <b title={awards(row.wins)} aria-label={awards(row.wins)}>★</b>}
            <strong>{name(row.seat)}</strong><span>{t(levels[row.level])}</span>
          </span>
          <BestFive row={row} />
        </span>)}
      </span> : <span className="holdem-last" aria-live="polite">{b.turn == null
        ? (main.length ? main : b.winners).map(name).join(' / ') + ' · ' + t('holdem.uncontested')
        : last ? describe(last) : blinds}</span>}
    </button>
    <SettingsDialog open={history !== null} title={t(previous ? 'holdem.previous' : 'holdem.history') + ' · #' + record.hand_no} onClose={() => setHistory(null)}>
      <div className="holdem-history">
        {b.previous && <button type="button" className="holdem-history-switch"
          onClick={() => setHistory(previous ? b.hand_no : b.previous!.hand_no)}>
          {previous ? t('holdem.history') : t('holdem.previous')} · #{previous ? b.hand_no : b.previous.hand_no}
        </button>}
        {record.pots.map((pot,i) => <section className="holdem-ledger" key={i}>
          <p><strong>{potName(i)}</strong> <b>{pot.amount}</b></p>
          {pot.awards.length ? pot.awards.map(a => <p key={a.seat}><span>{name(a.seat)}</span><b>+{a.amount}</b></p>)
            : <small>{pot.eligible.map(name).join(' · ')}</small>}
        </section>)}
        {record.refunds.map((amount,i) => amount > 0 && <p key={i}>{t('holdem.refund')} · {name(i)} +{amount}</p>)}
        {!!record.community.length && <div>{record.community.map(c => <PlayingCard key={c} id={c}/>)}</div>}
        {!previous && !!b.hand.length && <div><strong>{t('landlord.yourHand')}</strong>{b.hand.map(c => <PlayingCard key={c} id={c}/>)}</div>}
        {!!record.showdown.length && <small>{t('holdem.bestFive')}</small>}
        {showdownRows(record).map(row => <section key={row.seat}>
          <div><strong>{!!row.wins.length && '★ '}{name(row.seat)} · {t(levels[row.level])}</strong>
            {row.cards.map(c => <PlayingCard key={c} id={c}/>)}</div>
          <BestFive row={row} />
          {!!row.wins.length && <small>{awards(row.wins)}</small>}
        </section>)}
        {!previous && <small>{blinds} · {name(b.small)} / {name(b.big)}</small>}
        {!previous && b.log.map((row,i) => <p key={i}><small>{t(streets[row.street])}</small> {describe(row)}</p>)}
      </div>
    </SettingsDialog>
  </>;
}

export function HoldemHand({board:b,seat,net,hint}: {board:HoldemBoard;seat:number;net:number;hint:Hint}) {
  const {t} = useI18n();
  if (b.eliminated.includes(seat)) return <strong className="holdem-spectating">{t('holdem.spectate')}</strong>;
  return <div className="holdem-hand">
    <span>{t('holdem.stack')}<b>{b.chips[seat]}</b></span>
    {b.hand.map(id => <TableCard key={id} id={id} best={hint.best} />)}
    <span>{t(b.turn == null ? 'holdem.net' : 'holdem.bet')}<b>{b.turn == null ? (net > 0 ? '+' : '') + net : b.bets[seat]}</b></span>
    <button type="button" className="holdem-hint" aria-pressed={hint.enabled} onClick={hint.toggle}
      title={t('holdem.showHand')} aria-label={t('holdem.showHand')} aria-describedby="holdem-hint-value">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M8 19l-2 .5a2 2 0 0 1-2.4-1.6L1.5 6.6a2 2 0 0 1 1.6-2.3l8-1.6a2 2 0 0 1 2.4 1.6"/>
        <rect x="9" y="6" width="12" height="16" rx="2"/><path d="m15 10 3 4-3 4-3-4Z" fill="currentColor" stroke="none"/>
      </svg>
      <span id="holdem-hint-value" aria-live="polite">{t(hint.best ? levels[hint.best.level] : 'holdem.showHand')}</span>
    </button>
  </div>;
}

export function HoldemActions({board,enabled,send}: {board:HoldemBoard; enabled:boolean; send:(move:GameMove)=>void}) {
  const {t} = useI18n();
  const [amount,setAmount] = useState<number|null>(null);
  const legal = board.limits;
  if (!legal) return null;
  const {minimum,maximum,call,can_raise} = legal;
  if (amount != null) return <div className="holdem-raise">
    <button className="landlord-secondary" type="button" onClick={() => setAmount(null)} aria-label={t('common.cancel')}>×</button>
    <input type="range" aria-label={t('holdem.raise')} min={minimum} max={maximum} value={amount}
      onChange={e => setAmount(Number(e.target.value))}/>
    <button className="landlord-secondary" type="button" onClick={() => setAmount(maximum)}>{t('holdem.all')}</button>
    <button className="landlord-primary" type="button" disabled={!enabled}
      onClick={() => send({action:'raise',amount})}>{t(amount === maximum ? 'holdem.all' : 'holdem.raise')} {amount}</button>
  </div>;
  return <>
    <button className="landlord-secondary" type="button" disabled={!enabled} onClick={() => send({action:'fold'})}>{t('holdem.fold')}</button>
    <button className="landlord-primary" type="button" disabled={!enabled}
      onClick={() => send({action:call ? 'call' : 'check'})}>{call ? t(call === board.chips[board.turn!] ? 'holdem.all' : 'holdem.call') + ' ' + call : t('holdem.check')}</button>
    {can_raise && <button className="landlord-secondary" type="button" disabled={!enabled} onClick={() => setAmount(minimum)}>{t('holdem.raise')}</button>}
  </>;
}
