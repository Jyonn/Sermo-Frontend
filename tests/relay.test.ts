import assert from 'node:assert/strict';
import test from 'node:test';
import {existsSync} from 'node:fs';
import {activityOverlaySearch} from '../src/lib/activityOverlayRoute.ts';
import {activityPresentation} from '../src/lib/activityPresentation.ts';
import {activityDrawerClassName} from '../src/lib/activityTheme.ts';
import {isFourPlayerGame, isTabletopGame} from '../src/lib/tabletop.ts';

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
