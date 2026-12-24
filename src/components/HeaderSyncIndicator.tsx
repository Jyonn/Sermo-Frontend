import { useI18n } from "../lib/language";

export function HeaderSyncIndicator({ syncing, label }: { syncing: boolean; label?: string }) {
  const { t } = useI18n();
  if (!syncing) return null;
  return (
    <span aria-label={label ?? t("header.syncing")} className="header-sync-indicator" role="status">
      <span aria-hidden="true" className="material-symbols-outlined">progress_activity</span>
    </span>
  );
}
