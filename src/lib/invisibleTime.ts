export function formatInvisibleTime(seconds: number, locale: string) {
  const unit = (value: number, unit: "hour" | "minute" | "second") =>
    new Intl.NumberFormat(locale, { style: "unit", unit, unitDisplay: "narrow" }).format(value);
  const left = Math.max(0, Math.ceil(seconds));
  if (left < 60) return unit(left, "second");
  const hours = Math.floor(left / 3600);
  const minutes = Math.floor(left / 60) % 60;
  return [hours && unit(hours, "hour"), minutes && unit(minutes, "minute")].filter(Boolean).join(" ");
}

// A legacy count is never a duration. Wait for an updated snapshot at rollover.
export function weeklyInvisibleBalance(
  quota: {remaining_seconds?: number; resets_at: number} | undefined,
  now: number,
) {
  return quota && quota.resets_at > now ? quota.remaining_seconds : undefined;
}
