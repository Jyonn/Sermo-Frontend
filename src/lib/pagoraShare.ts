const origin = "https://pagora.jyonn.space";
const origins = new Set([origin, "https://pagora.6-79.cn"]);
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export function pagoraShareReference(value?: string | null): { kind: "book" | "excerpt"; url: string; previewUrl: string } | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (!origins.has(url.origin) || url.pathname !== "/" || url.username || url.password) return null;
    const kind = url.searchParams.has("excerpt") ? "excerpt" : "book";
    const id = url.searchParams.get(kind);
    const shareId = kind === "book" ? url.searchParams.get("share") : null;
    if (!id || !uuid.test(id) || (shareId !== null && !uuid.test(shareId))) return null;
    const share = shareId ? `&share=${shareId.toLowerCase()}` : "";
    const path = `/?${kind}=${id.toLowerCase()}${share}`;
    return { kind, url: url.origin + path, previewUrl: origin + path };
  } catch {
    return null;
  }
}

export function pagoraOriginalUrl(source: string | undefined, shareUrl: string) {
  if (!source) return "";
  try {
    const original = new URL(source);
    const site = new URL(shareUrl);
    if (!origins.has(original.origin) || !origins.has(site.origin) || original.username || original.password) return "";
    original.host = site.host;
    return original.href;
  } catch {
    return "";
  }
}

type BookSource = { title: string; author: string };

export type PagoraSharePreview =
  | { status: "gone" | "error" }
  | (BookSource & { status: "ready"; kind: "book"; description: string; cover_url: string; palette: string })
  | (BookSource & { status: "ready"; kind: "excerpt"; quote: string; reader_name: string; reader_avatar: string; source_url: string });
