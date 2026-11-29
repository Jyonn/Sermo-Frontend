import { useEffect, useRef, useState } from "react";
import type { AnonymousPersonaLease } from "../types";
import { api } from "./api";

interface LeaseEntry {
  context: string;
  account: string;
  lease: AnonymousPersonaLease;
}

export function useAnonymousPersona(account: string | null, scope: "chat" | "square", targetId: number | null) {
  const context = account && targetId ? `${account}:${scope}:${targetId}` : null;
  const contextRef = useRef(context);
  const active = useRef<LeaseEntry | null>(null);
  const issuing = useRef<{ context: string } | null>(null);
  const [entry, setEntry] = useState<LeaseEntry | null>(null);
  const [pendingContext, setPendingContext] = useState<string | null>(null);
  contextRef.current = context;

  useEffect(() => () => {
    if (issuing.current?.context === context) issuing.current = null;
    if (active.current?.context !== context) return;
    const old = active.current;
    if (!old) return;
    active.current = null;
    void api.discardAnonymousPersona(old.lease.token, old.account).catch(() => undefined);
  }, [context]);

  const discard = () => {
    const old = active.current;
    if (!old || old.context !== context) return;
    active.current = null;
    setEntry(null);
    void api.discardAnonymousPersona(old.lease.token, old.account).catch(() => undefined);
  };

  const create = async (rotate = false) => {
    if (!context || contextRef.current !== context || !targetId || !account || issuing.current?.context === context) return null;
    const current = active.current;
    if (!rotate && current?.context === context && (scope !== "chat" || current.lease.expires_at > Date.now() / 1000)) {
      return current.lease;
    }
    const request = { context };
    issuing.current = request;
    setPendingContext(context);
    try {
      const lease = await api.issueAnonymousPersona(scope === "chat"
        ? { chat_id: targetId, ...(rotate ? { rotate: 1 } : {}) }
        : { statement_id: targetId }, account);
      if (contextRef.current !== context || issuing.current !== request) {
        void api.discardAnonymousPersona(lease.token, account).catch(() => undefined);
        return null;
      }
      const next = { account, context, lease };
      active.current = next;
      setEntry(next);
      return lease;
    } finally {
      if (issuing.current === request) {
        issuing.current = null;
        setPendingContext(null);
      }
    }
  };

  return {
    lease: entry?.context === context && active.current === entry ? entry.lease : null,
    pending: Boolean(context && pendingContext === context),
    create,
    discard,
  };
}
