import { useEffect, useState } from "react";
import { useI18n } from "../lib/language";
import { ConfirmDialog } from "./ConfirmDialog";

// Files must never be serialized to browser storage. Protect the active editing session instead.
export function useClaimExitGuard(changed: boolean, filesOnly = false) {
  const [pending, request] = useState<(() => void) | null>(null);
  const { t } = useI18n();
  useEffect(() => {
    if (!changed) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [changed]);
  return {
    leave: (close: () => void) => {
      if (changed) request(() => close);
      else close();
    },
    dialog: <ConfirmDialog open={Boolean(pending)} title={t(filesOnly ? "lab.workLeave" : "lab.leaveClaim")} description={t(filesOnly ? "lab.workDraft" : "lab.claimDraftLoss")}
      danger confirmLabel={t(filesOnly ? "lab.workDiscard" : "lab.leaveAnyway")} cancelLabel={t("lab.keepDraft")}
      onClose={() => request(null)} onConfirm={() => { request(null); pending?.(); }} />
  };
}

export type ClaimGuard = { onDirty:(changed:boolean)=>void };
export function useClaimChanges(changed:boolean, onDirty:ClaimGuard["onDirty"]) {
  useEffect(() => {
    onDirty(changed);
    return () => onDirty(false);
  }, [changed, onDirty]);
}
