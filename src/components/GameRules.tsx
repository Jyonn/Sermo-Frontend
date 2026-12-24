import {useState} from 'react';
import {useI18n, type TranslationKey} from '../lib/language';
import {isLegalPlay, type CardGame} from '../lib/cardPatterns';
import {birdExample, exactPositions, farmerScores, mahjongExampleScores, partnerPoints,
  redWaitingHand, replyExamples, secretExample, waitingHand} from '../lib/tableRuleExamples';
import {Choices} from './RuleChoices';
import {mahjongWaits} from '../lib/mahjongWaits';
import {PlayingCard} from './PlayingCards';
import {MahjongTile} from './MahjongTile';

const RANKS = [0,4,8,12,16,20,24,28,32,36,40,44,48,52,53];
const CARD_EXAMPLES: Array<{label: TranslationKey; cards: number[]; games?: CardGame[]}> = [
  {label:'game.examplePair',cards:[12,13]},
  {label:'game.exampleStraight',cards:[4,8,12,16,20]},
  {label:'game.examplePairs',cards:[4,5,8,9,12,13]},
  {label:'game.exampleTriple',cards:[8,9,10,16],games:['landlord']},
  {label:'game.examplePlane',cards:[0,1,2,4,5,6],games:['landlord']},
  {label:'game.exampleBomb',cards:[16,17,18,19]},
  {label:'game.exampleRocket',cards:[52,53],games:['landlord']},
  {label:'game.exampleWild',cards:[16,17,18,19,53],games:['firefight']},
  {label:'game.exampleChain',cards:[0,1,2,3,4,5,6,7,8,9,10,11],games:['firefight']},
  {label:'game.exampleRoyal',cards:[52,53,106,107],games:['classic','firefight']},
];

function CardPractice({mode}: {mode: CardGame}) {
  const {t} = useI18n();
  const [selected, pick] = useState<number>();
  const {lead,replies,tips} = replyExamples[mode === 'landlord' ? 'landlord' : 'shuangkou'];
  const allowed = selected == null ? undefined : isLegalPlay([...replies[selected]], [...lead], mode);
  const tip = selected == null ? 'guide.reply' : mode === 'classic' && selected === 2 ? 'guide.noWild' : tips[selected];
  return <>
    <div className="rule-felt rule-practice">
      <div className="rule-row">{lead.map(id => <PlayingCard key={id} id={id}/>)}</div>
      <div className="rule-tip" role="status" data-match={allowed}>
        {allowed != null && <strong>{allowed ? '✓ ' : '× '}</strong>}{t(tip)}
      </div>
      <div className="rule-replies">{replies.map((cards,i) =>
        <button key={i} type="button" aria-pressed={selected === i} onClick={() => pick(i)} className="rule-row">
          {cards.map(id => <PlayingCard key={id} id={id} resolvedRank={id === 53 && mode === 'firefight' ? 4 : undefined}/>)}
        </button>)}</div>
    </div>
    {mode === 'landlord' ? <>
      <h3>{t('guide.start')}</h3>
      <p>{t('landlord.ruleBid')}</p><p>{t('landlord.rulePlay')}</p>
    </> : <>
      <p>{t('tabletop.ruleTeams')}</p>
      <p>{t(mode === 'classic' ? 'tabletop.ruleClassic' : 'tabletop.ruleFirefight')}</p>
    </>}
  </>;
}

function LandlordSettlement() {
  const {t} = useI18n();
  const [double, setDouble] = useState([false,true,false]);
  const names = [t('landlord.landlord'),t('landlord.farmer')+' A',t('landlord.farmer')+' B'];
  const points = farmerScores(double[0],double[1],double[2]);
  return <>
    <h3>{t('guide.base')}</h3>
    <div className="rule-felt">
      <div className="rule-switches">
        {[names[0]+' ×2', names[1]+' ×2',t('landlord.spring')].map((label,i) =>
          <button key={label} type="button" aria-pressed={double[i]} onClick={() =>
            setDouble(double.map((on,j) => j === i ? !on : on))}>{label}</button>)}
      </div>
      <div className="rule-bet" aria-live="polite">{names.map((name,i) => <span key={name}>
        <small>{name}</small><strong>{i === 0 ? '+' : ''}{points[i]}</strong>
      </span>)}</div>
    </div>
    <p>{t('landlord.ruleDouble')}</p><p>{t('guide.spring')}</p>
    <p>{t('landlord.ruleResult')}</p><p>{t('landlord.ruleNoShuffle')}</p>
  </>;
}

function PartnerSettlement({mode}: {mode: 'classic' | 'firefight'}) {
  const {t} = useI18n();
  const [place, setPlace] = useState(0);
  const outcomes = ['tabletop.double','tabletop.single','tabletop.even'] as const;
  return <>
    <h3>{t('guide.partner')}</h3>
    <div className="rule-felt">
      <Choices labels={outcomes} current={place} change={setPlace}/>
      <div className="rule-order">{[0,1,2,3].map(i =>
        <span key={i} data-team={i === 0 || i === place+1 ? 'A' : 'B'}>
          <small>#{i+1}</small><b>{i === 0 || i === place+1 ? 'A' : 'B'}</b>
        </span>)}</div>
      <strong className="rule-tip" role="status">{t('guide.teamScore',{count:partnerPoints[mode][place]})}</strong>
    </div>
    <p>{t('tabletop.ruleTeams')}</p>
    <p>{t(mode === 'classic' ? 'tabletop.ruleClassic' : 'tabletop.ruleFirefight')}</p>
  </>;
}

export function CardRuleGuide({game}: {game: CardGame}) {
  const {t} = useI18n();
  const [mode,setMode] = useState(game);
  const [page,setPage] = useState(0);
  return <div className="game-rule-guide rule-book">
    <Choices labels={['guide.play','game.cardExamples','guide.settle']} current={page} change={setPage}/>
    {game !== 'landlord' && <Choices labels={['tabletop.classicShuangkou','tabletop.firefight']}
      current={mode === 'classic' ? 0 : 1} change={i => setMode(i ? 'firefight' : 'classic')}/>}
    {page === 0 ? <CardPractice mode={mode}/> : page === 2
      ? mode === 'landlord' ? <LandlordSettlement/> : <PartnerSettlement mode={mode}/> : <>
      <h3>{t('game.rankOrder')}</h3>
      <div className="game-card-ranks" aria-label={t('game.rankOrder')} role="group">
        {RANKS.map(id => <PlayingCard key={id} id={id} />)}
      </div>
      <div className="game-rule-examples">
        {CARD_EXAMPLES.filter(entry => !entry.games || entry.games.includes(mode)).map(({label,cards}) => <div key={label}>
          <b>{t(label)}</b><div>{cards.map(id => <PlayingCard key={id} id={id} />)}</div>
        </div>)}
      </div>
      <p>{t('game.handGesture')}</p>
    </>}
  </div>;
}

const TILE_EXAMPLES: Array<[TranslationKey,number[]]> = [
  ['game.exampleChi',[36,40,44]], ['game.examplePong',[124,125,126]],
  ['game.exampleKong',[72,73,74,75]], ['game.exampleEye',[128,129]],
];

const RED_EXAMPLES: typeof TILE_EXAMPLES = [
  ['tabletop.redRun',[84,88,124]], ['game.examplePong',[60,61,62]],
  ['game.exampleKong',[72,73,74,75]], ['game.exampleEye',[32,124]],
];

function WaitingTiles({red}: {red: boolean}) {
  const {t} = useI18n();
  const [picked, choose] = useState<number>();
  const {sets,run,options} = red ? redWaitingHand : waitingHand;
  const winningFaces = mahjongWaits([...sets.flat(), ...run],0,[]).get(-1) ?? [];
  const result = picked === undefined ? run : [...run,picked].sort((a,b) => a-b);
  const win = picked === undefined ? undefined : (red && picked === 124) || winningFaces.includes(Math.floor(picked/4));
  return <>
    <div className="rule-felt rule-wait">
      <div className="rule-sets">{sets.map(tiles => <div key={tiles[0]}>
        {tiles.map(tile => <MahjongTile key={tile} tile={tile}/>)}
      </div>)}</div>
      <div className="rule-row">
        {result.map(tile => <MahjongTile key={tile} tile={tile} highlighted={tile === picked}/>)}
        {picked == null && <b>?</b>}
      </div>
      <div className="rule-tip" role="status" data-match={win}>
        {win != null && (win ? '✓ ' : '× ')}{t(picked == null ? 'guide.wait' : !win ? 'guide.miss' : red ? 'tabletop.redTip' : 'guide.run')}
      </div>
      <div className="rule-row">{options.map(tile => <MahjongTile key={tile} tile={tile}
        selected={tile === picked} onClick={() => choose(tile === picked ? undefined : tile)}/>)}</div>
    </div>
    <p>{t('game.meldExample')}</p>
    <p>{t(red ? 'tabletop.redHu' : 'tabletop.ruleHu')}</p>
  </>;
}

function MahjongSettlement({red}: {red: boolean}) {
  const {t} = useI18n();
  const [method, setMethod] = useState(0);
  const [clean, setClean] = useState(0);
  const scores = mahjongExampleScores(red, clean === 1, method === 1);
  return <>
    <div className="rule-felt">
      <Choices labels={['guide.self',red ? 'tabletop.robKong' : 'guide.discard']} current={method} change={setMethod}/>
      {red && <>
        <div className="rule-row">
          {birdExample.tiles.map(tile => <MahjongTile key={tile} tile={tile} highlighted={birdExample.hits.includes(tile)} />)}
          <b>{t('tabletop.birdHits', {value:birdExample.hits.length})}</b>
        </div>
        <Choices labels={['tabletop.withRed','tabletop.noRed']} current={clean} change={setClean}/>
      </>}
      <div className="rule-bet" aria-live="polite">{scores.map((value,i) =>
        <span key={i}><small>{'ABCD'[i]}</small><strong>{value > 0 ? '+' : ''}{value}</strong></span>)}</div>
    </div>
    <p>{t(red ? 'tabletop.redPoints' : 'tabletop.ruleMahjongPoints')}</p>
    {red && <p>{t('tabletop.redKongs')}</p>}
  </>;
}

export function MahjongRuleGuide({hongzhong = false}: {hongzhong?: boolean}) {
  const {t} = useI18n();
  const [page,setPage] = useState(0);
  const [red,setRed] = useState(hongzhong);
  return <div className="game-rule-guide rule-book">
    <Choices labels={['tabletop.standard','tabletop.hongzhong']} current={red ? 1 : 0} change={i => setRed(i === 1)}/>
    <Choices labels={['guide.listen','game.tileExamples','guide.settle']} current={page} change={setPage}/>
    {page === 0 ? <WaitingTiles key={String(red)} red={red}/> : page === 2 ? <MahjongSettlement red={red}/> : <>
      <p>{t(red ? 'tabletop.redTiles' : 'tabletop.ruleTiles')}</p>
      <h3>{t('game.tileFamilies')}</h3>
      <div className="game-tile-families">{[[0,4,8],[36,40,44],[72,76,80],red ? [124,125,126,127] : [108,112,116,120,124,128,132]].map(tiles => <div key={tiles[0]}>
        {tiles.map(tile => <MahjongTile key={tile} tile={tile} />)}
      </div>)}</div>
      <div className="game-rule-examples">
        {(red ? RED_EXAMPLES : TILE_EXAMPLES).map(([label,tiles]) => <div key={label}>
          <b>{t(label)}</b><div>{tiles.map(tile => <MahjongTile key={tile} tile={tile} />)}</div>
        </div>)}
      </div>
      <p>{t(red ? 'tabletop.redCalls' : 'tabletop.ruleCalls')}</p>
    </>}
  </div>;
}

function PracticeDigits() {
  const {t} = useI18n();
  const [guess, setGuess] = useState('0527');
  const [position, setPosition] = useState(1);
  const [hidden, hide] = useState(false);
  const matches = exactPositions(guess);
  return <>
    <div className="rule-felt rule-numbers">
      <div className="rule-digits">
        <b>{t('game.duelSecret')}</b>
        {Array.from(secretExample,(digit,i) => <span key={i} data-match={!hidden && matches[i]}>{hidden ? '?' : digit}</span>)}
        <b>{t('game.duelGuess')}</b>
        {Array.from(guess,(digit,i) => <button key={i} type="button" aria-pressed={i === position}
          data-match={!hidden && matches[i]} onClick={() => setPosition(i)}>{digit}</button>)}
      </div>
      <div className="rule-feedback">
        <strong role="status">{t('duel.exactFeedback',{count:matches.filter(Boolean).length})}</strong>
        <button type="button" onClick={() => hide(!hidden)}>{t(hidden ? 'guide.show' : 'guide.hide')}</button>
      </div>
      <div className="rule-tip">{t('guide.change')}</div>
      <div className="rule-pad" role="group" aria-label={t('duel.keypad')}>
        {Array.from('1234567890',digit => <button type="button" key={digit} onClick={() => {
          setGuess(guess.slice(0,position)+digit+guess.slice(position+1));
          setPosition((position+1)%4);
        }}>{digit}</button>)}
      </div>
    </div>
    <p>{t('game.duelFeedback')}</p>
    <p>{t('duel.rule2')}</p><p>{t('duel.rule3')}</p>
  </>;
}

export function DuelRuleGuide() {
  const {t} = useI18n();
  const [page,setPage] = useState(0);
  return <div className="game-rule-guide rule-book">
    <Choices labels={['guide.guess','guide.match']} current={page} change={setPage}/>
    {page === 0 ? <PracticeDigits/> : <>
      <p>{t('duel.rule1')}</p>
      <div className="rule-bet">{[10,20,50].map((stake,i) => <span key={stake}>
        <small>LV {[1,8,14][i]}+</small><strong>{stake}</strong>
      </span>)}</div>
      <p>{t('duel.rule4')}</p><p>{t('duel.rule5')}</p><p>{t('duel.rule6')}</p>
    </>}
  </div>;
}
