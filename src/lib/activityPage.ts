import { safeActivityImage } from "./activityPresentation.ts";

export const activityPageActions = ["publish", "claim_points", "contribute", "claim_personal", "claim_space"] as const;
export type ActivityPageAction = typeof activityPageActions[number];

type ActivityBlockCopy = { title?: string; title_en?: string; body?: string; body_en?: string };
export type ActivityPageBlock = ActivityBlockCopy & (
  { kind: "text" | "rules" } | { kind: "image"; url: string } | { kind: "progress"; metric: "personal" | "space" }
);

export interface ActivityPageManifest {
  schema: 1;
  revision: string;
  sections: ActivityPageBlock[];
  actions: ActivityPageAction[];
}

export function activityPage(value: unknown): ActivityPageManifest | undefined {
  if (!value || typeof value !== "object") return undefined;
  const page = value as Partial<ActivityPageManifest>;
  if (page.schema !== 1 || typeof page.revision !== "string" || !/^[0-9a-f]{16}$/.test(page.revision) ||
      !Array.isArray(page.sections) || page.sections.length > 12 || !Array.isArray(page.actions)) return undefined;

  const sections = page.sections.flatMap((block): ActivityPageBlock[] => {
    if (!block || typeof block !== "object") return [];
    const copy: ActivityBlockCopy = {};
    for (const key of ["title", "title_en", "body", "body_en"] as const) {
      if (typeof block[key] === "string") copy[key] = block[key].slice(0, 1800);
    }
    if (block.kind === "image") {
      const url = safeActivityImage(block.url);
      return url ? [{ ...copy, kind: block.kind, url }] : [];
    }
    if (block.kind === "progress" && (block.metric === "personal" || block.metric === "space")) {
      return [{ ...copy, kind: block.kind, metric: block.metric }];
    }
    return block.kind === "text" || block.kind === "rules" ? [{ ...copy, kind: block.kind }] : [];
  });
  return { schema: 1, revision: page.revision, sections, actions: [...new Set(page.actions.filter(action => activityPageActions.includes(action)))] };
}

export function versionActivityImage(value: string, revision?: string) {
  if (!revision || !/^\/(?:assets\/)?activity\//.test(value)) return value;
  const url = new URL(value, "https://activity.invalid");
  url.searchParams.set("activity_rev", revision);
  return `${url.pathname}${url.search}${url.hash}`;
}
