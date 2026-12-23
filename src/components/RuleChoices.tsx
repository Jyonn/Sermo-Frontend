import {useI18n, type TranslationKey} from '../lib/language';
import './TableRuleGuides.css';

export function Choices({labels, current, change, label = 'landlord.rules'}: {
  label?: TranslationKey; labels: readonly TranslationKey[]; current: number; change: (index: number) => void;
}) {
  const {t} = useI18n();
  return <div className="rule-choices" role="group" aria-label={t(label)}>
    {labels.map((key, i) => <button type="button" key={key} aria-pressed={current === i}
      onClick={() => change(i)}>{t(key)}</button>)}
  </div>;
}
