const origin = "https://pagora.jyonn.space";
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export function pagoraShareReference(value?: string | null): { kind: "book" | "excerpt"; url: string } | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.origin !== origin || url.pathname !== "/" || url.username || url.password) return null;
    const kind = url.searchParams.has("excerpt") ? "excerpt" : "book";
    const id = url.searchParams.get(kind);
    return id && uuid.test(id) ? { kind, url: `${origin}/?${kind}=${id.toLowerCase()}` } : null;
  } catch {
    return null;
  }
}

type BookSource = { title: string; author: string };

export type PagoraSharePreview =
  | { status: "gone" | "error" }
  | (BookSource & { status: "ready"; kind: "book"; description: string; cover_url: string; palette: string })
  | (BookSource & { status: "ready"; kind: "excerpt"; quote: string; reader_name: string; reader_avatar: string; source_url: string });
