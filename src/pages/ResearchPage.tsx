import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { ActionSheet } from "../components/ActionSheet";
import { AppChrome } from "../components/AppChrome";
import { ContentLoader, QuietState } from "../components/BoundaryState";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { DateRangeField } from "../components/DateRangeField";
import { FloatingDrawerScope } from "../components/DesktopPanelWorkspace";
import { HeaderIconButton } from "../components/HeaderIconButton";
import { MarkdownEditorDialog } from "../components/MarkdownEditorDialog";
import { MemberPickerSheet } from "../components/MemberPickerSheet";
import { PageTabs } from "../components/PageTabs";
import { ReferenceShareButton } from "../components/ReferenceShareButton";
import { ResearchCalendar } from "../components/ResearchCalendar";
import { ResearchComments } from "../components/ResearchComments";
import { ResearchCreateFlow, type ResearchDraft } from "../components/ResearchCreateFlow";
import { Markdown } from "../components/ResearchMarkdown";
import { ResearchBell, ResearchInbox } from "../components/ResearchInbox";
import { TaskChecklist } from "../components/ResearchSteps";
import { noticeDestination } from "../lib/researchDesk";
import { readResearch, useResearchSignal } from "../lib/researchSignal";
import { ResearchProjectDetails } from "../components/ResearchProjectDetails";
import { ResearchProjectHeader } from "../components/ResearchProjectHeader";
import { ResearchResources } from "../components/ResearchResources";
import { ResearchCurrentReport, ResearchTaskBrowser } from "../components/ResearchTaskBrowser";
import { ResearchReportForm, ResearchTaskEditor, ResearchTools } from "../components/ResearchWorkflow";
import { ResearchHome, ResearchOverview } from "../components/ResearchWorkspace";
import { SideDrawer } from "../components/SideDrawer";
import { TabPageHeader } from "../components/TabPageHeader";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useI18n, type TranslationKey } from "../lib/language";
import type { ReportKind, ResearchProject, ResearchSummary, ResearchTodo } from "../lib/research";
import { researchCreateRestriction } from "../lib/researchCreatePermission";
import { submittedReportRewards } from "../lib/researchDiscussion";
import { selectResearchProject } from "../lib/researchNavigation";
import { researchDate, researchToday, taskPhase } from "../lib/researchWorkbench";
import { useSpaceFeatures } from "../lib/spaceFeatures";
import { authStorage } from "../lib/storage";
import { showToast } from "../lib/toast";
import type { UserDTO } from "../types";
import "./ResearchPage.css";
import "./ResearchWorkspaceLayout.css";
import "./ResearchWorkbench.css";
import "./ResearchDesk.css";

const EmbeddedChats = lazy(() => import("./ChatsPage"));
const tabs = ["overview", "tasks", "calendar", "tools"] as const;
type ResearchTab = typeof tabs[number];
type ProjectPanel = "create" | "task" | "members" | "description" | "title";
type MemberAction = "transfer" | "remove";
type Confirmation = { action: MemberAction; userId: number } | { action: "leave" | "dissolve" };

export default function ResearchPage() {
  const { session } = useAuth();
  const accountKey = `${session?.user.space_id}:${session?.user.user_id}`;
  return <ResearchWorkspacePage key={accountKey} />;
}

function ResearchWorkspacePage() {
  const { t, language } = useI18n();
  const { session } = useAuth();
  const features = useSpaceFeatures();
  const userId = session?.user.user_id ?? 0;
  const spaceId = session?.user.space_id;
  const [search, setSearch] = useSearchParams();
  const account = `${spaceId}:${userId}`;
  const signal = useResearchSignal(account);
  const requestedNotice = Number(search.get("notice")) || null;
  const handledNotice = useRef<number | null>(null);
  const [meeting, setMeeting] = useState<string>();
  const [rewards, setRewards] = useState(false);
  const requestedProject = Number(search.get("project")) || null;
  const requestedChat = Number(search.get("chat")) || null;
  const requestedTask = search.get("task");
  const requestedProgress = search.get("progress");
  const detailsRequested = search.get("details") === "1";
  const returnKey = `chronelle:return-project:${userId}`;
  const [returning] = useState(() => sessionStorage.getItem(returnKey));
  const memoryKey = `research:current:${account}`;
  const [id, setId] = useState<number | null>(() => requestedProject || Number(returning || localStorage.getItem(memoryKey) || localStorage.getItem(`research:current:${userId}`)) || null);
  const [list, setList] = useState<ResearchSummary[]>([]);
  const [project, setProject] = useState<ResearchProject | null>(null);
  const [listLoading, setListLoading] = useState(true);
  const [loading, setLoading] = useState(Boolean(id));
  const [loadError, setLoadError] = useState("");
  const [tick, setTick] = useState(0);
  const [queued, setQueued] = useState<{ project: number; todo: string }>();
  const [browsing, setBrowsing] = useState(false);
  const [taskId, setTaskId] = useState<string | null>(requestedTask);
  const [scope, setScope] = useState("all");
  const [focusProgressId, setFocusProgressId] = useState<string | undefined>(requestedProgress ?? undefined);
  const [tab, setTab] = useState<ResearchTab>(returning || search.has("calendar") ? "calendar" : requestedTask ? "tasks" : "overview");
  const [onboarding, setOnboarding] = useState(Boolean(returning));
  const [panel, setPanel] = useState<ProjectPanel | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [resourceTarget, setResourceTarget] = useState<{ taskId?: string; adding?: boolean; focus?: number } | null>(null);
  const [report, setReport] = useState<{ taskId: string; kind: ReportKind } | null>(null);
  const [claim, setClaim] = useState<{ id: string } | null>(null);
  const [editingTask, setEditingTask] = useState(false);
  const [friends, setFriends] = useState<UserDTO[]>([]);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [memberAction, setMemberAction] = useState<number | null>(null);
  const [memberPicker, setMemberPicker] = useState<MemberAction | null>(null);
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  const [dates, setDates] = useState<{ from: string; to: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const operation = useRef(false);
  const checkingCreate = useRef(false);
  const openProjectId = useRef(id);
  openProjectId.current = id;
  const current = project?.id === id ? project : null;
  const openSnapshot = useRef(current);
  openSnapshot.current = current;
  const owner = current?.members.some(member => member.id === userId && member.owner) ?? false;
  const writable = current?.status === "active";
  const task = current?.tasks.find(item => item.id === taskId);
  const reportTask = current?.tasks.find(item => item.id === report?.taskId);
  const today = current?.workflow?.report_periods.daily || researchToday();
  const needsFriends = inviteOpen || panel === "members";

  function changeTab(next: ResearchTab) {
    if (next === tab) return;
    setTab(next);
    setRewards(false);
    setMeeting(undefined);
    setTaskId(null);
    setScope("all");
    setFocusProgressId(undefined);
    setClaim(null);
    setSearch(params => {
      params.delete("task");
      params.delete("progress");
      params.delete("calendar");
      return params;
    }, { replace: true });
  }

  function openTask(next: string, progressId?: string) {
    setTab("tasks");
    setTaskId(next);
    setScope("all");
    setFocusProgressId(progressId);
    setSearch(params => {
      params.set("task", next);
      if (progressId) params.set("progress", progressId);
      else params.delete("progress");
      return params;
    }, { replace: true });
  }

  function closeTask() {
    setTaskId(null);
    setFocusProgressId(undefined);
    setSearch(params => {
      params.delete("task");
      params.delete("progress");
      return params;
    }, { replace: true });
  }

  function openProject(next: number) {
    if (next !== id) setLoading(true);
    setId(next);
    setBrowsing(false);
    setTab("overview");
    setRewards(false);
    setMeeting(undefined);
    setTaskId(null);
    setFocusProgressId(undefined);
    setOnboarding(false);
    setClaim(null);
    setPanel(null);
    setChatOpen(false);
    setResourceTarget(null);
    setReport(null);
    setError("");
    setSearch(params => {
      params.set("project", String(next));
      ["task", "progress", "chat", "details", "onboarding", "calendar"].forEach(key => params.delete(key));
      return params;
    }, { replace: true });
  }

  function openTodo(todo: ResearchTodo) {
    setError("");
    if (todo.kind === "reimbursement") {
      changeTab("tools");
      setClaim({ id: todo.id });
      return;
    }
    if (!todo.task_id) return;
    openTask(todo.task_id, todo.progress_id);
    if (todo.kind !== "response") setReport({ taskId: todo.task_id, kind: todo.kind });
  }

  useEffect(() => {
    if (!queued || loading || !current || queued.project !== current.id) return;
    setQueued(undefined);
    const item = current.workflow?.todos.find(todo => todo.id === queued.todo);
    if (item) openTodo(item);
    else showToast(t("lab.alreadyResolved"), "info");
  }, [queued, current, loading]);

  function showPanel(next: ProjectPanel) {
    setError("");
    setPanel(next);
  }

  function createTask() {
    setEditingTask(false);
    showPanel("task");
  }

  useEffect(() => {
    if (requestedProject && requestedProject !== id) {
      setLoading(true);
      setId(requestedProject);
      setBrowsing(false);
      setReport(null);
      setClaim(null);
      setResourceTarget(null);
      setError("");
      if (!requestedTask) {
        setTaskId(null);
        setFocusProgressId(undefined);
        setTab(search.has("calendar") ? "calendar" : "overview");
      }
    }
    if (!requestedTask) return;
    setBrowsing(false);
    setTaskId(requestedTask);
    setTab("tasks");
    setScope("all");
    setFocusProgressId(requestedProgress ?? undefined);
  }, [requestedProject, requestedTask, requestedProgress]);

  useEffect(() => {
    if (listLoading || !requestedChat) return;
    const target = list.find(item => item.chat_id === requestedChat);
    if (!target) return;
    setId(target.id);
    setBrowsing(false);
    setSearch(params => {
      params.delete("chat");
      params.set("project", String(target.id));
      return params;
    }, { replace: true });
  }, [list, listLoading, requestedChat, setSearch]);

  useEffect(() => {
    if (!requestedNotice || !current || current.id !== requestedProject || requestedNotice === handledNotice.current) return;
    handledNotice.current = requestedNotice;
    setBrowsing(false);
    setError("");
    setClaim(null);
    setReport(null);
    setResourceTarget(null);
    setPanel(null);
    setRewards(false);
    setMeeting(undefined);
    if (search.has("report") && requestedTask) {
      const due = current.workflow?.todos.find(row => row.task_id === requestedTask &&
        row.period_start === search.get("period") && row.kind === search.get("report"));
      if (due && due.kind !== "response" && due.kind !== "reimbursement") setReport({ taskId: requestedTask, kind: due.kind });
      else showToast(t("lab.alreadyResolved"), "info");
    } else if (search.get("claim") || search.has("rewards")) {
      setTab("tools");
      if (search.get("claim")) setClaim({ id: search.get("claim")! });
      setRewards(search.has("rewards"));
    } else if (search.get("meeting")) {
      setMeeting(search.get("meeting")!);
      setTab("calendar");
    } else if (search.get("resource")) {
      setResourceTarget({ taskId: requestedTask || undefined, focus: Number(search.get("resource")) });
      setTab(requestedTask ? "tasks" : "tools");
    } else if (!requestedTask) {
      setTaskId(null);
      setTab("overview");
    }
    if (detailsRequested) setPanel("members");
    if (requestedProgress && !current.tasks.find(task => task.id === requestedTask)?.progress.some(row => row.id === requestedProgress)) {
      showToast(t("lab.gone"), "info");
    }
    setSearch(params => {
      ["notice", "meeting", "resource", "claim", "rewards", "details", "report", "period"].forEach(key => params.delete(key));
      return params;
    }, { replace: true });
    void readResearch(account, { id: requestedNotice }).catch(() => showToast(t("lab.readFailed"), "error"));
  }, [requestedNotice, current, requestedProject, requestedTask, account, detailsRequested, search, setSearch, t]);

  useEffect(() => {
    if (!requestedNotice) handledNotice.current = null;
  }, [requestedNotice]);

  useEffect(() => {
    if (requestedNotice || !current || current.id !== requestedProject || !detailsRequested) return;
    showPanel("members");
    setSearch(params => { params.delete("details"); return params; }, { replace: true });
  }, [current, requestedProject, detailsRequested, setSearch]);

  useEffect(() => {
    if (listLoading || loadError || requestedProject || requestedChat || browsing) return;
    const next = selectResearchProject(list, id);
    if (next === null || next === id) return;
    setId(next);
  }, [list, listLoading, loadError, requestedProject, requestedChat, id, browsing]);

  useEffect(() => {
    if (!current || browsing) return;
    localStorage.setItem(memoryKey, String(current.id));
    if (requestedProject !== current.id) {
      setSearch(params => { params.set("project", String(current.id)); return params; }, { replace: true });
    }
  }, [current, browsing, memoryKey, requestedProject, setSearch]);

  const wantDesk = browsing || !id;
  useEffect(() => {
    if (!features.ready || !features.researchEnabled) return;
    const controller = new AbortController();
    if (!list.length) setListLoading(true);
    setLoadError("");
    api.researchList(controller.signal, wantDesk).then(rows => {
      if (!controller.signal.aborted) setList(rows);
    }).catch(e => {
      if (!controller.signal.aborted) setLoadError(e.message);
    }).finally(() => {
      if (!controller.signal.aborted) setListLoading(false);
    });
    return () => controller.abort();
  }, [features.ready, features.researchEnabled, tick, wantDesk]);

  useEffect(() => {
    if (!id || !features.researchEnabled) { setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true);
    api.researchGet(id, controller.signal).then(next => {
      if (!controller.signal.aborted) setProject(previous => previous?.id === next.id && previous.revision > next.revision ? previous : next);
    }).catch(e => {
      if (!controller.signal.aborted) setLoadError(e.message);
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [id, tick, features.researchEnabled]);

  const lastNotice = useRef(signal.latest);
  useEffect(() => {
    if (!id || browsing || !features.researchEnabled || panel || report || dates || confirm) return;
    const controller = new AbortController();
    let inFlight = false;
    const refresh = async () => {
      const snapshot = openSnapshot.current;
      if (document.hidden || inFlight || operation.current || !snapshot || snapshot.id !== id) return;
      inFlight = true;
      try {
        const next = await api.researchRefresh(id, snapshot.revision, snapshot.workflow?.report_periods.daily || "", controller.signal);
        if (!controller.signal.aborted && !operation.current && !("unchanged" in next)) {
          setProject(previous => previous?.id === next.id && next.revision >= previous.revision ? next : previous);
        }
      } catch (cause) {
        if (!controller.signal.aborted && cause instanceof ApiError && (cause.status === 403 || cause.status === 404)) {
          localStorage.removeItem(memoryKey);
          setProject(null);
          setBrowsing(true);
          setId(null);
          setSearch({}, { replace: true });
          showToast(t("lab.unavailable"), "info");
        }
      }
      finally { inFlight = false; }
    };
    if (signal.latest !== lastNotice.current && signal.latest && openSnapshot.current) void refresh();
    lastNotice.current = signal.latest;
    const timer = window.setInterval(() => void refresh(), 60_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [id, browsing, features.researchEnabled, signal.latest, panel, report, dates, confirm]);

  useEffect(() => {
    if (!needsFriends) return;
    const controller = new AbortController();
    api.getFriends(controller.signal).then(rows => {
      if (!controller.signal.aborted) setFriends(rows);
    }).catch(e => {
      if (!controller.signal.aborted) showToast(e.message, "error");
    });
    return () => controller.abort();
  }, [needsFriends]);

  function sessionMatches() {
    const active = authStorage.get()?.user;
    return active?.user_id === userId && active?.space_id === spaceId;
  }

  function applyProject(next: ResearchProject) {
    if (openProjectId.current === next.id) {
      setProject(previous => previous?.id === next.id && previous.revision > next.revision ? previous : next);
    }
    const lead = next.members.some(member => member.id === userId && member.owner);
    const active = next.tasks.filter(row => row.status === "active" && (lead || row.assignees.includes(userId)));
    const due = active.flatMap(row => row.end ? [row.end] : []).sort();
    setList(items => items.map(item => item.id === next.id ? {
      ...next, owner: lead, active_tasks: active.length, next_due: due[0], overdue: due.filter(date => date < today).length,
    } : item));
  }

  async function startCreate() {
    if (checkingCreate.current || operation.current) return;
    checkingCreate.current = true;
    try {
      const me = await api.getUserMe();
      if (!sessionMatches()) return;
      const restriction = researchCreateRestriction(me);
      if (restriction) { showToast(t(restriction.key, restriction.values), "error", 4000); return; }
      showPanel("create");
    } catch (e) {
      showToast(e instanceof Error ? e.message : t("research.failed"), "error");
    } finally { checkingCreate.current = false; }
  }

  function beginOperation() {
    operation.current = true;
    setBusy(true);
    setError("");
  }

  function endOperation() {
    operation.current = false;
    setBusy(false);
  }

  async function mutate(body: Record<string, unknown>) {
    if (!current || operation.current) return false;
    const before = current;
    beginOperation();
    try {
      const next = await api.researchUpdate(before.id, before.revision, body);
      if (!sessionMatches()) return false;
      if (body.action === "leave" || body.action === "dissolve") {
        setList(items => items.filter(item => item.id !== before.id));
        localStorage.removeItem(memoryKey);
        setId(null);
        setProject(null);
        setTaskId(null);
        setBrowsing(true);
        setSearch({}, { replace: true });
        return true;
      }
      applyProject(next);
      if (openProjectId.current !== next.id) return false;
      if (body.action === "task") {
        const added = next.tasks.find(item => !before.tasks.some(old => old.id === item.id));
        if (added) openTask(added.id);
      }
      if (body.action === "progress" && body.report_kind) {
        const { awards, report: submitted } = submittedReportRewards(before, next, userId, String(body.task_id));
        if (awards.length) {
          const rewards = awards.map(award => {
            const name = next.workflow?.reward_types.find(type => type.id === award.reward_type)?.name;
            return `${award.amount} ${name || t(`researchFlow.${award.reward_type}` as TranslationKey)}`;
          }).join(" · ");
          showToast(t("researchFlow.rewardToast", { rewards }));
        } else {
          showToast(t(submitted?.waive_reward ? "researchFlow.waivedToast" : "researchFlow.reportSavedToast"));
        }
        if (submitted) openTask(String(body.task_id), submitted.id);
      }
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        try { applyProject(await api.researchGet(before.id)); setError(t("research.changedRetry")); }
        catch { setError(t("research.failed")); }
      } else setError(e instanceof Error ? e.message : t("research.failed"));
      return false;
    } finally { endOperation(); }
  }

  async function createProject(body: ResearchDraft) {
    if (operation.current) return false;
    beginOperation();
    try {
      const created = await api.researchCreate(body);
      if (!sessionMatches()) return false;
      setList(items => [created, ...items]);
      setProject(created);
      openProject(created.id);
      return true;
    } catch (e) {
      let message = e instanceof Error ? e.message : t("research.failed");
      if (e instanceof ApiError && e.status === 403) {
        message = t("research.createDenied");
        try {
          const restriction = researchCreateRestriction(await api.getUserMe());
          if (restriction) message = t(restriction.key, restriction.values);
        } catch { /* Keep the access error. */ }
      }
      setError(message);
      return false;
    } finally { endOperation(); }
  }

  async function inviteMembers(ids: number[]) {
    if (!current || operation.current) return false;
    beginOperation();
    let next = current;
    try {
      for (const user_id of ids) {
        if (next.members.some(member => member.id === user_id) || next.pending_invitee_ids?.includes(user_id)) continue;
        next = await api.researchUpdate(next.id, next.revision, { action: "invite", user_id });
        if (!sessionMatches()) return false;
        applyProject(next);
      }
      showToast(t("researchWorkbench.invitationsSent"));
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        try { applyProject(await api.researchGet(next.id)); setError(t("research.changedRetry")); }
        catch { setError(t("research.failed")); }
      } else setError(e instanceof Error ? e.message : t("research.failed"));
      return false;
    } finally { endOperation(); }
  }

  function finishCalendarSetup() {
    setOnboarding(false);
    sessionStorage.removeItem(returnKey);
    setSearch(params => { params.delete("onboarding"); return params; }, { replace: true });
  }

  if (features.ready && !features.researchEnabled) return <Navigate replace to="/app/menu" />;
  const memberName = (value: number) => current?.members.find(member => member.id === value)?.name || `#${value}`;
  const inviteCandidates = current ? friends.filter(friend => !current.members.some(member => member.id === friend.user_id)).map(friend => ({
    id: friend.user_id, name: friend.name, avatar_uri: friend.avatar_uri, avatar_cache_key: friend.avatar_cache_key,
    avatar_frame_style: friend.avatar_frame_style, locked: current.pending_invitee_ids?.includes(friend.user_id), lockedLabel: t("research.invited"),
  })) : [];
  const activeProject = Boolean(id && !browsing);
  const title = current?.title || list.find(item => item.id === id)?.title || t("research.project");
  const bell = <ResearchBell count={signal.unread} open={() => setSearch(params => {
    params.set("inbox", "1");
    return params;
  })} />;
  const showInvite = () => { setError(""); setInviteOpen(true); };

  return <AppChrome title={t("research.title")} hideTopbar shellClassName="desktop-tab-shell research-workspace-shell">
    <section className="page-stack research-page research-direct-workspace">
      {activeProject ? <ResearchProjectHeader title={title} inbox={bell} disabled={!current}
        onBack={() => setBrowsing(true)} onMenu={() => showPanel("members")} onChat={() => setChatOpen(true)} />
        : <TabPageHeader title={t("researchWorkbench.projects")} actions={<>{bell}<HeaderIconButton label={t("research.create")} onClick={() => void startCreate()}>
          <span className="material-symbols-outlined" aria-hidden="true">add</span>
        </HeaderIconButton></>} />}

      <FloatingDrawerScope>
        <div className="research-project-surface">
          {loadError && <div className="research-workbench-error" role="alert"><span>{loadError}</span>
            <button className="ghost-button" type="button" onClick={() => setTick(count => count + 1)}>{t("common.retry")}</button>
          </div>}
          {!features.ready || (activeProject && loading && !current) || (!activeProject && listLoading)
            ? <ContentLoader label={t("common.loading")} rows={4} />
            : !activeProject ? <ResearchHome projects={list} selected={id} open={openProject} create={() => void startCreate()}
              openWork={(project, todo) => {
                setQueued({project, todo});
                openProject(project);
                if (id === project) { setLoading(true); setTick(n => n + 1); }
              }} />
            : current ? <>
              <div className="research-project-navigation">
                <PageTabs label={t("researchWorkbench.workspace")} value={tab} onChange={changeTab} items={tabs.map(value => ({
                  value, label: t(`lab.tab.${value}`),
                }))} />
              </div>
              {tab === "overview" && <ResearchOverview key={current.id} project={current} owner={owner} userId={userId}
                openMembers={() => showPanel("members")} openTasks={() => changeTab("tasks")} openTask={openTask} openTodo={openTodo}
                createTask={createTask} invite={showInvite} openResources={() => setResourceTarget({})} mutate={mutate} />}
              {tab === "calendar" && <ResearchCalendar key={`${current.id}:${meeting || ""}`} initialInvitation={meeting} project={current} userId={userId}
                onboarding={onboarding} onOnboarded={finishCalendarSetup} />}
              {tab === "tools" && <ResearchTools key={`${current.id}:${claim?.id || ""}:${rewards}`} initialRewards={rewards} project={current} owner={owner} userId={userId}
                busy={busy} mutate={mutate} mutationError={error} initialReimbursementId={claim?.id}
                onOpenComment={openTask} onResources={adding => setResourceTarget({ adding })} />}
              {tab === "tasks" && <div className={`research-task-layout${task ? " has-detail" : ""}`}>
                <ResearchTaskBrowser key={`${current.id}:${owner}`} project={current} taskId={taskId} owner={owner} userId={userId} open={openTask} create={createTask} />
                <article className="research-task-detail">
                  {task ? <ResearchComments key={task.id} focusProgressId={focusProgressId} project={current} task={task}
                    userId={userId} scope={scope} onScope={setScope} writable={writable && task.status === "active"} busy={busy} mutate={mutate} error={error}
                    send={(body, reply_to, response_to) => mutate({ action: "progress", task_id: task.id, body, reply_to, response_to })}
                    header={<>
                    <header className="research-task-heading">
                      <button className="ghost-button research-back" type="button" onClick={closeTask} aria-label={t("researchWorkbench.backToTasks")}>
                        <span className="material-symbols-outlined" aria-hidden="true">arrow_back</span>
                      </button>
                      <h2>{task.title}</h2>
                      <ReferenceShareButton key={`${current.id}:${task.id}`} reference={{ kind: "research_task", project_id: current.id, task_id: task.id }} />
                      {owner && writable && <HeaderIconButton label={t("researchFlow.edit")} onClick={() => { setEditingTask(true); showPanel("task"); }}>
                        <span className="material-symbols-outlined" aria-hidden="true">edit</span>
                      </HeaderIconButton>}
                    </header>
                    <div className="research-task-meta">
                      <span className="research-status" data-phase={taskPhase(task, today)}>{t(`researchWorkbench.phase.${taskPhase(task, today)}`)}</span>
                      <span><span className="material-symbols-outlined" aria-hidden="true">group</span>{task.assignees.map(memberName).join(" · ") || t("research.unassigned")}</span>
                      <span><span className="material-symbols-outlined" aria-hidden="true">date_range</span>
                        {researchDate(task.start, language)} · {task.end ? researchDate(task.end, language) : t("research.openEnd")}
                      </span>
                    </div>
                    </>}>
                    <section className="research-task-document">
                      <div className="research-task-document-actions">
                        <h3>{t("researchFlow.taskInstructions")}</h3>
                        <button type="button" className="ghost-button" onClick={() => setResourceTarget({ taskId: task.id })}>
                          <span className="material-symbols-outlined" aria-hidden="true">folder_open</span>{t("resources.task")}
                        </button>
                        {owner && writable && <button type="button" className="ghost-button" disabled={busy}
                          onClick={async () => {
                            if (!await mutate({ action: "task_status", task_id: task.id, status: task.status === "active" ? "archived" : "active" })) {
                              showToast(t("research.failed"), "error");
                            }
                          }}
                        >{t(task.status === "active" ? "researchWorkbench.archiveTask" : "researchWorkbench.reopenTask")}</button>}
                      </div>
                      {task.body && <div className="research-task-body"><Markdown body={task.body} /></div>}
                    </section>
                    <TaskChecklist task={task} project={current} busy={busy} mutate={mutate} userId={userId} owner={owner} />
                    <ResearchCurrentReport busy={busy} mutate={mutate} project={current} task={task} owner={owner} userId={userId}
                      onWrite={kind => { setError(""); setReport({ taskId: task.id, kind }); }}
                      onOpen={progressId => openTask(task.id, progressId)} />
                  </ResearchComments> : <QuietState icon="assignment" title={t(taskId ? "researchWorkbench.taskUnavailable" : "research.chooseTask")} />}
                </article>
              </div>}
            </> : !loading && <QuietState icon="science" title={t("researchWorkbench.projectUnavailable")}
              action={<button type="button" className="ghost-button" onClick={() => setBrowsing(true)}>{t("researchWorkbench.projects")}</button>} />}
        </div>
      </FloatingDrawerScope>

      <FloatingDrawerScope>
        {search.get("inbox") === "1" && <ResearchInbox scope={account} latest={signal.latest}
          close={() => setSearch(params => { params.delete("inbox"); return params; }, { replace: true })}
          open={item => {
            setBrowsing(false);
            if (item.project_id === id && (!current || current.revision < item.revision)) {
              setProject(null);
              setLoading(true);
              setTick(value => value + 1);
            }
            setSearch(noticeDestination(item), { replace: true });
          }} />}
        {resourceTarget && current && <ResearchResources focus={resourceTarget.focus} key={`${current.id}:${resourceTarget.taskId || ""}`}
          projectId={current.id} taskId={resourceTarget.taskId} members={current.members} initialAdd={resourceTarget.adding}
          title={resourceTarget.taskId ? t("resources.task") : t("resources.title")} onClose={() => setResourceTarget(null)} />}
        <SideDrawer historyKey="research-chat" className="research-chat-drawer" headerless floatingBack={false} fullscreen
          open={chatOpen && Boolean(current)} onClose={() => setChatOpen(false)} title={t("research.group")}>
          {chatOpen && current && <Suspense fallback={<ContentLoader label={t("common.loading")} />}>
            <EmbeddedChats embeddedChat={{ id: current.chat_id, onClose: () => setChatOpen(false), onProjectDetails: () => showPanel("members") }} />
          </Suspense>}
        </SideDrawer>
        <SideDrawer className="research-workflow-drawer" historyKey="research-members" open={panel === "members"} onClose={() => setPanel(null)} title={t("researchWorkbench.projectSettings")}>
          {error && <p className="research-error" role="alert">{error}</p>}
          {current && <ResearchProjectDetails project={current} owner={owner} busy={busy}
            onTitle={() => showPanel("title")} onDates={() => { setError(""); setDates({ from: current.start, to: current.end || "" }); }}
            onDescription={() => showPanel("description")} onMember={member => setMemberAction(member.id)} onAdd={showInvite}
            onRemove={() => setMemberPicker("remove")} onTransfer={() => setMemberPicker("transfer")}
            onChat={() => { setPanel(null); setChatOpen(true); }} onDanger={() => setConfirm({ action: owner ? "dissolve" : "leave" })}
            onStatus={async status => { if (!await mutate({ action: "settings", status })) throw new Error("Status update failed"); }} />}
        </SideDrawer>
        <SideDrawer showTitle className="research-workflow-drawer research-writing-drawer research-task-editor-drawer" historyKey="research-task-create" open={panel === "task"}
          onClose={() => { if (!busy) setPanel(null); }} title={t(editingTask ? "researchFlow.editTask" : "research.addTask")}>
          {current && <ResearchTaskEditor key={editingTask ? task?.id : "new"} project={current} task={editingTask ? task : undefined}
            busy={busy} error={error} onSave={async body => { const ok = await mutate(body); if (ok) setPanel(null); return ok; }} />}
        </SideDrawer>
        {memberPicker && current && <MemberPickerSheet title={t(memberPicker === "transfer" ? "research.transferOwner" : "research.remove")}
          members={current.members.filter(member => !member.owner)} initial={[]} limit={1} allowEmpty={false}
          actionLabel={t("common.next")} onClose={() => setMemberPicker(null)} onApply={ids => { setConfirm({ action: memberPicker, userId: ids[0] }); }} />}
        {inviteOpen && current && <MemberPickerSheet allowEmpty={false} title={t("research.invite")} initial={[]}
          actionLabel={t("research.sendInvitation")} error={error} members={inviteCandidates}
          onClose={() => setInviteOpen(false)} onApply={inviteMembers} />}
        <ActionSheet open={memberAction !== null} title={memberName(memberAction ?? 0)} onClose={() => setMemberAction(null)} actions={memberAction === null ? [] : [
          { key: "transfer", label: t("research.transfer"), disabled: busy, onSelect: () => { setError(""); setConfirm({ action: "transfer", userId: memberAction }); } },
          { key: "remove", label: t("research.remove"), danger: true, disabled: busy, onSelect: () => { setError(""); setConfirm({ action: "remove", userId: memberAction }); } },
        ]} />
        <ConfirmDialog open={Boolean(confirm)} title={confirm?.action === "transfer" ? t("research.transferConfirm", { name: memberName(confirm.userId) }) : t("research.confirm")}
          description={t(confirm?.action === "transfer" ? "research.transferHint" : "research.sensitive")}
          danger={confirm?.action !== "transfer"} busy={busy} onClose={() => { setConfirm(null); setError(""); }}
          onConfirm={() => {
            if (!confirm) return;
            void mutate({ action: confirm.action, ...("userId" in confirm ? { user_id: confirm.userId } : {}) }).then(ok => {
              if (!ok) return;
              setConfirm(null);
              setPanel(null);
              if (confirm.action === "transfer") showToast(t("research.transferred"));
            });
          }}>
          {error && <p className="research-error" role="alert">{error}</p>}
        </ConfirmDialog>
        <SideDrawer showTitle className="research-workflow-drawer research-writing-drawer" open={Boolean(report && reportTask)} historyKey="research-report"
          title={t(`researchFlow.${report?.kind || "daily"}`)} onClose={() => { if (!busy) setReport(null); }}>
          {current && report && reportTask && <ResearchReportForm
            key={`${reportTask.id}:${report.kind}:${current.workflow?.report_periods[report.kind]}`}
            project={current} task={reportTask} userId={userId} kind={report.kind} busy={busy} error={error}
            onSave={async body => { const ok = await mutate(body); if (ok) setReport(null); return ok; }} />}
        </SideDrawer>
        <SideDrawer className="research-workflow-drawer" open={panel === "title"} historyKey="research-title"
          title={t("research.name")} onClose={() => { if (!busy) setPanel(null); }}>
          {current && <form className="research-form" onSubmit={event => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void mutate({ action: "settings", title: data.get("title") }).then(ok => { if (ok) setPanel(null); });
          }}>
            <label>{t("research.name")}<input name="title" maxLength={50} required defaultValue={current.title} /></label>
            {error && <p role="alert">{error}</p>}
            <button className="button" disabled={busy}>{t("research.save")}</button>
          </form>}
        </SideDrawer>
        {panel === "description" && current && <MarkdownEditorDialog title={t("research.description")} initialValue={current.description}
          busy={busy} error={error} onClose={() => setPanel(null)}
          onSave={description => { void mutate({ action: "settings", description }).then(ok => { if (ok) setPanel(null); }); }} />}
        {panel === "create" && <ResearchCreateFlow busy={busy} error={error} onClose={() => setPanel(null)} onCreate={createProject} />}
        <ConfirmDialog open={Boolean(dates)} title={t("research.editDates")} description="" busy={busy} confirmLabel={t("research.save")}
          onClose={() => setDates(null)} onConfirm={() => {
            if (dates) void mutate({ action: "settings", start: dates.from, end: dates.to || null }).then(ok => { if (ok) setDates(null); });
          }}>
          {dates && <DateRangeField value={dates} onChange={setDates} />}
          {error && <p className="research-error" role="alert">{error}</p>}
        </ConfirmDialog>
      </FloatingDrawerScope>
    </section>
  </AppChrome>;
}
