import type { ResearchDirectory, ResearchFeed, ResearchSignal, ResearchProject, ResearchResourceSpace, ResearchSummary } from "./research.ts";
import type { CalendarSetup, ResearchMeeting } from "./researchCalendar.ts";

type ResearchRequestOptions = {
  auth: true;
  method?: "POST" | "PATCH" | "DELETE";
  query?: Record<string, string>;
  body?: unknown;
  signal?: AbortSignal;
  cache?: RequestCache;
  expectedScope?: string;
};

// Inject the shared transport so authentication, retries and cancellation stay centralized.
export type ResearchRequest = <T>(path: string, options: ResearchRequestOptions) => Promise<T>;

export function createResearchApi(request: ResearchRequest) {
  return {
    researchChronelle<T>(project: number, resource: string, options: Omit<ResearchRequestOptions, 'auth'> = {}) {
      return request<T>(`/research/${project}/chronelle/${resource}/`, { ...options, auth: true, cache: "no-store" });
    },
    researchResources(id: number, taskId: string, signal?: AbortSignal) {
      return request<ResearchResourceSpace>(`/research/${id}/resources/`, { auth: true, query: { task_id: taskId }, cache: "no-store", signal });
    },
    researchResourceAction<T>(id: number, taskId: string, body: Record<string, unknown>) {
      return request<T>(`/research/${id}/resources/`, { auth: true, method: "POST", body: { ...body, task_id: taskId } });
    },
    researchSignal(signal?: AbortSignal, watch = false) {
      return request<ResearchSignal>("/research/inbox/", { auth: true, query: watch ? { brief: "1", watch: "1" } : { brief: "1" }, signal, cache: "no-store" });
    },
    researchInbox(unread: boolean, before?: number, signal?: AbortSignal, project?: number) {
      const query: Record<string, string> = {};
      if (unread) query.unread = "1";
      if (project) query.project = String(project);
      if (before) query.before = String(before);
      return request<ResearchFeed>("/research/inbox/", { auth: true, query, signal, cache: "no-store" });
    },
    researchUnreadDiscussion(taskId: string, expectedScope: string, signal: AbortSignal) {
      return request<{ entries: { id: number; progress_id: string }[] }>("/research/inbox/", {
        auth: true, query: { discussion: taskId }, signal, expectedScope, cache: "no-store",
      });
    },
    researchRead(body: { id: number } | { through: number; project?: number } | { discussion_ids: number[] }, expectedScope: string) {
      return request<ResearchSignal>("/research/inbox/", { auth: true, method: "POST", body, expectedScope });
    },
    researchList(signal?: AbortSignal, desk = false) {
      return request<ResearchSummary[]>("/research/", { auth: true, signal, ...(desk ? { query: {desk: "1"}, cache: "no-store" as const } : {}) });
    },
    async researchDirectory(signal: AbortSignal, desk: boolean): Promise<ResearchDirectory> {
      if (!desk) return { projects: await this.researchList(signal), invitations: [] };
      const result = await request<ResearchDirectory | ResearchSummary[]>("/research/", {
        auth: true, signal, query: { desk: "1", invitations: "1" }, cache: "no-store",
      });
      // Older mirrors may temporarily still serve a plain list.
      return Array.isArray(result) ? { projects: result, invitations: [] } : result;
    },
    declineResearchInvite(id: number) {
      return request<unknown>("/chats/submissions/invite", { auth: true, method: "DELETE", query: { invite_id: String(id) } });
    },
    researchCalendar(id: number, signal?: AbortSignal) {
      return request<CalendarSetup>(`/research/${id}/calendar/`, { auth: true, signal, cache: "no-store" });
    },
    researchMeetings(id: number, signal?: AbortSignal) {
      return request<ResearchMeeting[]>(`/research/${id}/meetings/`, { auth: true, signal, cache: "no-store" });
    },
    researchBookMeeting(id: number, body: Record<string, unknown>) {
      return request<ResearchMeeting>(`/research/${id}/meetings/`, { auth: true, method: "POST", body });
    },
    researchCalendarAction<T>(id: number, body: Record<string, unknown>, signal?: AbortSignal) {
      return request<T>(`/research/${id}/calendar/`, { auth: true, method: "POST", body, signal });
    },
    researchGet(id: number, signal?: AbortSignal) {
      return request<ResearchProject>(`/research/${id}/`, { auth: true, cache: "no-store", signal });
    },
    researchRefresh(id: number, revision: number, day: string, signal?: AbortSignal) {
      return request<ResearchProject | { unchanged: true }>(`/research/${id}/`, {
        auth: true, cache: "no-store", signal, query: { revision: String(revision), day },
      });
    },
    researchCreate(body: Record<string, unknown>) {
      return request<ResearchProject>("/research/", { auth: true, method: "POST", body });
    },
    researchUpdate(id: number, revision: number, body: Record<string, unknown>) {
      return request<ResearchProject>(`/research/${id}/`, { auth: true, method: "POST", body: { ...body, revision } });
    },
  };
}
