import test from 'node:test';
import assert from 'node:assert/strict';
import {flipPhoto, initialPhotoEdit, paintPhoto, photoSourcePoint, rotatePhoto, type PhotoEdit} from '../src/lib/photoEdit.ts';

function record(edit: PhotoEdit, width: number, height: number) {
  const calls: unknown[][] = [];
  const context = new Proxy({} as CanvasRenderingContext2D, {
    get: (_, key) => (...values: unknown[]) => calls.push([key, ...values]),
    set: (_, key, value) => { calls.push([key, value]); return true; },
  });
  const canvas = {width, height, getContext: () => context} as unknown as HTMLCanvasElement;
  paintPhoto(canvas, {source: canvas, tiles: canvas, mask: {canvas, context}}, edit);
  return calls;
}

test('taps, translucent strokes and angled nib retain their style at export resolution', () => {
  const edit = initialPhotoEdit();
  const center = {x: .5, y: .5};
  edit.strokes = [
    {type: 'round', points: [center], diameter: .02, color: '#ff514d'},
    {type: 'highlighter', points: [center, {x: .8, y: .2}, center], diameter: .06, color: '#ffe141'},
    {type: 'chisel', points: [center], diameter: .04, color: '#459bff'},
  ];
  for (const scale of [1, 4]) {
    const calls = record(edit, 800 * scale, 500 * scale);
    const values = (key: string) => calls.filter(call => call[0] === key).map(call => call[1]);
    assert.deepEqual(values('lineWidth'), [10 * scale, 30 * scale, 20 * scale]);
    assert.deepEqual(values('globalAlpha'), [1, .42, 1]);
    assert.deepEqual(values('strokeStyle'), ['#ff514d', '#ffe141', '#459bff']);
    assert.equal(values('stroke').length, 1);
    assert.equal(values('fill').length, 2);
    assert.ok(values('rotate').includes(-Math.PI / 4));
  }
});

test('marker and mosaic follow edit order and remain attached to the original pixels', () => {
  const edit = initialPhotoEdit();
  const points = [{x: .25, y: .75}];
  edit.strokes = [
    {type: 'round', points, diameter: .02, color: 'red'},
    {type: 'mosaic', points, diameter: .09},
    {type: 'round', points, diameter: .02, color: 'blue'},
  ];
  const transformed = flipPhoto(rotatePhoto(edit), 'x');
  assert.deepEqual(photoSourcePoint({x: .75, y: .25}, transformed), points[0]);
  assert.deepEqual(record(transformed, 800, 500).filter(call => call[0] === 'strokeStyle').map(call => call[1]),
    ['red', '#000', 'blue']);
});
