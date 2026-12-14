import { useRef, useState } from "react";
import { useClaimExitGuard, useClaimChanges } from "./ResearchClaimGuard";
import { WorkDocuments, WorkFiles } from "./ResearchDeliveryDocuments";
import { uploadMessageMedia } from "../lib/messageUpload";
import { useI18n } from "../lib/language";
import type { ResearchTask, ResearchProject, ResearchDelivery } from "../lib/research";
import type { ResearchMutation } from "./ResearchWorkflow";
import { showToast } from "../lib/toast";
import { researchToday } from "../lib/researchWorkbench";
import { SideDrawer } from "./SideDrawer";
import { PlainAvatar } from "./UserAvatar";
import { Markdown } from "./ResearchMarkdown";
import "./ResearchDelivery.css";

type Context = { project: ResearchProject; task: ResearchTask; owner: boolean; userId: number };

function status(row?: ResearchDelivery) {
  if (!row) return "lab.deliveryNew";
  if (row.closed_at) return "lab.deliveryClosed";
  return row.status === "pending" ? "lab.deliverySent" : row.status === "accepted" ? "lab.deliveryPassed" : "lab.reviseWork";
}

function submissions({project, task, owner, userId}: Context) {
  const history = task.deliveries || [];
  const roster = project.members.filter(m => !m.owner && task.assignees.includes(m.id) && (owner || m.id === userId));
  function latest(id: number) {
    return history.find(row => row.user_id === id && !row.closed_at);
  }
  const entries = roster.map(member => ({ member, entry: latest(member.id) }));
  return { history, entries, latest };
}

export function DeliveryLink(props: Context & { open: () => void }) {
  const { t } = useI18n();
  const { history, entries } = submissions(props);
  if (!history.length && (!props.task.requires_review || !entries.length)) return null;
  const pending = entries.filter(row => row.entry?.status === "pending").length;
  const accepted = entries.filter(row => row.entry?.status === "accepted").length;
  const current = entries[0]?.entry;
  const label = !props.task.requires_review || !entries.length ? t("lab.deliveryHistory")
    : props.owner ? pending ? t("lab.deliveryWaiting", {count: pending}) : t("lab.deliveryRoster", {count:accepted, total: entries.length})
    : t(status(current));
  return <button className="lab-delivery-link" type="button" onClick={props.open}>
    <span className="material-symbols-outlined" aria-hidden="true">fact_check</span>
    <b>{t("lab.delivery")}</b>
    <span>{label}</span>
    <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
  </button>;
}

export function DeliveryDrawer({ account, focus, busy, error, mutate, close, ...props }: Context & {
  account: string;
  focus?: string; busy: boolean; error: string; mutate: ResearchMutation; close: () => void;
}) {
  const { project, task, owner, userId } = props;
  const { t, language } = useI18n();
  const { history, entries, latest } = submissions(props);
  const focused = history.find(item => item.id === focus);
  const [hasFiles, setHasFiles] = useState(false);
  const [uploading, setUploading] = useState(false);
  const guard = useClaimExitGuard(hasFiles, true);
  const [selected, select] = useState(owner ? focused?.user_id : userId);
  const active = !!selected && task.requires_review && entries.some(row => row.member.id === selected);
  const current = selected ? latest(selected) : undefined;
  const writable = active && task.status === "active" && project.status === "active" && !current?.closed_at;
  const submit = writable && !owner && (!current || current.status === "changes");
  const review = writable && owner && current?.status === "pending";
  const previous = history.filter(row => row.user_id === selected && row.id !== current?.id);
  const member = project.members.find(row => row.id === selected);
  const time = new Intl.DateTimeFormat(language, {dateStyle: "medium", timeStyle: "short"});
  const started = task.start <= (project.workflow?.report_periods.daily || researchToday());
  const oldIds = [...new Set(history.map(row => row.user_id))].filter(id => !entries.some(row => row.member.id === id));
  const name = (id: number) => project.members.find(row => row.id === id)?.name || "#" + id;
  const render = (entry: ResearchDelivery) => <article key={entry.id} data-status={entry.status}>
    <header><b>{t(status(entry))}</b><time>{time.format(new Date(entry.created_at))}</time></header>
    <Markdown body={entry.body}/>
    <WorkDocuments project={project.id} task={task.id} entry={entry.id} files={entry.files}/>
    {entry.reviewed_at && <section>
      <header><b>{entry.reviewer_id ? name(entry.reviewer_id) : t("lab.deliveryReview")}</b>
        <time>{time.format(new Date(entry.reviewed_at))}</time></header>
      {entry.note ? <Markdown body={entry.note}/> : <span>{t(entry.status === "accepted" ? "lab.deliveryPassed" : "lab.reviseWork")}</span>}
      <WorkDocuments project={project.id} task={task.id} entry={entry.id} files={entry.feedback}/>
    </section>}
  </article>;
  return <SideDrawer open showTitle className="research-workflow-drawer research-writing-drawer" historyKey="research-delivery"
    title={t("lab.delivery")} onClose={() => { if (!busy && !uploading) guard.leave(close); }}>
    {guard.dialog}
    <div className="lab-delivery">
      <h2>{task.title}</h2>
      {!selected && owner ? <div className="lab-submissions">
        {[...entries].sort((a,b) => Number(b.entry?.status === "pending") - Number(a.entry?.status === "pending")).map(({member,entry}) =>
          <button type="button" key={member.id} disabled={!entry && !history.some(row => row.user_id === member.id)}
            onClick={() => select(member.id)}>
            <PlainAvatar className="lab-portrait" name={member.name} uri={member.avatar_uri} cacheKey={member.avatar_cache_key}/>
            <b>{member.name}</b><small data-status={entry?.status}>{t(status(entry))}</small>
            <span className="material-symbols-outlined" aria-hidden="true">{entry ? "chevron_right" : ""}</span>
          </button>)}
        {oldIds.map(id => <button type="button" key={id} onClick={() => select(id)}>
          <span className="material-symbols-outlined" aria-hidden="true">history</span>
          <b>{name(id)}</b><small>{t("lab.deliveryHistory")}</small>
          <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
        </button>)}
      </div> : <>
        {owner && <header><b>{member?.name || name(selected!)}</b>
          <button type="button" className="research-inline-action" disabled={busy || uploading} onClick={() => guard.leave(() => select(undefined))}>{t("lab.showWork")}</button>
        </header>}
        {focused && focused.user_id === selected && current && focused.id !== current.id && <p>{t("lab.reviewEarlier")}</p>}
        {current && render(current)}
        {submit && !started && <p>{t("lab.reviewFirst")}</p>}
        {((submit && started) || review) && <DecisionForm key={String(selected) + (current?.id || "")}
          storageKey={["research", "work", project.id, task.id, userId, current?.id || "initial"].join(":")}
          review={!!review} revise={!!submit && !!current} busy={busy} error={error}
          account={account} onDirty={setHasFiles} onBusy={setUploading}
          save={async (body, files, result) => {
            const ok = await mutate(review ? {action: "review_delivery", task_id: task.id, delivery_id: current!.id, result, note: body, files}
              : {action: "submit_delivery", task_id: task.id, body, files});
            if (ok) { showToast(t(review ? "lab.decisionSent" : "lab.deliverySuccess")); close(); }
            return Boolean(ok);
          }}/>}
        {previous.length > 0 && <details className="lab-delivery-history">
          <summary>{t("lab.deliveryHistory")} · {previous.length}</summary>
          {previous.map(render)}
        </details>}
      </>}
    </div>
  </SideDrawer>;
}

function DecisionForm({ storageKey, account, onDirty, onBusy, review, revise, busy, error, save }: {
  account: string; onDirty: (dirty: boolean) => void; onBusy: (uploading: boolean) => void;
  storageKey: string; review: boolean; revise: boolean; busy: boolean; error: string;
  save: (text: string, files: number[], result?: "accepted" | "changes") => Promise<boolean>;
}) {
  const { t } = useI18n();
  const [body, setBody] = useState(() => {
    try { return sessionStorage.getItem(storageKey) ?? ""; } catch { return ""; }
  });
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<number>();
  const [warning, setWarning] = useState("");
  const uploaded = useRef(new WeakMap<File, number>());
  const locked = busy || progress !== undefined;
  useClaimChanges(files.length > 0, onDirty);
  const max = review ? 2000 : 4000;
  function edit(text: string) {
    setBody(text);
    try {
      if (text) sessionStorage.setItem(storageKey, text);
      else sessionStorage.removeItem(storageKey);
    } catch { /* Editing is still available in private mode. */ }
  }
  async function send(result?: "accepted" | "changes") {
    if (locked || (!body.trim() && result !== "accepted")) return;
    setWarning("");
    setProgress(0);
    onBusy(true);
    try {
      const ids: number[] = [];
      for (const file of files) {
        let id = uploaded.current.get(file);
        if (id === undefined) {
          const result = await uploadMessageMedia(file, "file",
            value => setProgress((ids.length + value) / files.length), undefined, account);
          id = result.resource.resource_id;
          uploaded.current.set(file, id);
        }
        if (ids.includes(id)) { setWarning(t("lab.workDuplicate")); return; }
        ids.push(id);
      }
      if (await save(body.trim(), ids, result)) {
        try { sessionStorage.removeItem(storageKey); } catch { /* Storage disabled. */ }
      }
    } catch { setWarning(t("lab.workRetry")); }
    finally { setProgress(undefined); onBusy(false); }
  }
  return <div className="lab-review-form">
    <label>{t(review ? "lab.deliveryReview" : revise ? "lab.deliveryUpdate" : "lab.deliver")}
      <textarea rows={review ? 4 : 7} value={body} maxLength={max} disabled={locked} onChange={e => edit(e.target.value)}
        placeholder={t(review ? "lab.deliveryMessage" : "lab.deliveryPlaceholder")}/>
    </label>
    <small>{t("lab.workPrivate")} <span>{body.length} / {max}</span></small>
    <WorkFiles files={files} update={next => { setFiles(next); setWarning(""); }} disabled={locked} review={review}/>
    {files.length > 0 && progress !== undefined && <small role="status">{t("lab.workUpload", { percent: Math.round(progress * 100) })}</small>}
    {warning && <div role="alert" className="research-error">{warning}</div>}
    {error && <div role="alert" className="research-error">{error}</div>}
    <footer>
      {review && <button type="button" className="ghost-button" disabled={locked || !body.trim()} onClick={() => void send("changes")}>{t("lab.returnWork")}</button>}
      <button type="button" className="button" disabled={locked || (!review && !body.trim())} onClick={() => void send(review ? "accepted" : undefined)}>
        {t(review ? "lab.acceptWork" : revise ? "lab.deliveryUpdate" : "lab.deliver")}
      </button>
    </footer>
  </div>;
}
