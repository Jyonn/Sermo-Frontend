import {useMemo} from 'react';
import {useI18n, type TranslationKey} from '../lib/language';
import {classifyCardPlay, isLegalPlay, leadOptions, nextCardHint, playingCardRank, type CardGame} from '../lib/cardPatterns';

const PATTERNS: Record<string, TranslationKey> = {
  single:'club.single', pair:'game.examplePair', triple:'club.triple', triple_single:'game.exampleTriple',
  triple_pair:'club.triplePair', four_singles:'club.fourSingles', four_pairs:'club.fourPairs',
  plane:'game.examplePlane', plane_singles:'club.wings', plane_pairs:'club.wingPairs',
  straight:'game.exampleStraight', pairs:'game.examplePairs', bomb:'game.momentBomb', rocket:'game.momentRocket',
  chain:'game.momentChainBomb', royal:'game.momentRoyalBomb', three_jokers:'game.momentThreeJokers',
};

export function PlayType({kind}: {kind?: string}) {
  const {t} = useI18n();
  return kind && PATTERNS[kind] ? <span className="table-play-type">{t(PATTERNS[kind])}</span> : null;
}

export function LeadChoices({hand, game, suggested, selected, onSelect, disabled}: {
  hand: number[]; game: CardGame; suggested: number[]; selected: number[];
  onSelect: (ids: number[]) => void; disabled: boolean;
}) {
  const {t} = useI18n();
  const choices = useMemo(() => leadOptions(hand,game,suggested),[hand,game,suggested]);
  return <div className="table-leads" role="group" aria-label={t('landlord.hint')}>
    {choices.map(([kind,ids]) => {
      const active = ids.length === selected.length && ids.every(id => selected.includes(id));
      const ranks = ids.map(playingCardRank).sort((a,b) => a-b);
      const faces = ['3','4','5','6','7','8','9','10','J','Q','K','A','2','★','★★'];
      return <button type="button" key={kind} disabled={disabled} aria-pressed={active}
        onClick={() => onSelect(active ? [] : ids)}>
        <b>{t(PATTERNS[kind])}</b>
        <span>{ranks.length > 6 ? `${faces[ranks[0]]} – ${faces[ranks[ranks.length-1]]}` : ranks.map(r => faces[r]).join(' ')}</span>
      </button>;
    })}
  </div>;
}

export function CardPlayActions({game, hand, last, suggested, selected, enabled, canPass, canSelect, onSelect, onPass, onPlay}: {
  game: CardGame; hand: number[]; last: number[]; suggested: number[]; selected: number[];
  enabled: boolean; canPass: boolean; canSelect: boolean;
  onSelect: (ids:number[]) => void; onPass: () => void; onPlay: () => void;
}) {
  const {t} = useI18n();
  const current = classifyCardPlay(selected,game);
  const valid = isLegalPlay(selected,last,game);
  const feedback = !selected.length ? '' : !current ? t('club.invalid') : enabled && !valid ? t('club.tooLow')
    : t(PATTERNS[current.kind]);
  return <>
    <button type="button" className="landlord-secondary table-reset" disabled={!canSelect || !selected.length}
      aria-label={t('club.clear')} title={t('club.clear')} onClick={() => onSelect([])}>
      <span className="material-symbols-outlined" aria-hidden="true">undo</span>
    </button>
    <button type="button" className="landlord-secondary" disabled={!enabled || !canPass} onClick={onPass}>{t('landlord.pass')}</button>
    <button type="button" className="landlord-secondary" disabled={!enabled || !suggested.length}
      onClick={() => onSelect(nextCardHint(hand,last,game,suggested,selected))}>{t('landlord.hint')}</button>
    <button type="button" className="landlord-primary table-submit" disabled={!enabled || !valid} onClick={onPlay}>
      {t('landlord.play')}{feedback && <small aria-live="polite">{feedback}</small>}
    </button>
  </>;
}
