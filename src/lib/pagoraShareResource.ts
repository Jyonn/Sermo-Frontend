import { useEffect, useState } from "react";
import { api } from "./api";
import { useAuth } from "./auth";
import type { PagoraSharePreview } from "./pagoraShare";
import { ShareResourceCache } from "./shareResourceCache";

const REVALIDATE_MS = 30_000;
const MAX_AGE_MS = 90_000;
const errorPreview = { status: "error" } as const;
type PagoraRead = { preview: PagoraSharePreview; refreshAt: number; validUntil: number };
const previews = new ShareResourceCache<PagoraRead>();

export function usePagoraSharePreview(url: string, enabled: boolean) {
  const { session } = useAuth();
  const scope = session ? `${session.user.space_id}:${session.user.user_id}` : "";
  const key = scope && url ? `${scope}|${url}` : "";
  const [state, setState] = useState<{ key: string; failed: boolean }>();

  useEffect(() => {
    if (!enabled || !key) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function load() {
      const cached = previews.get(key);
      setState({ key, failed: false });
      if (cached && cached.refreshAt > performance.now()) {
        timer = setTimeout(load, cached.refreshAt - performance.now());
        return;
      }
      try {
        const read = await previews.load(key, async () => {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 12_000);
          try {
            const preview = await api.getPagoraSharePreview(url, controller.signal, scope);
            if (preview.status === "error") throw new Error("Pagora preview unavailable");
            const now = performance.now();
            const validUntil = now + MAX_AGE_MS;
            return { value: { preview, refreshAt: now + REVALIDATE_MS, validUntil }, validUntil };
          } finally {
            clearTimeout(timeout);
          }
        }, true);
        if (!active) return;
        setState({ key, failed: false });
        timer = setTimeout(load, Math.max(0, read.refreshAt - performance.now()));
      } catch {
        if (!active) return;
        const retained = previews.get(key);
        setState({ key, failed: true });
        const retryAt = Math.min(performance.now() + REVALIDATE_MS, retained?.validUntil ?? Infinity);
        timer = setTimeout(load, Math.max(0, retryAt - performance.now()));
      }
    }

    void load();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [enabled, key, scope, url]);

  return key ? previews.get(key)?.preview ?? (state?.key === key && state.failed ? errorPreview : null) : null;
}
