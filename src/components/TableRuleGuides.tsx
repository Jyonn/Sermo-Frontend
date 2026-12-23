import {useState} from 'react';
import {useI18n, type TranslationKey} from '../lib/language';
import {deal, holdemHands, relayExamples, streets} from '../lib/tableRuleExamples';
import {PlayingCard} from './PlayingCards';
import {RelayCard, relayCardLabel} from './RelayTable';
import {Choices} from './RuleChoices';

function DealGuide() {
  const {t} = useI18n();
  const [street, show] = useState(1);
  const tips = ['guide.pre','guide.flop','guide.turn','guide.river'] as const;
  const render = (card: number, i: number) => {
    const visible = i < deal.revealed[street];
    return <span key={card} data-unused={visible && !deal.best[street].includes(card) || undefined}>
      <PlayingCard id={visible ? card : undefined} />
    </span>;
  };
  return <>
    <div className="rule-felt">
      <Choices label="guide.deal" labels={streets} current={street} change={show} />
      <div className="rule-deal" aria-live="polite">
        <div><small>{t('guide.board')}</small><div className="rule-row">{deal.community.map(render)}</div></div>
        <div><small>{t('guide.hole')}</small><div className="rule-row">{deal.hole.map(id => <PlayingCard key={id} id={id}/>)}</div></div>
      </div>
      <div className="rule-tip" role="status">{t(tips[street])}</div>
    </div>
    <p>{t('holdem.rulesDeal')}</p>
    <p>{t('holdem.rulesBet')}</p>
    <div className="rule-bet">{[4, 12, 8].map((value, i) => <span key={value}>
      <small>{t((['holdem.bet','holdem.raise','holdem.call'] as const)[i])}</small>
      <strong>{value}</strong>
    </span>)}</div>
    <p>{t('guide.call')}</p>
    <p>{t('holdem.rulesShow')}</p>
  </>;
}

function PotGuide() {
  const {t} = useI18n();
  const pools = [t('holdem.mainPot'), t('holdem.sidePot',{count:1}), t('holdem.refund')];
  return <>
    <p>{t('guide.pots')}</p>
    <div className="rule-felt">
      {[[40], [40,60], [40,60,40]].map((parts,i) => <div key={i} className="rule-stake">
        <b>{'ABC'[i]}</b>
        <div>{parts.map((count,j) => <span key={j} data-pot={j} style={{width:count/140*100+'%'}}
          aria-label={pools[j] + ' ' + count}>{count}</span>)}</div>
        <strong>{parts.reduce((a,b) => a+b)}</strong>
      </div>)}
    </div>
    <dl className="rule-payout">{pools.map((name,i) => <div key={name}>
      <dt><i data-pot={i}/>{name}</dt><dd>{['A · B · C','B · C','C'][i]}</dd>
      <dd>{['40 × 3 = 120','60 × 2 = 120','40'][i]}</dd>
    </div>)}</dl>
    <p>{t('holdem.rulesPots')}</p>
  </>;
}

export function HoldemRules() {
  const {t} = useI18n();
  const [page, setPage] = useState(0);
  return <div className="game-rule-guide rule-book">
    <Choices labels={['guide.deal','guide.hands','guide.pools']} current={page} change={setPage}/>
    {page === 0 ? <DealGuide /> : page === 2 ? <PotGuide /> : <>
      <p>{t('guide.order')}</p>
      <ol className="rule-ranks">{holdemHands.slice().reverse().map(([label,cards,explanation],i) => <li key={label}>
        <span>{i+1}</span>
        <div><b>{t(label)}</b><small>{t(explanation)}</small></div>
        <div className="rule-row">{cards.map(id => <PlayingCard key={id} id={id}/>)}</div>
      </li>)}</ol>
    </>}
  </div>;
}

function RelayLesson({mode}: {mode:keyof typeof relayExamples}) {
  const {t} = useI18n();
  const [selected, select] = useState<number>();
  const single = mode === 'single';
  const {tracks, choices} = relayExamples[mode];
  const choice = selected == null ? null : choices[selected];
  const moves: Array<[number, TranslationKey]> = [
    [7,single ? 'guide.reverse' : 'relay.reverse'], [65,'guide.skip'],
    [74,single ? 'guide.penalty' : 'guide.drawTwo'], [83,single ? 'relay.choose' : 'guide.prism'],
  ];
  if (single) moves.push([84,'guide.four']);
  return <>
    <div className="rule-felt rule-tracks">
      <div className="rule-row">{tracks.map((card,i) =>
        <span key={card} data-hit={choice?.lanes.some(lane => lane === i) || undefined}
          role="img" aria-label={relayCardLabel(card,single,t)}><RelayCard card={card}/></span>)}</div>
      <div className="rule-tip" role="status" data-match={choice ? !!choice.lanes.length : undefined}>
        {choice && <span aria-hidden="true">{choice.lanes.length ? '✓' : '×'} </span>}
        {t(choice?.hint ?? 'guide.try')}
      </div>
      <div className="rule-row">{choices.map(({card},i) =>
        <button type="button" key={card} aria-pressed={i === selected} aria-label={relayCardLabel(card,single,t)}
          onClick={() => select(i)}><RelayCard card={card} wild={single && card >= 80}/></button>)}</div>
    </div>
    <p>{t('relay.rulesMatch')}</p>
    <ul className="rule-actions">{moves.map(([card, label]) => <li key={card}>
      <span role="img" aria-label={relayCardLabel(card,single,t)}><RelayCard card={card} wild={single && card >= 80}/></span>
      <span>{t(label)}</span>
    </li>)}</ul>
    {single ? <div className="rule-call">
      <div className="rule-row" aria-hidden="true">
        <RelayCard card={2}/><RelayCard card={12}/><span>→</span><RelayCard card={12}/><b>{t('relay.call')}</b>
      </div>
      <p>{t('guide.last')}</p>
    </div> : <p>{t('relay.rulesBridge')}</p>}
    <p>{t(single ? 'guide.draw' : 'relay.rulesDraw')}</p>
    <p>{t('relay.rulesScore')}</p>
  </>;
}

export function RelayRules({initialMode}: {initialMode:keyof typeof relayExamples}) {
  const [mode, setMode] = useState(initialMode);
  return <div className="game-rule-guide rule-book">
    <Choices labels={['relay.single','relay.mode']} current={mode === 'single' ? 0 : 1}
      change={i => setMode(i === 0 ? 'single' : 'relay')}/>
    <RelayLesson key={mode} mode={mode}/>
  </div>;
}
