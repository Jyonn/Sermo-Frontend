import {useState} from 'react';
import type {FourPlayerTable, GameMove, HoldemBoard} from '../lib/tabletop';
import {useI18n} from '../lib/language';
import {PlayingCard} from './PlayingCards';
import {SettingsDialog} from './SettingsDialog';
import './HoldemTable.css';

const streets = ['holdem.pre','holdem.flop','holdem.turn','holdem.river'] as const;
const levels = ['holdem.high','holdem.pair','holdem.two','holdem.three','holdem.straight',
  'holdem.flush','holdem.full','holdem.quads','holdem.straightFlush'] as const;
const actions = {fold:'holdem.fold',call:'holdem.call',check:'holdem.check',raise:'holdem.raise'} as const;

export function HoldemRules() {
  const {t} = useI18n();
  return <ol className="landlord-rules">
    <li>{t('holdem.rulesDeal')}</li><li>{t('holdem.rulesBet')}</li>
    <li>{t('holdem.rulesShow')}</li><li>{levels.map(k => t(k)).reverse().join(' › ')}</li>
  </ol>;
}

export function HoldemCenter({board:b,table}: {board:HoldemBoard;table:FourPlayerTable}) {
  const {t} = useI18n();
  const [history,setHistory] = useState(false);
  const name = (seat:number) => table.seats.find(s => s.position === seat && (b.turn != null || s.score != null))?.member.name ?? t('holdem.left');
  const last = b.log[b.log.length - 1];
  const winner = b.showdown.find(row => b.winners.includes(row.seat));
  const describe = (row:HoldemBoard['log'][number]) => [
    name(row.seat), t(row.all_in ? 'holdem.all' : actions[row.action]), row.amount ? row.total : '',
  ].join(' ');
  return <>
    <button className="holdem-center" type="button" onClick={() => setHistory(true)} title={t('holdem.history')}>
      <span className="holdem-pot"><span>{t(streets[b.street])}</span><i />{t('holdem.pot')} {b.pot}
        <span className="material-symbols-outlined" aria-label={t('holdem.history')}>history</span></span>
      <span className="holdem-board">{Array.from({length:5},(_,i) => b.community[i] == null
        ? <i key={i}>♠</i> : <PlayingCard key={i} id={b.community[i]} />)}</span>
      <span className="holdem-last" aria-live="polite">{b.turn == null
        ? b.winners.map(name).join(' / ') + ' · ' + t(winner ? levels[winner.level] : 'holdem.uncontested')
        : last ? describe(last) : t('holdem.blinds')}</span>
    </button>
    <SettingsDialog open={history} title={t('holdem.history')} onClose={() => setHistory(false)}>
      <div className="holdem-history">
        {!!b.hand.length && <div><strong>{t('landlord.yourHand')}</strong>{b.hand.map(c => <PlayingCard key={c} id={c}/>)}</div>}
        {b.showdown.map(row => <section key={row.seat}>
          <div><strong>{b.winners.includes(row.seat) && '★ '}{name(row.seat)} · {t(levels[row.level])}</strong>
            {row.cards.map(c => <PlayingCard key={c} id={c}/>)}</div>
          <div>{row.five.map(c => <PlayingCard key={c} id={c}/>)}</div>
        </section>)}
        <small>{t('holdem.blinds')} · {name(b.small)} / {name(b.big)}</small>
        {b.log.map((row,i) => <p key={i}><small>{t(streets[row.street])}</small> {describe(row)}</p>)}
      </div>
    </SettingsDialog>
  </>;
}

export function HoldemHand({board:b,seat}: {board:HoldemBoard;seat:number}) {
  const {t} = useI18n();
  return <div className="holdem-hand">
    <span>{t('holdem.stack')}<b>{b.stack - b.paid[seat]}</b></span>
    {b.hand.map(id => <PlayingCard key={id} id={id} />)}
    <span>{t('holdem.bet')}<b>{b.bets[seat]}</b></span>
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
      onClick={() => send({action:call ? 'call' : 'check'})}>{call ? t('holdem.call') + ' ' + call : t('holdem.check')}</button>
    {can_raise && <button className="landlord-secondary" type="button" disabled={!enabled} onClick={() => setAmount(minimum)}>{t('holdem.raise')}</button>}
  </>;
}
