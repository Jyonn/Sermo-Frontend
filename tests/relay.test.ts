import assert from 'node:assert/strict';
import test from 'node:test';
import {existsSync} from 'node:fs';
import {activityOverlaySearch} from '../src/lib/activityOverlayRoute.ts';
import {activityPresentation} from '../src/lib/activityPresentation.ts';
import {activityDrawerClassName} from '../src/lib/activityTheme.ts';
import {isFourPlayerGame, isGameActivity, isTabletopGame} from '../src/lib/tabletop.ts';

test("the limited number duel uses Games discovery without adopting tabletop routing", () => {
  assert.ok(isGameActivity('number-duel-2026') && isGameActivity('number_duel'));
  assert.equal(isTabletopGame('number_duel'), false);
  assert.equal(isGameActivity('explorer'), false);
  const art = activityPresentation({key:'number-duel-2026'});
  assert.equal(art.artwork_url, '/activity/number-duel/banner.webp');
  assert.ok(existsSync(new URL('../public' + art.artwork_url, import.meta.url)));
});

test("each permanent game pairs its chat and catalog banner with local lettering", () => {
  for (const key of ['landlord', 'shuangkou', 'mahjong', 'holdem', 'relay']) {
    const art = activityPresentation({key});
    assert.equal(art.artwork_url, `/activity/${key}/banner.webp`);
    assert.equal(art.artwork_layout, 'image');
    assert.ok(existsSync(new URL('../public' + art.artwork_url, import.meta.url)));
    assert.ok(art.title_art_url);
    assert.deepEqual(activityPresentation({key:'edition', original_key:key}), art);
  }
});

test('holdem supports table invites and has the same local artwork in the header and lobby', () => {
  assert.ok(isFourPlayerGame('holdem') && isTabletopGame('holdem'));
  assert.match(activityDrawerClassName('holdem'), /game-table-drawer/);
  const art = activityPresentation({key:'holdem'});
  assert.equal(art.title_art_url, '/activity/holdem/title.webp');
  assert.ok(existsSync(new URL('../public' + art.title_art_url, import.meta.url)));
});

test('relay opens as a table from a chat invitation and preserves the return route', () => {
  const open = activityOverlaySearch('?focus=7', 'relay', 'A2B3C4D5');
  assert.equal(new URLSearchParams(open).get('table_room'), 'A2B3C4D5');
  assert.equal(activityOverlaySearch(open, null), '?focus=7');
  assert.ok(isFourPlayerGame('relay') && isTabletopGame('relay'));
  assert.match(activityDrawerClassName('relay'), /game-table-drawer/);
});

test('the header, lobby and invitation can show the local wordmark before loading', () => {
  const art = activityPresentation({key:'relay'});
  assert.equal(art.palette, 'ocean');
  assert.equal(art.title_art_url, '/activity/relay/title.webp');
  assert.ok(existsSync(new URL('../public' + art.title_art_url, import.meta.url)));
});
