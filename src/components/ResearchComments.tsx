import { useEffect, useRef, useState, type ReactNode } from "react";
import { ReportHistory } from "./ResearchReportHistory";
import { discussionWindow, pageThreads, filterDiscussion, type DiscussionFilter, matchesResearchDiscussion, researchDiscussionDay } from "../lib/researchDiscussion";
import { useResearchDraft } from "../lib/researchDraft";
import { researchDate, researchExcerpt } from "../lib/researchWorkbench";
import { useI18n, type TranslationKey } from "../lib/language";
import type { ResearchMember, ResearchProgress, ResearchProject, ResearchTask } from "../lib/research";
import type { SquareStatementCommentDTO, TinyUserDTO } from "../types";
import { CommentThread } from "./CommentThread";
import { ConfirmDialog } from "./ConfirmDialog";
import { Markdown } from "./ResearchMarkdown";
import { MarkdownInput } from "./ResearchMarkdownInput";
import { QuietState } from "./BoundaryState";
import { ReferenceShareButton } from "./ReferenceShareButton";
import { ResearchAwardForm } from "./ResearchAwardForm";
import { SelectControl, SettingRow, SettingSwitch } from "./SettingRow";
import { SideDrawer } from "./SideDrawer";
import { UserProfilePanel } from "./UserProfilePanel";
import type { ResearchMutation } from "./ResearchWorkflow";
import { useDiscussionReceipts } from "../lib/researchReceipts";
import "./ResearchComments.css";

type Send = (body: string, replyTo?: string, responseTo?: number) => Promise<boolean>;

export function ResearchComments({ account, project, task, userId, scope, onScope, writable, busy, send, header, children, mutate, focusProgressId, error }: {
  account: string; project: ResearchProject; task: ResearchTask; userId: number; scope: string; writable: boolean; busy: boolean;
  send: Send; mutate: ResearchMutation; header?: ReactNode; children?: ReactNode; focusProgressId?: string; error?: string;
  onScope: (value: string) => void;
}) {
  const { t, language } = useI18n();
  const [mode, setMode] = useState<DiscussionFilter>("all");
  const [keyword, setKeyword] = useState("");
  const [searching, setSearching] = useState(false);
  const [history,setHistory]=useState(false);
  const [anchor,setAnchor]=useState<string|undefined>(focusProgressId);
  const [jump,setJump]=useState(0);
  const [updates,markUpdates]=useState<string[]>([]);
  const previousEntries=useRef<Set<string>>();
  const scroll=useRef<HTMLDivElement>(null);
  useDiscussionReceipts(scroll, account, task.id, markUpdates);
  useEffect(()=>{
    const before=previousEntries.current;
    const ids=new Set(task.progress.map(row=>row.id));
    previousEntries.current=ids;
    if(!before)return;
    const arrived=task.progress.filter(row=>row.user_id!==userId&&!before.has(row.id));
    const bounds=scroll.current?.getBoundingClientRect();
    const hidden=arrived.filter(row=>{
      const node=document.getElementById("research-progress-"+row.id);
      const rect=node?.getBoundingClientRect();
      return !rect||!bounds||!!node?.closest('[aria-hidden="true"]')||rect.top<bounds.top||rect.bottom>bounds.bottom;
    });
    markUpdates(old=>[...hidden.map(row=>row.id),...old.filter(id=>ids.has(id))]);
  },[task.progress,userId]);
  const [pages,setPages]=useState({key:"",above:0,below:0});
  function resetFilters() {
    setDay("all");
    onScope("all");
    setMode("all");
    setKeyword("");
    setSearching(false);
    setFolded([]);
  }
  function locate(id:string){
    setHistory(false);resetFilters();setAnchor(id);setJump(value=>value+1);
    markUpdates(old=>old.filter(item=>item!==id));
  }
  const [day, setDay] = useState("all");
  const [editor, setEditor] = useState<{ replyTo?: string; editId?: string } | null>(null);
  const [deleting, setDeleting] = useState<ResearchProgress | null>(null);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [profile, setProfile] = useState<TinyUserDTO | null>(null);
  const [award, setAward] = useState<{ userId: number; sourceId: string; awardId?: string } | null>(null);
  const [folded, setFolded] = useState<number[]>([]);
  const revealMatches = Boolean(keyword.trim()) || mode==="myQuestions" || mode === "awaiting" || scope!=="all" || day!=="all";
  const [expanded, setExpanded] = useState<number | null>(null);
  const commentIds = useRef(new Map<string, number>());
  const owner = project.members.some(member => member.id === userId && member.owner);
  const items = [...task.progress].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const byId = new Map(items.map(entry => [entry.id, entry]));
  const members = new Map(project.members.map(member => [member.id, member]));
  const dayChoices = [...new Set(items.map(entry => researchDiscussionDay(entry.created_at)))].sort().reverse();
  const selectedDay = dayChoices.includes(day) ? day : "all";
  const belongs = (entry: ResearchProgress) =>
    filterDiscussion(entry, mode, userId, keyword) &&
    matchesResearchDiscussion(entry, selectedDay, scope === "all" ? null : Number(scope));

  const roots = new Map<string, string>();
  function rootOf(entry: ResearchProgress) {
    let current = entry;
    const visited = new Set<string>();
    while (current.reply_to && !visited.has(current.id)) {
      const known = roots.get(current.id);
      if (known) return known;
      const parent = byId.get(current.reply_to);
      if (!parent) break;
      visited.add(current.id);
      current = parent;
    }
    return current.id;
  }

  const byCommentId = new Map<number, ResearchProgress>();
  const replies = new Map<string, ResearchProgress[]>();
  for (const entry of items) {
    if (!commentIds.current.has(entry.id)) commentIds.current.set(entry.id, commentIds.current.size + 1);
    byCommentId.set(commentIds.current.get(entry.id)!, entry);
    const root = rootOf(entry);
    roots.set(entry.id, root);
    if (root === entry.id || !belongs(entry)) continue;
    const bucket = replies.get(root) ?? [];
    bucket.push(entry);
    replies.set(root, bucket);
  }
  const rootEntries = items.filter(entry => roots.get(entry.id) === entry.id && (belongs(entry) || replies.has(entry.id)));
  const person = (id: number): TinyUserDTO => {
    const member = members.get(id);
    return { user_id: id, name: member?.name || String(id), avatar_uri: member?.avatar_uri,
      avatar_cache_key: member?.avatar_cache_key, avatar_frame_style: member?.avatar_frame_style };
  };
  const dto = (entry: ResearchProgress): SquareStatementCommentDTO => {
    const root = roots.get(entry.id) ?? entry.id;
    const parent = entry.reply_to ? byId.get(entry.reply_to) : undefined;
    return { comment_id: commentIds.current.get(entry.id)!, statement_id: 0, user: person(entry.user_id), text: entry.body,
      created_at: Date.parse(entry.created_at) / 1000, edited_at: entry.edited_at ? Date.parse(entry.edited_at) / 1000 : null,
      like_count: 0, reply_count: 0, liked: false, can_edit: writable && entry.can_edit, can_delete: writable && Boolean(entry.can_delete),
      parent_id: root !== entry.id ? commentIds.current.get(root) : null, reply_to_user: parent ? person(parent.user_id) : null };
  };

  const rootId=anchor?roots.get(anchor):undefined;
  const focusedRoot=rootId?commentIds.current.get(rootId):undefined;
  const pageKey=JSON.stringify([mode,keyword,scope,selectedDay,anchor]);
  const page=pages.key===pageKey?pages:{key:pageKey,above:0,below:0};
  const focusIndex=mode==="all"&&!keyword.trim()&&scope==="all"&&selectedDay==="all"&&rootId
    ?rootEntries.findIndex(row=>row.id===rootId):0;
  const {start,end}=discussionWindow(rootEntries.length,focusIndex,page.above,page.below);
  useEffect(()=>{setAnchor(focusProgressId);},[focusProgressId]);
  useEffect(() => {
    const viewport = scroll.current;
    if (!anchor || !focusedRoot || !viewport) return;
    // Resolve both the previously open and the destination thread before measuring.
    viewport.dataset.locating = "true";
    resetFilters();
    setExpanded(focusedRoot);
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        const node = document.getElementById(`research-progress-${anchor}`);
        const position = node?.getBoundingClientRect();
        const bounds = viewport.getBoundingClientRect();
        delete viewport.dataset.locating;
        if (!position || !viewport.contains(node)) return;
        const offset = Math.max(12, (bounds.height - position.height) / 2);
        viewport.scrollTo({
          top: viewport.scrollTop + position.top - bounds.top - offset,
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        });
      });
    });
    return () => {
      delete viewport.dataset.locating;
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [anchor, focusedRoot, jump]);

  const target = editor?.replyTo ? byId.get(editor.replyTo) : undefined;
  const edited = editor?.editId ? byId.get(editor.editId) : undefined;
  const targets = project.members.filter(member => member.id !== userId && (owner ? !member.owner : member.owner));
  const bonuses = project.workflow?.comment_awards ?? [];
  const commentShare = (entry: SquareStatementCommentDTO) => {
    const progress = byCommentId.get(entry.comment_id)!;
    return <ReferenceShareButton className="research-comment-share" reference={{
      kind: progress.reply_to ? "research_reply" : "research_comment", project_id: project.id, task_id: task.id, progress_id: progress.id,
    }} />;
  };

  return <section className="research-task-comments">
    {header && <div className="research-task-sticky">{header}</div>}
    <div className="research-comments-scroll" ref={scroll}>
      {children}
      <div className="research-progress-head">
        <h2>{t("researchWorkbench.discussion")}</h2>
        {items.length > 0 && <div className="research-discussion-filter">
          <SelectControl compact label={t("researchFlow.memberFilter")} value={scope} onChange={onScope}
            options={[{ value: "all", label: t("researchWorkbench.everyone") },
              ...project.members.map(member => ({ value: String(member.id), label: member.name }))]} />
          {dayChoices.length > 1 && <SelectControl compact label={t("researchFlow.discussionDate")} value={selectedDay} onChange={setDay} options={[
            { value: "all", label: t("researchWorkbench.allDates") },
            ...dayChoices.map(value => ({ value, label: researchDate(value, language) })),
          ]} />}
        </div>}
      </div>
      {items.length > 0 && <div className="lab-discussions">
        <div className="lab-filters" role="group" aria-label={t("lab.threadFilter")}>
          {(["all","reports","awaiting","myQuestions"] as const).map(value => {
            const n = items.filter(item => filterDiscussion(item, value, userId, keyword) && matchesResearchDiscussion(item,selectedDay,scope==="all"?null:Number(scope))).length;
            if (!n && value !== mode) return null;
            return <button type="button" key={value} aria-pressed={mode === value} onClick={() => { setFolded([]); setMode(value); }}>
              {t(`lab.${value}`)} <span>{n}</span>
            </button>;
          })}
          <button type="button" aria-expanded={searching} className="lab-find-comments" aria-label={t("lab.findComments")}
            onClick={() => { setSearching(!searching); setKeyword(""); }}>
            <span className="material-symbols-outlined" aria-hidden="true">{searching ? "close" : "search"}</span>
          </button>
        </div>
        {mode==="reports"&&<button type="button" className="research-inline-action lab-see-reports" onClick={()=>setHistory(true)}>
          <span className="material-symbols-outlined" aria-hidden="true">history</span>{t("lab.history")}
        </button>}
        {searching && <label className="research-task-search">
          <span className="material-symbols-outlined" aria-hidden="true">search</span>
          <input autoFocus type="search" placeholder={t("lab.findComments")} aria-label={t("lab.findComments")}
            value={keyword} onChange={event => { setFolded([]); setKeyword(event.target.value); }} />
        </label>}
      </div>}
      <div className="square-comment-list">
        {start>0&&<button className="ghost-button lab-thread-more" type="button" onClick={()=>setPages({...page,above:page.above+pageThreads})}>
          {t("lab.loadRecent",{count:start})}
        </button>}
        {rootEntries.slice(start,end).map(entry => {
          const root = dto(entry);
          const thread = [...(replies.get(entry.id) ?? [])].reverse().map(dto);
          return <CommentThread key={entry.id} comment={{ ...root, replies: thread, reply_count: thread.length }}
            canInteract={writable} authorAccessory={commentShare} expanded={revealMatches ? !folded.includes(root.comment_id) : expanded === root.comment_id}
            onToggleReplies={id => {
              if (revealMatches) setFolded(ids => ids.includes(id) ? ids.filter(n => n !== id) : [...ids, id]);
              else setExpanded(previous => previous === id ? null : id);
            }}
            onEdit={comment => {
              const item = byCommentId.get(comment.comment_id);
              if (!busy && item?.can_edit) setEditor({ editId: item.id });
            }}
            onDelete={comment => {
              const item = byCommentId.get(comment.comment_id);
              if (!busy && item?.can_delete) {
                setDeleteFailed(false);
                setDeleting(item);
              }
            }}
            onOpenProfile={setProfile} onReply={comment => {
              const source = byCommentId.get(comment.comment_id);
              if (!source) return;
              setExpanded(root.comment_id);
              setEditor({ replyTo: source.id });
            }}
            renderContent={comment => {
              const item = byCommentId.get(comment.comment_id)!;
              const reply=item.resolved_reply_id;
              const awards = bonuses.filter(bonus => bonus.source_id === item.id);
              return <div id={`research-progress-${item.id}`}
                className={`research-comment-anchor${anchor === item.id ? " is-highlighted" : ""}${item.report_kind ? " is-report" : ""}`}>
                <div className="research-flow-metadata">
                  {!belongs(item) && <small>{t("researchFlow.replyContext")}</small>}
                  {item.report_kind && <>
                    <strong>{t(`researchFlow.${item.report_kind}`)}</strong>
                    {item.period_start && <small>{researchDate(item.period_start, language)}</small>}
                    {item.report_kind === "daily" && Boolean(item.ai_slots || item.thinking_slots) &&
                      <small>{t("researchFlow.aiTime")} {(item.ai_slots || 0) / 2}h · {t("researchFlow.thinkingTime")} {(item.thinking_slots || 0) / 2}h</small>}
                    {item.waive_reward && <small>{t("researchFlow.waived")}</small>}
                  </>}
                  {item.response_to && <strong className={`research-answer-status ${item.resolved_at ? "is-resolved" : "is-pending"}`}>
                    {t(item.resolved_at ? "researchFlow.answered" : "researchFlow.response")} · {person(item.response_to).name}
                  </strong>}
                  {reply&&byId.has(reply)&&<button className="lab-jump-response" type="button"
                    onClick={event=>{event.stopPropagation();locate(reply);}}>{t("lab.seeAnswer")}
                    <span className="material-symbols-outlined" aria-hidden="true">subdirectory_arrow_right</span>
                  </button>}
                </div>
                <Markdown body={comment.text} />
                {(awards.length > 0 || owner && writable && item.user_id !== userId) && <div className="research-note-awards">
                  {awards.map(bonus => <small key={bonus.id}>+{bonus.amount} {project.workflow?.reward_types.find(reward => reward.id === bonus.reward_type)?.name ||
                    t(`researchFlow.${bonus.reward_type}` as TranslationKey)} · {bonus.reason}</small>)}
                  {owner && writable && item.user_id !== userId && <button type="button" className="research-inline-action" disabled={busy}
                    onClick={() => setAward({ userId: item.user_id, sourceId: item.id, awardId: awards[0]?.id })}>
                    {t(awards.length ? "researchFlow.editBonus" : "researchFlow.award")}
                  </button>}
                </div>}
              </div>;
            }} />;
        })}
        {end<rootEntries.length&&<button className="ghost-button lab-thread-more" type="button" onClick={()=>setPages({...page,below:page.below+pageThreads})}>
          {t("lab.loadEarlier",{count:rootEntries.length-end})}
        </button>}
      </div>
      {!rootEntries.length && <QuietState icon="forum"
        title={t(task.progress.length ? "researchWorkbench.noMatchingUpdate" : "research.noProgress")}
        description={task.progress.length ? undefined : t("researchWorkbench.firstUpdateHint")}
        action={items.length ? <button className="ghost-button" type="button" onClick={resetFilters}>{t("lab.clearFilters")}</button> : undefined} />}
    </div>

    {history&&<ReportHistory task={task} members={project.members} viewer={userId} close={()=>setHistory(false)}
      locate={locate}/>}
    {updates.length>0&&<div className="lab-discussion-arrival">
      <button type="button" onClick={()=>locate(updates[updates.length-1])} aria-live="polite">
        <span className="material-symbols-outlined" aria-hidden="true">forum</span>
        {t("lab.newDiscussion",{count:updates.length})}
      </button>
      <button type="button" aria-label={t("common.close")} onClick={()=>markUpdates([])}>
        <span className="material-symbols-outlined" aria-hidden="true">close</span>
      </button>
    </div>}
    {writable && <div className="research-compose-dock">
      <button type="button" className="button" disabled={busy} onClick={() => setEditor({})}>
        <span className="material-symbols-outlined" aria-hidden="true">edit_note</span>{t("researchWorkbench.writeUpdate")}
      </button>
    </div>}
    <SideDrawer requireOpen className="research-workflow-drawer research-writing-drawer" showTitle historyKey="research-write-update" open={Boolean(editor) && writable && (!editor?.editId || Boolean(edited))}
      title={t(edited ? "research.editProgress" : target ? "researchWorkbench.publishReply" : "researchWorkbench.writeUpdate")} onClose={() => { if (!busy) setEditor(null); }}>
      {editor && <ResearchNoteEditor key={editor.editId || editor.replyTo || "update"}
        draftKey={`note:${userId}:${project.id}:${task.id}:${editor.editId ? `edit:${editor.editId}` : editor.replyTo || ""}`}
        task={task} target={target} targetName={target ? person(target.user_id).name : undefined} targets={edited ? [] : targets} edited={edited}
        owner={owner} busy={busy} error={error} onSend={async (body, recipient) => {
          const ok = edited
            ? await mutate({ action: "progress_edit", task_id: task.id, progress_id: edited.id, body })
            : await send(body, editor.replyTo, recipient);
          if (ok) {
            resetFilters();
            setAnchor(target?.id??edited?.id);
            if (target) setExpanded(commentIds.current.get(roots.get(target.id) ?? target.id) ?? null);
            setEditor(null);
          }
          return Boolean(ok);
        }} />}
    </SideDrawer>
    <ConfirmDialog open={Boolean(deleting)} busy={busy} danger title={t("research.deleteProgress")}
      description={t(deleting?.report_kind ? "research.deleteReportHint" : "research.deleteProgressHint")}
      confirmLabel={t("common.delete")} onClose={() => { if (!busy) setDeleting(null); }}
      onConfirm={async () => {
        if (!deleting || busy) return;
        setDeleteFailed(false);
        const ok = await mutate({ action: "progress_delete", task_id: task.id, progress_id: deleting.id });
        if (ok) setDeleting(null);
        else setDeleteFailed(true);
      }}>
      {deleteFailed && <p role="alert" className="research-form-error">{error || t("research.failed")}</p>}
    </ConfirmDialog>
    <SideDrawer requireOpen className="research-workflow-drawer" open={Boolean(award)} historyKey="research-comment-award"
      title={t("researchFlow.award")} onClose={() => { if (!busy) setAward(null); }}>
      {award && <ResearchAwardForm key={award.awardId || award.sourceId} award={bonuses.find(item => item.id === award.awardId)}
        project={project} userId={award.userId} sourceId={award.sourceId} busy={busy} mutate={mutate} onDone={() => setAward(null)} />}
    </SideDrawer>
    <SideDrawer requireOpen headerless historyKey="research-comment-profile" open={Boolean(profile)} onClose={() => setProfile(null)} title={t("profile.details")}>
      {profile && <UserProfilePanel userId={profile.user_id} initialUser={profile} />}
    </SideDrawer>
  </section>;
}

function ResearchNoteEditor({ draftKey, task, target, targetName, targets, edited, owner, busy, error, onSend }: {
  draftKey: string; task: ResearchTask; target?: ResearchProgress; targetName?: string; targets: ResearchMember[];
  edited?: ResearchProgress; owner: boolean; busy: boolean; error?: string; onSend: (body: string, recipient?: number) => Promise<boolean>;
}) {
  const { t } = useI18n();
  const [body, setBody] = useResearchDraft(draftKey, edited?.body);
  const [storedTarget,rememberTarget]=useResearchDraft(draftKey+":recipient");
  const [request, setRequest] = useState(()=>targets.some(member=>member.id===Number(storedTarget)));
  const [failed, setFailed] = useState(false);
  const [recipient, setRecipient] = useState(() => storedTarget || String(targets.find(member => member.id === target?.user_id)?.id || targets[0]?.id || ""));
  const recipientId = targets.some(member => member.id === Number(recipient)) ? Number(recipient) : undefined;
  return <form className="research-form research-note-form" onSubmit={async event => {
    event.preventDefault();
    if (busy || !body.trim() || (request&&!recipientId)) return;
    setFailed(false);
    const ok = await onSend(body, request ? recipientId : undefined);
    if (ok) {setBody("");rememberTarget("");}
    else setFailed(true);
  }}>
    <div className="research-report-context"><strong>{task.title}</strong></div>
    {target && <blockquote className="research-note-context"><strong>{targetName}</strong><small>{researchExcerpt(target)}</small></blockquote>}
    <MarkdownInput value={body} onChange={setBody} rows={8} required mobileImmersive={false} workspace />
    {targets.length > 0 && <SettingRow title={t(owner ? "researchFlow.needsAnswer" : "researchFlow.askMentor")} trailing={
      <SettingSwitch label={t(owner ? "researchFlow.needsAnswer" : "researchFlow.askMentor")} checked={request} onChange={value=>{setRequest(value);rememberTarget(value?recipient:"");}} disabled={busy} />
    } />}
    {request && targets.length > 1 && <SelectControl label={t("researchFlow.answerTarget")} value={String(recipientId ?? "")}
      onChange={value=>{setRecipient(value);rememberTarget(value);}} options={targets.map(member => ({ value: String(member.id), label: member.name }))} disabled={busy} />}
    {failed && <p role="alert" className="research-form-error">{error || t("research.failed")}</p>}
    <footer className="research-task-editor-footer">
      <button className="button" disabled={busy || !body.trim() || (request&&!recipientId)} type="submit">{t(busy ? "common.processing" : edited ? "common.save" : target ? "researchWorkbench.publishReply" : "researchWorkbench.publishUpdate")}</button>
    </footer>
  </form>;
}
