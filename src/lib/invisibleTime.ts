export function formatInvisibleTime(seconds: number, locale: string) {
  const unit = (value: number, unit: "hour" | "minute" | "second") =>
    new Intl.NumberFormat(locale, { style: "unit", unit, unitDisplay: "narrow" }).format(value);
  const left = Math.max(0, Math.ceil(seconds));
  if (left < 60) return unit(left, "second");
  const hours = Math.floor(left / 3600);
  const minutes = Math.floor(left / 60) % 60;
  return [hours && unit(hours, "hour"), minutes && unit(minutes, "minute")].filter(Boolean).join(" ");
}

// Keep an account-local choice while a server without preference sync is in use.
const sessionChoices = new Set<string>();
const exitKey = (scope: string) => "frienden:skip-invisible-exit:" + scope;

export function skipsInvisibleExit(scope: string | null) {
  if (!scope) return false;
  if (sessionChoices.has(scope)) return true;
  try { return localStorage.getItem(exitKey(scope)) === "1"; }
  catch { return false; }
}

export function rememberInvisibleExit(scope: string | null) {
  if (!scope) return;
  try { localStorage.setItem(exitKey(scope), "1"); }
  catch { sessionChoices.add(scope); }
}

// A legacy count is never a duration. Wait for an updated snapshot at rollover.
export function weeklyInvisibleBalance(
  quota: {remaining_seconds?: number; resets_at: number} | undefined,
  now: number,
) {
  return quota && quota.resets_at > now ? quota.remaining_seconds : undefined;
}
