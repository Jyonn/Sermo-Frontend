import type { ScheduleReport } from "./scheduledChat";
import { readTabCache, removeTabCache, writeTabCache } from "./tabCache.ts";

const key = (chatId: number) => "schedule-v2:" + chatId;
const ttl = 12 * 60 * 60 * 1000;

export function cacheSchedule(scope: string, chatId: number, report: ScheduleReport | null) {
  // A sender can make a public preview private at any time. Only restore our
  // own drafts before the server has reconfirmed the audience and membership.
  const items = report?.items.filter(item => item.mine).slice(0, 20);
  if (report && items && (items.length || report.hidden)) writeTabCache(scope, key(chatId), { ...report, items });
  else removeTabCache(scope, key(chatId));
}

export function cachedSchedule(scope: string, chatId: number, at = Date.now()): ScheduleReport | undefined {
  const cached = readTabCache<ScheduleReport | null>(scope, key(chatId));
  if (!cached?.data?.quota || !Array.isArray(cached.data.items)) return;
  const age = at - cached.updatedAt;
  if (!Number.isFinite(age) || age < 0 || age > ttl) return;
  const now = cached.data.now + Math.floor(age / 1000);
  return { ...cached.data, now, items: cached.data.items.filter(item =>
    item?.mine && item.author?.user_id === Number(scope.split(":")[1])
    && (item.status === "failed" || item.scheduled_at > now)) };
}
