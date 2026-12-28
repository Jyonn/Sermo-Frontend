export function formatInvisibleTime(seconds: number, locale: string) {
  const unit = (value: number, unit: "hour" | "minute" | "second") =>
    new Intl.NumberFormat(locale, { style: "unit", unit, unitDisplay: "narrow" }).format(value);
  const left = Math.max(0, Math.ceil(seconds));
  if (left < 60) return unit(left, "second");
  const hours = Math.floor(left / 3600);
  const minutes = Math.floor(left / 60) % 60;
  return [hours && unit(hours, "hour"), minutes && unit(minutes, "minute")].filter(Boolean).join(" ");
}

export function invisibleExample(weeklySeconds: number, exitSeconds: number) {
  const total = weeklySeconds / 3600;
  const elapsed = Math.min(3, total);
  const fee = Math.min(exitSeconds / 3600, total - elapsed);
  return {total, elapsed, fee, left: total - elapsed - fee};
}
