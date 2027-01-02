import {useEffect,useId,useState} from 'react';
import {usePersonalTheme} from '../lib/personalTheme';
import {useI18n,type TranslationKey} from '../lib/language';
import type {PersonalTheme,ThemeUnlock} from '../lib/personalThemePolicy';
import './PersonalThemeSettings.css';
import {SettingsDialog} from './SettingsDialog';

export const personalThemeLabels:Record<PersonalTheme,TranslationKey>={default:'menu.themeClassic','christmas-2026':'menu.themeChristmas','birthday-botanical':'menu.themeBirthday','liquid-glass':'menu.themeLiquidGlass'};
const icons:Record<PersonalTheme,string>={default:'palette','christmas-2026':'forest','birthday-botanical':'cake','liquid-glass':'water_drop'};
function ThemeSelectionMark({selected}: {selected: boolean}) {
  return <span className="material-symbols-outlined personal-theme-check" aria-hidden="true">
    {selected ? 'check_circle' : 'radio_button_unchecked'}
  </span>;
}

export function PersonalThemeSettings(){
  const {
    scope,theme,unlocks,select,acknowledge,loaded,christmasBackgroundOverride,setChristmasBackgroundOverride,
  }=usePersonalTheme();
  const {t}=useI18n();
  const [christmasScope,setChristmasScope]=useState<string|null>(null);
  const groupName = useId();
  const showChristmas = Boolean(scope && christmasScope===scope && unlocks.some(item=>item.theme==='christmas-2026'));
  const period=unlocks.map(item=>item.token).join('|');
  useEffect(()=>{acknowledge()},[scope,period,loaded]);
  return <>
    <PersonalThemeChoices theme={theme} unlocks={unlocks} select={select}
      onChristmasSettings={()=>{if (scope) setChristmasScope(scope);}}/>
    <SettingsDialog className="personal-theme-dialog personal-theme-details-dialog" open={showChristmas} title={t('menu.christmasMoreSettings')}
      onClose={()=>setChristmasScope(null)}>
      <div className="personal-theme-options" role="radiogroup" aria-label={t('menu.christmasBackgroundOverride')}>
        {[true, false].map((override) => {
          const selected = christmasBackgroundOverride === override;
          return <label className="personal-theme-option" key={String(override)}>
            <input className="personal-theme-radio" type="radio" name={groupName} value={String(override)}
              checked={selected} onChange={()=>setChristmasBackgroundOverride(override)}/>
            <span className="personal-theme-option-copy">
              <strong>{t(override ? 'common.enabled' : 'common.notEnabled')}</strong>
              <small>{t(override ? 'menu.christmasBackgroundOnHint' : 'menu.christmasBackgroundOffHint')}</small>
            </span>
            <ThemeSelectionMark selected={selected}/>
          </label>;
        })}
      </div>
    </SettingsDialog>
  </>;
}
function PersonalThemeChoices({theme,unlocks,select,onChristmasSettings}: {
  theme:PersonalTheme; unlocks:ThemeUnlock[]; select:(theme:PersonalTheme)=>void;
  onChristmasSettings:()=>void;
}){
  const {t}=useI18n();
  return <div className="personal-theme-options" role="radiogroup" aria-label={t('menu.siteTheme')}>
    {unlocks.map(({theme:choice})=>{
      const moreLabel=choice==='christmas-2026'?t('menu.christmasMoreSettings'):null;
      return <div className={`personal-theme-option-row${moreLabel?' has-more':''}`} key={choice} role="presentation">
        <button type="button" role="radio" aria-checked={theme===choice} className={`personal-theme-option theme-${choice}`} onClick={()=>select(choice)}>
          <span className="personal-theme-swatch" aria-hidden="true">
            <span className="material-symbols-outlined">{icons[choice]}</span>
          </span>
          <strong>{t(personalThemeLabels[choice])}</strong>
          <ThemeSelectionMark selected={theme===choice}/>
        </button>
        {moreLabel && <button type="button" className="personal-theme-more" aria-haspopup="dialog"
          aria-label={moreLabel} title={moreLabel} onClick={onChristmasSettings}>
          <span className="material-symbols-outlined" aria-hidden="true">more_horiz</span>
        </button>}
      </div>;
    })}
  </div>;
}
