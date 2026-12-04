import {useEffect,useId,useState} from 'react';
import {usePersonalTheme} from '../lib/personalTheme';
import {useI18n,type TranslationKey} from '../lib/language';
import type {LiquidGlassMaterial,PersonalTheme,ThemeUnlock} from '../lib/personalThemePolicy';
import './PersonalThemeSettings.css';
import {SettingsDialog} from './SettingsDialog';

export const personalThemeLabels:Record<PersonalTheme,TranslationKey>={default:'menu.themeClassic','christmas-2026':'menu.themeChristmas','birthday-botanical':'menu.themeBirthday','liquid-glass':'menu.themeLiquidGlass'};
const icons:Record<PersonalTheme,string>={default:'palette','christmas-2026':'forest','birthday-botanical':'cake','liquid-glass':'water_drop'};
const themeSettingsTitles = {
  'christmas-2026': 'menu.christmasMoreSettings',
  'liquid-glass': 'menu.liquidGlassMaterialSettings',
} as const;
type ConfigurableTheme = keyof typeof themeSettingsTitles;
const materials: Record<LiquidGlassMaterial, TranslationKey> = {
  terrazzo: 'menu.liquidGlassMaterialTerrazzo',
  paper: 'menu.liquidGlassMaterialPaper',
  ink: 'menu.liquidGlassMaterialInk',
  christmas: 'menu.liquidGlassMaterialChristmas',
  birthday: 'menu.themeBirthday',
};

function isConfigurable(theme: PersonalTheme): theme is ConfigurableTheme {
  return theme === 'christmas-2026' || theme === 'liquid-glass';
}

function ThemeSelectionMark({selected}: {selected: boolean}) {
  return <span className="material-symbols-outlined personal-theme-check" aria-hidden="true">
    {selected ? 'check_circle' : 'radio_button_unchecked'}
  </span>;
}

export function PersonalThemeSettings(){
  const {
    scope,theme,unlocks,select,acknowledge,loaded,christmasBackgroundOverride,setChristmasBackgroundOverride,
    liquidGlassMaterial,setLiquidGlassMaterial,birthdayMaterialAvailable,
  }=usePersonalTheme();
  const {t}=useI18n();
  const [more,setMore]=useState<{scope:string;theme:ConfigurableTheme}|null>(null);
  const groupName = useId();
  const activeSettings = more && more.scope === scope && unlocks.some(item=>item.theme===more.theme) ? more.theme : null;
  const period=unlocks.map(item=>item.token).join('|');
  useEffect(()=>{acknowledge()},[scope,period,loaded]);
  return <>
    <PersonalThemeChoices theme={theme} unlocks={unlocks} select={select} material={liquidGlassMaterial}
      onMore={next=>{if (scope) setMore({scope,theme:next});}}/>
    <SettingsDialog className="personal-theme-dialog personal-theme-details-dialog" open={activeSettings!==null} title={activeSettings ? t(themeSettingsTitles[activeSettings]) : ''}
      onClose={()=>setMore(null)}>
      {activeSettings==='christmas-2026' && <div className="personal-theme-options" role="radiogroup" aria-label={t('menu.christmasBackgroundOverride')}>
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
      </div>}
      {activeSettings==='liquid-glass' && <div className="personal-theme-options" role="radiogroup" aria-label={t(themeSettingsTitles['liquid-glass'])}>
        {(Object.entries(materials) as [LiquidGlassMaterial,TranslationKey][]).filter(([material])=>material!=='birthday'||birthdayMaterialAvailable).map(([material,label])=>
          <label className="personal-theme-option" key={material}>
            <input className="personal-theme-radio" type="radio" name={groupName} value={material}
              checked={liquidGlassMaterial===material} onChange={()=>setLiquidGlassMaterial(material)}/>
            <span className="personal-theme-swatch" data-material={material} aria-hidden="true"/>
            <strong>{t(label)}</strong>
            <ThemeSelectionMark selected={liquidGlassMaterial===material}/>
          </label>)}
      </div>}
    </SettingsDialog>
  </>;
}
function PersonalThemeChoices({theme,unlocks,select,material,onMore}: {
  theme:PersonalTheme; unlocks:ThemeUnlock[]; select:(theme:PersonalTheme)=>void;
  material:LiquidGlassMaterial; onMore:(theme:ConfigurableTheme)=>void;
}){
  const {t}=useI18n();
  return <div className="personal-theme-options" role="radiogroup" aria-label={t('menu.siteTheme')}>
    {unlocks.map(({theme:choice})=>{
      const moreTheme=isConfigurable(choice)?choice:null;
      const moreLabel=moreTheme?t(themeSettingsTitles[moreTheme]):null;
      return <div className={`personal-theme-option-row${moreTheme?' has-more':''}`} key={choice} role="presentation">
        <button type="button" role="radio" aria-checked={theme===choice} className={`personal-theme-option theme-${choice}`} onClick={()=>select(choice)}>
          <span className="personal-theme-swatch" data-material={choice==='liquid-glass'?material:undefined} aria-hidden="true">
            <span className="material-symbols-outlined">{icons[choice]}</span>
          </span>
          <strong>{t(personalThemeLabels[choice])}</strong>
          <ThemeSelectionMark selected={theme===choice}/>
        </button>
        {moreTheme && moreLabel && <button type="button" className="personal-theme-more" aria-haspopup="dialog"
          aria-label={moreLabel} title={moreLabel} onClick={()=>onMore(moreTheme)}>
          <span className="material-symbols-outlined" aria-hidden="true">more_horiz</span>
        </button>}
      </div>;
    })}
  </div>;
}
