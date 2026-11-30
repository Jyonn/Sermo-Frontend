export type SiteTheme = 'default' | 'qixi-2026' | 'birthday-botanical' | 'christmas-2026' | 'liquid-glass';

export function resolveSiteTheme(value: unknown): SiteTheme {
  return value === 'qixi-2026' || value === 'birthday-botanical' || value === 'christmas-2026' || value === 'liquid-glass' ? value : 'default';
}

export function applySiteTheme(value: unknown) {
  const theme = resolveSiteTheme(value);
  if (theme === 'default') delete document.documentElement.dataset.siteTheme;
  else document.documentElement.dataset.siteTheme = theme;
  updateBrowserThemeColor();
}

export function updateBrowserThemeColor() {
  const {siteTheme, theme} = document.documentElement.dataset;
  const dark = theme === 'dark';
  const palette = siteTheme === 'liquid-glass' ? ['#f4f4f5', '#1b1b1e'] : ['#f7f4ec', '#111713'];
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content', palette[Number(dark)]);
}
