import { useState } from "react";
import { useI18n } from "../lib/language";
import type { ResearchProject, ResearchTask } from "../lib/research";
import { researchDate } from "../lib/researchWorkbench";
import { ConfirmDialog } from "./ConfirmDialog";
import { SideDrawer } from "./SideDrawer";

export function TaskTemplatePicker({project, busy, dirty, apply}: {
  project: ResearchProject; busy: boolean; dirty: boolean; apply: (task: ResearchTask) => void;
}) {
  const {t, language} = useI18n();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string>();
  const source = project.tasks.find(task => task.id === selected);
  if (!project.tasks.length) return null;
  function close() {
    setSelected(undefined);
    setSearch("");
    setOpen(false);
  }
  const words = search.toLowerCase().trim().split(/\s+/);
  const names = new Map(project.members.map(person => [person.id, person.name]));
  const choices = open ? [...project.tasks].reverse().filter(task => {
    const text = [task.title, task.body, ...task.assignees.map(id => names.get(id))].join(" ").toLowerCase();
    return words.every(part => text.includes(part));
  }) : [];
  return <>
    <button type="button" className="research-inline-action lab-copy-task" disabled={busy} onClick={() => setOpen(true)}>
      <span className="material-symbols-outlined" aria-hidden="true">content_copy</span>{t("lab.reuseTask")}
    </button>
    <SideDrawer open={open} onClose={close} showTitle title={t("lab.reuseTask")} requireOpen
      historyKey="research-reuse-task" className="research-workflow-drawer">
      <div className="lab-picker-list">
        <p>{t("lab.reuseHint")}</p>
        <label className="research-task-search">
          <span className="material-symbols-outlined" aria-hidden="true">search</span>
          <input type="search" placeholder={t("lab.find")} aria-label={t("lab.find")}
            value={search} onKeyDown={e => { if (e.key === "Enter") e.preventDefault(); }}
            onChange={e => setSearch(e.target.value)} />
        </label>
        {choices.map(task => <button type="button" key={task.id} className="lab-template-row" onClick={() => {
          if (dirty) setSelected(task.id);
          else { apply(task); close(); }
        }}>
          <strong>{task.title}</strong>
          <small>{[researchDate(task.start, language), task.assignees.map(id => names.get(id)).filter(Boolean).join("、")].filter(Boolean).join(" · ")}</small>
          <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
        </button>)}
        {!choices.length && <p role="status">{t("lab.noMatches")}</p>}
      </div>
      <ConfirmDialog open={Boolean(source)} title={t("lab.replaceDraft")} description={source?.title ?? ""}
        confirmLabel={t("lab.reuseTask")} onClose={() => setSelected(undefined)}
        onConfirm={() => { if(source) apply(source); close(); }} />
    </SideDrawer>
  </>;
}
