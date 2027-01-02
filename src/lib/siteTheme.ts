export type SiteTheme = 'default' | 'qixi-2026' | 'birthday-botanical' | 'christmas-2026' | 'liquid-glass';

export function resolveSiteTheme(value: unknown): SiteTheme {
  return value === 'qixi-2026' || value === 'birthday-botanical' || value === 'christmas-2026' || value === 'liquid-glass' ? value : 'default';
}

export function applySiteTheme(value: unknown, {
  christmasBackgroundOverride = true,
}: {
  christmasBackgroundOverride?: boolean;
} = {}) {
  const theme = resolveSiteTheme(value);
  const { dataset } = document.documentElement;
  delete dataset.liquidGlassMaterial;
  if (theme === 'christmas-2026') dataset.christmasBackground = christmasBackgroundOverride ? 'override' : 'personal';
  else delete dataset.christmasBackground;
  if (theme === 'default') delete dataset.siteTheme;
  else if (dataset.siteTheme !== theme) dataset.siteTheme = theme;
  updateBrowserThemeColor();
}

export function updateBrowserThemeColor() {
  const {siteTheme, theme} = document.documentElement.dataset;
  const dark = theme === 'dark';
  const palette = siteTheme === 'liquid-glass'
    ? ['#f4f7f5', '#171e1d']
    : ['#f7f4ec', '#111713'];
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content', palette[Number(dark)]);
}
