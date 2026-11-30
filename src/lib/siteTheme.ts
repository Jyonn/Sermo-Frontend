import type { LiquidGlassMaterial } from './personalThemePolicy';

export type SiteTheme = 'default' | 'qixi-2026' | 'birthday-botanical' | 'christmas-2026' | 'liquid-glass';

export function resolveSiteTheme(value: unknown): SiteTheme {
  return value === 'qixi-2026' || value === 'birthday-botanical' || value === 'christmas-2026' || value === 'liquid-glass' ? value : 'default';
}

export function applySiteTheme(value: unknown, material: LiquidGlassMaterial = 'terrazzo') {
  const theme = resolveSiteTheme(value);
  const { dataset } = document.documentElement;
  if (theme === 'default') delete dataset.siteTheme;
  else dataset.siteTheme = theme;
  if (theme === 'liquid-glass') dataset.liquidGlassMaterial = material;
  else delete dataset.liquidGlassMaterial;
  updateBrowserThemeColor();
}

export function updateBrowserThemeColor() {
  const {siteTheme, theme} = document.documentElement.dataset;
  const dark = theme === 'dark';
  const palette = siteTheme === 'liquid-glass' ? ['#f3efe7', '#353638'] : ['#f7f4ec', '#111713'];
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content', palette[Number(dark)]);
}
