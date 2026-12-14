import { useRef, useState } from "react";
import { useI18n } from "../lib/language";
import { stepProgress } from "../lib/researchDesk";
import type { ResearchProject, ResearchTask } from "../lib/research";
import { showToast } from "../lib/toast";
import type { ResearchMutation } from "./ResearchWorkflow";

export type DraftStep = { id?: string; key: number; title: string };

export function StepEditor({ steps, change, busy }: {
  steps: DraftStep[]; change: (rows: DraftStep[]) => void; busy: boolean;
}) {
  const { t } = useI18n();
  const container = useRef<HTMLDivElement>(null);
  const [removed, setRemoved] = useState<{ step: DraftStep; index: number }>();
  const next = useRef(Math.max(0, ...steps.map(s => s.key)) + 1);
  function add() {
    if (steps.length >= 24 || busy) return;
    change([...steps, { key: next.current++, title: "" }]);
    requestAnimationFrame(() => container.current?.querySelectorAll("input")[steps.length]?.focus());
  }
  return <div className="lab-step-editor" ref={container}>
    {steps.map((step, index) => <div className="lab-step-field" key={step.key}>
      <span>{index + 1}</span>
      <input value={step.title} disabled={busy} maxLength={100} placeholder={t("lab.stepHint")}
        aria-label={t("lab.stepNumber", { n: index + 1 })}
        onKeyDown={event => {
          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
          event.preventDefault();
          if (index === steps.length - 1 && step.title.trim()) add();
          else container.current?.querySelectorAll("input")[index + 1]?.focus();
        }}
        onChange={event => change(steps.map(row => row === step ? { ...row, title: event.target.value } : row))} />
      <button type="button" aria-label={t("lab.removeStep", { n: index + 1 })} disabled={busy}
        onClick={() => { setRemoved({ step, index }); change(steps.filter(row => row !== step)); }}>
        <span className="material-symbols-outlined" aria-hidden="true">close</span>
      </button>
    </div>)}
    <div className="lab-step-tools">
      <button type="button" className="research-inline-action" disabled={busy || steps.length >= 24} onClick={add}>
        <span className="material-symbols-outlined" aria-hidden="true">add</span>{t("lab.addStep")}
      </button>
      {removed && steps.length < 24 && <button type="button" className="research-inline-action" disabled={busy} onClick={() => {
        const rows = steps.slice();
        rows.splice(removed.index, 0, removed.step);
        change(rows);
        setRemoved(undefined);
      }}>{t("lab.undo")}</button>}
    </div>
  </div>;
}

export function StepMeter({ task }: { task: ResearchTask }) {
  const { t } = useI18n();
  const { done, total } = stepProgress(task);
  return total ? <span className="lab-meter">
    <progress value={done} max={total} aria-label={t("lab.steps")} />
    <span>{done}/{total}</span>
  </span> : null;
}

export function TaskChecklist({ project, task, userId, owner, mutate, busy }: {
  project: ResearchProject; task: ResearchTask; userId: number; owner: boolean; mutate: ResearchMutation; busy: boolean;
}) {
  const { t } = useI18n();
  const [pending, setPending] = useState<string>();
  const writable = project.status === "active" && task.status === "active" && (owner || task.assignees.includes(userId));
  if (!task.steps?.length) return null;
  return <section className="lab-steps">
    <header><h3>{t("lab.steps")}</h3><StepMeter task={task} /></header>
    {task.steps.map(step => {
      const actor = step.done && project.members.find(member => member.id === step.changed_by);
      return <label key={step.id} data-complete={step.done}>
        <input type="checkbox" checked={step.done} disabled={busy || Boolean(pending) || !writable}
          onChange={async () => {
            setPending(step.id);
            try {
              const saved = await mutate({ action: "task_step", task_id: task.id, step_id: step.id, done: !step.done });
              if (!saved) showToast(t("lab.stepFailed"), "error");
            } finally { setPending(undefined); }
          }} />
        <span>{step.title}</span>
        {pending === step.id ? <small role="status">{t("common.processing")}</small> : actor && <small>{actor.name}</small>}
      </label>;
    })}
  </section>;
}
