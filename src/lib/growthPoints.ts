export function signedGrowthPoints(points: number): string {
  return points > 0 ? `+${points}` : String(points);
}

export function growthEventTitle(
  item: { key: string; title: string },
  t: (key: "profile.founderMedal", options: { year: number }) => string,
): string {
  const medal = /^achievement:founder_medal:(\d{4})$/.exec(item.key);
  return medal ? t("profile.founderMedal", { year: Number(medal[1]) }) : item.title;
}
