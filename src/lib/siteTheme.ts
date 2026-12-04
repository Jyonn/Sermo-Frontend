import type { LiquidGlassMaterial } from './personalThemePolicy';

export type SiteTheme = 'default' | 'qixi-2026' | 'birthday-botanical' | 'christmas-2026' | 'liquid-glass';

const liquidGlassCanvasColors: Record<string, readonly [string, string]> = {
  christmas: ['#f2eee1', '#26332e'],
  birthday: ['#f5eee7', '#252b31'],
};

export function resolveSiteTheme(value: unknown): SiteTheme {
  return value === 'qixi-2026' || value === 'birthday-botanical' || value === 'christmas-2026' || value === 'liquid-glass' ? value : 'default';
}

export function applySiteTheme(value: unknown, {
  liquidGlassMaterial = 'terrazzo',
  christmasBackgroundOverride = true,
}: {
  liquidGlassMaterial?: LiquidGlassMaterial;
  christmasBackgroundOverride?: boolean;
} = {}) {
  const theme = resolveSiteTheme(value);
  const { dataset } = document.documentElement;
  if (theme === 'liquid-glass') dataset.liquidGlassMaterial = liquidGlassMaterial;
  else delete dataset.liquidGlassMaterial;
  if (theme === 'christmas-2026') dataset.christmasBackground = christmasBackgroundOverride ? 'override' : 'personal';
  else delete dataset.christmasBackground;
  if (theme === 'default') delete dataset.siteTheme;
  else if (dataset.siteTheme !== theme) dataset.siteTheme = theme;
  updateBrowserThemeColor();
}

export function updateBrowserThemeColor() {
  const {siteTheme, theme, liquidGlassMaterial} = document.documentElement.dataset;
  const dark = theme === 'dark';
  const palette = siteTheme === 'liquid-glass'
    ? liquidGlassCanvasColors[liquidGlassMaterial ?? ''] ?? ['#f3efe7', '#353638']
    : ['#f7f4ec', '#111713'];
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content', palette[Number(dark)]);
}
