import { useInterfacePreferences, type OfflineDisplay } from "./interfacePreferences";
import { useI18n } from "./language";

export function useOfflineDisplaySetting() {
  const { t } = useI18n();
  const { preferences, loaded, save } = useInterfacePreferences();
  const value = preferences.offline_display ?? "exact";
  const unseen = loaded && !preferences.offline_display_seen;
  return {
    label: t("presence.offlineDisplay"),
    value,
    unseen,
    options: (["exact", "approximate"] as const).map(key => ({
      value: key,
      label: t(`presence.${key}`),
      description: t(`presence.${key}Hint`),
    })),
    onOpen() {
      if (unseen) void save({ offline_display_seen: true }).catch(() => undefined);
    },
    async onChange(next: OfflineDisplay) {
      if (next !== value) await save({ offline_display: next, offline_display_seen: true });
      else if (unseen) await save({ offline_display_seen: true });
    },
  };
}
