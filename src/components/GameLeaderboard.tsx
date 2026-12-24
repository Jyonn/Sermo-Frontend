import {useEffect, useState} from 'react';
import {api} from '../lib/api';
import {useAuth} from '../lib/auth';
import type {GameRanking, GameRankingMetric} from '../lib/gameLeaderboard';
import {useI18n} from '../lib/language';
import {SettingsDialog} from './SettingsDialog';
import {ContentLoader} from './BoundaryState';
import {UserAvatar} from './UserAvatar';
import './GameLeaderboard.css';

export function GameLeaderboard({activityKey, open, onClose}: {
  activityKey: string; open: boolean; onClose: () => void;
}) {
  const {t} = useI18n();
  const {session} = useAuth();
  return <SettingsDialog className="game-rank-dialog" open={open} title={t('landlord.ranking')} onClose={onClose}>
    {open && <Ranking key={`${activityKey}:${session?.user.user_id}`} activityKey={activityKey} />}
  </SettingsDialog>;
}

const metrics = ['points', 'win_rate'] as const;
type YearBoards = Partial<Record<GameRankingMetric, GameRanking>>;

function Ranking({activityKey}: {activityKey: string}) {
  const {t, language} = useI18n();
  const {session} = useAuth();
  const [year, setYear] = useState<number>();
  const [metric, setMetric] = useState<GameRankingMetric>('points');
  const [years, setYears] = useState<number[]>([]);
  const [boards, setBoards] = useState<Record<number, YearBoards>>({});
  const [failed, setFailed] = useState<GameRankingMetric[]>([]);
  const [attempt, setAttempt] = useState(0);
  const activeYear = year ?? years[0];
  const current = boards[activeYear];
  const data = current?.[metric];

  useEffect(() => {
    // The server ranks the top 50 independently. Keep both results only for this dialog.
    const request = new AbortController();
    for (const key of metrics) {
      if (current?.[key]) continue;
      void api.getGameLeaderboard(activityKey, year, key, request.signal).then(result => {
        if (request.signal.aborted) return;
        setYears(result.years);
        setBoards(prev => ({...prev, [result.year]: {...prev[result.year], [key]: result}}));
      }).catch(() => {
        if (!request.signal.aborted) setFailed(prev => [...prev, key]);
      });
    }
    return () => request.abort();
  }, [activityKey, year, attempt]);

  const other = current?.[metric === 'points' ? 'win_rate' : 'points'];
  const waiting = !data && !failed.includes(metric);
  const percent = new Intl.NumberFormat(language, {style:'percent', maximumFractionDigits:1});
  const format = (row: {points: number; win_rate: number}) => metric === 'points'
    ? t('landlord.points', {count:row.points}) : percent.format(row.win_rate);
  const result = (row: NonNullable<GameRanking['mine']>) => (
    <span className="game-rank-result">{format(row)}
      <small>{t('landlord.winRecord', {wins:row.wins, games:row.games})}</small>
    </span>
  );

  return <div className="game-ranking">
    <div className="game-rank-filters">
      <div className="game-rank-year" role="group" aria-label={t('landlord.rankYear')}>
        {years.map(value => <button key={value} type="button" aria-pressed={value === activeYear}
          onClick={event => {
            if (value === activeYear) return;
            event.currentTarget.scrollIntoView({inline:'nearest', block:'nearest'});
            setFailed([]);
            setYear(value);
          }}>{t('landlord.yearLabel', {year:value})}</button>)}
        {!years.length && <span aria-hidden="true" />}
      </div>
      <div className="game-rank-tabs" role="group" aria-label={t('landlord.ranking')}>
        {metrics.map(value => <button key={value} type="button" aria-pressed={metric === value} onClick={() => setMetric(value)}>
          {t(value === 'points' ? 'landlord.pointsBoard' : 'landlord.winRateBoard')}
        </button>)}
      </div>
    </div>
    <div className="game-rank-results" key={activeYear} aria-busy={waiting}>
      {waiting ? <ContentLoader label={t('common.loading')} rows={Math.min(8, other?.rows.length || 4)} />
        : !data ? <div className="game-rank-empty" role="alert"><p>{t('landlord.rankFailed')}</p>
          <button className="ghost-button" onClick={() => {setFailed([]); setAttempt(value => value + 1);}} type="button">{t('common.retry')}</button></div>
        : !data.rows.length ? <p className="game-rank-empty">{t('landlord.noRanks')}</p>
        : <ol key={metric}>{data.rows.map(row => <li key={row.member.user_id} className="game-rank-row">
            <span className="game-rank-number">{row.rank}</span>
            <UserAvatar className="game-rank-avatar" name={row.member.name} uri={row.member.avatar_uri} />
            <b>{row.member.name}</b>{result(row)}
          </li>)}</ol>}
    </div>
    {(data || waiting) && <footer className="game-rank-row game-rank-mine" aria-busy={waiting}>
      <span className="game-rank-number" aria-label={data?.mine ? t('landlord.myRank', {rank:data.mine.rank, score:format(data.mine)}) : undefined}>
        {data?.mine?.rank ?? '–'}
      </span>
      <UserAvatar className="game-rank-avatar" name={session?.user.name ?? t('common.me')} uri={session?.user.avatar_uri} cacheKey={session?.user.avatar_cache_key} />
      <b>{session?.user.name ?? t('common.me')}</b>
      {waiting ? <span className="game-rank-placeholder" aria-hidden="true" />
        : data?.mine ? result(data.mine) : <span className="game-rank-result">{t('landlord.unranked')}</span>}
    </footer>}
  </div>;
}
