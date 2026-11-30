export type PersonalTheme = 'default' | 'christmas-2026' | 'birthday-botanical' | 'liquid-glass';
export type LiquidGlassMaterial = 'terrazzo' | 'paper' | 'ink';
export interface ThemeUnlock { theme: PersonalTheme; token: string }

export function resolveLiquidGlassMaterial(value: unknown): LiquidGlassMaterial {
  return value === 'paper' || value === 'ink' ? value : 'terrazzo';
}

export function christmasBackgroundOverride(saved: { christmasBackgroundOverride?: unknown } | null | undefined) {
  return saved?.christmasBackgroundOverride !== false;
}

/** Seasonal dates use Beijing time, matching birthday celebrations. */
export function availablePersonalThemes(now: number, birthdayActive: boolean, celebrationId?: string | null, space?: { id: number; theme?: string }): ThemeUnlock[] {
  const date = new Date(now + 8 * 3600_000);
  const year = date.getUTCFullYear(), month = date.getUTCMonth() + 1, day = date.getUTCDate();
  const themes: ThemeUnlock[] = [{theme:'default',token:'default'}, {theme:'liquid-glass',token:'liquid-glass'}];
  // A space's granted, enabled theme is available immediately. The seasonal
  // window only applies to users whose space has not enabled the theme.
  if (space?.theme === 'christmas-2026') themes.push({theme:'christmas-2026',token:`christmas:space:${space.id}`});
  else if (month === 12 || (month === 11 && day >= 26)) themes.push({theme:'christmas-2026',token:`christmas:${year}`});
  if (birthdayActive) themes.push({theme:'birthday-botanical',token:`birthday:${celebrationId || `${year}-${month}-${day}`}`});
  return themes;
}

export function personalThemePeriod(unlocks: ThemeUnlock[]) {
  return unlocks.filter(item => item.theme !== 'liquid-glass').map(item => item.token).join('|');
}

export function selectedPersonalTheme(unlocks: ThemeUnlock[], saved: {period?: string; theme?: string} | null): PersonalTheme {
  const explicit = unlocks.find(item => item.theme === saved?.theme);
  if (explicit && (explicit.theme === 'liquid-glass' || saved?.period === personalThemePeriod(unlocks))) return explicit.theme;
  return [...unlocks].reverse().find(item => item.theme !== 'liquid-glass')?.theme ?? 'default';
}
