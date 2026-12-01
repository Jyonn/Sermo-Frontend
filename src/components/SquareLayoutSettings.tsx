import {useI18n} from '../lib/language';
import {useSquareChannelLayout, useSquareLayoutUnified} from '../lib/useSquareFeedLayout';
import type {SquareFeedLayout} from '../lib/squareFeedLayout';
import {SettingGroup, SettingSelect} from './SettingRow';

export function SquareLayoutSettings() {
  const {t} = useI18n();
  const [unified, setUnified] = useSquareLayoutUnified();
  const [explore, setExplore] = useSquareChannelLayout('explore');
  const [friends, setFriends] = useSquareChannelLayout('friends');
  const [user, setUser] = useSquareChannelLayout('user');
  const options: {value: SquareFeedLayout; label: string}[] = [
    {value: 'list', label: t('square.layoutList')},
    {value: 'masonry', label: t('square.layoutMasonry')},
  ];
  return <>
    <SettingGroup><SettingSelect label={t('square.layoutMode')} value={unified ? 'unified' : 'custom'}
      onChange={value=>setUnified(value==='unified')}
      options={[
        {value:'unified', label:t('square.layoutUnified'), description:t('square.layoutUnifiedHint')},
        {value:'custom', label:t('square.layoutCustom'), description:t('square.layoutCustomHint')},
      ]}/></SettingGroup>
    {!unified && <SettingGroup>
      <SettingSelect label={t('square.layoutExplore')} value={explore} onChange={setExplore} options={options}/>
      <SettingSelect label={t('square.layoutFriends')} value={friends} onChange={setFriends} options={options}/>
      <SettingSelect label={t('square.layoutUser')} value={user} onChange={setUser} options={options}/>
    </SettingGroup>}
  </>;
}
