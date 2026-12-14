import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { showToast } from "../lib/toast";
import { api } from "../lib/api";
import { useI18n, type TranslationKey } from "../lib/language";
import type { ResearchFeed, ResearchNotice, ResearchSummary } from "../lib/research";
import { researchDiscussionDay } from "../lib/researchDiscussion";
import { dayOffset } from "../lib/researchDesk";
import { researchToday } from "../lib/researchWorkbench";
import { readResearch } from "../lib/researchSignal";
import { ContentLoader, QuietState } from "./BoundaryState";
import { HeaderIconButton } from "./HeaderIconButton";
import { SelectControl } from "./SettingRow";
import { PageTabs } from "./PageTabs";
import { SideDrawer } from "./SideDrawer";
import { UnreadIndicator } from "./UnreadIndicator";
import { PlainAvatar } from "./UserAvatar";

export function ResearchBell({ count, open }: { count: number; open: () => void }) {
  const { t } = useI18n();
  return <div className="lab-bell">
    <HeaderIconButton label={count ? t("lab.unread", { count }) : t("lab.inbox")} onClick={open}>
      <span className="material-symbols-outlined" aria-hidden="true">notifications</span>
      {count > 0 && <UnreadIndicator count={count} />}
    </HeaderIconButton>
  </div>;
}

function category(item: ResearchNotice) {
  if (item.delivery_id) return "fact_check";
  if (item.claim_id) return "receipt_long";
  if (item.progress_id) return "forum";
  if (item.resource_id) return "folder_open";
  if (item.action==="milestone") return "flag";
  if (item.meeting_id) return "calendar_month";
  if (item.notice === "deadline") return "schedule";
  return item.task_id ? "checklist" : "science";
}

export function ResearchInbox({ scope, projects, latest, unread, close, open }: {
  projects: ResearchSummary[]; unread: number;
  scope: string; latest: number | null; close: () => void; open: (item: ResearchNotice) => void;
}) {
  const { t, language } = useI18n();
  const navigate = useNavigate();
  const [project,setProject] = useState<number>();
  const [marking, setMarking] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [feed, setFeed] = useState<ResearchFeed>();
  const unreadCount = project ? feed?.project_unread : feed?.unread;
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const active = useRef<AbortController | null>(null);
  const today = researchToday();
  const time = new Intl.DateTimeFormat(language, { timeZone: "Asia/Shanghai", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const date = new Intl.DateTimeFormat(language, { timeZone: "Asia/Shanghai", month: "short", day: "numeric", weekday: "short" });

  async function fetchPage(before?: number) {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setFailed(false);
    try {
      const page = await api.researchInbox(filter === "unread", before, controller.signal, project);
      if (controller.signal.aborted) return;
      setFeed(previous => before && previous
        ? { ...page, latest: previous.latest, items: [...previous.items, ...page.items] }
        : page);
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  useEffect(() => {
    void fetchPage();
    return () => active.current?.abort();
  }, [filter, project, retry]);

  // A second device may have read the list, or a whole project may have gone away.
  const previous = useRef({latest,unread});
  useEffect(() => {
    const old = previous.current;
    previous.current = {latest,unread};
    if (marking || !feed) return;
    if ((latest ?? 0) < (old.latest ?? 0) || (latest===old.latest && unread < old.unread)) {
      setRetry(n=>n+1);
    }
  },[latest,unread]);

  async function markRead() {
    if (!feed?.latest || busy || !unreadCount) return;
    setMarking(true);
    setBusy(true);
    setFailed(false);
    try {
      const result = await readResearch(scope, { through: feed.latest, project });
      setFeed({ ...feed, unread: result.unread, project_unread: 0, more: filter === "all" && feed.more,
        items: filter === "unread" ? [] : feed.items.map(item => ({ ...item, read: true })) });
      showToast(t(project ? "lab.readProjectHint" : "lab.readHint"));
    } catch { setFailed(true); }
    finally { setBusy(false); setMarking(false); }
  }

  const groups = new Map<string, ResearchNotice[]>();
  for (const item of feed?.items ?? []) {
    const day = researchDiscussionDay(item.created_at);
    groups.set(day, [...groups.get(day) ?? [], item]);
  }
  return <SideDrawer className="lab-inbox" title={t("lab.inbox")} showTitle actionLabel={t("lab.notifySettings")}
    onAction={() => navigate("/app/menu?panel=notifications&section=research")} historyMode="route" open onClose={close}>
    <div className="lab-inbox-content">
      {(projects.length>1||project) && <div className="lab-inbox-project">
        <SelectControl compact disabled={marking} label={t("lab.filterProject")} value={String(project??"")}
          triggerLabel={projects.find(row=>row.id===project)?.title || t(project ? "lab.unavailable" : "lab.allProjects")}
          options={[{value:"",label:t("lab.allProjects")},...projects.map(row=>({value:String(row.id),label:row.title}))]}
          onChange={id=>{setProject(Number(id)||undefined); setFeed(undefined);}}/>
      </div>}
      <div className="lab-inbox-tools">
        <PageTabs label={t("lab.inbox")} value={filter} items={[
          { value: "all", label: t("lab.all") }, { value: "unread", label: t("lab.onlyUnread") + (unreadCount ? " "+unreadCount : "") }
        ]} onChange={value => { if (!marking && value !== filter) { setFeed(undefined); setFilter(value); } }} />
        {Boolean(unreadCount) && <button type="button" className="research-inline-action" disabled={busy} onClick={markRead}>
          <span className="material-symbols-outlined" aria-hidden="true">done_all</span>{t(project?"lab.readProject":"lab.readAll")}
        </button>}
      </div>
      {feed && latest && latest > (feed.latest || 0) && <button className="lab-arrival" type="button" disabled={busy} onClick={() => setRetry(n => n + 1)}>{t("lab.refresh")}</button>}
      {busy && !feed && <ContentLoader rows={4} label={t("common.loading")} />}
      {failed && <div role="alert" className="research-workbench-error">{t("research.failed")}
        <button type="button" className="ghost-button" onClick={() => setRetry(n => n + 1)}>{t("common.retry")}</button></div>}
      {feed && !feed.items.length && <QuietState icon="mark_email_read" title={t(filter === "all" ? "lab.noNews" : "lab.caughtUp")}
        description={t("lab.emptyHint")} />}
      {[...groups].map(([day, items]) => <section key={day} className="lab-inbox-day">
        <h3>{day === today ? t("lab.today") : day === dayOffset(today, -1) ? t("lab.yesterday") : date.format(new Date(items[0].created_at))}</h3>
        {items.map(item => {
          const label = t(("lab.notice." + (item.notice || item.action)) as TranslationKey, { defaultValue: t("lab.notice.update") });
          return <button key={item.id} className="lab-notice" type="button" data-read={item.read} onClick={() => open(item)}>
            <span className="lab-notice-icon">
              {item.actor && <span className="lab-edge-icon material-symbols-outlined" aria-hidden="true">{category(item)}</span>}
              {item.actor ? <PlainAvatar name={item.actor.name} uri={item.actor.avatar_uri} cacheKey={item.actor.avatar_cache_key} className="lab-portrait" />
                : <span aria-hidden="true" className="material-symbols-outlined">{category(item)}</span>}
            </span>
            <span className="lab-notice-text">
              <span>{label}</span>
              <strong>{item.task_title || item.project_title}</strong>
              {(item.actor || item.task_title) && <small>{item.actor && item.task_title ? <b>{item.actor.name}</b> : item.actor?.name}
                {item.task_title && item.project_title}</small>}
            </span>
            <time dateTime={item.created_at}>{time.format(new Date(item.created_at))}</time>
            {!item.read && <span className="lab-unread" aria-label={t("lab.onlyUnread")} role="img" />}
          </button>;
        })}
      </section>)}
      {feed?.more && <button className="ghost-button lab-more" disabled={busy} type="button" onClick={() => fetchPage(feed.items[feed.items.length - 1]?.id)}>
        {t(busy ? "common.loading" : "lab.more")}
      </button>}
      {Boolean(feed?.items.length) && <p className="lab-endnote">{t("lab.retention")}</p>}
    </div>
  </SideDrawer>;
}
