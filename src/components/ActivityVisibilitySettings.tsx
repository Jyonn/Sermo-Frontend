import {useState} from 'react';
import {useInterfacePreferences} from '../lib/interfacePreferences';
import {useI18n} from '../lib/language';
import {showToast} from '../lib/toast';
import {SettingRow, SettingSwitch} from './SettingRow';

const settings = [
  ['show_game_status', 'presence.showGame', 'sports_esports'],
  ['show_music_status', 'presence.showMusic', 'headphones'],
] as const;

export function ActivityVisibilitySettings({compact = false, disabled = false}: {compact?: boolean; disabled?: boolean}) {
  const {preferences, loaded, save} = useInterfacePreferences();
  const {t} = useI18n();
  const [saving, setSaving] = useState(false);
  const busy = !loaded || disabled || saving;
  return <>{settings.map(([key, labelKey, symbol]) => {
    const label = t(labelKey);
    const icon = <span className="material-symbols-outlined" aria-hidden="true">{symbol}</span>;
    const control = <SettingSwitch label={label} checked={preferences[key] !== false} disabled={busy}
      onChange={async next => {
        setSaving(true);
        try { await save({[key]: next}); }
        catch { showToast(t('patterns.actionFailed'), 'error'); }
        finally { setSaving(false); }
      }}/>;
    return compact ? <div key={key}>{icon}<span>{label}</span>{control}</div>
      : <SettingRow key={key} title={label} trailing={control}/>;
  })}</>;
}
