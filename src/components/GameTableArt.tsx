import type {ReactNode} from 'react';
import type {TranslationKey} from '../lib/language';
import './GameTableArt.css';

export type RoundArt = 'win' | 'loss' | 'draw';
type MomentArt = 'spring' | 'bomb' | 'chain' | 'claim' | 'kong' | 'hu';
type ReactionArt = 'egg' | 'egg-impact' | 'applause' | 'tea';
type TableArt = RoundArt | MomentArt | ReactionArt;

export function GameTableArt({art}: {art: TableArt}) {
  return <span className="game-table-art" data-art={art} aria-hidden="true" />;
}

export function GameRoundResult({result, title, detail, children}: {
  result: RoundArt; title: string; detail?: string; children?: ReactNode;
}) {
  return <div className="game-round-result" data-result={result}>
    <GameTableArt art={result} />
    <div className="game-round-copy" role="status">
      <strong>{title}</strong>
      {detail && <small>{detail}</small>}
    </div>
    {children}
  </div>;
}

export function GameMomentBadge({art, label}: {art: MomentArt; label: string}) {
  return <span className="game-moment-badge" data-moment={art}>
    <GameTableArt art={art} />
    <span>{label}</span>
  </span>;
}

const cardMoments: Partial<Record<string, {art: MomentArt; label: TranslationKey}>> = {
  bomb: {art:'bomb', label:'game.momentBomb'},
  rocket: {art:'chain', label:'game.momentRocket'},
  chain: {art:'chain', label:'game.momentChainBomb'},
  royal: {art:'chain', label:'game.momentRoyalBomb'},
  three_jokers: {art:'chain', label:'game.momentThreeJokers'},
};

export function cardMoment(kind?: string | null) {
  return kind ? cardMoments[kind] : undefined;
}
