import {useI18n} from '../lib/language';

const suits = ['tabletop.characters', 'tabletop.dots', 'tabletop.bamboo'] as const;
const honors = ['tabletop.east', 'tabletop.south', 'tabletop.west', 'tabletop.north',
  'tabletop.redDragon', 'tabletop.greenDragon', 'tabletop.whiteDragon'] as const;

export function MahjongTile({tile, selected, drawn, highlighted, disabled, onClick}: {
  tile: number | null; selected?: boolean; drawn?: boolean; highlighted?: boolean; disabled?: boolean; onClick?: () => void;
}) {
  const {t} = useI18n();
  if (tile === null) return <span className="mahjong-tile is-covered" aria-label={t('tabletop.coveredTile')} role="img" />;
  // The atlas follows the server's face order, one row per suit and one for honors.
  const face = Math.floor(tile / 4);
  const honor = honors[face - 27];
  const row = Math.floor(face / 9);
  const column = face % 9;
  const label = honor ? t(honor) : t(suits[row], {count: column + 1});
  const content = <span className="mahjong-face" aria-hidden="true"
    style={{backgroundPosition: `${column * 100 / 8}% ${row * 100 / 3}%`}} />;
  const className = `mahjong-tile${drawn ? ' is-drawn' : ''}${highlighted ? ' is-highlighted' : ''}`;
  return onClick ? <button type="button" className={className} aria-pressed={selected ?? false} aria-label={label} disabled={disabled} onClick={onClick}>{content}</button>
    : <span role="img" className={className} aria-label={label}>{content}</span>;
}
