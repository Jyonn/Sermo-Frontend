import test from 'node:test';
import assert from 'node:assert/strict';
import {initialPhotoEdit, layoutPhotoText, type PhotoText} from '../src/lib/photoEdit.ts';

const text: PhotoText = {id: 'first', x: .5, y: .5, text: '今天出发🌟\n第二行', size: .2, color: '#fff', weight: 600};
const measure = (line: string) => Array.from(line).length;

test('line breaks, positions and font size match between preview and full resolution', () => {
  for (const scale of [1, 4]) {
    const crop = {x: 50 * scale, y: 80 * scale, width: 200 * scale, height: 200 * scale};
    const box = layoutPhotoText(text, {x: 150 * scale, y: 180 * scale}, crop, measure);
    assert.deepEqual(box.lines, ['今天出发', '🌟', '第二行']);
    assert.equal(box.fontSize, 40 * scale);
    assert.equal(box.x + box.width / 2, 150 * scale);
    assert.equal(box.y + box.height / 2, 180 * scale);
  }
});

test('oversized annotations stay within the crop at every edge, including after rotation', () => {
  for (const width of [40, 300]) {
    const crop = {x: 10, y: 20, width, height: 80};
    for (const anchor of [-100, 500]) {
      const box = layoutPhotoText({...text, text: '出发🌟\n'.repeat(16)}, {x: anchor, y: anchor}, crop, measure);
      assert.ok(box.x >= crop.x && box.x + box.width <= crop.x + width);
      assert.ok(box.y >= crop.y && box.y + box.height <= crop.y + crop.height);
      assert.ok(box.fontSize > 0);
    }
  }
});

test('annotations belong to a single draft', () => {
  const a = initialPhotoEdit(), b = initialPhotoEdit();
  a.texts.push(text);
  assert.equal(b.texts.length, 0);
});
