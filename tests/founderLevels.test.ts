import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { growthLevelLabel } from '../src/lib/growth-stage.ts';
import { annualMedalArtwork, founderYearLayout } from '../src/lib/annualMedalArtwork.ts';

test('founder medals use four independent embroidered digits on a yearless template', () => {
  assert.equal(founderYearLayout(2024), null);
  assert.equal(founderYearLayout(2025.5), null);
  assert.equal(founderYearLayout(10000), null);
  const lastDigits = Array.from({ length: 10 }, (_, n) => founderYearLayout(2030 + n)![3].viewBox);
  assert.equal(new Set(lastDigits).size, 10);
  for (const year of [2025, 2026, 2027, 2031, 2100]) {
    const glyphs = founderYearLayout(year)!;
    assert.deepEqual(glyphs.map(g => g.viewBox), [...String(year)].map(n => lastDigits[Number(n)]));
    assert.ok(glyphs.every((g, i) => !i || g.x > glyphs[i - 1].x + glyphs[i - 1].width));
  }
});

test('each founder locale provides the artwork and accessible annual label', async () => {
  const languages = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'es'];
  const paths = languages.map(language => annualMedalArtwork('founder', language));
  assert.equal(new Set(paths).size, languages.length);
  assert.equal(annualMedalArtwork('founder', 'es-MX'), annualMedalArtwork('founder', 'es'));
  for (const path of [...paths, '/awards/founder-digits-v1.webp']) {
    const image = await readFile(new URL('../public' + path, import.meta.url));
    assert.equal(image.toString('ascii', 8, 12), 'WEBP');
  }
  for (const lang of languages) {
    const translations = JSON.parse(await readFile(new URL('../src/locales/' + lang + '/translation.json', import.meta.url), 'utf8'));
    assert.match(translations['profile.founderMedal'], /\{\{year\}\}/);
    assert.ok(translations['profile.founderMedalName']);
  }
});

test('level labels preserve custom space names without a dangling separator', () => {
  assert.equal(growthLevelLabel(16, '盛放'), 'LV 16·盛放');
  assert.equal(growthLevelLabel(1, ' First '), 'LV 1·First');
  assert.equal(growthLevelLabel(18, ''), 'LV 18');
  assert.equal(growthLevelLabel(99), 'LV 18');
});
test('public profiles display translated annual medals and Square comments use a compact level', async () => {
  const profile = await readFile(new URL('../src/components/UserProfileCard.tsx', import.meta.url), 'utf8');
  const square = await readFile(new URL('../src/pages/SquarePage.tsx', import.meta.url), 'utf8');
  const comments = await readFile(new URL('../src/components/CommentThread.tsx', import.meta.url), 'utf8');
  assert.match(profile, /t\("profile.founderMedal", \{ year \}\)/);
  assert.match(square, /name=\{statement.user.growth_level_name\}/);
  assert.ok(comments.includes('label={`LV ${comment.user.growth_level}`}'));
});
test('the founder poster uses server acknowledgement before the level ceremony', async () => {
  const source = await readFile(new URL('../src/components/GrowthLevelCelebration.tsx', import.meta.url), 'utf8');
  assert.match(source, /growthToken === session\?\.accessToken/);
  assert.match(source, /api.acknowledgeFounderMedal\(pendingFounderYear\)/);
  assert.ok(source.indexOf('if (pendingFounderYear) return') < source.indexOf('if (!growth || !pendingLevel || !level) return null'));
});
