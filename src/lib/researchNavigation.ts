import type { ResearchSummary } from './research';

export function selectResearchProject(projects: ResearchSummary[], preferred: number | null): number | null {
  if (projects.some(project => project.id === preferred)) return preferred;
  return projects.find(project => project.status === 'active')?.id ?? projects[0]?.id ?? null;
}

// Store only stable keys, never a detached element from the old project view.
export type ResearchPosition = { top: number; anchor?: string; offset?: number };

function researchScroller(surface: HTMLElement | null) {
  return surface?.querySelector<HTMLElement>('.research-overview,.research-calendar,.research-administration');
}

export function rememberResearchPosition(surface: HTMLElement | null): ResearchPosition {
  const panel = researchScroller(surface);
  const focused = panel?.querySelector<HTMLElement>('[data-task-anchor]:focus');
  if (!panel || !focused) return { top: panel?.scrollTop ?? 0 };
  return {
    top: panel.scrollTop,
    anchor: focused.dataset.taskAnchor,
    offset: focused.getBoundingClientRect().top - panel.getBoundingClientRect().top,
  };
}

export function restoreResearchPosition(surface: HTMLElement | null, position: ResearchPosition) {
  const panel = researchScroller(surface);
  if (!panel) return;
  const target = position.anchor && Array.from(panel.querySelectorAll<HTMLElement>('[data-task-anchor]'))
    .find(item => item.dataset.taskAnchor === position.anchor);
  if (!target || position.offset == null) {
    panel.scrollTop = position.top;
    return;
  }
  // Another member may have changed the rows above this one during the review.
  panel.scrollTop += target.getBoundingClientRect().top - panel.getBoundingClientRect().top - position.offset;
  target.focus({ preventScroll: true });
}
