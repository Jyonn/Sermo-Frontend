import test from 'node:test';
import assert from 'node:assert/strict';
import { applySiteTheme, resolveSiteTheme } from '../src/lib/siteTheme.ts';
import { managementSettingsForSection } from '../src/lib/managementNavigation.ts';

test('only explicit supported space themes can activate', () => {
  for (const value of [undefined, null, '', 'default', 'unknown', true]) assert.equal(resolveSiteTheme(value), 'default');
  assert.equal(resolveSiteTheme('qixi-2026'), 'qixi-2026');
  assert.equal(resolveSiteTheme('birthday-botanical'), 'birthday-botanical');
  assert.equal(resolveSiteTheme('christmas-2026'), 'christmas-2026');
});

test('Liquid Glass and Christmas own separate attributes when switching themes or signing out', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const dataset: Record<string, string> = {};
  Object.defineProperty(globalThis, 'document', {
    configurable: true, value: { documentElement: { dataset }, querySelector: () => null },
  });
  try {
    applySiteTheme('christmas-2026', {christmasBackgroundOverride:false, liquidGlassMaterial:'ink'});
    assert.deepEqual(dataset, {siteTheme:'christmas-2026', christmasBackground:'personal'});
    applySiteTheme('liquid-glass', {christmasBackgroundOverride:false, liquidGlassMaterial:'ink'});
    assert.deepEqual(dataset, {siteTheme:'liquid-glass', liquidGlassMaterial:'ink'});
    applySiteTheme('liquid-glass', {liquidGlassMaterial:'paper'});
    assert.deepEqual(dataset, {siteTheme:'liquid-glass', liquidGlassMaterial:'paper'});
    applySiteTheme('christmas-2026');
    assert.deepEqual(dataset, {siteTheme:'christmas-2026', christmasBackground:'override'});
    applySiteTheme('default');
    assert.deepEqual(dataset, {});
    applySiteTheme('qixi-2026');
    assert.deepEqual(dataset, {siteTheme:'qixi-2026'});
    applySiteTheme(undefined);
    assert.deepEqual(dataset, {});
  } finally {
    if (original) Object.defineProperty(globalThis, 'document', original);
    else Reflect.deleteProperty(globalThis, 'document');
  }
});

test('only the basics page can save the theme draft', () => {
  const saved = {qixi_theme_enabled: 0};
  const draft = {qixi_theme_enabled: 1};
  assert.equal(managementSettingsForSection('basics', saved, draft).qixi_theme_enabled, 1);
  assert.equal(managementSettingsForSection('features', saved, draft).qixi_theme_enabled, 0);
});
