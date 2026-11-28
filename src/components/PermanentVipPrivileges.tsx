import type {PermanentVipActivityDTO} from '../types';
import {useI18n} from '../lib/language';
import './PermanentVipPrivileges.css';

interface Privilege {
  title: string;
  detail: string;
  value?: string;
}

export function PermanentVipPrivileges({campaign}: {campaign: PermanentVipActivityDTO}) {
  const {t} = useI18n();
  const limits = campaign.privileges;
  const square = limits?.square;
  const groups: {title: string; icon: string; rows: Privilege[]}[] = [
    {title: t('vip.perks.chat'), icon: 'forum', rows: [
      {title: t('vip.perks.recall'), detail: t('vip.perks.recallDetail'),
        value: limits && t('vip.perks.days', {count: limits.recall_days})},
      {title: t('vip.perks.pin'), detail: t('vip.perks.pinDetail'),
        value: limits && t('vip.perks.messages', {count: limits.pinned_messages})},
      {title: t('vip.perks.history'), detail: t('vip.perks.historyDetail'),
        value: limits && t('vip.perks.recoveries', {count: limits.history_recoveries})},
      {title: t('vip.perks.welcome'), detail: t('vip.perks.welcomeDetail'),
        value: limits && t('vip.perks.messages', {count: limits.welcome_messages})},
      {title: t('vip.perks.voice'), detail: t('vip.perks.voiceDetail'),
        value: limits && t('vip.perks.weeklyMinutes', {count: limits.voice_seconds / 60})},
    ]},
    {title: t('nav.square'), icon: 'explore', rows: [
      {title: t('vip.perks.posts'), detail: t('vip.perks.postsDetail'),
        value: square && t('vip.perks.rollingQuota', {daily: square.statement_daily, weekly: square.statement_weekly})},
      {title: t('vip.perks.anonymous'), detail: t('vip.perks.anonymousDetail'),
        value: square && t('vip.perks.weeklyPosts', {count: square.anonymous_weekly})},
      {title: t('vip.perks.comments'), detail: t('vip.perks.commentsDetail'),
        value: square && t('vip.perks.rollingQuota', {daily: square.comment_daily, weekly: square.comment_weekly})},
      {title: t('vip.squareTitle'), detail: t('vip.perks.goldDetail')},
    ]},
    {title: t('vip.perks.appearance'), icon: 'palette', rows: [
      {title: t('vip.perks.styles'), detail: t('vip.perks.stylesDetail')},
      {title: t('vip.cardTitle'), detail: t('vip.cardDescription')},
    ]},
    {title: t('vip.perks.apps'), icon: 'extension', rows: [
      {title: t('vip.perks.social'), detail: t('vip.perks.socialDetail'),
        value: limits && t('vip.perks.weeklyParses', {count: limits.social_parses})},
      {title: t('vip.perks.stillfolio'), detail: t('vip.perks.stillfolioDetail')},
    ]},
    {title: t('vip.perks.founding'), icon: 'workspace_premium', rows: [
      {title: t('vip.badgeTitle'), detail: t('vip.perks.badgeDetail'),
        value: campaign.slot ? `#${String(campaign.slot).padStart(3, '0')}` : `001–${String(campaign.limit).padStart(3, '0')}`},
      {title: t('vip.perks.growth'), detail: t('vip.growthDescription'),
        value: limits && `+${limits.growth_points}`},
    ]},
  ];

  return <section className="vip-privileges" aria-labelledby="vip-privileges-title">
    <h2 id="vip-privileges-title">{t('vip.perks.title')}</h2>
    {groups.map(({title, icon, rows}) => <section className="vip-privilege-group" key={icon}>
      <h3><span className="material-symbols-outlined" aria-hidden="true">{icon}</span>{title}</h3>
      <ul>
        {rows.map(row => <li key={row.title}>
          <strong>{row.title}</strong>
          {row.value && <span className="vip-privilege-value">{row.value}</span>}
          <p>{row.detail}</p>
        </li>)}
      </ul>
    </section>)}
  </section>;
}
