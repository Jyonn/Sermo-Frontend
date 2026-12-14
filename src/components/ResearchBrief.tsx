import { useState } from "react";
import { useI18n } from "../lib/language";
import { copyText } from "../lib/presentation";
import type { ResearchMember, ResearchProject } from "../lib/research";
import { briefExcerpt, type researchBrief } from "../lib/researchWorkbench";
import { showToast } from "../lib/toast";
import { PageTabs } from "./PageTabs";
import { SideDrawer } from "./SideDrawer";
import { PlainAvatar } from "./UserAvatar";

type Section = "submitted" | "missing" | "questions";
type Line = { member: ResearchMember; text: string; target?: string; progress?: string };
type Group = { task: { id: string; title: string }; subtitle: string; lines: Line[] };

export function ResearchBrief({ project, today, brief, close, open }: {
  project: ResearchProject; today: string; brief: ReturnType<typeof researchBrief>;
  close: () => void; open: (id: string, progress?: string) => void;
}) {
  const { t } = useI18n();
  const { batches, total, done, questions } = brief;
  const [section, select] = useState<Section>(done ? "submitted" : questions.length ? "questions" : "missing");
  const [limit, setLimit] = useState(10);
  const counts = { submitted: done, missing: total - done, questions: questions.length };
  const groups: Group[] = [];
  if (section === "questions") {
    const byTask = new Map<string, Group>();
    for (const {task, entry, target, author} of questions) {
      const group = byTask.get(task.id) ?? { task, subtitle: "", lines: [] as Line[] };
      group.lines.push({ member: author, target: target.name, text: briefExcerpt(entry), progress: entry.id });
      byTask.set(task.id, group);
    }
    groups.push(...byTask.values());
  } else {
    for (const { task, submitted, pending, kind } of batches) {
      const roster = section === "submitted" ? submitted : pending;
      if (!roster.length) continue;
      groups.push({ task, subtitle: t(`researchFlow.${kind}`) + " · " + project.workflow!.report_periods[kind],
        lines: roster.map(({ member, report, removed }) => ({
          member, progress: report?.id,
          text: removed ? t("researchWorkbench.reportBodyRemoved") : report ? briefExcerpt(report) : "",
        })) });
    }
  }
  const label = t(`lab.${section}`);
  const person = (line: Line) => line.member.name + (line.target ? " → " + line.target : "");
  async function copy() {
    const result = await copyText([project.title + " · " + today, label + " (" + counts[section] + ")",
      ...groups.map(group => [group.task.title, group.subtitle,
        ...group.lines.map(line => [person(line), line.text].filter(Boolean).join(" · "))].filter(Boolean).join("\n")),
    ].join("\n\n"));
    showToast(t(result ? "lab.briefCopied" : "common.copyFailed"), result ? "success" : "error");
  }
  return <SideDrawer open title={t("lab.brief")} showTitle className="lab-inbox" onClose={close}
    actionLabel={t("lab.copyBrief")} actionDisabled={!groups.length} onAction={() => void copy()}>
    <div className="lab-inbox-content lab-brief">
      <div className="lab-brief-heading"><strong>{project.title}</strong><time dateTime={today}>{today}</time></div>
      <PageTabs<Section> label={t("lab.brief")} value={section} onChange={value => { select(value); setLimit(10); }}
        items={([ "submitted", "missing", "questions" ] as const).map(value => ({
          value, label: t(`lab.${value}`) + " " + counts[value],
        }))} />
      {!groups.length && <p className="lab-endnote">{t(section === "submitted" ? "lab.noReports" :
        section === "missing" ? "lab.noneMissing" : "lab.noQuestions")}</p>}
      {groups.slice(0,limit).map(group => <section key={group.task.id} className="lab-brief-group">
        <button type="button" onClick={() => { close(); open(group.task.id); }}>
          <strong>{group.task.title}</strong>
          <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
        </button>
        {group.subtitle && <small>{group.subtitle}</small>}
        {section === "missing" ? <ul>{group.lines.map(line => <li key={line.member.id}>
          <Portrait member={line.member} />{line.member.name}</li>)}</ul> :
          group.lines.map(line => <button type="button" key={line.progress ?? line.member.id}
            disabled={!line.progress} onClick={() => { close(); open(group.task.id, line.progress); }}>
            <Portrait member={line.member} />
            <span><b>{person(line)}</b><span>{line.text || t("lab.viewSource")}</span></span>
            {line.progress && <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>}
          </button>)}
      </section>)}
      {groups.length > limit && <button type="button" className="ghost-button lab-more" onClick={() => setLimit(limit + 10)}>
        {t("lab.briefLimit")}</button>}
    </div>
  </SideDrawer>;
}

function Portrait({ member }: { member: ResearchMember }) {
  return <PlainAvatar className="lab-brief-avatar" name={member.name} uri={member.avatar_uri} cacheKey={member.avatar_cache_key} />;
}
