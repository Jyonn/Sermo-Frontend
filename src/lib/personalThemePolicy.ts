export type PersonalTheme = 'default' | 'christmas-2026' | 'birthday-botanical' | 'liquid-glass';
export type StoredLiquidGlassMaterial = 'terrazzo' | 'paper' | 'ink' | 'christmas';
export type LiquidGlassMaterial = StoredLiquidGlassMaterial | 'birthday';
export interface ThemeUnlock { theme: PersonalTheme; token: string }
const defaultPersonalTheme = 'liquid-glass';

export function resolveLiquidGlassMaterial(
  value: unknown,
  activeBirthdayToken?: string,
  selectedBirthdayToken?: string | null,
): LiquidGlassMaterial {
  if (activeBirthdayToken && selectedBirthdayToken === activeBirthdayToken) return 'birthday';
  return value === 'paper' || value === 'ink' || value === 'christmas' ? value : 'terrazzo';
}

export function christmasBackgroundOverride(saved: { christmasBackgroundOverride?: unknown } | null | undefined) {
  return saved?.christmasBackgroundOverride !== false;
}

/** Seasonal dates use Beijing time, matching birthday celebrations. */
export function availablePersonalThemes(now: number, birthdayActive: boolean, celebrationId?: string | null, space?: { id: number; theme?: string }): ThemeUnlock[] {
  const date = new Date(now + 8 * 3600_000);
  const year = date.getUTCFullYear(), month = date.getUTCMonth() + 1, day = date.getUTCDate();
  const themes: ThemeUnlock[] = [{theme:defaultPersonalTheme,token:defaultPersonalTheme}, {theme:'default',token:'default'}];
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

export function selectedPersonalTheme(unlocks: ThemeUnlock[], saved: {period?: string; theme?: string} | null | undefined): PersonalTheme {
  // Only a loaded snapshot can confirm that there is no saved choice.
  if (saved === undefined) return 'default';
  const explicit = unlocks.find(item => item.theme === saved?.theme);
  if (explicit && (explicit.theme === defaultPersonalTheme || explicit.theme === 'default' ||
    saved?.period?.split('|').includes(explicit.token))) return explicit.theme;
  return defaultPersonalTheme;
}
