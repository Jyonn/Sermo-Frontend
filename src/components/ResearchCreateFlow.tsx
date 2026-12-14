import { useState } from "react";
import { useI18n } from "../lib/language";
import { researchToday } from "../lib/researchWorkbench";
import { useResearchDraft } from "../lib/researchDraft";
import { DateRangeField } from "./DateRangeField";
import { MarkdownInput } from "./ResearchMarkdownInput";
import { SideDrawer } from "./SideDrawer";

export type ResearchDraft = { title: string; start: string; end: string | null; description: string };

function readProjectDraft(saved: string): ResearchDraft | undefined {
  if (!saved) return;
  try {
    const draft = JSON.parse(saved);
    const date = /^\d{4}-\d{2}-\d{2}$/;
    if (typeof draft?.title === "string" && typeof draft.description === "string" &&
        date.test(draft.start) && (draft.end === null || date.test(draft.end))) return draft;
  } catch { /* Ignore damaged local drafts. */ }
}

export function ResearchCreateFlow({ account, busy, error, onClose, onCreate }: {
  account: string; busy: boolean; error: string; onClose: () => void; onCreate: (draft: ResearchDraft) => Promise<boolean>;
}) {
  const { t } = useI18n();
  const [saved, save] = useResearchDraft(`create:${account}`);
  const [previous] = useState(() => readProjectDraft(saved));
  const [restored, setRestored] = useState(Boolean(previous));
  const empty = () => ({ title: "", description: "", start: researchToday(), end: null });
  const [draft, setDraft] = useState<ResearchDraft>(() => previous ?? empty());
  const { title, description, start, end } = draft;
  function edit(patch: Partial<ResearchDraft>) {
    if (busy) return;
    const next = { ...draft, ...patch };
    setDraft(next);
    save(next.title || next.description || next.start !== researchToday() || next.end ? JSON.stringify(next) : "");
  }

  return <SideDrawer open showTitle className="research-workflow-drawer research-writing-drawer research-task-editor-drawer"
    historyKey="research-create-project" title={t("research.create")} onClose={() => { if (!busy) onClose(); }}>
    <form className="research-form research-task-editor" onSubmit={event => {
      event.preventDefault();
      if (!title.trim() || busy) return;
      void onCreate({ ...draft, title: title.trim() }).then(created => { if (created) save(""); });
    }}>
      <div className="research-task-editor-fields">
        <div className="research-task-title-field">
          <label htmlFor="lab-project-title">{t("lab.projectTitle")}</label>
          <input id="lab-project-title" name="title" value={title} onChange={event => edit({ title: event.target.value })}
            placeholder={t("lab.projectExample")} required maxLength={50} disabled={busy} />
          {restored && <span className="lab-restored" role="status">{t("lab.restored")}
            <button type="button" disabled={busy} onClick={() => { edit(empty()); setRestored(false); }}>{t("lab.discard")}</button>
          </span>}
        </div>
        <DateRangeField compact value={{ from: start, to: end || "" }} onChange={range => edit({ start: range.from, end: range.to || null })} />
        <section className="research-task-description-field">
          <h3>{t("researchWorkbench.optionalDescription")}</h3>
          <MarkdownInput value={description} onChange={value => edit({ description: value })} rows={5} mobileImmersive={false} workspace />
        </section>
        <small className="lab-create-tip">{t("lab.createdGroup")}</small>
      </div>
      <footer className="research-task-editor-footer">
        {error && <p className="research-form-error" role="alert">{error}</p>}
        <button className="button" type="submit" disabled={busy || !title.trim()}>{t(busy ? "common.processing" : "research.create")}</button>
      </footer>
    </form>
  </SideDrawer>;
}
